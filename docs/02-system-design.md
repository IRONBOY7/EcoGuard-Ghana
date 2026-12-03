# 02 — System Design (APPROVED, updated for confirmed hardware)

> **Status:** APPROVED with change requests folded in. Diagrams and specifications; implementation follows in `skywatch/`.

---

## 1. Video pipeline — configurable ingest

```mermaid
flowchart LR
  RC[RunCam camera] --> VTX[RunCam WiFiLink VTX<br/>OpenIPC, 5 GHz]
  VTX -->|5 GHz link| LAP[Ground laptop<br/>RTL8812AU + fpv4win / Aviateur]
  LAP -->|PRIMARY: configurable RTMP / RTSP / SRT / WHIP| MT[(MediaMTX on Ubuntu VPS)]
  VTX -.->|OPTIONAL FALLBACK| RX[WiFiLink-RX<br/>HDMI]
  RX -.-> CAP[HDMI to USB capture card]
  CAP -.-> PC[Ground PC<br/>FFmpeg H.264]
  PC -.->|RTMP / RTSP / SRT / WHIP| MT
  SIM[Simulated FFmpeg stream<br/>testsynth test source] -.->|TEST publish| MT
  MT -->|WHEP / WebRTC ~0.3-1 s| BR[Browser player]
  MT -->|HLS fallback ~3-6 s| BR
  BR -.->|still frame| API[Next.js API]
  API -.->|signed upload| CL[(Cloudinary: images only)]
```

**Confirmed user context:** RunCam camera + RunCam WiFiLink (OpenIPC) transmitter. There is **no HDMI capture card and no Raspberry Pi** today. Primary ingest is therefore the laptop path. The capture-card path remains a documented fallback and requires additional hardware.

### Ingest modes (server/bridge configurable)

| Mode | Source | Publisher | When used |
|---|---|---|---|
| `primary` | RTL8812AU laptop running fpv4win / Aviateur receiving the OpenIPC 5 GHz link | fpv4win/Aviateur publishes RTMP, RTSP, SRT, or WHIP to MediaMTX | Default production path |
| `fallback` | WiFiLink-RX HDMI → HDMI-to-USB capture card → ground PC | FFmpeg publishes low-latency H.264 over RTMP/RTSP/SRT/WHIP | If primary software/hardware path fails or higher image quality is needed |
| `simulated` | FFmpeg synthetic test source (`testsrc`/`testsynth`) | FFmpeg publishes to the same MediaMTX path | Development, CI, and hardware-free verification |

The chosen mode is **configuration, not code**: `INGEST_MODE` plus protocol-specific publish URLs/credentials documented in `03-architecture.md` and `08-vps-deployment-guide.md`. The app never assumes a specific source; `streams.path` is the stable contract.

### Component responsibilities

| Component | Runs where | Responsibility | Notes |
|---|---|---|---|
| RunCam + WiFiLink VTX | Drone | Capture and 5 GHz transmission | OpenIPC based; no native internet RTSP |
| Ground laptop + RTL8812AU | Drone site | fpv4win/Aviateur receives the link and publishes to MediaMTX | Primary path; needs internet uplink |
| WiFiLink-RX + capture card + FFmpeg | Ground station | Optional HDMI fallback encode/publish | Not currently owned; documented for later |
| MediaMTX | Ubuntu VPS (Docker) | Ingest auth, WHEP + HLS output | See `08-vps-deployment-guide.md` |
| Next.js app | Web host | Auth, RBAC, signed playback tokens, signed Cloudinary uploads, UI | Never proxies video bytes |
| Cloudinary | Cloud | Avatars, logos, snapshots, incident stills | Images only |

### Publish and playback contract

- One MediaMTX `path` per `streams` record; publisher credential is never sent to browsers.
- Viewer tokens are signed with a 60 s TTL, issued after role + `feed_access` checks.
- Player tries WHEP, then silently falls back to HLS with an "HLS delayed" badge.
- Snapshots are client canvas grabs of the rendered video frame, uploaded via server-signed Cloudinary parameters.

### Hardware verification

See `docs/07-hardware-verification-checklist.md` for the full checklist: laptop/RTL8812AU setup, fpv4win/Aviateur publish test, fallback capture-card test, simulated FFmpeg publish, latency measurement, and failure checks.

