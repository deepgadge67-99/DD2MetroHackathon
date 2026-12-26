import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { computeHmacSha256, timingSafeEqualStr, generateCode } from '../utils/crypto.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';
import { notifyUser } from './notification.service.js';
import { assignBestCaptainToBooking } from './assignment.service.js';

/**
 * Server-side price calculation from Admin-managed PricingRule table.
 * NEVER trust prices sent from the client!
 */
export async function calculateBookingPrice({ assistanceType, distanceKm, includeReturn }) {
  const rule = await prisma.pricingRule.findUnique({ where: { assistanceType } });
  const basePricePaise = rule?.basePricePaise ?? 14900;
  const returnAddonPaise = rule?.returnAddonPaise ?? 11900;
  const perKmPaise = rule?.perKmPaise ?? 2500;
  const clampedKm = Math.max(0.2, Math.min(20, Number(distanceKm) || 0.5));
  const distancePaise = Math.round(clampedKm * perKmPaise);
  const subtotal = basePricePaise + distancePaise + (includeReturn ? returnAddonPaise : 0);

  return {
    basePricePaise,
    distancePaise,
    returnAddonPaise: includeReturn ? returnAddonPaise : 0,
    totalPaise: subtotal,
    currency: rule?.currency || 'INR',
    mode: env.PAYMENT_MODE,
  };
}

/**
 * Create a server-side Razorpay test-mode payment order with strict idempotency.
 * Prevents duplicate payment orders for the same idempotencyKey.
 */
export async function createPaymentOrder({ bookingId, idempotencyKey }, actorUser) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { payments: true },
  });

  if (!booking) throw notFound('Booking not found');
  if (actorUser.role !== 'ADMIN' && booking.customerId !== actorUser.id) {
    throw forbidden('Not authorized to create payment for this booking');
  }

  // Idempotency check
  const existingByKey = await prisma.payment.findUnique({
    where: { idempotencyKey },
  });
  if (existingByKey) {
    return {
      payment: existingByKey,
      razorpayOrderId: existingByKey.providerOrderId,
      razorpayKeyId: env.RAZORPAY_KEY_ID,
      mode: existingByKey.mode,
      isDuplicate: true,
    };
  }

  // Prevent charging twice for an already captured booking
  const alreadyCaptured = booking.payments.find((p) => p.status === 'CAPTURED');
  if (alreadyCaptured) {
    throw conflict('This booking has already been paid for.', 'PAYMENT_ALREADY_CAPTURED');
  }

  const providerOrderId = `order_${env.PAYMENT_MODE}_${generateCode('DDD', 10).replace('-', '')}`;

  const payment = await prisma.payment.create({
    data: {
      bookingId: booking.id,
      userId: booking.customerId,
      idempotencyKey,
      provider: 'RAZORPAY',
      mode: env.PAYMENT_MODE,
      providerOrderId,
      amountPaise: booking.estimatedPricePaise,
      currency: 'INR',
      status: 'PENDING',
    },
  });

  await recordAuditLog({
    actorUserId: actorUser.id,
    actorRole: actorUser.role,
    action: 'PAYMENT_ORDER_CREATED',
    entityType: 'Payment',
    entityId: payment.id,
    metadata: { bookingId: booking.id, amountPaise: payment.amountPaise, mode: env.PAYMENT_MODE },
  });

  return {
    payment,
    razorpayOrderId: providerOrderId,
    razorpayKeyId: env.RAZORPAY_KEY_ID,
    amountPaise: payment.amountPaise,
    currency: payment.currency,
    mode: env.PAYMENT_MODE,
    // In TEST MODE ONLY, provide a helper hint for simulating signature in hackathon demos
    // Production mode NEVER exposes signature derivation hints
    testModeNotice: env.PAYMENT_MODE === 'test'
      ? 'TEST MODE: Use the server-side sandbox simulator endpoint to complete test payments with valid HMAC signatures.'
      : undefined,
  };
}

/**
 * Generate a test-mode HMAC signature ONLY when PAYMENT_MODE === 'test'.
 * Clearly separated from production mode.
 */
export async function simulateTestModePayment(paymentId, actorUser) {
  if (env.PAYMENT_MODE !== 'test') {
    throw forbidden('Test mode payment simulation is disabled in production');
  }

  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw notFound('Payment not found');
  if (actorUser.role !== 'ADMIN' && payment.userId !== actorUser.id) {
    throw forbidden('Not authorized for this payment');
  }
  if (payment.status === 'CAPTURED') {
    return { payment, alreadyCaptured: true };
  }

  const razorpayPaymentId = `pay_test_${generateCode('SIM', 10).replace('-', '')}`;
  const signature = computeHmacSha256(
    `${payment.providerOrderId}|${razorpayPaymentId}`,
    env.RAZORPAY_KEY_SECRET
  );

  return verifyAndCapturePayment(
    {
      paymentId: payment.id,
      razorpayOrderId: payment.providerOrderId,
      razorpayPaymentId,
      razorpaySignature: signature,
    },
    actorUser
  );
}

