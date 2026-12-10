# Meet Module — Executive Brief

**Product:** Kornest Meet (`/meetings/:id`)  
**Engine:** MediaSoup SFU (Selective Forwarding Unit)  
**Target infrastructure:** Hetzner dedicated/cloud (high-spec, currently underutilized)  
**Date:** June 2026

---

## Goal

Make **Meet** a reliable, secure, production-grade video conferencing feature that can run a **pilot on a single powerful Hetzner server** and scale later without rewriting core architecture.

---

## What works today

- End-to-end SFU flow: join → router → transports → produce/consume
- In-meeting chat, reactions, host mute, screen share, captions, recording UI
- Org billing hooks (video minutes, participant limits)
- MongoDB persistence for meetings and session history
- Socket.IO signaling integrated with the main app

---

## What blocks production today

| # | Issue | Business impact |
|---|-------|-----------------|
| 1 | Room ID casing mismatch | Multi-user calls may not see each other's video |
| 2 | SFU socket handlers unauthenticated | Abuse, cross-room access, resource exhaustion |
| 3 | MediaSoup cleanup leaks | Server degrades after hours of meetings |
| 4 | Hardcoded / missing announced IP | WebRTC fails on wrong deployment |
| 5 | No ICE restart | Calls freeze after network changes |
| 6 | No observability | Cannot diagnose production incidents |

---

## Success criteria (pilot ready)

- [ ] 2+ participants in same meeting see/hear each other reliably
- [ ] Leave/rejoin does not leak transports on server
- [ ] Host mute works consistently
- [ ] Reconnect after brief WiFi drop recovers within 15s
- [ ] Cross-network join works (home + mobile) with TURN
- [ ] **Meeting recording captures all participants (download `.webm`)** — Phase 2
- [ ] 30 concurrent participants stable for 60 minutes on Hetzner
- [ ] Basic metrics: active rooms, participants, worker health

---

## Capacity estimate (single Hetzner node)

Assuming a **powerful** server (8+ cores, 32+ GB RAM, 1 Gbps):

| Metric | Conservative | Optimistic |
|--------|--------------|------------|
| Concurrent video participants | 50 | 120 |
| Concurrent meetings (10 ppl each) | 5 | 12 |
| Mediasoup workers recommended | `CPU cores - 1` | same |
| UDP port range | 40000–49999 (10k ports) | same |

Beyond ~120 concurrent participants → plan Redis + second SFU node (Month 2+).

---

## Investment summary

| Phase | Duration | Engineering focus | Outcome |
|-------|----------|-------------------|---------|
| **1 — Critical** | 3–5 days | Bugs + security + env | Safe to deploy |
| **2 — Reliability** | 1–2 weeks | ICE restart, UX, devices, **recording** | Usable daily |
| **3 — Performance** | 1 week | Client CPU, event storms | Smooth large calls |
| **4 — Observability** | 1 week | Metrics, alerts | Operable in prod |
| **5 — Scale** | 1–3 months | Redis, multi-node | 500+ concurrent |

---

## Decision: Meet vs Room (Agora)

README notes Agora `/room` is the current customer-facing video product. This plan **does not change that strategy** — it makes **Meet (MediaSoup)** production-ready so you can:

1. Unhide `VITE_HIDE_MEETINGS` when ready
2. Offer scheduled meetings without Agora per-minute cost
3. Eventually consolidate on one engine (long-term decision)

---

## ROI — top 5 fixes

1. **Normalize room IDs** — fixes silent multi-user failures  
2. **SFU auth guards** — prevents abuse on Hetzner  
3. **Env validation** — correct WebRTC on your server IP  
4. **Full cleanup** — stable 24/7 operation  
5. **TURN on Hetzner** — cross-network reliability (doc already exists)
