import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function generateSecureToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function generateNumericOtp(digits = 6) {
  const min = 10 ** (digits - 1);
  const max = 10 ** digits;
  return String(crypto.randomInt(min, max));
}

export function generateCode(prefix, length = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars[crypto.randomInt(0, chars.length)];
  }
  return `${prefix}-${result}`;
}

export function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signAccessToken(payload) {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    issuer: 'dadi-dada-drop',
    audience: 'dadi-dada-drop-web',
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: 'dadi-dada-drop',
    audience: 'dadi-dada-drop-web',
  });
}

export function signRefreshToken(payload) {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN,
    issuer: 'dadi-dada-drop',
  });
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, env.JWT_REFRESH_SECRET, {
    issuer: 'dadi-dada-drop',
  });
}

export function signQrPayload(payload, ttlSeconds = env.QR_TOKEN_TTL_SECONDS) {
  return jwt.sign(payload, env.QR_TOKEN_SECRET, {
    expiresIn: ttlSeconds,
    issuer: 'dadi-dada-drop-handover',
  });
}

export function verifyQrPayload(token) {
  return jwt.verify(token, env.QR_TOKEN_SECRET, {
    issuer: 'dadi-dada-drop-handover',
  });
}

export function maskPhone(phone = '') {
  const cleaned = String(phone).trim();
  if (cleaned.length < 6) return '****';
  return `${cleaned.slice(0, 4)}****${cleaned.slice(-4)}`;
}

export function computeHmacSha256(message, secret) {
  return crypto.createHmac('sha256', secret).update(message).digest('hex');
}