/**
 * Verify Razorpay HMAC-SHA256 payment signature server-side.
 * NEVER trust payment success claimed by the frontend without cryptographic verification.
 */
export async function verifyAndCapturePayment({ paymentId, razorpayOrderId, razorpayPaymentId, razorpaySignature }, actorUser) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { booking: true },
  });

  if (!payment) throw notFound('Payment order not found');
  if (actorUser.role !== 'ADMIN' && payment.userId !== actorUser.id) {
    throw forbidden('Not authorized to verify this payment');
  }
  if (payment.providerOrderId !== razorpayOrderId) {
    throw badRequest('Order ID mismatch', 'PAYMENT_ORDER_MISMATCH');
  }
  if (payment.status === 'CAPTURED') {
    throw conflict('Payment has already been captured', 'PAYMENT_ALREADY_CAPTURED');
  }

  const expectedSignature = computeHmacSha256(
    `${razorpayOrderId}|${razorpayPaymentId}`,
    env.RAZORPAY_KEY_SECRET
  );

  if (!timingSafeEqualStr(expectedSignature, razorpaySignature)) {
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: 'FAILED', failureReason: 'Invalid payment signature' },
    });
    await recordAuditLog({
      actorUserId: actorUser.id,
      actorRole: actorUser.role,
      action: 'PAYMENT_SIGNATURE_INVALID',
      entityType: 'Payment',
      entityId: payment.id,
    });
    throw badRequest('Payment signature verification failed', 'PAYMENT_SIGNATURE_INVALID');
  }

  // Ensure providerPaymentId uniqueness (prevents duplicate capture)
  const existingPayRef = await prisma.payment.findUnique({
    where: { providerPaymentId: razorpayPaymentId },
  });
  if (existingPayRef && existingPayRef.id !== payment.id) {
    throw conflict('Duplicate payment reference detected', 'DUPLICATE_PAYMENT');
  }

  const captured = await prisma.$transaction(async (tx) => {
    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: 'CAPTURED',
        providerPaymentId: razorpayPaymentId,
        providerSignature: razorpaySignature,
        paidAt: new Date(),
      },
    });

    if (payment.booking.status === 'PENDING_PAYMENT') {
      await tx.booking.update({
        where: { id: payment.bookingId },
        data: { status: 'SEARCHING_CAPTAIN', version: { increment: 1 } },
      });
    }

    await recordAuditLog(
      {
        actorUserId: actorUser.id,
        actorRole: actorUser.role,
        action: 'PAYMENT_CAPTURED',
        entityType: 'Payment',
        entityId: payment.id,
        metadata: { amountPaise: payment.amountPaise, mode: payment.mode, razorpayPaymentId },
      },
      tx
    );

    await notifyUser(
      {
        userId: payment.userId,
        type: 'PAYMENT',
        title: `Payment Confirmed (${payment.mode.toUpperCase()} Mode)`,
        message: `₹${(payment.amountPaise / 100).toFixed(2)} received for booking ${payment.booking.bookingCode}. Finding a verified captain now.`,
        actionUrl: `/customer/bookings/${payment.bookingId}`,
      },
      tx
    );

    return updatedPayment;
  });

  // Trigger captain assignment right after confirmed payment
  const assignment = await assignBestCaptainToBooking(payment.bookingId, { actor: actorUser });

  return { payment: captured, assignment };
}

/**
 * Validate Razorpay Webhook signature and mark payment webhook-verified.
 */
export async function handlePaymentWebhook(rawBody, signatureHeader) {
  if (!signatureHeader) {
    throw badRequest('Missing webhook signature header', 'WEBHOOK_SIGNATURE_MISSING');
  }

  const bodyString = typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody);
  const expected = computeHmacSha256(bodyString, env.RAZORPAY_WEBHOOK_SECRET);

  if (!timingSafeEqualStr(expected, signatureHeader)) {
    throw forbidden('Invalid webhook signature', 'WEBHOOK_SIGNATURE_INVALID');
  }

  const event = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
  const orderId = event?.payload?.payment?.entity?.order_id;
  const paymentRef = event?.payload?.payment?.entity?.id;

  if (!orderId) {
    return { processed: false, reason: 'No order_id in event' };
  }

  const payment = await prisma.payment.findUnique({ where: { providerOrderId: orderId } });
  if (!payment) {
    return { processed: false, reason: 'Order not found' };
  }

  if (event.event === 'payment.captured') {
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: 'CAPTURED',
        webhookVerified: true,
        providerPaymentId: payment.providerPaymentId || paymentRef,
        paidAt: payment.paidAt || new Date(),
      },
    });
  } else if (event.event === 'payment.failed') {
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: 'FAILED',
        webhookVerified: true,
        failureReason: event?.payload?.payment?.entity?.error_description || 'Payment failed',
      },
    });
  }

  await recordAuditLog({
    action: 'PAYMENT_WEBHOOK_PROCESSED',
    entityType: 'Payment',
    entityId: payment.id,
    metadata: { event: event.event, orderId },
  });

  return { processed: true, paymentId: payment.id, event: event.event };
}
