# DBD — release roadmap and change control

## V1.1 delivered
- Preserved founder portrait and original image assets, vector logo mark/tagline, color identity, service 3D artwork and animations. Wordmark normalized to Dara Digital Build. Touch and reduced-motion layouts favor readability.
- Unified duplicate mobile/desktop hero, pricing and footer. Tablet navigation uses the hamburger; all key sections have stable anchor IDs.
- Added four concept project previews, detail dialogs, process, FAQs and privacy/order disclosure. Removed fake achievements and developer logo demo.
- Added a configurable inquiry form with plan selection, contact fields, project brief, copy and contact handoff. Contact methods must be configured before public launch.
- Configurable content/pricing in `src/siteConfig.tsx`, standalone Vite scaffold, Vercel configuration and build instructions.

## Next releases (proposed)

| Release | Scope | Dependency / gate |
|---|---|---|
| 1.1.1 | Official contacts, refined benefit strip, interactive modal concept demos, favicon, accessibility fixes, server-side Gemini `/api/chat` with FAQ fallback, root duplicate cleanup | Delivered |
| 1.2.0 | DBD Studio Owner Workspace V1.0 (`/admin`, `/admin/login`), Supabase Postgres + strict RLS + fail-closed owner JWT auth, `POST /api/inquiries` idempotency, itemized Paystack Test invoices, immutable receipts, and upgraded photographic miniature concept previews | Implemented in draft; apply `001_dbd_owner_v1.sql` and configure Supabase env vars before live owner use |
| 1.3 | Live Paystack merchant settlement (`PAYSTACK_MODE=live`), direct Paystack API invoice creation from `/admin`, and automated owner/client email alerts | Confirm Paystack KYC verification, financial refund/deposit policy, and verified transactional email provider |
| 2.0 | Optional client portal, conversion analytics, CMS content editing, and authenticated handoff from private Lead Finder | Separate authentication & per-client RLS; keep Lead Finder decoupled from public portfolio |

Private lead-generation remains a separate authenticated application. Do not put prospect records in the public portfolio or frontend bundles.

## Update rules
- Preserve original design and working functionality unless the owner explicitly requests a change.
- Centralize content and replace seasonal campaign copy rather than recreating layouts.
- Add or edit projects through the data module; design concept labels remain until the project is actually built and permission is granted.
- Future services should have server-side adapters; never expose credentials or private lead/order records in the browser.
- Create a Git branch for each update, review changes, run acceptance checks, increment version and merge only after approval. Keep previous deployment available for rollback.

## Change log
| Version | Change | Status |
|---|---|---|
| 1.0 | Original Meta AI prototype and initial PRD | Supplied |
| 1.1.0 | Standalone frontend, responsive fixes, project concepts and inquiry handoff | Delivered |
| 1.1.1 | Official WhatsApp/email defaults, refined 4-benefit strip, interactive concept modal demos, favicon, accessibility polish, and server-side Gemini `/api/chat` with FAQ fallback | Delivered |
| 1.2.0 | DBD Studio Owner Workspace V1.0 (`/admin`), Supabase schema + fail-closed owner auth, durable inquiry intake, Paystack Test invoice governance + immutable receipts, and upgraded photographic miniature interactive concepts | Implemented & verified in draft |
| TBD | | |

## Future update template
- Feature/problem:
- Proposed approach:
- Affected files / components:
- Data and privacy implications:
- Acceptance criteria:
- Tests and results:
- Owner approval / date:
- Version / rollback plan:
