# DBD Owner Dashboard — V1.0

**Status:** Draft for approval · 4 December 2026  
**Parent project:** Dara Digital Build (DBD), existing React / TypeScript / Vite website  
**Purpose:** Private, lightweight operational dashboard for a solo owner. This is an additive release, not a redesign of the public site. The AI Lead Finder is a separate future application.

## 1. Implementation brief for Google AI Studio

Read the current repository's `PRD.md`, `README.md`, existing `src/`, API routes and Paystack code before editing. Use the supplied `DBD_Admin_Dashboard_Mockup.html` and its preview as the design reference. Verify the actual current source; the latest builder draft may differ from the earlier ZIP. Implement the smallest secure version described below, with feature flags, reusable components and a separate owner area. Preserve the public DBD branding, portfolio, founder avatar, Ask Dara Gemini chatbot, WhatsApp/email and existing inquiry flow. Do not push to main, enable billing, accept live payments or publish without owner approval. Keep test data and live data separate. Report actual tests, changes and blockers. Do not present demo data as real business activity.

## 2. Scope and release decisions

| Priority | Module | V1 requirement |
|---|---|---|
| P0 | Owner authentication | Single owner sign-in, protected routes and APIs, sign out; no public registration. |
| P0 | Overview | Counts of new inquiries and active projects; verified payments received and outstanding issued-invoice amount in NGN; recent activity. |
| P0 | Inquiries | Persist public inquiry form, create reference, searchable list/detail, status, private notes and manual entry for WhatsApp/phone leads. |
| P0 | Clients & projects | Minimal contact and project records linked to inquiry; project status and agreed quote; next action and optional due date. |
| P0 | Invoices | Owner-approved itemized amount, payment stage, due date, invoice reference, shareable Paystack invoice link, state tracking. |
| P0 | Payments & receipts | Verify Paystack payment, durable deduplication, record amount/ref/date, downloadable branded receipt after verified success. |
| P1 | Activity & settings | Recent operational events, CSV export, payment/AI configuration health (no keys shown), public business contact display. |
| Later | Advanced tools | Multi-user roles, client portal, full accounting, automated CRM, content editing, detailed analytics, reminders and separate lead-finder integration. |

Default route `/admin`; `/admin/login`; optional nested routes `/admin/inquiries`, `/admin/projects`, `/admin/invoices`, `/admin/payments`, `/admin/settings`. Never expose owner navigation to unauthenticated visitors. Mobile navigation is a drawer or compact menu. No public registration, chat transcript storage, or unnecessary tracking scripts in V1.

## 3. Visual reference and behavior

- Use DBD's existing midnight navy `#101827`, electric blue `#38BDF8`, action blue `#0369A1`, off-white `#F8FAFC`, slate `#64748B`; Inter/system sans serif. Dark gradient sidebar and navy-to-blue command-center header; light workspace, layered soft shadows, 14–20px corners, readable typography, compact status pills. Use restrained glow, not excessive 3D effects.
- Desktop: fixed-width sidebar, workspace heading, date range, primary New invoice action; four clickable KPI cards with drill-down navigation; animated inquiry pipeline/status summary and recent activity; invoice collection bar derived from ledger totals; full-width invoice list. Mobile: stacked cards, accessible menu, full-width primary actions, lists that reflow into cards rather than horizontally scroll the entire page. Use short enter transitions, hover elevation, animated bar fills, interactive invoice filters, searchable registers, modal details, draft forms, keyboard navigation and toast feedback. Respect reduced motion. Do not fake graphs or progress data.
- Demo mockup uses synthetic data, no backend or actual payment actions. Production starts with honest empty/loading/error states, never sample amounts.
- KPI definitions: new inquiries = status `new`; active projects = `agreed`, `in_progress`, `review` (not completed); received = sum of verified successful payments minus recorded refunds within selected period; outstanding = sum of remaining balances on issued/non-void invoices as of now. Clearly label date-filter behavior; no double counting deposits. Test and live totals are separate. Do not count prepared WhatsApp handoffs as saved inquiries.

## 4. Workflows

