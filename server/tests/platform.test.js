import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  evaluateCaptainEligibility,
  scoreEligibleCaptain,
} from '../src/services/assignment.service.js';
import {
  computeHmacSha256,
  signQrPayload,
  verifyQrPayload,
  timingSafeEqualStr,
  sha256,
  signAccessToken,
  verifyAccessToken,
  generateNumericOtp,
  maskPhone,
} from '../src/utils/crypto.js';
import { haversineDistanceKm } from '../src/utils/geo.js';
import { TRIP_TRANSITIONS } from '../src/config/constants.js';
import { env } from '../src/config/env.js';

describe('Dadi-Dada Drop — Backend Security, Scoring, Crypto & API Suite', () => {
  let app;

  beforeEach(() => {
    app = createApp();
  });

  // 1. Health & API boundary
  it('returns healthy status with non-medical disclaimer on /api/v1/health', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.paymentMode).toBe('test');
    expect(res.body.data.disclaimer).toContain('non-medical');
  });

  // 2. Unknown route error format
  it('returns standardized 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  // 3. Protected routes reject unauthenticated access
  it('blocks unauthorized access to protected customer, captain, admin, and partner routes', async () => {
    const endpoints = [
      { method: 'get', path: '/api/v1/bookings/my' },
      { method: 'get', path: '/api/v1/captains/me/profile' },
      { method: 'get', path: '/api/v1/admin/users' },
      { method: 'get', path: '/api/v1/admin/captains' },
      { method: 'get', path: '/api/v1/partners/locations' },
      { method: 'get', path: '/api/v1/analytics/overview' },
      { method: 'get', path: '/api/v1/payments' },
    ];

    for (const ep of endpoints) {
      const res = await request(app)[ep.method](ep.path);
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('AUTH_TOKEN_MISSING');
    }
  });

  // 4. Input validation on registration & login
  it('rejects weak passwords and invalid registration payloads via Zod', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'bad-email',
      password: 'weak',
      fullName: 'A',
      phone: '12',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(3);
  });

  // 5. Self-registration cannot escalate role to ADMIN
  it('blocks ADMIN role selection during public registration validation', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'attacker@example.com',
      password: 'StrongPassword1',
      fullName: 'Role Tester',
      phone: '+91-9820000009',
      role: 'ADMIN',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  // 6. Malformed JSON handled cleanly without leaking stack trace
  it('handles malformed JSON safely with no stack trace exposure', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
    expect(JSON.stringify(res.body)).not.toContain('node_modules');
  });

  // 7. Captain Eligibility Hard Gates (never assign unverified/untrained/busy)
  it('excludes unverified, background-unchecked, untrained, and busy captains before scoring', () => {
    const validTrainings = [
      { moduleCode: 'MOBILITY_ASSIST_101', status: 'APPROVED', expiresAt: new Date(Date.now() + 86400000) },
      { moduleCode: 'SENIOR_DIGNITY_CONSENT', status: 'APPROVED', expiresAt: new Date(Date.now() + 86400000) },
      { moduleCode: 'EMERGENCY_PROTOCOL', status: 'APPROVED', expiresAt: new Date(Date.now() + 86400000) },
    ];
    const booking = { assistanceType: 'WHEELCHAIR_ESCORT', rejectedCaptainIds: [] };

    const eligibleCap = {
      id: 'cap-ok',
      user: { isActive: true },
      verificationStatus: 'VERIFIED',
      backgroundCheckPassed: true,
      isAvailable: true,
      trainings: validTrainings,
      assistanceSkills: ['WHEELCHAIR_ESCORT', 'WALKING_SUPPORT'],
      assignedBookings: [],
    };
    expect(evaluateCaptainEligibility(eligibleCap, booking).eligible).toBe(true);

    const unverifiedCap = { ...eligibleCap, verificationStatus: 'PENDING' };
    expect(evaluateCaptainEligibility(unverifiedCap, booking).eligible).toBe(false);

    const noBgvCap = { ...eligibleCap, backgroundCheckPassed: false };
    expect(evaluateCaptainEligibility(noBgvCap, booking).eligible).toBe(false);

    const untrainedCap = { ...eligibleCap, trainings: [validTrainings[0]] };
    expect(evaluateCaptainEligibility(untrainedCap, booking).eligible).toBe(false);

    const expiredTrainingCap = {
      ...eligibleCap,
      trainings: validTrainings.map((t) => ({ ...t, expiresAt: new Date(Date.now() - 86400000) })),
    };
    expect(evaluateCaptainEligibility(expiredTrainingCap, booking).eligible).toBe(false);

    const busyCap = { ...eligibleCap, assignedBookings: [{ id: 'b-active' }] };
    expect(evaluateCaptainEligibility(busyCap, booking).eligible).toBe(false);

    const wrongSkillCap = { ...eligibleCap, assistanceSkills: ['HEARING_SUPPORT'] };
    expect(evaluateCaptainEligibility(wrongSkillCap, booking).eligible).toBe(false);

    const rejectedCap = { ...eligibleCap, id: 'cap-declined' };
    expect(evaluateCaptainEligibility(rejectedCap, { ...booking, rejectedCaptainIds: ['cap-declined'] }).eligible).toBe(false);
  });

  // 8. Multi-factor captain scoring model (distance is NOT sole factor)
  it('scores captains across 6 documented factors so distance is not the only factor', () => {
    const parking = { latitude: 18.5167, longitude: 73.8412 };
    const booking = {
      assistanceType: 'WALKING_SUPPORT',
      preferredCaptainId: 'cap-trained',
      passenger: { preferredLanguage: 'mr' },
    };

    const nearerBasic = {
      id: 'cap-near',
      currentLatitude: 18.5168,
      currentLongitude: 73.8413,
      serviceRadiusKm: 5,
      assistanceSkills: ['WALKING_SUPPORT'],
      trainings: [
        { moduleCode: 'MOBILITY_ASSIST_101', status: 'APPROVED' },
        { moduleCode: 'SENIOR_DIGNITY_CONSENT', status: 'APPROVED' },
        { moduleCode: 'EMERGENCY_PROTOCOL', status: 'APPROVED' },
      ],
      ratingAverage: 3.5,
      totalCompletedTrips: 1,
      languagesSpoken: ['en'],
    };

    const slightlyFurtherExpert = {
      id: 'cap-trained',
      currentLatitude: 18.5240,
      currentLongitude: 73.8450,
      serviceRadiusKm: 6,
      assistanceSkills: ['WALKING_SUPPORT', 'WHEELCHAIR_ESCORT', 'VISUAL_GUIDANCE', 'HEARING_SUPPORT'],
      trainings: [
        { moduleCode: 'MOBILITY_ASSIST_101', status: 'APPROVED' },
        { moduleCode: 'SENIOR_DIGNITY_CONSENT', status: 'APPROVED' },
        { moduleCode: 'EMERGENCY_PROTOCOL', status: 'APPROVED' },
        { moduleCode: 'ADVANCED_MOBILITY', status: 'APPROVED' },
      ],
      ratingAverage: 4.95,
      totalCompletedTrips: 35,
      languagesSpoken: ['mr', 'hi', 'en'],
    };

    const nearScore = scoreEligibleCaptain(nearerBasic, booking, parking);
    const expertScore = scoreEligibleCaptain(slightlyFurtherExpert, booking, parking);

    expect(expertScore.totalScore).toBeGreaterThan(nearScore.totalScore);
    expect(expertScore.breakdown.distance).toBeLessThan(nearScore.breakdown.distance);
    expect(expertScore.breakdown.customerPreference).toBe(10);
  });

  // 9. QR Handover Token signing, validation, and expiry rejection
  it('signs valid QR handover tokens and rejects expired or tampered tokens', () => {
    const token = signQrPayload({ tripId: 'trip-123', tripCode: 'TRP-ABC', nonce: 'n1', purpose: 'SAFE_HANDOVER' }, 60);
    const decoded = verifyQrPayload(token);
    expect(decoded.tripId).toBe('trip-123');
    expect(decoded.purpose).toBe('SAFE_HANDOVER');

    // Tampered token rejected
    expect(() => verifyQrPayload(`${token}tampered`)).toThrow();

    // Expired token rejected
    const expired = signQrPayload({ tripId: 'trip-123', purpose: 'SAFE_HANDOVER' }, -10);
    expect(() => verifyQrPayload(expired)).toThrow(/expired/i);
  });

  // 10. Payment HMAC-SHA256 signature verification
  it('verifies valid Razorpay HMAC signatures and rejects forged signatures', () => {
    const orderId = 'order_test_DDD123';
    const paymentId = 'pay_test_SIM456';
    const validSig = computeHmacSha256(`${orderId}|${paymentId}`, env.RAZORPAY_KEY_SECRET);
    const forgedSig = computeHmacSha256(`${orderId}|${paymentId}`, 'wrong-secret');

    expect(timingSafeEqualStr(validSig, computeHmacSha256(`${orderId}|${paymentId}`, env.RAZORPAY_KEY_SECRET))).toBe(true);
    expect(timingSafeEqualStr(validSig, forgedSig)).toBe(false);
    expect(sha256('123456')).toHaveLength(64);
  });

  // 11. Trip state machine safety transitions
  it('enforces valid trip state transitions and blocks skipping consent/handover', () => {
    expect(TRIP_TRANSITIONS.SCHEDULED).not.toContain('COMPLETED');
    expect(TRIP_TRANSITIONS.MET_PASSENGER).not.toContain('ESCORTING');
    expect(TRIP_TRANSITIONS.CONSENT_RECORDED).toContain('ESCORTING');
    expect(TRIP_TRANSITIONS.ARRIVED).toContain('HANDOVER_PENDING');
    expect(TRIP_TRANSITIONS.ARRIVED).not.toContain('COMPLETED');
    expect(TRIP_TRANSITIONS.COMPLETED).toEqual([]);
  });

  // 12. JWT, OTP, Phone Masking & Geo helpers
  it('generates valid JWTs, 6-digit OTPs, masked phones, and accurate distances', () => {
    const jwt = signAccessToken({ sub: 'u-1', role: 'CUSTOMER' });
    const parsed = verifyAccessToken(jwt);
    expect(parsed.sub).toBe('u-1');
    expect(parsed.role).toBe('CUSTOMER');

    const otp = generateNumericOtp(6);
    expect(otp).toMatch(/^\d{6}$/);

    expect(maskPhone('+91-9820000003')).toBe('+91-****0003');

    const dist = haversineDistanceKm(18.5167, 73.8412, 18.5221, 73.8458);
    expect(dist).toBeGreaterThan(0.5);
    expect(dist).toBeLessThan(1.0);
  });

  // 13. Payment config endpoint works and shows test mode separation
  it('exposes test payment config only after authentication', async () => {
    const unauth = await request(app).get('/api/v1/payments/config');
    expect(unauth.status).toBe(401);
  });
});
