import { Router } from 'express';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createPaymentOrderSchema, verifyPaymentSchema, uuidParamSchema } from '../validators/schemas.js';
import {
  createPaymentOrder,
  verifyAndCapturePayment,
  simulateTestModePayment,
  handlePaymentWebhook,
} from '../services/payment.service.js';
import { sendSuccess } from '../utils/response.js';

const router = Router();

// Webhook endpoint (no user auth; verified by HMAC-SHA256 webhook signature)
router.post('/webhook', async (req, res, next) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const result = await handlePaymentWebhook(req.rawBody || req.body, signature);
    return sendSuccess(res, { message: 'Webhook processed', data: result });
  } catch (err) {
    next(err);
  }
});

router.use(authenticate);

router.get('/config', (_req, res) => {
  return sendSuccess(res, {
    data: {
      mode: env.PAYMENT_MODE,
      provider: 'RAZORPAY',
      keyId: env.RAZORPAY_KEY_ID,
      currency: 'INR',
    },
  });
});

router.post('/orders', validate(createPaymentOrderSchema), async (req, res, next) => {
  try {
    const result = await createPaymentOrder(req.body, req.user);
    return sendSuccess(res, {
      statusCode: result.isDuplicate ? 200 : 201,
      message: result.isDuplicate ? 'Existing payment order returned (idempotent)' : 'Payment order created',
      data: result,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/verify', validate(verifyPaymentSchema), async (req, res, next) => {
  try {
    const result = await verifyAndCapturePayment(req.body, req.user);
    return sendSuccess(res, { message: 'Payment verified and confirmed!', data: result });
  } catch (err) {
    next(err);
  }
});

// Clearly separated TEST MODE sandbox payment simulator
router.post('/:id/test-simulate', validate(uuidParamSchema, 'params'), async (req, res, next) => {
  try {
    const result = await simulateTestModePayment(req.params.id, req.user);
    return sendSuccess(res, {
      message: 'Test-mode payment verified with HMAC signature',
      data: result,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/my', async (req, res, next) => {
  try {
    const where = req.user.role === 'ADMIN' ? {} : { userId: req.user.id };
    const payments = await prisma.payment.findMany({
      where,
      include: { booking: { select: { bookingCode: true, destinationName: true, assistanceType: true, status: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return sendSuccess(res, { data: payments });
  } catch (err) {
    next(err);
  }
});

router.get('/', authorize('ADMIN'), async (_req, res, next) => {
  try {
    const payments = await prisma.payment.findMany({
      include: {
        user: { select: { fullName: true, email: true } },
        booking: { select: { bookingCode: true, status: true, destinationName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return sendSuccess(res, { data: payments });
  } catch (err) {
    next(err);
  }
});

export default router;
