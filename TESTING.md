# Verification and release gate

## Performed in V1.1.1 release audit
- **Typecheck, Lint & Production Build**: Ran `npm run typecheck`, `npm run lint`, and `npm run build` (`vite build` + `tsc --noEmit` across `src/`, `server.ts`, `server/`, `api/`) — all passed cleanly. Confirmed `dist/` bundle contains zero `GEMINI_API_KEY` or `@google/genai` references.
- **Vercel `/api/chat` & Model Config Audit**: Verified `api/chat.ts` bundles cleanly with `esbuild` (ESM, Node target) and handles `GET` (`405`) and `POST` without `GEMINI_API_KEY` (`503` `{ fallback: true }`). Verified `resolveConfiguredModel()` defaults to `gemini-4-hydrogen`, allows valid free-tier `GEMINI_MODEL` overrides (e.g., `gemini-3.1-flash-lite`, `gemini-2.5-flash`), blocks deprecated/paid-only models, and applies `thinkingConfig` only to Gemini 3/4 models.
- **Headless Chromium Browser Audit (360, 390, 768, 1024, 1440px)**:
  - Zero horizontal overflow at all 5 viewport widths.
  - Refined `.value-strip` confirmed at `24px` border radius, equal item widths, 4 columns at `1024px`/`1440px`, 2 columns at `768px`, and 1 column at `360px`/`390px`, with staggered reveal reaching full visibility and matching `52px` hero button heights.
  - Desktop nav links (`#home`, `#services`, `#projects`, `#pricing`, `#about`, `#contact`) and mobile hamburger menu (open + Escape close) verified.
  - All 4 interactive concept modal demos verified (`Concept project · Interactive demo` disclosure banner, Desktop/Mobile preview toggle, interactive controls including Real Estate `Duplex` filter).
  - OrderDialog validated whitespace rejection, optional target date, desired feature checkboxes, and prepared WhatsApp (`https://wa.me/2348063988299?text=...`) and `mailto:odubiyidarasimi.work@gmail.com` links without sending any real messages.
  - Ask DBD confirmed `/api/health` check, disclosed offline FAQ fallback banner, accurate FAQ reply, and zero console/page/network errors.

## Owner release checklist (before publishing)
1. **Set server environment variables** in Vercel (or host): `GEMINI_API_KEY` (free-tier Google AI Studio key, never `VITE_` prefixed) and optionally `GEMINI_MODEL`, `VITE_DBD_WHATSAPP`, `VITE_DBD_EMAIL`.
2. **Test live Gemini response once key is added**: Verify Ask DBD returns a grounded AI answer (and never logs chat transcripts or receives order-form fields) and falls back cleanly on `429` free-tier quota limits.
3. **Physical device & external app handoff check**: Open the site on an actual phone, verify WhatsApp and email app handoff with a test draft (without sending accidentally), and confirm Business/Pro/Revamp pricing terms.
