import { Router } from 'express';
import { prisma } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createBookingSchema, cancelBookingSchema, feedbackSchema, uuidParamSchema } from '../validators/schemas.js';
import { sendSuccess } from '../utils/response.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { generateCode, maskPhone } from '../utils/crypto.js';
import { haversineDistanceKm } from '../utils/geo.js';
import { calculateBookingPrice } from '../services/payment.service.js';
import { assignBestCaptainToBooking } from '../services/assignment.service.js';
import { recordAuditLog } from '../utils/audit.js';
import { notifyUser } from '../services/notification.service.js';
import { emitToBooking } from '../config/socket.js';

const router = Router();
router.use(authenticate);

// Estimate booking price server-side
router.post('/estimate', async (req, res, next) => {
  try {
    const { parkingLocationId, destinationLatitude, destinationLongitude, assistanceType, includeReturn } = req.body;
    let distanceKm = 0.5;
    if (parkingLocationId && typeof destinationLatitude === 'number' && typeof destinationLongitude === 'number') {
      const loc = await prisma.parkingLocation.findUnique({ where: { id: parkingLocationId } });
      if (loc) {
        distanceKm = Math.max(0.2, haversineDistanceKm(loc.latitude, loc.longitude, destinationLatitude, destinationLongitude));
      }
    }
    const price = await calculateBookingPrice({ assistanceType, distanceKm, includeReturn: Boolean(includeReturn) });
    return sendSuccess(res, { data: { distanceKm, ...price } });
  } catch (err) {
    next(err);
  }
});

// Create booking (server computes price; client price is ignored)
router.post('/', authorize('CUSTOMER', 'ADMIN'), validate(createBookingSchema), async (req, res, next) => {
  try {
    const data = req.body;
    const parking = await prisma.parkingLocation.findUnique({ where: { id: data.parkingLocationId } });
    if (!parking || parking.approvalStatus !== 'APPROVED') {
      throw badRequest('Selected parking location is not approved or does not exist');
    }
    const meetingPoint = await prisma.meetingPoint.findUnique({ where: { id: data.meetingPointId } });
    if (!meetingPoint || meetingPoint.parkingLocationId !== parking.id || !meetingPoint.isActive) {
      throw badRequest('Selected meeting point does not belong to this parking location');
    }

    const distanceKm = Math.max(
      0.2,
      haversineDistanceKm(parking.latitude, parking.longitude, data.destinationLatitude, data.destinationLongitude)
    );
    const price = await calculateBookingPrice({
      assistanceType: data.assistanceType,
      distanceKm,
      includeReturn: data.includeReturn,
    });

    const booking = await prisma.$transaction(async (tx) => {
      let emergencyContactId = data.emergencyContactId || null;
      if (!emergencyContactId && data.emergencyContactInline) {
        const ec = await tx.emergencyContact.create({
          data: {
            ...data.emergencyContactInline,
            userId: req.user.id,
          },
        });
        emergencyContactId = ec.id;
      }

      const passenger = await tx.passenger.create({
        data: {
          fullName: data.passenger.fullName,
          ageGroup: data.passenger.ageGroup,
          preferredLanguage: data.passenger.preferredLanguage,
          mobilityNotes: data.passenger.mobilityNotes,
          assistanceRequired: data.assistanceType,
          usesWheelchair: data.passenger.usesWheelchair,
          usesWalkingAid: data.passenger.usesWalkingAid,
          hasSmartphone: data.passenger.hasSmartphone,
          authorizedRecipient: data.authorizedRecipientName,
          recipientPhoneMasked: maskPhone(data.authorizedRecipientPhone),
          recipientRelation: data.passenger.recipientRelation,
        },
      });

      const created = await tx.booking.create({
        data: {
          bookingCode: generateCode('DDD', 6),
          customerId: req.user.id,
          parkingLocationId: parking.id,
          meetingPointId: meetingPoint.id,
          passengerId: passenger.id,
          emergencyContactId,
          destinationName: data.destinationName,
          destinationAddress: data.destinationAddress,
          destinationLatitude: data.destinationLatitude,
          destinationLongitude: data.destinationLongitude,
          assistanceType: data.assistanceType,
          includeReturn: data.includeReturn,
          scheduledStartAt: new Date(data.scheduledStartAt),
          scheduledReturnAt: data.scheduledReturnAt ? new Date(data.scheduledReturnAt) : null,
          distanceKm,
          estimatedPricePaise: price.totalPaise,
          status: 'PENDING_PAYMENT',
          preferredCaptainId: data.preferredCaptainId || null,
          specialInstructions: data.specialInstructions || null,
          printedCardRequested: data.printedCardRequested,
          authorizedRecipientName: data.authorizedRecipientName,
          authorizedRecipientPhone: data.authorizedRecipientPhone,
        },
        include: {
          parkingLocation: true,
          meetingPoint: true,
          passenger: true,
          emergencyContact: true,
        },
      });

      await recordAuditLog(
        {
          actorUserId: req.user.id,
          actorRole: req.user.role,
          action: 'BOOKING_CREATED',
          entityType: 'Booking',
          entityId: created.id,
          metadata: { bookingCode: created.bookingCode, estimatedPricePaise: price.totalPaise },
        },
        tx
      );

      return created;
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Booking created. Complete payment to assign a verified captain.',
      data: { booking, priceBreakdown: price },
    });
  } catch (err) {
    next(err);
  }
});

