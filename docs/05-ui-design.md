# 05 — UI Design (Phase 0, design only)

> **Status:** APPROVED — dark observatory with serif + mono confirmed. Implementation lives in `skywatch/`.

---

## 1. Identity: "Aerial observatory"

Survey map meets cinematic flight deck. Dark ink field, warm bone type, signal-amber live states, and role accents that make three dashboards feel related but unmistakably different. Nothing defaults to a shadcn/white-card/blue-button look.

**Signature elements**

- Slowly drifting **topographic contour** backdrop (CSS/SVG layers, reduced-motion off).
- **Radar sweep** on login, pending, and loading states.
- **Viewfinder player frame:** corner brackets, REC dot, mono telemetry (latency / bitrate / battery / timestamp), faint scanline.
- **Role gates** on login that expand on hover and morph into the email field in that role's accent.
- Staggered panel reveals, shared-layout tile → fullscreen, draggable PiP, number tickers, status pulses.

---

## 2. Design tokens

### Colour

| Token | Hex | Usage | Contrast note |
|---|---|---|---|
| Ink | `#0A0E0D` | Base background | Primary canvas |
| Ink-raised | `#121815` | Panels, rails, drawers | One step up from base |
| Ink-line | `#24302B` | Borders, contour lines, dividers | Subtle structure |
| Bone | `#EDE8DC` | Primary text | AA on Ink / Ink-raised |
| Bone-muted | `#9AA39B` | Secondary text, telemetry labels | Check AA on small text |
| Signal Amber | `#FFB020` | Admin accent, live/REC, primary actions | Avoid amber text on amber fill |
| Moss | `#7FB069` | Community accent | Shared-feed highlights |
| Cobalt | `#4C7DFF` | Institution accent | Grid focus, team state |
| Alert Red | `#FF4D3D` | Critical severity, signal lost | Paired with icon + text, never colour alone |
| Success | `#7FB069` | Approved / resolved | Reuses moss |

Role accents are applied via a `data-role` attribute on the shell; the same primitives render amber/moss/cobalt without duplicated components.

### Typography

| Role | Family | Scale / usage |
|---|---|---|
| Display | Instrument Serif | 40–64 px headings, role gate titles, "SKYWATCH" wordmark |
| UI | Space Grotesk | 14–16 px body, buttons, labels, navigation |
| Mono | JetBrains Mono | 11–13 px telemetry, timestamps, counts, OTP cells, status codes |

Letter-spacing: display `-0.02em`; mono `0.04em`; UI `0`. Line heights: display `1.05`, UI `1.5`, mono `1.3`.

### Spacing, radius, depth

| Token | Value | Usage |
|---|---|---|
| `space-1` … `space-8` | 4, 8, 12, 16, 24, 32, 48, 64 px | Consistent rhythm |
| Radius | 0 px for viewfinder frames; 4 px controls; 12–16 px panels/drawers | Deliberate squared video, soft chrome |
| Border | 1 px `Ink-line`; 2 px accent on active role rail | — |
| Depth | Minimal shadows; use accent glow and contour layering instead of heavy elevation | — |

### Motion

| Token | Value | Usage |
|---|---|---|
| Ease | `cubic-bezier(.2,.8,.2,1)` | Page/panel transitions |
| Spring | stiffness `260`, damping `28` | Gates, PiP drag, toggles |
| Stagger | `60 ms` per item | Panels, rails, feed cards |
| Reveal duration | `220–360 ms` | Entrances |
| Pulse | `1.6–2.4 s` loop | REC dot, live status |
| Radar sweep | `6 s` loop | Login / loading / signal lost |
| Ticker | `400 ms` digit roll | Live count, latency |

Implementation uses Framer Motion (`motion`, `AnimatePresence`, `LayoutGroup`, `useReducedMotion`). **Reduced motion disables drift, sweep, and pulses** and replaces transitions with a 100 ms opacity fade; all state is still conveyed by text/icon.

---

## 3. Sitemap

```mermaid
flowchart TD
  L[Portal /login<br/>three role gates] --> V[/verify OTP/]
  V --> P[/pending/]
  V --> A[/admin/]
  V --> C[/community/]
  V --> I[/institution/]
  A --> A1[Fleet]
  A --> A2[Streams]
  A --> A3[People]
  A --> A4[Access]
  A --> A5[Audit + Health]
  C --> C1[Feed hero + side rail]
  C --> C2[Snapshot + report drawer]
  C --> C3[Alerts]
  I --> I1[Multi-feed grid]
  I --> I2[Fullscreen viewer + PiP]
  I --> I3[Incident timeline]
  I --> I4[Team panel]
```

