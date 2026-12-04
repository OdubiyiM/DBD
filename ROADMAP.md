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
| 1.1.1 | Official contacts, refined benefit strip, interactive modal concept demos, favicon, accessibility fixes, server-side Gemini `/api/chat` with FAQ fallback, root duplicate cleanup | Delivered in draft; verify `GEMINI_API_KEY` on host and mobile browser checks |
| 1.2 | Secure order requests, references, notifications and private owner dashboard | Backend database, authenticated owner, server validation, rate limits, retention, migration and tests |
| 1.3 | Payment links, verified payment webhooks, invoices and deposits | Confirm merchant eligibility, financial terms and cancellation policy |
| 2.0 | Optional client portal, project status and CRM | Authentication, per-user access controls, privacy and data migration |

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
| 1.1.1 | Official WhatsApp/email defaults, refined 4-benefit strip, interactive concept modal demos, favicon, accessibility polish, and server-side Gemini `/api/chat` with FAQ fallback | Implemented in draft |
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
