# Notifications v1 — Design & Implementation Plan

**Task:** PROD-P0-003  
**Status:** ✅ Implemented (2026-07-19)  
**Goal:** Replace mock header notifications with a real, persistent, user-scoped notification system.

---

## 1. Current state (problems)

| Issue | Location | Impact |
|-------|----------|--------|
| **Hardcoded fake notifications** | `Header.tsx` → `initialNotifications` | Users see fake Sara/Omar messages — breaks trust |
| **Notices polled separately** | `Header.tsx` polls `/api/notices` every 15s | Half-real, half-fake; duplicated logic |
| **Read/dismiss is client-only** | `setNotifications` local state | Refresh brings mocks back; dismiss doesn't persist |
| **No notification model** | MongoDB | Nothing to query, paginate, or audit |
| **No server emit on events** | tasks, chat, leave, meetings | No real-time bell updates |
| **Settings prefs are localStorage only** | `Settings.tsx` | Toggles don't affect delivery |

**What already works (keep/reuse):**

- Bell UI, popover, icons, empty state in `Header.tsx`
- Notice read API: `POST /api/notices/:id/read`
- Socket infra: `emitToUser()` in `server/services/socketEmitter.ts`
- Presence: `user:init` joins `org-{organizationId}` room

---

## 2. v1 scope — what we build

### In scope (v1)

1. **Persistent `Notification` collection** per user
2. **REST API** — list, unread count, mark read, mark all read, dismiss
3. **Server-side creators** for high-value events (see §5)
4. **Real-time push** via Socket.IO `notification:new` to online users
5. **Header wired to API** — remove all mock data
6. **Deep links** — click notification → correct page + entity
7. **Migrate notices** into unified feed (stop separate polling hack)

### Out of scope (v1.1+)

- Email delivery (notices already have optional email)
- Push notifications / PWA
- User preference filtering (wire Settings tab in v1.1)
- @mention parsing in chat
- Scheduled meeting reminders (cron job)
- Notification grouping ("3 new tasks")
- Mobile-specific UI

---

## 3. Data model

```typescript
// server/models/Notification.ts

type NotificationType =
  | "task_assigned"
  | "task_updated"
  | "task_comment"
  | "leave_submitted"      // → manager
  | "leave_approved"       // → employee
  | "leave_rejected"       // → employee
  | "leave_pending"        // → next approver
  | "notice_published"
  | "notice_ack_required"
  | "chat_dm"
  | "chat_channel"         // v1: optional, DM only first
  | "meeting_invite"
  | "meeting_reminder"     // v1.1
  | "team_invite_accepted" // member joined org
  | "system";

interface Notification {
  organizationId: ObjectId;
  userId: ObjectId;           // recipient
  type: NotificationType;
  title: string;
  body: string;               // short preview, max ~200 chars
  read: boolean;
  dismissed: boolean;         // user cleared from list
  actorId?: ObjectId;         // who triggered it
  actorName?: string;
  entityType?: "task" | "leave" | "notice" | "message" | "meeting" | "user" | "channel";
  entityId?: string;
  href?: string;              // client route e.g. /tasks?taskId=xxx
  metadata?: Record<string, unknown>;  // channelId, priority, etc.
  createdAt: Date;
  readAt?: Date;
}
```

**Indexes:**

```javascript
{ userId: 1, dismissed: 1, createdAt: -1 }
{ userId: 1, read: 1 }
{ organizationId: 1, userId: 1, entityType: 1, entityId: 1, type: 1 } // dedupe
```

**Dedupe rule (v1):** Same `userId + type + entityId` within 5 minutes → update existing instead of creating duplicate (e.g. rapid task assignee edits).

---

## 4. API design

| Method | Route | Description |
|--------|-------|-------------|
| `GET` | `/api/notifications` | List for current user. Query: `?limit=30&unreadOnly=false` |
| `GET` | `/api/notifications/unread-count` | `{ count: number }` for badge |
| `PATCH` | `/api/notifications/:id/read` | Mark one read |
| `PATCH` | `/api/notifications/read-all` | Mark all read |
| `DELETE` | `/api/notifications/:id` | Dismiss (soft: `dismissed: true`) |
| `DELETE` | `/api/notifications` | Clear all (dismiss all) |