---

## 4. Component inventory

| Component | Purpose | Key states | Motion |
|---|---|---|---|
| `ContourBackdrop` | Drifting topographic field | role accent tint | Slow drift, off on reduced motion |
| `RoleGate` | Login entry per role | idle / hover / selected / accent | Spring expand, morph into field |
| `RadarSweep` | Waiting / loading motif | spinning / paused | Loop, reduced-motion off |
| `OtpCells` | Six digit inputs | empty / filled / error / success | Focus pop, success burst |
| `CountdownRing` | Resend cooldown | counting / ready | SVG stroke progress |
| `RoleShell` | Rail + topbar chrome | admin / community / institution | Panel stagger on mount |
| `StatusDot` | Live/offline/pending | pulse / steady | Pulse |
| `LiveTicker` | Live stream count | value change | Digit roll |
| `FeedTile` | Grid card | live / offline / selected | Layout shared transition |
| `ViewfinderFrame` | Player frame | live / offline / HLS | Corner brackets, scanline |
| `TelemetryOverlay` | Mono readouts (latency/bitrate/battery; optional MAVLink lat/lon/alt/heading) | updating / stale | Ticker, no layout shift |
| `MavlinkMap` (optional M8) | Compact SVG position map with track | live / stale / disabled | Marker easing, stale badge |
| `SignalLost` | Offline placeholder | retrying / backoff | Radar sweep |
| `HlsBadge` | Fallback indicator | visible | Fade + icon |
| `DraggablePiP` | Floating secondary feed | docked / dragging | Spring drag with bounds |
| `SnapshotButton` | Capture still | idle / shutter / saved | Shutter flash |
| `Drawer` | Report / incident / team | closed / open | Spring slide + backdrop |
| `ApprovalCard` | Admin queue item | pending / approve / reject | Swipe-style actions |
| `TimelineItem` | Incident entry | open / ack / closed | Stagger reveal |
| `Toast` | Feedback | success / error | Slide + auto-dismiss |

---

## 5. Wireframes (every screen)

### S1 — Portal login (`/login`)

```
+--------------------------------------------------------------+
|  [drifting contour map / radar sweep]                         |
|                                                              |
|                 SKYWATCH                                     |
|        AERIAL OBSERVATORY  /  LIVE FEED NETWORK               |
|                                                              |
|   +----------------+ +----------------+ +----------------+    |
|   |  ADMIN    >    | |  COMMUNITY >   | | INSTITUTION>   |    |
|   |  amber  gates  | |  moss   gates  | |  cobalt gates  |    |
|   +----------------+ +----------------+ +----------------+    |
|                                                              |
|   [ selected gate morphs -> ]  email ______________  Continue |
|                                                              |
|   OTP only. No passwords.  [rate-limit / abuse notice]       |
+--------------------------------------------------------------+
```

### S2 — OTP verify (`/verify`)

```
+--------------------------------------------------------------+
|  <- back                    SKYWATCH / VERIFY                 |
|                                                              |
|   Code sent to  a***@***.com        [ role accent ]           |
|   [ ][ ][ ][ ][ ][ ]        6 digits, mono, animated focus    |
|                                                              |
|   Resend  ( countdown ring 45s )   Verify code  ->            |
|   Expired / wrong / rate-limited: inline neutral message      |
|   Success: radar burst -> role dashboard                      |
+--------------------------------------------------------------+
```

### S3 — Pending / suspended / unauthorized

```
+--------------------------------------------------------------+
|  [radar sweep]                                                |
|   ACCESS PENDING                                              |
|   Your account is awaiting Admin approval.                    |
|   [refresh status]   [use another email]                      |
|   (suspended: clear reason + support path, no feed details)    |
+--------------------------------------------------------------+
```

### S4 — Admin shell + Fleet (`/admin/fleet`)

```
+--------------------------------------------------------------+
| SKYWATCH / ADMIN   [LIVE 03 ticker]   [system health] (avatar)|
+------+-------------------------------------------------------+
| Fleet| FLEET / DRONES              [+ Register drone]        |
| Strm | +----------------+ +----------------+ +-------------+  |
| Ppl  | | DRONE 01  LIVE | | DRONE 02  OFF  | | DRONE 03    |  |
| Acc  | | pulsing status | | last seen     | | maintenance |  |
| Audit| | model / cam    | | -----------   | | ----------- |  |
|      | +----------------+ +----------------+ +-------------+  |
+------+-------------------------------------------------------+
```

