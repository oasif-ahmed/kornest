# Phase 2 — Reliability & UX

**Duration:** 1–2 weeks  
**Depends on:** Phase 1 complete  
**Priority:** P1

---

## Goals

- Survive network changes without full page reload
- Clear user feedback on connection state
- Device switching works in live calls
- Reconnect without duplicate producers or ghost participants
- **Meeting recording works for multi-party SFU calls (download `.webm`)**

---

## Task 2.1 — ICE restart / transport recovery

**Problem:** No `restartIce` anywhere — VPN toggle, WiFi ↔ mobile breaks media.

### Server

**File:** `server/signaling.ts`

Add handler:
```
sfu-restart-transport-ice { transportId }
→ mediasoupService.restartTransportIce(transportId)
→ callback { iceParameters }
```

**File:** `server/services/mediasoup.ts`

```typescript
async restartTransportIce(transportId: string) {
  const transport = this.transports.get(transportId);
  if (!transport) throw new Error("Transport not found");
  const iceParameters = await transport.restartIce();
  return { iceParameters };
}
```

### Client

**File:** `client/hooks/useSFU.ts`

On send/recv transport:
```typescript
transport.on("connectionstatechange", (state) => {
  if (state === "failed" || state === "disconnected") {
    // attempt restartIce via signaling, then transport.restartIce({ iceParameters })
  }
});
```

Retry with exponential backoff (max 3 attempts).

### Acceptance criteria

- [ ] Disable/enable WiFi mid-call → video recovers within 15s
- [ ] VPN connect mid-call → recovers or shows reconnecting UI

---

## Task 2.2 — Improved socket reconnect flow

**Current:** Full `initSFU()` on reconnect — works but causes black tiles and possible duplicate server state.

### Improvements

1. **Server:** On disconnect, start 30s grace period before `cleanupUser` (optional — configurable). Allows tab refresh without dropping others' view.

2. **Client:** Show `ConnectionBanner` component:
   - Disconnected → "Reconnecting…"
   - Reconnected → "Back online"
   - Failed after 5 attempts → "Connection lost — Rejoin"

3. **Client:** Before `initSFU()` on reconnect, emit explicit `leave-room` if prior session existed.

**Files:** `client/components/meetings/ConnectionBanner.tsx` (new), `useSFU.ts`, `SocketContext.tsx`

### Socket reconnect config

```typescript
reconnectionAttempts: 10,
reconnectionDelay: 1000,
reconnectionDelayMax: 5000,
```

---

## Task 2.3 — Wire device switching to live media

**Problem:** `SettingsDialog` saves devices to localStorage but `useMediaStream` uses defaults.

### Implementation

1. **File:** `client/hooks/useMediaStream.ts`
   - Read `localStorage` keys for preferred `deviceId` (audioinput, videoinput)
   - `getUserMedia({ video: { deviceId: { exact: id } }, audio: { deviceId: { exact: id } } })`
   - Add `switchDevice(type, deviceId)` that replaces track and notifies parent

2. **File:** `client/pages/MeetingRoom.tsx`
   - Pass `onDeviceChange` to `SettingsDialog`
   - On change: replace local tracks → `useSFU` must re-produce (watch track change effect)

3. **Speaker output:** `HTMLMediaElement.setSinkId()` on remote audio elements in `VideoGrid`

### Acceptance criteria

- [ ] Change mic in settings → remote participants hear new mic without rejoin
- [ ] Change camera → video updates
- [ ] Speaker selection routes remote audio (Chrome/Edge)

---

## Task 2.4 — Debounce speaking / media-state events

**File:** `client/pages/MeetingRoom.tsx`

```typescript
// Only emit isSpeaking on false→true and true→false edges
// Or debounce 250ms
```

**Optional server-side:** Throttle `media-state-changed` to max 5/sec per user.

---

## Task 2.5 — Remote control coordinate fix

**File:** `client/hooks/useRemoteControl.ts`

Use screen-share container `getBoundingClientRect()` instead of `window.innerWidth/Height`.

---

