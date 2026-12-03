# 06 — Implementation Plan (APPROVED)

> **Status:** APPROVED. Implementation is in `skywatch/`. Each milestone ends runnable with lint/typecheck/build reported.

---

## 1. Confirmed decisions driving the plan

- **Ingest:** primary = laptop + RTL8812AU + fpv4win/Aviateur publishing to MediaMTX (RTMP/RTSP/SRT/WHIP); fallback = WiFiLink-RX + HDMI capture card + FFmpeg; mode configurable; simulated FFmpeg stream for testing. See `07-hardware-verification-checklist.md`.
- **MediaMTX:** Ubuntu VPS via docker-compose. See `08-vps-deployment-guide.md`.
- **First Admin:** seeded from `SEED_ADMIN_EMAIL`.
- **Theme:** dark observatory, serif + mono, Framer Motion with reduced-motion fallbacks.
- **Optional M8:** ArduPilot MAVLink telemetry overlay + map with configurable UDP/TCP/serial input.

---

## 2. Milestones

### Milestone 1 — Scaffold, tokens, fonts, motion primitives, MongoDB

- Next.js App Router + strict TS + Tailwind + Framer Motion (`motion`).
- Tokens from `05-ui-design.md`; Instrument Serif / Space Grotesk / JetBrains Mono.
- `ContourBackdrop`, `RadarSweep`, `Reveal`/`Stagger`, `Ticker`, `RoleShell` with reduced motion.
- Mongoose connection, `.env.example` including ingest + MAVLink names.
- **Acceptance:** app boots with observatory identity; reduced motion verified; lint/typecheck/build pass and reported.
- **Risks:** token drift → CSS variables as single source; font loading → `next/font`.

### Milestone 2 — Auth: Resend OTP, sessions, middleware, role portals

- Zod-validated `request-otp`, `verify-otp`, `logout`; SHA-256 + salt; 10 min expiry; 5 attempts; 45 s cooldown; per-email/IP rate limits.
- `jose` JWT httpOnly/secure/sameSite cookie; middleware role/status/org guards; pending screen.
- Three animated role gates, OTP cells, countdown ring, success burst; `SEED_ADMIN_EMAIL` bootstrap.
- Tests for OTP logic and role guards.
- **Acceptance:** seeded admin reaches `/admin`; new user pending; suspended blocked; invalid/expired OTP mints no session; lint/typecheck/build + tests reported.
- **Risks:** email deliverability → verify Resend sender early; cooldown drift → server-authoritative.

### Milestone 3 — Admin dashboard

- Fleet + stream CRUD (including `ingest` config), approvals, suspension, access grant/revoke, audit, health.
- Swipe-style approval actions, live ticker, audit on every admin action.
- **Acceptance:** admin registers drone/stream with configured ingest, approves org, grants feed, sees audit; revoked access fails next token; lint/typecheck/build reported.
- **Risks:** over-granting → deny-by-default; audit gaps → central writes.

### Milestone 4 — Live player + MediaMTX + configurable ingest

- WHEP-first player, silent HLS fallback + badge, backoff reconnect, 60 s signed token refresh, viewfinder telemetry, signal-lost radar.
- `docker/mediamtx.yml`, `docker-compose.yml`, publisher auth; primary/fallback/simulated publisher commands + systemd unit.
- Simulated FFmpeg stream test to verify the full pipeline without hardware.
- **Acceptance:** simulated stream plays with viewfinder chrome; blocking WHEP switches to HLS; stopping publisher shows signal lost and retries; primary/fallback config documented; lint/typecheck/build reported.
- **Risks:** WHEP CORS/TLS → MediaMTX config; uplink variance → bitrate headroom.

### Milestone 5 — Community dashboard

- Shared feed hero, rail, alerts, Cloudinary snapshot via signed upload, incident drawer.
- **Acceptance:** only community-granted feeds visible; snapshot + incident persisted; lint/typecheck/build reported.
- **Risks:** canvas CORS → constrain sources; upload abuse → server limits.

### Milestone 6 — Institution dashboard

- 1/2/4 grid, shared-layout fullscreen, draggable/keyboard PiP, snapshot + annotation, incident timeline, own-team panel.
- **Acceptance:** only assigned feeds/team/incidents; shared transition + PiP bounds; incidents workflow; lint/typecheck/build reported.
- **Risks:** decoder count → cap at 4 concurrent videos.

### Milestone 7 — Cloudinary polish, seed, deployment, README

- Finalise signed uploads, avatars/logos, annotation storage; accessibility + motion pass.
- Seed script (first admin from `SEED_ADMIN_EMAIL`, demo orgs/drones/streams), `.env.example` review, README.
- VPS deployment instructions from `08-vps-deployment-guide.md` linked from README.
- **Acceptance:** fresh clone runs after documented env setup; lint/typecheck/build + tests reported.

### Milestone 8 (optional, approved) — ArduPilot MAVLink telemetry + map

- Configurable MAVLink input: `udp`, `tcp`, or `serial` (`MAVLINK_TRANSPORT`, `MAVLINK_ENDPOINT`, `MAVLINK_BAUD`).
- Parse HEARTBEAT, GLOBAL_POSITION_INT, BATTERY_STATUS, ATTITUDE; expose `/api/telemetry` with RBAC.
- `TelemetryOverlay` + compact SVG `MavlinkMap` with track and "telemetry stale" state; reduced-motion safe.
- **Acceptance:** simulated UDP MAVLink feed drives map/overlay; stale badge when input stops; lint/typecheck/build reported.
- **Risks:** serial access permissions → document `dialout` group; malformed packets → defensive parser.

---

## 3. Testing strategy

| Layer | Coverage |
|---|---|
| Unit | OTP hash/verify/expiry/attempts/cooldown; RBAC matrix; MAVLink parser |
| API/integration | Auth endpoints, approvals, access grant/revoke, snapshot signing, incidents, telemetry scope |
| Pipeline | Simulated FFmpeg publish → WHEP/HLS playback, offline/retry, token expiry |
| Browser manual | Three role portals, mobile layout, keyboard, reduced motion, VPS-hosted MediaMTX |

---

## 4. Risk register

| Risk | Mitigation |
|---|---|
| RTL8812AU/fpv4win publish config differs by build | Configurable protocol + verification checklist |
| No capture card/Pi today | Fallback documented; simulated path keeps development unblocked |
| VPS uplink/CPU limits | Bitrate headroom, HLS fallback, health checks |
| Resend deliverability | Verify sender early |
| Over-broad access | Deny-by-default + token-time access check + audit |
| Motion overload | Reduced-motion paths, limited concurrent animation |
| Secrets in docs/client | `.env.example` names only; grep check in CI |

---

## 5. Definition of done

- Milestones 1–7 complete and runnable; M8 implemented as approved optional scope.
- lint/typecheck/build pass and are reported after each milestone.
- Docs in `docs/` remain the source of truth; hardware checklist and VPS guide included.
- No secrets in client code; non-generic identity verified against `05-ui-design.md`.
