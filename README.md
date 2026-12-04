# Dara Digital Build — V1.2.0 (Portfolio + DBD Studio Owner Workspace V1.0)

A standalone React + TypeScript + Vite portfolio, inquiry site, and private owner operations workspace (`DBD Studio — Owner Workspace`) for Dara Digital Build, with a server-side Gemini AI chat proxy (`/api/chat`) and offline FAQ fallback. The original hero, transparent `<D>` logo mark, founder portrait, navy/blue visual language, service illustrations, and 3D effects are retained. This is the DBD public site and private owner order/invoice workspace, **not** the separate Lead Finder application.

## Run locally (macOS, Windows or Linux)

Requires Node.js 22.12+ and npm.

```sh
npm install
cp .env.example .env.local
npm run dev
```

`npm run dev` runs `tsx server.ts` on `http://0.0.0.0:3000`, serving the Vite app, `/api/chat`, `/api/inquiries`, `/api/admin/*`, and `/api/paystack/*`. Then verify:

```sh
npm run typecheck
npm run build
```

Do not commit `.env.local`. Never prefix server secrets (`GEMINI_API_KEY`, `PAYSTACK_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OWNER_ALLOWLIST_EMAILS`) with `VITE_`.

## Configure before launch

1. **Public contact defaults & optional overrides**: Official DBD contacts (`2348063988299` for WhatsApp and `odubiyidarasimi.work@gmail.com` for email) are configured as defaults in `src/dbdFacts.ts` and can be overridden via `VITE_DBD_WHATSAPP` and `VITE_DBD_EMAIL`.
2. **Gemini AI chat (`GEMINI_API_KEY` & `GEMINI_MODEL`)**:
   - Create a free-tier Gemini API key in Google AI Studio (without enabling paid billing).
   - Set `GEMINI_API_KEY` as a **server-side** environment variable (for example in `.env.local` locally, AI Studio **Settings > Secrets**, or Vercel **Project Settings > Environment Variables**).
   - `GEMINI_MODEL` defaults to `gemini-4-hydrogen` (supported free-tier text model; `gemini-3.1-flash-lite` is also permitted).
   - **Free-tier quota note**: `/api/chat` enforces per-IP rate limits, caps input length, never receives customer order-form fields, and falls back visibly to the local FAQ assistant if `GEMINI_API_KEY` is missing or quota (`429`) is reached.
