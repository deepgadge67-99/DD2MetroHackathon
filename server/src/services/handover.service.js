import QRCode from 'qrcode';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import {
  generateSecureToken,
  generateNumericOtp,
  generateCode,
  sha256,
  signQrPayload,
  verifyQrPayload,
  timingSafeEqualStr,
} from '../utils/crypto.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';
import { notifyUser, notifyAdmins } from './notification.service.js';
import { emitToBooking, emitToAdmins } from '../config/socket.js';

/**
 * Issue a short-lived, single-use QR handover token + secondary 6-digit OTP + printed card code.
 * Plaintext token & OTP are returned ONLY to the authorized customer/owner (or supervisor),
 * and ONLY their SHA-256 hashes are stored in PostgreSQL.
 */
export async function issueHandoverChallenge(tripId, actorUser) {
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    include: {
      booking: {
        include: {
          passenger: true,
          emergencyContact: true,
          captain: { include: { user: { select: { id: true, fullName: true } } } },
        },
      },
    },
  });

  if (!trip) throw notFound('Trip not found');

  const isAuthorized =
    actorUser.role === 'ADMIN' ||
    trip.booking.customerId === actorUser.id;

  if (!isAuthorized) {
    throw forbidden('Only the booking customer or an admin supervisor can generate handover codes');
  }

  if (trip.status === 'COMPLETED' || trip.status === 'CANCELLED') {
    throw conflict('Cannot generate handover code for a closed trip', 'TRIP_CLOSED');
  }

  // Expire any previous pending challenges for this trip (prevents stale token replay)
  await prisma.handoverVerification.updateMany({
    where: { tripId, status: 'PENDING' },
    data: { status: 'EXPIRED' },
  });

  const nonce = generateSecureToken(24);
  const otp = generateNumericOtp(6);
  const manualCardCode = generateCode('CARD', 6);
  const ttlSeconds = env.QR_TOKEN_TTL_SECONDS;
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000);

  const signedQrToken = signQrPayload(
    {
      tripId: trip.id,
      tripCode: trip.tripCode,
      nonce,
      purpose: 'SAFE_HANDOVER',
    },
    ttlSeconds
  );

  const verification = await prisma.handoverVerification.create({
    data: {
      tripId: trip.id,
      tokenHash: sha256(signedQrToken),
      otpHash: sha256(otp),
      manualCardCode,
      method: 'QR_AND_OTP',
      status: 'PENDING',
      expiresAt,
      maxAttempts: 3,
    },
  });

  // Move trip to HANDOVER_PENDING if captain has arrived
  if (trip.status === 'ARRIVED' || trip.status === 'HANDOVER_FAILED') {
    await prisma.trip.update({
      where: { id: trip.id },
      data: { status: 'HANDOVER_PENDING' },
    });
    emitToBooking(trip.bookingId, 'trip:updated', {
      tripId: trip.id,
      bookingId: trip.bookingId,
      status: 'HANDOVER_PENDING',
    });
  }

  const qrDataUrl = await QRCode.toDataURL(signedQrToken, {
    width: 280,
    margin: 2,
    color: { dark: '#0f766e', light: '#ffffff' },
  });

  await recordAuditLog({
    actorUserId: actorUser.id,
    actorRole: actorUser.role,
    action: 'HANDOVER_CHALLENGE_ISSUED',
    entityType: 'Trip',
    entityId: trip.id,
    metadata: { verificationId: verification.id, manualCardCode, expiresAt },
  });

  return {
    verificationId: verification.id,
    tripId: trip.id,
    tripCode: trip.tripCode,
    qrToken: signedQrToken,
    qrDataUrl,
    otp, // Sent only once to authorized customer/recipient
    manualCardCode,
    expiresAt: expiresAt.toISOString(),
    ttlSeconds,
    printableCard: {
      passengerName: trip.booking.passenger.fullName,
      authorizedRecipient: trip.booking.authorizedRecipientName,
      tripCode: trip.tripCode,
      bookingCode: trip.booking.bookingCode,
      manualCardCode,
      otpHint: 'Share this 6-digit code verbally ONLY after seeing the captain badge.',
    },
  };
}

