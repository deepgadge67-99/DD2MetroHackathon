import { Router } from 'express';
import { prisma } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { sendSuccess } from '../utils/response.js';

const router = Router();
router.use(authenticate, authorize('PARKING_PARTNER', 'ADMIN'));

router.get('/locations', async (req, res, next) => {
  try {
    const where = req.user.role === 'ADMIN' ? {} : { partnerId: req.user.id };
    const locations = await prisma.parkingLocation.findMany({
      where,
      include: {
        meetingPoints: { orderBy: { name: 'asc' } },
        _count: { select: { bookings: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return sendSuccess(res, { data: locations });
  } catch (err) {
    next(err);
  }
});

router.get('/bookings', async (req, res, next) => {
  try {
    const where =
      req.user.role === 'ADMIN'
        ? {}
        : { parkingLocation: { partnerId: req.user.id } };

    // Data-minimized view for parking partner coordination
    const bookings = await prisma.booking.findMany({
      where,
      select: {
        id: true,
        bookingCode: true,
        status: true,
        assistanceType: true,
        scheduledStartAt: true,
        destinationName: true,
        parkingLocation: { select: { id: true, name: true, code: true } },
        meetingPoint: { select: { id: true, name: true, landmark: true } },
        captain: {
          select: {
            id: true,
            verificationStatus: true,
            user: { select: { fullName: true } },
          },
        },
        passenger: {
          select: { ageGroup: true, usesWheelchair: true, usesWalkingAid: true },
        },
      },
      orderBy: { scheduledStartAt: 'desc' },
    });
    return sendSuccess(res, { data: bookings });
  } catch (err) {
    next(err);
  }
});

router.get('/reports', async (req, res, next) => {
  try {
    const whereLoc = req.user.role === 'ADMIN' ? {} : { partnerId: req.user.id };
    const locations = await prisma.parkingLocation.findMany({
      where: whereLoc,
      include: { _count: { select: { bookings: true, meetingPoints: true } } },
    });

    const totalSlots = locations.reduce((acc, l) => acc + l.totalSlots, 0);
    const availableSlots = locations.reduce((acc, l) => acc + l.availableSlots, 0);
    const totalEscortBookings = locations.reduce((acc, l) => acc + l._count.bookings, 0);

    return sendSuccess(res, {
      data: {
        summary: {
          totalLocations: locations.length,
          approvedLocations: locations.filter((l) => l.approvalStatus === 'APPROVED').length,
          totalSlots,
          availableSlots,
          occupancyPercent: totalSlots > 0 ? Math.round(((totalSlots - availableSlots) / totalSlots) * 100) : 0,
          totalEscortBookings,
        },
        locations: locations.map((l) => ({
          id: l.id,
          name: l.name,
          code: l.code,
          approvalStatus: l.approvalStatus,
          totalSlots: l.totalSlots,
          availableSlots: l.availableSlots,
          meetingPointCount: l._count.meetingPoints,
          bookingCount: l._count.bookings,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
