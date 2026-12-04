# Dara Digital Build (DBD)
## Product Requirements Document
Version 1.0 • 3 December 2026 • Draft for implementation

### 1. Product vision and scope
Build a professional, mobile-first portfolio and service-ordering website for Dara Digital Build. Target Nigerian local businesses, especially beauty studios, restaurants, retailers, real estate firms and event businesses. Convert prospects from cold calls and social media into inquiries and paid projects. The public portfolio is separate from the private lead-generation tool; do not expose private lead data or build that tool into this MVP.

**Primary outcomes:** visitors understand the offer, trust the founder, view example work, select a plan and submit an order request or contact DBD. Measure qualified inquiries, order submissions and signed projects; do not promise sales or search rankings.

### 2. Visual direction
- Brand: DBD — Dara Digital Build. Never rename the brand to Festive Revamp; that is a campaign/service, not the company name.
- Palette: midnight navy #101827, electric blue #38BDF8, action blue #0369A1, off-white #F8FAFC, slate #64748B. Use dark navy text on pale sections and white text on dark sections; ensure accessible contrast.
- Typography: clean sans-serif (Inter or system fallback), bold headlines, readable body text, generous spacing. Avoid excessive gradients, neon glow, generic stock device mockups and repetitive cards.
- Creative services section: asymmetric editorial/bento grid, original browser-window project previews, a stylized map pin and restrained graphics. Keep text straight, readable and easy to implement with CSS Grid.
- Desktop: centered max-width 1200px, split hero with portrait, three pricing columns. Tablet: two-column layouts where space permits. Mobile: single-column sections, stacked pricing, hamburger menu and full-width primary buttons. No horizontal overflow.
- Use supplied mockup images as direction, not as literal page screenshots or final assets. Correct their inconsistent branding, invented statistics, testimonials, email addresses and dates. Replace sample portrait with the founder's supplied photo.

### 3. Page structure and approved copy
**Header:** DBD logo and wordmark; Home, Services, Projects, Pricing, About, Contact; WhatsApp button. Links scroll to corresponding sections.

**Hero:** “Websites and Festive Revamps for Growing Nigerian Businesses.” Supporting copy: “We build and revamp fast, mobile-friendly websites that help people sell, get bookings and grow online.” Show “New websites from ₦100,000” and “Smaller festive revamps available.” Primary CTA: Place an Order; secondary CTA: Chat on WhatsApp. Include a professional founder portrait placeholder (real image to be uploaded) with a concise introduction.

**Founder:** “Hi, I’m Dara, founder of Dara Digital Build. I design websites and digital solutions that help local businesses present themselves professionally, attract inquiries and make it easier for customers to reach them.” Do not add unverified qualifications, client counts or claims.

**Services:** new websites; website redesign and festive revamps; landing pages and booking/WhatsApp integrations; e-commerce setup; Google Business Profile setup and basic local SEO (subject to owner authorization and provider approval). Make seasonal copy configurable so it can be replaced after December without redesigning the site.

**Projects:** use a visual grid with category, title, short problem/solution summary and View Project link. Proposed concepts: beauty booking site, restaurant ordering site, real estate listing site and retail catalogue. Label unbuilt or non-client examples “Concept project”; only publish real client work with permission. No fake reviews. Add testimonials only when genuine feedback is available.

**Process:** choose plan or request quote → agree scope and deposit → design and review → final payment and launch. Include a contact CTA and FAQ covering domain, hosting, delivery estimates, revisions and support. Footer: logo, navigation, verified contact information, social links, privacy notice and terms.

<!-- PAGE BREAK -->

### 4. Pricing and direct ordering
All plans are proposed starting prices in NGN; only the ₦100,000 minimum for a complete new website is confirmed by the owner. Review higher-tier prices and deliverables before launch.

| Plan | Starting price | Proposed scope |
|---|---:|---|
| Basic | ₦100,000 | 1–3 pages, responsive design, WhatsApp/call links, contact form |
| Business | ₦150,000 | 3–5 pages, Basic features, Google Business Profile setup assistance, basic on-page SEO |
| Pro | ₦250,000 | 5–10 pages, Business features, gallery/service showcase, performance optimization, one month of agreed support |
| Website revamp | Custom quote | Festive banners, content edits, responsiveness, speed or redesign; scope-based pricing |