**Response shape:**

```json
{
  "notifications": [
    {
      "id": "...",
      "type": "task_assigned",
      "title": "Task assigned to you",
      "body": "Dashboard API Integration — High priority",
      "read": false,
      "actorName": "Priya Sharma",
      "href": "/tasks?taskId=abc123",
      "createdAt": "2026-07-19T10:00:00.000Z"
    }
  ],
  "unreadCount": 3
}
```

**Auth:** Existing pattern — `x-user-id` + Bearer token, scoped to user's `organizationId`.

---

## 5. Event triggers (v1 creators)

Central service: `server/services/notificationService.ts`

```typescript
createNotification({ userId, organizationId, type, title, body, actorId, entityType, entityId, href, metadata })
createNotificationsForUsers(userIds[], ...)  // batch
emitNotificationToUser(userId, notification)  // socket + persist
```

### Priority 1 — ship in v1

| Event | Recipient(s) | Type | Trigger location | Deep link |
|-------|--------------|------|------------------|-----------|
| Task assignee added | New assignee(s) | `task_assigned` | `tasks.ts` → `createTask`, `updateTask` (assignees changed) | `/tasks?taskId={id}` |
| Leave request submitted | Current approver in flow | `leave_pending` | `leave.ts` → `createLeaveRequest` | `/leave?tab=approvals` |
| Leave approved (final) | Requester | `leave_approved` | `leave.ts` → `updateLeaveRequest` | `/leave?tab=requests` |
| Leave rejected | Requester | `leave_rejected` | `leave.ts` → `updateLeaveRequest` | `/leave?tab=requests` |
| Next approver step | Next pending approver | `leave_pending` | `leave.ts` → approve (multi-step) | `/leave?tab=approvals` |
| Notice published | Audience members | `notice_published` | `notices.ts` → publish | `/noticeboard` |
| DM received | Recipient | `chat_dm` | `chat.ts` → `sendMessage` (type dm) | `/chat?dm={senderId}` |
| Member joined org | Admins/owner | `team_invite_accepted` | `auth.ts` → `acceptInvite` | `/settings?tab=members` |

### Priority 2 — v1 if time allows

| Event | Recipient(s) | Type | Trigger |
|-------|--------------|------|---------|
| Task comment | Assignees + creator | `task_comment` | `tasks.ts` → add comment |
| Meeting invite | Participant | `meeting_invite` | `meetings.ts` → create/update participants |
| Channel message (mention later) | — | defer | — |

### Explicitly NOT creating notifications for

- Actor's own actions (don't notify yourself on task you assign to yourself unless product wants it)
- Every task field update (only assignee changes in v1)
- Every channel message (too noisy; DM only in v1)

---

## 6. Real-time delivery

**Flow:**

```
API handler → notificationService.createNotification()
           → save to MongoDB
           → emitToUser(userId, "notification:new", serializedNotification)
           → emitToUser(userId, "notification:count", { unreadCount })
```

**Client (`SocketContext` or `useNotifications` hook):**

```typescript
socket.on("notification:new", (n) => prepend to list, increment badge)
socket.on("notification:count", ({ unreadCount }) => set badge)
```

**Fallback:** Poll `GET /api/notifications/unread-count` every 60s when tab visible (if socket disconnected).

---

## 7. Frontend changes

### New files

| File | Purpose |
|------|---------|
| `client/hooks/useNotifications.ts` | React Query: fetch, mark read, dismiss, socket listeners |
| `shared/notification.ts` | Shared types (optional) |

### Modify

| File | Change |
|------|--------|
| `Header.tsx` | Remove `initialNotifications`; use `useNotifications()` |
| `Header.tsx` | Click handler uses `notification.href` |
| `Header.tsx` | Remove notice polling `useEffect` — notices come from API |
| `server/index.ts` | Register notification routes |
| `server/models/index.ts` | Export Notification |

