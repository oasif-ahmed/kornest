# Phase 1 — Critical Fixes (Release Blockers)

**Duration:** 3–5 engineering days  
**Priority:** P0 — do not deploy Meet to Hetzner without this phase  
**Branch suggestion:** `feat/meet-phase-1-critical`

---

## Overview

Phase 1 fixes correctness and security issues that cause silent failures, resource leaks, and abuse vectors. No new features — only make the existing SFU path trustworthy.

---

## Task 1.1 — Canonical room ID normalization

**Problem:** `join-room` uppercases IDs; SFU paths use raw client IDs.

**Solution:** One helper used everywhere.

### Server changes

**File:** `server/signaling.ts`

1. Export or centralize `normalizeRoomId(roomId: string)` — keep `trim().toUpperCase()`.
2. Apply in **every** handler that accepts `roomId`:
   - All `sfu-*` handlers
   - `media-state-changed`, `send-reaction`, `caption-text`
   - `mute-participant`, `remote-control:message`
   - Legacy `webrtc-*` (or remove)
3. Change all `socket.to(roomId)` → `socket.to(normalizedRoomId)` or `io.to(normalizedRoomId)`.
4. Pass **normalized** `roomId` into all `mediasoupService.*` calls.

### Client changes

**File:** `client/hooks/useSFU.ts`

Option A (recommended): Normalize on client before every emit:
```typescript
const normalizedRoomId = roomId.trim().toUpperCase();
```

Option B: Server normalizes only — client can stay as-is once server is fixed.

**Also update:** `MeetingRoom.tsx` — all `emit("media-state-changed", { roomId: id, ...})` should use normalized ID for consistency.

### Acceptance criteria

- [ ] Two users joining same meeting (URL with lowercase ObjectId) both receive `sfu-new-producer`
- [ ] `media-state-changed` updates mute/camera state for all participants
- [ ] Host mute works
- [ ] After all users leave, `mediasoupService` maps have zero entries for that room (add debug endpoint or log)

---

## Task 1.2 — SFU authorization middleware

**Problem:** Any socket can call `sfu-*` without joining a room.

**Solution:** Guard helper used at start of each SFU handler.

### Implementation sketch

**File:** `server/signaling.ts` (or new `server/lib/sfuAuth.ts`)

```typescript
function requireMeetingMember(socket: Socket, roomId: string) {
  const normalized = normalizeRoomId(roomId);
  const userData = socketToUser.get(socket.id);
  if (!userData || userData.roomId !== normalized) {
    throw new Error("Not a member of this room");
  }
  return { userData, normalizedRoomId: normalized };
}

function requireTransportOwner(socket: Socket, transportId: string) {
  const transport = mediasoupService.getTransport(transportId); // add getter
  const userData = socketToUser.get(socket.id);
  if (!transport || transport.appData?.userId !== userData?.userId) {
    throw new Error("Transport not owned by this user");
  }
  return transport;
}
```

### Apply to handlers

| Handler | Checks |
|---------|--------|
| `sfu-get-router-rtp-capabilities` | `requireMeetingMember` |
| `sfu-create-transport` | `requireMeetingMember` |
| `sfu-connect-transport` | `requireTransportOwner` |
| `sfu-produce` | `requireTransportOwner` + room match |
| `sfu-get-producers` | `requireMeetingMember` |
| `sfu-consume` | `requireTransportOwner` (recv transport) |
| `sfu-resume-consumer` | consumer belongs to socket's user |

### Acceptance criteria

- [ ] Socket not in room cannot create transport (callback returns error)
- [ ] Cannot connect/produce on another user's transportId
- [ ] Guest users: define policy (allow guests in public meetings OR block SFU for guests — **decide in Task 1.2b**)

### Task 1.2b — Guest policy decision

| Option | Behavior |
|--------|----------|
| **A (recommended)** | Guests may join video on public meetings; `join-room` already allows `guest-*` userIds |
| **B** | Guests view-only (no produce) |
| **C** | No guests on SFU — redirect to login |