/**
 * Multi-factor handover verification executed by assigned Captain (or Admin Supervisor).
 * QR alone is NOT sufficient — requires secondary OTP or supervisor-assisted override.
 * Failure NEVER completes handover: passenger stays supervised, contact & supervisor are notified.
 */
export async function verifyHandover(tripId, payload, actorUser) {
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    include: {
      booking: {
        include: {
          passenger: true,
          emergencyContact: true,
          customer: { select: { id: true, fullName: true } },
        },
      },
    },
  });

  if (!trip) throw notFound('Trip not found');

  const isAssignedCaptain =
    actorUser.role === 'CAPTAIN' &&
    actorUser.captainProfile?.id &&
    trip.captainId === actorUser.captainProfile.id;
  const isAdmin = actorUser.role === 'ADMIN';

  if (!isAssignedCaptain && !isAdmin) {
    throw forbidden('Only the assigned captain or an admin supervisor can verify handover');
  }

  if (trip.status === 'COMPLETED') {
    throw conflict('This trip handover has already been completed', 'HANDOVER_ALREADY_COMPLETED');
  }

  if (!payload.passengerConsentGiven) {
    throw badRequest('Passenger consent must be explicitly confirmed before completing handover', 'CONSENT_REQUIRED');
  }

  // Locate active challenge
  let challenge = null;
  if (payload.method === 'QR_AND_OTP') {
    if (!payload.qrToken || !payload.otp) {
      throw badRequest('Both QR token and 6-digit one-time code are required. QR alone is not proof of identity.');
    }
    try {
      const decoded = verifyQrPayload(payload.qrToken);
      if (decoded.tripId !== trip.id || decoded.purpose !== 'SAFE_HANDOVER') {
        throw badRequest('QR token does not match this trip', 'QR_TRIP_MISMATCH');
      }
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        await escalateHandoverFailure(trip, null, 'Expired QR token presented', actorUser);
        throw badRequest('This QR code has expired. Ask the customer for a fresh code or escalate to supervisor.', 'QR_EXPIRED');
      }
      if (err.statusCode) throw err;
      await escalateHandoverFailure(trip, null, 'Invalid or tampered QR token', actorUser);
      throw badRequest('Invalid QR verification token', 'QR_INVALID');
    }

    challenge = await prisma.handoverVerification.findUnique({
      where: { tokenHash: sha256(payload.qrToken) },
    });
  } else if (payload.method === 'MANUAL_CODE_AND_OTP') {
    if (!payload.manualCardCode || !payload.otp) {
      throw badRequest('Both printed trip card code and 6-digit one-time code are required.');
    }
    challenge = await prisma.handoverVerification.findFirst({
      where: {
        tripId: trip.id,
        manualCardCode: payload.manualCardCode.toUpperCase(),
      },
      orderBy: { createdAt: 'desc' },
    });
  } else if (payload.method === 'SUPERVISOR_ASSISTED') {
    if (!isAdmin) {
      throw forbidden('Only an admin supervisor may perform supervisor-assisted identity confirmation');
    }
    if (!payload.supervisorOverrideReason || payload.supervisorOverrideReason.length < 5) {
      throw badRequest('A documented reason is required for supervisor-assisted handover');
    }
    challenge = await prisma.handoverVerification.findFirst({
      where: { tripId: trip.id },
      orderBy: { createdAt: 'desc' },
    });
  }

  if (!challenge) {
    await escalateHandoverFailure(trip, null, 'No matching verification record found', actorUser);
    throw badRequest('Verification code not found for this trip', 'HANDOVER_CODE_NOT_FOUND');
  }

  if (challenge.status === 'VERIFIED' || challenge.usedAt) {
    await escalateHandoverFailure(trip, challenge, 'Replay attempt with already-used QR token', actorUser);
    throw conflict('This verification code has already been used (replay blocked).', 'QR_REPLAY_BLOCKED');
  }

  if (challenge.status === 'EXPIRED' || new Date(challenge.expiresAt) < new Date()) {
    await prisma.handoverVerification.update({
      where: { id: challenge.id },
      data: { status: 'EXPIRED', failureReason: 'Expired before verification' },
    });
    await escalateHandoverFailure(trip, challenge, 'Verification token expired', actorUser);
    throw badRequest('Verification code has expired. Please request a fresh code.', 'QR_EXPIRED');
  }

  if (challenge.attemptCount >= challenge.maxAttempts && payload.method !== 'SUPERVISOR_ASSISTED') {
    await escalateHandoverFailure(trip, challenge, 'Maximum failed verification attempts exceeded', actorUser);
    throw badRequest('Maximum verification attempts exceeded. Passenger remains supervised; supervisor notified.', 'HANDOVER_LOCKED');
  }

  // Recipient identity check (case-insensitive normalized match for non-supervisor methods)
  if (payload.method !== 'SUPERVISOR_ASSISTED') {
    const expectedRecipient = (trip.booking.authorizedRecipientName || '').trim().toLowerCase();
    const providedRecipient = (payload.recipientName || '').trim().toLowerCase();
    if (expectedRecipient && providedRecipient !== expectedRecipient) {
      await incrementAttemptAndEscalate(trip, challenge, `Recipient mismatch: "${payload.recipientName}"`, actorUser);
      throw badRequest(
        'Recipient name does not match the authorized recipient on file. Do NOT release the passenger; supervisor has been notified.',
        'RECIPIENT_MISMATCH'
      );
    }

    // Secondary OTP validation
    const otpValid = timingSafeEqualStr(challenge.otpHash, sha256(payload.otp));
    if (!otpValid) {
      await incrementAttemptAndEscalate(trip, challenge, 'Invalid 6-digit one-time code', actorUser);
      throw badRequest('Invalid 6-digit one-time code. Please retry or escalate to supervisor.', 'OTP_INVALID');
    }
  }

  // Atomically complete verification, trip, booking, captain payout & audit log
  const result = await prisma.$transaction(async (tx) => {
    const updatedChallenge = await tx.handoverVerification.updateMany({
      where: { id: challenge.id, status: 'PENDING' },
      data: {
        status: 'VERIFIED',
        method: payload.method,
        usedAt: new Date(),
        verifyingCaptainId: isAssignedCaptain ? actorUser.captainProfile.id : trip.captainId,
        verifiedRecipientName: payload.recipientName,
        recipientRelation: payload.recipientRelation,
        passengerConsentGiven: true,
        attemptCount: { increment: 1 },
        supervisorApprovedBy: isAdmin && payload.method === 'SUPERVISOR_ASSISTED' ? actorUser.id : null,
      },
    });

    if (updatedChallenge.count !== 1) {
      throw conflict('Verification token already consumed concurrently', 'QR_REPLAY_BLOCKED');
    }

    // Calculate captain payout from booking price minus platform fee (default 15%)
    const totalLegs = trip.booking.includeReturn ? 2 : 1;
    const grossLegPaise = Math.round(trip.booking.estimatedPricePaise / totalLegs);
    const captainPayoutPaise = Math.round(grossLegPaise * 0.85);

    const updatedTrip = await tx.trip.update({
      where: { id: trip.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        recipientVerified: true,
        captainPayoutPaise,
      },
    });

    await tx.captain.update({
      where: { id: trip.captainId },
      data: {
        totalCompletedTrips: { increment: 1 },
        totalEarningsPaise: { increment: captainPayoutPaise },
      },
    });

    const nextBookingStatus =
      trip.legType === 'OUTBOUND' && trip.booking.includeReturn
        ? 'OUTBOUND_COMPLETED'
        : 'COMPLETED';

    const updatedBooking = await tx.booking.update({
      where: { id: trip.bookingId },
      data: {
        status: nextBookingStatus,
        ...(nextBookingStatus === 'COMPLETED' ? { completedAt: new Date() } : {}),
        version: { increment: 1 },
      },
    });

    await tx.consentRecord.create({
      data: {
        bookingId: trip.bookingId,
        tripId: trip.id,
        recordedById: actorUser.id,
        scope: trip.legType === 'OUTBOUND' ? 'OUTBOUND_ESCORT' : 'RETURN_ESCORT',
        granted: true,
        consentText: `Safe handover consent confirmed with ${payload.recipientName} (${payload.recipientRelation}).`,
        passengerMethod: payload.method === 'MANUAL_CODE_AND_OTP' ? 'WRITTEN_CARD' : 'DIGITAL',
      },
    });

    await recordAuditLog(
      {
        actorUserId: actorUser.id,
        actorRole: actorUser.role,
        action: 'HANDOVER_VERIFIED',
        entityType: 'Trip',
        entityId: trip.id,
        metadata: {
          method: payload.method,
          verifiedRecipientName: payload.recipientName,
          captainPayoutPaise,
          nextBookingStatus,
          overrideReason: payload.supervisorOverrideReason || null,
        },
      },
      tx
    );

    await notifyUser(
      {
        userId: trip.booking.customerId,
        type: 'HANDOVER',
        title: 'Safe Handover Verified',
        message: `${trip.booking.passenger.fullName} was safely handed over to ${payload.recipientName}. Trip ${trip.tripCode} completed.`,
        actionUrl: `/customer/trips/${trip.bookingId}`,
      },
      tx
    );

    return { trip: updatedTrip, booking: updatedBooking, captainPayoutPaise };
  });

  emitToBooking(trip.bookingId, 'trip:updated', {
    tripId: trip.id,
    bookingId: trip.bookingId,
    status: 'COMPLETED',
    bookingStatus: result.booking.status,
  });

  return result;
}

