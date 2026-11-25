# EcoDrop Suite

**Hyperlocal Circular Waste & Reverse Logistics Platform** — a decoupled full-stack web application for location-aware recyclable waste collection, scheduled pickup dispatch, field weighing verification, and an auditable append-only Eco-Points ledger.

---

## Key Engineering Highlights

- **Decoupled Monorepo Architecture:** Separate React + Vite TypeScript SPA (`client/`) and Express + Prisma TypeScript REST/SSE API (`server/`) backed by Dockerized PostgreSQL 16 on isolated host port `5433`.
- **Append-Only Atomic Ledger (`PointLedger`):** All point mutations (`CREDIT`, `DEBIT`, `HOLD`, `REFUND`) run inside `prisma.$transaction()` with PostgreSQL row-level locking (`SELECT ... FOR UPDATE`) and conditional atomic stock decrements to prevent double-spend and negative inventory under concurrent requests.
- **Strict Finite State Machine (FSM) + Audit Trail:** Order lifecycle transitions (`PENDING -> ASSIGNED -> ON_THE_WAY -> COMPLETED | CANCELLED` for `PICKUP`; `PENDING -> COMPLETED | CANCELLED` for `SELF_DROPOFF`) are enforced centrally with immutable `OrderStatusHistory` records and terminal-state guards (`409 Conflict`).
- **Spatial Haversine & Weighted Smart Dispatch:** Server-side Haversine distance sorting for public drop-point discovery (`<70%` Available, `70–95%` Near Full, `>95%` Full) and weighted collector recommendations (55% distance + 45% daily active workload).
- **Snapshot-Safe Tariff & Discrepancy Enforcement:** Category rates (`pointsPerKgSnapshot`, `co2FactorSnapshot`) are frozen on `OrderItem` creation so future tariff updates never alter historical orders; weighing discrepancies `> 20%` require mandatory `collectorNotes`.
- **Unidirectional Real-Time Updates (SSE):** Authenticated via single-use 30-second tickets (`POST /api/sse/ticket` -> `GET /api/sse/stream?ticket=...`), supporting multi-tab connections, 25-second heartbeats, and deterministic cleanup on disconnect.
- **OWASP Security Baseline:** Short-lived JWT Access Tokens (memory-only in Zustand), HttpOnly Refresh Token cookie rotation with replay detection, `bcryptjs` hashing, RBAC middleware, `helmet`, strict CORS, auth rate limiting, Multer upload validation (`<= 2 MB`, MIME + extension + magic-byte checks, UUID filenames), and CWE-1236 CSV formula-injection neutralization.

---

## System Architecture

```mermaid
flowchart LR
  subgraph Client["client/ (React + Vite + TypeScript)"]
    UI["Bento Grid UI (shadcn/ui + Tailwind)"]
    Map["Leaflet CartoDB Positron + Recharts"]
    Store["Zustand (Auth + Realtime SSE Store)"]
    Axios["Axios (Single-Flight Silent Refresh)"]
  end

  subgraph Server["server/ (Express + TypeScript + Prisma)"]
    MW["Helmet + CORS + RateLimit + Zod + RBAC"]
    Svc["Services (FSM, Haversine, Scoring, Atomic Ledger, CSV)"]
    Multer["Multer Guard (<=2MB + Magic Bytes)"]
    SSE["In-Memory SSE Registry (User -> Set<Response>)"]
  end

  subgraph Infra["Docker Compose"]
    PG[("PostgreSQL 16 Alpine\nlocalhost:5433 -> 5432")]
    Disk[("server/uploads/proofs/")]
  end

  UI --> Store
  UI --> Map
  UI --> Axios
  Axios -- "REST JSON + HttpOnly Cookie" --> MW
  Store -- "GET /api/sse/stream?ticket=..." --> SSE
  MW --> Svc
  MW --> Multer --> Disk
  Svc --> PG
  Svc -. "Post-Commit Emit" .-> SSE
```

---

## Tech Stack & Folder Structure

| Layer | Technologies |
| :--- | :--- |
| **Frontend (`client/`)** | React 19, Vite, TypeScript, Tailwind CSS, shadcn/ui primitives, React Router, Zustand, Axios, Leaflet (`react-leaflet`), Recharts, `qrcode.react`, Lucide React, Sonner |
| **Backend (`server/`)** | Node.js, Express, TypeScript (`strict`), Prisma ORM, PostgreSQL 16, Zod, JWT + HttpOnly Cookie, `bcryptjs`, Helmet, CORS, `express-rate-limit`, Multer, Server-Sent Events (SSE), Vitest |
| **Infrastructure** | Docker Compose (`postgres:16-alpine`, port `5433:5432`) |

