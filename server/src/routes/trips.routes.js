import { Router } from 'express';
import { prisma } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { handoverLimiter } from '../middleware/rateLimit.js';
import {
  consentSchema,
  gpsLocationSchema,
  verifyHandoverSchema,
  uuidParamSchema,
} from '../validators/schemas.js';
import { TRIP_TRANSITIONS } from '../config/constants.js';
import { sendSuccess } from '../utils/response.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';
import { issueHandoverChallenge, verifyHandover } from '../services/handover.service.js';
import { emitToBooking } from '../config/socket.js';
import { notifyUser } from '../services/notification.service.js';

const router = Router();
router.use(authenticate);

async function getAuthorizedTrip(tripId, user) {
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    include: {
      booking: {
        include: {
          passenger: true,
          parkingLocation: { select: { partnerId: true, name: true } },
        },
      },
    },
  });
  if (!trip) throw notFound('Trip not found');

  const isCustomer = trip.booking.customerId === user.id;
  const isCaptain = user.captainProfile?.id && trip.captainId === user.captainProfile.id;
  const isPartner = trip.booking.parkingLocation?.partnerId === user.id;
  const isAdmin = user.role === 'ADMIN';

  if (!isCustomer && !isCaptain && !isPartner && !isAdmin) {
    throw forbidden('Not authorized to access this trip');
  }
  return { trip, isCustomer, isCaptain, isAdmin };
}

router.get('/:id', validate(uuidParamSchema, 'params'), async (req, res, next) => {
  try {
    const { trip } = await getAuthorizedTrip(req.params.id, req.user);
    return sendSuccess(res, { data: trip });
  } catch (err) {
    next(err);
  }
});

// Record passenger consent (REQUIRED before starting escort!)
router.post('/:id/consent', validate(uuidParamSchema, 'params'), validate(consentSchema), async (req, res, next) => {
  try {
    const { trip, isCaptain, isCustomer, isAdmin } = await getAuthorizedTrip(req.params.id, req.user);
    if (!isCaptain && !isCustomer && !isAdmin) {
      throw forbidden('Not authorized to record consent');
    }

    const consent = await prisma.consentRecord.create({
      data: {
        bookingId: trip.bookingId,
        tripId: trip.id,
        recordedById: req.user.id,
        scope: req.body.scope,
        granted: req.body.granted,
        consentText:
          req.body.consentText ||
          'Passenger voluntarily consents to non-medical mobility escort assistance and understands they may pause or stop anytime.',
        passengerMethod: req.body.passengerMethod,
        notes: req.body.notes,
      },
    });

    if (
      req.body.granted &&
      ['OUTBOUND_ESCORT', 'RETURN_ESCORT'].includes(req.body.scope) &&
      ['SCHEDULED', 'CAPTAIN_EN_ROUTE', 'MET_PASSENGER'].includes(trip.status)
    ) {
      await prisma.trip.update({
        where: { id: trip.id },
        data: { status: 'CONSENT_RECORDED', consentRecordedAt: new Date() },
      });
      emitToBooking(trip.bookingId, 'trip:updated', { tripId: trip.id, status: 'CONSENT_RECORDED' });
    }

    await recordAuditLog({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: req.body.granted ? 'CONSENT_GRANTED' : 'CONSENT_DECLINED',
      entityType: 'Trip',
      entityId: trip.id,
      metadata: { scope: req.body.scope, method: req.body.passengerMethod },
    });

    return sendSuccess(res, { statusCode: 201, message: 'Consent recorded', data: consent });
  } catch (err) {
    next(err);
  }
});

