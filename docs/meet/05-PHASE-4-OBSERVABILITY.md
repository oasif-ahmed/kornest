# Phase 4 — Observability & Operations

**Duration:** ~1 week  
**Depends on:** Phase 1 deployed to Hetzner  
**Priority:** P2 — required before customer pilot

---

## Goals

Know when Meet is broken before users report it. Debug join failures and media issues in minutes, not hours.

---

## Task 4.1 — Structured logging

**Replace:** `console.log` with emoji in signaling/mediasoup  
**With:** `pino` or `winston` JSON logger

### Log events (minimum)

| Event | Level | Fields |
|-------|-------|--------|
| `meet.join` | info | roomId, userId, videoEngine, orgId |
| `meet.leave` | info | roomId, userId, duration |
| `meet.sfu.transport_created` | debug | roomId, userId, transportId |
| `meet.sfu.produce` | info | roomId, userId, kind |
| `meet.sfu.error` | error | roomId, userId, event, message |
| `meet.worker.died` | fatal | workerPid |
| `meet.room.empty` | info | roomId, sessionDuration, participantCount |

**Files:** `server/signaling.ts`, `server/services/mediasoup.ts`

---

## Task 4.2 — Health endpoint extension

**File:** `server/index.ts` or new route

```
GET /api/health/meet
```

Response:
```json
{
  "status": "ok",
  "workers": 4,
  "routers": 2,
  "transports": 18,
  "producers": 24,
  "consumers": 20,
  "activeRooms": 2,
  "announcedIp": "x.x.x.x"
}
```

Add `mediasoupService.getStats()` method.

---

## Task 4.3 — Prometheus metrics (recommended)

**Package:** `prom-client`

| Metric | Type |
|--------|------|
| `meet_active_rooms` | gauge |
| `meet_active_participants` | gauge |
| `meet_transports_total` | gauge |
| `meet_producers_total` | gauge |
| `meet_join_total` | counter |
| `meet_join_errors_total` | counter |
| `meet_session_duration_seconds` | histogram |

Expose `GET /metrics` (protect with internal network or bearer token).

---

## Task 4.4 — Client error reporting

**Package:** `@sentry/react` (optional)

Capture in:
- `useSFU.ts` catch blocks
- `useMediaStream.ts` getUserMedia failures
- Socket connection failures

Tag: `feature: meet`, `roomId`, `userId`

---

## Task 4.5 — Grafana dashboard (if Prometheus)

Panels:
1. Active rooms & participants (time series)
2. Join error rate
3. Transport/producer count
4. Node CPU / memory (from node_exporter)
5. UDP port usage estimate

---

## Task 4.6 — Alerting rules

| Alert | Condition | Action |
|-------|-----------|--------|
| Worker died | log `meet.worker.died` | Pager / email |
| High join failure | >10% joins fail in 5 min | Investigate |
| Transport leak | transports > 500 for 30 min | Restart + fix |
| Disk / memory | >85% | Scale / cleanup |

---

## Task 4.7 — Graceful shutdown

**File:** `server/node-build.ts`

On SIGTERM/SIGINT:
1. Stop accepting new socket connections
2. Notify clients `server-shutdown` (optional)
3. Close all mediasoup transports → routers → workers
4. Close Socket.IO
5. Close HTTP server
6. `process.exit(0)`

Currently only logs and exits — loses active meetings abruptly.

---

## Task 4.8 — Runbook (operational)

Create `docs/meet/RUNBOOK.md` when Phase 4 ships:

- How to restart Meet without full app restart
- How to check if UDP ports are open
- How to verify announced IP
- Common errors: "Cannot consume", "Transport not found", ICE failed

---

## Checklist

```
[x] 4.1 Structured logging (meetLogger JSON events)
[x] 4.2 /api/health/meet
[x] 4.3 Prometheus metrics — GET /metrics + meet_* gauges/counters
[ ] 4.4 Sentry (optional) — later
[ ] 4.5 Grafana dashboard — import docs/meet/grafana/meet-dashboard.json on VPS
[ ] 4.6 Alerts configured — see docs/meet/prometheus/alerts.example.yml
[x] 4.7 Graceful shutdown — SIGTERM closes signaling + mediasoup + HTTP
[x] 4.8 Runbook (docs/meet/RUNBOOK.md)
```