```text
ecodrop/
├── client/                 # React Vite SPA (Civic Slate & Maritime Cobalt Bento UI)
├── server/                 # Express REST + SSE API, Prisma schema/migrations/seed, Vitest suite
├── docker-compose.yml      # PostgreSQL 16 Alpine on host port 5433
├── PRD.md                  # Product & architecture specification
├── DESIGN_SYSTEM.md        # Color tokens, typography, Bento grid & accessibility spec
└── AGENT_RULES.md          # Engineering & verification standards
```

---

## Demo Accounts (Quick Demo Login)

The Login page includes **3 one-click Quick Demo Login buttons** wired to idempotent seeded accounts:

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| `USER` (Contributor) | Raka Pratama | `warga@ecodrop.id` | `EcoDrop123!` |
| `COLLECTOR` (Field Courier) | Dimas Santoso | `kurir@ecodrop.id` | `EcoDrop123!` |
| `ADMIN` (Dispatcher) | Nadia Kusuma | `admin@ecodrop.id` | `EcoDrop123!` |

*Sample Self Drop-Off booking code ready for collector verification:* **`ECO-8492`**.

---

## Local Setup & Running

### Prerequisites
- Node.js `>= 20`
- Docker & Docker Compose

### 1. Start PostgreSQL (Port `5433`)
```bash
docker compose up -d
```

### 2. Configure & Start Backend (`server/`)
```bash
cd server
cp .env.example .env
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
```
Backend runs at `http://localhost:5000` (health check: `GET /api/health`).

### 3. Configure & Start Frontend (`client/`)
```bash
cd client
cp .env.example .env
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

### 4. Run Automated Unit Tests
```bash
cd server
npm test
```

---

## Core API Overview

- **Auth & Profile:** `POST /api/auth/{register,login,refresh,logout}`, `GET /api/auth/me`, `PATCH /api/users/{profile,password}`
- **Public Spatial & Master:** `GET /api/drop-points` (Haversine + filters), `GET /api/drop-points/:id`, `GET /api/waste-categories`
- **Orders & Dispatch:** `POST /api/orders`, `GET /api/orders/my`, `GET /api/orders/:id`, `PATCH /api/orders/:id/cancel`, `GET /api/admin/orders`, `GET /api/admin/orders/:id/recommended-collectors`, `PATCH /api/admin/orders/:id/{assign,cancel}`
- **Collector Field Ops:** `GET /api/collector/orders`, `GET /api/collector/dropoff/:bookingCode`, `PATCH /api/collector/orders/:id/on-the-way`, `POST /api/collector/orders/:id/verify` (`multipart/form-data`)
- **Eco-Wallet, Rewards & Payouts:** `GET /api/wallet/{summary,ledger}`, `GET /api/rewards`, `POST /api/rewards/:id/redeem`, `GET /api/rewards/my-redemptions`, `POST /api/payouts`, `GET /api/payouts/my`, `PATCH /api/admin/redemptions/:id/fulfill`, `PATCH /api/admin/payouts/:id/{process,reject}`
- **Admin Ops, Analytics & Export:** `POST /api/drop-points/:id/evacuate`, `GET /api/admin/analytics/overview`, `GET /api/admin/reports/orders/export`
- **Real-Time & Notifications:** `POST /api/sse/ticket`, `GET /api/sse/stream?ticket=...`, `GET /api/notifications`, `PATCH /api/notifications/{:id/read,read-all}`

---

## Explicit Non-Goals (Out of Scope)

1. Live GPS courier tracking (replaced by staged FSM statuses + Google Maps deep link).
2. Real-time chat / WebSocket (uses unidirectional SSE only).
3. Live payment gateway integration (replaced by Reward Catalog & Simulated Payout Hold/Refund workflow).
4. Complex VRP/TSP route optimization (replaced by Weighted Smart Collector Scoring).
5. AI / Computer Vision waste scanning.
6. SMTP email or FCM mobile push notifications (uses DB in-app notifications + SSE).
7. Multi-tenant B2B recycling factory invoicing.