Each plan has an Order button; no fabricated “most popular” badge. State whether domain, hosting, paid integrations, content production and ongoing support are included in the quote. E-commerce/payment integrations are separately scoped unless explicitly included.

**Order flow:** select plan → open accessible order form with selected plan prefilled → enter business name, contact name, email or phone, optional existing URL, desired features and project brief → review price estimate and privacy notice → submit → show confirmed request reference and next steps. Provide WhatsApp fallback if submission fails. Allow optional target date. Never display a success message before server confirmation.

**Payment policy (proposed):** 50% deposit after scope approval, balance before launch; confirm with owner. MVP is a request-to-order workflow, not an instant checkout. Do not collect card or bank credentials. Add a payment provider and server-verified webhooks only in a later release or if explicitly approved.

### 5. AI chatbot
- Floating launcher at bottom-left on all public pages, labeled “Ask DBD”; accessible close button, keyboard navigation and mobile-safe spacing. It must not block forms, pricing buttons or navigation.
- Answer only from approved service, price, process and FAQ content. Ask for business type, desired service and preferred contact route; recommend a plan as an estimate, not a binding quote.
- Provide explicit handoff to WhatsApp or order form. Do not invent availability, completed projects, testimonials, guarantees or discounts. Clearly identify as AI.
- Call AI through a server-side endpoint with rate limits, bounded input/output and environment-stored secrets. Treat messages as untrusted input. Do not expose admin data or collect sensitive personal details. Avoid persisting chat transcripts by default.
- If AI is unavailable or no key is configured, provide a functional FAQ/contact assistant with clear disclosure rather than a broken or fake AI chat.

### 6. Functional requirements
- Navigation, WhatsApp links, project links, pricing buttons and forms must work on mobile and desktop. Configure real contact details centrally; omit unset links.
- Validate forms on client and server, reject spam using honeypot/rate limits, display useful loading, error and success states, prevent duplicate orders on retries.
- Store order requests securely and notify the owner through a configured email service. If notifications fail, preserve the request for owner retrieval. Provide protected owner-only order access or a secure dashboard before collecting public submissions.
- Project details may use reusable pages or modals; missing project assets must show honest placeholders, not broken links.

<!-- PAGE BREAK -->

