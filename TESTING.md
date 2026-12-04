# Verification and release gate

## Performed during upgrade
- Reopened and extracted supplied archive; all six original images retained.
- Compared source and PRD; removed duplicate layout sections and repaired navigation targets.
- TypeScript transpile syntax check passed for App.tsx, main.tsx, siteConfig.tsx and all three new component files. This is not a dependency-aware typecheck.
- Local image path verified; portrait compressed as WebP. The original JPG is retained unchanged.
- npm registry lookup failed with EAI_AGAIN (DNS/network); no full npm install/build or functional React end-to-end test was possible here.

## Required before launch
1. `npm install`, `npm run typecheck`, `npm run build`, `npm run preview`; check browser console for errors.
2. At 360, 390, 768, 1024, and 1440px viewport widths: verify no horizontal overflow, no missing navigation/hero/pricing/footer, and readable text. Test on an actual phone and throttled mobile connection.
3. All six main links must navigate to their actual sections. Open/close hamburger and test keyboard focus, Escape, browser refresh on a hash URL, and reduced-motion preference.
4. Hover/tap service cards; check 3D art, learn-more expansion, plan selection and portrait/About card. Animations must not obstruct or clip actions.
5. Open each portfolio concept and confirm it is labeled as such. Close with Escape and test the request button.
6. For each pricing plan (including Revamp), validate required fields, preselection, changed selection, prepared message, copy fallback, close/reopen and no false success message. Verify configured WhatsApp/email targets manually using test data; do not send a real inquiry unintentionally.
7. Open Ask DBD, try pricing/service/order queries, confirm scripted FAQ disclosure and contact handoff; verify no chat history stored after refresh.
8. Check keyboard-only navigation, visible focus, contrast, zoom to 200%, screen reader labels, native dialog focus and touch targets. Test in Safari and Chrome.
9. Check actual contact details, prices, terms, portfolio permissions and commercial hosting eligibility before public launch. Verify deployed HTTPS, domain, and metadata.
