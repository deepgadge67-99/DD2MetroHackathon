# Dadi-Dada Drop

> **Park Far. Care More. We'll Bring Them Safely.**

**Dadi-Dada Drop** is a full-stack accessible mobility and elderly escort platform connecting approved legal parking plazas with crowded commercial destinations. A verified, background-checked, and trained captain accompanies passengers with walking support or mobility equipment, while coordinating booking, consent, outbound escort, return assistance, and multi-factor safe handover.

> **Service Limitation Disclaimer:** This MVP provides **non-medical mobility assistance and human escort services only**. Medical care, clinical lifting, and emergency medical transportation must be arranged separately through qualified medical providers.

---

## Tech Stack

- **Frontend:** React 18, Vite 6, Tailwind CSS 3, React Router DOM 6, Axios, Lucide React, React Leaflet + OpenStreetMap, Recharts, Socket.IO Client, QR (`qrcode` + `jsqr`), Vitest + React Testing Library
- **Backend:** Node.js, Express 4, REST APIs, Socket.IO (authenticated authorized rooms), JWT (access + revocable refresh rotation), bcryptjs, Zod validation, Helmet, CORS, Rate Limiting, Double-submit CSRF protection
- **Database:** PostgreSQL + Prisma ORM (16 required entities + `RefreshToken` + `PricingRule`)
- **Payments:** Razorpay Test Mode with HMAC-SHA256 signature & webhook verification and strict idempotency (clearly separated from production)
- **Notifications:** Database + real-time Socket.IO + optional Firebase Cloud Messaging (FCM) hook
- **Localization:** English (`en`), Hindi (`hi`), and Marathi (`mr`)

---

## Quick Start

### 1. Prerequisites
- Node.js `>= 20`
- PostgreSQL `>= 14` (or Docker Desktop to run `docker compose up -d`)

### 2. Install & Configure Environment
```bash
npm install
cp .env.example server/.env
# Edit server/.env with your PostgreSQL DATABASE_URL and strong random JWT/QR secrets
```

### 3. Start PostgreSQL & Setup Database
```bash
# Option A: Using Docker Compose
docker compose up -d

# Generate Prisma client, push/migrate schema, apply SQL integrity constraints, and seed demo data
npm run db:generate
npm run db:push --workspace=server
psql "$DATABASE_URL" -f server/prisma/constraints.sql   # optional extra DB CHECK & partial unique indexes
npm run db:seed
```

### 4. Run Development Servers
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/v1/health`

### 5. Demo Accounts (Clearly Labelled Demo Seed Data)
All demo accounts share password **`DemoPassword@123`**:

| Role | Email | Notes |
| --- | --- | --- |
| Customer | `customer@dadidadadrop.demo` | Book escorts, generate QR/OTP cards, request return |
| Captain (Verified) | `captain1@dadidadadrop.demo` | Verified + BGV passed + 3/3 trainings approved |
| Captain (Verified) | `captain2@dadidadadrop.demo` | Specialized in visual & hearing support |
| Captain (Pending) | `captain.pending@dadidadadrop.demo` | Blocked from assignment until verified |
| Admin Supervisor | `admin@dadidadadrop.demo` | Approve captains/parking, monitor trips, safety & pricing |
| Parking Partner | `partner@dadidadadrop.demo` | Manage parking lots, meeting points & reports |

---

## Scripts

```bash
npm run dev          # Run Express API + Vite client concurrently
npm run build        # Build production frontend bundle
npm run lint         # ESLint across server & client
npm run test         # Run backend (Vitest + Supertest) & frontend (Vitest + RTL) suites
npm run db:generate  # Generate Prisma client
npm run db:seed      # Seed demo PostgreSQL dataset
```

---

## Documentation
- [Architecture, API Reference & Safety Guide](docs/ARCHITECTURE.md)
- Database Schema: [server/prisma/schema.prisma](server/prisma/schema.prisma)
- PostgreSQL Integrity Constraints: [server/prisma/constraints.sql](server/prisma/constraints.sql)