3. **Portfolio & pricing**: Starting plan prices remain starting estimates (`Basic ₦100,000+`, `Business ₦150,000+`, `Pro ₦250,000+`, `Revamp Custom quote`). Under **Selected Work**, **Hi-Tech Industrial Maintenance LTD** (`https://hitechidustrial.vercel.app`) and **The Gentleman’s Cut** (`https://gentlemans-cut2.vercel.app/`, showcase project) sit separately above the four miniature photographic **Interactive Design Concepts**.
4. **DBD Studio Owner Workspace & Supabase Persistence (`/admin`)**:
   - Apply `supabase/migrations/001_dbd_owner_v1.sql` in **Supabase Dashboard → SQL Editor** (rollback script in `supabase/migrations/001_dbd_owner_v1.down.sql`).
   - Create a verified owner user in Supabase Auth and set server-side `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `OWNER_ALLOWLIST_EMAILS`.
   - Public `/admin` and `/api/admin/*` routes fail closed (`503` / `401` / `403`) until configured. An explicit isolated **Sandbox Preview** is available strictly for UI inspection without persistent data.
   - See `docs/ADMIN_DASHBOARD.md` for full setup, security architecture, KPI definitions, and operational verification steps.
5. **Paystack Invoice-First Billing (TEST MODE ONLY — Live Payments Disabled)**:
   - Billing is **invoice-first**, not a generic cart or open quote checkout. Owner approves customer details, line items, amount in kobo, due date, and payment stage (separate deposit and balance invoices — no assumed deposit split).
   - Set `PAYSTACK_SECRET_KEY` (`sk_test_...` **only** — live `sk_live_...` keys are rejected on the server) and `PAYSTACK_MODE=test`.
   - Configure Paystack test webhook URL (`https://<your-domain>/api/paystack/webhook`) signed with `x-paystack-signature` (HMAC SHA-512 over raw payload bytes) for `paymentrequest.success`, `paymentrequest.pending`, and `charge.success`.
   - Customer lookups against database-stored invoices require the private owner-issued scoped token (`?token=...`); static test fixtures (`DBD-INV-TEST-001/002/003`) remain available in sandbox checkout preview.
6. **Follow `TESTING.md`** before inviting clients.

## Deployment checklist (Vercel)

`vercel.json` builds the Vite frontend (`npm run build` -> `dist/`), adds SPA rewrites for `/admin` and `/admin/*`, routes `/api/admin/:path*` to `api/admin.ts`, and deploys up to 6 serverless functions inside `api/`.

1. **Local gate**: Run `npm run typecheck && npm run build` with zero errors.
2. **Environment variables** (in Vercel **Project Settings > Environment Variables**):
   - `GEMINI_API_KEY`, `GEMINI_MODEL` (optional; defaults to `gemini-4-hydrogen`)
   - `PAYSTACK_SECRET_KEY` (`sk_test_...`), `PAYSTACK_MODE=test`, `PAYSTACK_TOKEN_SECRET` (optional), `APP_BASE_URL=https://<your-domain>`
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OWNER_ALLOWLIST_EMAILS`
   - `VITE_DBD_WHATSAPP` / `VITE_DBD_EMAIL` (optional overrides)
3. **Post-deploy smoke check**:
   - Confirm `/favicon.svg` loads and zero console errors appear.
   - Verify `POST /api/chat` returns a grounded response when `GEMINI_API_KEY` is set and falls back to offline FAQ on unconfigured/quota states.
   - Verify `/admin/login` fails closed if Supabase env vars are missing, and loads live owner data cleanly once configured.
   - Verify `GET /api/paystack/invoice?ref=DBD-INV-TEST-001` loads the unpaid deposit demo without exposing a receipt button, and `POST /api/paystack/verify` refuses unbound callback references or `sk_live_` keys.

## Key files

| File | Purpose |
|---|---|
| `server.ts` & `api/*.ts` | Express dev/prod server (port 3000) and consolidated Vercel endpoints (`chat`, `inquiries`, `admin`, `paystack/*`) |
| `server/adminAuth.ts`, `server/adminService.ts`, `server/supabaseAdapter.ts` | Fail-closed owner JWT + allowlist auth, inquiry intake, admin CRUD, reconciliation, CSV neutralization, Supabase PostgREST/RPC adapter |
| `supabase/migrations/001_dbd_owner_v1.sql` & `.down.sql` | Postgres schema, strict RLS policies, immutable receipt trigger, atomic payment settlement RPC, and rollback |
| `docs/ADMIN_DASHBOARD.md` | DBD Studio architecture, security, migration, KPI formulas, and operational runbook |
| `src/admin/*` | Lazy-loaded Owner Workspace UI (`/admin`, `/admin/login`) and isolated client sandbox preview |
| `src/components/ProjectGrid.tsx` | Selected Work live projects and miniature photographic Interactive Design Concepts + demos |
| `src/components/OrderDialog.tsx` | Durable `POST /api/inquiries` intake with idempotency key + honeypot and WhatsApp/email fallback |
| `PRD.md`, `ROADMAP.md`, `TESTING.md` | Product requirements, release roadmap, and verification checklist |

## Deliberate limits

Live client billing (`PAYSTACK_MODE=live`), public unauthenticated invoice creation, and external automated customer emails remain disabled until final legal/refund terms and Paystack merchant verification are completed. The separate Lead Finder product remains out of scope.

