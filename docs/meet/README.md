# Meet Module — Implementation Plan (MediaSoup SFU)

This folder is the **single source of truth** for bringing the **Meet** product (`/meetings/:id`, MediaSoup SFU) to production quality on your Hetzner infrastructure.

> **Scope:** MediaSoup-based scheduled meetings only.  
> **Out of scope (for now):** Agora `/room` product, chat/tasks/HR modules.

---

## Documents

| # | Document | Purpose |
|---|----------|---------|
| 0 | [00-EXECUTIVE-BRIEF.md](./00-EXECUTIVE-BRIEF.md) | Goals, scores, success criteria |
| 1 | [01-CURRENT-STATE.md](./01-CURRENT-STATE.md) | Architecture baseline & known bugs |
| 2 | [02-PHASE-1-CRITICAL-FIXES.md](./02-PHASE-1-CRITICAL-FIXES.md) | **Start here** — release blockers (≈1 week) |
| 3 | [03-PHASE-2-RELIABILITY.md](./03-PHASE-2-RELIABILITY.md) | WebRTC recovery, reconnection, device switching, **recording** |
| 4 | [04-PHASE-3-PERFORMANCE.md](./04-PHASE-3-PERFORMANCE.md) | Frontend CPU/network optimizations |
| 5 | [05-PHASE-4-OBSERVABILITY.md](./05-PHASE-4-OBSERVABILITY.md) | Logging, metrics, alerting |
| 6 | [06-HETZNER-DEPLOYMENT.md](./06-HETZNER-DEPLOYMENT.md) | Production deployment on your server |
| 7 | [07-ENV-CHECKLIST.md](./07-ENV-CHECKLIST.md) | Required environment variables |
| 8 | [08-TEST-PLAN.md](./08-TEST-PLAN.md) | Manual + automated verification |
| 9 | [09-SERVER-INFO-REQUEST.md](./09-SERVER-INFO-REQUEST.md) | **Fill this in** — info we need from Hetzner |
| 10 | [10-VPS-COMMANDS.md](./10-VPS-COMMANDS.md) | Copy-paste commands for Ubuntu VPS |
| 11 | [11-DEPLOY-WORKFLOW.md](./11-DEPLOY-WORKFLOW.md) | **Code vs secrets** — how to deploy safely |
| — | [scripts/meet-vps-progress.sh](./scripts/meet-vps-progress.sh) | **Progress tracker** — run on VPS |
| — | [ARCHITECTURE.md](./ARCHITECTURE.md) | Current vs target architecture |
| — | [ROADMAP.md](./ROADMAP.md) | Timeline & milestones |

---

## Related existing docs

- [TURN_SERVER_HETZNER.md](../TURN_SERVER_HETZNER.md) — coturn setup (reuse on same or separate VPS)
- [KORNEST_SUBSCRIPTION_AND_ROADMAP.md](../KORNEST_SUBSCRIPTION_AND_ROADMAP.md) — product billing context

---

## Recommended execution order

```
Week 1   Phase 1 (critical fixes) + Hetzner firewall/ports
Week 2   Phase 2 (reliability) + TURN verification
Week 3   Phase 3 (performance) + load test on Hetzner
Week 4   Phase 4 (observability) + pilot with real users
Month 2+ Horizontal scaling only if concurrent users exceed single-node capacity
```

---

## Quick status (from engineering audit)

| Area | Score | Blocker? |
|------|-------|----------|
| Overall | 44/100 | Yes — Phase 1 required |
| Production readiness | 38/100 | Yes |
| Security (SFU handlers) | 42/100 | Yes |
| Scalability (single node) | 28/100 | OK for pilot on powerful Hetzner |

**Your Hetzner server** (low load, ~9% RAM, 1.5 TB disk) is well suited to host **app + MediaSoup + coturn** on one machine for the first production pilot (~50–150 concurrent video participants estimated).

---

## Next action

1. ~~Implement [02-PHASE-1-CRITICAL-FIXES.md](./02-PHASE-1-CRITICAL-FIXES.md).~~ **Done**
2. Start [03-PHASE-2-RELIABILITY.md](./03-PHASE-2-RELIABILITY.md) — ICE restart, reconnect UX, **SFU-aware recording**
3. Run [08-TEST-PLAN.md](./08-TEST-PLAN.md) Phase 2 tests after each deploy
