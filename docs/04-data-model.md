# 04 — Data Model (Phase 0, design only)

> **Status:** APPROVED with change requests folded in. Implementation lives in `skywatch/`.

---

## 1. Conventions

- MongoDB via Mongoose. All collections use `ObjectId` `_id` and `createdAt` / `updatedAt` timestamps unless noted.
- Enums are stored as lowercase strings and mirrored as TypeScript unions in Phase 1.
- Dates stored in UTC. `null` means "not set"; never use empty strings for optional IDs.
- Soft-hide rather than hard-delete where history matters (`users.status = suspended`, stream `state = offline`). Hard deletes are limited to OTP cleanup.
- Every API input is validated with Zod before reaching a model; model-level validation is a second line of defence, not the only one.

---

## 2. Collections

### `users`

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `email` | string | unique, lowercase, indexed | Login identity |
| `name` | string | required, 1–80 chars | Display name |
| `role` | enum | `admin` \| `institution` \| `community` | Chosen at login gate; first admin seeded |
| `status` | enum | `pending` \| `active` \| `suspended` | New users start pending |
| `orgId` | ObjectId \| null | ref `institutions` or `communities` depending on role | Admin may have null |
| `avatarUrl` | string \| null | Cloudinary URL | Images only |
| `lastLoginAt` | Date \| null | — | Telemetry |

### `otps`

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `email` | string | indexed | Lowercase, matches `users.email` |
| `hash` | string | required | SHA-256 of salt + code (+ optional pepper) |
| `salt` | string | required | Per-OTP random salt |
| `attempts` | number | 0–5 | Increment on failed verify |
| `expiresAt` | Date | **TTL index** | 10 minutes after issue |
| `createdAt` | Date | — | Cooldown calculation (45 s resend) |

Only the newest valid OTP per email should be honoured; older records are invalidated on resend.

### `institutions`

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `name` | string | required, unique-ish (normalised check) | Organisation name |
| `logoUrl` | string \| null | Cloudinary URL | Image only |
| `status` | enum | `pending` \| `active` \| `suspended` | Admin approval controls access |

### `communities`

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `name` | string | required | Organisation name |
| `logoUrl` | string \| null | Cloudinary URL | Image only |
| `status` | enum | `pending` \| `active` \| `suspended` | Admin approval controls access |

### `drones`

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `name` | string | required | Operator-facing label |
| `model` | string | required | Exact RunCam model once confirmed |
| `status` | enum | `active` \| `offline` \| `maintenance` | Drone-level state |
| `lastSeen` | Date \| null | indexed | Ground bridge heartbeat |
| `ingest` | object | `{ mode, protocol, sourceLabel }` | Configured ingest source (`primary`/`fallback`/`simulated`) |
| `mavlink` | object \| null | `{ enabled, transport, endpoint, baud? }` | Optional M8; server-side config only |

### `streams`

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `droneId` | ObjectId | ref `drones`, indexed | Source drone |
| `path` | string | **unique**, indexed | MediaMTX path |
| `label` | string | required | e.g. "North Ridge" |
| `state` | enum | `live` \| `offline` | Derived from MediaMTX/heartbeat |
| `visibility` | enum | `private` \| `assigned` | `assigned` requires `feed_access` grants |
| `telemetry` | object \| null | latencyMs, bitrateKbps, batteryPct; optional M8: lat, lon, altM, headingDeg, groundSpeed | Mono overlay + optional map; updated from publisher/MAVLink |

`path` is never derived from user input at playback time; it is resolved server-side from the stream id.

### `feed_access`

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `streamId` | ObjectId | ref `streams`, indexed | Feed being granted |
| `subjectType` | enum | `institution` \| `community` \| `user` | Grant target type |
| `subjectId` | ObjectId | indexed with compound | Target record id |
| `grantedBy` | ObjectId | ref `users` | Auditable actor |
| `createdAt` | Date | — | — |

Unique compound key on `(streamId, subjectType, subjectId)` prevents duplicate grants.

### `snapshots`

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `streamId` | ObjectId | ref `streams`, indexed | Source feed |
| `userId` | ObjectId | ref `users` | Attribution |
| `cloudinaryUrl` | string | required | Stored image URL |
| `publicId` | string | required | Cloudinary public id for later deletion |
| `annotation` | string \| null | max length | Institution annotation, optional |
| `createdAt` | Date | indexed | Timeline ordering |

