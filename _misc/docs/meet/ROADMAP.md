# Meet Module — Roadmap & Timeline

## Overview

| Phase | Duration | Calendar (example) | Deliverable |
|-------|----------|-------------------|-------------|
| **1 — Critical** | 3–5 days | Week 1 | Safe to deploy on Hetzner |
| **2 — Reliability** | 1–2 weeks | Week 2–3 | Daily-usable meetings |
| **3 — Performance** | 1 week | Week 3–4 | 20+ participant smooth |
| **4 — Observability** | 1 week | Week 4–5 | Operable production |
| **5 — Scale** | 1–3 months | Month 2+ | 500+ concurrent |

---

## Week 1 — Critical path

```
Mon-Tue   PR-1: Room ID normalization (all signaling + mediasoup)
          PR-2: SFU auth guards
Wed       PR-3: Full cleanup + env validation + CORS
Thu       Hetzner: Open UDP 40000-49999, set MEDIASOUP_ANNOUNCED_IP
          Deploy staging build
Fri       Run Phase 1 tests (08-TEST-PLAN.md)
          Fix any failures
```

**Exit criteria:** 2-user video works reliably; cleanup verified.

---

## Week 2–3 — Reliability

```
Week 2    ICE restart (server + client)
          Connection banner UI
          Device switching wired
          SFU-aware meeting recording (Task 2.9)
Week 3    TURN cross-network verification on Hetzner
          Speaking event debounce
          Meeting status: ongoing
          Recording tests + Business plan gating
```

**Exit criteria:** WiFi drop recovery; mobile + desktop same meeting; **2-user recording downloads with both on video**.

---

## Week 4 — Performance & ops

```
Mon-Wed   Shared audio analyzer
          Participant state refactor
          React.memo tiles
Thu-Fri   /api/health/meet
          Structured logging
          Prometheus (if time)
```

**Exit criteria:** 15-user test call without client CPU pegged.

---

## Week 5 — Pilot launch

```
Mon       Internal dogfood (team meetings on Meet)
Tue-Wed   Fix pilot feedback
Thu       Set VITE_HIDE_MEETINGS=false (if approved)
Fri       Monitor metrics, document runbook
```

---

## Month 2+ — Scale (only if needed)

| Trigger | Action |
|---------|--------|
| >80 concurrent video users regularly | Add Redis Socket.IO adapter |
| >120 concurrent | Dedicated SFU node |
| Multi-region customers | Regional SFU + TURN |
| Enterprise E2EE requirement | Insertable Streams research |

---

## Milestone diagram

```
Now          Week 1        Week 3         Week 5         Month 2+
 │              │             │              │              │
 ▼              ▼             ▼              ▼              ▼
Audit        Phase 1       Phase 2        Pilot         Scale
done         deployed      reliable       launch        optional
             on Hetzner
```

---

## Effort estimate

| Phase | Dev days | Ops days |
|-------|----------|----------|
| 1 | 4–5 | 1 (firewall/env) |
| 2 | 9–11 | 1 (TURN) — includes recording (Task 2.9) |
| 3 | 5 | 1 (load test) |
| 4 | 5 | 2 (Grafana/alerts) |
| **Total to pilot** | **~23–26** | **~5** |

---

## Dependencies

| Dependency | Owner | Status |
|------------|-------|--------|
| Hetzner public IP | You | **Needed** — see 09-SERVER-INFO-REQUEST |
| UDP firewall rules | You / ops | **Needed** |
| AUTH_SECRET in prod | You | Verify set |
| Phase 1 code | Dev | **Complete** |
| coturn | You | Doc exists — confirm installed |

---

## Risk register

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| UDP blocked on Hetzner | Medium | High | Firewall checklist in 06-HETZNER |
| Wrong announced IP | Medium | High | Env validation Phase 1 |
| Single node outage | Low | High | PM2 restart; Phase 5 multi-node |
| Agora/Meet confusion | Medium | Low | Document engine split clearly |
| No automated tests | High | Medium | Add in Phase 1 PR-3 |

---

## Success metrics (30 days post-pilot)

| Metric | Target |
|--------|--------|
| Join success rate | > 95% |
| Avg time to first frame | < 5s |
| Calls recovered after disconnect | > 80% |
| P0 incidents from room ID / auth | 0 |
| Concurrent users supported | 50+ stable |

---

## Next steps

1. **Dev:** Start [03-PHASE-2-RELIABILITY.md](./03-PHASE-2-RELIABILITY.md) — ICE restart, reconnect UX, **recording (Task 2.9)**  
2. **Ops:** TURN cross-network test on Hetzner per [06-HETZNER-DEPLOYMENT.md](./06-HETZNER-DEPLOYMENT.md)  
3. **QA:** Run [08-TEST-PLAN.md](./08-TEST-PLAN.md) Phase 2 after deploy