---

## 2. Latency budget

| Stage | Primary (laptop receiver) | Fallback (capture card) | Notes |
|---|---|---|---|
| Camera + 5 GHz link | 30–80 ms | 30–80 ms | Shared |
| Receiver decode / capture | 50–150 ms | 20–60 ms | Depends on fpv4win/Aviateur and capture card |
| Encode (H.264) | 80–250 ms | 100–300 ms | Hardware acceleration optional |
| Uplink to VPS | 50–150 ms | 50–150 ms | 4G/Wi-Fi variable |
| MediaMTX remux | < 50 ms | < 50 ms | WHEP path |
| Browser decode | ~100 ms | ~100 ms | Client hardware dependent |
| **Estimated WebRTC total** | **~0.5–1.2 s** | **~0.8–1.5 s** | Measured values recorded in checklist |
| HLS fallback | ~3–6 s | ~3–6 s | Badged in UI |

Telemetry in the viewfinder shows measured values instead of hiding the difference.

---

## 3. Failure modes

| Failure | Detection | Product behaviour | Recovery |
|---|---|---|---|
| Stream offline | MediaMTX path state / heartbeat | "Signal lost" radar state with last-known timestamp | Exponential backoff retry + manual Retry |
| Ground bridge disconnected | `drones.lastSeen` stale | Fleet card pulses amber → red | Publisher service auto-restart; admin health view |
| WebRTC blocked | WHEP/ICE failure | Silent HLS fallback + "HLS delayed" badge | Quiet probe upgrades back to WHEP |
| Playback token expired | 401/403 or local TTL | Silent refresh, then re-auth | If refresh fails, redirect with return URL |
| OTP expired / abuse | expiry, attempts, per-email/IP limits | Clear messages, attempt cap at 5 | Resend with 45 s cooldown |
| Unauthorized feed | RBAC + `feed_access` | Neutral "Feed not available" | Return to role home |
| Cloudinary failure | API error | Snapshot disabled with explanation | Retry; no client-side secret fallback |
| MongoDB unavailable | health check | Degraded banner; no session minted | Reconnect with backoff |
| Ingest protocol mismatch |publisher auth/URL error | "Signal lost" with source label | Switch `INGEST_MODE`/protocol in config; see checklist |
| MAVLink input unavailable (optional M8) | telemetry socket timeout | Map freezes at last position with "telemetry stale" badge | Reconnect UDP/TCP/serial per config |

---

## 4. Security model

| Area | Control |
|---|---|
| Authentication | Email OTP only; SHA-256 + per-OTP salt; 10 min expiry; 5 attempts; per-email/IP rate limits |
| Session | `jose` JWT in httpOnly/secure/sameSite cookie, verified in middleware |
| Authorisation | Role + status + org + `feed_access` checks on server; deny by default |
| Stream publish | Publisher credential in VPS config and ground publisher only; never in browser |
| Playback | 60 s signed tokens; WHEP/HLS endpoints derived server-side |
| Validation | Zod on every API input |
| Uploads | Server-signed Cloudinary uploads; folder/type/size constraints |
| Headers/transport | HTTPS, CSP, `X-Content-Type-Options`, `Referrer-Policy`, frame restrictions |
| Audit | Admin actions appended to `audit_logs` |
| Data hygiene | OTP TTL index; image URLs in Mongo, not binaries |

---

## 5. Scaling notes

- WHEP for low-latency small/medium audiences; HLS for fan-out and later CDN distribution.
- One MediaMTX path per stream; size VPS CPU/network for concurrent publishers and transcodes.
- Ground publisher runs as a service with auto-restart and heartbeat.
- Mongo indexes on access lookups, user email, incident/snapshots by stream/time, OTP TTL.
- Rate limits start in-process/DB-backed; move to shared store if horizontally scaled.
- Only `NEXT_PUBLIC_*` values may reach the client; none are secrets.
- Structured logs for auth decisions, stream state changes, and API errors; no video bytes through the app.

---

## 6. Non-goals unchanged

No browser RTSP, no Cloudinary video/recording, no AI detection, no native apps in v1. Optional M8 adds MAVLink telemetry overlay + map only, not flight control.
