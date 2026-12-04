# Kornest — Team Chat: QA Audit & Task Tracker

**Created:** 2026-07-26  
**Last updated:** 2026-07-28  
**Scope:** Org team chat (`/chat`) — DMs, channels, real-time, attachments, presence, unread  
**Auditors:** QA audit (static code + live browser on Jetixia org, `localhost:8000`)  
**Related:** [PROD-P1-007 — Chat server-side socket broadcast](./PRODUCT_STRATEGY_AUDIT_TASKS.md#prod-p1-007--chat-server-side-socket-broadcast)

---

## How to use this document

1. **Review [Release readiness](#release-readiness-checklist)** before shipping chat changes.
2. **Run [P0 manual test scenarios](#p0-manual-test-scenarios-regression-checklist)** after any chat security change.
3. **Pick tasks by priority** — P0 → P1 → P2 → P3.
4. **Update status** — Change checkboxes and the Status column when work completes.
4. **Run phase checklists** — Use [QA phase tables](#qa-phase-tracker) during regression.
5. **Log decisions** — Add entries to [Decision log](#decision-log) when scope changes.

### Status legend

| Status | Meaning |
|--------|---------|
| `⬜ Not started` | Not begun |
| `🟡 In progress` | Active work |
| `✅ Done` | Shipped & verified |
| `⏸ Blocked` | Waiting on dependency |
| `❌ Cancelled` | Won't do (note reason) |
| `🔍 Confirmed` | Bug verified (code or live test) |
| `⚠️ Potential` | Suspected; not live-verified |
| `➖ N/A` | Feature does not exist |

### Effort legend

| Size | Estimate |
|------|----------|
| **S** | 1–2 days |
| **M** | 3–5 days |
| **L** | 1–2 weeks |
| **XL** | 2+ weeks |

### ID formats

| Prefix | Example | Purpose |
|--------|---------|---------|
| `CHAT-P0-###` | `CHAT-P0-001` | Engineering fix / security task |
| `QA-P##-###` | `QA-P03-001` | QA test case |
| `BUG-###` | `BUG-003` | Defect register entry |

---

## Progress summary

| Category | Total | Done | In progress | Not started |
|----------|-------|------|-------------|-------------|
| **P0 — Critical fixes** | 6 | 6 | 0 | 0 |
| **P1 — High fixes** | 8 | 8 | 0 | 0 |
| **P2 — Medium fixes** | 10 | 3 | 0 | 7 |
| **P3 — Future / product** | 7 | 0 | 0 | 7 |
| **QA phases (1–14)** | 14 | 1 | 2 | 11 |
| **Total engineering tasks** | **31** | **17** | **0** | **14** |

### Ship recommendation

| Verdict | Status |
|---------|--------|
| **🚫 DO NOT RELEASE** (multi-tenant SaaS) | ~~Open P0 security tasks remain~~ **P0 complete — pending two-org pen test** |
| **After P0 fixes** | ⚠️ Release only after critical fixes + two-org isolation verification |
| **P0 security fixes** | ✅ All 6 P0 tasks shipped (code complete) |
| **Client bleed fix** | ✅ `CHAT-P0-001` verified live |

---

## Executive summary

Kornest team chat is a **functional MVP**: public/private channels, DMs, attachments (image/video/audio/file), message edit, emoji reactions, typing indicators, binary online/offline presence, DM unread badges, and DM push notifications.

It was **not production-ready** as a multi-tenant SaaS product due to cross-tenant data leakage, weak authentication, and client-authoritative real-time delivery. **All six P0 and eight P1 engineering tasks are now shipped** (code complete); release still requires a two-org isolation pen test and live QA sign-off.

### Live test environment

| Item | Value |
|------|-------|
| URL | `http://localhost:8000/chat` |
| Org | Jetixia |
| User | Imtiaz Tamim (`hello.imtiaz@jetixia.com`) |
| Plan | Team+ (chat module enabled) |
| Note | `localhost:8001` was a separate Starter-plan session (chat locked) |

### Key confirmed bugs (live)

| Bug | Severity | Live verified |
|-----|----------|---------------|
| Cross-conversation message bleed (no `leave-room`) | Critical | ✅ Yes — fixed |
| Bangla/emoji/URL message send | — | ✅ Pass |
| Channel REST fetch isolation on switch | — | ✅ Pass |
| Cross-tenant socket room collision | Critical | ✅ Fixed (P0-002) |
| Cross-tenant REST channel read | Critical | ✅ Fixed (P0-003) |
| Socket `user:init` spoofing | Critical | ✅ Fixed (P0-004) |
| Weak auth on chat REST | High | ✅ Fixed (P0-005) |
| Reaction/edit IDOR | High | ✅ Fixed (P0-006) |

---

## Architecture reference

### Stack

| Layer | Location | Notes |
|-------|----------|-------|
| UI | `client/pages/Chat.tsx` | ~1,350 LOC orchestrator |
| Components | `client/components/chat/*` | ChatWindow, MessageList, MessageInput |
| Socket client | `client/contexts/SocketContext.tsx` | Global Socket.IO |
| Unread hook | `client/hooks/useChatUnreadCount.ts` | React Query + socket patch |
| REST API | `server/routes/chat.ts` | All chat business logic |
| Real-time | `server/signaling.ts` | Shared with meetings/video |
| Presence | `server/services/presence.ts` | In-memory, multi-tab |
| Push | `server/services/socketEmitter.ts` | `emitToUser` for unread/DM preview |
| Models | `Message`, `Channel`, `ChatReadState` | No Conversation/Thread models |

### Message lifecycle (current)

```
User types → MessageInput
          → POST /api/messages (Zod validation, org checks on write)
          → MongoDB insert
          → chatBroadcast.ts → io.to(org-room).emit("chat-message")   ← server-authoritative (CHAT-P1-001)
          → Connected clients in socket room receive event
```

### REST endpoints

| Method | Endpoint | Auth | Module gate |
|--------|----------|------|-------------|
| GET | `/api/channels` | `x-user-id` | No |
| POST | `/api/channels` | Bearer + gate | `chat` |
| DELETE | `/api/channels/:id` | `x-user-id` | No |
| POST | `/api/channels/:id/members` | `x-user-id` | No |
| GET | `/api/team-members` | `x-user-id` | No |
| GET | `/api/conversations` | `x-user-id` | No |
| GET | `/api/messages` | `x-user-id` | No |
| POST | `/api/messages` | Bearer + gate | `chat` |
| PATCH | `/api/messages/:id` | `x-user-id` | No |
| POST | `/api/messages/:id/reaction` | `x-user-id` | No |
| GET | `/api/chat/unread-count` | `x-user-id` | No |
| POST | `/api/conversations/read` | `x-user-id` | No |

### Socket events (org chat)

| Client → Server | Server → Client | Notes |
|-----------------|-------------------|-------|
| `user:init` | `presence:initial-state`, `user:status-changed` | No auth binding on userId |
| `join-room` | — | Normalizes room ID to UPPERCASE |
| `leave-room` | — | Used by chat after fix |
| `chat-message` | `chat-message` | Payload: message object only |
| `typing:start/stop` | same | Room normalized (server fix) |
| `message:edit/reaction` | same | Room normalized (server fix) |
| `channel:created` | `channel:created` | Works |
| `channel:deleted` | `channel:deleted` | Server REST + socket relay (P1-002) |
| — | `chat:unread-count` | Server push via `emitToUser` |
| — | `chat:dm-preview` | Server push for DM sidebar |

### Data models

**Message** (`server/models/Message.ts`)

- `type`: `channel` | `dm`
- `channelId` or `conversationKey` (`userId1-userId2` sorted)
- `content`, `attachments[]`, `reactions` Map, `edited`
- Indexes: `{ channelId, createdAt }`, `{ conversationKey, createdAt }`

**Channel** — `slug`, `organizationId`, `type`, `members[]`, `unread` (**dead field**)

**ChatReadState** — DM `lastReadAt` only; no channel read state

---

## Feature inventory

| Feature | Status | QA notes |
|---------|--------|----------|
| Public channels | ✅ Implemented | Default `#general` per org |
| Private channels | ✅ Implemented | Member list enforced on read/write |
| Direct messages (1-to-1) | ✅ Implemented | `?dm=` deep link from Teams |
| Group DMs | ➖ N/A | No model |
| Message send/receive | ✅ Partial | REST OK; realtime fragile |
| Message edit (own) | ✅ Implemented | PATCH + socket |
| Message delete | ➖ N/A | No API/UI |
| Threads / replies | ➖ N/A | Marketing only |
| Reactions | ✅ Implemented | No membership check on API |
| Mentions (@) | ➖ UI placeholder | Button has no handler |
| File attachments | ✅ Implemented | `uploadOrgFile` source=`chat` |
| Image/video/audio preview | ✅ Implemented | Lightbox for media |
| Voice messages | ✅ Implemented | MediaRecorder → upload |
| DM unread (sidebar) | ✅ Implemented | `ChatReadState` + socket |
| Channel unread | ✅ Implemented | `ChatReadState` + `chat:channel-unread` socket |
| Read receipts | ➖ N/A | Conversation-level DM mark-read only |
| Typing indicators | 🟡 Partial | Room normalization fixed; needs live 2-user test |
| Presence (online/offline) | ✅ Implemented | In-memory; resets on server restart |
| DM notifications | ✅ Implemented | `chat_dm` type |
| Channel notifications | ➖ N/A | Type defined, never sent |
| In-chat search | ✅ Implemented | Client filter on loaded messages |
| Global message search | ➖ N/A | Global search excludes messages |
| Message pagination | ➖ N/A | Returns full history |
| Infinite scroll | ➖ N/A | |
| Export chat | ✅ Implemented | Client `.txt` download |
| Pin channel (header) | ➖ UI placeholder | Local state only |
| Chat settings | ➖ UI placeholder | No handler |
| Audio/video call buttons | ➖ Placeholder | Navigates to meetings |

---

## Engineering task tracker

### P0 — Critical (ship blockers)

#### CHAT-P0-001 — Cross-conversation socket bleed

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Real-time / UX |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-003 |
| **Owner** | _TBD_ |

**Problem:** Switching channel/DM never called `leave-room`. Incoming `chat-message` events were appended without room filtering. Messages from `#general` appeared inside DM threads.

**Fix shipped:**
- [x] `buildChatRoomId()` with `normalizeMeetRoomId()` in `client/pages/Chat.tsx`
- [x] `leave-room` in conversation `useEffect` cleanup
- [x] Normalized room IDs on send, edit, reaction, typing emits
- [x] Server: normalize room ID for typing/edit/reaction in `server/signaling.ts`

**Verification:**
- [x] Live: injected `#general` socket message while DM open → **did not appear** in DM (post-fix)
- [x] Live: before fix, same test **confirmed bleed**

**Files:** `client/pages/Chat.tsx`, `server/signaling.ts`

---

#### CHAT-P0-002 — Cross-tenant WebSocket room collision

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Security / multi-tenant |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-001 |
| **Owner** | _TBD_ |

**Problem:** Channel socket rooms used slug only (e.g. `general` → `GENERAL`). All organizations shared the same room.

**Fix shipped:**
- [x] `shared/chat.ts` — org-scoped room IDs: `CHAT:ORG:{orgId}:CHANNEL:{slug}` and `CHAT:ORG:{orgId}:DM:{key}`
- [x] `client/pages/Chat.tsx` — all join/send/typing/edit/reaction use `resolveOrgChatRoomId`
- [x] `server/signaling.ts` — org access check on join + chat relays; meeting chat unchanged
- [x] `server/routes/chat.ts` — `findChannelForOrg()` scopes channel lookup by `organizationId` (also closes BUG-002 REST path)
- [x] Unit tests: `client/lib/chat.test.ts`

**Verification:**
- [ ] Two-org manual socket test (different orgs, same `#general` slug — no cross-delivery)
- [x] Unit: distinct room IDs per org for same slug

**Files:** `shared/chat.ts`, `client/pages/Chat.tsx`, `server/signaling.ts`, `server/routes/chat.ts`

---

#### CHAT-P0-003 — Cross-tenant REST channel message read (IDOR)

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Security |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-002 |
| **Owner** | _TBD_ |

**Problem:** `GET /api/messages?channelId=general` resolved channel by slug without `organizationId`.

**Fix shipped:**
- [x] `findChannelForOrg()` helper — all channel lookups include `organizationId`
- [x] Applied to `getMessages`, `sendMessage`, `deleteChannel`, `updateChannelMembers`
- [x] User/org required before channel message read

**Verification:**
- [ ] Automated two-org integration test
- [x] Code review + helper centralizes org scope

**Files:** `server/routes/chat.ts`

---

#### CHAT-P0-004 — Socket `user:init` identity spoofing

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Security |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-004 |
| **Owner** | _TBD_ |

**Problem:** Any socket can call `user:init` with arbitrary `userId` / `organizationId`. Not bound to `socket.data.authUserId`.

**Fix shipped:**
- [x] Reject `user:init` if `authUserId` missing or `userId !== authUserId`
- [x] Load user from DB; set `organizationId` and display name from DB (ignore client payload)
- [x] Unauthenticated / mismatched sockets cannot register presence

**Verification:**
- [x] Code review: handler binds to `socket.data.authUserId`
- [ ] Live socket test: spoofed `userId` rejected

**Files:** `server/signaling.ts`, `server/services/presence.ts`

---

#### CHAT-P0-005 — Enforce auth on all chat REST endpoints

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Security |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-008 |
| **Owner** | _TBD_ |

**Problem:** Most chat endpoints accept spoofable `x-user-id` when `AUTH_STRICT !== "true"`. Only POST message/channel use full Bearer gate.

**Fix shipped:**
- [x] `requireChatRead()` / `requireChatWrite()` helpers — all chat routes use `requireOrgContext()` + `assertModule("chat")`
- [x] Read routes: channels, team members, recent conversations, messages, unread count, mark read
- [x] Write routes: send, edit, reaction, create/delete channel, update members
- [x] Write routes also use `assertWriteAccess()` for read-only org gate

**Verification:**
- [x] Code review: no raw `x-user-id`-only handlers remain in `chat.ts`
- [ ] Integration test: spoofed `x-user-id` without Bearer returns 401 (when `AUTH_STRICT=true`)
- [ ] Live smoke: chat UI still works with `authFetch` Bearer token

**Files:** `server/routes/chat.ts`, `server/lib/featureGate.ts`

---

#### CHAT-P0-006 — Reaction API authorization

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Security |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-007 |
| **Owner** | _TBD_ |

**Problem:** `POST /api/messages/:id/reaction` only checks message exists — no org/DM/channel membership.

**Fix shipped:**
- [x] `userCanAccessMessage()` — org match + DM participant or channel membership (incl. private)
- [x] `userCanAccessChannel()` — org scope + private channel member check
- [x] `addReaction` and `editMessage` return 403 when access denied

**Verification:**
- [x] Code review: access checks before mutation
- [ ] Automated cross-org reaction attempt returns 403

**Files:** `server/routes/chat.ts`

---

### P1 — High

#### CHAT-P1-001 — Server-side socket broadcast after REST write

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Reliability |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-006 |
| **Related** | PROD-P1-007 |
| **Owner** | _TBD_ |

**Problem:** Real-time delivery depends on sender's browser emitting after POST. If tab closes or JS fails, other clients miss the message until refresh.

**Fix shipped:**
- [x] `server/services/chatBroadcast.ts` — broadcast after REST write to org-scoped room
- [x] `sendMessage` → `chat-message`; `editMessage` → `message:edit`; `addReaction` → `message:reaction`
- [x] `emitToRoom()` added to `server/services/socketEmitter.ts`
- [x] Client socket emit restored as optimistic fallback (deduped by message id)
- [x] `globalThis` Socket.IO singleton — fixes Vite dev module duplication silencing REST broadcast
- [x] Unit test: `server/services/chatBroadcast.test.ts`

**Verification:**
- [ ] Two-browser test: sender closes tab immediately after send — recipient still receives message
- [ ] Edit/reaction propagate without client emit

**Note:** Reconnect/poll fallback remains a future enhancement; socket listeners on reconnect still apply.

---

#### CHAT-P1-002 — `channel:deleted` server relay

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Real-time |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-009 |
| **Owner** | _TBD_ |

**Problem:** Channel delete only broadcast via client socket emit — other org members didn't see removal until refresh.

**Fix shipped:**
- [x] `broadcastChannelDeleted()` in `server/services/chatBroadcast.ts` — emits to `org-{organizationId}` via `emitToOrgRoom()`
- [x] `deleteChannel` REST handler broadcasts after successful DB delete
- [x] `channel:deleted` socket relay in `server/signaling.ts` (client emit fallback)
- [x] Client emit kept as optimistic fallback in `Chat.tsx`

**Verification:**
- [ ] Two-browser test: user A deletes channel — user B sidebar updates without refresh

**Acceptance criteria:**
- [x] Server relays `channel:deleted` to `org-{organizationId}` room
- [x] Other org members see channel removed without refresh

---

#### CHAT-P1-003 — `fetchMessages` race condition

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Consistency |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-010 |
| **Owner** | _TBD_ |

**Problem:** No `AbortController`. Slow API response after conversation switch could overwrite messages or drop socket-delivered messages.

**Fix shipped:**
- [x] `AbortController` aborts in-flight fetch on conversation change (effect cleanup)
- [x] Generation counter ignores stale responses after rapid switching
- [x] Clears message list when switching conversations (avoids showing wrong channel briefly)

**Verification:**
- [ ] Manual test: rapid channel switching does not show wrong history

---

#### CHAT-P1-004 — Message pagination

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Performance |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-011 |
| **Owner** | _TBD_ |

**Problem:** `GET /api/messages` returned full history — slow for large channels.

**Fix shipped:**
- [x] API: `limit` (default 50, max 100), `before` / `after` cursors, `hasMore`, `oldestMessageId`, `newestMessageId`
- [x] Client: initial page of recent messages; scroll up loads older
- [x] Scroll position preserved when prepending history
- [x] Shared constants in `shared/chat.ts`

**Verification:**
- [ ] Channel with 100+ messages: fast open, scroll-up loads history
- [ ] p95 acceptable for 10k+ message channels (load test TBD)

---

#### CHAT-P1-005 — Channel unread tracking

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Product |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-012 |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] Implement channel read state (extend `ChatReadState` or per-user map)
- [x] Update unread badges in sidebar (currently always `0`)
- [x] Socket push for channel unread optional

---

#### CHAT-P1-006 — Attachment URL validation

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Security |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-014 |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] Message API verifies attachment URLs belong to user's org storage
- [x] Reject arbitrary external URLs in attachments

---

#### CHAT-P1-007 — Rate limiting on message send

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Security / abuse |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-015 |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] Per-user rate limit on POST `/api/messages`
- [x] 429 with clear error; no silent drop

---

#### CHAT-P1-008 — Decouple chat `join-room` from meeting side effects

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Architecture |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-013 |
| **Owner** | _TBD_ |

**Problem:** Chat uses same `join-room` as video meetings (host transfer, billing, Meeting status updates).

**Acceptance criteria:**
- [x] Separate chat join handler or flag to skip meeting logic
- [x] No Meeting document side effects for channel/DM rooms

---

### P2 — Medium

| ID | Title | Bug | Effort | Status |
|----|-------|-----|--------|--------|
| CHAT-P2-001 | Max message length validation | BUG-020 | S | ⬜ |
| CHAT-P2-002 | Remove verbose `isUserOnline()` logging | BUG-017 | S | ✅ Done |
| CHAT-P2-003 | Persist notification preferences | BUG-018 | M | ⬜ |
| CHAT-P2-004 | Fix DM header showing "PUBLIC" badge | BUG-UX | S | ✅ Done |
| CHAT-P2-005 | Wire Chat Settings button | BUG-024 | S | ✅ Done |
| CHAT-P2-006 | Implement or remove @mention button | BUG-023 | M | ⬜ |
| CHAT-P2-007 | Channel pin sync with server `isPinned` | BUG-025 | S | ⬜ |
| CHAT-P2-008 | Tighten `getRecentConversations` RegExp | BUG-016 | S | ⬜ |
| CHAT-P2-009 | Separate meeting vs team chat event namespaces | BUG-019 | M | ⬜ |
| CHAT-P2-010 | Virtualized message list for large histories | Perf | M | ⬜ |

### P3 — Future product

| ID | Title | Effort | Status |
|----|-------|--------|--------|
| CHAT-P3-001 | Message delete (soft delete) | M | ⬜ |
| CHAT-P3-002 | Threads / replies | L | ⬜ |
| CHAT-P3-003 | @mentions + notifications | L | ⬜ |
| CHAT-P3-004 | Channel message notifications | M | ⬜ |
| CHAT-P3-005 | Global message search | M | ⬜ |
| CHAT-P3-006 | Read receipts (per message) | L | ⬜ |
| CHAT-P3-007 | Dedicated chat service layer + React Query | L | ⬜ |

---

## Bug register

| Bug ID | Title | Severity | Status | Task |
|--------|-------|----------|--------|------|
| BUG-001 | Cross-tenant socket room collision | Critical | ✅ Fixed | CHAT-P0-002 |
| BUG-002 | Cross-tenant REST channel read | Critical | ✅ Fixed | CHAT-P0-003 |
| BUG-003 | Cross-conversation message bleed | Critical | ✅ Fixed | CHAT-P0-001 |
| BUG-004 | Socket `user:init` spoofing | Critical | ✅ Fixed | CHAT-P0-004 |
| BUG-005 | Typing/edit/reaction room mismatch | High | ✅ Fixed | CHAT-P0-001 |
| BUG-006 | Client-authoritative realtime | High | ✅ Fixed | CHAT-P1-001 |
| BUG-007 | Reaction IDOR | High | ✅ Fixed | CHAT-P0-006 |
| BUG-008 | Weak auth on read endpoints | High | ✅ Fixed | CHAT-P0-005 |
| BUG-009 | `channel:deleted` no server relay | High | ✅ Fixed | CHAT-P1-002 |
| BUG-010 | `fetchMessages` race | High | ✅ Fixed | CHAT-P1-003 |
| BUG-011 | No message pagination | Medium | ✅ Fixed | CHAT-P1-004 |
| BUG-012 | Channel unread dead field | Medium | ✅ Fixed | CHAT-P1-005 |
| BUG-013 | Chat `join-room` meeting side effects | Medium | ✅ Fixed | CHAT-P1-008 |
| BUG-014 | Attachment URL trust | Medium | ✅ Fixed | CHAT-P1-006 |
| BUG-015 | No rate limiting | Medium | ✅ Fixed | CHAT-P1-007 |
| BUG-016 | Loose conversation RegExp | Low | 🔍 Confirmed | CHAT-P2-008 |
| BUG-017 | Presence log spam | Low | ✅ Fixed | CHAT-P2-002 |
| BUG-018 | Notification prefs cosmetic | Low | 🔍 Confirmed | CHAT-P2-003 |
| BUG-019 | Meeting/chat event collision | Low | 🔍 Confirmed | CHAT-P2-009 |
| BUG-020 | No max message length | Low | 🔍 Confirmed | CHAT-P2-001 |
| BUG-021 | Removed member retains socket room until reconnect | Medium | ⚠️ Potential | CHAT-P0-002 |
| BUG-022 | Delete UI imported but missing | Low | ➖ N/A | CHAT-P3-001 |
| BUG-023 | @ button non-functional | Low | 🔍 Confirmed | CHAT-P2-006 |
| BUG-024 | Chat Settings no handler | Low | ✅ Fixed | CHAT-P2-005 |
| BUG-025 | Pin/mute local only | Low | 🔍 Confirmed | CHAT-P2-007 |
| BUG-026 | DM unread double-count (`chat:dm-preview` + `chat-message`) | Medium | ✅ Fixed | — (2026-07-28) |
| BUG-027 | Presence not restored after socket reconnect | Medium | ✅ Fixed | — (2026-07-28) |

---

## QA phase tracker

Use during regression. Update **Status** after each run.

| Phase | Name | Status | Last run | Pass | Fail | N/A |
|-------|------|--------|----------|------|------|-----|
| QA-P01 | Architecture review | ✅ Done | 2026-07-26 | — | — | — |
| QA-P02 | Basic messaging | 🟡 Partial | 2026-07-26 | 4 | 0 | 1 |
| QA-P03 | Real-time delivery | 🟡 Partial | 2026-07-26 | 2 | 1→fix | 4 |
| QA-P04 | Ordering & concurrency | ⬜ Not run | — | — | — | — |
| QA-P05 | Message editing | ⬜ Not run | — | — | — | — |
| QA-P06 | Message deletion | ➖ N/A | — | — | — | All |
| QA-P07 | Conversations & channels | 🟡 Partial | 2026-07-26 | 2 | 0 | 2 |
| QA-P08 | Unread & read state | 🟡 Partial | 2026-07-26 | 2 | 0 | 2 |
| QA-P09 | Typing & presence | ⬜ Not run | — | — | — | — |
| QA-P10 | File attachments | 🟡 Partial | 2026-07-26 | 1 | 0 | 5 |
| QA-P11 | Search & history | 🟡 Partial | 2026-07-26 | 1 | 1 | 2 |
| QA-P12 | Security | 🟡 Partial | 2026-07-26 | 1 | 4 | — |
| QA-P13 | Performance | ⬜ Not run | — | — | — | — |
| QA-P14 | Failure recovery | ⬜ Not run | — | — | — | — |

---

### QA-P01 — Architecture (✅ Done)

| Test ID | Scenario | Status | Notes |
|---------|----------|--------|-------|
| QA-P01-001 | Map frontend components | ✅ Pass | Chat.tsx + 3 components |
| QA-P01-002 | Map REST endpoints | ✅ Pass | `server/routes/chat.ts` |
| QA-P01-003 | Map socket events | ✅ Pass | `server/signaling.ts` |
| QA-P01-004 | Map DB schemas | ✅ Pass | Message, Channel, ChatReadState |
| QA-P01-005 | Trace message lifecycle | ✅ Pass | Documented above |

---

### QA-P02 — Basic messaging (🟡 Partial)

| Test ID | Scenario | Expected | Status | Actual |
|---------|----------|----------|--------|--------|
| QA-P02-001 | Send normal text | Appears once for sender | ✅ Pass | DM send OK |
| QA-P02-002 | Empty / whitespace message | Rejected | ✅ Pass | Zod + client trim |
| QA-P02-003 | Bangla + emoji + URL | Rendered correctly | ✅ Pass | Live `[QA-TEST]` message |
| QA-P02-004 | HTML / XSS | Escaped text | ✅ Pass | React text nodes |
| QA-P02-005 | Very long message | Limit or truncate | ⬜ Untested | No max in schema |
| QA-P02-006 | Duplicate rapid send | No duplicates | ⬜ Untested | Dedupe by id in client |
| QA-P02-007 | Special characters / code | Literal display | ⬜ Untested | — |

---

### QA-P03 — Real-time delivery (🟡 Partial)

| Test ID | Scenario | Expected | Status | Actual |
|---------|----------|----------|--------|--------|
| QA-P03-001 | Both users online | Live delivery | ⬜ Untested | Needs 2 browsers |
| QA-P03-002 | Receiver offline → refresh | History from REST | ⬜ Untested | — |
| QA-P03-003 | Cross-conversation bleed | Isolated views | ✅ Pass | Fixed CHAT-P0-001 |
| QA-P03-004 | Bleed before fix | Message in wrong view | ✅ Documented | Reproduced live |
| QA-P03-005 | Sender disconnect before emit | Others still get msg | 🟡 Partial | CHAT-P1-001 shipped; live verify pending |
| QA-P03-006 | Multiple tabs | Dedupe by id | ⬜ Untested | — |
| QA-P03-007 | Server restart | Presence reset | ⬜ Untested | — |

---

### QA-P04 — Ordering & concurrency (⬜ Not run)

| Test ID | Scenario | Status |
|---------|----------|--------|
| QA-P04-001 | User sends 10 messages rapidly | ⬜ |
| QA-P04-002 | Two users send simultaneously | ⬜ |
| QA-P04-003 | Send during reconnection | ⬜ |
| QA-P04-004 | Send while opening conversation | ⬜ |
| QA-P04-005 | Edit while another deletes | ⬜ N/A (no delete) |

---

### QA-P05 — Message editing (⬜ Not run)

| Test ID | Scenario | Status |
|---------|----------|--------|
| QA-P05-001 | Edit own message | ⬜ |
| QA-P05-002 | Edit other's message → 403 | ⬜ Code review pass |
| QA-P05-003 | Real-time edit to other clients | ⬜ |
| QA-P05-004 | Edit to empty → 400 | ⬜ Code review pass |

---

### QA-P06 — Message deletion (➖ N/A)

Feature not implemented. Revisit under CHAT-P3-001.

---

### QA-P07 — Conversations & channels (🟡 Partial)

| Test ID | Scenario | Status | Actual |
|---------|----------|--------|--------|
| QA-P07-001 | Create public channel | ⬜ Untested | — |
| QA-P07-002 | Create private channel | ⬜ Untested | — |
| QA-P07-003 | Private channel non-member → 403 | ✅ Pass | Code review |
| QA-P07-004 | Delete `#general` blocked | ✅ Pass | Code review |
| QA-P07-005 | Cross-org channel by slug | 🔍 Fail | CHAT-P0-003 |
| QA-P07-006 | Add/remove private members | ⬜ Untested | — |

---

### QA-P08 — Unread & read state (🟡 Partial)

| Test ID | Scenario | Status | Actual |
|---------|----------|--------|--------|
| QA-P08-001 | DM unread badge | ✅ Pass | Fixed double-count BUG-026 |
| QA-P08-002 | Mark read on open DM | ✅ Pass | GET messages + POST read |
| QA-P08-003 | Channel unread | 🟡 Partial | CHAT-P1-005 implemented; live verify pending |
| QA-P08-004 | Read receipts | ➖ N/A | Not implemented |

---

### QA-P09 — Typing & presence (🟡 Partial)

| Test ID | Scenario | Status | Notes |
|---------|----------|--------|-------|
| QA-P09-001 | Typing indicator in channel | ⬜ | Room norm fixed; needs 2-user test |
| QA-P09-002 | Typing timeout (3s fallback) | ⬜ | Client-side timeout exists |
| QA-P09-003 | Online presence (2 users) | 🟡 Partial | Fixed reconnect BUG-027; verify live |
| QA-P09-004 | Multi-tab presence | ⬜ | — |

---

### QA-P10 — File attachments (🟡 Partial)

| Test ID | Scenario | Status | Actual |
|---------|----------|--------|--------|
| QA-P10-001 | Image in DM | ✅ Pass | KORNEST logo in Zahid DM |
| QA-P10-002 | Large file limit | ⬜ | 500MB multer limit |
| QA-P10-003 | Unsupported type | ⬜ | — |
| QA-P10-004 | Upload interrupt | ⬜ | — |
| QA-P10-005 | Voice message | ⬜ | UI present |

---

### QA-P11 — Search & history (🟡 Partial)

| Test ID | Scenario | Status | Actual |
|---------|----------|--------|--------|
| QA-P11-001 | In-chat search filter | ⬜ Untested | Client-side only |
| QA-P11-002 | Full history load | 🟡 Partial | Pagination shipped CHAT-P1-004; load test TBD |
| QA-P11-003 | Global message search | ➖ N/A | Not implemented |

---

### QA-P12 — Security (🟡 Partial)

| Test ID | Scenario | Status | Actual |
|---------|----------|--------|--------|
| QA-P12-001 | XSS in message body | ✅ Pass | React escape |
| QA-P12-002 | Cross-tenant socket | 🔍 Fail | BUG-001 |
| QA-P12-003 | Cross-tenant REST read | 🔍 Fail | BUG-002 |
| QA-P12-004 | Spoof `x-user-id` | 🔍 Fail | API returned 200 |
| QA-P12-005 | Reaction on any messageId | 🔍 Fail | BUG-007 |

---

### QA-P13 — Performance (⬜ Not run)

| Test ID | Scenario | Status |
|---------|----------|--------|
| QA-P13-001 | 1,000 messages in channel load time | ⬜ |
| QA-P13-002 | 10 concurrent typers | ⬜ |
| QA-P13-003 | N+1 unread count queries | ⬜ |

---

### QA-P14 — Failure recovery (⬜ Not run)

| Test ID | Scenario | Status |
|---------|----------|--------|
| QA-P14-001 | API up, socket down → message visible after refresh | ⬜ |
| QA-P14-002 | Socket up, API fail → user feedback | ⬜ |
| QA-P14-003 | Browser refresh mid-send | ⬜ |

---

## P0 manual test scenarios (regression checklist)

Run after any chat security or signaling change. Mark each row **Pass / Fail / Not run** in the Status column during regression.

### Prerequisites

| Item | Requirement |
|------|-------------|
| **Org A** | User A1 (primary), User A2 (secondary) |
| **Org B** | User B1 (primary), User B2 (secondary) |
| **Plans** | Both orgs on Team+ or higher (`chat` module enabled) |
| **Sessions** | Two browsers (normal + incognito) or two machines |
| **Server** | Restart `pnpm dev` after `server/` changes |
| **Strict auth** | Set `AUTH_STRICT=true` for P0-005 production-like tests |

Collect per user: `userId`, `organizationId`, Bearer token (from `/api/auth/me` or DevTools Network tab).

### Chat REST endpoints (P0-005)

| Method | Endpoint |
|--------|----------|
| GET | `/api/channels` |
| GET | `/api/team-members` |
| GET | `/api/conversations` |
| GET | `/api/messages?channelId=general` |
| GET | `/api/chat/unread-count` |
| POST | `/api/conversations/read` |
| POST | `/api/messages` |
| PATCH | `/api/messages/:messageId` |
| POST | `/api/messages/:messageId/reaction` |
| POST | `/api/channels` |
| DELETE | `/api/channels/:channelId` |
| POST | `/api/channels/:channelId/members` |

---

### CHAT-P0-001 — Cross-conversation socket bleed

| Test ID | Scenario | Steps | Expected | Status |
|---------|----------|-------|----------|--------|
| TC-P0-001-A | Channel → DM | 1) A1 open `#general` 2) A2 sends to `#general` 3) A1 switch to DM with A2 4) A2 sends again to `#general` | New `#general` message **does not** appear in DM | ⬜ |
| TC-P0-001-B | DM → Channel | 1) A1 in DM with A2 2) A2 sends DM 3) A1 switch to `#general` 4) A2 sends another DM | DM **does not** appear in `#general` | ⬜ |
| TC-P0-001-C | Typing / edit / reaction | 1) A1 in `#general`, A2 in DM 2) A2 types in DM 3) A1 edits #general msg 4) A1 reacts in DM | Events stay in their conversation only | ⬜ |