// List customer bookings
router.get('/my', async (req, res, next) => {
  try {
    const where = req.user.role === 'ADMIN' ? {} : { customerId: req.user.id };
    const bookings = await prisma.booking.findMany({
      where,
      include: {
        parkingLocation: { select: { id: true, name: true, area: true, address: true } },
        meetingPoint: { select: { id: true, name: true, landmark: true } },
        passenger: true,
        captain: {
          select: {
            id: true,
            ratingAverage: true,
            totalCompletedTrips: true,
            verificationStatus: true,
            assistanceSkills: true,
            equipmentAvailable: true,
            user: { select: { fullName: true, phone: true } },
          },
        },
        trips: { orderBy: { createdAt: 'asc' } },
        payments: { orderBy: { createdAt: 'desc' }, take: 3 },
        feedbacks: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return sendSuccess(res, { data: bookings });
  } catch (err) {
    next(err);
  }
});

// Get single booking (strictly authorized!)
router.get('/:id', validate(uuidParamSchema, 'params'), async (req, res, next) => {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id },
      include: {
        parkingLocation: true,
        meetingPoint: true,
        passenger: true,
        emergencyContact: true,
        captain: {
          select: {
            id: true,
            ratingAverage: true,
            totalCompletedTrips: true,
            verificationStatus: true,
            assistanceSkills: true,
            languagesSpoken: true,
            equipmentAvailable: true,
            bio: true,
            user: { select: { id: true, fullName: true, phone: true } },
          },
        },
        trips: {
          include: {
            handoverVerifications: {
              select: {
                id: true,
                method: true,
                status: true,
                manualCardCode: true,
                expiresAt: true,
                usedAt: true,
                verifiedRecipientName: true,
                failureReason: true,
              },
              orderBy: { createdAt: 'desc' },
              take: 3,
            },
          },
          orderBy: { createdAt: 'asc' },
        },
        consentRecords: { orderBy: { createdAt: 'desc' } },
        payments: { orderBy: { createdAt: 'desc' } },
        safetyReports: { orderBy: { createdAt: 'desc' } },
        feedbacks: true,
      },
    });

    if (!booking) throw notFound('Booking not found');

    const isCustomer = booking.customerId === req.user.id;
    const isCaptain = req.user.captainProfile?.id && booking.captainId === req.user.captainProfile.id;
    const isPartner = booking.parkingLocation?.partnerId === req.user.id;
    const isAdmin = req.user.role === 'ADMIN';

    if (!isCustomer && !isCaptain && !isPartner && !isAdmin) {
      throw forbidden('You are not authorized to view this booking');
    }

    return sendSuccess(res, { data: booking });
  } catch (err) {
    next(err);
  }
});

// Trigger captain assignment manually (e.g. Admin or retry searching)
router.post('/:id/assign', authorize('ADMIN', 'CUSTOMER'), validate(uuidParamSchema, 'params'), async (req, res, next) => {
  try {
    const booking = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!booking) throw notFound('Booking not found');
    if (req.user.role !== 'ADMIN' && booking.customerId !== req.user.id) {
      throw forbidden('Not authorized to assign this booking');
    }
    const isReturn = booking.status === 'RETURN_REQUESTED';
    const result = await assignBestCaptainToBooking(booking.id, { isReturn, actor: req.user });
    return sendSuccess(res, {
      message: result.assigned ? 'Verified captain assigned successfully' : `Assignment pending: ${result.reason}`,
      data: result,
    });
  } catch (err) {
    next(err);
  }
});