### 7. Technical architecture and future-proofing
Recommended starting stack: React + TypeScript + Vite (or the builder's equivalent), reusable HTML/CSS components, GitHub for version control, Vercel for deployment, and Supabase for order storage and optional owner authentication. The exact stack and hosting plan are implementation decisions; verify commercial-use eligibility, quotas and fees before choosing. Do not rely on free-tier availability or assume the site is deployed.

**Separation of concerns:** components for Header, Hero, Founder, ServiceGrid, ProjectGrid, Pricing, Process, FAQ, OrderForm, ChatWidget and Footer. Store brand tokens in CSS variables; keep copy, seasonal campaigns, prices, contact links and project metadata in structured configuration or a database. Use service adapters for chatbot, notifications and future payments. Never hardcode API keys, payment details or contact secrets into frontend code.

**Suggested data model:**
- `site_settings`: brand, hero copy, contact links, seasonal campaign, feature flags.
- `plans`: id, slug, name, amount_ngn, features, active, display_order.
- `projects`: id, slug, title, category, summary, image, demo_url, status, permission_confirmed, published.
- `orders`: id, reference, plan_id, quoted_amount, business_name, contact_name, email, phone, brief, existing_url, status, created_at, updated_at.
- `order_events`: order_id, status, timestamp, owner note (private).

Use migrations, stable IDs, timestamps, row-level security, owner-only policies and server validation. Public visitors may submit via a protected endpoint but may not list or read other orders. Collect minimum data, disclose its purpose and provide deletion/contact procedures. Do not expose service-role keys. Store sample values separately from production data.

### 8. Non-functional requirements
- Mobile-first for slow Nigerian networks: compressed WebP/AVIF assets, responsive sizes, lazy-load below fold, avoid autoplay video and heavy animations. Target initial compressed transfer under 1 MB where practical; test on throttled mobile network.
- Accessibility: semantic landmarks, labeled forms, visible focus, keyboard navigation, reduced-motion support, 44px touch targets where practical, WCAG AA contrast and useful alt text.
- SEO: descriptive title/meta description, canonical URL, Open Graph image, sitemap and robots configuration; structured data only for verified business details.
- Security: HTTPS, server-side validation, least privilege, rate limiting, dependency updates, safe error messages and no secrets in repository. Obtain consent where needed for optional analytics.
- Reliability: loading/error/empty states, graceful fallback for chat and contact, no dependency on owner's MacBook being online after cloud deployment.

### 9. Acceptance tests and release gate
- At 360, 390, 768, 1024 and 1440px widths, no overflow; pricing stacks appropriately and navigation works.
- Brand and hero match the approved wording; real portrait can be swapped without layout changes; all example work is truthfully labeled.
- Every plan opens the correct prefilled order; valid order creates exactly one private record and returns a reference. Invalid and failed requests show errors; notification failure does not erase orders.
- Chat launcher is bottom-left, works with keyboard/touch, answers approved FAQs and offers handoff. Missing AI configuration falls back visibly.
- Verify all real phone/email/social links, privacy notice, owner access, permissions and environment variables. Confirm pricing, payment terms, hosting eligibility and recurring costs before public launch.

<!-- PAGE BREAK -->

### 10. Release roadmap and future updates
**MVP / v1.0:** responsive portfolio, portrait, editable services and pricing, concept projects, contact links, secure order request flow and FAQ/AI assistant fallback. Build the smallest working version before adding complexity.

**v1.1 — proposed:** owner dashboard to edit content, add projects, manage orders and switch festive campaigns; real AI chat integration if not enabled in MVP; email notifications and inquiry analytics.

**v1.2 — proposed:** payment integration (e.g., a supported Nigerian payment provider after merchant eligibility is checked), invoices, deposit tracking, automated confirmations and project status portal.

**v2.0 — optional:** authenticated client dashboard, support tickets, maintenance subscriptions, multilingual pages, case studies, automated CRM follow-ups and integrations with the separate private lead finder. Keep lead-generation data private and comply with data-source licensing; do not turn the public portfolio into a lead database.

### 11. Open decisions / assets required
- [ ] Founder professional photograph and final DBD logo (SVG/PNG).
- [ ] Verified WhatsApp number, business email, social links and domain.
- [ ] Confirm Business/Pro prices, inclusions, deposit, support period and delivery estimates.
- [ ] Supply approved project screenshots and live URLs; confirm client permissions.
- [ ] Choose hosting, storage, email and AI providers with acceptable commercial terms and budget.
- [ ] Approve privacy notice, order terms, cancellation/refund policy and final design.

### 12. Change control and update space
Keep this PRD in the repository as `PRD.md`. Increment the version for each approved change; update the affected requirements, acceptance tests and configuration together. Use feature flags for unfinished functionality and never remove existing working features without approval. Keep the homepage modular so new sections, offers and services can be inserted or reordered without rewriting the page.

| Version | Date | Change / decision | Status |
|---|---|---|---|
| 1.0 | 2026-12-03 | Initial portfolio and ordering requirements | Draft |
| 1.1.0 | 2026-12-03 | Standalone frontend, responsive fixes, concept projects, inquiry handoff | Delivered |
| 1.1.1 | 2026-12-03 | Official contacts (`2348063988299`, `odubiyidarasimi.work@gmail.com`), refined 4-benefit strip, interactive concept modal demos, favicon, and server-side Gemini `/api/chat` with FAQ fallback | Implemented in AI Studio draft |
| 1.2.0 | 2026-12-04 | DBD Studio Owner Workspace V1.0 (`/admin`, `/admin/login`), Supabase Postgres schema & fail-closed RLS/Auth, public `POST /api/inquiries` persistence with idempotency, itemized Paystack Test invoice governance, immutable receipts, and photographic miniature interactive portfolio concept previews | Implemented in draft |

**Future update notes:**

- Feature / problem: ______________________________
- Proposed solution: ______________________________
- Priority / release: ______________________________
- Acceptance criteria: ____________________________
- Owner approval / date: __________________________

### 13. AI builder handoff
Read this PRD before writing code. Use the latest desktop and mobile mockups for visual reference, but follow this document for accurate copy, pricing and brand identity. Build reusable responsive sections, implement real actions, and never invent live integrations or business achievements. Start with mock data clearly marked as such; replace it before launch. Provide a README with setup instructions, environment variable names (not values), migration steps, local testing and deployment instructions. Commit source to GitHub so the owner can continue in Lovable, Cursor or another editor. Report implemented features, deferred items, unresolved decisions and test results after each iteration.

---

### V1.1 implementation addendum
This release adapts the supplied Meta AI source rather than replacing its visual identity. The original portrait, transparent logo mark and 3D service effects are retained; the logo's text is normalized to Dara Digital Build. A single responsive hero, pricing grid and footer replace conflicting variants. Four illustrative, clearly labeled project concepts, FAQs, process and inquiry workflow have been added. See `ROADMAP.md` for future updates.

**V1.1.1 incremental update:**
- Official public contact defaults configured (`2348063988299` for WhatsApp, `odubiyidarasimi.work@gmail.com` for email) with optional `VITE_DBD_WHATSAPP` and `VITE_DBD_EMAIL` environment overrides.
- Refined the 4-benefit strip below the hero into a 24px rounded card container with equal columns, aligned icons, responsive breakpoints, and subtle staggered entrance.
- Upgraded the four clearly labeled concept project modals into interactive simulated demos with Desktop/Mobile preview toggles and prefilled inquiry handoff.
- Added `/favicon.svg` and accessibility improvements (removed nested interactive elements on service/about cards, improved WCAG AA contrast on `#0369A1` actions, added mobile/chat focus management, optional target launch date, and desired feature checkboxes in the order dialog).
- Added server-side Gemini chat endpoint (`POST /api/chat` via Express `server.ts` locally and `api/chat.ts` on Vercel) using `@google/genai` with `gemini-4-hydrogen` default, grounded DBD facts, rate limiting, input bounds, and explicit fallback to the offline FAQ assistant when `GEMINI_API_KEY` is unset or quota is reached.
- Updated **Ask Dara** chatbot UI with a semi-realistic 3D portrait-derived founder avatar (`src/assets/founder.webp` reference), clear automated AI identity badge, compact fallback notice + `Retry AI`, and responsive `dvh`/safe-area sizing (`320px–1440px`).
- Updated Portfolio under **Selected Work** with two live website builds (**Hi-Tech Industrial Maintenance LTD** and **The Gentleman’s Cut** Lagos showcase project) featuring genuine WebP live screenshots and verified external links, cleanly separated from the four **Interactive Design Concepts**.
- Replaced generic cart checkout with **Invoice-First Paystack Test Mode** (`/api/paystack/invoice`, `/api/paystack/verify`, `/api/paystack/webhook`) aligned with Paystack Payment Requests / Invoices: owner creates/approves invoices in Paystack Dashboard Test Mode (no exposed public create-invoice endpoint without auth/DB), separate deposit vs balance demo invoices without assumed deposit rules, Paystack hosted invoice link support, server-side Payment Request + transaction verification + raw-body HMAC SHA-512 webhook deduplication, and branded print/PDF invoice and verified-only receipt views (never issued from URL callback parameters alone). Live payments remain disabled until persistent storage, owner authentication, final legal/refund terms, and Paystack merchant verification are completed.

**V1.2.0 Owner Dashboard V1.0 & Upgraded Portfolio Concepts update:**
- Upgraded the four **Interactive Design Concepts** cards with real-feeling miniature website frames using bespoke generated concept photography (`Beauty studio booking`, `Restaurant menu & ordering`, `Property listing website`, `Digital product catalogue`) and richer interactive demos (booking simulation, meal tray checkout, property Buy/Rent + type tabs + neighborhood map, retail wishlist & seller order simulation), clearly labeled as illustrative concepts only.
- Added Supabase PostgreSQL schema (`supabase/migrations/001_dbd_owner_v1.sql` + `.down.sql`) with strict owner-only RLS, immutable receipts trigger, atomic payment settlement RPC (`settle_paystack_invoice`), and server-side fail-closed owner Bearer JWT + allowlist verification (`server/adminAuth.ts`).
- Added durable public inquiry intake (`POST /api/inquiries`) with honeypot, rate limits, and idempotency key deduplication while retaining automatic WhatsApp/email handoff fallback if DB env vars are absent.
- Built private **DBD Studio — Owner Workspace** (`/admin`, `/admin/login`, nested views via lazy-loaded `src/admin/*`) featuring Overview KPIs + ledger reconciliation, Inquiries + single idempotent conversion, Projects, Itemized Test-Mode Invoices (draft/issue/freeze/void/reissue + scoped customer link tokens + printable invoice/receipt views), Payments & Refunds, Activity log, Settings, CSV exports, and isolated fail-closed Setup Gate + opt-in Sandbox Preview mode. Live Paystack payments remain disabled (`sk_test_` only).


