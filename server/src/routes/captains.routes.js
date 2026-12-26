import { Router } from 'express';
import { prisma } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  captainOnboardingSchema,
  captainTrainingSchema,
  captainAvailabilitySchema,
  rejectAssignmentSchema,
  uuidParamSchema,
} from '../validators/schemas.js';
import { sendSuccess } from '../utils/response.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';
import { notifyUser } from '../services/notification.service.js';
import { assignBestCaptainToBooking } from '../services/assignment.service.js';
import { emitToBooking } from '../config/socket.js';
import { generateCode } from '../utils/crypto.js';
import { ACTIVE_BOOKING_STATUSES } from '../config/constants.js';

const router = Router();
router.use(authenticate);

// Public-to-authenticated list of verified captains (data-minimized for preferred captain selection)
router.get('/verified', async (_req, res, next) => {
  try {
    const captains = await prisma.captain.findMany({
      where: {
        verificationStatus: 'VERIFIED',
        backgroundCheckPassed: true,
      },
      select: {
        id: true,
        assistanceSkills: true,
        languagesSpoken: true,
        equipmentAvailable: true,
        ratingAverage: true,
        totalCompletedTrips: true,
        isAvailable: true,
        bio: true,
        user: { select: { fullName: true, city: true } },
      },
      orderBy: { ratingAverage: 'desc' },
    });
    return sendSuccess(res, { data: captains });
  } catch (err) {
    next(err);
  }
});

// Captain self routes
router.get('/me/profile', authorize('CAPTAIN'), async (req, res, next) => {
  try {
    const captain = await prisma.captain.findUnique({
      where: { userId: req.user.id },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true, city: true, preferredLanguage: true } },
        trainings: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!captain) throw notFound('Captain profile not found');
    return sendSuccess(res, { data: captain });
  } catch (err) {
    next(err);
  }
});

