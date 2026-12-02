# EcoGuard Ghana — React Full-Stack Prototype

A student innovation prototype for satellite-based environmental monitoring in Ghana.

## Stack
- React + Vite frontend
- Node.js + Express backend
- Supabase Auth, Postgres, and private Storage for configured deployments
- Lucide React icons
- REST API
- Responsive CSS

## Run locally
1. Install Node.js.
2. In this folder run:
   `npm install`
3. Run:
   `npm run dev`
4. Open `http://localhost:5173`

The API runs on `http://localhost:4000`.

## Supabase setup

1. Create or choose the Supabase project shared by EcoGuard web and Pilot.
2. Inspect existing drone imagery data and Storage policies, then apply the
   migrations in order:
   - `supabase/migrations/20261129200000_initial_ecoguard_supabase.sql`
   - `supabase/migrations/20261202000000_drone_fleet_monitoring.sql`
3. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from
   `.env.example`. The anon/publishable key is client-safe; never use a
   service-role key in the browser or Android app.
4. Create an account with the app, then grant trusted operators their role in
   Supabase SQL Editor (see `docs/supabase-integration-contract.md`).
5. Use the same project URL and public key in EcoGuard Pilot. Upload access is
   limited to authenticated users with the `pilot` role.

The initial migration creates private `drone-images` and
`verification-evidence` buckets, role-scoped RLS, demo reference rows, and
verification RPCs. The second migration adds protected drone telemetry and
pilot-report tables.
`server/db.json` remains a local-only demo fallback.

## Deploy to Vercel

1. Import the Git repository into Vercel.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel for Preview
   and Production.
3. Use the included Vite settings (`npm run build`, output directory `dist`)
   and deploy.

The static Vercel deployment uses Supabase directly; it does not host the
local Express demo API. Apply the database migration and configure Supabase
Auth redirect URLs for the Vercel domains before testing sign-in.

## Mobile web app (PWA)

- Open `http://localhost:5173` on your phone (same Wi-Fi) or any page served
  from `dist/` over HTTPS, then use the browser menu → **Add to Home screen**
  (Android) or **Share → Add to Home Screen** (iOS) to install it.
- The production build registers a service worker that caches the app shell
  plus map/font tiles for offline viewing. API data always stays live.
  The worker is never registered in dev, so local iteration is never stale.

## API
- `GET /api/health`
- `GET /api/monitoring/summary`
- `GET /api/alerts`
- `GET /api/agencies`
- `POST /api/alerts/:id/verify`

## Satellite imagery

The Environmental Map can display Esri World Imagery, NASA GIBS daily MODIS
imagery, or EOX's Sentinel-2 2025 cloudless annual mosaic. Sentinel tiles are
served from EOX's public WMTS endpoint and need no API key; selecting an alert
zooms to its coordinates. The Sentinel mosaic is annual imagery, not a live
feed, and the demo alert pins are not satellite-derived mining detections.
ESA describes Sentinel-2's revisit time as five days, so it cannot provide
continuous live video.

The home Monitoring Coverage map uses the same real tile sources. It only
plots non-demo observation records that include coordinates; the decorative
SVG map and fabricated home-page site pins have been removed. The satellite
base layer remains available while live observation records are empty.

EOX's 2025 layer is published under CC BY-NC-SA 4.0. Keep the map attribution
visible and do not use that layer commercially without an appropriate EOX
commercial license. See [EOX Cloudless](https://cloudless.eox.at/) and
[ESA Sentinel-2](https://www.esa.int/Applications/Observing_the_Earth/Copernicus/Sentinel-2).

## Important
Bundled monitoring results are demonstration data. Supabase authentication,
RLS, and storage policies must be configured by applying both migrations
before production writes. AI change detection, validated galamsey classifications,
GIS analysis layers, notifications, and authorized agency workflows require
additional integrations and validation.

Replace the Earth Engine button destination in `src/main.jsx` when the public EcoGuard Ghana Earth Engine App URL is available.

See `docs/supabase-integration-contract.md` for the shared web/Pilot schema,
object-path format, access model, and setup checks. Legacy Firebase deployment
files and the unreferenced `functions/` package are retained for reference but
are no longer used by the active web app.

Mission Control reads private `drone_telemetry` and `drone_reports` records
from Supabase and refreshes telemetry every 15 seconds. The web repository
contains the dashboard and database contract, but not the EcoGuard Pilot app;
the mobile uploader must use the same Supabase project and authenticated
pilot account before real fleet health or reports can appear.