### Header UX (unchanged visually)

- Bell badge = `unreadCount` from API
- Mark all read → `PATCH /read-all`
- Clear all → `DELETE /` (dismiss all)
- Trash on item → `DELETE /:id`
- Relative time: `formatDistanceToNow` (client-side from `createdAt`)

### Icon mapping

| Type | Icon |
|------|------|
| `task_*` | ClipboardList |
| `leave_*` | Calendar |
| `notice_*` | Megaphone |
| `chat_*` | MessageSquare |
| `meeting_*` | Calendar / Video |
| `team_*` | Users |
| default | Bell |

---

## 8. Notices migration strategy

**Today:** Header fetches unread notices and merges with mocks.

**v1 approach (recommended):**

1. On notice publish → `notificationService` creates `notice_published` for each audience user
2. On notice read (`POST /api/notices/:id/read`) → also mark related notification read (match by `entityType: notice`, `entityId`)
3. Remove notice polling from Header entirely

**Backfill (optional one-time script):**

- For existing unread notices, create notifications for affected users on deploy (or lazy: create on first `GET /api/notifications`)

---

## 9. Implementation phases

### Phase A — Foundation (1–2 days)

- [ ] `Notification` model + indexes
- [ ] `notificationService.ts` (create, list, mark read, dismiss, count)
- [ ] `server/routes/notifications.ts` + register in `index.ts`
- [ ] `useNotifications` hook + wire Header (no mocks)
- [ ] Socket events `notification:new`, `notification:count`

### Phase B — Task + Leave (1 day)

- [ ] Task assignee notifications in `createTask` / `updateTask`
- [ ] Leave submit / approve / reject / next-step in `leave.ts`

### Phase C — Chat + Notices + Invites (1 day)

- [ ] DM notifications in `sendMessage`
- [ ] Notice publish → audience notifications
- [ ] Accept invite → notify admins
- [ ] Sync notice read with notification read

### Phase D — Polish (0.5 day)

- [ ] Dedupe logic
- [ ] Empty state when truly empty
- [ ] Manual QA checklist
- [ ] Remove dead code (`initialNotifications`, notice poll)

**Total estimate:** 3–4 days

---

## 10. QA checklist

- [ ] New user sees **zero** fake notifications
- [ ] Assign task to teammate → they see bell badge within 1s (socket) or 60s (poll)
- [ ] Click task notification → opens correct task
- [ ] Submit leave → manager sees approval notification
- [ ] Approve leave → employee sees approved notification
- [ ] Publish notice → audience sees notification (not duplicate from old poll)
- [ ] Mark all read → badge zero, persists on refresh
- [ ] Dismiss one → gone after refresh
- [ ] User A cannot see User B's notifications (API returns 404 or empty)

---

## 11. Future (v1.1)

- Wire Settings → `User.notificationPreferences` in DB
- Email digest for unread notifications
- @mention → `chat_mention` type
- Meeting reminders (cron: 15 min before)
- Grouping: "Priya assigned you 3 tasks"
- `/settings?tab=notifications` shows real prefs

---

## 12. Files to create/modify (summary)

```
server/
  models/Notification.ts          NEW
  services/notificationService.ts NEW
  routes/notifications.ts         NEW
  routes/tasks.ts                 MODIFY (assignee hooks)
  routes/leave.ts                 MODIFY (approval hooks)
  routes/chat.ts                  MODIFY (DM hook)
  routes/notices.ts               MODIFY (publish hook)
  routes/auth.ts                  MODIFY (accept invite hook)
  index.ts                        MODIFY (routes)

client/
  hooks/useNotifications.ts       NEW
  components/layout/Header.tsx      MODIFY (remove mocks)

shared/
  notification.ts                 NEW (optional types)
```

---

*Related: [PRODUCT_STRATEGY_AUDIT_TASKS.md](./PRODUCT_STRATEGY_AUDIT_TASKS.md) → PROD-P0-003*
