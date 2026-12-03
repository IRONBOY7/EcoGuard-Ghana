# 07 — Hardware Verification Checklist

> **Status:** APPROVED companion doc. Use this before claiming the live feed works on real hardware.

---

## 0. What you have vs. what you need

| Item | Status | Purpose |
|---|---|---|
| RunCam camera | ✅ Owned | On-drone capture |
| RunCam WiFiLink (OpenIPC) VTX | ✅ Owned | 5 GHz video link |
| Ground laptop | ✅ Owned | Runs fpv4win / Aviateur + publisher |
| RTL8812AU Wi-Fi adapter | ✅ Owned | Receives the 5 GHz link on the laptop |
| Internet uplink at laptop (4G/Wi-Fi) | ⚠️ Verify | Laptop → VPS MediaMTX |
| MediaMTX on Ubuntu VPS | ⚠️ Deploy via `08-vps-deployment-guide.md` | Ingest + WHEP/HLS output |
| WiFiLink-RX + HDMI capture card | ❌ Not owned | **Fallback only** |
| Raspberry Pi | ❌ Not owned | Not required for primary path |

---

## 1. Primary ingest — laptop + RTL8812AU + fpv4win/Aviateur

- [ ] **1.1 Driver:** install RTL8812AU driver matching kernel on the ground laptop; confirm adapter appears (`iw dev`, correct `wlan*` interface).
- [ ] **1.2 Monitor mode:** put adapter in monitor mode on the channel used by the WiFiLink VTX; confirm packets are received.
- [ ] **1.3 Link:** power the drone/VTX, confirm the 5 GHz link locks and video appears in fpv4win/Aviateur with no tearing at rest.
- [ ] **1.4 Publisher config:** in fpv4win/Aviateur set the output/publish target to the VPS using the protocol you will actually use:
  - [ ] RTMP: `rtmp://<VPS>/live/<path>` + publish key
  - [ ] RTSP: `rtsp://<VPS>:8554/<path>` + credentials
  - [ ] SRT: `srt://<VPS>:8890?streamid=publish:<path>:<token>`
  - [ ] WHIP: `https://<VPS>/<path>/whip` with bearer token
- [ ] **1.5 Config record:** set `INGEST_MODE=primary`, `MEDIAMTX_PUBLISH_PROTOCOL` and `MEDIAMTX_PUBLISH_URL` on the publisher host; copy exact values (secrets stay server/bridge-side only).
- [ ] **1.6 Publish test:** start the publisher; on the VPS confirm the MediaMTX path is live (`/api/health` or MediaMTX API/logs).
- [ ] **1.7 Browser test:** open the dashboard stream; confirm WHEP plays and the viewfinder telemetry appears.
- [ ] **1.8 Latency measurement:** note on-screen latency, stopwatch camera event (e.g. LED flash in frame) to browser display; record value in the table below.
- [ ] **1.9 Uplink test:** throttle or lose the internet uplink; confirm "Signal lost" + backoff, then recovery when uplink returns.
- [ ] **1.10 Service restart:** if a systemd publisher unit is used, reboot laptop and confirm auto-reconnect.

**Result table**

| Test | Protocol | Resolution/fps | Measured latency | Pass? | Notes |
|---|---|---|---|---|---|
| Primary publish | RTMP / RTSP / SRT / WHIP | | | | |
| WebRTC playback | WHEP | | | | |
| HLS fallback | HLS | | 3–6 s expected | | |
| Offline recovery | — | | | | |

---

## 2. Fallback ingest — WiFiLink-RX + capture card + FFmpeg (future hardware)

- [ ] **2.1** Obtain WiFiLink-RX and a USB HDMI capture card.
- [ ] **2.2** Confirm HDMI output resolution/fps from RX (1080p/720p 60).
- [ ] **2.3** Confirm capture card device on the ground PC and that a test capture shows video.
- [ ] **2.4** Set `INGEST_MODE=fallback` and publish with FFmpeg using low-latency H.264 settings documented in the publisher notes.
- [ ] **2.5** Verify dashboard playback, latency, and offline recovery on this path.
- [ ] **2.6** Record measured latency; compare with primary.

---

## 3. Simulated ingest — no hardware required

- [ ] **3.1** On a machine with FFmpeg, run the simulated publisher script in `skywatch/scripts/publish-simulated.sh` pointing at the VPS path.
- [ ] **3.2** Confirm the stream appears as live in Admin → Streams.
- [ ] **3.3** Confirm browser WHEP playback with viewfinder chrome.
- [ ] **3.4** Block WebRTC (browser flag or network rule) and confirm silent HLS + "HLS delayed" badge.
- [ ] **3.5** Stop the publisher and confirm "Signal lost" and retry-with-backoff.
- [ ] **3.6** Use this path for CI/dev so hardware is never a blocker.

---

## 4. Network and security checks

- [ ] VPS firewall allows only required publish/play ports (see `08-vps-deployment-guide.md`).
- [ ] HTTPS/WSS enabled for WHEP and HLS playback.
- [ ] Publisher credential present only on VPS config and ground publisher; absent from browser bundle.
- [ ] Viewer playback token expires in 60 s and is refreshed silently.
- [ ] Access revocation takes effect on next token request.

---

## 5. Optional M8 — ArduPilot MAVLink

- [ ] **5.1** Choose `MAVLINK_TRANSPORT`: `udp`, `tcp`, or `serial`.
- [ ] **5.2** For serial: user in `dialout` group, correct device path and `MAVLINK_BAUD`.
- [ ] **5.3** For UDP/TCP: correct `MAVLINK_ENDPOINT` reachable from the app host.
- [ ] **5.4** Confirm HEARTBEAT, GLOBAL_POSITION_INT, ATTITUDE, BATTERY_STATUS messages arrive.
- [ ] **5.5** Confirm overlay + map update and that "telemetry stale" appears when input stops.

---

## 6. Sign-off

| Checked by | Date | Primary path | Fallback path | Simulated path | MAVLink (if used) |
|---|---|---|---|---|---|
| | | ☐ Pass ☐ Fail | ☐ Pass ☐ Fail ☐ N/A | ☐ Pass ☐ Fail | ☐ Pass ☐ Fail ☐ N/A |