// Transition trip status using strict state machine
router.patch('/:id/status', authorize('CAPTAIN', 'ADMIN'), validate(uuidParamSchema, 'params'), async (req, res, next) => {
  try {
    const { trip, isCaptain, isAdmin } = await getAuthorizedTrip(req.params.id, req.user);
    if (!isCaptain && !isAdmin) throw forbidden('Only the assigned captain or admin can update trip status');

    const nextStatus = req.body.status;
    if (!nextStatus || !TRIP_TRANSITIONS[trip.status]) {
      throw badRequest('Invalid trip status');
    }
    if (!TRIP_TRANSITIONS[trip.status].includes(nextStatus)) {
      throw conflict(`Cannot transition trip from ${trip.status} to ${nextStatus}`, 'INVALID_TRIP_TRANSITION');
    }

    // Safety gate: NEVER start escorting without recorded passenger consent!
    if (nextStatus === 'ESCORTING') {
      const consent = await prisma.consentRecord.findFirst({
        where: {
          tripId: trip.id,
          granted: true,
          scope: trip.legType === 'OUTBOUND' ? 'OUTBOUND_ESCORT' : 'RETURN_ESCORT',
        },
      });
      if (!consent) {
        throw badRequest('Passenger consent must be recorded before starting the escort.', 'CONSENT_REQUIRED');
      }
    }

    // Handover cannot be bypassed via status PATCH
    if (nextStatus === 'COMPLETED' && !isAdmin) {
      throw badRequest('Use the verified handover endpoint to complete a trip safely.', 'HANDOVER_REQUIRED');
    }

    const timestamps = {};
    if (nextStatus === 'MET_PASSENGER') timestamps.metPassengerAt = new Date();
    if (nextStatus === 'ESCORTING') timestamps.startedAt = new Date();
    if (nextStatus === 'ARRIVED') timestamps.arrivedAt = new Date();
    if (req.body.dropoffNotes) timestamps.dropoffNotes = String(req.body.dropoffNotes).slice(0, 400);

    const updated = await prisma.trip.update({
      where: { id: trip.id },
      data: { status: nextStatus, ...timestamps },
    });

    if (nextStatus === 'ESCORTING') {
      await prisma.booking.update({
        where: { id: trip.bookingId },
        data: { status: trip.legType === 'OUTBOUND' ? 'IN_PROGRESS' : 'RETURN_IN_PROGRESS' },
      });
    }

    await recordAuditLog({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: `TRIP_STATUS_${nextStatus}`,
      entityType: 'Trip',
      entityId: trip.id,
    });

    await notifyUser({
      userId: trip.booking.customerId,
      type: 'TRIP',
      title: `Trip Update: ${nextStatus.replace(/_/g, ' ')}`,
      message: `${trip.booking.passenger.fullName} — Trip ${trip.tripCode} is now ${nextStatus.replace(/_/g, ' ').toLowerCase()}.`,
      actionUrl: `/customer/trips/${trip.bookingId}`,
    });

    emitToBooking(trip.bookingId, 'trip:updated', {
      tripId: trip.id,
      bookingId: trip.bookingId,
      status: nextStatus,
    });

    return sendSuccess(res, { message: `Trip status updated to ${nextStatus}`, data: updated });
  } catch (err) {
    next(err);
  }
});

// Opt-in GPS update (limited strictly to active trips)
router.patch('/:id/location', authorize('CAPTAIN'), validate(uuidParamSchema, 'params'), validate(gpsLocationSchema), async (req, res, next) => {
  try {
    const { trip, isCaptain } = await getAuthorizedTrip(req.params.id, req.user);
    if (!isCaptain) throw forbidden('Only the assigned captain can update trip GPS');
    if (['COMPLETED', 'CANCELLED'].includes(trip.status)) {
      throw conflict('GPS tracking is restricted to active trips only');
    }

    const updated = await prisma.trip.update({
      where: { id: trip.id },
      data: {
        gpsOptIn: req.body.gpsOptIn ?? trip.gpsOptIn,
        lastKnownLatitude: req.body.latitude,
        lastKnownLongitude: req.body.longitude,
        lastLocationAt: new Date(),
      },
    });

    emitToBooking(trip.bookingId, 'trip:location', {
      tripId: trip.id,
      latitude: req.body.latitude,
      longitude: req.body.longitude,
      updatedAt: updated.lastLocationAt,
    });

    return sendSuccess(res, { message: 'Location updated', data: updated });
  } catch (err) {
    next(err);
  }
});

// Generate short-lived single-use QR + OTP + printed card code
router.post('/:id/handover/challenge', validate(uuidParamSchema, 'params'), async (req, res, next) => {
  try {
    const challenge = await issueHandoverChallenge(req.params.id, req.user);
    return sendSuccess(res, { statusCode: 201, message: 'Secure handover code generated', data: challenge });
  } catch (err) {
    next(err);
  }
});

// Verify handover (QR + OTP, Manual Card + OTP, or Supervisor-assisted)
router.post(
  '/:id/handover/verify',
  handoverLimiter,
  authorize('CAPTAIN', 'ADMIN'),
  validate(uuidParamSchema, 'params'),
  validate(verifyHandoverSchema),
  async (req, res, next) => {
    try {
      const result = await verifyHandover(req.params.id, req.body, req.user);
      return sendSuccess(res, { message: 'Safe handover verified and trip completed!', data: result });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
