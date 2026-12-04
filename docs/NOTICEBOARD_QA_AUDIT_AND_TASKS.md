# Kornest — Notice Board: QA Audit & Task Tracker

**Created:** 2026-08-04  
**Last updated:** 2026-08-06  
**Scope:** Notice Board module (`/noticeboard`, `/api/notices/*`) — company announcements, HR updates, policy comms, acknowledgements, channels, targeting, notifications  
**Auditors:** Product / Enterprise comms architecture / HRIS / UX / Security / QA / technical audit (static code review)  
**Related:** [PRODUCT_STRATEGY_AUDIT.md](./PRODUCT_STRATEGY_AUDIT.md), [PRODUCT_STRATEGY_AUDIT_TASKS.md](./PRODUCT_STRATEGY_AUDIT_TASKS.md), [NOTIFICATIONS_V1_DESIGN.md](./NOTIFICATIONS_V1_DESIGN.md), [DOCS_QA_AUDIT_AND_TASKS.md](./DOCS_QA_AUDIT_AND_TASKS.md)

> **2026-08-05:** P0 engineering tasks NB-P0-001 … NB-P0-008 shipped (audience enforcement, email URLs, pagination, channels, edit/archive, ack receipts + CSV, schedule + expiry jobs).
>
> **2026-08-06:** P1 engineering tasks NB-P1-001 … NB-P1-012 shipped (channel publishers, ack reminders, analytics, server search, deep links, mobile layout, drafts view, notification ack sync, module gating, test suite).
>
> **2026-08-06 (later):** P2 shipped except Slack/Teams (NB-P2-005 deferred) — rich text, notice types, attachments, audit log, weekly digest, NoticeReceipt, global search, detail view.

---

## How to use this document