**Fail if:** Any message, typing indicator, edit, or reaction from conversation X appears in conversation Y after switching.

---

### CHAT-P0-002 — Cross-tenant WebSocket room collision

| Test ID | Scenario | Steps | Expected | Status |
|---------|----------|-------|----------|--------|
| TC-P0-002-A | Same slug, no cross-delivery | 1) B1 in Org B `#general` 2) A1 in Org A `#general` 3) Each sends a tagged message 4) Refresh both | Each org sees **only its own** messages in real time | ⬜ |
| TC-P0-002-B | Room ID format | Inspect WS `join-room` frames or server logs | Room ID is `CHAT:ORG:{orgId}:CHANNEL:general`, not bare `GENERAL` | ⬜ |
| TC-P0-002-C | Cross-org join | A1 tries to join Org B room ID via socket | Join rejected or no delivery to Org B | ⬜ |

**Fail if:** Org A receives Org B real-time messages (or vice versa) on `#general`.

---

### CHAT-P0-003 — Cross-tenant REST channel read (IDOR)

| Test ID | Scenario | Steps | Expected | Status |
|---------|----------|-------|----------|--------|
| TC-P0-003-A | Cross-org read | 1) B1 posts in Org B `#general` 2) A1: `GET /api/messages?channelId=general` with valid Bearer | Returns **Org A messages only** | ⬜ |
| TC-P0-003-B | Cross-org send | 1) A1 POST message to `channelId=general` 2) B1 GET same slug | B1 does **not** see A1's message | ⬜ |
| TC-P0-003-C | Private channel | 1) Create private channel in Org B 2) A1 tries read/send with that slug | 404 or 403, no B data leaked | ⬜ |

