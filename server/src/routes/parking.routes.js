import { Router } from 'express';
import { prisma } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createParkingSchema,
  updateParkingSchema,
  meetingPointSchema,
  uuidParamSchema,
} from '../validators/schemas.js';
import { sendSuccess } from '../utils/response.js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';

const router = Router();

// Public: list approved parking locations with meeting points
router.get('/', async (req, res, next) => {
  try {
    const city = req.query.city ? String(req.query.city).trim() : undefined;
    const wheelchairOnly = req.query.wheelchair === 'true';

    const locations = await prisma.parkingLocation.findMany({
      where: {
        approvalStatus: 'APPROVED',
        ...(city ? { city: { contains: city, mode: 'insensitive' } } : {}),
        ...(wheelchairOnly ? { wheelchairFriendly: true } : {}),
      },
      include: {
        meetingPoints: { where: { isActive: true }, orderBy: { name: 'asc' } },
        partner: { select: { fullName: true } },
      },
      orderBy: { name: 'asc' },
    });
    return sendSuccess(res, { data: locations });
  } catch (err) {
    next(err);
  }
});

// Public: pricing rules preview
router.get('/pricing', async (_req, res, next) => {
  try {
    const rules = await prisma.pricingRule.findMany({
      where: { isActive: true },
      orderBy: { basePricePaise: 'asc' },
    });
    return sendSuccess(res, { data: rules });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', validate(uuidParamSchema, 'params'), async (req, res, next) => {
  try {
    const loc = await prisma.parkingLocation.findUnique({
      where: { id: req.params.id },
      include: { meetingPoints: { where: { isActive: true } } },
    });
    if (!loc) throw notFound('Parking location not found');
    return sendSuccess(res, { data: loc });
  } catch (err) {
    next(err);
  }
});

// Partner/Admin protected endpoints
router.post('/', authenticate, authorize('PARKING_PARTNER', 'ADMIN'), validate(createParkingSchema), async (req, res, next) => {
  try {
    const loc = await prisma.parkingLocation.create({
      data: {
        ...req.body,
        partnerId: req.user.id,
        approvalStatus: req.user.role === 'ADMIN' ? 'APPROVED' : 'PENDING',
        ...(req.user.role === 'ADMIN' ? { approvedAt: new Date(), approvedByAdminId: req.user.id } : {}),
      },
    });
    await recordAuditLog({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'PARKING_SUBMITTED',
      entityType: 'ParkingLocation',
      entityId: loc.id,
    });
    return sendSuccess(res, { statusCode: 201, message: 'Parking location submitted', data: loc });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', authenticate, authorize('PARKING_PARTNER', 'ADMIN'), validate(uuidParamSchema, 'params'), validate(updateParkingSchema), async (req, res, next) => {
  try {
    const existing = await prisma.parkingLocation.findUnique({ where: { id: req.params.id } });
    if (!existing) throw notFound('Parking location not found');
    if (req.user.role !== 'ADMIN' && existing.partnerId !== req.user.id) {
      throw forbidden('Not authorized to edit this parking location');
    }

    const totalSlots = req.body.totalSlots ?? existing.totalSlots;
    const availableSlots = req.body.availableSlots ?? existing.availableSlots;
    if (availableSlots > totalSlots || availableSlots < 0 || totalSlots < 1) {
      throw badRequest('Available slots must be between 0 and total slots');
    }

    const updated = await prisma.parkingLocation.update({
      where: { id: req.params.id },
      data: req.body,
    });
    return sendSuccess(res, { message: 'Parking location updated', data: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/meeting-points', authenticate, authorize('PARKING_PARTNER', 'ADMIN'), validate(uuidParamSchema, 'params'), validate(meetingPointSchema), async (req, res, next) => {
  try {
    const loc = await prisma.parkingLocation.findUnique({ where: { id: req.params.id } });
    if (!loc) throw notFound('Parking location not found');
    if (req.user.role !== 'ADMIN' && loc.partnerId !== req.user.id) {
      throw forbidden('Not authorized to manage meeting points for this location');
    }

    const mp = await prisma.meetingPoint.create({
      data: { ...req.body, parkingLocationId: loc.id },
    });
    return sendSuccess(res, { statusCode: 201, message: 'Meeting point added', data: mp });
  } catch (err) {
    next(err);
  }
});

export default router;
