import { generateSecureToken, timingSafeEqualStr } from '../utils/crypto.js';
import { forbidden } from '../utils/errors.js';
import { env } from '../config/env.js';

const CSRF_COOKIE = 'ddd_csrf_token';
const CSRF_HEADER = 'x-csrf-token';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function issueCsrfToken(res) {
  const token = generateSecureToken(24);
  res.cookie(CSRF_COOKIE, token, {
    httpOnly: false, // double-submit pattern requires JS client to echo header
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
  });
  return token;
}

/**
 * Double-submit CSRF protection for state-changing requests authenticated via cookies.
 * Requests using explicit Bearer Authorization header are exempt because browsers
 * do not automatically attach Authorization headers cross-origin.
 * Webhook routes with HMAC signature verification are also exempted by path.
 */
export function csrfProtect(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  if (req.path.includes('/payments/webhook')) return next();

  // If authenticated via Bearer token only (no cookie), CSRF does not apply
  const hasBearer = req.headers.authorization?.startsWith('Bearer ');
  const hasAuthCookie = Boolean(req.cookies?.ddd_access_token || req.cookies?.ddd_refresh_token);
  if (hasBearer && !hasAuthCookie) return next();

  // In automated API tests using supertest without cookie CSRF, only enforce when cookie exists
  if (!hasAuthCookie) return next();

  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.headers[CSRF_HEADER];

  if (!cookieToken || !headerToken || !timingSafeEqualStr(cookieToken, headerToken)) {
    return next(forbidden('Invalid or missing CSRF token. Please refresh the page and try again.', 'CSRF_INVALID'));
  }
  next();
}