router.put('/me/onboarding', authorize('CAPTAIN'), validate(captainOnboardingSchema), async (req, res, next) => {
  try {
    const captain = await prisma.captain.findUnique({ where: { userId: req.user.id } });
    if (!captain) throw notFound('Captain profile not found');

    const nextStatus = captain.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'UNDER_REVIEW';
    const updated = await prisma.captain.update({
      where: { id: captain.id },
      data: {
        ...req.body,
        verificationStatus: nextStatus,
      },
      include: { trainings: true },
    });

    await recordAuditLog({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'CAPTAIN_ONBOARDING_SUBMITTED',
      entityType: 'Captain',
      entityId: captain.id,
    });

    return sendSuccess(res, { message: 'Verification profile submitted for review', data: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/me/trainings', authorize('CAPTAIN'), validate(captainTrainingSchema), async (req, res, next) => {
  try {
    const captain = await prisma.captain.findUnique({ where: { userId: req.user.id } });
    if (!captain) throw notFound('Captain profile not found');

    const completedAt = new Date(req.body.completedAt);
    const expiresAt = req.body.expiresAt ? new Date(req.body.expiresAt) : null;

    const training = await prisma.captainTraining.upsert({
      where: {
        captainId_moduleCode: { captainId: captain.id, moduleCode: req.body.moduleCode },
      },
      update: {
        moduleTitle: req.body.moduleTitle,
        providerName: req.body.providerName,
        certificateRef: req.body.certificateRef,
        completedAt,
        expiresAt,
        status: 'PENDING',
      },
      create: {
        captainId: captain.id,
        moduleCode: req.body.moduleCode,
        moduleTitle: req.body.moduleTitle,
        providerName: req.body.providerName,
        certificateRef: req.body.certificateRef,
        completedAt,
        expiresAt,
        status: 'PENDING',
      },
    });

    await recordAuditLog({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'CAPTAIN_TRAINING_SUBMITTED',
      entityType: 'CaptainTraining',
      entityId: training.id,
      metadata: { moduleCode: training.moduleCode },
    });

    return sendSuccess(res, { statusCode: 201, message: 'Training record submitted for admin approval', data: training });
  } catch (err) {
    next(err);
  }
});

router.patch('/me/availability', authorize('CAPTAIN'), validate(captainAvailabilitySchema), async (req, res, next) => {
  try {
    const captain = await prisma.captain.findUnique({ where: { userId: req.user.id } });
    if (!captain) throw notFound('Captain profile not found');

    if (req.body.isAvailable && captain.verificationStatus !== 'VERIFIED') {
      throw badRequest('You cannot go available until your identity and background check are verified by an admin.');
    }

    const updated = await prisma.captain.update({
      where: { id: captain.id },
      data: {
        isAvailable: req.body.isAvailable,
        ...(typeof req.body.currentLatitude === 'number' ? { currentLatitude: req.body.currentLatitude } : {}),
        ...(typeof req.body.currentLongitude === 'number' ? { currentLongitude: req.body.currentLongitude } : {}),
        lastLocationUpdatedAt: new Date(),
      },
    });
    return sendSuccess(res, { message: `Availability set to ${updated.isAvailable ? 'Online' : 'Offline'}`, data: updated });
  } catch (err) {
    next(err);
  }
});

// Captain assignments (data-minimized to authorized bookings only)
router.get('/me/assignments', authorize('CAPTAIN'), async (req, res, next) => {
  try {
    const captain = await prisma.captain.findUnique({ where: { userId: req.user.id } });
    if (!captain) throw notFound('Captain profile not found');

    const bookings = await prisma.booking.findMany({
      where: { captainId: captain.id },
      include: {
        parkingLocation: { select: { id: true, name: true, area: true, address: true, latitude: true, longitude: true } },
        meetingPoint: true,
        passenger: {
          select: {
            id: true,
            fullName: true,
            ageGroup: true,
            preferredLanguage: true,
            mobilityNotes: true,
            assistanceRequired: true,
            usesWheelchair: true,
            usesWalkingAid: true,
            hasSmartphone: true,
            recipientRelation: true,
          },
        },
        trips: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return sendSuccess(res, { data: bookings });
  } catch (err) {
    next(err);
  }
});

router.post('/assignments/:id/accept', authorize('CAPTAIN'), validate(uuidParamSchema, 'params'), async (req, res, next) => {
  try {
    const captain = await prisma.captain.findUnique({ where: { userId: req.user.id } });
    if (!captain) throw notFound('Captain profile not found');

    if (captain.verificationStatus !== 'VERIFIED' || !captain.backgroundCheckPassed) {
      throw forbidden('Only verified captains may accept assignments');
    }

    const booking = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!booking) throw notFound('Booking not found');
    if (booking.captainId !== captain.id) throw forbidden('This assignment belongs to another captain');

    if (!['ASSIGNED', 'RETURN_ASSIGNED'].includes(booking.status)) {
      throw conflict(`Booking cannot be accepted in status ${booking.status}`);
    }

    const isReturn = booking.status === 'RETURN_ASSIGNED';
    const nextBookingStatus = isReturn ? 'RETURN_IN_PROGRESS' : 'CAPTAIN_ACCEPTED';
    const legType = isReturn ? 'RETURN' : 'OUTBOUND';

    const result = await prisma.$transaction(async (tx) => {
      const updatedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: nextBookingStatus,
          captainAcceptedAt: new Date(),
          version: { increment: 1 },
        },
      });

      const trip = await tx.trip.upsert({
        where: { bookingId_legType: { bookingId: booking.id, legType } },
        update: { captainId: captain.id, status: 'SCHEDULED' },
        create: {
          tripCode: generateCode(isReturn ? 'TRPR' : 'TRP', 7),
          bookingId: booking.id,
          captainId: captain.id,
          legType,
          status: 'SCHEDULED',
        },
      });

      await recordAuditLog(
        {
          actorUserId: req.user.id,
          actorRole: req.user.role,
          action: isReturn ? 'RETURN_ASSIGNMENT_ACCEPTED' : 'ASSIGNMENT_ACCEPTED',
          entityType: 'Booking',
          entityId: booking.id,
          metadata: { tripId: trip.id, captainId: captain.id },
        },
        tx
      );

      await notifyUser(
        {
          userId: booking.customerId,
          type: 'BOOKING',
          title: 'Captain Accepted Your Booking!',
          message: `${req.user.fullName} is confirmed for booking ${booking.bookingCode} (${legType}).`,
          actionUrl: `/customer/trips/${booking.id}`,
        },
        tx
      );

      return { booking: updatedBooking, trip };
    });

    emitToBooking(booking.id, 'booking:updated', {
      bookingId: booking.id,
      status: result.booking.status,
      tripId: result.trip.id,
    });

    return sendSuccess(res, { message: 'Assignment accepted', data: result });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/assignments/:id/reject',
  authorize('CAPTAIN'),
  validate(uuidParamSchema, 'params'),
  validate(rejectAssignmentSchema),
  async (req, res, next) => {
    try {
      const captain = await prisma.captain.findUnique({ where: { userId: req.user.id } });
      if (!captain) throw notFound('Captain profile not found');

      const booking = await prisma.booking.findUnique({ where: { id: req.params.id } });
      if (!booking) throw notFound('Booking not found');
      if (booking.captainId !== captain.id) throw forbidden('Not your assignment');
      if (!['ASSIGNED', 'RETURN_ASSIGNED'].includes(booking.status)) {
        throw conflict(`Cannot reject booking in status ${booking.status}`);
      }

      const isReturn = booking.status === 'RETURN_ASSIGNED';
      await prisma.booking.update({
        where: { id: booking.id },
        data: {
          captainId: null,
          status: isReturn ? 'RETURN_REQUESTED' : 'SEARCHING_CAPTAIN',
          rejectedCaptainIds: { push: captain.id },
          version: { increment: 1 },
        },
      });

      await recordAuditLog({
        actorUserId: req.user.id,
        actorRole: req.user.role,
        action: 'ASSIGNMENT_REJECTED',
        entityType: 'Booking',
        entityId: booking.id,
        metadata: { reason: req.body.reason },
      });

      const reassignment = await assignBestCaptainToBooking(booking.id, { isReturn, actor: req.user });
      return sendSuccess(res, {
        message: 'Assignment declined. Reassignment triggered.',
        data: { reassignment },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/me/earnings', authorize('CAPTAIN'), async (req, res, next) => {
  try {
    const captain = await prisma.captain.findUnique({ where: { userId: req.user.id } });
    if (!captain) throw notFound('Captain profile not found');

    const trips = await prisma.trip.findMany({
      where: { captainId: captain.id, status: 'COMPLETED' },
      select: {
        id: true,
        tripCode: true,
        legType: true,
        completedAt: true,
        captainPayoutPaise: true,
        booking: { select: { bookingCode: true, destinationName: true, assistanceType: true } },
      },
      orderBy: { completedAt: 'desc' },
    });

    const activeCount = await prisma.booking.count({
      where: { captainId: captain.id, status: { in: ACTIVE_BOOKING_STATUSES } },
    });

    return sendSuccess(res, {
      data: {
        totalEarningsPaise: captain.totalEarningsPaise,
        totalCompletedTrips: captain.totalCompletedTrips,
        ratingAverage: captain.ratingAverage,
        activeAssignments: activeCount,
        recentPayouts: trips,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
