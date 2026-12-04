# Dara Digital Build — V1.1

A standalone React + TypeScript + Vite upgrade of the supplied Meta AI export. The original hero, transparent logo mark, founder portrait, navy/blue visual language, service illustrations and 3D effects are retained. This is a public portfolio and inquiry site, **not** the private lead finder.

## Run locally (macOS, Windows or Linux)

Requires Node.js 22.12+ and npm. The MacBook's Node 22 installation may be suitable; run `node -v` first. Open the extracted `DBD-V1.1` folder in Cursor or a terminal:

```sh
npm install
cp .env.example .env.local
npm run dev
```

On Windows copy `.env.example` to `.env.local` using File Explorer or PowerShell. Open the local address printed by Vite. Restart Vite after changing environment variables. Then run:

```sh
npm run typecheck
npm run build
npm run preview
```

`npm install` generates a lockfile; commit it to GitHub. Do not commit `.env.local`. Only public business contact details belong in VITE_ variables; never place AI keys or other secrets in them.

## Configure before launch

1. Set `VITE_DBD_WHATSAPP` (international digits without the + sign) and/or `VITE_DBD_EMAIL` in `.env.local` and on the hosting platform. Contact methods are intentionally unset; without a real contact method the site only prepares/copies inquiry text. No dummy number or invented email is sent to.
2. Confirm prices and scope in `src/siteConfig.tsx`. Basic starts at ₦100,000; Business (₦150,000), Pro (₦250,000) and custom revamps are proposed offerings awaiting owner approval. No fabricated popularity badge or completed project count.
3. Replace concept project entries with genuine work when ready; obtain permission for client assets. The four current CSS illustrations are design concepts, not live sites or client work.
4. Verify copy, privacy wording, contact links, and scope/deposit/refund terms. Add approved social URLs and final domain/SEO assets when available.
5. Follow `docs/TESTING.md` before inviting clients.

## Deployment

Push the contents of this folder to a new GitHub repository. Import the repository into a host supporting Vite static sites, using the Vite preset, `npm run build` and output folder `dist`. `vercel.json` contains these settings. Verify that your hosting plan permits commercial use and its limits/fees suit your budget before selecting it. Configure the public contact environment variables in the host and redeploy. No host, repository or domain has been created in this upgrade. A laptop is not needed to stay online after successful cloud deployment.

## Where to edit

| File | Purpose |
|---|---|
| `src/App.tsx` | Existing responsive hero, founder panel, 3D service cards, pricing, navigation, footer, FAQ chat |
| `src/index.css` | Original effects plus responsive fixes and new section styles; brand tokens |
| `src/siteConfig.tsx` | Service content, pricing, project concepts, contact, seasonal copy |
| `src/components/ProjectGrid.tsx` | Portfolio previews and concept detail dialogs |
| `src/components/OrderDialog.tsx` | Plan selection, inquiry form, WhatsApp/email/copy handoff |
| `src/components/Shared.tsx` | Accessible dialog, contact fallback, process and FAQ |
| `src/assets/founder.webp` | Optimized version of original supplied photograph |
| `src/assets/` | Original supplied image assets retained for future use |
| `PRD.md` | Original requirements and V1.1 implementation addendum |
| `docs/ROADMAP.md` | Future expansion, update checklist, release notes |

## Deliberate limits

This release has no database, owner dashboard, real AI API, online payments, email delivery server, or order confirmation/reference. The chatbot is a clearly labeled scripted FAQ assistant. Order form information remains in memory until copied or sent through a configured third-party contact method; no booking or payment is confirmed. Integrating secure storage and notifications is a separate future release. No unsupported testimonial, success metric or live project claim is made.

## Verification status

Source syntax and local asset checks completed. npm registry access was unavailable in the authoring environment, so dependency installation, production build, full type checking and end-to-end React interactions could not be verified here. See `docs/TESTING.md` for checks and required release gate. No deployment has been performed.
