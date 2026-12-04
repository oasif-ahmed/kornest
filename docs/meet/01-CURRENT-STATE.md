# Meet Module — Current State

## Code map

```
client/
├── pages/MeetingRoom.tsx      # Main orchestrator (lobby + in-call)
├── pages/Meetings.tsx         # List / schedule / history
├── hooks/useSFU.ts            # mediasoup-client + signaling
├── hooks/useMediaStream.ts    # getUserMedia, speaking detection
├── hooks/useWebRTC.ts         # LEGACY mesh — unused, delete in Phase 1
├── hooks/useVideoEffects.ts   # MediaPipe backgrounds
├── hooks/useRemoteControl.ts  # Screen remote control
├── hooks/useCaptions.ts       # Speech-to-text captions
├── hooks/useRecording.ts      # MediaRecorder
├── contexts/SocketContext.tsx # Global Socket.IO
└── components/meetings/       # VideoGrid, Controls, SettingsDialog, …

server/
├── signaling.ts               # Socket.IO — join-room + sfu-* + chat
├── services/mediasoup.ts      # Workers, routers, transports, cleanup
├── services/meetingSession.ts # Session billing on room empty
├── routes/meetings.ts         # REST CRUD + join + history
├── models/Meeting.ts
├── models/MeetingSession.ts
└── lib/videoUsage.ts          # Limits + billing
```

---

## Runtime flow

```
Browser                    Node.js (single process)              MongoDB
   │                              │                                │
   │── GET /api/meetings/:id ────►│── Meeting.findById ──────────►│
   │◄── meeting + iceServers ─────│                                │
   │                              │                                │
   │── Socket: join-room ────────►│ auth + billing check            │
   │◄── ack (participants, host) ──│ socket.join(UPPERCASE_ROOM)     │
   │                              │                                │
   │── sfu-get-router-rtp-caps ──►│ getOrCreateRouter(lowercase?)   │
   │── sfu-create-transport ×2 ──►│ createWebRtcTransport           │
   │── sfu-produce (A/V/screen) ─►│ produce → sfu-new-producer      │
   │── sfu-consume (per remote) ─►│ consume (paused) → resume       │
   │                              │                                │
   │── leave-room / disconnect ──►│ cleanupUser + cleanupRoom       │
   │                              │── recordMeetingSessionEnd ─────►│
```

---

## Socket events (Meet-specific)

### Client → Server

| Event | Auth today | Notes |
|-------|------------|-------|
| `join-room` | Partial (SFU requires signed-in user) | Normalizes room ID to UPPERCASE |
| `sfu-get-router-rtp-capabilities` | **None** | Uses raw `roomId` from client |
| `sfu-create-transport` | **None** | |
| `sfu-connect-transport` | **None** | Any `transportId` |
| `sfu-produce` | **None** | |
| `sfu-get-producers` | **None** | |
| `sfu-consume` | **None** | |
| `sfu-resume-consumer` | **None** | |
| `leave-room` | Implicit via mapping | |
| `media-state-changed` | **None** | Emits to raw roomId |
| `chat-message` | **None** | Normalizes room ID ✓ |
| `mute-participant` | Host check | Uses raw roomId for host lookup ✗ |

### Server → Client

`sfu-new-producer`, `user-joined`, `user-left`, `room-host-changed`, `media-state-changed`, `remote-mute`, `remote-disable-video`, `chat-message`, `reaction-received`, `caption-received`

---

## REST APIs

| Method | Path | Used by Meet |
|--------|------|--------------|
| GET | `/api/meetings` | Meetings list |
| GET | `/api/meetings/:id` | MeetingRoom load + iceServers |
| POST | `/api/meetings` | Scheduler |
| PATCH | `/api/meetings/:id` | Edit |
| DELETE | `/api/meetings/:id` | Delete |
| POST | `/api/meetings/:id/join` | Pre-join (invite check) |
| GET | `/api/meetings/history?engine=sfu` | Session history |
| POST | `/api/meetings/:id/send-invites` | Email invites |

---

## Confirmed bugs (evidence)

### Bug A — Room ID casing

- `join-room` stores and joins **UPPERCASE** room: `server/signaling.ts:48-50, 250`
- SFU handlers use **client lowercase** MongoDB ObjectId: `signaling.ts:337-392`
- `sfu-new-producer` emits to lowercase room; sockets sit in uppercase room: `signaling.ts:377`
- `cleanupUser` uses uppercase; producer `appData.roomId` is lowercase: `mediasoup.ts:281-292`

**Symptom:** Second participant never receives `sfu-new-producer`; cleanup fails; routers leak.

### Bug B — No SFU authorization

`sfu-create-transport` accepts any connected socket with arbitrary `roomId`: `signaling.ts:346-354`

### Bug C — Incomplete cleanup

`cleanupRoom` only closes router, not orphaned map entries: `mediasoup.ts:269-275`

### Bug D — Hardcoded announced IP

`103.187.94.138` fallback in production: `mediasoup.ts:64-67`

### Bug E — Worker death kills process

`process.exit(1)` on worker died: `mediasoup.ts:98-101`

---

## Frontend gaps

| Gap | File |
|-----|------|
| Device settings not applied to live stream | `MeetingRoom.tsx` — no `onDeviceChange` |
| Speaking floods socket events | `MeetingRoom.tsx:238-249` |
| N× AudioContext per video tile | `VideoGrid.tsx:79-114` |
| No connection status UI | `SocketContext.tsx` |
| No ICE restart | `useSFU.ts` |
| **Recording only captures local stream, not SFU remotes** | `useRecording.ts`, `MeetingRoom.tsx` — **fix in Phase 2 Task 2.9** |
| Dead code | `useWebRTC.ts` |

---

## What is NOT in the codebase

- Redis (no horizontal Socket.IO scaling)
- Prometheus / Grafana / Sentry for Meet
- Automated tests for signaling or MediaSoup
- Rate limiting on sockets
- Simulcast / SVC
- Meeting `status: ongoing` transition

---

## Dual video engine note

| Route | Engine | This plan |
|-------|--------|-----------|
| `/meetings/:id` where `type !== "room"` | **MediaSoup** | **In scope** |
| `/meetings/:id` where `type === "room"` | Agora | Out of scope |
| `/room` | Agora | Out of scope |
