# Meet Module — Operations Runbook

Quick checks for production (`kornest.jetixia.com` / Hetzner VPS).

---

## Health check

```bash
curl -s https://kornest.jetixia.com/api/health/meet | jq .
curl -s https://kornest.jetixia.com/api/health/storage | jq .
```

**Healthy example:**

```json
{
  "status": "ok",
  "workers": 2,
  "routers": 1,
  "transports": 4,
  "producers": 2,
  "consumers": 2,
  "activeRooms": 1,
  "announcedIp": "168.119.145.188",
  "rtcPortRange": { "min": 40000, "max": 49999 }
}
```

| Field | Meaning |
|-------|---------|
| `status: ok` | At least one mediasoup worker running |
| `status: degraded` | No workers (Meet video will fail) |
| `transports` / `producers` | Should return toward **0** when all meetings end |
| `activeRooms` | Routers still open (one per active meeting room) |

**Leak signal:** `transports` or `producers` stay high for 30+ minutes with no active meetings → restart app (see below).

---

## Structured logs

Meet events are JSON lines on stdout/journalctl:

```bash
sudo journalctl -u kornest -f | grep '"event":"meet.'
```

| Event | When |
|-------|------|
| `meet.join` | User joined meeting |
| `meet.leave` | User left (or disconnect) |
| `meet.room.empty` | Last person left; session ended |
| `meet.sfu.transport_created` | SFU transport (debug) |
| `meet.sfu.produce` | Audio/video published |
| `meet.sfu.error` | SFU handler failed |
| `meet.recording.upload` | Meeting `.webm` saved to org storage (Hetzner) |
| `meet.recording.upload_denied` | Upload blocked (storage quota) |
| `meet.worker.died` | **Fatal** — process exits in ~2s |

Set verbosity: `MEET_LOG_LEVEL=debug` in `.env` (default: `info` in production).

---

## Prometheus metrics

**Endpoint:** `GET /metrics` (same port as the app)

In production, set `METRICS_BEARER_TOKEN` in `.env` and scrape from localhost only:

```bash
# On VPS
curl -s -H "Authorization: Bearer YOUR_TOKEN" http://127.0.0.1:8000/metrics | head -40
```

**Key metrics:**

| Metric | Type | Meaning |
|--------|------|---------|
| `meet_active_rooms` | gauge | Rooms with ≥1 participant |
| `meet_active_participants` | gauge | Unique users in meetings |
| `meet_transports_total` | gauge | Open WebRTC transports |
| `meet_producers_total` | gauge | Active producers |
| `meet_join_total` | counter | Successful video joins |
| `meet_join_errors_total` | counter | Rejected joins (by `reason` label) |
| `meet_session_duration_seconds` | histogram | Session length when room empties |
| `meet_worker_died_total` | counter | Mediasoup worker crashes |
| `meet_recording_upload_total` | counter | Recordings saved to storage |

Example Prometheus scrape config: `docs/meet/prometheus/scrape.example.yml`  
Example alert rules: `docs/meet/prometheus/alerts.example.yml`  
Grafana dashboard JSON: `docs/meet/grafana/meet-dashboard.json`

**Leak alert:** `meet_transports_total > 500` for 30 minutes with `meet_active_rooms == 0`.

---

## Restart Meet (full app)

```bash
cd ~/projects/kornest
git pull && pnpm install && pnpm build
sudo systemctl restart kornest
sudo systemctl status kornest --no-pager
```

On restart the server:

1. Emits `server-shutdown` to connected clients
2. Closes Socket.IO connections
3. Closes mediasoup transports → routers → workers
4. Stops the HTTP server

Active meetings are interrupted but SFU resources should not leak. Ensure systemd `TimeoutStopSec=45` (or higher) on the `kornest` unit.

---

## Firewall (video)

```bash
sudo ufw status | grep -E '3478|40000|49152'
```

Required:

- **40000–49999/udp** — MediaSoup (primary)
- **3478/tcp+udp** — TURN signaling
- **49152–65535/udp** — TURN relay (if using coturn)

---

## Env checklist

```bash
grep -E '^(MEDIASOUP_ANNOUNCED_IP|TURN_URI|TURN_USERNAME|TURN_CREDENTIAL|AUTH_SECRET)=' .env
```

`MEDIASOUP_ANNOUNCED_IP` must be the VPS public IP (`168.119.145.188`).

---

## Common issues

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Black video, 2 users same WiFi | Room/cleanup bug or camera off | Check logs for `meet.sfu.error`; redeploy |
| Works on WiFi, fails on mobile | UDP blocked or no TURN | Open 40000–49999/udp; set `TURN_*` in `.env` |
| `Transport not found` in browser | Stale client after refresh | Usually harmless; rejoin meeting |
| `meet.worker.died` in logs | mediasoup crash / resource | Restart `kornest`; check RAM/CPU |
| Health `workers: 0` | App started before mediasoup init | Restart; check `pnpm postinstall` on deploy |
| `/metrics` returns 503 | `METRICS_BEARER_TOKEN` unset in production | Set token in `.env` and restart |

---

## Alertmanager (email alerts)

Prometheus evaluates rules in `/etc/prometheus/rules/kornest-meet.yml` and sends firing alerts to Alertmanager on `127.0.0.1:9093`.

**VPS setup (Docker, no sudo):**

```bash
cd ~/projects/kornest
bash docs/meet/scripts/alertmanager-setup.sh
```

Default recipient: `hello.imtiaz@jetixia.com` (override with `ALERT_EMAIL=you@jetixia.com`).

SMTP uses Mailcow on `mail.jetixia.com:587` with credentials from Kornest `.env` (`SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_EMAIL`).

**Grafana integration:**

- **Data source:** Connections → Data sources → **Alertmanager** (`http://127.0.0.1:9093`)
- **Dashboard:** Kornest Meet → bottom panels show firing/pending alerts and counts
- **Alerting UI:** Grafana → Alerting → browse rules/alerts (after `sudo systemctl restart grafana-server` if plugin was just enabled)

**Alerts configured:**

| Alert | When it fires |
|-------|----------------|
| MeetWorkerDied | mediasoup worker crash |
| MeetHealthDegraded | `meet_workers_total == 0` for 2m |
| MeetHighJoinFailureRate | >10% join failures for 5m |
| MeetTransportLeak | transports high, no rooms for 30m |
| MeetRecordingUploadFailures | 3+ upload errors in 15m |

**Check:** Prometheus → Alerts tab, or `curl -s http://127.0.0.1:9093/-/healthy`

---

## Optional (not required for pilot)

- **Grafana** — import `docs/meet/grafana/meet-dashboard.json`
- **Sentry** — client error reporting for `useSFU` / `getUserMedia` failures
