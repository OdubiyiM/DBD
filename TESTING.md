# Verification and release gate

## Verified in latest build & audit (V1.2.0 — Owner Workspace V1.0 + Upgraded Concepts)
- **Typecheck, Lint & Production Build**: `npm run typecheck`, `npm run lint` (`tsc --noEmit`), and `npm run build` (`vite build`) passed cleanly. Client bundle scan across 13 built files confirmed zero `process.env.*` secrets, zero live/test API keys, and zero `@google/genai` server dependencies bundled into `dist/`.
- **Portfolio (Selected Work & Miniature Photographic Concepts)**:
  - Verified live Selected Work cards (**Hi-Tech Industrial Maintenance LTD** `https://hitechidustrial.vercel.app` and **The Gentleman’s Cut** `https://gentlemans-cut2.vercel.app/`) remain cleanly separated above the four **Interactive Design Concepts**.
  - Verified all 4 miniature browser-framed concept cards render bespoke generated local assets cleanly (`images=8, broken=0` in live browser checks) and tested all 4 interactive concept modals (`Beauty studio booking` slot simulation, `Restaurant menu & ordering` tray checkout, `Property listing website` Buy/Rent filter + viewing simulation, `Digital product catalogue` wishlist toggle + seller order simulation).
- **DBD Studio Owner Workspace & Backend Security Suite (`npx tsx`)**:
  - **Fail-Closed Auth & Origin Protection**: Verified unconfigured environments return `503`, missing/invalid Bearer JWTs return `401`, non-allowlisted or unconfirmed emails return `403`, cross-origin `Origin` mutations return `403`, and confirmed allowlisted owner tokens verify cleanly.
  - **Public Inquiry Intake (`POST /api/inquiries`)**: Verified honeypot rejection (`400`), malicious URL rejection (`400`), `503` unconfigured fail-closed handling (allowing frontend WhatsApp/email fallback), valid creation (`201`), and client `idempotencyKey` deduplication (single record stored on duplicate submission).
  - **Idempotent Conversion & Invoice Governance**: Verified duplicate `inquiries/convert` calls return `deduplicated: true` without creating duplicate client/project rows; verified `mode: "live"` rejection (`403`), non-Paystack `hostedInvoiceUrl` domain rejection (`400`), itemized invoice creation + issuance + freeze (`409` on duplicate issue), and void/reissue lineage.
  - **CSV Export Formula Safety**: Verified `sanitizeCsvCell` and `GET /api/admin/export?type=inquiries` safely prefix cells starting with `=`, `+`, `-`, or `@`.
  - **Scoped Token Enforcement & Concurrent Paystack Settlement**: Verified un-tokenized (`403`) and tampered-token (`403`) lookups against DB invoices are rejected while valid scoped tokens succeed (`200`); verified concurrent `Promise.all` calls to `settlePaystackInvoice` create exactly 1 payment and 1 immutable receipt; verified `handlePaystackWebhook` rejects invalid HMAC SHA-512 signatures (`401`), processes signed `charge.success` against `dbRepo`, and rejects kobo mismatches (`409`); verified explicit refund recording updates `netPaymentsReceivedKobo` while keeping `reconciliation.ledgerBalanced === true`.
- **Responsive Browser Verification (Playwright)**:
  - Tested both `/` and `/admin` (`Overview`, `Inquiries`, `Projects`, `Invoices`, `Payments & receipts`, `Activity`, `Settings`, New Invoice modal, and mobile drawer) across `320px`, `360px`, `390px`, `768px`, `1024px`, and `1440px` viewports with zero horizontal overflow (`scrollWidth === innerWidth`), zero broken images, and zero console/page errors.
  - Verified `/admin/login` displays the fail-closed Setup Gate when Supabase env vars are missing and clearly labels isolated Sandbox Preview mode.
- **Ask Dara AI Chatbot & Invoice-First Paystack Test Flows**:
  - Verified Ask Dara drawer opens and dismisses via Escape without horizontal clipping.
  - Note: Live Supabase Auth sign-in and live Supabase SQL execution depend on configuring host environment variables and running `supabase/migrations/001_dbd_owner_v1.sql` in the owner's Supabase project (verified here against `createInMemoryTestRepository()` and mocked auth responses).

## Owner prerequisites before enabling live Supabase Auth / DB & live Paystack payments
1. **Apply Database Migration**: Execute `supabase/migrations/001_dbd_owner_v1.sql` in **Supabase Dashboard → SQL Editor** and create a verified owner account in Supabase Auth.
2. **Configure Server Secrets (Vercel & AI Studio Secrets, never `VITE_` prefixed)**: Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OWNER_ALLOWLIST_EMAILS`, `GEMINI_API_KEY`, `PAYSTACK_SECRET_KEY` (`sk_test_...`), `PAYSTACK_MODE=test`, and `APP_BASE_URL`.
3. **Merchant Verification & Legal Terms (Before Live Billing)**: Complete Paystack merchant KYC verification and approve final DBD deposit, cancellation, and refund policies before considering `PAYSTACK_MODE=live`.

