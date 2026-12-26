import { prisma } from '../config/db.js';
import {
  ASSIGNMENT_WEIGHTS,
  REQUIRED_TRAINING_MODULES,
  ACTIVE_BOOKING_STATUSES,
} from '../config/constants.js';
import { haversineDistanceKm } from '../utils/geo.js';
import { recordAuditLog } from '../utils/audit.js';
import { notifyUser } from './notification.service.js';
import { emitToCaptain, emitToBooking, emitToAdmins } from '../config/socket.js';

/**
 * Check hard eligibility gates BEFORE scoring.
 * Never assign an unverified, background-unchecked, untrained, suspended, unavailable, or busy captain.
 */
export function evaluateCaptainEligibility(captain, booking) {
  const reasons = [];

  if (!captain.user?.isActive) {
    reasons.push('User account inactive');
  }
  if (captain.verificationStatus !== 'VERIFIED') {
    reasons.push(`Verification status is ${captain.verificationStatus} (must be VERIFIED)`);
  }
  if (!captain.backgroundCheckPassed) {
    reasons.push('Background check not passed');
  }
  if (!captain.isAvailable) {
    reasons.push('Captain is currently unavailable');
  }
  if ((booking.rejectedCaptainIds || []).includes(captain.id)) {
    reasons.push('Captain previously declined this booking');
  }

  const now = new Date();
  const approvedModules = new Set(
    (captain.trainings || [])
      .filter((t) => t.status === 'APPROVED' && (!t.expiresAt || new Date(t.expiresAt) > now))
      .map((t) => t.moduleCode)
  );

  const missingModules = REQUIRED_TRAINING_MODULES.filter((mod) => !approvedModules.has(mod));
  if (missingModules.length > 0) {
    reasons.push(`Missing required approved training: ${missingModules.join(', ')}`);
  }

  if (!(captain.assistanceSkills || []).includes(booking.assistanceType)) {
    reasons.push(`Lacks competency for ${booking.assistanceType}`);
  }

  const activeCount = (captain.assignedBookings || []).length;
  if (activeCount > 0) {
    reasons.push('Captain already has an active assignment');
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    approvedModuleCount: approvedModules.size,
  };
}

/**
 * Documented 100-point Multi-Factor Scoring Model.
 * Distance is ONLY 25% of the score — never the sole deciding factor.
 */
export function scoreEligibleCaptain(captain, booking, parkingLocation) {
  // 1. Distance score (25 pts max)
  let distanceKm = 2.0;
  if (
    typeof captain.currentLatitude === 'number' &&
    typeof captain.currentLongitude === 'number' &&
    typeof parkingLocation.latitude === 'number' &&
    typeof parkingLocation.longitude === 'number'
  ) {
    distanceKm = haversineDistanceKm(
      captain.currentLatitude,
      captain.currentLongitude,
      parkingLocation.latitude,
      parkingLocation.longitude
    );
  }
  const radius = Math.max(captain.serviceRadiusKm || 5, 1);
  const distanceRatio = Math.max(0, 1 - distanceKm / (radius * 2));
  const distanceScore = Math.round(distanceRatio * ASSIGNMENT_WEIGHTS.DISTANCE * 100) / 100;

  // 2. Assistance competency depth (25 pts max)
  const hasPrimarySkill = captain.assistanceSkills.includes(booking.assistanceType);
  const extraSkillsBonus = Math.min((captain.assistanceSkills.length - 1) * 1.25, 5);
  const competencyMatch = hasPrimarySkill
    ? Math.min(ASSIGNMENT_WEIGHTS.COMPETENCY_MATCH, 20 + extraSkillsBonus)
    : 0;

  // 3. Training depth (15 pts max)
  const now = new Date();
  const validTrainings = (captain.trainings || []).filter(
    (t) => t.status === 'APPROVED' && (!t.expiresAt || new Date(t.expiresAt) > now)
  ).length;
  const trainingDepth = Math.min(
    ASSIGNMENT_WEIGHTS.TRAINING_DEPTH,
    Math.round((validTrainings / Math.max(REQUIRED_TRAINING_MODULES.length, 1)) * 12 + (validTrainings > 3 ? 3 : 0))
  );

  // 4. Service rating (15 pts max)
  const ratingValue = Math.max(0, Math.min(5, captain.ratingAverage || 4.5));
  const ratingScore = Math.round((ratingValue / 5) * ASSIGNMENT_WEIGHTS.RATING * 100) / 100;

  // 5. Workload balance (10 pts max) — favors experienced captains who aren't overloaded
  const trips = captain.totalCompletedTrips || 0;
  const workloadBalance = Math.min(ASSIGNMENT_WEIGHTS.WORKLOAD_BALANCE, trips < 10 ? 9 : trips < 50 ? 10 : 8);

  // 6. Customer preference & language match (10 pts max)
  let customerPreference = 0;
  if (booking.preferredCaptainId && booking.preferredCaptainId === captain.id) {
    customerPreference += 6;
  }
  const passengerLang = booking.passenger?.preferredLanguage || 'en';
  if ((captain.languagesSpoken || []).includes(passengerLang)) {
    customerPreference += 4;
  }

  const totalScore = Math.round(
    (distanceScore + competencyMatch + trainingDepth + ratingScore + workloadBalance + customerPreference) * 100
  ) / 100;

  return {
    totalScore,
    distanceKm,
    breakdown: {
      distance: distanceScore,
      competencyMatch,
      trainingDepth,
      rating: ratingScore,
      workloadBalance,
      customerPreference,
      distanceKm,
    },
  };
}

