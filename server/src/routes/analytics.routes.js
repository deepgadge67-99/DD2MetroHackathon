import { Router } from 'express';
import { prisma } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { sendSuccess } from '../utils/response.js';
import { ACTIVE_BOOKING_STATUSES } from '../config/constants.js';

const router = Router();
router.use(authenticate, authorize('ADMIN'));

router.get('/overview', async (_req, res, next) => {
  try {
    const [
      totalUsers,
      totalBookings,
      completedBookings,
      activeBookings,
      pendingCaptains,
      verifiedCaptains,
      pendingParking,
      approvedParking,
      openSafetyReports,
      capturedPayments,
      byAssistanceRaw,
      byStatusRaw,
      recentBookings,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.booking.count(),
      prisma.booking.count({ where: { status: 'COMPLETED' } }),
      prisma.booking.count({ where: { status: { in: ACTIVE_BOOKING_STATUSES } } }),
      prisma.captain.count({ where: { verificationStatus: { in: ['PENDING', 'UNDER_REVIEW'] } } }),
      prisma.captain.count({ where: { verificationStatus: 'VERIFIED' } }),
      prisma.parkingLocation.count({ where: { approvalStatus: 'PENDING' } }),
      prisma.parkingLocation.count({ where: { approvalStatus: 'APPROVED' } }),
      prisma.safetyReport.count({ where: { status: { in: ['OPEN', 'INVESTIGATING', 'ESCALATED'] } } }),
      prisma.payment.aggregate({ where: { status: 'CAPTURED' }, _sum: { amountPaise: true }, _count: { _all: true } }),
      prisma.booking.groupBy({ by: ['assistanceType'], _count: { _all: true } }),
      prisma.booking.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.booking.findMany({
        select: { createdAt: true, status: true, estimatedPricePaise: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);

    const avgRatingAgg = await prisma.feedback.aggregate({ _avg: { rating: true, safetyRating: true } });

    // Group recent bookings by day for trend chart
    const dailyMap = {};
    for (const b of recentBookings) {
      const day = new Date(b.createdAt).toISOString().slice(0, 10);
      if (!dailyMap[day]) dailyMap[day] = { date: day, bookings: 0, revenueRupees: 0 };
      dailyMap[day].bookings += 1;
      if (b.status !== 'CANCELLED') {
        dailyMap[day].revenueRupees += Math.round(b.estimatedPricePaise / 100);
      }
    }

    return sendSuccess(res, {
      data: {
        kpis: {
          totalUsers,
          totalBookings,
          completedBookings,
          activeBookings,
          pendingCaptains,
          verifiedCaptains,
          pendingParking,
          approvedParking,
          openSafetyReports,
          totalRevenuePaise: capturedPayments._sum.amountPaise || 0,
          successfulPayments: capturedPayments._count._all || 0,
          averageRating: avgRatingAgg._avg.rating ? Number(avgRatingAgg._avg.rating.toFixed(2)) : 5.0,
          averageSafetyRating: avgRatingAgg._avg.safetyRating ? Number(avgRatingAgg._avg.safetyRating.toFixed(2)) : 5.0,
          estimatedCurbsideStopsSaved: completedBookings,
        },
        byAssistance: byAssistanceRaw.map((row) => ({
          type: row.assistanceType,
          count: row._count._all,
        })),
        byStatus: byStatusRaw.map((row) => ({
          status: row.status,
          count: row._count._all,
        })),
        dailyTrend: Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date)),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Export CSV operations report
router.get('/report.csv', async (_req, res, next) => {
  try {
    const bookings = await prisma.booking.findMany({
      include: {
        parkingLocation: { select: { name: true } },
        captain: { include: { user: { select: { fullName: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = ['Booking Code', 'Status', 'Assistance Type', 'Parking Location', 'Destination', 'Captain', 'Price (INR)', 'Return Included', 'Created At'];
    const rows = bookings.map((b) =>
      [
        b.bookingCode,
        b.status,
        b.assistanceType,
        b.parkingLocation?.name || '',
        b.destinationName,
        b.captain?.user?.fullName || 'Unassigned',
        (b.estimatedPricePaise / 100).toFixed(2),
        b.includeReturn ? 'Yes' : 'No',
        new Date(b.createdAt).toISOString(),
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csv = [headers.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="dadi-dada-drop-report.csv"');
    return res.send(csv);
  } catch (err) {
    next(err);
  }
});

export default router;
