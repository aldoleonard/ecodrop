# SECURITY.md: EcoDrop Application Security Architecture & Verification Blueprint

| Document Attribute | Specification |
| :--- | :--- |
| Product | EcoDrop: Hyperlocal Circular Waste, Reverse Logistics Dispatch, Live Courier Tracking & Auditable Eco-Points Platform (Kota Bandung) |
| Document Version | `2.0.0` (OWASP Top 10-Aligned AppSec Specification, 3-Tier Rate Limiting, Immediate Suspension & HMAC-SHA256 Disbursement Webhooks) |
| Reference Standards | OWASP Top 10:2021 (`A01`, `A02`, `A03`, `A04`, `A05`, `A07`, `A09`), Principle of Least Privilege, Defense-in-Depth, Privacy by Design |

---

## 1. Security Architecture & Trust Boundaries

EcoDrop treats all client-side data (browser forms, query strings, URL parameters, multipart uploads, cookies, and external webhook payloads) as untrusted. Security enforcement spans five explicit trust boundaries so bypassing an outer layer never compromises application integrity, financial ledger accuracy, or data confidentiality.

### 1.1 Request Lifecycle & Trust Boundary Diagram

```text
[ TRUST BOUNDARY 0: UNTRUSTED CLIENT / EXTERNAL GATEWAY ]
  React + Vite SPA (Citizen / Collector / Admin / Public Visitor) & Payment Webhook
   - Client-side form validation (UX convenience only, never trusted as a security gate)
   - Raw HTTP requests, Multipart FormData uploads, HttpOnly Refresh Cookie, Webhook HMAC header
                              |
                              | HTTPS / HTTP Request
                              v
[ TRUST BOUNDARY 1: EXPRESS HTTP PERIMETER & RATE-LIMIT GATE ]
  Express Middleware Stack (server/src/app.ts + server/src/middlewares/rateLimit.ts)
   - trust proxy enabled for accurate client IP resolution behind reverse proxies
   - helmet() HTTP security headers + strict CORS whitelist (credentials: true)
   - express.json({ limit: '100kb' }) payload size ceiling
   - 3-tier rate limiters: globalApiLimiter (300/15m), authLimiter (30/15m), sensitiveActionLimiter (15/15m)
                              |
                              v
[ TRUST BOUNDARY 2: AUTHENTICATION, RBAC & INPUT VALIDATION LAYER ]
  server/src/middlewares/{auth.ts, validate.ts, upload.middleware.ts}
   1. JWT Access Token verification (15m TTL, memory-only in Zustand)
   2. Live DB account-status guard: rejects suspended users (User.isActive === false) with HTTP 403
   3. Role-Based Access Control: requireRole(['USER' | 'COLLECTOR' | 'ADMIN'])
   4. Authoritative Zod schema validation on body, query, and params
   5. Multer Upload Guard: MIME whitelist + extension + binary magic bytes + <= 2MB + UUID rename
   6. Webhook Signature Guard: HMAC-SHA256 verified via crypto.timingSafeEqual
                              |
                              v
[ TRUST BOUNDARY 3: DOMAIN SERVICES & ATOMIC TRANSACTION LAYER ]
  server/src/services/* + server/src/utils/orderFsm.ts
   - Anti-IDOR ownership checks (order.userId === req.user.id or order.collectorId === req.user.id)
   - Deterministic Order FSM (PICKUP & SELF_DROPOFF) with terminal-state locks (409 Conflict)
   - Anti-spam guard (max 3 active orders per citizen) & >20% weighing discrepancy notes guard
   - Atomic prisma.$transaction() with SELECT ... FOR UPDATE row locks on PointLedger & Reward stock
   - Post-commit SSE emission via single-use 30-second tickets (no JWT in query strings)
                              |
             +----------------+----------------+
             v                                 v
[ TRUST BOUNDARY 4A: DATABASE ]     [ TRUST BOUNDARY 4B: LOCAL MEDIA STORE ]
  PostgreSQL 16 (Docker :5433)        server/uploads/proofs/
   - Strict FK & unique constraints    - UUID filenames only, served with X-Content-Type-Options: nosniff
   - Append-only PointLedger &         - Orphan file cleanup on transaction rollback
     OrderStatusHistory                - Immutable cache headers for verified proof assets
```