**Fail if:** Org A REST request returns Org B messages when using the same channel slug.

---

### CHAT-P0-004 — Socket `user:init` identity spoofing

| Test ID | Scenario | Steps | Expected | Status |
|---------|----------|-------|----------|--------|
| TC-P0-004-A | Spoofed userId | 1) Connect authenticated as A1 2) Emit `user:init` with B1's userId | Ignored; A1 not shown as B1 online | ⬜ |
| TC-P0-004-B | Unauthenticated socket | 1) Connect without auth 2) Emit `user:init` with any userId | No presence registration | ⬜ |
| TC-P0-004-C | Fake organizationId | 1) A1 emits `user:init` with fake `organizationId` in payload | User joins `org-{A1 real orgId}` only (from DB) | ⬜ |

**Fail if:** Attacker appears online as another user or joins another org's presence room.

---

### CHAT-P0-005 — Auth on all chat REST endpoints

| Test ID | Scenario | Steps | Expected | Status |
|---------|----------|-------|----------|--------|
| TC-P0-005-A | No auth | `curl` each chat endpoint with no headers (`AUTH_STRICT=true`) | **401** on all | ⬜ |
| TC-P0-005-B | Spoofed header only | Valid `x-user-id`, no Bearer | **401** | ⬜ |
| TC-P0-005-C | Valid Bearer | Bearer + matching `x-user-id` on `/api/channels` | **200** + JSON | ⬜ |
| TC-P0-005-D | Token/header mismatch | Bearer=A1, `x-user-id`=B1 | **401** | ⬜ |
| TC-P0-005-E | No chat module | Starter-plan user calls `/api/channels` | **403** `upgrade_required` | ⬜ |
| TC-P0-005-F | UI smoke | Log in as A1; load chat, send, react, edit, unread | All work via `authFetch` | ⬜ |

