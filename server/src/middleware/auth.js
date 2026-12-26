import { prisma } from '../config/db.js';
import { verifyAccessToken } from '../utils/crypto.js';
import { unauthorized, forbidden } from '../utils/errors.js';

export function extractAccessToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies?.ddd_access_token) {
    return req.cookies.ddd_access_token;
  }
  return null;
}

export async function authenticate(req, _res, next) {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      return next(unauthorized('Authentication token is missing', 'AUTH_TOKEN_MISSING'));
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (err) {
      const code = err.name === 'TokenExpiredError' ? 'AUTH_TOKEN_EXPIRED' : 'AUTH_TOKEN_INVALID';
      return next(unauthorized('Invalid or expired session token', code));
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        preferredLanguage: true,
        isActive: true,
        city: true,
        captainProfile: {
          select: {
            id: true,
            verificationStatus: true,
            isAvailable: true,
            backgroundCheckPassed: true,
          },
        },
      },
    });

    if (!user || !user.isActive) {
      return next(unauthorized('User account is unavailable or deactivated', 'AUTH_ACCOUNT_INACTIVE'));
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(unauthorized('Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(forbidden(`Access restricted. Required role: ${allowedRoles.join(' or ')}`, 'ROLE_FORBIDDEN'));
    }
    next();
  };
}

export async function optionalAuthenticate(req, _res, next) {
  const token = extractAccessToken(req);
  if (!token) return next();
  try {
    const decoded = verifyAccessToken(token);
    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: { id: true, email: true, fullName: true, role: true, isActive: true },
    });
    if (user && user.isActive) {
      req.user = user;
    }
  } catch {
    // ignore invalid optional token
  }
  next();
}
