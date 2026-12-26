import bcrypt from 'bcryptjs';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  sha256,
} from '../utils/crypto.js';
import { conflict, unauthorized } from '../utils/errors.js';
import { sanitizeUser } from '../utils/geo.js';
import { recordAuditLog } from '../utils/audit.js';
import { issueCsrfToken } from '../middleware/csrf.js';

const ACCESS_COOKIE = 'ddd_access_token';
const REFRESH_COOKIE = 'ddd_refresh_token';

function parseDurationMs(expr) {
  const match = /^(\d+)([smhd])$/.exec(String(expr));
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const val = Number(match[1]);
  const unit = match[2];
  const map = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return val * map[unit];
}

export function setAuthCookies(res, accessToken, refreshToken) {
  res.cookie(ACCESS_COOKIE, accessToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    maxAge: parseDurationMs(env.JWT_ACCESS_EXPIRES_IN),
    path: '/',
  });
  res.cookie(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    maxAge: parseDurationMs(env.JWT_REFRESH_EXPIRES_IN),
    path: '/api/v1/auth',
  });
  return issueCsrfToken(res);
}

export function clearAuthCookies(res) {
  res.clearCookie(ACCESS_COOKIE, { path: '/' });
  res.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth' });
  res.clearCookie('ddd_csrf_token', { path: '/' });
}

async function issueTokenPair(user) {
  const accessToken = signAccessToken({ sub: user.id, role: user.role });
  const refreshToken = signRefreshToken({ sub: user.id, role: user.role });
  const expiresAt = new Date(Date.now() + parseDurationMs(env.JWT_REFRESH_EXPIRES_IN));

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(refreshToken),
      expiresAt,
    },
  });

  return { accessToken, refreshToken };
}

export async function registerUser(data, meta = {}) {
  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) {
    throw conflict('An account with this email address already exists', 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(data.password, 10);

  // Never allow self-registration as ADMIN (security boundary)
  const safeRole = ['CUSTOMER', 'CAPTAIN', 'PARKING_PARTNER'].includes(data.role)
    ? data.role
    : 'CUSTOMER';

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email: data.email,
        passwordHash,
        fullName: data.fullName,
        phone: data.phone,
        role: safeRole,
        preferredLanguage: data.preferredLanguage || 'en',
        city: data.city || null,
        addressLine: data.addressLine || null,
      },
    });

    if (safeRole === 'CAPTAIN') {
      await tx.captain.create({
        data: {
          userId: created.id,
          verificationStatus: 'PENDING',
          isAvailable: false,
          assistanceSkills: [],
        },
      });
    }

    await recordAuditLog(
      {
        actorUserId: created.id,
        actorRole: safeRole,
        action: 'USER_REGISTERED',
        entityType: 'User',
        entityId: created.id,
        ...meta,
      },
      tx
    );

    return created;
  });

  const { accessToken, refreshToken } = await issueTokenPair(user);
  const fullUser = await prisma.user.findUnique({
    where: { id: user.id },
    include: { captainProfile: true },
  });

  return { user: sanitizeUser(fullUser), accessToken, refreshToken };
}

export async function loginUser({ email, password }, meta = {}) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: { captainProfile: true },
  });

  if (!user || !user.isActive) {
    throw unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    await recordAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'LOGIN_FAILED',
      entityType: 'User',
      entityId: user.id,
      ...meta,
    });
    throw unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const { accessToken, refreshToken } = await issueTokenPair(user);

  await recordAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user.id,
    ...meta,
  });

  return { user: sanitizeUser(user), accessToken, refreshToken };
}

export async function rotateRefreshToken(rawToken) {
  if (!rawToken) throw unauthorized('Refresh token missing', 'REFRESH_MISSING');

  try {
    verifyRefreshToken(rawToken);
  } catch {
    throw unauthorized('Invalid or expired refresh token', 'REFRESH_INVALID');
  }

  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: sha256(rawToken) },
    include: { user: { include: { captainProfile: true } } },
  });

  if (!stored || stored.revokedAt || new Date(stored.expiresAt) < new Date() || !stored.user.isActive) {
    throw unauthorized('Refresh token has been revoked or expired', 'REFRESH_REVOKED');
  }

  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });

  const { accessToken, refreshToken } = await issueTokenPair(stored.user);
  return { user: sanitizeUser(stored.user), accessToken, refreshToken };
}

export async function revokeRefreshToken(rawToken) {
  if (!rawToken) return;
  await prisma.refreshToken.updateMany({
    where: { tokenHash: sha256(rawToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