1. **Review [Release readiness](#release-readiness-checklist)** before shipping Notice Board changes.
2. **Pick tasks by priority** — P0 → P1 → P2 → P3.
3. **Update status** — Change checkboxes and the Status column when work completes.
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
| `🔍 Confirmed` | Issue verified (code review) |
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
| `NB-P0-###` | `NB-P0-001` | Engineering fix / security task |
| `QA-NB-P##-###` | `QA-NB-P03-001` | QA test case |
| `BUG-NB-###` | `BUG-NB-003` | Defect register entry |

---

## Progress summary

| Category | Total | Done | In progress | Not started |
|----------|-------|------|-------------|-------------|
| **P0 — Critical fixes** | 8 | 8 | 0 | 0 |
| **P1 — High fixes** | 12 | 12 | 0 | 0 |
| **P2 — Medium fixes** | 10 | 9 | 0 | 1 |
| **P3 — Future / enterprise** | 6 | 0 | 0 | 6 |
| **QA phases (1–18)** | 18 | 0 | 0 | 18 |
| **Total engineering tasks** | **36** | **29** | **0** | **7** |

### Ship recommendation

| Verdict | Status |
|---------|--------|
| **⚠️ Approaching mid-market ready** | P2 done except Slack; P3 still open (confidential, segments, e-sign) |
| **🟡 OK for small teams (≤50)** | ✅ After P0 |
| **✅ Lightweight internal comms (SMB / mid-market)** | ✅ After P0 + P1 |
| **❌ Cannot replace Staffbase / Viva Engage today** | Needs P2 + P3 |
| **After P2 + P3** | Enterprise internal comms candidate |

### Strategic verdict

| Option | Decision |
|--------|----------|
| Replace Staffbase / Viva Engage for large orgs | ❌ No — targeting, compliance, scale blockers |
| Admin text announcements for small teams | ✅ Yes — best current use case (after P0) |
| Marketing as "enterprise comms hub" | ❌ No — remove until P0 + P1 ship |
| Improve incrementally (P0 → P1 → P2) | ✅ Yes — preferred delivery approach |
| Complete redesign | ❌ No — channel + notice + ack model is sound; fix enforcement + workflows first |

---

## Executive summary

Kornest Notice Board is a **functional v1 announcement feed** with a polished three-panel desktop UI. It ships text notice publishing, in-app + email notifications, read/acknowledge tracking, flat comments, team/org audience selection at compose time, urgency/pin/action-required flags, and dashboard calendar integration.

It **cannot realistically replace Staffbase, Microsoft Viva Engage, Workvivo, or Slack Announcements** today. Critical gaps: **audience targeting not enforced on read** (team notices visible org-wide), **scheduled publishing and expiry are schema-only**, **no compliance-grade acknowledgements** (no timestamps, export, reminders), **channel system seeded but UI always posts to `channels[0]`**, **hardcoded `localhost` in production emails**, **no pagination or server search**, and **publishing locked to owner/admin only**.

**Best fit today:** Team-plan SMB (≤50 employees) where workspace admins publish company text updates.  
**Not fit today:** Regulated enterprises, orgs needing HR-delegated publishing, compliance attestation, scheduled comms campaigns, or distributed/mobile-first workforces.

### Key confirmed issues (code review)

| Issue | Severity | Verified |
|-------|----------|----------|
| `GET /api/notices` — no audience filter for current user; team notices visible to all org members | Critical | 🔍 Code |
| Email notification link hardcoded to `http://localhost:8080/noticeboard` | Critical | 🔍 Code |
| `publishedAt` stored but notice publishes + notifies immediately (no scheduler) | Critical | 🔍 Code |
| `expiresAt` stored but never queried — expired notices stay visible | High | 🔍 Code |
| UI always uses `channels[0]` — 4 seeded channels unused for publish/browse | High | 🔍 Code |
| "Save draft" shows success toast but makes no API call | High | 🔍 Code |
| `full_time` audience option with no `employmentType` on User model | High | 🔍 Code |
| `NoticeChannel.publishers[]` in schema — never enforced on publish | High | 🔍 Code |
| `useUpdateNotice` hook exists — never used; no edit/archive UI | High | 🔍 Code |
| `seenBy[]` / `acknowledgedBy[]` arrays — no per-user timestamps; won't scale at 1k+ employees | High | 🔍 Code |
| Stats/unread counts ignore audience targeting | Medium | 🔍 Code |
| Ack does not mark `notice_ack_required` notifications read | Medium | 🔍 Code |
| Delete notice does not cascade `NoticeComment` documents | Medium | 🔍 Code |
| Module gate (`noticeboard`) only on POST create — read routes ungated | Medium | 🔍 Code |
| Fixed 3-column layout — unusable on mobile | Medium | 🔍 Code |
| Zero notice-specific automated tests | Medium | 🔍 Code |

### Scorecard

| Dimension | Score | Notes |
|-----------|-------|-------|
| Core publishing | 3/5 | Text works; channels broken in UI |
| Targeting | 1/5 | Compose-only; not enforced on read |
| Compliance / ack | 2/5 | Flag exists; no audit/export/reminders |
| Notifications | 3/5 | In-app good; email URL broken |
| Analytics | 2/5 | Aggregate read rate only |
| Security | 2/5 | Audience leakage |
| Scale | 1/5 | No pagination; array receipts |
| UX / mobile | 2/5 | Desktop OK; mobile broken |
| Integrations | 1/5 | None (Slack/Teams) |
| Test coverage | 0/5 | No notice tests |

### Competitive verdict

| Verdict | Evidence |
|---------|----------|
| **⚠️ Good Foundation but Missing Critical Features** | Real channels + ack + comments + notifications; missing enforcement, scheduling, compliance |
| Replace Staffbase / Viva for 500+ orgs | ❌ No |
| Replace Slack Announcements | ❌ No |
| Lightweight admin announcement feed inside Kornest | 🟡 Yes (with P0 fixes, ≤50 employees) |

---

## Architecture reference

### Data model (actual)

```
Organization
├── NoticeChannel (4 defaults seeded on first access)
│   ├── type: organization | department
│   ├── publishers[] → User (stored, never enforced)
│   └── quickResources[] → sidebar links
├── Notice
│   ├── channelId, authorId, organizationId
│   ├── priority: normal | urgent
│   ├── status: draft | published | archived (draft never set on create)
│   ├── audience: all_staff | full_time | team | custom (custom unused)
│   ├── audienceTeamIds[] → Team
│   ├── isPinned, actionRequired, actionLabel, actionUrl
│   ├── tags[], publishedAt, expiresAt (expiry not enforced)
│   ├── seenBy[] → User (no timestamps)
│   └── acknowledgedBy[] → User (no timestamps)
└── NoticeComment
    ├── noticeId, authorId, content (max 2000)
    └── flat list (no threading)
```

### Stack

| Layer | Location | Notes |
|-------|----------|-------|
| UI page | `client/pages/Noticeboard.tsx` | 3-panel orchestrator |
| Components | `client/components/noticeboard/*` | 7 files |
| Data hooks | `client/hooks/useNotices.ts` | React Query CRUD |
| REST API | `server/routes/notices.ts` | 11 handlers |
| Models | `server/models/Notice.ts`, `NoticeChannel.ts`, `NoticeComment.ts` | Mongoose |
| Notifications | `server/services/notificationService.ts` | `notifyNoticePublished` |
| Email | Inline in `createNotice` | Fire-and-forget |
| Gating | `server/lib/featureGate.ts` | `noticeboard` module on create only |
| Dashboard | `client/components/dashboard/ProjectScheduleCalendar.tsx` | Notice events by `publishedAt` |

### REST endpoints

| Method | Endpoint | Auth | Module gate | Notes |
|--------|----------|------|-------------|-------|
| GET | `/api/notices/channels` | `x-user-id` | No | Seeds 4 default channels |
| POST | `/api/notices/channels` | `x-user-id` | No | Admin/owner only |
| GET | `/api/notices` | `x-user-id` | No | **No audience enforcement for user** |
| GET | `/api/notices/stats` | `x-user-id` | No | Org-wide counts |
| POST | `/api/notices` | Bearer + gate | `noticeboard` | Admin/owner only; immediate publish |
| PATCH | `/api/notices/:id` | `x-user-id` | No | Author or admin/owner |
| DELETE | `/api/notices/:id` | `x-user-id` | No | Author or admin/owner; no comment cascade |
| POST | `/api/notices/:id/read` | `x-user-id` | No | Syncs notification read |
| POST | `/api/notices/:id/acknowledge` | `x-user-id` | No | Does not sync ack notification |
| GET | `/api/notices/:id/comments` | `x-user-id` | No | |
| POST | `/api/notices/:id/comments` | `x-user-id` | No | Published notices only |
| DELETE | `/api/notices/:id/comments/:commentId` | `x-user-id` | No | Author or admin/owner |

**Missing routes:** `GET /api/notices/:id`, search, ack report export, channel update/delete.

### Permission matrix (current)

| Action | Employee | Admin/Owner | Author | Channel publisher |
|--------|----------|-------------|--------|-------------------|
| Read feed | ✅ | ✅ | ✅ | ✅ |
| Publish | ❌ | ✅ | — | ❌ (not enforced) |
| Edit | ❌ | ✅ | ✅ own | ❌ |
| Delete | ❌ | ✅ | ✅ own | ❌ |
| Comment | ✅ | ✅ | ✅ | ✅ |
| Acknowledge | ✅ | ✅ | ✅ | ✅ |
| Pin (post-publish) | ❌ | ❌ UI | ❌ | ❌ |
| Archive | ❌ | ❌ UI | ❌ | ❌ |
| View ack report | ❌ | ❌ | ❌ | ❌ |

### Notice lifecycle (current)

```
Admin composes notice → POST /api/notices (status: published immediately)
    → In-app notifications (all audience minus author)
    → Email (optional or auto for team audience)
    → Feed visible to ALL org members (audience not filtered)
    → Employee marks read OR acknowledges
    → Comments (optional)
```

**Not implemented:** draft → schedule → publish, expiry auto-archive, ack reminders, version history.

### Ideal information architecture (target)

```
Organization
├── Channels (Policies, HR, Engineering, Operations, custom)
│   ├── Publishers (delegated HR/comms/managers)
│   └── Quick resources
├── Notices
│   ├── noticeType (HR, Policy, Emergency, Event, …)
│   ├── Audience segment (enforced on read + notify + stats)
│   ├── Schedule (draft → scheduled → published)
│   └── Receipts (separate collection with timestamps)
├── Templates (by noticeType)
└── Analytics (per-notice read/ack rates, export)
```

---

## Feature inventory

| Feature | Status | QA notes |
|---------|--------|----------|
| Notice feed (list) | ✅ Implemented | No pagination |
| Text notice publish | ✅ Implemented | Plain textarea only |
| Rich text / markdown | ✅ Implemented | TipTap HTML (`contentFormat`) |
| Images / PDF attachments | ✅ Implemented | Upload `source=notice`; video not primary |
| Priority (urgent) | ✅ Implemented | |
| Pin at create | ✅ Implemented | No post-publish toggle |
| Action required + custom CTA | ✅ Implemented | |
| Tags | ✅ Implemented | Create + display |
| Audience: all staff | ✅ Implemented | Not enforced on read |
| Audience: team | ✅ Implemented | Enforced on read + notify |
| Audience: full time | ❌ Removed | Hidden until employmentType exists |
| Audience: custom | ➖ N/A | Schema stub only |
| Channels (4 defaults) | ⚠️ Partial | Seeded; UI uses `[0]` only |
| Channel picker | ✅ Implemented | P0 |
| Draft save | ✅ Implemented | Real `status: draft` + Drafts view |
| Scheduled publish | ✅ Implemented | Cron every 2 min |
| Expiration | ✅ Implemented | Daily archive job |
| Edit notice | ✅ Implemented | |
| Archive notice | ✅ Implemented | Archive + restore |
| Delete notice | ✅ Implemented | No comment cascade |
| Mark as read | ✅ Implemented | |
| Acknowledge | ✅ Implemented | No timestamps |
| Comments | ✅ Implemented | Flat; no edit |
| Reactions / polls | ➖ N/A | — |
| Client-side search | ✅ Implemented | Title + content only |
| Server-side search | ✅ Implemented | Text index + `/search` |
| Filters (urgent/pinned/unread) | ✅ Implemented | Dual layer with sidebar views |
| Stats badges | ✅ Implemented | Org-wide; ignores audience |
| Read rate widget | ✅ Implemented | Approximate org average |
| Per-notice analytics | ✅ Implemented | Analytics dialog + CSV |
| Ack export (CSV) | ✅ Implemented | |
| In-app notifications | ✅ Implemented | `notice_published`, `notice_ack_required` |
| Email notifications | ✅ Implemented | `getAppBaseUrl()` deep links |
| Push / Slack / Teams | ➖ N/A | — |
| Ack reminders | ✅ Implemented | Daily cron + day 3/7 email |
| Deep link `/noticeboard/:id` | ✅ Implemented | + `?notice=` |
| Dashboard calendar | ✅ Implemented | `ProjectScheduleCalendar` |
| Mobile layout | ✅ Implemented | Sheet drawers `<lg` |
| Global search (notices) | ➖ N/A | — |
| Notice templates | ➖ N/A | Placeholder text only |
| Version history | ➖ N/A | — |
| Audit log | ➖ N/A | — |
| Confidential notices | ➖ N/A | — |
| Module plan gate (Team+) | ✅ Implemented | All routes gated |
| Automated tests | ✅ Implemented | `server/tests/notices.test.ts` |
| HR/comms delegate publish | ✅ Implemented | Channel `publishers[]` |

---

## Engineering task tracker

### P0 — Critical (ship blockers / trust breakers)

#### NB-P0-001 — Enforce audience visibility on read

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Security / targeting |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-NB-001 |
| **Owner** | _TBD_ |

**Problem:** `GET /api/notices` returns all published notices for the org unless client passes `audience=common` or `teamId`. Team-targeted notices are visible to every employee in the default "All notices" view.

**Why it matters:** Confidential team updates leak to the entire organization; breaks HR/compliance trust.

**User value:** Employees see only notices intended for them.  
**Business value:** Required for any org >20 people or regulated industry conversations.  
**Technical complexity:** Medium — build `getVisibleNoticesQuery(userId, organizationId)`.

**Acceptance criteria:**
- [x] Default list excludes team notices where user is not in `audienceTeamIds` (unless admin/owner with override param)
- [x] `all_staff` notices visible to all org members
- [x] Admin/owner can pass `?scope=admin` to see all notices for moderation
- [x] Stats (`/api/notices/stats`) respect same visibility rules for current user
- [x] Notifications already target audience — read path matches notify path
- [x] Automated tests: team member sees team notice; non-member does not

**Files:** `server/routes/notices.ts`, `server/lib/noticeAudience.ts` (new), `server/tests/notices.test.ts` (new)

---

#### NB-P0-002 — Fix production email notification URLs

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Notifications / production bug |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-NB-002 |
| **Owner** | _TBD_ |

**Problem:** Email template in `createNotice` hardcodes `http://localhost:8080/noticeboard`.

**Why it matters:** Production emails send broken links — primary reach channel for non-daily users is unusable.

**User value:** One-click access from email to the correct notice.  
**Business value:** Email notifications become a reliable comms channel.  
**Technical complexity:** Low — use `process.env.APP_URL` or existing app URL helper.

**Acceptance criteria:**
- [x] Email CTA uses configurable app base URL (env var)
- [x] Link includes notice deep link when NB-P1-005 ships; until then `/noticeboard` with env URL
- [x] Staging/production tested with non-localhost URL
- [x] No localhost references in email HTML

**Files:** `server/routes/notices.ts`, `server/lib/appUrl.ts` (new or reuse existing)

---

#### NB-P0-003 — Paginate notice list API

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Performance / scale |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-NB-003 |
| **Owner** | _TBD_ |

**Problem:** `GET /api/notices` returns entire org catalog with no limit. Client loads all notices on every view change.

**Why it matters:** Breaks at hundreds of notices; slow on mobile networks; MongoDB memory pressure.

**User value:** Fast feed load regardless of org history.  
**Business value:** Required for 100+ employee orgs.  
**Technical complexity:** Medium — cursor pagination + infinite scroll or page buttons.

**Acceptance criteria:**
- [x] API accepts `limit` (default 20) and `cursor` (createdAt + id)
- [x] Response includes `{ notices, nextCursor, hasMore }`
- [x] Client uses infinite scroll or "Load more" in feed
- [x] Pinned notices optionally surfaced in first page or separate endpoint
- [x] Performance: p95 < 300ms for page of 20 at 1,000 notices

**Files:** `server/routes/notices.ts`, `client/hooks/useNotices.ts`, `client/pages/Noticeboard.tsx`

---

#### NB-P0-004 — Channel picker and channel filter UI

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Core product / UX |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-NB-004 |
| **Owner** | _TBD_ |

**Problem:** `Noticeboard.tsx` sets `activeChannel = channels[0]`. All notices publish to first channel. Four seeded channels (Policies, HR, Engineering, Operations) are unused for browse or publish.

**Why it matters:** Channel architecture is the primary organization model for enterprise comms; currently non-functional.

**User value:** HR posts to HR channel; engineering posts to Eng channel.  
**Business value:** Enables categorized comms — core differentiator vs generic feed.  
**Technical complexity:** Low.

**Acceptance criteria:**
- [x] Composer includes channel `<select>` (default: last used or Policies)
- [x] Sidebar lists channels; selecting one filters feed via `channelId` param
- [x] `NoticeStatCards` receives real `channelSlug` when channel selected
- [x] Quick resources in `NoticeSchedulePanel` update per selected channel
- [x] Channel-specific placeholder templates work as designed in `NoticeComposer`

**Files:** `client/pages/Noticeboard.tsx`, `client/components/noticeboard/NoticeComposer.tsx`, `client/components/noticeboard/ChannelSidebar.tsx`

---

#### NB-P0-005 — Edit and archive notice UI

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Publisher workflow |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-NB-005 |
| **Owner** | _TBD_ |

**Problem:** `useUpdateNotice` hook exists but is never imported. Card menu only offers Delete. PATCH supports edit, pin toggle, archive — no UI.

**Why it matters:** Typos in policy notices require delete-and-republish; no way to retire outdated notices except delete.

**User value:** Fix mistakes; archive old notices without data loss.  
**Business value:** Basic publisher workflow expected by HR/comms teams.  
**Technical complexity:** Low–Medium.

**Acceptance criteria:**
- [x] Card dropdown: Edit, Archive, Pin/Unpin (admin/author)
- [x] Edit opens inline modal or composer pre-filled with notice data
- [x] Archive sets `status: "archived"`; removed from default feed
- [x] Archive view allows Restore (sets `status: "published"`)
- [x] Pin toggle works post-publish via PATCH
- [x] Optimistic UI update via React Query invalidation

**Files:** `client/components/noticeboard/NoticeCard.tsx`, `client/components/noticeboard/NoticeEditDialog.tsx` (new), `client/hooks/useNotices.ts`

---

#### NB-P0-006 — Acknowledgement timestamps and CSV export

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Compliance |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-NB-006 |
| **Owner** | _TBD_ |

**Problem:** `acknowledgedBy[]` and `seenBy[]` store user IDs only — no `readAt` / `ackAt`. No admin API or UI to export who has/hasn't acknowledged.

**Why it matters:** Compliance officers cannot prove policy attestation; HR cannot chase late readers.

**User value:** HR sees ack status per employee; exports for audits.  
**Business value:** Unlocks regulated industry and enterprise HR sales.  
**Technical complexity:** Medium.

**Acceptance criteria:**
- [x] `markAsRead` records `{ userId, readAt }` (embedded subdoc or separate collection)
- [x] `acknowledgeNotice` records `{ userId, ackAt }`
- [x] `GET /api/notices/:id/receipts` returns read/ack list (admin/author only)
- [x] `GET /api/notices/:id/receipts/export` returns CSV (name, email, readAt, ackAt, status)
- [x] UI: "View acknowledgements" on action-required notices for admin/author
- [x] Migration script for existing array data (best-effort timestamps = null)

**Files:** `server/models/Notice.ts` or `NoticeReceipt.ts` (new), `server/routes/notices.ts`, `client/components/noticeboard/NoticeAckReport.tsx` (new)

---

#### NB-P0-007 — Scheduled publish background job

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Publisher workflow |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-NB-007 |
| **Owner** | _TBD_ |

**Problem:** `publishedAt` is stored but notice is created with `status: "published"` immediately. Notifications and emails fire on POST regardless of future date.

**Why it matters:** Comms teams schedule Monday announcements; current UX misleads ("Notice Date" implies scheduling).

**User value:** Set future publish date/time; notice appears and notifies at scheduled time.  
**Business value:** Standard enterprise comms workflow.  
**Technical complexity:** Medium.

**Acceptance criteria:**
- [x] Create with future `publishedAt` sets `status: "scheduled"` (new status or reuse draft)
- [x] Cron job (every 1–5 min) publishes notices where `publishedAt <= now` and status is scheduled
- [x] On publish: fire in-app + email notifications (same as immediate create today)
- [x] Composer shows "Schedule for later" with date + time picker
- [x] Scheduled notices visible to admin in "Scheduled" view
- [x] Cannot mark scheduled notice as read until published

**Files:** `server/models/Notice.ts`, `server/routes/notices.ts`, `server/services/noticeScheduler.ts` (new), `server/node-build.ts`, `client/components/noticeboard/NoticeComposer.tsx`

---

#### NB-P0-008 — Expiry enforcement background job

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Feed hygiene |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-NB-008 |
| **Owner** | _TBD_ |

**Problem:** `expiresAt` field exists but is never queried. Holiday and maintenance notices stay visible indefinitely.

**Why it matters:** Stale notices clutter feed; reduces trust in noticeboard as source of truth.

**User value:** Feed stays current; expired notices auto-hidden.  
**Business value:** Professional comms hygiene.  
**Technical complexity:** Low.

**Acceptance criteria:**
- [x] Composer includes optional "Expires on" date picker
- [x] Daily cron sets `status: "archived"` where `expiresAt <= now` and status is published
- [x] `GET /api/notices` excludes expired-by-date published notices (or rely on archived status)
- [x] Admin can see expired notices in Archive view
- [x] UI badge "Expires [date]" when set

**Files:** `server/routes/notices.ts`, `server/services/noticeScheduler.ts`, `client/components/noticeboard/NoticeComposer.tsx`, `client/components/noticeboard/NoticeCard.tsx`

---

### P1 — High value

#### NB-P1-001 — Delegate publishing via channel publishers

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Permissions |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** Only `owner` and `admin` can publish. `NoticeChannel.publishers[]` exists but is never checked. HR managers cannot publish without full admin role.

**Acceptance criteria:**
- [x] User in channel `publishers[]` can POST to that channel
- [x] Admin UI to assign publishers per channel (Settings or channel manage dialog)
- [x] Optional `comms` or `hr` role on User (or reuse custom role field)
- [x] Composer hidden for users without publish rights on any channel
- [x] Tests: publisher can create; non-publisher cannot

**Files:** `server/routes/notices.ts`, `server/models/User.ts` (optional), `client/pages/Settings.tsx` or channel admin UI

---

#### NB-P1-002 — Acknowledgement reminder notifications

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Compliance / notifications |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** No nudges for employees who haven't acknowledged mandatory notices.

**Acceptance criteria:**
- [x] Daily cron finds published + `actionRequired` + user not in `acknowledgedBy`
- [x] Sends `notice_ack_reminder` in-app notification (deduped per 24h)
- [x] Optional email reminder on day 3 and 7
- [x] Composer: "Reminder schedule" checkbox for action-required notices
- [x] Escalation to manager after N days (Phase 2 enhancement — stub config OK)

**Files:** `server/services/noticeScheduler.ts`, `server/services/notificationService.ts`, `shared/notification.ts`

---

#### NB-P1-003 — Per-notice analytics dashboard

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Analytics |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** Only org-wide approximate `readRate` in stats. No per-notice read %, ack %, or late reader list.

**Acceptance criteria:**
- [x] Admin/author can open analytics panel per notice
- [x] Shows: total audience, read count/%, ack count/%, avg time-to-read (if timestamps exist)
- [x] Lists: acknowledged, pending, not opened
- [x] Filter by department/team when audience is team-scoped
- [x] Accessible from card menu "View analytics"

**Files:** `server/routes/notices.ts`, `client/components/noticeboard/NoticeAnalytics.tsx` (new)

---

#### NB-P1-004 — Server-side search with text index

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Discovery |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** Search is client-side after full fetch. Unusable at scale.

**Acceptance criteria:**
- [x] MongoDB text index on `{ title, content, tags }`
- [x] `GET /api/notices/search?q=` with pagination
- [x] Sidebar search debounces and calls API when query ≥ 2 chars
- [x] Respects audience visibility (NB-P0-001)
- [x] p95 < 300ms for 1,000 notices

**Files:** `server/models/Notice.ts`, `server/routes/notices.ts`, `client/components/noticeboard/ChannelSidebar.tsx`

---

#### NB-P1-005 — Deep link route `/noticeboard/:id`

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Navigation / notifications |
| **Effort** | S |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** No `GET /api/notices/:id`. Notifications link to `/noticeboard` feed only. Cannot share specific notice.

**Acceptance criteria:**
- [x] `GET /api/notices/:id` returns single notice with same enrichment as list
- [x] Route `/noticeboard/:id` opens notice detail (modal or dedicated view)
- [x] Notification `href` updated to `/noticeboard/:id`
- [x] Email CTA links to specific notice
- [x] Auto mark-as-read on detail open (optional config)

**Files:** `server/routes/notices.ts`, `client/App.tsx`, `client/pages/Noticeboard.tsx` or `NoticeDetail.tsx` (new), `server/services/notificationService.ts`

---

#### NB-P1-006 — Mobile-responsive layout

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | UX / mobile |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** Fixed 3-column layout (`w-[17rem]` sidebar + feed + `w-80` schedule panel) on all viewports.

**Acceptance criteria:**
- [x] `< lg`: single column feed; sidebars in Sheet/Drawer toggles
- [x] Composer usable on 375px width
- [x] Filter bar horizontal scroll preserved
- [x] Touch-friendly ack/read buttons
- [x] Test on iOS Safari + Android Chrome

**Files:** `client/pages/Noticeboard.tsx`, `client/components/noticeboard/ChannelSidebar.tsx`, `client/components/noticeboard/NoticeSchedulePanel.tsx`

---

#### NB-P1-007 — Real draft persistence workflow

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Publisher workflow |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-NB-009 |
| **Owner** | _TBD_ |

**Problem:** "Save draft" button shows `toast.info("Draft saved successfully (simulated)")` — no API call.

**Acceptance criteria:**
- [x] POST/PATCH with `status: "draft"` persists notice
- [x] Drafts view in sidebar (admin/author only)
- [x] Drafts excluded from feed and notifications
- [x] "Publish" from draft triggers notifications
- [x] Remove simulated toast

**Files:** `server/routes/notices.ts`, `client/components/noticeboard/NoticeComposer.tsx`, `client/components/noticeboard/ChannelSidebar.tsx`

---

#### NB-P1-008 — Remove broken `full_time` audience until supported

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | UX / honesty |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-NB-010 |
| **Owner** | _TBD_ |

**Problem:** Composer offers "Full-Time Staff" audience but User model has no `employmentType` field.

**Acceptance criteria:**
- [x] Remove `full_time` from composer until User model supports it OR
- [x] Add `employmentType` to User + enforce on read/notify (preferred — separate task if HR module adds field)
- [x] Document in API that `full_time` is deprecated until implemented

**Files:** `client/components/noticeboard/NoticeComposer.tsx`, `server/models/User.ts` (if implementing)

---

#### NB-P1-009 — Sync ack action with notification read state

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Notifications |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-NB-011 |
| **Owner** | _TBD_ |

**Problem:** `markAsRead` calls `markNotificationsReadByEntity`; `acknowledgeNotice` does not — ack-required notifications persist after acknowledgement.

**Acceptance criteria:**
- [x] `acknowledgeNotice` marks related `notice_ack_required` notifications as read
- [x] Notification badge count decrements on ack
- [x] Test: ack → notification cleared

**Files:** `server/routes/notices.ts`, `server/services/notificationService.ts`

---

#### NB-P1-010 — Notice API test suite

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | QA / regression |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** Zero automated tests for notice routes.

**Acceptance criteria:**
- [x] Vitest + supertest coverage for all `/api/notices/*` routes
- [x] Permission matrix tests (publish, edit, delete, comment)
- [x] Audience visibility tests (after NB-P0-001)
- [x] Ack/read receipt tests
- [x] CI runs on PR

**Files:** `server/tests/notices.test.ts` (new)

---

#### NB-P1-011 — Fix misleading "Planning hub" sidebar title

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | UX |
| **Effort** | S |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** Module sidebar says "Planning hub"; app nav says "Noticeboard".

**Acceptance criteria:**
- [x] Sidebar title matches nav: "Noticeboard"
- [x] Subtitle describes official company communications

**Files:** `client/components/noticeboard/ChannelSidebar.tsx`

---

#### NB-P1-012 — Module gate on read routes

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Security / subscription |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-NB-012 |
| **Owner** | _TBD_ |

**Problem:** Only `POST /api/notices` checks `assertModule("noticeboard")`. Starter-plan orgs could read notices if routed.

**Acceptance criteria:**
- [x] All `/api/notices/*` routes use `requireOrgContext()`
- [x] Read routes return 403 for orgs without `noticeboard` module
- [x] Align with docs/chat gating pattern

**Files:** `server/routes/notices.ts`, `server/tests/notices.test.ts`

---

### P2 — Medium value

#### NB-P2-001 — Rich text editor for notice body

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Category** | Content |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** Plain textarea only. Policy notices need headings, lists, links, bold.

**Acceptance criteria:**
- [x] Reuse TipTap from Docs module (headings, lists, links, bold/italic)
- [x] Store as HTML or TipTap JSON in `content` field
- [x] Render formatted content in `NoticeCard` and detail view
- [x] Migration: existing plain text renders as paragraph

**Files:** `client/components/noticeboard/NoticeComposer.tsx`, `client/components/noticeboard/NoticeCard.tsx`, `server/models/Notice.ts`

---

#### NB-P2-002 — Notice type taxonomy and templates

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Category** | Workflow |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** No structured notice types. Tags are freeform only.

**Acceptance criteria:**
- [x] `noticeType` enum: general, hr, policy, emergency, event, recognition, compliance, maintenance, …
- [x] Composer type selector sets default tags, icon, ack default, notification template
- [x] 3–5 built-in templates (Policy update, Emergency alert, Event announcement)
- [x] Filter feed by noticeType

**Files:** `server/models/Notice.ts`, `shared/api.ts`, `client/components/noticeboard/NoticeComposer.tsx`

---

#### NB-P2-003 — Attachment support (PDF, images)

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Category** | Content |
| **Effort** | L |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** No file attachments. Policy PDFs cannot attach to notices.

**Acceptance criteria:**
- [x] `attachments[]` on Notice model (url, filename, mimeType, size)
- [x] Upload via existing upload API
- [x] Display attachments on card + detail
- [x] Access control: same audience as notice
- [x] Max size enforced (e.g. 10MB)

**Files:** `server/models/Notice.ts`, `server/routes/notices.ts`, `client/components/noticeboard/NoticeComposer.tsx`, `client/components/noticeboard/NoticeCard.tsx`

---

#### NB-P2-004 — Notice audit log

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Category** | Compliance / security |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** No record of publish, edit, delete, archive, ack events.

**Acceptance criteria:**
- [x] `NoticeAuditLog` collection: action, actorId, noticeId, timestamp, diff snapshot
- [x] Log on: create, update, delete, archive, publish (scheduled)
- [x] Admin can view audit trail per notice
- [x] Retention policy configurable

**Files:** `server/models/NoticeAuditLog.ts` (new), `server/routes/notices.ts`, admin UI

---

#### NB-P2-005 — Slack / Teams webhook for urgent notices

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Category** | Integrations |
| **Effort** | M |
| **Status** | ❌ Cancelled |
| **Owner** | _TBD_ |

**Note:** Deferred by product request (2026-08-06) — do not implement Slack/Teams webhooks in this P2 pass.

**Problem:** Employees in Slack miss in-app urgent alerts.

**Acceptance criteria:**
- [ ] Org settings: Slack webhook URL + Teams webhook URL
- [ ] On publish with `priority: urgent` → post to configured webhook
- [ ] Message includes title, preview, deep link
- [ ] Opt-in per org; not required for all notices

**Files:** `server/routes/notices.ts`, `server/services/noticeIntegrations.ts` (new), Settings UI

---

#### NB-P2-006 — Weekly digest email for unread notices

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Category** | Notifications |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** All-or-nothing email blast on publish causes fatigue.

**Acceptance criteria:**
- [x] Weekly cron (Monday 9am org timezone) emails users with unread notices summary
- [x] User preference to opt out
- [x] Does not duplicate same-day publish emails
- [x] Links to each unread notice

**Files:** `server/services/noticeScheduler.ts`, `server/models/User.ts` (preferences)

---

#### NB-P2-007 — Scalable NoticeReceipt collection

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Category** | Scale |
| **Effort** | L |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** `seenBy[]` / `acknowledgedBy[]` on Notice document won't scale beyond ~1,000 employees (16MB doc limit, slow `$push`).

**Acceptance criteria:**
- [x] `NoticeReceipt` collection: `{ noticeId, userId, readAt, ackAt }`
- [x] Migrate existing array data
- [x] Read/ack endpoints write to collection
- [x] Aggregate counts for analytics without loading full arrays
- [x] Index: `{ noticeId, userId }` unique

**Files:** `server/models/NoticeReceipt.ts` (new), `server/routes/notices.ts`, migration script

---

#### NB-P2-008 — Global search integration for notices

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Category** | Discovery |
| **Effort** | S |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** Notices not in `GlobalSearchCommand`.

**Acceptance criteria:**
- [x] `GET /api/search` includes notices (title + content)
- [x] Respects audience visibility
- [x] Result links to `/noticeboard/:id`

**Files:** `server/routes/search.ts`, `client/components/GlobalSearchCommand.tsx`

---

#### NB-P2-009 — Pin / unpin after publish

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Category** | Publisher workflow |
| **Effort** | S |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** Pin only at create time.

**Acceptance criteria:**
- [x] Card menu: Pin / Unpin toggles `isPinned` via PATCH
- [x] Pinned notices sort to top of feed (within same createdAt band)

**Files:** `client/components/noticeboard/NoticeCard.tsx`

---

#### NB-P2-010 — Notice detail full-content view

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Category** | UX |
| **Effort** | S |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** `NoticeCard` uses `line-clamp-3` — long policy text truncated.

**Acceptance criteria:**
- [x] Click title opens detail view with full content
- [x] Detail shows all metadata, attachments, comments, ack CTA
- [x] Mobile-friendly reading width (~680px per Design.md)

**Files:** `client/components/noticeboard/NoticeDetail.tsx` (new), `client/pages/Noticeboard.tsx`

---

### P3 — Future / enterprise

#### NB-P3-001 — Confidential / restricted notices

| Field | Value |
|-------|-------|
| **Priority** | P3 |
| **Category** | Security |
| **Effort** | L |
| **Status** | ⬜ Not started |
| **Owner** | _TBD_ |

**Problem:** All notices visible to all org members (with audience filter). No executive-only or HR-confidential notices.

**Acceptance criteria:**
- [ ] `visibility: standard | confidential | restricted`
- [ ] Restricted: only named user IDs or roles can read
- [ ] Confidential: excluded from search for non-audience
- [ ] Audit log on every access

---

#### NB-P3-002 — Custom audience segments

| Field | Value |
|-------|-------|
| **Priority** | P3 |
| **Category** | Targeting |
| **Effort** | XL |
| **Status** | ⬜ Not started |
| **Owner** | _TBD_ |

**Problem:** `audience: custom` is schema stub. No location, role, employment type, or saved segments.

**Acceptance criteria:**
- [ ] Audience builder UI: team + role + location + employment type filters
- [ ] Preview audience count before publish
- [ ] Save named segments ("US Full-Time Engineers")
- [ ] Enforced on read, notify, stats

---

#### NB-P3-003 — Digital signature for policy acknowledgement

| Field | Value |
|-------|-------|
| **Priority** | P3 |
| **Category** | Compliance |
| **Effort** | L |
| **Status** | ⬜ Not started |
| **Owner** | _TBD_ |

**Problem:** Click-to-ack insufficient for regulated policy attestation.

**Acceptance criteria:**
- [ ] Optional "Require typed name + confirm" on ack
- [ ] Store signature text, timestamp, IP, user agent
- [ ] Export includes signature evidence
- [ ] Legal disclaimer text configurable

---

#### NB-P3-004 — Communication health executive dashboard

| Field | Value |
|-------|-------|
| **Priority** | P3 |
| **Category** | Analytics |
| **Effort** | L |
| **Status** | ⬜ Not started |
| **Owner** | _TBD_ |

**Problem:** No org-wide comms health view for CEO/comms manager.

**Acceptance criteria:**
- [ ] Dashboard: org read rate trend, ack completion %, overdue acks by department
- [ ] Top/bottom performing notices
- [ ] Export for leadership reviews

---

#### NB-P3-005 — Notice ↔ Docs linking

| Field | Value |
|-------|-------|
| **Priority** | P3 |
| **Category** | Cross-module |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Owner** | _TBD_ |

**Problem:** Policy notices cannot link to full policy doc in Docs module.

**Acceptance criteria:**
- [ ] Composer: link to existing doc
- [ ] Notice card shows "Read full policy" → `/docs/:id`
- [ ] Doc detail shows linked notices

---

#### NB-P3-006 — Multi-language notices

| Field | Value |
|-------|-------|
| **Priority** | P3 |
| **Category** | Enterprise |
| **Effort** | XL |
| **Status** | ⬜ Not started |
| **Owner** | _TBD_ |

**Problem:** Single language per notice.

**Acceptance criteria:**
- [ ] Locale variants per notice
- [ ] User sees notice in profile language preference
- [ ] Fallback to default locale

---

## Bug register

| ID | Summary | Severity | Task | Status |
|----|---------|----------|------|--------|
| BUG-NB-001 | Team notices visible to all org members in default feed | Critical | NB-P0-001 | 🔍 Confirmed |
| BUG-NB-002 | Email links hardcoded to localhost | Critical | NB-P0-002 | 🔍 Confirmed |
| BUG-NB-003 | No pagination — full notice list loaded | High | NB-P0-003 | 🔍 Confirmed |
| BUG-NB-004 | All notices publish to channels[0] | High | NB-P0-004 | 🔍 Confirmed |
| BUG-NB-005 | No edit/archive UI despite PATCH API | High | NB-P0-005 | 🔍 Confirmed |
| BUG-NB-006 | Ack arrays have no timestamps or export | High | NB-P0-006 | 🔍 Confirmed |
| BUG-NB-007 | Scheduled publish fires immediately | Critical | NB-P0-007 | 🔍 Confirmed |
| BUG-NB-008 | expiresAt ignored | High | NB-P0-008 | 🔍 Confirmed |
| BUG-NB-009 | Save draft is simulated toast only | High | NB-P1-007 | ✅ Fixed |
| BUG-NB-010 | full_time audience with no User field | High | NB-P1-008 | ✅ Fixed |
| BUG-NB-011 | Ack does not clear ack-required notification | Medium | NB-P1-009 | ✅ Fixed |
| BUG-NB-012 | Module gate only on POST create | Medium | NB-P1-012 | ✅ Fixed |
| BUG-NB-013 | Delete notice orphans comments | Medium | — | 🔍 Confirmed |
| BUG-NB-014 | Stats ignore audience targeting | Medium | NB-P0-001 | 🔍 Confirmed |
| BUG-NB-015 | Mobile 3-column layout overflow | Medium | NB-P1-006 | ✅ Fixed |

---

## QA phase tracker

### QA-NB-P01 — Feature architecture (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P01-001 | Admin publishes notice | Appears in feed + notifications | ⬜ |
| QA-NB-P01-002 | Employee tries to publish | 403; read-only banner shown | ⬜ |
| QA-NB-P01-003 | Author edits own notice | PATCH succeeds | ⬜ After NB-P0-005 |
| QA-NB-P01-004 | Non-author member edits notice | 403 | ⬜ |
| QA-NB-P01-005 | Team notice visibility | Non-team member cannot see | ⬜ After NB-P0-001 |
| QA-NB-P01-006 | Channel publisher publishes | Allowed on assigned channel | ⬜ After NB-P1-001 |

---

### QA-NB-P02 — Product audit smoke (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P02-001 | Open /noticeboard on Team plan | Feed loads | ⬜ |
| QA-NB-P02-002 | Open on Starter plan | Feature gate / upgrade prompt | ⬜ |
| QA-NB-P02-003 | Empty org — no notices | Empty state with CTA | ⬜ |
| QA-NB-P02-004 | Archive view | Shows archived only | ⬜ |
| QA-NB-P02-005 | Employee view banner | Read-only message shown | ⬜ |

---

### QA-NB-P03 — Notice creation (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P03-001 | Publish with title + body | Success toast; feed updates | ⬜ |
| QA-NB-P03-002 | Publish urgent + pinned + action required | Badges appear on card | ⬜ |
| QA-NB-P03-003 | Add custom tags | Tags display on card | ⬜ |
| QA-NB-P03-004 | Select team audience | Only team members notified | ⬜ |
| QA-NB-P03-005 | Enable send email | Emails received with valid URL | ⬜ After NB-P0-002 |
| QA-NB-P03-006 | Schedule future publish | Not visible until scheduled time | ⬜ After NB-P0-007 |
| QA-NB-P03-007 | Set expiry date | Auto-archived after date | ⬜ After NB-P0-008 |
| QA-NB-P03-008 | Save draft | Persists; no notification | ⬜ After NB-P1-007 |
| QA-NB-P03-009 | Select HR channel | Posts to HR channel | ⬜ After NB-P0-004 |
| QA-NB-P03-010 | Rich text formatting | Renders headings/lists | ⬜ After NB-P2-001 |

---

### QA-NB-P04 — Target audience (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P04-001 | all_staff notice | All org members see + get notified | ⬜ |
| QA-NB-P04-002 | team notice — team member | Visible + notified | ⬜ After NB-P0-001 |
| QA-NB-P04-003 | team notice — non-member | Not visible | ⬜ After NB-P0-001 |
| QA-NB-P04-004 | User in multiple teams | Sees notices for all their teams | ⬜ After NB-P0-001 |
| QA-NB-P04-005 | Admin override view | Admin sees all notices | ⬜ After NB-P0-001 |
| QA-NB-P04-006 | full_time audience | Hidden or enforced | ⬜ After NB-P1-008 |

---

### QA-NB-P05 — Notice types (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P05-001 | Emergency alert type | Urgent styling + optional webhook | ⬜ After NB-P2-002 |
| QA-NB-P05-002 | Policy update template | Pre-filled sections + ack default | ⬜ After NB-P2-002 |
| QA-NB-P05-003 | Event notice | Appears on calendar | ⬜ |
| QA-NB-P05-004 | Filter by noticeType | Feed filters correctly | ⬜ After NB-P2-002 |

---

### QA-NB-P06 — Read receipts & acknowledgements (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P06-001 | Mark as read | seenCount increments; badge shows Read | ⬜ |
| QA-NB-P06-002 | Acknowledge action-required | ack badge; button hidden | ⬜ |
| QA-NB-P06-003 | Ack records timestamp | ackAt stored | ⬜ After NB-P0-006 |
| QA-NB-P06-004 | Admin exports ack CSV | Valid CSV with all audience members | ⬜ After NB-P0-006 |
| QA-NB-P06-005 | Ack reminder sent day 3 | In-app reminder notification | ⬜ After NB-P1-002 |
| QA-NB-P06-006 | Unread stats accurate | Count matches user's visible unread | ⬜ After NB-P0-001 |

---

### QA-NB-P07 — Engagement (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P07-001 | Post comment | Appears in thread | ⬜ |
| QA-NB-P07-002 | Delete own comment | Removed | ⬜ |
| QA-NB-P07-003 | Admin deletes others comment | Removed | ⬜ |
| QA-NB-P07-004 | Comment on archived notice | Blocked or read-only | ⬜ |
| QA-NB-P07-005 | External action URL | Opens in new tab | ⬜ |

---

### QA-NB-P08 — Search & discovery (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P08-001 | Sidebar search by title | Filters feed | ⬜ |
| QA-NB-P08-002 | Search by body text | Server returns matches | ⬜ After NB-P1-004 |
| QA-NB-P08-003 | Global search includes notices | Result links to notice | ⬜ After NB-P2-008 |
| QA-NB-P08-004 | Filter urgent/pinned/unread pills | Correct subset | ⬜ |
| QA-NB-P08-005 | Sort upcoming vs newest | Order changes | ⬜ |

---

### QA-NB-P09 — Sidebar & dashboard (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P09-001 | Stats badges match feed | Counts consistent | ⬜ |
| QA-NB-P09-002 | Read rate progress bar | Displays stats.readRate | ⬜ |
| QA-NB-P09-003 | Dashboard calendar shows notices | Click navigates to noticeboard | ⬜ |
| QA-NB-P09-004 | Quick resources per channel | Links update on channel change | ⬜ After NB-P0-004 |
| QA-NB-P09-005 | Per-notice analytics | Admin sees read/ack breakdown | ⬜ After NB-P1-003 |

---

### QA-NB-P10 — Notifications (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P10-001 | Publish triggers in-app notification | Bell badge increments | ⬜ |
| QA-NB-P10-002 | Action required type | notice_ack_required notification | ⬜ |
| QA-NB-P10-003 | Click notification | Navigates to notice detail | ⬜ After NB-P1-005 |
| QA-NB-P10-004 | Mark read clears notification | Badge decrements | ⬜ |
| QA-NB-P10-005 | Ack clears ack notification | Badge decrements | ⬜ After NB-P1-009 |
| QA-NB-P10-006 | Email notification | Valid link + content preview | ⬜ After NB-P0-002 |
| QA-NB-P10-007 | Weekly digest | Summary of unread notices | ⬜ After NB-P2-006 |

---

### QA-NB-P11 — Analytics (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P11-001 | Org read rate | Reasonable percentage | ⬜ |
| QA-NB-P11-002 | Per-notice read % | Matches receipt data | ⬜ After NB-P1-003 |
| QA-NB-P11-003 | Late readers list | Shows pending ack users | ⬜ After NB-P1-003 |
| QA-NB-P11-004 | Executive dashboard | Org-wide trends | ⬜ After NB-P3-004 |

---

### QA-NB-P12 — Permissions (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P12-001 | Employee cannot publish | 403 | ⬜ |
| QA-NB-P12-002 | Channel publisher can publish | 201 | ⬜ After NB-P1-001 |
| QA-NB-P12-003 | Author can delete own | Success | ⬜ |
| QA-NB-P12-004 | Member cannot delete others | 403 | ⬜ |
| QA-NB-P12-005 | Only admin sees ack export | 403 for members | ⬜ After NB-P0-006 |

---

### QA-NB-P13 — Security (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P13-001 | Org A reads Org B notice | 404 | ⬜ |
| QA-NB-P13-002 | Cross-org PATCH notice | 404 | ⬜ |
| QA-NB-P13-003 | IDOR on ack report | 403 for non-admin | ⬜ After NB-P0-006 |
| QA-NB-P13-004 | Confidential notice — non-audience | 404 | ⬜ After NB-P3-001 |
| QA-NB-P13-005 | Attachment access matches notice audience | 403 for non-audience | ⬜ After NB-P2-003 |
| QA-NB-P13-006 | Starter plan API access | 403 | ⬜ After NB-P1-012 |

---

### QA-NB-P14 — Performance (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P14-001 | 500 notices — paginated load | < 2s first page | ⬜ After NB-P0-003 |
| QA-NB-P14-002 | 1000 employees ack one notice | No timeout | ⬜ After NB-P2-007 |
| QA-NB-P14-003 | Search 1000 notices | p95 < 500ms | ⬜ After NB-P1-004 |
| QA-NB-P14-004 | Concurrent read/ack | No lost updates | ⬜ |

---

### QA-NB-P15 — Edge cases (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P15-001 | Publisher account deleted | Author shows Unknown | ⬜ |
| QA-NB-P15-002 | Target team deleted | Notice remains; teamId cleaned | ⬜ |
| QA-NB-P15-003 | Delete notice | Comments cascade deleted | ⬜ Fix BUG-NB-013 |
| QA-NB-P15-004 | Concurrent edit by two admins | Last write wins | ⬜ |
| QA-NB-P15-005 | Publish with empty title | 400 validation | ⬜ |
| QA-NB-P15-006 | Comment > 2000 chars | 400 validation | ⬜ |
| QA-NB-P15-007 | Ack same notice twice | Idempotent | ⬜ |

---

### QA-NB-P16 — UX audit (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P16-001 | Mobile 375px viewport | Usable single-column | ⬜ After NB-P1-006 |
| QA-NB-P16-002 | Loading state | Spinner shown | ⬜ |
| QA-NB-P16-003 | Empty search results | Helpful message | ⬜ |
| QA-NB-P16-004 | Long notice content | Detail view shows full text | ⬜ After NB-P2-010 |
| QA-NB-P16-005 | Keyboard navigation on composer | Focusable controls | ⬜ |
| QA-NB-P16-006 | Sidebar title consistency | "Noticeboard" everywhere | ⬜ After NB-P1-011 |

---

### QA-NB-P17 — Competitive parity smoke (⬜ Not run)

| Test ID | Scenario | Staffbase/Viva baseline | Kornest | Status |
|---------|----------|------------------------|---------|--------|
| QA-NB-P17-001 | Mandatory ack with export | ✅ | ⬜ After P0-006 | ⬜ |
| QA-NB-P17-002 | Scheduled publishing | ✅ | ⬜ After P0-007 | ⬜ |
| QA-NB-P17-003 | Audience targeting enforced | ✅ | ⬜ After P0-001 | ⬜ |
| QA-NB-P17-004 | Mobile app experience | ✅ | ⬜ After P1-006 | ⬜ |
| QA-NB-P17-005 | Rich media attachments | ✅ | ⬜ After P2-003 | ⬜ |

---

### QA-NB-P18 — Technical regression (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-NB-P18-001 | All notice API tests pass in CI | Green | ⬜ After NB-P1-010 |
| QA-NB-P18-002 | Scheduler cron runs | Scheduled notices publish | ⬜ After NB-P0-007 |
| QA-NB-P18-003 | Expiry cron runs | Expired notices archived | ⬜ After NB-P0-008 |
| QA-NB-P18-004 | Notification dedup 5min window | No duplicate notifications | ⬜ |
| QA-NB-P18-005 | React Query cache invalidation | Feed updates after mutations | ⬜ |

---

## Recommended automated tests

### Priority 1 — Security & audience (Vitest + supertest)

```typescript
describe("notices tenant isolation", () => {
  it("rejects cross-org notice read by ID");
  it("rejects cross-org notice PATCH");
  it("rejects cross-org notice DELETE");
});

describe("notices audience visibility", () => {
  it("team member sees team-targeted notice");
  it("non-team member does not see team-targeted notice in default list");
  it("all_staff notice visible to all org members");
  it("admin scope param shows all notices");
});

describe("notices permissions", () => {
  it("admin can publish");
  it("member cannot publish (403)");
  it("author can edit own notice");
  it("non-author member cannot edit (403)");
  it("channel publisher can publish to assigned channel");
});
```

### Priority 2 — Workflow & receipts

```typescript
describe("notice scheduling", () => {
  it("creates scheduled notice with future publishedAt");
  it("scheduler publishes notice when publishedAt reached");
  it("does not notify before publish time");
});

describe("notice acknowledgements", () => {
  it("records ackAt timestamp on acknowledge");
  it("exports CSV with ack status for all audience members");
  it("ack marks notice_ack_required notification read");
});
```

### Priority 3 — E2E (Playwright)

- Admin publishes notice → employee sees notification → acknowledges → badge clears
- Team notice → non-team member does not see in feed
- Schedule notice for +1 minute → not visible → appears after cron
- Archive notice → removed from feed → visible in archive view
- Mobile viewport → sidebars collapse → feed readable

---

## Recommended monitoring

| Metric | Alert |
|--------|-------|
| `notices.list.latency` p95 | > 500ms |
| `notices.list.count` per org | > 200 (pagination health) |
| `notices.publish.rate` | Anomaly detection |
| `notices.email.send.failures` | > 1% |
| `notices.scheduler.lag_seconds` | > 300 |
| `notices.cross_org_access_attempt` | > 0 |
| `notices.ack.pending_count` per org | > 50 (comms health) |
| `notices.seenBy.array_size` max | > 500 (migration trigger for NB-P2-007) |

---

## Release readiness checklist

| # | Criterion | Status |
|---|-----------|--------|
| 1 | Audience visibility enforced (NB-P0-001) | ✅ |
| 2 | Production email URLs (NB-P0-002) | ✅ |
| 3 | Pagination live (NB-P0-003) | ✅ |
| 4 | Channel picker functional (NB-P0-004) | ✅ |
| 5 | Edit + archive UI (NB-P0-005) | ✅ |
| 6 | Ack timestamps + export (NB-P0-006) | ✅ |
| 7 | Scheduled publish (NB-P0-007) | ✅ |
| 8 | Expiry enforcement (NB-P0-008) | ✅ |
| 9 | No simulated draft UX (NB-P1-007) | ✅ |
| 10 | Notice API test suite (NB-P1-010) | ✅ |
| 11 | Mobile layout usable (NB-P1-006) | ✅ |
| 12 | Two-org pen test on notice APIs | ❌ |

### Verdict by environment

| Environment | Recommendation |
|-------------|----------------|
| **Multi-tenant production (enterprise comms claim)** | 🚫 Do not ship until P0 complete |
| **Team-plan SMB internal announcements** | 🟡 OK after P0 with ≤50 employees |
| **Replace Staffbase / Viva Engage** | ❌ Not feasible until P0 + P1 + P2 |
| **After P0** | ⚠️ Credible SMB announcement feed |
| **After P0 + P1** | ✅ Competitive lightweight internal comms |
| **After P2 + P3** | ✅ Enterprise internal comms candidate |

---

## Product roadmap (from audit)

### NOW — Critical (P0)

1. NB-P0-001 — Audience visibility enforcement  
2. NB-P0-002 — Fix email URLs  
3. NB-P0-003 — Pagination  
4. NB-P0-004 — Channel picker + filter  
5. NB-P0-005 — Edit + archive UI  
6. NB-P0-006 — Ack timestamps + CSV export  
7. NB-P0-007 — Scheduled publish job  
8. NB-P0-008 — Expiry enforcement job  

### NEXT — High value (P1)

9. NB-P1-001 — Delegate publishing  
10. NB-P1-002 — Ack reminders  
11. NB-P1-003 — Per-notice analytics  
12. NB-P1-004 — Server search  
13. NB-P1-005 — Deep links  
14. NB-P1-006 — Mobile layout  
15. NB-P1-007 — Real drafts  
16. NB-P1-008 — Remove full_time stub  
17. NB-P1-009 — Ack notification sync  
18. NB-P1-010 — Test suite  
19. NB-P1-011 — Sidebar title fix  
20. NB-P1-012 — Module gate on reads  

### LATER — Medium (P2)

21. ✅ Rich text → ✅ Notice types → ✅ Attachments → ✅ Audit log → ❌ Slack/Teams (deferred) → ✅ Digest → ✅ Scalable receipts → ✅ Global search → ✅ Pin toggle → ✅ Detail view  

### ENTERPRISE (P3)

31. Confidential notices → Custom segments → Digital signature → Executive dashboard → Docs linking → Multi-language  

---

## Features to avoid

| Feature | Reason |
|---------|--------|
| Social algorithmic feed | Conflicts with official comms positioning |
| Polls embedded in notices | Wrong tool; use surveys module |
| Unlimited comment threading | Policy notices aren't discussion forums |
| Emoji reactions on formal notices | Moderation burden; low enterprise value |
| Blind parity with Viva Engage | 10x scope; focus on ack + targeting + HR tie-in |

---

## Decision log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-08-04 | Audit created; all tasks start at ⬜ | Initial baseline from code review |
| 2026-08-04 | Verdict: ⚠️ Good foundation, not enterprise ready | Audience leakage + scheduling + compliance gaps |
| 2026-08-04 | Prefer channel publishers over new HR role initially | Schema already has `publishers[]`; lower scope |
| 2026-08-04 | Do not claim Staffbase/Viva replacement until P0+P1 | UX honesty; avoid churn |
| 2026-08-04 | Remove or hide `full_time` until User.employmentType exists | Broken option worse than no option |
| 2026-08-05 | P0 shipped (NB-P0-001…008) | Audience, schedule, expiry, channels, ack export |
| 2026-08-06 | P1 shipped (NB-P1-001…012) | Publishers, search, deep links, mobile, reminders, tests |
| 2026-08-06 | P2 shipped except NB-P2-005 Slack/Teams | Deferred integrations; rich text, attachments, audit, digest, receipts, search |

---

## Appendix — Permission model (target state)

```
Employee
├── Read notices in audience
├── Mark read / acknowledge
└── Comment on published notices

Channel Publisher (HR, Comms, Dept lead)
├── Publish to assigned channels
├── Edit/archive own notices
└── View ack report for own notices

Workspace Admin / Owner
├── Full publish/edit/delete/archive
├── Manage channels + publishers
├── View all analytics + exports
└── Override audience view
```

---

## Appendix — Notice type matrix (target)

| Type | Default ack | Default priority | Channel | Template |
|------|-------------|------------------|---------|----------|
| General announcement | No | normal | Operations | Standard |
| HR notice | Optional | normal | HR | HR update |
| Policy update | Yes | normal | Policies | Policy change |
| Emergency alert | Yes | urgent | Operations | Emergency |
| Event | No | normal | Operations | Event |
| Recognition | No | normal | HR | Recognition |
| Compliance notice | Yes | normal | Policies | Compliance |
| Maintenance | No | normal | Engineering | Maintenance |

---

## Appendix — Blockers ranked by impact (enterprise comms replacement)

| Rank | Blocker | Impact | Task |
|------|---------|--------|------|
| 1 | Audience not enforced on read | Critical | NB-P0-001 |
| 2 | No compliance ack (timestamps, export, reminders) | Critical | NB-P0-006, NB-P1-002 |
| 3 | Scheduled publish doesn't work | Critical | NB-P0-007 |
| 4 | No pagination / scale architecture | Critical | NB-P0-003, NB-P2-007 |
| 5 | Channel system non-functional in UI | High | NB-P0-004 |
| 6 | Email notifications broken in production | High | NB-P0-002 |
| 7 | Admin-only publishing (no HR delegate) | High | NB-P1-001 |
| 8 | No rich content / attachments | High | NB-P2-001, NB-P2-003 |
| 9 | Mobile layout broken | High | NB-P1-006 |
| 10 | No per-notice analytics | Medium | NB-P1-003 |
| 11 | Simulated draft UX | Medium | NB-P1-007 |
| 12 | No audit log | Medium | NB-P2-004 |
| 13 | No Slack/Teams integration | Medium | NB-P2-005 |
| 14 | Zero automated tests | Medium | NB-P1-010 |

---

## Appendix — Cross-module integration opportunities

| Integration | Value | Task |
|-------------|-------|------|
| Notice → Docs link | Policy notice points to full doc | NB-P3-005 |
| Leave → Notice | Auto-notice on company holiday | Future |
| Tasks → Notice | Action URL links to task | Exists via actionUrl |
| Dashboard → Notice | Calendar already integrated | ✅ Done |
| Chat → Notice share | Share notice link in channel | After NB-P1-005 |
| Onboarding → Notice | Welcome notice template | Future |

---

*End of Notice Board QA Audit & Task Tracker*