### S5 — Admin Streams (`/admin/streams`)

```
+--------------------------------------------------------------+
| STREAMS   [path] [state] [visibility] [assign ->] [edit]      |
| +----------------------------------------------------------+  |
| | North Ridge   /cam/north   LIVE  assigned   [Access]     |  |
| | West Gate     /cam/west    OFF   private    [Access]     |  |
| | Publish key: shown once / rotated by Admin  (masked)     |  |
| +----------------------------------------------------------+  |
| [+ Add stream]   Source: WiFiLink-RX -> capture -> FFmpeg    |
+--------------------------------------------------------------+
```

### S6 — Admin People & approvals (`/admin/people`)

```
+--------------------------------------------------------------+
| PEOPLE / APPROVAL QUEUE            [institutions] [communities]|
| +----------------------------------------------------------+  |
| | Org: Kwehu Watch   Community  3 members   [Approve][Suspend]|
| | Org: Coast Inst.   Institution 5 members  [Approve][Suspend]|
| | User: a***@mail    pending     role gate   [Approve][Deny]  |
| +----------------------------------------------------------+  |
| Swipe-style approve/deny on touch; every action -> audit      |
+--------------------------------------------------------------+
```

### S7 — Admin Access (`/admin/access`)

```
+--------------------------------------------------------------+
| ACCESS MAP        [stream v]   [subject type v]   [subject v] |
| +----------------------------------------------------------+  |
| | North Ridge -> Institution: Coast Inst.     [Revoke]    |  |
| | North Ridge -> Community: Kwehu Watch       [Revoke]    |  |
| | West Gate   -> (no grants)                  [+ Grant]   |  |
| +----------------------------------------------------------+  |
| Grants are audited; revocation takes effect on next token    |
+--------------------------------------------------------------+
```

### S8 — Admin Audit + Health (`/admin/audit`, `/admin/health`)

```
+--------------------------------------------------------------+
| AUDIT LOG                          [filter actor/action/date]|
| 09:42  a***@mail  user.approve   -> user:64f…   [details]    |
| 09:14  a***@mail  access.revoke  -> stream:12b… [details]    |
|                                                              |
| SYSTEM HEALTH                                                |
| MongoDB [OK]   MediaMTX [OK]   Streams live [03]  OTP [OK]   |
+--------------------------------------------------------------+
```

### S9 — Community feed (`/community/feed`)

```
+--------------------------------------------------------------+
| SKYWATCH / COMMUNITY   [LIVE 01]            (avatar)          |
+---------------+----------------------------------------------+
| SHARED FEEDS  | +------------------------------------------+  |
| > North Ridge| |  [ corner brackets ]   REC  LIVE  amber   |  |
|   West Gate  | |      [ video / WHEP or HLS ]              |  |
|   (moss)     | |  1.02s  2400kbps  78%  [HLS delayed badge] |  |
|               | +------------------------------------------+  |
|  [Snapshot]   |  [Snapshot] [Report incident]  [Alerts 2]   |
+---------------+----------------------------------------------+
```

### S10 — Community snapshot + report drawer (`/community/reports`, overlay)

```
+--------------------------------------------------------------+
|  [ viewfinder still ]   REPORT INCIDENT        severity chips |
|                         note ______________________          |
|                         [attach snapshot]   [Submit]         |
|                         drawer springs in from right         |
+--------------------------------------------------------------+
| ALERTS: 09:14 North Ridge motion note | 08:52 incident closed|
+--------------------------------------------------------------+
```

### S11 — Institution grid (`/institution/feeds`)

```
+--------------------------------------------------------------+
| SKYWATCH / INSTITUTION  [LIVE 03]   [1] [2] [4]   (avatar)    |
+-------+------------------------------------------------------+
| Feeds | +--------------+ +--------------+                    |
| Log   | | Feed A  REC  | | Feed B       |    INCIDENTS       |
| Team  | | [viewfinder] | | [viewfinder] |    09:14 ...       |
|       | +--------------+ +--------------+    08:52 ...       |
|       | +--------------+  [Snapshot] [PiP]                   |
|       | | Feed C       |                                     |
+-------+------------------------------------------------------+
```

### S12 — Institution fullscreen viewer + PiP (`/institution/feeds/[id]`)

```
+--------------------------------------------------------------+
| <- grid   FEED A / FULLSCREEN     telemetry   [exit]          |
| +----------------------------------------------------------+  |
| |              shared-layout expanded video                |  |
| |                                                          |  |
| |  [+-------+]  draggable PiP: Feed B, spring drag, bounded  |  |
| |  | PiP    |                                              |  |
| |  +--------+                                              |  |
| +----------------------------------------------------------+  |
| [Snapshot + annotate]  [Log incident]     [HLS delayed]       |
+--------------------------------------------------------------+
```