/**
 * Atomically find and assign the highest-scoring eligible captain to a booking.
 * Uses a Serializable/transactional conditional update on booking.version and captain active check
 * to prevent duplicate concurrent assignments.
 */
export async function assignBestCaptainToBooking(bookingId, { isReturn = false, actor = null } = {}) {
  const result = await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: {
        parkingLocation: true,
        passenger: true,
      },
    });

    if (!booking) return { assigned: false, reason: 'BOOKING_NOT_FOUND' };

    const assignableStatuses = isReturn
      ? ['RETURN_REQUESTED']
      : ['SEARCHING_CAPTAIN'];

    if (!assignableStatuses.includes(booking.status)) {
      return { assigned: false, reason: `INVALID_BOOKING_STATUS_${booking.status}` };
    }

    const candidates = await tx.captain.findMany({
      where: {
        verificationStatus: 'VERIFIED',
        backgroundCheckPassed: true,
        isAvailable: true,
      },
      include: {
        user: { select: { id: true, fullName: true, isActive: true, phone: true } },
        trainings: true,
        assignedBookings: {
          where: {
            status: { in: ACTIVE_BOOKING_STATUSES },
            id: { not: bookingId },
          },
          select: { id: true },
        },
      },
    });

    const scoredCandidates = [];
    for (const cap of candidates) {
      const eligibility = evaluateCaptainEligibility(cap, booking);
      if (!eligibility.eligible) continue;
      const scored = scoreEligibleCaptain(cap, booking, booking.parkingLocation);
      scoredCandidates.push({ captain: cap, ...scored });
    }

    scoredCandidates.sort((a, b) => b.totalScore - a.totalScore);

    if (scoredCandidates.length === 0) {
      await recordAuditLog(
        {
          actorUserId: actor?.id || null,
          actorRole: actor?.role || 'SYSTEM',
          action: 'ASSIGNMENT_NO_ELIGIBLE_CAPTAIN',
          entityType: 'Booking',
          entityId: bookingId,
          metadata: { candidateCount: candidates.length, isReturn },
        },
        tx
      );
      return { assigned: false, reason: 'NO_ELIGIBLE_CAPTAIN', candidateCount: candidates.length };
    }

    // Try assigning top candidates atomically (handles concurrent race safely)
    for (const choice of scoredCandidates) {
      const activeBookingCount = await tx.booking.count({
        where: {
          captainId: choice.captain.id,
          status: { in: ACTIVE_BOOKING_STATUSES },
          id: { not: bookingId },
        },
      });
      if (activeBookingCount > 0) continue;

      const nextStatus = isReturn ? 'RETURN_ASSIGNED' : 'ASSIGNED';
      const updated = await tx.booking.updateMany({
        where: {
          id: bookingId,
          version: booking.version,
          status: booking.status,
        },
        data: {
          captainId: choice.captain.id,
          status: nextStatus,
          assignmentScore: choice.totalScore,
          assignmentBreakdown: choice.breakdown,
          version: { increment: 1 },
        },
      });

      if (updated.count === 1) {
        const refreshed = await tx.booking.findUnique({
          where: { id: bookingId },
          include: {
            captain: {
              include: { user: { select: { id: true, fullName: true, phone: true } } },
            },
            parkingLocation: true,
            meetingPoint: true,
            passenger: true,
          },
        });

        await recordAuditLog(
          {
            actorUserId: actor?.id || null,
            actorRole: actor?.role || 'SYSTEM',
            action: isReturn ? 'RETURN_CAPTAIN_ASSIGNED' : 'CAPTAIN_ASSIGNED',
            entityType: 'Booking',
            entityId: bookingId,
            metadata: {
              captainId: choice.captain.id,
              score: choice.totalScore,
              breakdown: choice.breakdown,
            },
          },
          tx
        );

        await notifyUser(
          {
            userId: choice.captain.user.id,
            type: 'ASSIGNMENT',
            title: isReturn ? 'New Return Escort Request' : 'New Mobility Escort Assignment',
            message: `Booking ${booking.bookingCode} (${booking.assistanceType}) at ${booking.parkingLocation.name}. Please accept or decline.`,
            actionUrl: '/captain/assignments',
            metadata: { bookingId: booking.id, score: choice.totalScore },
          },
          tx
        );

        return { assigned: true, booking: refreshed, score: choice.totalScore, breakdown: choice.breakdown };
      } else {
        // Optimistic lock conflict — another transaction already assigned this booking
        return { assigned: false, reason: 'CONCURRENT_ASSIGNMENT_CONFLICT' };
      }
    }

    return { assigned: false, reason: 'ALL_CANDIDATES_BUSY' };
  });

  if (result.assigned) {
    emitToCaptain(result.booking.captainId, 'assignment:new', {
      bookingId: result.booking.id,
      bookingCode: result.booking.bookingCode,
      score: result.score,
    });
    emitToBooking(result.booking.id, 'booking:updated', {
      bookingId: result.booking.id,
      status: result.booking.status,
      captainId: result.booking.captainId,
    });
    emitToAdmins('booking:assigned', {
      bookingId: result.booking.id,
      captainId: result.booking.captainId,
      score: result.score,
    });
  }

  return result;
}