### `incidents`

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `streamId` | ObjectId | ref `streams`, indexed | Source feed |
| `reporterId` | ObjectId | ref `users` | Attribution |
| `severity` | enum | `low` \| `medium` \| `high` \| `critical` | Report urgency |
| `note` | string | required, max length | Operator observation |
| `snapshotId` | ObjectId \| null | ref `snapshots` | Optional still evidence |
| `status` | enum | `open` \| `acknowledged` \| `closed` | Workflow state |
| `createdAt` | Date | indexed | Timeline ordering |

### `audit_logs`

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `actorId` | ObjectId | ref `users`, indexed | Admin who acted |
| `action` | string | required, stable code | e.g. `user.approve`, `access.revoke` |
| `target` | object | `{ type, id }` | Affected record |
| `metadata` | object \| null | redacted | No secrets, no raw OTPs |
| `at` | Date | indexed | Append-only |

---

## 3. Indexes

| Collection | Index | Purpose |
|---|---|---|
| `users` | `{ email: 1 }` unique | Login lookup |
| `users` | `{ role: 1, status: 1, orgId: 1 }` | Approval queues and team lists |
| `otps` | `{ expiresAt: 1 }` **TTL** | Automatic expiry cleanup |
| `otps` | `{ email: 1, createdAt: -1 }` | Latest OTP / resend cooldown |
| `streams` | `{ path: 1 }` unique | MediaMTX resolution |
| `streams` | `{ droneId: 1, state: 1 }` | Fleet views |
| `feed_access` | `{ streamId: 1, subjectType: 1, subjectId: 1 }` unique + lookup | Access checks |
| `feed_access` | `{ subjectType: 1, subjectId: 1 }` | "My feeds" lists |
| `snapshots` | `{ streamId: 1, createdAt: -1 }` | Snapshot rail |
| `incidents` | `{ streamId: 1, createdAt: -1 }` | Incident timeline |
| `incidents` | `{ reporterId: 1, status: 1 }` | Own reports |
| `audit_logs` | `{ at: -1, actorId: 1 }` | Audit browsing |

---

## 4. Relations

```mermaid
erDiagram
  USERS ||--o{ SNAPSHOTS : creates
  USERS ||--o{ INCIDENTS : reports
  USERS ||--o{ AUDIT_LOGS : acts
  INSTITUTIONS ||--o{ USERS : employs
  COMMUNITIES ||--o{ USERS : includes
  DRONES ||--o{ STREAMS : publishes
  STREAMS ||--o{ FEED_ACCESS : granted_by
  STREAMS ||--o{ SNAPSHOTS : captured_from
  STREAMS ||--o{ INCIDENTS : observed_on
  SNAPSHOTS ||--o| INCIDENTS : evidence
```

---

## 5. Lifecycle and status transitions

| Record | Transition | Trigger |
|---|---|---|
| `users` | `pending → active` | Admin approval (or seeded first admin) |
| `users` | `active → suspended` | Admin suspension |
| `institutions` / `communities` | `pending → active` | Admin approval; gates all member access |
| `drones` | `active ↔ offline ↔ maintenance` | Heartbeat / admin change |
| `streams` | `live ↔ offline` | MediaMTX publish state / heartbeat |
| `otps` | created → consumed/expired | Verify, resend, or TTL |
| `incidents` | `open → acknowledged → closed` | Role-appropriate update |

A suspended org or user must fail the same access check as a missing `feed_access` grant; the UI shows a neutral "Feed not available" state.

---

## 6. Validation rules (Zod at the API boundary)

- Email: normalised lowercase, valid format, length cap.
- OTP: exactly 6 digits as a string (preserve leading zeros).
- Names/labels: trimmed, non-empty, bounded length.
- ObjectIds: validated string format before casting.
- Severity/status/role: enum membership only.
- Notes/annotations: bounded length; no raw HTML rendered.
- Cloudinary `publicId`: validated pattern; folder constrained server-side.
- Pagination: numeric cursor/limit with sane maximums.
