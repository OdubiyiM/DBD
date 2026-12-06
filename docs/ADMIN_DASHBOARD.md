# DBD Studio — Owner Workspace V1.0 Architecture & Operations Guide

Private administrative workspace for Dara Digital Build (DBD) accessible at `/admin` and `/admin/login` (plus nested routes `/admin/inquiries`, `/admin/projects`, `/admin/invoices`, `/admin/payments`, `/admin/activity`, `/admin/settings`).

## 1. Visual Identity & Design System
- **Workspace Name**: DBD Studio — Owner Workspace
- **Palette**:
  - Midnight Navy Dark Sidebar: `#101827` gradient (`#0B1220` → `#101827`)
  - Electric Blue Accent: `#38BDF8`
  - Action Blue CTA: `#0369A1`
  - Workspace Background: `#F8FAFC`
  - Muted Slate Ink: `#64748B`
- **Geometry**: 14–20px rounded white cards, subtle elevation borders, `tabular-nums` currency/count formatting in NGN (`₦`) and `Africa/Lagos` timestamps.

## 2. Authentication, Security & Privacy Model
- **Fail-Closed Gate**: `/api/admin/*` routes (except public boolean readiness status `GET /api/admin/auth/status`, `POST /api/admin/auth/login`, and `POST /api/admin/auth/logout`) verify:
  1. Server-side `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `OWNER_ALLOWLIST_EMAILS` are all configured (otherwise returns `503 owner_auth_unconfigured` or `503 storage_unconfigured`).
  2. Browser mutations enforce same-origin `Origin` vs `Host` matching (`403 origin_mismatch`).
  3. `Authorization: Bearer <jwt>` is validated against Supabase Auth (`/auth/v1/user`), requires a confirmed account email, and matches the normalized `OWNER_ALLOWLIST_EMAILS` list (`401`/`403` otherwise).
- **Client Token Handling**: The owner Bearer token is kept in React memory state only (never stored in `localStorage` or cookies).
- **Database Row-Level Security (RLS)**: Public `anon` clients have zero direct read/write permissions across operational tables. Server handlers use `SUPABASE_SERVICE_ROLE_KEY` exclusively in Node/serverless backend routes (zero `VITE_` exposure).
- **Isolated Sandbox Preview**: When Supabase env vars are missing, `/admin/login` presents an explicit fail-closed setup gate with an opt-in **Preview Workspace Layout (Isolated Sandbox)** button that runs strictly on client-side illustrative sample fixtures under a persistent amber banner (`ISOLATED SANDBOX PREVIEW — NOT CONNECTED TO LIVE AUTH OR DATABASE`).

## 3. Environment Variables (Server-Side Secrets)
Configure these in `.env.local` locally or Vercel **Project Settings → Environment Variables** (never prefix secrets with `VITE_`):

- `SUPABASE_URL`: Supabase project URL
- `SUPABASE_ANON_KEY`: Supabase public anon key (used server-side to validate `/auth/v1/user` and password sign-in grants)
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service-role key (used strictly on server routes via PostgREST/RPC)
- `OWNER_ALLOWLIST_EMAILS`: Comma-separated list of owner emails authorized for DBD Studio
- `PAYSTACK_SECRET_KEY`: Test-mode secret key (`sk_test_...`)
- `PAYSTACK_MODE`: Default invoice mode (`test` or `live`; defaults to `test`)
- `PAYSTACK_LIVE_SECRET_KEY`: Optional live-mode secret key (`sk_live_...`, server-side only)
- `PAYSTACK_LIVE_ENABLED`: Set to `true` ONLY when intentionally enabling gated Live Paystack billing (defaults to `false`)
- `PAYSTACK_TOKEN_SECRET`: Optional dedicated HMAC secret for signing customer scoped invoice tokens
- `APP_BASE_URL`: Public origin used for callbacks and references
- `DBD_SMTP_USER`: Gmail address used to send automatic order request notifications and invoice/receipt PDF emails over TLS port `465`
- `DBD_SMTP_APP_PASSWORD`: Google App Password for `DBD_SMTP_USER` (server-side secret only)
- `DBD_REQUEST_RECEIVER`: Optional receiver email override (defaults to `odubiyidarasimi.work@gmail.com`)

## 4. Database Schema, Migration & Rollback
- **Forward Migration**: `supabase/migrations/001_dbd_owner_v1.sql`
  - Provisions `owner_allowlist`, `inquiries`, `clients`, `projects` (`inquiry_id` unique FK preventing duplicate conversions), `invoices` (integer kobo checks + `amount_paid_kobo + balance_kobo = amount_due_kobo`), `invoice_items`, `payments`, `receipts` (protected by `prevent_receipt_mutation()` trigger enforcing immutability), `payment_events` (`event_key` unique deduplication), `activity_events`, `is_dbd_owner()`, strict owner-only RLS policies, and atomic settlement RPC `settle_paystack_invoice(...)`.
- **Rollback Migration**: `supabase/migrations/001_dbd_owner_v1.down.sql`
  - Cleanly drops tables, trigger, and helper functions if rolling back the V1.0 schema on a staging/dev database.

- **Notification Tracking Migration**: `supabase/migrations/002_request_notifications.sql` (rollback: `002_request_notifications.down.sql`)
  - Provisions `public.request_notifications` (service-role writes + owner-only read RLS) and `public.claim_request_notification(...)` atomic claim RPC preventing duplicate sends on concurrent retries and guarding ambiguous mid-transfer SMTP drops.

- **Notification Permissions Fix Migration**: `supabase/migrations/003_request_notification_permissions.sql` (rollback: `003_request_notification_permissions.down.sql`)
  - Idempotently grants **only** `SELECT, UPDATE` on `public.request_notifications` to `service_role` (leaving RLS enabled with zero `anon`/`authenticated` grants) so post-SMTP tracking updates never fail with permission errors.

- **Billing Live/Test Isolation & Outbox Migration**: `supabase/migrations/004_billing_live_and_mail_outbox.sql` (rollback: `004_billing_live_and_mail_outbox.down.sql`)
  - Provisions `public.payment_attempts` (server-initialized transaction references bound strictly to `invoice_id`, `amount_kobo`, `NGN`, and `mode`), `public.billing_email_outbox` + `public.claim_billing_email(...)` RPC (deduplicated invoice/receipt PDF email tracking), and updates `public.settle_paystack_invoice(...)` to enforce mode-isolated (`test` vs `live`) atomic settlement.

- **Payment Safety & Reconciliation Migration**: `supabase/migrations/005_payment_safety.sql` (rollback: `005_payment_safety.down.sql`)
  - Adds `last_error` and expands `payment_attempts.status` (`'initializing'`, `'initialized'`, `'ambiguous'`, `'succeeded'`, `'failed'`, `'abandoned'`, `'cancelled'`), backed by partial unique index `uq_payment_attempts_one_active_per_invoice` allowing at most **one** active checkout attempt per invoice (only authoritative `'failed'` or `'cancelled'` attempts vacate the slot; `'abandoned'` remains blocked pending verification or owner reconciliation).
  - Adds `service_role`-only RPCs `public.reserve_payment_attempt(...)` and `public.complete_payment_attempt_init(...)` so durable references are reserved before contacting Paystack, concurrent callers return `pending` instead of creating duplicate attempts, and timeouts/mismatched references fail closed as `'ambiguous'`.
  - Hardens `public.settle_paystack_invoice(...)` to reject cross-invoice references (across both `payments` and `payment_attempts`), deduplicate only on matching `(invoice_id, provider_reference)`, and flag distinct successful payments on an already-paid invoice in `payment_events` (`status = 'reconciliation_required'`) and `activity_events`.

### Applying the Schema in Supabase
1. Open **Supabase Dashboard → SQL Editor**.
2. Execute `supabase/migrations/001_dbd_owner_v1.sql`.
3. Execute `supabase/migrations/002_request_notifications.sql`.
4. Execute `supabase/migrations/003_request_notification_permissions.sql`.
5. Execute `supabase/migrations/004_billing_live_and_mail_outbox.sql`.
6. Execute `supabase/migrations/005_payment_safety.sql`.
7. Create an owner user in **Authentication → Users** with email confirmation enabled, and add the exact lowercase email to `OWNER_ALLOWLIST_EMAILS` (and optionally insert into `public.owner_allowlist`).

### Reconciling Pending or Failed Order Notification Emails
1. Every valid customer submission is persisted in `public.inquiries` even if SMTP is unconfigured or fails transiently.
2. In **DBD Studio → Inquiries** (or **Activity Log**), check for `inquiry.notification_pending` / `inquiry.notification_failed`, or query Supabase SQL:
   ```sql
   select i.reference, i.business_name, rn.status, rn.ambiguous_delivery, rn.attempts, rn.last_error
   from public.inquiries i
   left join public.request_notifications rn on rn.inquiry_id = i.id
   where rn.id is null or rn.status <> 'sent'
   order by i.created_at desc;
   ```
3. Once `DBD_SMTP_USER` and `DBD_SMTP_APP_PASSWORD` are configured, the owner can retry delivery from **DBD Studio → Inquiries** or call `POST /api/admin/inquiries/retry-notification` with `{ "inquiryId": "<uuid>" }` (and `"confirmNotInInbox": true` only after verifying an ambiguous-delivery timeout did not already arrive in the inbox).

### Reconciling Customer Invoice & Receipt PDF Emails
1. Issuing an invoice automatically sends a branded invoice email with a real attached PDF (`<invoiceNumber>.pdf`), and verified settlement automatically sends a branded receipt email with an attached PDF (`<receiptNumber>.pdf`).
2. Inspect pending or failed customer billing emails via **DBD Studio → Invoices** or query Supabase SQL:
   ```sql
   select inv.invoice_number, o.email_type, o.recipient_email, o.status, o.ambiguous_delivery, o.attempts, o.last_error
   from public.invoices inv
   left join public.billing_email_outbox o on o.invoice_id = inv.id
   where o.id is null or o.status <> 'sent'
   order by inv.updated_at desc;
   ```
3. Retry from **DBD Studio → Invoices** or `POST /api/admin/invoices/retry-email` (`{ "invoiceId": "<uuid>", "emailType": "invoice" | "receipt", "clientEmail"?: "...", "confirmNotInInbox"?: true }`). Ambiguous or in-flight deliveries require explicit `confirmNotInInbox: true` to prevent duplicate customer emails.

## 5. Route & API Inventory
- `POST /api/inquiries` (Public): Validated website quote intake with honeypot (`websiteHp`), per-IP rate limiting, URL sanitization, client `idempotencyKey` deduplication, and automatic owner email + `<reference>-request-acknowledgement.pdf` notification delivery. Returns `Request received` confirmation even if notification is `pending` so no valid inquiry is lost.
- `GET/POST/PATCH /api/admin` & `/api/admin/:path*`:
  - `GET auth/status`: Safe boolean readiness flags (including `paystackTestConfigured`, `paystackLiveConfigured`, `paystackLiveEnabled`, and `smtpConfigured`; zero secret values or raw allowlist emails exposed).
  - `POST auth/login` & `POST auth/logout`
  - `GET overview`: KPI metrics, inquiry pipeline counts, collection progress, reconciliation summary, recent invoices, recent activity, integration health.
  - `GET/POST/PATCH inquiries`, `POST inquiries/convert`, & `POST inquiries/retry-notification`: Approve and convert inquiries with edited email/scope/NGN quote/due date into a client + project, and retry owner request notifications safely.
  - `GET/POST/PATCH projects`: Track project stages (`agreed`, `in_progress`, `review`, `completed`, `on_hold`, `cancelled`) and next actions.
  - `GET/POST/PATCH invoices`, `GET invoices/pdf`, & `POST invoices/retry-email`: Create draft or issued itemized (`test` or gated `live`) invoices, freeze line items on issue, email invoice PDFs automatically, generate signed customer scoped tokens, stream binary PDFs (`application/pdf`) for invoices and verified receipts, and safely retry invoice/receipt emails.
  - `GET payments` & `POST payments/refund`: View verified payments, immutable receipts, and record explicit refunds (`refund_kobo` subtracted transparently from invoice paid/balance totals).
  - `GET activity` & `GET settings`
  - `GET export?type=inquiries|invoices|payments`: Safe formula-neutralized CSV export (`=`, `+`, `-`, `@`, `\t`, `\r` prefixed cleanly).
- `GET /api/paystack/invoice`: Supports static sandbox fixtures (`DBD-INV-TEST-001/002/003`), Paystack `PRQ_...` test requests, and scoped-token protected DB invoices (`?token=...`; un-tokenized DB `DBD-INV-...` lookups return `403`). Passing `?format=pdf&doc=invoice|receipt` streams a real `application/pdf` file for authorized records.
- `POST /api/paystack/initialize`: Atomically reserves a durable reference via `reserve_payment_attempt` before calling Paystack Hosted Checkout (`test` vs gated `live`), reuses existing `'initialized'` URLs, holds concurrent/ambiguous/`'abandoned'` sessions closed (`pending`), requires returned `reference === reservedRef`, and sets an HTTPS callback back to the customer invoice view.
- `GET /api/paystack/verify` & `POST /api/paystack/webhook`: Require stored `payment_attempts` binding (no metadata-only fallback for new checkout transactions), enforce Paystack `mode` (`test`/`live`), currency (`NGN`), exact `amount_kobo`, and raw HMAC-SHA512 webhook signature validation before atomically settling the invoice, flagging any cross-invoice or duplicate-charge conflicts for reconciliation, and sending the verified Receipt PDF email.

## 6. KPI & Ledger Reconciliation Formulas
- **New Inquiries**: Count of `inquiries` where `status = 'new'`.
- **Active Projects**: Count of `projects` where `stage IN ('agreed', 'in_progress', 'review')`.
- **Payments Received (Selected Range)**: Sum of `max(0, amount_kobo - refunded_kobo)` across verified `succeeded` or `refunded` payments within the selected timeframe (`7d`, `30d`, `90d`, `all`).
- **Outstanding Invoices**: Sum of `max(0, balance_kobo)` across non-draft, non-void issued invoices.
- **Ledger Reconciliation Check**: `ledgerBalanced = true` when zero invoices violate `amount_paid_kobo + balance_kobo === amount_due_kobo` AND `netPaymentsReceivedKobo === totalIssuedPaidKobo`.

## 7. Operational Verification Checklist
1. Visit `/admin/login` without Supabase configured -> confirm fail-closed setup gate appears and unauthenticated `/api/admin/overview` returns `503`/`401`.
2. Enter **Preview Workspace Layout (Isolated Sandbox)** -> verify persistent amber warning banner and responsive tabs across `320px–1440px`.
3. Configure Supabase Auth + migration + env vars on host -> sign in with allowlisted email -> confirm `Overview` KPIs, inquiry conversion idempotency, itemized invoice creation/issuance/void/reissue, CSV export, and Paystack Test webhook verification work end-to-end.