Document chosen option in `07-ENV-CHECKLIST.md` or a short ADR.

---

## Task 1.3 — Full MediaSoup cleanup

**File:** `server/services/mediasoup.ts`

### 3a — Strengthen `cleanupRoom`

```typescript
cleanupRoom(roomId: string) {
  // 1. Close all producers for room
  // 2. Close all consumers for room
  // 3. Close all transports for room
  // 4. Close router
  // 5. Delete all map entries
}
```

### 3b — Add `getTransport(transportId)` for auth

### 3c — Optional: periodic orphan sweep (every 5 min)

Log and close entities whose room has no sockets in `roomUserSockets`.

### Acceptance criteria

- [ ] Join → leave → server logs show 0 producers/transports/consumers for room
- [ ] 10 join/leave cycles — memory stable (watch `process.memoryUsage()`)

---

## Task 1.4 — Production environment validation

**Files:** `server/services/mediasoup.ts`, `server/lib/authToken.ts`, `server/node-build.ts`

### On startup (production only)

| Variable | Rule |
|----------|------|
| `MEDIASOUP_ANNOUNCED_IP` | **Required** — no hardcoded fallback |
| `AUTH_SECRET` or `JWT_SECRET` | **Required** — no dev fallback |
| `MONGODB_URI` | Required (existing) |

Remove hardcoded `103.187.94.138` from `mediasoup.ts`.

### Acceptance criteria

- [ ] App refuses to start in `NODE_ENV=production` without `MEDIASOUP_ANNOUNCED_IP`
- [ ] App refuses to start without `AUTH_SECRET`

---

## Task 1.5 — Host transfer on logout

**File:** `server/signaling.ts` — `user:logout` handler

Add `transferRoomHost(roomId, meetingUserId)` when `userFullyLeft`, matching `leave-room` / `disconnect`.

---

## Task 1.6 — Socket CORS restriction

**File:** `server/signaling.ts`

```typescript
cors: {
  origin: process.env.CORS_ORIGIN?.split(",") ?? process.env.APP_URL ?? true,
  methods: ["GET", "POST"],
},
```

Set `CORS_ORIGIN=https://your-domain.com` on Hetzner.

---

## Task 1.7 — Remove dead WebRTC mesh code

**Files to delete or archive:**
- `client/hooks/useWebRTC.ts`
- Legacy `webrtc-offer` / `webrtc-answer` / `ice-candidate` handlers in `signaling.ts` (if confirmed unused)

Search codebase before delete: `grep -r useWebRTC client/`

---

## Task 1.8 — Fix `mute-participant` room lookup

**File:** `server/signaling.ts:547`

```typescript
const normalizedRoomId = normalizeRoomId(roomId);
const hostId = roomHostUserId.get(normalizedRoomId);
// compare initiator against hostId
// iterate socketToUser where data.roomId === normalizedRoomId
```

---

## Implementation checklist

```
[ ] 1.1 normalizeRoomId everywhere
[ ] 1.2 SFU auth guards
[ ] 1.2b guest policy decided
[ ] 1.3 cleanupRoom full sweep
[ ] 1.4 env validation on boot
[ ] 1.5 host transfer on logout
[ ] 1.6 CORS restriction
[ ] 1.7 remove useWebRTC (optional same PR)
[ ] 1.8 mute-participant fix
[ ] Run 08-TEST-PLAN.md Phase 1 tests
[ ] Deploy to Hetzner staging
```

---

## PR strategy

| PR | Contents |
|----|----------|
| PR-1 | Room ID normalization (1.1, 1.8) |
| PR-2 | SFU auth (1.2) |
| PR-3 | Cleanup + env validation (1.3, 1.4, 1.5, 1.6) |
| PR-4 | Dead code removal (1.7) |

PR-1 and PR-2 can ship first — highest impact.

---

## Rollback

All changes are backward-compatible at the API level. Rollback = redeploy previous build. No DB migrations required.
