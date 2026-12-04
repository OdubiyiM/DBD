# Dara Digital Build — V1.1.1

A standalone React + TypeScript + Vite portfolio and inquiry site for Dara Digital Build, with a server-side Gemini AI chat proxy (`/api/chat`) and offline FAQ fallback. The original hero, transparent `<D>` logo mark, founder portrait, navy/blue visual language, service illustrations, and 3D effects are retained. This is a public portfolio and inquiry site, **not** the private lead finder.

## Run locally (macOS, Windows or Linux)

Requires Node.js 22.12+ and npm.

```sh
npm install
cp .env.example .env.local
npm run dev
```

`npm run dev` runs `tsx server.ts` on `http://0.0.0.0:3000`, serving the Vite app and the `/api/chat` endpoint. Then verify:

```sh
npm run typecheck
npm run build
```

Do not commit `.env.local`. Never prefix server secrets such as `GEMINI_API_KEY` with `VITE_`.

## Configure before launch

1. **Public contact defaults & optional overrides**: Official DBD contacts (`2348063988299` for WhatsApp and `odubiyidarasimi.work@gmail.com` for email) are configured as defaults in `src/dbdFacts.ts` and can be overridden via `VITE_DBD_WHATSAPP` and `VITE_DBD_EMAIL`.
2. **Gemini AI chat (`GEMINI_API_KEY` & `GEMINI_MODEL`)**:
   - Create a free-tier Gemini API key in Google AI Studio (without enabling paid billing).
   - Set `GEMINI_API_KEY` as a **server-side** environment variable (for example in `.env.local` locally, AI Studio **Settings > Secrets**, or Vercel **Project Settings > Environment Variables**).
   - `GEMINI_MODEL` defaults to `gemini-4-hydrogen` (supported free-tier text model; `gemini-3.1-flash-lite` is also permitted).
   - **Free-tier quota note**: Gemini's free tier has per-minute and daily request limits (`429 RESOURCE_EXHAUSTED`). `/api/chat` enforces per-IP rate limits (5 requests / 30s, 15 requests / 10m), caps input length, never receives customer order-form fields, and falls back visibly to the local FAQ assistant if `GEMINI_API_KEY` is missing or quota is reached.
3. **Pricing & portfolio**: Confirm Business (₦150,000), Pro (₦250,000), and custom revamp scopes in `src/dbdFacts.ts`. The four interactive project modals remain clearly labeled as **Concept projects** until genuine client work is added with permission.
4. **Follow `TESTING.md`** before inviting clients.

## Deployment checklist (Vercel)

`vercel.json` builds the Vite frontend (`npm run build` -> `dist/`) while Vercel automatically deploys `api/chat.ts` at `/api/chat`.

1. **Local gate**: Run `npm run typecheck && npm run build` with zero errors.
2. **Environment variables** (in Vercel **Project Settings > Environment Variables**):
   - `GEMINI_API_KEY` (server-side only; free-tier Google AI Studio key, never `VITE_` prefixed, no paid billing needed).
   - `GEMINI_MODEL` (optional; defaults to `gemini-4-hydrogen`; supports `gemini-3.1-flash-lite` and non-deprecated free-tier Gemini 2.5/3.x Flash/Lite models).
   - `VITE_DBD_WHATSAPP` / `VITE_DBD_EMAIL` (optional overrides; default to `2348063988299` and `odubiyidarasimi.work@gmail.com`).
3. **Post-deploy smoke check**:
   - Confirm `/favicon.svg` loads and zero console errors appear.
   - Verify `POST /api/chat` returns a grounded response when `GEMINI_API_KEY` is set, and falls back to the disclosed offline FAQ assistant if quota (`429`) is reached or the key is omitted.
   - Confirm no chat transcripts or customer order-form records are logged or persisted.

## Key files

| File | Purpose |
|---|---|
| `server.ts` & `api/chat.ts` | Express dev/prod server (port 3000) and Vercel serverless `/api/chat` endpoint |
| `server/chatService.ts` | Server-side `@google/genai` client, DBD fact grounding, rate limiting, and validation |
| `src/dbdFacts.ts` | Single source of truth for DBD services, pricing, FAQs, contacts, and offline FAQ fallback |
| `src/App.tsx` | Responsive hero, 4-benefit strip, 3D service cards, pricing, navigation, footer, Ask DBD chat |
| `src/index.css` | Theme tokens, 3D animations, benefit strip, interactive concept modal, and responsive layout |
| `src/siteConfig.tsx` | Frontend config combining `dbdFacts.ts` with optional `VITE_DBD_*` overrides |
| `src/components/ProjectGrid.tsx` | Portfolio cards and interactive simulated concept demo modals |
| `src/components/OrderDialog.tsx` | Plan selection, target date, desired features, brief, and WhatsApp/email/copy handoff |
| `src/components/Shared.tsx` | Accessible dialog, WhatsApp/email contact links, process steps, and FAQ |
| `public/favicon.svg` | Brand `<D>` SVG favicon |
| `PRD.md`, `ROADMAP.md`, `TESTING.md` | Product requirements, release roadmap, and verification checklist |

## Deliberate limits

Order persistence, owner authentication/dashboard, email delivery server, and payment processing remain deferred to later phases. Inquiry messages are prepared on the visitor's device for WhatsApp/email/copy handoff, and chat transcripts are not persisted in a database.
