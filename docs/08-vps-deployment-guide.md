# 08 — VPS Deployment Guide (MediaMTX on Ubuntu)

> **Status:** APPROVED companion doc. Target: Ubuntu 22.04/24.04 VPS with Docker + docker-compose.

---

## 1. Prerequisites

- Ubuntu VPS with a public IP and a DNS name (e.g. `media.example.com`).
- Docker Engine + Docker Compose plugin installed.
- Ports open in the provider firewall and `ufw`:
  - `80/tcp`, `443/tcp` (Caddy/Nginx TLS + HLS/WHEP)
  - `1935/tcp` (RTMP publish, optional)
  - `8554/tcp` (RTSP, optional)
  - `8890/udp` (SRT, optional)
  - WHIP/WHEP over `443` via reverse proxy (preferred).
- A ground publisher (laptop with fpv4win/Aviateur, fallback FFmpeg host, or simulated test host) with internet access.

---

## 2. Directory layout on the VPS

```
/opt/skywatch/
  docker-compose.yml      # copy from skywatch/docker/docker-compose.yml
  mediamtx.yml            # copy from skywatch/docker/mediamtx.yml
  Caddyfile               # TLS reverse proxy
  .env                    # publish + playback secrets (names only in repo)
```

Create it:

```sh
sudo mkdir -p /opt/skywatch
sudo chown "$USER":"$USER" /opt/skywatch
```

---

## 3. MediaMTX configuration

Copy `skywatch/docker/mediamtx.yml` and `docker/docker-compose.yml` to `/opt/skywatch/`.

Key settings:

- `authMethod: internal` (or HTTP auth using the Next.js app if desired).
- Publish user/pass or token matching `MEDIAMTX_PUBLISH_USER` / `MEDIAMTX_PUBLISH_PASSWORD` / `MEDIAMTX_PUBLISH_TOKEN`.
- Paths: use a generic `all_others` path with publish+read auth, or explicit per-stream paths matching `streams.path`.
- Enable HLS (`hls: yes`) and WebRTC (`webrtc: yes`); set `webrtcICEHosts` / `webrtcICEUDPMux` appropriately for the public IP.
- CORS: allow the dashboard origin for WHEP/HLS.

Example path section (illustrative; final file is in the repo):

```yaml
paths:
  all_others:
    publishUser: publisher
    publishPass: "<strong-secret>"
    readUser: viewer
    readPass: "<rotating-token-secret>"
```

> The app issues short-lived signed playback tokens; keep the read secret server-side in Next.js and rotate it deliberately.

---

## 4. docker-compose

The repository `docker/docker-compose.yml` runs MediaMTX with the config mounted read-only and persistent HLS segments in a named volume. Start it:

```sh
cd /opt/skywatch
docker compose pull
docker compose up -d
docker compose logs -f mediamtx
```

Verify:

```sh
docker compose ps
curl -i http://localhost:9997/v3/paths/list
```

---

## 5. TLS reverse proxy (Caddy example)

Caddyfile:

```caddyfile
media.example.com {
  reverse_proxy localhost:8889   # MediaMTX HLS/WebRTC HTTP
  reverse_proxy localhost:9997 {
    # restrict /v3 admin API to localhost or trusted IPs
  }
}
```

Start Caddy in the same compose file or as a system service. Confirm `https://media.example.com/.../index.m3u8` and WHEP endpoint respond without CORS/TLS errors.

If using Nginx instead, proxy `/` to MediaMTX HTTP, set `ProxyPreserveHost`, upgrade headers for WebRTC, and add CORS headers for the dashboard origin.

---

## 6. Environment variables

On the VPS and app host, set values from `skywatch/.env.example`:

| Variable | Where | Notes |
|---|---|---|
| `MEDIAMTX_PUBLISH_TOKEN` / user+pass | VPS MediaMTX config + ground publisher | Never in browser |
| `MEDIAMTX_PLAYBACK_SECRET` | Next.js server + VPS read secret | Signs 60 s viewer tokens |
| `INGEST_MODE` | Ground publisher | `primary`, `fallback`, `simulated` |
| `MEDIAMTX_PUBLISH_PROTOCOL` | Ground publisher | `rtmp`, `rtsp`, `srt`, `whip` |
| `MEDIAMTX_PUBLISH_URL` | Ground publisher | Full URL/path |
| `NEXT_PUBLIC_WHEP_BASE_URL` | Next.js client | Public HTTPS URL only |
| `NEXT_PUBLIC_HLS_BASE_URL` | Next.js client | Public HTTPS URL only |

Use `systemctl` or the platform secret manager for the app; never commit `.env`.

---

## 7. Publisher verification (from any internet host)

Simulated stream first:

```sh
cd /opt/skywatch
bash scripts/publish-simulated.sh rtmp://media.example.com/live/test <publish-secret>
```

Then on the dashboard: Admin → Streams shows `test` live; player shows the test pattern with viewfinder chrome. Follow `07-hardware-verification-checklist.md` for real hardware.

---

## 8. Operations

- **Logs:** `docker compose logs -f mediamtx`; app logs via hosting platform.
- **Health:** `/api/health` checks MongoDB and MediaMTX reachability.
- **Backups:** MongoDB backups per provider; no video stored on the VPS beyond short HLS buffers.
- **Rotation:** rotate publish and playback secrets together with ground publisher config; revocation takes effect on next token/publish attempt.
- **Upgrades:** pin MediaMTX image version; read release notes before `docker compose pull`.

---

## 9. Troubleshooting

| Symptom | Check |
|---|---|
| Publisher rejected | credentials/protocol mismatch; path name; VPS firewall |
| WHEP fails, HLS works | ICE/UDP/TLS config, reverse proxy upgrade headers, CORS |
| HLS works but delayed | expected 3–6 s; badge shown by design |
| Stream shows offline | publisher stopped; `drones.lastSeen` stale; MediaMTX path missing |
| Browser 403 | expired playback token or missing `feed_access` grant |
