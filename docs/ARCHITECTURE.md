# Dadi-Dada Drop — Architecture, API & Safety Guide

## 1. Monorepo Layout
```text
Dadi-Dada-Drop/
├── client/                  # React + Vite + Tailwind + Leaflet + Recharts + Socket.IO Client
│   └── src/
│       ├── components/      # Accessible UI primitives, Map, QR Handover/Scanner
│       ├── context/         # Auth, Language (en/hi/mr), Toast (aria-live), Socket
│       ├── i18n/            # English, Hindi, Marathi dictionary
│       ├── layouts/         # PublicLayout & DashboardLayout
│       ├── pages/           # public, customer, captain, admin, partner
│       ├── services/        # Axios instance with JWT refresh & CSRF double-submit
│       └── tests/           # Vitest + React Testing Library suite
├── server/                  # Node.js + Express + Socket.IO + Prisma + Zod
│   ├── prisma/              # schema.prisma, seed.js, constraints.sql, migrations/
│   ├── src/
│   │   ├── config/          # env validation, Prisma client, Socket.IO rooms, constants
│   │   ├── middleware/      # authenticate, authorize, validate, rateLimit, csrf, errorHandler
│   │   ├── routes/          # 12 modular REST API groups under /api/v1/*
│   │   ├── services/        # auth, assignment scoring, handover QR/OTP, payment, notifications
│   │   ├── utils/           # crypto, geo, response envelope, errors, audit log
│   │   └── validators/      # Zod request schemas
│   └── tests/               # Vitest + Supertest test suite
├── docs/
├── docker-compose.yml
└── .env.example
```

## 2. Captain Assignment Scoring Model (100 Points)

### Hard Eligibility Gates (Enforced BEFORE Scoring)
Any captain failing **even one** check is excluded:
1. User account is active (`isActive === true`)
2. Identity verified (`verificationStatus === 'VERIFIED'`)
3. Background check passed (`backgroundCheckPassed === true`)
4. Currently available (`isAvailable === true`)
5. Has NOT previously declined this booking
6. All 3 required training modules are `APPROVED` and unexpired:
   - `MOBILITY_ASSIST_101`
   - `SENIOR_DIGNITY_CONSENT`
   - `EMERGENCY_PROTOCOL`
7. Possesses matching `assistanceType` competency
8. Has zero other active assignments (enforced transactionally + DB partial unique index `uniq_active_captain_booking`)

### Weighted Score
| Factor | Max Points | Rationale |
| --- | --- | --- |
| Assistance Competency Match | 25 | Primary skill + versatility bonus |
| Distance to Parking Lot | 25 | Never the sole deciding factor |
| Training Depth | 15 | Rewards completed & current modules |
| Service & Safety Rating | 15 | Reflects verified family feedback |
| Workload Balance | 10 | Prevents overloading a single captain |
| Customer & Language Preference | 10 | Matches preferred captain & en/hi/mr language |

## 3. Safe Multi-Factor Handover Protocol
A QR code alone is **never** proof of identity:
1. Short-lived signed QR token (default TTL: 300s) + SHA-256 hash stored server-side.
2. Secondary 6-digit numeric OTP (hashed with SHA-256) shared verbally by the customer/recipient.
3. Printed Trip Card manual code fallback (`CARD-XXXXXX`) for passengers without smartphones.
4. Authorized recipient name check + explicit passenger consent confirmation.
5. Atomic conditional update (`status: 'PENDING'`) blocks replay attacks and concurrent double consumption.
6. Any failure logs an audit event, marks trip `HANDOVER_FAILED`, keeps the passenger supervised, creates an escalated `SafetyReport`, and notifies both the customer and Admin Supervisors in real time.

## 4. API Route Groups (`/api/v1/*`)
- `/api/v1/health` — Service health & non-medical disclaimer
- `/api/v1/auth` — Register, login, refresh, logout, CSRF token, `/me`
- `/api/v1/users` — Profile updates & emergency contacts CRUD
- `/api/v1/captains` — Verified list, onboarding, training records, availability, assignments accept/reject, earnings
- `/api/v1/parking` — Approved lots, pricing preview, partner/admin creation, updates, meeting points
- `/api/v1/bookings` — Price estimate, create, list my, detail, assign, return-request, cancel, feedback
- `/api/v1/trips` — Detail, consent recording, strict state-machine status transition, opt-in GPS, handover challenge & verify
- `/api/v1/safety` — Incident/SOS reporting, supervisor review, audit logs
- `/api/v1/payments` — Config, idempotent order creation, HMAC signature verification, test-mode simulator, webhook, history
- `/api/v1/admin` — Users, captain/training reviews, parking approvals, bookings, active trips, feedback, pricing rules
- `/api/v1/partners` — Partner-scoped locations, data-minimized booking coordination, utilization reports
- `/api/v1/notifications` — Notification inbox, mark read, mark all read
- `/api/v1/analytics` — Overview KPIs, breakdowns, daily trend, CSV report export

## 5. Production Deployment Checklist
- Set `NODE_ENV=production`, `PAYMENT_MODE=production`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=strict`.
- Supply strong random 64-char secrets for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `QR_TOKEN_SECRET`.
- Configure live Razorpay keys and webhook secret; note that `/payments/:id/test-simulate` automatically returns `403 Forbidden` when `PAYMENT_MODE !== 'test'`.
- Serve frontend behind HTTPS and restrict `CLIENT_ORIGIN` to the exact production domain.
- Run `npm run db:migrate --workspace=server` and apply `server/prisma/constraints.sql`.