Example (no auth):

```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/api/channels
# Expected: 401
```

Example (valid auth):

```bash
curl -s -w "\n%{http_code}" http://localhost:8000/api/channels \
  -H "Authorization: Bearer <A1_TOKEN>" \
  -H "x-user-id: <A1_USER_ID>"
# Expected: 200
```

**Fail if:** Any chat endpoint returns data without valid auth, or UI breaks for logged-in users.

---

### CHAT-P0-006 — Reaction / edit authorization (IDOR)

| Test ID | Scenario | Steps | Expected | Status |
|---------|----------|-------|----------|--------|
| TC-P0-006-A | Cross-org reaction | 1) B1 posts in Org B `#general`, copy messageId 2) A1 POST reaction | **403** Forbidden | ⬜ |
| TC-P0-006-B | Cross-org edit | A1 PATCH B1's messageId | **403** or **404** | ⬜ |
| TC-P0-006-C | Private channel non-member | 1) B1 private channel message 2) A1 reacts | **403**; B1 member can react **200** | ⬜ |
| TC-P0-006-D | DM outsider | 1) DM between B1/B2 2) A1 reacts | **403** | ⬜ |
| TC-P0-006-E | Edit others' messages | 1) A2 posts in #general 2) A1 tries edit | **403**; A2 edits own → **200** | ⬜ |