// Request return assistance
router.post('/:id/return-request', authorize('CUSTOMER', 'ADMIN'), validate(uuidParamSchema, 'params'), async (req, res, next) => {
  try {
    const booking = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!booking) throw notFound('Booking not found');
    if (req.user.role !== 'ADMIN' && booking.customerId !== req.user.id) {
      throw forbidden('Not authorized to request return for this booking');
    }
    if (booking.status !== 'OUTBOUND_COMPLETED') {
      throw conflict('Return assistance can only be requested after the outbound trip is completed.');
    }

    await prisma.booking.update({
      where: { id: booking.id },
      data: {
        status: 'RETURN_REQUESTED',
        scheduledReturnAt: req.body?.scheduledReturnAt ? new Date(req.body.scheduledReturnAt) : new Date(),
        version: { increment: 1 },
      },
    });

    await recordAuditLog({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'RETURN_REQUESTED',
      entityType: 'Booking',
      entityId: booking.id,
    });

    const assignment = await assignBestCaptainToBooking(booking.id, { isReturn: true, actor: req.user });
    emitToBooking(booking.id, 'booking:updated', {
      bookingId: booking.id,
      status: assignment.assigned ? 'RETURN_ASSIGNED' : 'RETURN_REQUESTED',
    });

    return sendSuccess(res, {
      message: assignment.assigned ? 'Return captain assigned!' : 'Return requested. Searching for an eligible captain.',
      data: { assignment },
    });
  } catch (err) {
    next(err);
  }
});

// Cancel booking
router.post('/:id/cancel', validate(uuidParamSchema, 'params'), validate(cancelBookingSchema), async (req, res, next) => {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id },
      include: { captain: { select: { userId: true } } },
    });
    if (!booking) throw notFound('Booking not found');
    if (req.user.role !== 'ADMIN' && booking.customerId !== req.user.id) {
      throw forbidden('Not authorized to cancel this booking');
    }
    if (['COMPLETED', 'CANCELLED', 'IN_PROGRESS', 'RETURN_IN_PROGRESS'].includes(booking.status)) {
      throw conflict(`Booking cannot be cancelled while in status ${booking.status}`);
    }

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        status: 'CANCELLED',
        cancellationReason: req.body.reason,
        cancelledAt: new Date(),
        version: { increment: 1 },
      },
    });

    if (booking.captain?.userId) {
      await notifyUser({
        userId: booking.captain.userId,
        type: 'BOOKING',
        title: 'Booking Cancelled',
        message: `Booking ${booking.bookingCode} was cancelled: ${req.body.reason}`,
      });
    }

    emitToBooking(booking.id, 'booking:updated', { bookingId: booking.id, status: 'CANCELLED' });

    await recordAuditLog({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'BOOKING_CANCELLED',
      entityType: 'Booking',
      entityId: booking.id,
      metadata: { reason: req.body.reason },
    });

    return sendSuccess(res, { message: 'Booking cancelled', data: updated });
  } catch (err) {
    next(err);
  }
});

// Submit feedback / complaint
router.post('/feedback', authorize('CUSTOMER'), validate(feedbackSchema), async (req, res, next) => {
  try {
    const booking = await prisma.booking.findUnique({ where: { id: req.body.bookingId } });
    if (!booking) throw notFound('Booking not found');
    if (booking.customerId !== req.user.id) throw forbidden('Not your booking');

    const feedback = await prisma.feedback.upsert({
      where: { bookingId_customerId: { bookingId: booking.id, customerId: req.user.id } },
      update: {
        rating: req.body.rating,
        safetyRating: req.body.safetyRating,
        patienceRating: req.body.patienceRating,
        comment: req.body.comment,
        isComplaint: req.body.isComplaint,
      },
      create: {
        ...req.body,
        customerId: req.user.id,
      },
    });

    // Update captain rating average
    if (booking.captainId) {
      const agg = await prisma.feedback.aggregate({
        where: { booking: { captainId: booking.captainId } },
        _avg: { rating: true },
      });
      if (agg._avg.rating) {
        await prisma.captain.update({
          where: { id: booking.captainId },
          data: { ratingAverage: Math.round(agg._avg.rating * 100) / 100 },
        });
      }
    }

    return sendSuccess(res, { statusCode: 201, message: 'Thank you for your feedback!', data: feedback });
  } catch (err) {
    next(err);
  }
});

export default router;