### 1.2 Key Trust Boundary Principles
- Never trust client identity claims: `userId`, `collectorId`, `changedById`, and `performedById` are derived strictly from the server-verified `req.user.id` populated by `authenticate`, never from request bodies.
- Fail-closed defaults: missing, expired, malformed, revoked, or suspended (`isActive: false`) sessions are rejected before any database mutation or file write executes.
- No orphan artifacts: if a weighing proof upload succeeds and the subsequent `prisma.$transaction()` fails, the uploaded file is removed from `server/uploads/proofs/` in the error path.

---

## 2. OWASP Top 10 Threat Model & Concrete EcoDrop Mitigations

| OWASP Category | Concrete Threat Vector in EcoDrop | Targeted Modules | Concrete Mitigation & Implementation Anchor |
| :--- | :--- | :--- | :--- |
| **A01: Broken Access Control & IDOR** | • `USER` or `COLLECTOR` calling `/api/admin/*` dispatch, payout, or user-management endpoints.<br>• Horizontal IDOR: `USER` A requesting `GET /api/orders/:id` or cancelling `USER` B's order.<br>• `COLLECTOR` A weighing or starting a pickup assigned to `COLLECTOR` B.<br>• Suspended user continuing to call protected APIs with a still-unexpired access token. | Auth/RBAC, Orders, Collector Ops, Admin Command Center | • `authenticate` (`server/src/middlewares/auth.ts`) verifies JWT signature **and** checks live `User.isActive` in PostgreSQL on every protected request.<br>• `requireRole(...)` enforces strict role boundaries across `/api/orders/*`, `/api/collector/*`, and `/api/admin/*`.<br>• Service-layer ownership checks enforce `order.userId === userId` (citizen) and `order.collectorId === collectorId` (collector), returning `403 Forbidden` on cross-owner access. |
| **A02: Cryptographic Failures** | • Plaintext password storage or weak hashing.<br>• XSS theft of long-lived tokens stored in `localStorage`.<br>• Forged disbursement webhook callbacks.<br>• Secrets or `.env` files committed to Git. | Auth, Sessions, Disbursement Webhooks, Repo Config | • Passwords hashed via `bcryptjs` (`>= 10` salt rounds); `passwordHash` is omitted from all API responses.<br>• Access Tokens (`15m`) live only in Zustand memory; Refresh Tokens (`7d`) are stored in `HttpOnly`, `SameSite=Lax` cookies (`Secure` in production, `path: /api/auth`) with hashed records in `RefreshToken`.<br>• Webhook signatures are verified with HMAC-SHA256 using constant-time `crypto.timingSafeEqual` (`server/src/services/disbursement.service.ts`).<br>• `.env` files are gitignored; startup Zod validation (`server/src/config/env.ts`) fails fast if required secrets are missing. |
| **A03: Injection (SQLi & CSV Formula Injection)** | • SQL Injection via search queries, filter parameters, or booking code lookups.<br>• CSV Formula Injection (`=CMD\|...`, `+`, `-`, `@`, `\t`, `\r`) when Admin exports completed orders to Excel/Sheets. | Drop-Points, Orders, Admin Search, CSV Export | • **Anti-SQLi:** 100% Prisma ORM parameterized queries with zero raw string interpolation.<br>• **Strict Zod Validation:** All `body`, `query`, and `params` pass through `server/src/validators/*` schemas.<br>• **Anti-CSV Injection (CWE-1236):** `server/src/utils/csv.ts` prefixes leading `=`, `+`, `-`, `@`, `\t`, and `\r` characters with a single quote (`'`) before streaming CSV output. |
| **A04: Insecure Design (FSM Bypass, Double-Spend & Order Spam)** | • Skipping `ON_THE_WAY` on a `PICKUP` order (`ASSIGNED -> COMPLETED`) or mutating terminal orders (`COMPLETED` / `CANCELLED`).<br>• Concurrent reward redemptions or payout requests draining balance below zero or overselling stock.<br>• Fake order flooding by a single citizen account.<br>• Unaccounted weight manipulation at pickup. | Order FSM, Eco-Wallet Ledger, Rewards, Payouts | • Centralized FSM (`server/src/utils/orderFsm.ts`) validates every transition (`PENDING -> ASSIGNED -> ON_THE_WAY -> COMPLETED \| CANCELLED`; `ASSIGNED -> ASSIGNED` for SLA reassign) and rejects illegal jumps with `409 Conflict`.<br>• `prisma.$transaction()` uses PostgreSQL `SELECT id FROM "User" WHERE id = $1 FOR UPDATE` row locks and atomic conditional stock decrements (`stock > 0`).<br>• Citizens are capped at **3 active orders** simultaneously; weighing discrepancies `> 20%` require mandatory `collectorNotes` (`>= 5` chars); tariff rates are frozen as snapshots on `OrderItem`. |
| **A05: Security Misconfiguration, HTTP Headers & File Upload** | • Missing HTTP security headers or overly permissive CORS.<br>• Uploading disguised active files (`.html`, `.svg`, `.php`, `.js`) renamed to `.jpg`.<br>• Disk exhaustion via large uploads or path traversal via crafted filenames.<br>• JWT leakage in SSE query-string access logs. | `server/src/app.ts`, Multer Upload Guard, SSE Stream | • `helmet()`, strict origin-whitelisted `cors({ origin: env.CLIENT_URL, credentials: true })`, `trust proxy`, and `100kb` JSON body limit.<br>• Multer upload guard (`server/src/middlewares/upload.middleware.ts`) enforces `<= 2MB` cap, MIME + extension whitelist (`jpg`/`png`/`webp`), binary **magic-bytes** inspection, `crypto.randomUUID()` renaming, and `X-Content-Type-Options: nosniff`.<br>• SSE connections authenticate via a single-use 30-second ticket (`POST /api/sse/ticket` -> `GET /api/sse/stream?ticket=...`) so JWTs never appear in URLs. |
| **A07: Identification, Auth & Rate Limiting** | • Credential stuffing or brute-force login/registration.<br>• Refresh token replay after logout or theft.<br>• Flooding order creation, payout submissions, or reward claims.<br>• Suspended accounts retaining active refresh sessions. | Auth Routes, User Routes, Sensitive Action Routes, Admin Users | • 3-tier rate limiting (`server/src/middlewares/rateLimit.ts`): `globalApiLimiter` (`300/15m`), `authLimiter` (`30/15m` on `/auth/login`, `/auth/register`, `/auth/refresh`), and `sensitiveActionLimiter` (`15/15m` on password change, order creation, payout requests, and reward redemption).<br>• Refresh Token rotation revokes old tokens on every refresh; reuse of a revoked token triggers revocation of all active sessions for that user.<br>• Admin account suspension (`PATCH /api/admin/users/:id/status`) sets `isActive = false` and immediately revokes all active `RefreshToken` rows for the account. |
| **A09: Security Logging & Audit Integrity (Non-Repudiation)** | • Silent alteration of point balances, order histories, or drop-point evacuation loads. | `PointLedger`, `OrderStatusHistory`, `EvacuationLog` | • `PointLedger` is strictly **append-only** (`CREDIT`, `DEBIT`, `HOLD`, `REFUND` with `balanceAfter`); rejected payouts record a compensating `REFUND` row instead of deleting or mutating prior entries.<br>• Every order state change inserts an immutable `OrderStatusHistory` entry (`fromStatus`, `toStatus`, `changedById`, `note`).<br>• Drop-point capacity resets atomically insert an `EvacuationLog` audit record alongside resetting `currentLoadKg = 0`. |

