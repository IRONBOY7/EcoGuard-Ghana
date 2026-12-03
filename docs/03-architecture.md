# 03 — Architecture (Phase 0, design only)

> **Status:** APPROVED with change requests folded in. Implementation lives in `skywatch/`.

---

## 1. Folder structure (planned)

```
/app
  /(public)/login, /(public)/verify
  /(admin)/admin/{fleet,streams,people,access,audit,health}
  /(community)/community/{feed,alerts,reports}
  /(institution)/institution/{feeds,incidents,team}
  /api/auth/{request-otp,verify-otp,logout}
  /api/streams, /api/streams/[id]/token
  /api/snapshots           (Cloudinary sign + persist)
  /api/incidents
  /api/admin/*             (drones, streams, users, institutions, communities, access, audit)
  /api/health, /api/telemetry (optional M8)
/components
  /player   (WHEPHlsPlayer, ViewfinderFrame, TelemetryOverlay, SignalLost, PiP, MavlinkMap)
  /motion   (Reveal, Stagger, RadarSweep, Ticker, SharedTile)
  /ui       (Button, Field, Badge, Drawer, Toast, Avatar, StatusDot)
  /layout   (RoleShell, Rail, Topbar, ContourBackdrop)
/lib
  db.ts, auth.ts, otp.ts, resend.ts, cloudinary.ts, rbac.ts,
  validators.ts, rate-limit.ts, mediamtx.ts, audit.ts, mavlink.ts
/models
/middleware.ts
/docker/mediamtx.yml, docker-compose.yml
/scripts/publish-simulated.sh, seed.ts
/docs  (design package, including hardware checklist + VPS guide)
/tests
```

Route groups keep role chrome and accents isolated while sharing one auth system and one set of UI primitives.

---

## 2. Module boundaries

| Module | Owns | Must not do |
|---|---|---|
| `lib/db` | Mongoose connection, connection caching, health | Business rules |
| `lib/auth` | JWT sign/verify, cookie options, session helpers | Send email or read OTP storage directly |
| `lib/otp` | Generate, hash (SHA-256 + salt), constant-time verify, attempts, expiry, TTL cleanup | Send email |
| `lib/resend` | OTP email delivery only | Auth decisions |
| `lib/rbac` | Role/status/org checks, `feed_access` resolution, permission helpers | Cookie handling |
| `lib/validators` | Shared Zod schemas for all API inputs | Database writes |
| `lib/rate-limit` | Per-email and per-IP counters/windows | User-facing copy |
| `lib/cloudinary` | Signed upload parameters, folder/resource constraints | Store image bytes in MongoDB |
| `lib/mediamtx` | Playback token signing, path helpers, state mapping, ingest-mode config | Proxy video |
| `lib/mavlink` (optional M8) | Parse UDP/TCP/serial MAVLink into telemetry overlay state | Fly the drone or send commands |
| `lib/audit` | Append-only admin action records | Modify business records |
| `/middleware` | Route protection, role gate, redirect to `/pending` or `/login` | Trust client-provided role claims without signature verification |

---

## 3. API routes (planned)

| Method | Route | Purpose | Guard | Validation |
|---|---|---|---|---|
| POST | `/api/auth/request-otp` | Start login: upsert pending user, create hashed OTP, send via Resend | Public + rate limit | email, `role` enum |
| POST | `/api/auth/verify-otp` | Verify code, enforce expiry/attempts, issue session | Public + rate limit | email, 6-digit OTP |
| POST | `/api/auth/logout` | Clear session cookie | Session | none |
| GET | `/api/streams` | List streams visible to the session | Session + RBAC | query filters |
| POST | `/api/streams/[id]/token` | Issue 60 s signed playback token; choose WHEP/HLS endpoints | Session + `feed_access` | stream id |
| POST | `/api/snapshots` | Create Cloudinary signature and save snapshot metadata | Session + feed access | streamId, optional annotation, data constraints |
| POST | `/api/incidents` | Create incident with severity, note, optional snapshot | Session + feed access | streamId, severity enum, note length, snapshotId |
| GET | `/api/incidents` | List incidents scoped to role/org | Session + RBAC | streamId, cursor, limit |
| GET/POST/PATCH | `/api/admin/drones`, `/api/admin/streams` | Fleet and stream CRUD | Admin | full Zod schemas |
| GET/PATCH | `/api/admin/users`, `/api/admin/institutions`, `/api/admin/communities` | Approve, suspend, manage orgs | Admin | status enum, ids |
| GET/POST/DELETE | `/api/admin/access` | Grant/revoke feed visibility | Admin | streamId, subjectType, subjectId |
| GET | `/api/admin/audit` | Audit log with filters | Admin | actor, action, date range |
| GET | `/api/health` | DB + MediaMTX reachability | Admin or internal | none |
| GET | `/api/telemetry` (optional M8) | Latest MAVLink telemetry for a stream | Session + feed access | streamId |

All errors use a consistent shape: `{ error: { code, message, details? } }`. Validation failures return field-level details; authz failures stay deliberately neutral.

---

## 4. Auth flow sequence

