# Phase 3 — Performance

**Duration:** ~1 week  
**Depends on:** Phase 1 (Phase 2 can run in parallel)  
**Priority:** P2 — required before 20+ participant calls

---

## Goals

Reduce client CPU usage and signaling traffic so large meetings stay smooth on the Hetzner-hosted SFU.

---

## Task 3.1 — Shared audio level analyzer

**Problem:** Each `VideoTile` creates its own `AudioContext` + rAF loop.

**File:** `client/lib/audioLevelAnalyzer.ts` (new)

```typescript
// Singleton service:
// - registerStream(participantId, MediaStream) → unsubscribe fn
// - subscribe(participantId, (level: number) => void)
// - One AudioContext, one rAF loop for all participants
```

**File:** `client/components/meetings/VideoGrid.tsx`

Replace per-tile analyzer with shared service.

**Expected gain:** 40–70% main-thread reduction at 15+ tiles.

---

## Task 3.2 — Single participant state source

**Problem:** `useSFU` holds remote participants; `MeetingRoom` merges into local `participants` state — double updates.

**Approach:**
- Move merge logic into `useMeetingParticipants` hook
- Or: `useSFU` returns full participant list including local user
- Remove large `useEffect` at `MeetingRoom.tsx:442-492`

**Expected gain:** Fewer re-renders, simpler mental model.

---

## Task 3.3 — Memoize video tiles

**File:** `client/components/meetings/VideoGrid.tsx`

```typescript
const VideoTile = React.memo(function VideoTile({ participant, ... }) { ... });
```

Custom `arePropsEqual` comparing `participant.id`, stream track ids, flags.

---

## Task 3.4 — Reduce animation cost at scale

When `participants.length > 9`:
- Disable Framer Motion `layout` animations
- Disable pulsing speaking rings (use border only)
- Use simpler grid without `AnimatePresence` per tile

---

## Task 3.5 — MediaPipe effects policy

**File:** `client/hooks/useVideoEffects.ts`

- Default: off for meetings with 10+ participants (or when `navigator.hardwareConcurrency < 4`)
- Show warning in Settings: "Background effects may reduce performance"

---

## Task 3.6 — Server: throttle media-state-changed

**File:** `server/signaling.ts`

Per-socket rate limit: max 8 `media-state-changed` per second; drop or coalesce `isSpeaking` toggles.

---

## Task 3.7 — Simulcast (optional, higher effort)

**File:** `client/hooks/useSFU.ts` — produce with multiple encodings  
**File:** `server/services/mediasoup.ts` — ensure router supports simulcast

Defer to Phase 5 if not needed for pilot.

---

## Load test targets (Hetzner)

| Scenario | Target |
|----------|--------|
| 10 participants, 30 min | CPU < 40%, no leaks |
| 30 participants, 15 min | Usable video, < 80% CPU |
| 50 participants, 10 min | Acceptable (may need simulcast) |

**Tool suggestion:** Playwright scripts opening N headless Chrome instances, or [mediasoup-demo](https://github.com/versatica/mediasoup-demo) adapted to your signaling.

---

## Checklist

```
[x] 3.1 Shared audio analyzer
[x] 3.2 Single participant state
[x] 3.3 React.memo on tiles
[x] 3.4 Animation scaling
[x] 3.5 MediaPipe policy
[x] 3.6 Server throttle
[ ] Load test on Hetzner documented
```