---

## 3. Privacy & Data Minimization Policy

1. **Public Drop-Point Map Isolation (`/api/drop-points`):**
   - Public spatial endpoints return only active drop-point operational metadata (name, address, coordinates, occupancy, accepted categories, and tariffs) and never expose citizen orders, addresses, or phone numbers.
2. **Scoped Contact & Profile Visibility:**
   - Citizen phone numbers and pickup coordinates are visible only to the owning `USER`, the assigned `COLLECTOR`, and `ADMIN` operators.
   - Public community profile modals (`PublicProfileModal`) expose only non-sensitive gamification metrics (name, tier/rank, total kg, $\text{CO}_2\text{e}$, and opted-in public badges).
3. **Minimal Token Claims:**
   - JWT payloads store only `userId` and `role`, avoiding storage of passwords, phone numbers, or addresses inside tokens.

---

## 4. Disbursement Webhook & Atomic Ledger Security Specification

The payout and reward subsystem (`server/src/services/disbursement.service.ts`, `payout.service.ts`, `reward.service.ts`, `server/src/routes/webhook.routes.ts`) protects Eco-Points integrity with four controls:

1. **Append-Only Ledger & Row-Level Locking:**
   - Every point deduction (`DEBIT` for rewards, `HOLD` for payouts) executes inside `prisma.$transaction()` after locking the `User` row with `SELECT id FROM "User" WHERE id = $1 FOR UPDATE` and recomputing available balance from `PointLedger`.
   - Rejected or failed payouts never edit previous rows; they append a positive `REFUND` entry atomically.