```mermaid
sequenceDiagram
  actor U as User
  participant P as Role portal (Next.js)
  participant Q as /api/auth/request-otp
  participant R as Resend
  participant D as MongoDB
  participant V as /api/auth/verify-otp
  participant M as Middleware

  U->>P: Choose role gate, enter email
  P->>Q: POST {email, role}
  Q->>Q: Zod validate + rate limit (email/IP)
  Q->>D: Upsert user (pending), create OTP hash+salt, attempts=0, expiresAt=+10m
  Q->>R: Send 6-digit OTP
  R-->>U: Email with code
  U->>P: Enter 6 digits
  P->>V: POST {email, otp}
  V->>D: Load OTP; check expiry, attempts, constant-time hash compare
  alt valid code and user approved
    V->>D: Mark active if eligible
    V-->>P: Set httpOnly/secure/sameSite JWT cookie (jose)
    P->>M: Navigate to /{role}
    M->>M: Verify signature, role, status, org scope
    M-->>P: Allow dashboard
  else pending / suspended / invalid / expired
    V-->>P: Neutral error, no session; keep cooldown state
  end
```

**Session rules**

- New users are `pending`; only an Admin can move them to `active` (first Admin is seeded from env).
- Middleware denies `suspended` users and redirects `pending` users to a waiting screen.
- On token expiry, the player silently refreshes via `/api/streams/[id]/token`; full session expiry returns to `/login` with a return URL.

---

## 5. Role / permission matrix

Legend: **A** = all, **O** = own org/team only, **S** = streams explicitly assigned/shared, **–** = no access.

| Capability | Admin | Institution | Community |
|---|---|---|---|
| View own dashboard | A | O | O |
| View stream | A | S | S |
| Create/snapshot still from viewed stream | A | S | S |
| Report/log incident | A | S | S (own reports) |
| View incidents | A | O on assigned streams | Own reports |
| Manage drones/streams | A | – | – |
| Approve/suspend users and orgs | A | – | – |
| Assign feed access | A | – | – |
| Invite/manage own team | A | O | – |
| View audit log / system health | A | – | – |
| Issue playback token | Only after access check | S | S |

Institution users may manage their **own team** but cannot approve other institutions or change global access. Community members cannot create institution records.

---

## 6. Environment variables (documented in `.env.example` during Phase 1)

| Name | Scope | Purpose | Notes |
|---|---|---|---|
| `MONGODB_URI` | Server | MongoDB connection | Required |
| `JWT_SECRET` | Server | Signs session JWTs (`jose`) | Required, strong random value |
| `OTP_PEPPER` | Server | Optional additional HMAC input for OTP hashing | Recommended; rotate carefully |
| `RESEND_API_KEY` | Server | OTP email delivery | Required |
| `OTP_FROM_EMAIL` | Server | Verified sender address | Required |
| `CLOUDINARY_CLOUD_NAME` | Server | Signed upload target | Required |
| `CLOUDINARY_API_KEY` | Server | Signed upload target | Required |
| `CLOUDINARY_API_SECRET` | Server | Signature generation | Required, never client-exposed |
| `MEDIAMTX_PUBLISH_TOKEN` | Server/bridge | Ground bridge publish credential | Never sent to browsers |
| `MEDIAMTX_PLAYBACK_SECRET` | Server | Signs 60 s viewer tokens | Never client-exposed |
| `MEDIAMTX_API_URL` | Server | Internal health/state checks | Not used by browser |
| `INGEST_MODE` | Server/bridge | `primary` \| `fallback` \| `simulated` | Selects source path |
| `MEDIAMTX_PUBLISH_PROTOCOL` | Server/bridge | `rtmp` \| `rtsp` \| `srt` \| `whip` | Protocol used by publisher |
| `MEDIAMTX_PUBLISH_URL` | Server/bridge | Full publish URL for the selected protocol | e.g. `rtmp://vps/live` |
| `MEDIAMTX_PUBLISH_USER` / `MEDIAMTX_PUBLISH_PASSWORD` | Bridge | Publisher credentials | Never client-exposed |
| `MEDIAMTX_WHIP_PUBLISH_URL` / `MEDIAMTX_SRT_PUBLISH_URL` | Bridge | Alternate publish endpoints | Used when protocol changes |
| `MAVLINK_ENABLED` | Server | Optional M8 toggle | default `false` |
| `MAVLINK_TRANSPORT` | Server | `udp` \| `tcp` \| `serial` | Optional M8 |
| `MAVLINK_ENDPOINT` / `MAVLINK_BAUD` | Server | Socket address or serial device + baud | Optional M8 |
| `NEXT_PUBLIC_WHEP_BASE_URL` | Client | WHEP endpoint base | Public URL, no secret |
| `NEXT_PUBLIC_HLS_BASE_URL` | Client | HLS endpoint base | Public URL, no secret |
| `SEED_ADMIN_EMAIL` | Server/bootstrap | First admin account | Used by seed script only |
| `OTP_TTL_MINUTES` | Server | OTP lifetime (default 10) | Optional |
| `OTP_MAX_ATTEMPTS` | Server | Attempt cap (default 5) | Optional |
| `RESEND_COOLDOWN_SECONDS` | Server/client hint | Resend cooldown (default 45) | Optional |
| `RATE_LIMIT_*` | Server | Per-email/IP windows | Optional tuning |

Only `NEXT_PUBLIC_*` values may reach the client, and none may be secrets.

---

## 7. Cross-cutting conventions

- **Validation:** Zod schemas shared between client and server where safe; server always revalidates.
- **IDs:** Mongo `ObjectId` as strings at the API boundary.
- **Time:** store UTC; display in viewer locale with mono timestamps in telemetry.
- **Errors:** central helper mapping domain errors to stable codes (`OTP_EXPIRED`, `RATE_LIMITED`, `FORBIDDEN`, `STREAM_OFFLINE`, etc.).
- **Testing:** unit tests for OTP hashing/expiry/attempts and RBAC guards; integration tests for auth endpoints and access checks; manual browser matrix for WHEP → HLS fallback.