## Task 2.6 — Lobby copy accuracy

**File:** `client/pages/MeetingRoom.tsx`

Change "End-to-end encrypted" → "Secured connection" or remove unless E2EE is implemented.

---

## Task 2.7 — Meeting status lifecycle

**File:** `server/signaling.ts` + `server/models/Meeting.ts`

On first `join-room` when room was empty:
```typescript
await Meeting.updateOne({ _id: roomId }, { status: "ongoing" });
```

On `finalizeRoomSession` — already sets `ended` or `scheduled`.

---

## Task 2.8 — TURN verification on Hetzner

Follow existing [TURN_SERVER_HETZNER.md](../TURN_SERVER_HETZNER.md).

**Meet-specific test:**
1. User A on office WiFi, User B on mobile hotspot
2. Join same meeting
3. Verify relay candidate in `chrome://webrtc-internals`
4. Verify screen share works cross-network

---

## Task 2.9 — SFU-aware meeting recording

**Problem:** `useRecording.ts` only records **local** camera/mic (+ local screen). It does not include **remote SFU streams**, so multi-party recordings are blank, self-only, or fail with “No media streams available” when camera is off.

**Product note:** Meeting recording is marketed on **Business+** plans (`FeatureComparisonTable`). Gate the record button by org subscription.

### Scope (Phase 2 — client-side composite)

This phase delivers **browser recording + download**. Server-side archival (S3 / FFmpeg) is **out of scope** here — see optional Phase 5 note below.

### Implementation

**File:** `client/hooks/useRecording.ts`

1. Accept **participant streams** (local + remote from `useSFU` / `MeetingRoom` merged list), not just `stream` + `screenStream`.
2. Composite layout matching `VideoGrid` (grid or screen-share layout when active).
3. Wait for `<video>` elements to be `loadeddata` before starting `MediaRecorder` (fixes black frames).
4. Include mixed audio from all participant streams (existing `AudioContext` merge — extend to remotes).
5. Handle screen-share mode: record main stage + sidebar tiles.

**File:** `client/pages/MeetingRoom.tsx`

1. Pass `participants` (with live `stream` / `screenStream`) into `startRecording`.
2. Allow recording when **any** participant has a live track (not only local camera).
3. On stop: keep existing download dialog; show clear error if blob is empty.

**File:** `client/components/meetings/Controls.tsx`

1. Hide or disable record button when org lacks `meeting_recording` / Business module (match billing helpers).
2. Tooltip: “Upgrade to Business to record meetings” when gated.

**Optional (same task, lower priority):**

- Persist recording metadata on `MeetingSession` (duration, file size, `recordedBy`) — **no file upload yet**
- Fix YouTube upload path only if Google OAuth already configured (`/api/youtube/upload`)

### Acceptance criteria

- [ ] A + B in call with cameras on → A records → downloaded `.webm` shows **both** participants
- [ ] Screen share active → recording includes shared screen + participants
- [ ] Camera off locally but remotes on → recording still works (remote-only composite)
- [ ] Stop recording → download works on Chrome + Firefox
- [ ] Starter plan → record button hidden or upgrade prompt
- [ ] Business plan → record works

### Out of scope (future — Phase 5 / enterprise)

| Feature | Why later |
|---------|-----------|
| Server-side SFU recording (PlainTransport + FFmpeg) | Ops complexity, disk/S3 pipeline |
| Auto-upload to S3 / meeting history playback | Needs storage quotas + CDN |
| Cloud recording compliance (retention policies) | Enterprise |

---

## Checklist

```
[x] 2.1 ICE restart (server + client)
[x] 2.2 Connection banner + reconnect polish
[x] 2.3 Device switching wired
[x] 2.4 Speaking debounce
[ ] 2.5 Remote control bounds — deferred (low priority)
[x] 2.6 Lobby copy
[x] 2.7 Meeting status ongoing
[ ] 2.8 TURN cross-network test passed — run on VPS (manual)
[x] 2.9 SFU-aware recording + plan gating
[ ] Run 08-TEST-PLAN.md Phase 2 tests
```
