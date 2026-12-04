# Meet Module — Architecture

## Current architecture (as-is)

```
┌──────────────────────────────────────────────────────────────────────────┐
│                           CLIENT (Browser)                                │
│                                                                           │
│  Meetings.tsx ──► MeetingRoom.tsx                                        │
│       │                 │                                                 │
│       │    ┌────────────┼────────────┬──────────────┐                    │
│       │    ▼            ▼            ▼              ▼                    │
│       │ useMediaStream useSFU   useCaptions   useRecording               │
│       │    │            │                                                 │
│       │    │     mediasoup-client Device                                 │
│       │    │            │                                                 │
│       └────┴────────────┴──────── SocketContext (Socket.IO)              │
└───────────────────────────────┬──────────────────────────────────────────┘
                                │ WSS + HTTPS
┌───────────────────────────────▼──────────────────────────────────────────┐
│                     SINGLE NODE.JS PROCESS                                │
│                                                                           │
│  ┌─────────────────┐    ┌─────────────────────────────────────────┐   │
│  │ Express         │    │ signaling.ts                             │   │
│  │ /api/meetings/* │    │  • join-room (auth, billing)             │   │
│  │                 │    │  • sfu-* (NO auth today) ⚠️              │   │
│  └────────┬────────┘    │  • chat, reactions, host mute            │   │
│           │             │  • In-memory: roomUserSockets, socketToUser│   │
│           │             └──────────────────┬──────────────────────────┘   │
│           │                                │                              │
│           │             ┌──────────────────▼──────────────────────────┐   │
│           │             │ mediasoup.ts                               │   │
│           │             │  Workers[] ──► Router per roomId (case!)  │   │
│           │             │  Maps: transports, producers, consumers    │   │
│           │             └──────────────────┬──────────────────────────┘   │
│           │                                │ UDP 40000-49999              │
│           └────────────────────────────────┼──────────────────────────────┘
│                                            │
│                              ┌─────────────▼─────────────┐
│                              │ MongoDB                    │
│                              │ Meeting, MeetingSession    │
│                              └───────────────────────────┘
└──────────────────────────────────────────────────────────────────────────┘
```

### Known fractures

1. **Room ID casing** — Socket.IO room ≠ MediaSoup router key ≠ emit target  
2. **No boundary** between signaling auth and SFU operations  
3. **All state in RAM** — no Redis, no second instance  

---

## Target architecture — Phase 1–4 (Hetzner pilot)

```
┌──────────────────────────────────────────────────────────────────────────┐
│                           CLIENT (Browser)                                │
│  MeetingRoom + useSFU + ConnectionBanner (new)                           │
│  Normalized roomId on all emits                                          │
└───────────────────────────────┬──────────────────────────────────────────┘
                                │
┌───────────────────────────────▼──────────────────────────────────────────┐
│                     HETZNER — SINGLE NODE (pilot)                         │
│                                                                           │
│  nginx :443 ──► Node :8000                                               │
│                    │                                                      │
│     ┌──────────────┼──────────────┬─────────────┐                        │
│     ▼              ▼              ▼             ▼                        │
│  REST API    signaling.ts    mediasoup     coturn :3478                  │
│              + sfuAuth        N workers      TURN relay                  │
│              + normalizeRoomId                                            │
│              + /health/meet                                             │
│                    │                                                      │
│                    ▼                                                      │
│               MongoDB                                                     │
└──────────────────────────────────────────────────────────────────────────┘
         UDP 40000-49999 (MediaSoup)     UDP 49152-65535 (TURN relay)
```

---

## Target architecture — Phase 5+ (scale)

```
                         ┌─────────────┐
                         │   nginx/LB  │
                         │ sticky WSS  │
                         └──────┬──────┘
                ┌────────────────┼────────────────┐
                ▼                ▼                ▼
         ┌───────────┐    ┌───────────┐    ┌───────────┐
         │ App Node 1│    │ App Node 2│    │ SFU Node  │
         │ API+Signal│    │ API+Signal│    │ MediaSoup │
         └─────┬─────┘    └─────┬─────┘    └─────┬─────┘
               │                │                │
               └────────┬───────┴────────────────┘
                        ▼
                  ┌───────────┐
                  │   Redis   │
                  │ Socket.IO │
                  │ adapter   │
                  └─────┬─────┘
                        ▼
                  ┌───────────┐
                  │  MongoDB  │
                  └───────────┘
```

---

## Component responsibilities (target)

| Component | Responsibility |
|-----------|----------------|
| `MeetingRoom.tsx` | UI orchestration, panels, lobby |
| `useSFU.ts` | mediasoup-client lifecycle, produce/consume |
| `useMediaStream.ts` | Local capture, device switching |
| `signaling.ts` | Room membership, chat, host controls |
| `sfuAuth.ts` | Transport/producer ownership validation |
| `mediasoup.ts` | Media plane — workers, routers, cleanup |
| `meetingSession.ts` | Billing + history on room empty |
| `videoUsage.ts` | Plan limits enforcement |

---

## Shared types (recommended)

Create `shared/meet.ts`:

```typescript
export const MeetSocketEvents = {
  JOIN_ROOM: "join-room",
  SFU_GET_ROUTER_CAPS: "sfu-get-router-rtp-capabilities",
  SFU_CREATE_TRANSPORT: "sfu-create-transport",
  // ...
} as const;

export function normalizeMeetRoomId(roomId: string): string {
  return roomId.trim().toUpperCase();
}
```

Import from both client and server — prevents future casing drift.

---

## Data flow — join to first video frame

```
1. GET /api/meetings/:id          → meeting metadata, iceServers
2. User clicks "Join"
3. getUserMedia()                 → local MediaStream
4. socket join-room (ack)         → server adds to UPPERCASE room
5. sfu-get-router-rtp-capabilities
6. device.load(rtpCapabilities)
7. sfu-create-transport (send)
8. sfu-create-transport (recv)
9. sfu-get-producers → sfu-consume × N → sfu-resume-consumer
10. produce audio + video
11. sfu-new-producer → other clients consume
```

---

## Security model (target)

```
Layer 1: HTTP API     → Bearer token / x-user-id + org scope
Layer 2: join-room    → authUserId match + billing limits
Layer 3: sfu-*        → requireMeetingMember + transport ownership
Layer 4: host actions → roomHostUserId check
Layer 5: network      → CORS, rate limits, TURN credentials
```
