import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { registerSchema, loginSchema } from '../validators/schemas.js';
import {
  registerUser,
  loginUser,
  rotateRefreshToken,
  revokeRefreshToken,
  setAuthCookies,
  clearAuthCookies,
} from '../services/auth.service.js';
import { extractRequestMeta, recordAuditLog } from '../utils/audit.js';
import { sendSuccess } from '../utils/response.js';
import { issueCsrfToken } from '../middleware/csrf.js';
import { prisma } from '../config/db.js';
import { sanitizeUser } from '../utils/geo.js';

const router = Router();

router.get('/csrf', (_req, res) => {
  const csrfToken = issueCsrfToken(res);
  return sendSuccess(res, { message: 'CSRF token issued', data: { csrfToken } });
});

router.post('/register', authLimiter, validate(registerSchema), async (req, res, next) => {
  try {
    const result = await registerUser(req.body, extractRequestMeta(req));
    const csrfToken = setAuthCookies(res, result.accessToken, result.refreshToken);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Account created successfully',
      data: { user: result.user, accessToken: result.accessToken, csrfToken },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', authLimiter, validate(loginSchema), async (req, res, next) => {
  try {
    const result = await loginUser(req.body, extractRequestMeta(req));
    const csrfToken = setAuthCookies(res, result.accessToken, result.refreshToken);
    return sendSuccess(res, {
      message: 'Signed in successfully',
      data: { user: result.user, accessToken: result.accessToken, csrfToken },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const rawRefresh = req.cookies?.ddd_refresh_token || req.body?.refreshToken;
    const result = await rotateRefreshToken(rawRefresh);
    const csrfToken = setAuthCookies(res, result.accessToken, result.refreshToken);
    return sendSuccess(res, {
      message: 'Session refreshed',
      data: { user: result.user, accessToken: result.accessToken, csrfToken },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const rawRefresh = req.cookies?.ddd_refresh_token;
    await revokeRefreshToken(rawRefresh);
    clearAuthCookies(res);
    if (req.user) {
      await recordAuditLog({
        actorUserId: req.user.id,
        actorRole: req.user.role,
        action: 'USER_LOGOUT',
        entityType: 'User',
        entityId: req.user.id,
        ...extractRequestMeta(req),
      });
    }
    return sendSuccess(res, { message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const fullUser = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: {
        captainProfile: { include: { trainings: true } },
        emergencyContacts: { orderBy: { isPrimary: 'desc' } },
      },
    });
    return sendSuccess(res, { data: sanitizeUser(fullUser) });
  } catch (err) {
    next(err);
  }
});

export default router;