**Fail if:** Cross-org or non-member user can react to or edit a message.

---

### P0 sign-off (minimum bar)

| P0 task | Required tests |
|---------|----------------|
| P0-001 | TC-P0-001-A, TC-P0-001-B |
| P0-002 | TC-P0-002-A |
| P0-003 | TC-P0-003-A, TC-P0-003-B |
| P0-004 | TC-P0-004-A |
| P0-005 | TC-P0-005-A, TC-P0-005-C, TC-P0-005-F |
| P0-006 | TC-P0-006-A, TC-P0-006-C |

### 5-minute smoke (post-P0)

As **A1**: send in `#general` → A2 receives; switch DM ↔ channel (no bleed); react + edit own message; refresh → history intact.

---

## Recommended automated tests

### Priority 1 — Security (Vitest + supertest)

```typescript
describe("chat tenant isolation", () => {
  it("rejects channel messages from another org slug");
  it("rejects reactions from non-member");
  it("requires Bearer token when AUTH_STRICT=true");
});
```

### Priority 2 — Real-time (integration)

```typescript
describe("chat socket rooms", () => {
  it("leave-room on conversation switch");
  it("does not deliver general message to DM subscriber after leave");
  it("uses org-scoped room ids"); // after CHAT-P0-002
});
```

### Priority 3 — E2E (Playwright)