### S13 — Institution incidents + team (`/institution/incidents`, `/team`)

```
+--------------------------------------------------------------+
| INCIDENT TIMELINE                        [+ Log incident]     |
|  09:14 HIGH   North Ridge  note…   [snapshot]  [acknowledge] |
|  08:52 LOW    West Gate    note…              [close]        |
|                                                              |
| TEAM PANEL  (own org only)                                    |
|  members [3]   [invite email]   roles [viewer/operator]       |
+--------------------------------------------------------------+
```

### S14 — Player states (component-level)

```
LIVE:      [ brackets ] REC •  latency 0.92s  bitrate 2.4Mbps
OFFLINE:   [ radar sweep ] SIGNAL LOST — retrying in 8s [Retry]
HLS:       [ brackets ] REC •  HLS DELAYED  ~4.2s  [upgrade probe]
TOKEN:     [ subtle spinner ] refreshing access — video persists
UNAUTH:    [ neutral ] Feed not available. Return to dashboard.
MAVLINK:   [ mini SVG map ] LAT 05.603  LON -0.187  ALT 82m  HDG 214°
           stale: "telemetry stale" badge; last position retained
```

---

## 6. Motion spec per screen

| Screen | Entrance | Interactive | State change | Reduced motion |
|---|---|---|---|---|
| Login | Role gates spring in with 60 ms stagger; contour drifts | Gate expands, morphs into email field | Verify success burst → route fade | Fade only, no drift/sweep |
| OTP verify | Cells stagger pop | Focus pop, digit fill | Error shake, success burst | Opacity swap |
| Pending | Radar sweep loop | Refresh spins | Status change → dashboard crossfade | Static icon + text |
| Admin Fleet | Rail + cards stagger | Card hover lift, status pulse | State change updates dot + ticker | No pulse, instant dot |
| Admin Streams | Table rows stagger | Row actions slide | Assign drawer springs | Fade drawer |
| People | Approval cards stagger | Swipe approve/deny | Card exits, audit toast | Immediate removal + toast |
| Access | Grant rows stagger | Grant drawer | Revoke row collapse | Fade |
| Audit/Health | Log items stagger | Filter chips | Ticker roll on counts | Static numbers |
| Community feed | Hero viewfinder scales in, rail follows | Snapshot shutter, report drawer | HLS badge fade, signal lost sweep | Fade, no shutter flash |
| Institution grid | Tiles 60 ms stagger, layout group | Tile → fullscreen shared transition; PiP drag spring | Grid 1/2/4 layout animate | Instant layout swap |
| Fullscreen/PiP | Shared-element expand | PiP spring drag within bounds | Exit shared transition back to tile | Fade |
| Incidents/Team | Timeline stagger | Drawer/toggle | Status chip swap | Fade |
| Player states | REC pulse, scanline | Retry button | Offline ↔ live crossfade | Static badge + text |

---

## 7. Responsive and accessibility

- **Mobile-first:** single column under `sm (640px)`; two-up cards at `md (768px)`; full rail + multi-feed grid at `lg (1024px)` and `xl (1280px)`.
- Institution grid adapts 1 / 2 / 4 feeds by viewport and user choice; PiP docks to a corner on small screens.
- **Keyboard:** skip link, visible focus ring in role accent, all drawers dismiss with `Esc`, feed tiles focusable, drag has keyboard nudge alternative.
- **Screen readers:** `aria-live` for live count, offline state, OTP errors, and ticker updates; labelled telemetry readouts; severity conveyed by text + icon.
- **Contrast:** bone on ink meets AA; accents used for borders/icons/fills with bone or ink text as appropriate; red always paired with text.
- **Reduced motion:** `useReducedMotion` disables drift, sweep, pulses, shutter flash, and shared transitions; replaces with short opacity changes.
- **Targets:** minimum 44×44 px touch targets; OTP cells large enough for mobile.

---

## 8. Anti-generic checklist

- [x] No white cards / Inter / default blue buttons.
- [x] Three role accents with shared underlying primitives.
- [x] Distinct observatory motifs (contours, radar, viewfinder, telemetry).
- [x] Motion earns its place: shared layout, drag, tickers, pulses — all with reduced-motion fallbacks.
- [x] Few screens, each with a clear job; density only where Admin/Institution need it.
