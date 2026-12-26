import { Router } from 'express';
import { prisma } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  reviewCaptainSchema,
  reviewTrainingSchema,
  reviewParkingSchema,
  updatePricingSchema,
  uuidParamSchema,
} from '../validators/schemas.js';
import { sendSuccess } from '../utils/response.js';
import { recordAuditLog } from '../utils/audit.js';
import { notifyUser } from '../services/notification.service.js';
import { notFound } from '../utils/errors.js';
import { sanitizeUser } from '../utils/geo.js';
import { ACTIVE_BOOKING_STATUSES } from '../config/constants.js';

const router = Router();
router.use(authenticate, authorize('ADMIN'));

router.get('/users', async (req, res, next) => {
  try {
    const role = req.query.role ? String(req.query.role) : undefined;
    const users = await prisma.user.findMany({
      where: role ? { role } : {},
      include: { captainProfile: { select: { id: true, verificationStatus: true, isAvailable: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return sendSuccess(res, { data: users.map(sanitizeUser) });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id/toggle-active', validate(uuidParamSchema, 'params'), async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!user) throw notFound('User not found');
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { isActive: !user.isActive },
    });
    await recordAuditLog({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: updated.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'User',
      entityId: user.id,
    });
    return sendSuccess(res, { message: `User ${updated.isActive ? 'activated' : 'deactivated'}`, data: sanitizeUser(updated) });
  } catch (err) {
    next(err);
  }
});

router.get('/captains', async (_req, res, next) => {
  try {
    const captains = await prisma.captain.findMany({
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true, city: true, isActive: true } },
        trainings: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: [{ verificationStatus: 'asc' }, { createdAt: 'desc' }],
    });
    return sendSuccess(res, { data: captains });
  } catch (err) {
    next(err);
  }
});

router.patch('/captains/:id/review', validate(uuidParamSchema, 'params'), validate(reviewCaptainSchema), async (req, res, next) => {
  try {
    const captain = await prisma.captain.findUnique({ where: { id: req.params.id } });
    if (!captain) throw notFound('Captain not found');

    const isVerified = req.body.status === 'VERIFIED';
    const updated = await prisma.captain.update({
      where: { id: captain.id },
      data: {
        verificationStatus: req.body.status,
        backgroundCheckPassed: req.body.backgroundCheckPassed ?? (isVerified ? true : captain.backgroundCheckPassed),
        verifiedAt: isVerified ? new Date() : captain.verifiedAt,
        verifiedByAdminId: isVerified ? req.user.id : captain.verifiedByAdminId,
        rejectionReason: req.body.status === 'REJECTED' ? req.body.reason : null,
        suspensionReason: req.body.status === 'SUSPENDED' ? req.body.reason : null,
        ...(req.body.status === 'SUSPENDED' || req.body.status === 'REJECTED' ? { isAvailable: false } : {}),
      },
    });

    await recordAuditLog({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: `CAPTAIN_${req.body.status}`,
      entityType: 'Captain',
      entityId: captain.id,
      metadata: { reason: req.body.reason },
    });

    await notifyUser({
      userId: captain.userId,
      type: 'SYSTEM',
      title: `Captain Verification: ${req.body.status}`,
      message: req.body.reason || `Your captain profile status is now ${req.body.status}.`,
      actionUrl: '/captain/onboarding',
    });

    return sendSuccess(res, { message: `Captain status updated to ${req.body.status}`, data: updated });
  } catch (err) {
    next(err);
  }
});

router.patch('/trainings/:id/review', validate(uuidParamSchema, 'params'), validate(reviewTrainingSchema), async (req, res, next) => {
  try {
    const training = await prisma.captainTraining.findUnique({
      where: { id: req.params.id },
      include: { captain: true },
    });
    if (!training) throw notFound('Training record not found');

    const updated = await prisma.captainTraining.update({
      where: { id: training.id },
      data: {
        status: req.body.status,
        reviewNotes: req.body.reviewNotes,
        reviewedByUserId: req.user.id,
      },
    });

    await recordAuditLog({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: `TRAINING_${req.body.status}`,
      entityType: 'CaptainTraining',
      entityId: training.id,
    });

    return sendSuccess(res, { message: `Training marked ${req.body.status}`, data: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/parking', async (_req, res, next) => {
  try {
    const locations = await prisma.parkingLocation.findMany({
      include: {
        partner: { select: { fullName: true, email: true, phone: true } },
        meetingPoints: true,
        _count: { select: { bookings: true } },
      },
      orderBy: [{ approvalStatus: 'asc' }, { createdAt: 'desc' }],
    });
    return sendSuccess(res, { data: locations });
  } catch (err) {
    next(err);
  }
});

router.patch('/parking/:id/review', validate(uuidParamSchema, 'params'), validate(reviewParkingSchema), async (req, res, next) => {
  try {
    const loc = await prisma.parkingLocation.findUnique({ where: { id: req.params.id } });
    if (!loc) throw notFound('Parking location not found');

    const isApproved = req.body.status === 'APPROVED';
    const updated = await prisma.parkingLocation.update({
      where: { id: loc.id },
      data: {
        approvalStatus: req.body.status,
        approvedAt: isApproved ? new Date() : loc.approvedAt,
        approvedByAdminId: isApproved ? req.user.id : loc.approvedByAdminId,
        rejectionReason: req.body.status !== 'APPROVED' ? req.body.reason : null,
      },
    });

    await recordAuditLog({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: `PARKING_${req.body.status}`,
      entityType: 'ParkingLocation',
      entityId: loc.id,
      metadata: { reason: req.body.reason },
    });

    await notifyUser({
      userId: loc.partnerId,
      type: 'SYSTEM',
      title: `Parking Location ${req.body.status}`,
      message: `${loc.name} has been ${req.body.status.toLowerCase()}.`,
      actionUrl: '/partner/locations',
    });

    return sendSuccess(res, { message: `Parking location marked ${req.body.status}`, data: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/bookings', async (_req, res, next) => {
  try {
    const bookings = await prisma.booking.findMany({
      include: {
        customer: { select: { fullName: true, phone: true } },
        captain: { include: { user: { select: { fullName: true, phone: true } } } },
        parkingLocation: { select: { name: true, area: true } },
        passenger: { select: { fullName: true, ageGroup: true, hasSmartphone: true } },
        trips: true,
        payments: { select: { status: true, amountPaise: true, mode: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return sendSuccess(res, { data: bookings });
  } catch (err) {
    next(err);
  }
});

router.get('/active-trips', async (_req, res, next) => {
  try {
    const bookings = await prisma.booking.findMany({
      where: { status: { in: ACTIVE_BOOKING_STATUSES } },
      include: {
        customer: { select: { fullName: true, phone: true } },
        captain: { include: { user: { select: { fullName: true, phone: true } } } },
        parkingLocation: { select: { name: true, area: true, latitude: true, longitude: true } },
        meetingPoint: true,
        passenger: true,
        trips: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
    return sendSuccess(res, { data: bookings });
  } catch (err) {
    next(err);
  }
});

router.get('/feedback', async (_req, res, next) => {
  try {
    const feedback = await prisma.feedback.findMany({
      include: {
        customer: { select: { fullName: true, email: true } },
        booking: { select: { bookingCode: true, destinationName: true, captain: { include: { user: { select: { fullName: true } } } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return sendSuccess(res, { data: feedback });
  } catch (err) {
    next(err);
  }
});

router.get('/pricing', async (_req, res, next) => {
  try {
    const rules = await prisma.pricingRule.findMany({ orderBy: { assistanceType: 'asc' } });
    return sendSuccess(res, { data: rules });
  } catch (err) {
    next(err);
  }
});

router.put('/pricing/:assistanceType', validate(updatePricingSchema), async (req, res, next) => {
  try {
    const assistanceType = req.params.assistanceType;
    const rule = await prisma.pricingRule.upsert({
      where: { assistanceType },
      update: { ...req.body, updatedByUserId: req.user.id },
      create: { assistanceType, ...req.body, updatedByUserId: req.user.id },
    });
    await recordAuditLog({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'PRICING_UPDATED',
      entityType: 'PricingRule',
      entityId: rule.id,
      metadata: req.body,
    });
    return sendSuccess(res, { message: 'Pricing updated', data: rule });
  } catch (err) {
    next(err);
  }
});

export default router;