### Inquiry to project
1. Public visitor submits validated form with explicit purpose/privacy notice. Rate limit, honeypot and idempotency key; server inserts durable inquiry and returns a unique reference only after commit. WhatsApp fallback remains available; owner manually records off-platform contacts.
2. Owner reviews request, adds private note, changes status `new → contacted → qualified → converted` or `closed`. Conversion links one client/project; repeated requests must not create duplicates.
3. Owner agrees scope, quote and payment terms with client outside chatbot. Record quote amount in integer kobo, approved scope and agreement date. Project stages: agreed, in progress, review, completed, on hold, cancelled.

### Invoice to receipt
1. Owner creates draft invoice for a linked project and approved amount, item descriptions/quantities, customer email, due date, payment stage (`deposit`, `balance`, `full`, `other`). Quote total and installments must reconcile. Starting prices are not binding quotes. No default deposit policy until approved (50% is illustrative only).
2. Use Paystack dashboard invoices initially if authenticated API creation is not ready. Owner may link the Paystack invoice reference/link to the local draft; validate provider domain and reconcile with server verification before marking paid. Integrated issuance later uses server-side Paystack payment request API under owner authentication. Freeze issued amount/currency/items; void/reissue instead of silently editing. No public invoice-creation endpoint.
3. Send/share invoice link manually via WhatsApp/email initially; only claim automated email when delivered and tested. Public customer access uses provider-hosted invoice or high-entropy scoped expiring link, not sequential IDs or full customer listings. Paystack collects payment details; DBD never collects card or bank credentials.
4. Callback is only a trigger; verify with Paystack server-to-server, match reference, invoice, amount, NGN and mode. Handle pending/failed/cancelled separately. Webhook verifies HMAC signature over raw bytes; durable event and transaction uniqueness, atomic settlement, idempotent retries. Treat overpayment, mismatches and refunds as reconciliation exceptions; do not mark paid automatically. No receipt for pending/failed or unverified status.
5. Generate branded invoice/receipt print/PDF with DBD identity, customer name, itemized amounts, reference, dates, payment stage, paid/outstanding amounts and verified transaction reference for receipt. Unique receipt per settled payment; use immutable snapshot. Test receipts prominently marked TEST — not proof of payment. No duplicate receipt on callback replay. Refunds update ledger and status; do not silently alter historical receipts.

### Monitoring
Overview shows status counts and recent events for submitted inquiries, project changes, invoice issue and verified payments. Show last successful payment reconciliation and AI configured/available or fallback status separately. Do not log chat content, keys or full provider payloads. No fake visitor totals; add privacy-conscious analytics only in a later approved release.

## 5. Architecture and durable data

Proposed low-cost stack: existing React/TypeScript/Vite public app + protected admin components; existing server/API layer; Supabase Postgres and Auth (or equivalent managed relational database/auth). Paystack hosted invoices/checkout; Gemini stays server-side. Verify commercial-use eligibility, current quotas and costs before choosing any host or database. No paid upgrades without approval. Use server-side role checks and database RLS, not hidden links or client-side checks alone. Static-only hosting cannot provide all protected endpoints without a backend.

| Entity | Essential fields / constraints |
|---|---|
| `inquiries` | UUID, unique reference, plan, business/contact name, email/phone, brief, source, status, idempotency key, created/updated timestamps |
| `clients` | UUID, display name, email/phone, timestamps; minimum necessary data |
| `projects` | UUID, client/inquiry links, scope, approved quote kobo, currency, status, target date, next action |
| `invoices` / `invoice_items` | UUID, unique number, project/customer snapshot, item amounts, NGN, stage, due date, issued timestamp, status, provider reference/link, mode |
| `payments` | UUID, invoice link, unique provider transaction ref per mode, amount kobo, currency, verified time, status, refund amount |
| `receipts` | UUID, unique number, unique payment link, immutable receipt snapshot, issued timestamp |
| `payment_events` | unique event identity (or stable provider event fingerprint), mode, verified time, processing outcome; no unnecessary raw payloads |
| `activity_events` | event type, entity ID, owner actor where applicable, timestamp, safe summary |

Separate sandbox and production via independent environments or strict mode partition and authorization. Constraints: nonnegative monetary values, invoice total equals item sum, currency NGN, uniqueness and foreign keys; atomic settlement with transaction locks. Store time in UTC, display Africa/Lagos. Do not use localStorage, process memory, or mock data as authoritative payment/order storage. Invoice status derived from verified ledger: draft, issued, partially paid, paid, overdue, void; refund/reconciliation states visible. Add migrations, least-privilege credentials, backup/restore procedure and privacy retention/delete rules. Financial record retention subject to approved applicable requirements; do not automatically delete verified ledgers.

