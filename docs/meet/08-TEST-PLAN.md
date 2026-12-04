# Meet Module — Test Plan

Manual and automated tests per phase. Run before each Hetzner deploy.

---

## Test environment setup

| Role | Setup |
|------|-------|
| User A | Desktop Chrome, office/home WiFi |
| User B | Desktop Firefox or second Chrome profile |
| User C | Mobile Safari/Chrome on **different network** (hotspot) |
| Host | User who creates the meeting |

**Tools:** `chrome://webrtc-internals`, browser DevTools → Network → WS (Socket.IO)

---

## Phase 1 — Critical fixes

### T1.1 Multi-user video (room ID fix)

| Step | Action | Expected |
|------|--------|----------|
| 1 | User A creates meeting, joins with camera+mic | Local preview works |
| 2 | User B opens same meeting URL (lowercase ObjectId in URL) | Joins successfully |
| 3 | Wait 5s | B sees A's video; A sees B's video |
| 4 | B toggles mic off | A sees mute indicator within 2s |
| 5 | A (host) mutes B | B receives remote-mute, mic off |

**Fail signals:** B sees black tile for A; mute indicators never update; host mute no effect.

---

### T1.2 SFU authorization

| Step | Action | Expected |
|------|--------|----------|
| 1 | Open browser console on page **not** in a meeting | — |
| 2 | Attempt `socket.emit('sfu-create-transport', { roomId: '...' })` | Error callback / rejected |
| 3 | Join meeting legitimately, create transport | Success |

---

### T1.3 Cleanup / leak test

| Step | Action | Expected |
|------|--------|----------|
| 1 | Note `/api/health/meet` transport count (after Phase 4) or server logs | Baseline |
| 2 | User A + B join, stay 2 min, both leave | — |
| 3 | Wait 10s, check stats again | Transports/producers = 0 for that room |
| 4 | Repeat 5× | Counts do not grow unbounded |

---

### T1.4 Env validation

| Step | Action | Expected |
|------|--------|----------|
| 1 | Unset `MEDIASOUP_ANNOUNCED_IP`, start server in production | Process exits with clear error |
| 2 | Set correct IP, restart | Starts normally |

---

## Phase 2 — Reliability

### T2.1 Network recovery

| Step | Action | Expected |
|------|--------|----------|
| 1 | A + B in call | Video active |
| 2 | A disables WiFi 5s, re-enables | Reconnect banner → video recovers < 15s |
| 3 | A refreshes page | Rejoins; B sees A return |

---

### T2.2 Device switching

| Step | Action | Expected |
|------|--------|----------|
| 1 | A in call with webcam A | — |
| 2 | Open settings, select webcam B, apply | B sees new camera without full rejoin |

---

### T2.3 Cross-network (TURN)

| Step | Action | Expected |
|------|--------|----------|
| 1 | A on WiFi, C on mobile hotspot | Both join |
| 2 | Check webrtc-internals on C | `typ relay` candidate present |
| 3 | Video/audio works both ways | Pass |

---

### T2.4 Meeting recording (Task 2.9)

| Step | Action | Expected |
|------|--------|----------|
| 1 | A + B join with cameras on | Both visible |
| 2 | A clicks Record, wait 15s, Stop | No error toast |
| 3 | A downloads recording | `.webm` file saved |
| 4 | Play file | **Both** A and B visible with audio |
| 5 | A shares screen, record 10s | File includes screen content |
| 6 | Org on Starter plan | Record hidden or upgrade message |
| 7 | Org on Business plan | Record works |

**Fail signals:** Black video; only self recorded; “No media streams” with remotes on screen; empty blob on download.

---

## Phase 3 — Performance

### T3.1 Large meeting smoke test

| Participants | Duration | Pass criteria |
|--------------|----------|---------------|
| 10 | 15 min | No tab freeze; CPU < 60% client |
| 20 | 10 min | Usable; speaking indicators work |

---

## Phase 4 — Observability

### T4.1 Health endpoint

```bash
curl -s https://YOUR_DOMAIN/api/health/meet | jq .
```

Expect `status: ok` and reasonable counts during active meeting.

---

## Regression suite (run every release)

```
[ ] Create meeting
[ ] Join 2 users — video + audio
[ ] Screen share (sharer + viewer)
[ ] **Meeting record → stop → download (all participants on video)**
[ ] In-meeting chat
[ ] Reaction emoji
[ ] Leave + rejoin
[ ] Session appears in history (engine=sfu)
[ ] Billing minutes incremented (org admin check)
```

---

## Automated tests (to implement)

| Test | Type | File (proposed) |
|------|------|-----------------|
| `normalizeRoomId` | Unit | `server/lib/roomId.test.ts` |
| SFU auth guard | Integration | `server/tests/meet-sfu.test.ts` |
| `cleanupRoom` sweeps all entities | Unit | `server/services/mediasoup.test.ts` |
| Join flow E2E | Playwright | `e2e/meet-join.spec.ts` |

**Priority:** Add `mediasoup.test.ts` and `roomId.test.ts` in Phase 1 PR-3.

---

## Load test script (future)

Document results in `docs/meet/load-test-results/YYYY-MM-DD.md`:

- Server: Hetzner specs, worker count
- Concurrent users
- CPU, RAM, packet loss
- Pass/fail notes
