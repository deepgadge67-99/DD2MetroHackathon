import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { allowedOrigins, env } from './config/env.js';
import { SERVICE_DISCLAIMER } from './config/constants.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { csrfProtect } from './middleware/csrf.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { sendSuccess } from './utils/response.js';

import authRoutes from './routes/auth.routes.js';
import usersRoutes from './routes/users.routes.js';
import captainsRoutes from './routes/captains.routes.js';
import parkingRoutes from './routes/parking.routes.js';
import bookingsRoutes from './routes/bookings.routes.js';
import tripsRoutes from './routes/trips.routes.js';
import safetyRoutes from './routes/safety.routes.js';
import paymentsRoutes from './routes/payments.routes.js';
import adminRoutes from './routes/admin.routes.js';
import partnersRoutes from './routes/partners.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';

export function createApp() {
  const app = express();

  if (env.TRUST_PROXY > 0) {
    app.set('trust proxy', env.TRUST_PROXY);
  }

  // Security headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // Restricted CORS
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Razorpay-Signature'],
    })
  );

  app.use(cookieParser());
  app.use(
    express.json({
      limit: '1mb',
      verify(req, _res, buf) {
        // Capture raw body for webhook HMAC verification
        if (req.originalUrl?.includes('/payments/webhook')) {
          req.rawBody = buf.toString('utf8');
        }
      },
    })
  );
  app.use(express.urlencoded({ extended: false }));

  if (env.NODE_ENV !== 'test') {
    app.use(morgan('short'));
  }

  app.use('/api', apiLimiter);
  app.use('/api', csrfProtect);

  // Health endpoint
  app.get('/api/v1/health', (_req, res) => {
    return sendSuccess(res, {
      message: 'Dadi-Dada Drop API is running',
      data: {
        status: 'ok',
        service: 'dadi-dada-drop-api',
        paymentMode: env.PAYMENT_MODE,
        disclaimer: SERVICE_DISCLAIMER,
        timestamp: new Date().toISOString(),
      },
    });
  });

  // Mount all 12 required API route groups
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', usersRoutes);
  app.use('/api/v1/captains', captainsRoutes);
  app.use('/api/v1/parking', parkingRoutes);
  app.use('/api/v1/bookings', bookingsRoutes);
  app.use('/api/v1/trips', tripsRoutes);
  app.use('/api/v1/safety', safetyRoutes);
  app.use('/api/v1/payments', paymentsRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/partners', partnersRoutes);
  app.use('/api/v1/notifications', notificationsRoutes);
  app.use('/api/v1/analytics', analyticsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