### API surface (illustrative)
- Public: `POST /api/inquiries` (validated, spam protected, idempotent); scoped invoice/receipt access only if required; `POST /api/paystack/webhook` signature-verified.
- Owner-only: list/detail/update inquiries, clients/projects, invoice create/issue/void/link, verify payment, receipt download, activity, CSV export. Return 401/403 on unauthorized access. Never accept a browser-supplied owner role, invoice amount override or payment success flag.
- Environment variables: `SUPABASE_URL`, `SUPABASE_ANON_KEY` (public only if intended), `SUPABASE_SERVICE_ROLE_KEY` (server only), `PAYSTACK_SECRET_KEY`, `PAYSTACK_MODE`, `APP_BASE_URL`, `GEMINI_API_KEY`. Existing public `VITE_DBD_WHATSAPP`/`VITE_DBD_EMAIL` may remain. Never put private keys in `VITE_` variables, GitHub, logs or exports. Owner credentials provisioned securely; allowlist owner account on server. Secure sessions, CSRF protection where applicable, rate limits and MFA when supported.

## 6. Acceptance tests and release gate

- Anonymous requests to admin UI/API cannot access any private data; owner signs in/out; expired session redirects safely. Cross-record and guessed-link access blocked; no secret appears in bundle/logs.
- Valid inquiry creates one record/reference; duplicate/retry returns same record, spam/invalid rejected, DB unavailable shows honest failure and contact fallback. Manual inquiry entry and conversion work.
- Owner can create project and draft/issue approved invoice; amount tamper, unauthorized issue, wrong currency and mismatched reference rejected. No fixed quote from package estimate.
- Test mode Paystack only initially; signed webhook and verification settle once even on repeated/concurrent events. Failed, pending, cancelled, wrong-mode and invalid signature cases do not issue receipt. Receipt numbers and amounts match verified payment. Refresh/restart preserves data and status.
- Dashboard totals reconcile to ledger; test data never appears in live views; period filter and search work. Empty/error/loading states present. Export limited to authorized owner and safe CSV cells (formula injection protection).
- At 320/360/390/768/1024/1440px no page overflow; keyboard focus, labels, reduced motion, 44px controls where practical. Check slow network and original public site regression. Run `npm run typecheck` and `npm run build` plus backend and real-browser tests; distinguish simulated and genuine Paystack tests.
- Gate live payments on merchant/compliance approval, approved payment/refund terms, verified storage/auth/webhook integration, successful test transaction and receipt, reconciliation/backup, privacy notice, and appropriate commercial hosting. No real charges or production push before approval.

## 7. Implementation stages and future update space

| Stage | Deliverable | Gate |
|---|---|---|
| A | Visual shell and protected owner login | Confirm owner auth and no public data exposure |
| B | Durable inquiry/project storage and overview | Test persistence and conversion |
| C | Invoice/Paystack test workflow and receipts | Verify end-to-end sandbox, no real charges |
| D | Production readiness and freeze | Owner approves terms, hosting, security and live mode |
| Future | AI Lead Finder (separate private app), CRM integration, analytics, content editor, client portal | Separate PRD and approval |

### Decisions still open
Owner to approve deposit/refund/cancellation policy, final package prices beyond confirmed minimum, tax/invoice wording if applicable, retention policy, merchant verification and hosting/database selection. Paystack account created; test credentials/merchant status and latest builder implementation are not independently verified here. The supplied mockup is a browser-only design prototype, not the dashboard backend.

### Change log
| Version | Date | Change | Approval |
|---|---|---|---|
| 1.0 | 2026-12-04 | Initial owner dashboard specification and mockup | Pending |
| 1.1 | TBD | Future enhancement | Pending |
| TBD | TBD | Feature / decision / acceptance criteria | Pending |

For every update, record feature, reason, affected files/data migrations, security implications, acceptance tests, owner approval and rollback method. Keep `docs/ADMIN_DASHBOARD.md` as the source of truth alongside the parent PRD; preserve public-site functionality and separate Lead Finder data.
