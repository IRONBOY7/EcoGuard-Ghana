# EcoGuard Ghana — TODO

> Legend: [ ] open · [x] done. "Future" rows mirror the Now-vs-Future map in ARCHITECTURE.md §2.

## Immediate (prototype correctness)

- [ ] Register the Cloud project with Earth Engine (Cloud Console → Earth Engine → register; accept ToS) — blocks any live EE feature
- [ ] Select the shared Supabase project, inspect existing schema/policies, apply the reviewed migration, and configure Vercel environment variables
- [ ] Enable Supabase Email/Password sign-in and configure Vercel redirect URLs
- [ ] Create Supabase accounts for authorized viewers/pilots and assign their roles; never use a service-role key in the client
- [ ] Set `EE_APP_URL` in `src/main.jsx` to the public Earth Engine App URL once published
- [ ] Verify the "Explore Historical Images" deep link (`earth.google.com/web/search/Ghana`) resolves correctly; fall back to `https://earth.google.com/` if not
- [ ] Add previous-day fallback for the NASA GIBS daily layer when yesterday's mosaic is missing
- [ ] Connect the local folder to GitHub (`git init` + remote) so pushes don't need the temp-clone flow

## Short-term (make it real)

- [x] Local Supabase web/Pilot integration scaffold, private drone imagery gallery, RLS migration, and Vercel build configuration
- [ ] Verify end-to-end Supabase verification and drone upload flows after project setup
- [ ] Deploy the Vite app to the linked Vercel project after configuring Supabase environment variables
- [ ] Custom monitoring area: let users pick coordinates instead of the fixed Kumasi window
- [ ] Add 2024/2025 EOX mosaic years as comparison options (layers exist: `s2cloudless-2024_3857`, `s2cloudless-2025_3857`)
- [ ] Field-validate the VARI/bare-soil prototype estimates (Tano-Offin, Upper Wassaw, Custom) or replace with published figures when available
- [ ] Add a basic smoke-test script (health + summary + alerts + verify-404) to run before demos
- [ ] Test PWA install + offline mode on a real Android/iOS device

## Future (reserved — adopt a row only when its trigger is met)

- [ ] Live satellite ingest + automated change detection (replace demo metrics)
- [ ] Google Earth Engine tile layers in Before/After cards (swap `eoxTileUrl` templates)
- [ ] Auth + Citizen / Collector / Gov-Admin roles and the full report lifecycle
- [ ] Agency accounts with dispatch → accept → complete workflows and notifications
- [ ] EcoPoints, rewards, quizzes, communities
- [ ] AI chat / vision / voice features (Gemini) and voice reporting
- [ ] API hardening: validation, rate limiting, error handling
- [ ] Public launch checklist (custom domain, analytics, uptime monitor)