2. **Adapter Isolation (`SIMULATOR` vs `XENDIT_SANDBOX`):**
   - Gateway dispatch (`POST /api/admin/payouts/:id/dispatch-gateway`) attaches a deterministic `idempotencyKey` per payout request so repeated clicks or retries cannot trigger duplicate disbursements.
3. **Constant-Time HMAC-SHA256 Webhook Verification:**
   - `POST /api/webhooks/disbursement` validates the incoming signature header against `HMAC-SHA256(rawBody, DISBURSEMENT_WEBHOOK_SECRET)` using `crypto.timingSafeEqual` to prevent timing attacks.
   - Invalid or missing signatures are rejected with `401 Unauthorized` before touching payout state.
4. **Idempotent Callback Handling:**
   - Terminal payouts (`PROCESSED` or `REJECTED`) safely ignore duplicate webhook deliveries without double-crediting refunds or corrupting ledger balances.

---

## 5. Verifiable Security Test Cases (QA & Automated Suite)

Automated unit and security checks live in `server/src/tests/securityAndDisbursement.test.ts` and `server/src/utils/__tests__/domain.test.ts` (`cd server && npm test`).

| Test ID | Security Control Tested | Execution Steps | Expected Result (Pass Criteria) | Enforcement Anchor |
| :--- | :--- | :--- | :--- | :--- |
| **SEC-TC-01** | **Unauthenticated & Cross-Role RBAC** *(A01)* | 1. Request `/api/admin/users` or `/api/collector/orders` without a Bearer token.<br>2. Request `/api/admin/payouts` using a `USER` access token. | Unauthenticated call returns `401 Unauthorized`; cross-role call returns `403 Forbidden`. | `server/src/middlewares/auth.ts` |
| **SEC-TC-02** | **Horizontal Anti-IDOR** *(A01)* | 1. Log in as `USER` A.<br>2. Request `GET /api/orders/<order-owned-by-user-B>` or `PATCH /api/orders/<id>/cancel`. | Backend rejects the request with `403 Forbidden` without leaking order data. | `server/src/services/order.service.ts` |
| **SEC-TC-03** | **Immediate Account Suspension** *(A01 / A07)* | 1. Admin suspends a `USER` via `PATCH /api/admin/users/:id/status` (`isActive: false`).<br>2. Suspended user calls `/api/orders/my` with their existing access token or tries `/api/auth/refresh`. | Protected route returns `403 Forbidden` immediately; refresh fails because all `RefreshToken` rows were revoked on suspension. | `server/src/services/adminUser.service.ts` & `middlewares/auth.ts` |
| **SEC-TC-04** | **Order FSM & Terminal Immutability** *(A04)* | 1. Attempt `ASSIGNED -> COMPLETED` directly on a `PICKUP` order (skipping `ON_THE_WAY`).<br>2. Attempt to cancel or modify a `COMPLETED` order. | Both requests fail with `409 Conflict` (`INVALID_STATE_TRANSITION`). | `server/src/utils/orderFsm.ts` |
| **SEC-TC-05** | **Atomic Anti-Double-Spend** *(A04)* | 1. Submit concurrent reward redemption or payout requests exceeding available balance or remaining stock (`stock = 1`). | Row lock (`FOR UPDATE`) and conditional stock guard allow at most one success; surplus requests return `409 Conflict` with zero negative balance or stock. | `server/src/services/{reward,payout}.service.ts` |
| **SEC-TC-06** | **HMAC-SHA256 Webhook Verification** *(A02)* | 1. Send `POST /api/webhooks/disbursement` with a tampered signature or modified payload.<br>2. Send a valid signed payload twice (replay). | Tampered request returns `401 Unauthorized`; duplicate valid webhook is handled idempotently without double-refunding. | `server/src/services/disbursement.service.ts` & `routes/webhook.routes.ts` |
| **SEC-TC-07** | **Malicious & Oversized Proof Upload** *(A05)* | 1. Upload a file `> 2MB` to `/api/collector/orders/:id/verify`.<br>2. Upload an `.html`/`.svg` file renamed to `.jpg`. | Oversized upload returns `413`; spoofed MIME/magic-bytes upload returns `400` and writes zero files to `server/uploads/proofs/`. | `server/src/middlewares/upload.middleware.ts` |
| **SEC-TC-08** | **CSV Formula Injection Neutralization** *(A03 / A05)* | 1. Export orders via `GET /api/admin/reports/orders/export` containing a note starting with `=HYPERLINK(...)` or `+1+1`. | Exported CSV prefixes the cell with `'` so spreadsheet software treats it as plain text. | `server/src/utils/csv.ts` |
| **SEC-TC-09** | **Rate-Limit Enforcement** *(A07)* | 1. Exceed `30` requests / 15 min to `/api/auth/login` or `15` requests / 15 min to `/api/orders`. | Excess requests return `429 Too Many Requests` with standard rate-limit headers. | `server/src/middlewares/rateLimit.ts` |

---

## 6. Production Deployment Hardening Notes

Before deploying EcoDrop to a public internet-facing environment, operators should additionally configure:

1. **Strong Unique Secrets:** Replace all placeholder values for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `DISBURSEMENT_WEBHOOK_SECRET` with high-entropy keys (`openssl rand -base64 32`) and never commit `.env` files.
2. **HTTPS Termination:** Serve the API and SPA behind TLS/HTTPS so `HttpOnly` refresh cookies always carry the `Secure` flag.
3. **Distributed Rate-Limit Store:** Back `express-rate-limit` with a shared Redis store when scaling the Express API horizontally across multiple instances.
4. **Live Gateway Credentials:** Switch `DISBURSEMENT_GATEWAY_MODE` from `SIMULATOR` to a real sandbox/production adapter only with dedicated gateway credentials and IP allowlisting.
5. **Responsible Disclosure:** Report newly discovered vulnerabilities privately via **GitHub Security Advisories** ("Report a vulnerability") on this repository rather than opening public issues.