async function incrementAttemptAndEscalate(trip, challenge, reason, actorUser) {
  const updated = await prisma.handoverVerification.update({
    where: { id: challenge.id },
    data: {
      attemptCount: { increment: 1 },
      failureReason: reason,
      ...(challenge.attemptCount + 1 >= challenge.maxAttempts ? { status: 'FAILED' } : {}),
    },
  });
  await escalateHandoverFailure(trip, updated, reason, actorUser);
}

async function escalateHandoverFailure(trip, challenge, reason, actorUser) {
  await prisma.trip.update({
    where: { id: trip.id },
    data: { status: 'HANDOVER_FAILED' },
  });

  await prisma.safetyReport.create({
    data: {
      reportCode: generateCode('SAF', 6),
      bookingId: trip.bookingId,
      tripId: trip.id,
      reportedByUserId: actorUser.id,
      category: 'HANDOVER_FAILURE',
      severity: 'HIGH',
      status: 'ESCALATED',
      description: `Handover verification failed on trip ${trip.tripCode}. Reason: ${reason}. Passenger MUST remain supervised until verified.`,
      immediateActionTaken: 'Handover blocked automatically. Customer & supervisor alerted.',
      escalatedAt: new Date(),
    },
  });

  await recordAuditLog({
    actorUserId: actorUser.id,
    actorRole: actorUser.role,
    action: 'HANDOVER_VERIFICATION_FAILED',
    entityType: 'Trip',
    entityId: trip.id,
    metadata: { verificationId: challenge?.id || null, reason },
  });

  await notifyUser({
    userId: trip.booking.customerId,
    type: 'SAFETY',
    title: 'Handover Verification Failed — Passenger Safe & Supervised',
    message: `A handover check for ${trip.booking.passenger.fullName} did not pass (${reason}). Our captain will keep the passenger supervised while our team verifies identity.`,
    actionUrl: `/customer/trips/${trip.bookingId}`,
  });

  await notifyAdmins({
    type: 'SAFETY',
    title: `Handover Alert: ${trip.tripCode}`,
    message: `${reason}. Immediate supervisor verification may be required.`,
    actionUrl: '/admin/safety',
    metadata: { tripId: trip.id, bookingId: trip.bookingId },
  });

  emitToAdmins('safety:alert', {
    category: 'HANDOVER_FAILURE',
    severity: 'HIGH',
    tripId: trip.id,
    bookingId: trip.bookingId,
    reason,
  });
  emitToBooking(trip.bookingId, 'trip:updated', {
    tripId: trip.id,
    bookingId: trip.bookingId,
    status: 'HANDOVER_FAILED',
  });
}