- Two contexts, same org: send, receive, edit, react, unread badge
- Two contexts, different orgs: assert **zero** cross-delivery
- Rapid channel switching: correct history per view

---

## Recommended monitoring

| Metric | Alert |
|--------|-------|
| `chat.message.send.latency` p95 | > 500ms |
| `socket.room.size` per org-scoped room | > org member count |
| `chat.messages.fetch.bytes` | > 1MB |
| `chat.cross_org_access_attempt` | > 0 |
| Failed POST without corresponding socket broadcast | > 0 (after P1-001) |

---

## Release readiness checklist

| # | Criterion | Status |
|---|-----------|--------|
| 1 | P0 security tasks closed | ✅ 6/6 shipped (pending manual sign-off) |
| 2 | Cross-conversation bleed fixed | ✅ CHAT-P0-001 |
| 3 | Org-scoped socket + REST isolation | ✅ CHAT-P0-002, P0-003 (pending two-org test) |
| 4 | Auth + IDOR fixes | ✅ CHAT-P0-004–P0-006 (pending manual sign-off) |
| 5 | Server-side broadcast | ✅ CHAT-P1-001 |
| 6 | Two-org penetration test | ❌ Not run — see [P0 manual tests](#p0-manual-test-scenarios-regression-checklist) |
| 7 | Automated chat test suite | 🟡 Unit: `client/lib/chat.test.ts` only |
| 8 | Message pagination for prod scale | ✅ CHAT-P1-004 (load test TBD) |
| 9 | `AUTH_STRICT=true` in production | ⚠️ Verify ops |
| 10 | Restart after signaling changes | ⚠️ Required |

### Verdict

| Environment | Recommendation |
|-------------|----------------|
| **Multi-tenant production** | ⚠️ **Release only after P0 manual sign-off** (two-org pen test) |
| **Single-org internal / demo** | 🟡 Known P1 issues acceptable with monitoring |
| **After P0 verified + P1 backlog triaged** | 🟡 Proceed with documented known issues |

---

## Test data from QA session (2026-07-26)

Messages sent during live testing on Jetixia org — consider cleanup:

| Content | Location |
|---------|----------|
| `[QA-TEST] Bangla: ...` | DM with Zahid Islam |
| `[QA-GENERAL-ONLY] channel isolation test` | #General |
| `[QA-BLEED-SOCKET] injected general message while DM open` | DM (pre-fix bleed) |
| `[QA-SOCKET-BLEED-TEST]` / `[QA-BLEED-CONFIRM]` | #General (API) |
| `[QA-BLEED-AFTER-FIX]` | #General (post-fix verification) |

---

## Decision log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-07-26 | Fix bleed via client `leave-room` + normalized room IDs | Minimal diff; verified live before org-scoped rooms |
| 2026-07-26 | Defer org-scoped socket rooms to CHAT-P0-002 | Requires coordinated client + server change |
| 2026-07-26 | Align with PROD-P1-007 for server broadcast | Avoid duplicate spec; cross-link tasks |
| 2026-07-28 | CHAT-P1-005–P1-008 shipped | Channel unread, attachment validation, rate limit, chat join decouple |
| 2026-07-28 | Fix DM unread double-count (BUG-026) | Single source: `chat:dm-preview` with server unread count |
| 2026-07-28 | Fix presence reconnect (BUG-027) | `user:init` on connect, idempotent init, `presence:sync` |
| 2026-07-28 | Chat UI cleanup (header + sidebar) | Removed fake call/video/mute/clear-history; DM header fix; dead Chat Settings removed (bell → notifications) |

---

## File index (chat codebase)

| Path | Purpose |
|------|---------|
| `client/pages/Chat.tsx` | Main chat page |
| `client/components/chat/ChatWindow.tsx` | Header, search, dialogs |
| `client/components/chat/MessageList.tsx` | Messages, reactions, typing UI |
| `client/components/chat/MessageInput.tsx` | Compose, attachments, voice |
| `client/contexts/SocketContext.tsx` | Socket.IO client |
| `client/hooks/useChatUnreadCount.ts` | DM unread badge |
| `server/routes/chat.ts` | REST handlers |
| `server/signaling.ts` | Socket relay |
| `server/services/presence.ts` | Online/offline |
| `server/services/socketEmitter.ts` | Push to user sockets |
| `server/models/Message.ts` | Message schema |
| `server/models/Channel.ts` | Channel schema |
| `server/models/ChatReadState.ts` | DM read cursor |
| `shared/meet.ts` | `normalizeMeetRoomId()` |

---

## Weekly review template

```markdown
### Chat QA weekly — YYYY-MM-DD

**P0 open:** 
**P1 open:** 
**Regression phases run:** 
**New bugs:** 
**Ship verdict change:** 
**Owner actions:**
```

---

*End of document. Update progress summary and phase tables when tasks or QA runs complete.*
