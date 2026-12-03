# 01 — Product Brief (Phase 0, design only)

> **Status:** APPROVED with change requests folded in. Implementation lives in `skywatch/`.
> **Project:** SKYWATCH — role-based live drone-feed observatory.

---

## 1. Product summary

SKYWATCH is a single role-based web platform that delivers a **live video feed from a drone-mounted RunCam** to three audiences through one authentication system and three visually distinct dashboards. Video is never routed through the application server or Cloudinary: the ground station publishes to MediaMTX, and browsers play WebRTC (WHEP) with HLS fallback.

The product is a **mission-control observatory**, not a drone-control app. Its job is to make a shared aerial view trustworthy, legible, and actionable.

---

## 2. Users

| User | Primary goal | Key jobs | What success looks like |
|---|---|---|---|
| **Admin** | Keep the fleet, streams, and access map coherent and auditable | Register drones/streams; approve or suspend institutions and community members; assign feed visibility; inspect audit log and system health; seed first admin | A new institution is live on its assigned feeds within minutes, with a complete audit trail |
| **Community** | Watch shared feeds and contribute ground observations | Open role portal; watch shared live feed; capture a still; report an incident with severity/note/optional still; see alerts | A member can report an observable event in under 30 seconds without leaving the player |
| **Institution** | Monitor several assigned feeds and run an incident log | View 1/2/4-feed adaptive grid; expand a tile to fullscreen; use draggable PiP; snapshot + annotate; log incidents; invite and manage own team | Operators can watch multiple sites simultaneously and hand a clip-worthy moment to their team via a snapshot/incident entry |
| **Unauthenticated visitor** | Understand the three entry points | Pick a role gate, enter email, verify OTP | Reaches the right pending/approved state with clear next step |

**Ownership rule:** an institution or community is an organisation record; users belong to it via `orgId`. Community members see only feeds shared with their community; institution users see only feeds assigned to their institution, plus their own team and incidents.

---

## 3. Product goals

| # | Goal | Measure (v1 proxy) |
|---|---|---|
| G1 | Deliver a dependable live view | p95 time-to-first-frame and stream-up percentage per stream |
| G2 | Make access explicit and revocable | Every stream grant is a `feed_access` record; every admin grant/revoke is audited |
| G3 | Keep onboarding passwordless and safe | OTP completion rate; no shared credentials; rate-limit and attempt-cap enforcement |
| G4 | Turn observation into a record | Snapshot and incident creation from inside the player, attributed to a user |
| G5 | Give each role a purpose-built interface | Role-specific accent, information density, and motion without a generic dashboard template |
| G6 | Be usable and accessible | WCAG AA contrast, keyboard paths, reduced-motion support, mobile-first layout |

---

## 4. Scope (v1)

**Included**

- Three role portals sharing one OTP auth system (`/login`, `/verify`, `/admin`, `/community`, `/institution`).
- Admin: drones + streams CRUD, approval queue, suspension, access assignment, audit log, system health overview.
- Community: assigned/shared feed player, snapshot to Cloudinary, incident report drawer, alerts.
- Institution: adaptive multi-feed grid, shared-layout expansion to fullscreen, draggable PiP, snapshot + annotation, incident timeline, team invitations.
- Live pipeline: RunCam → WiFiLink VTX → 5 GHz → WiFiLink-RX (HDMI) → capture card → ground PC/RPi + FFmpeg → MediaMTX → WHEP with HLS fallback.
- Security: httpOnly JWT cookie, role middleware, short-lived signed playback tokens, hashed OTPs, Zod validation, signed Cloudinary uploads, CSP.
- Failure UX: signal-lost state, HLS fallback badge, silent token refresh, OTP abuse protection.

**Explicitly out of scope for v1**

- Drone flight control or telemetry command/control.
- Recording, DVR, clip export, or video storage on Cloudinary.
- AI detection, object recognition, or automated incident classification.
- Native mobile apps, push notifications, chat, payments, public anonymous feed browsing.
- Multi-tenancy beyond the single institution/community layer described above.

---

## 5. Key assumptions and constraints

1. **Confirmed hardware:** RunCam camera + RunCam WiFiLink (OpenIPC) transmitter. There is **no HDMI capture card and no Raspberry Pi** today.
2. **Primary ingest:** ground laptop with an RTL8812AU adapter running fpv4win/Aviateur, publishing to MediaMTX over a configurable RTMP/RTSP/SRT/WHIP protocol. The laptop needs an internet uplink (4G/Wi-Fi) to reach the VPS.
3. **Fallback ingest:** WiFiLink-RX + HDMI capture card + FFmpeg; documented but requires additional hardware.
4. **Configurable source + simulated test:** `INGEST_MODE` selects `primary`, `fallback`, or `simulated`. A simulated FFmpeg stream is used for hardware-free verification. See `07-hardware-verification-checklist.md`.
5. **MediaMTX host:** Ubuntu VPS with docker-compose; see `08-vps-deployment-guide.md`.
6. **Single Next.js App Router application** plus the MediaMTX container. Cloudinary is used **only for still images**; Resend handles OTP email; MongoDB stores all data.
7. **First Admin is seeded** from `SEED_ADMIN_EMAIL`; all other users start `pending` until approved.
8. **Dark observatory theme with serif + mono type is confirmed.**
9. **Mobile-first responsive**, keyboard accessible, `prefers-reduced-motion` respected.

---

## 6. Visual direction (summary)

**Concept:** "Aerial observatory / mission control" — survey map meets cinematic flight deck.

- **Palette:** Ink `#0A0E0D`, Bone `#EDE8DC`, Signal Amber `#FFB020` (Admin/live), Moss `#7FB069` (Community), Cobalt `#4C7DFF` (Institution), Alert Red `#FF4D3D`.
- **Type:** Instrument Serif (display), Space Grotesk (UI), JetBrains Mono (telemetry).
- **Signature motifs:** slowly drifting topographic contours, radar sweep on login/loading, viewfinder corner brackets, REC dot, mono telemetry, faint scanline.
- **Motion:** staggered reveals (60 ms), shared-layout tile → fullscreen transition, draggable PiP, status pulses, number tickers; reduced motion disables drift/sweep.

Full tokens, wireframes, and motion specs live in `05-ui-design.md`.

---

## 7. Decisions — resolved

1. **Hardware:** RunCam + WiFiLink (OpenIPC); primary laptop/RTL8812AU/fpv4win-Aviateur ingest, fallback capture card + FFmpeg, mode configurable, simulated FFmpeg stream for tests. ✅
2. **MediaMTX:** Ubuntu VPS with docker-compose and deployment guide. ✅
3. **First Admin:** seeded from `SEED_ADMIN_EMAIL`. ✅
4. **Theme:** dark observatory, serif + mono. ✅
5. **Optional M8:** ArduPilot MAVLink telemetry overlay + map with configurable UDP/TCP/serial input. ✅

---

## 8. Approval gate

Phase 0 is **APPROVED**. Implementation is now proceeding in `skywatch/`, milestone by milestone, with lint/typecheck/build reported after each.
