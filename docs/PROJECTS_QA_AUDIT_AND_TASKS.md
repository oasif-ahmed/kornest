# Kornest — Projects: QA Audit & Task Tracker

**Created:** 2026-07-27  
**Last updated:** 2026-07-28  
**Scope:** Projects feature (`/projects`, `/projects/:id`) — portfolio list, detail hub, task linkage, docs, milestones, health/progress  
**Auditors:** Product / UX / QA / technical audit (static code review)  
**Related:** [ORGANIZATION_AND_PROJECT_IDEAS.md](./ORGANIZATION_AND_PROJECT_IDEAS.md), [PRODUCT_STRATEGY_AUDIT_TASKS.md](./PRODUCT_STRATEGY_AUDIT_TASKS.md)

---

## How to use this document

1. **Review [Release readiness](#release-readiness)** before shipping Projects changes.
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
| `PROJ-P0-###` | `PROJ-P0-001` | Engineering fix / security task |
| `QA-P##-###` | `QA-P05-001` | QA test case |
| `BUG-PROJ-###` | `BUG-PROJ-003` | Defect register entry |

---

## Progress summary

| Category | Total | Done | In progress | Not started |
|----------|-------|------|-------------|-------------|
| **P0 — Critical fixes** | 7 | 7 | 0 | 0 |
| **P1 — High fixes** | 12 | 11 | 0 | 1 |
| **P2 — Medium fixes** | 10 | 0 | 0 | 10 |
| **P3 — Future / product** | 8 | 0 | 0 | 8 |
| **QA phases (1–12)** | 12 | 1 | 0 | 11 |
| **Total engineering tasks** | **37** | **18** | **0** | **19** |

### Ship recommendation

| Verdict | Status |
|---------|--------|
| **🚫 DO NOT POSITION AS COMMAND CENTER** | Progress/stats are stale; detail page does not surface work |
| **🚫 SECURITY GAP** | ~~PROJ-P0-001 done~~ — remaining P0 tasks open |
| **After P0 fixes** | ⚠️ Safe for basic portfolio tracking with honest UI |
| **After P0 + P1** | ✅ Projects can serve as integration hub |

### Strategic verdict

| Option | Decision |
|--------|----------|
| Keep as-is | ❌ No — misleading progress and disconnected workflows |
| Improve incrementally | ✅ Yes — preferred delivery approach |
| Partially redesign | ✅ Yes — detail page becomes integration hub |
| Complete redesign | ❌ No — preserve routes, docs linking, visual language |

---

## Executive summary

Kornest Projects is a **visually polished portfolio layer** that **does not yet function as a command center**. The UI promises pipeline visibility, progress, and task stats, but **`project.stats` and `project.progress` are never updated from tasks** — they remain at defaults unless manually patched (progress is not even editable in the UI).

The strongest cross-module integration is **Docs linking** (bidirectional via `linkedItems`). Tasks support optional `projectId`, but the project detail page **does not list tasks**, global search **excludes projects**, and **Reports / Chat / Meetings have no project dimension**.

There are **critical API auth gaps** on project routes compared to tasks/sprints (weaker than `featureGate`, potential unauthenticated list leak).

### Key confirmed issues (code review)

| Issue | Severity | Verified |
|-------|----------|----------|
| `GET /api/projects` without auth can return all orgs' data | Critical | 🔍 Code |
| Progress/stats never computed from tasks | Critical | 🔍 Code |
| Decorative bar chart on detail (fake analytics) | High | 🔍 Code |
| Filter button on list has no handler | High | ✅ Fixed (PROJ-P0-005) |
| TeamDetail shows hardcoded mock projects | High | ✅ Fixed (PROJ-P0-007) |
| Dead UI controls (Share, card menu, add member) | Medium | 🔍 Code |
| Global search excludes projects | Medium | 🔍 Code |

---

## Architecture reference

### Relationship model (actual)

```
Organization
├── Project (portfolio metadata, members[], milestones, stale stats)
│     ├── Tasks ── optional projectId (one-way FK, no rollup)
│     └── Docs ── linkedItems (bidirectional) ✅
├── Sprint ── no projectId (indirect via tasks only)
├── Team ── no projectId (members copied at create only)
├── Chat ── no project link
├── Meetings ── no project link
└── Reports ── no project filter
```

### Stack

| Layer | Location | Notes |
|-------|----------|-------|
| List page | `client/pages/Projects.tsx` | Inline cards, create dialog, metrics strip |
| Detail page | `client/pages/ProjectDetail.tsx` | Progress, milestones, docs, team |
| Edit modal | `client/components/projects/ProjectModal.tsx` | Status, metadata, due date |
| Milestone modal | `client/components/projects/MilestoneModal.tsx` | Embedded milestone CRUD |
| Hooks | `client/hooks/useProjects.ts` | React Query; delete hook unused |
| Model | `server/models/Project.ts` | No indexes; `statusColor` in DB |
| API | `server/routes/projects.ts` | CRUD + milestones; weak auth |
| Task link | `server/models/Task.ts` | `projectId` optional |
| Shared types | `shared/api.ts` | `Project`, `ProjectCreateRequest` |
| Search | `shared/search.ts` | Projects **not** included |
| Routes | `client/App.tsx` | `/projects`, `/projects/:id` |

### REST endpoints

| Method | Endpoint | Auth | Module gate |
|--------|----------|------|-------------|
| GET | `/api/projects` | `x-user-id` optional | No |
| GET | `/api/projects/:id` | `x-user-id` optional | No |
| POST | `/api/projects` | `x-user-id` (401 if missing) | No |
| PATCH | `/api/projects/:id` | `x-user-id` optional | No |
| DELETE | `/api/projects/:id` | `x-user-id` optional | No |
| POST | `/api/projects/:id/milestones` | `x-user-id` optional | No |
| PATCH | `/api/projects/:id/milestones/:milestoneId` | `x-user-id` optional | No |
| DELETE | `/api/projects/:id/milestones/:milestoneId` | `x-user-id` optional | No |

**Missing endpoints:** `GET /api/projects/:id/tasks`, list filter/pagination, stats refresh, archive.

### Data model — Project (`server/models/Project.ts`)

| Field | Type | Notes |
|-------|------|-------|
| `title` | String | Required |
| `description` | String | Default `""` |
| `status` | String | Default `"On Track"` — free string, manual |
| `statusColor` | String | Tailwind class stored in DB — anti-pattern |
| `progress` | Number | Default `0` — never computed |
| `dueDate` | String | Optional; not in create flow |
| `portfolio`, `phase`, `priority`, `effort` | String | Required on create |
| `members` | `[ObjectId]` | Informational only; not enforced |
| `organizationId` | ObjectId | Required |
| `stats` | `{ total, completed, inProgress, todo }` | Initialized to 0; never updated |
| `milestones` | Embedded array | CRUD works |

**Missing fields:** `ownerId`, `lifecycleStatus`, `archivedAt`, `health`, `teamIds`.

---

## Feature inventory

| Feature | Status | QA notes |
|---------|--------|----------|
| Project list grid | ✅ Implemented | No search/filter/sort |
| Project cards | ✅ Implemented | Inline in `Projects.tsx`; not a component |
| Project detail | ✅ Partial | Missing task views, fake chart |
| Project create | ✅ Implemented | Heavy — 4 required planning fields |
| Project edit | ✅ Implemented | Inconsistent enums vs create |
| Project delete | 🟡 API only | `useDeleteProject` unused in UI |
| Archive / restore | ➖ N/A | Not implemented |
| Milestones | ✅ Implemented | No empty state |
| Linked docs | ✅ Implemented | Best integration |
| Task tagging (`projectId`) | ✅ Implemented | TaskForm, TaskDetailDialog |
| Task list on project | ➖ N/A | Stats shown but no tasks |
| Progress from tasks | ➖ N/A | Always 0 unless manual PATCH |
| Computed health | ➖ N/A | Manual status only |
| Project owner | ➖ N/A | No field |
| Member management post-create | ➖ UI placeholder | Add button dead |
| List filter | ➖ UI placeholder | Button has no handler |
| List search / sort | ➖ N/A | — |
| Global search (projects) | ➖ N/A | Excluded from `shared/search.ts` |
| Project → Tasks deep link | ➖ N/A | — |
| Project → Backlog deep link | ➖ N/A | — |
| Project → Reports filter | ➖ N/A | — |
| Chat project channel | ➖ N/A | Copy mentions "project-updates" only |
| Meeting association | ➖ N/A | — |
| Team ↔ project tab | 🟡 Broken | Tab exists; mock data on overview |
| Activity timeline | ➖ N/A | — |
| Favorites / pin | ➖ N/A | — |
| Templates | ➖ N/A | — |
| Permissions (project-level) | ➖ N/A | Org-level only |
| Duplicate project | ➖ N/A | — |
| Share project | ➖ UI placeholder | Button has no handler |
| Card overflow menu | ➖ UI placeholder | Inside `<Link>`; no handler |
| Error state on list fetch | ➖ N/A | `useProjects` error not surfaced |
| Automated tests | ➖ N/A | No project tests in `server/tests/` |

---

## Engineering task tracker

### P0 — Critical (ship blockers / trust breakers)

#### PROJ-P0-001 — Harden project API authentication

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Security / multi-tenant |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-PROJ-001 |
| **Owner** | _TBD_ |

**Problem:** `GET /api/projects` uses `filter = organizationId != null ? { organizationId } : {}` — unauthenticated requests can return **all projects across all orgs**. Write routes do not require auth consistently. Projects routes use local `getUserFromReq()` instead of `requireOrgContext()` / Bearer token pattern used elsewhere.

**Acceptance criteria:**
- [x] All `/api/projects/*` routes require authenticated org context
- [x] Never query with empty `{}` org filter
- [x] Align with `server/lib/featureGate.ts` pattern
- [x] Automated test: unauthenticated GET returns 401
- [x] Automated test: org A cannot read org B project by ID

**Fix shipped:**
- [x] All handlers use `requireOrgContext()` + `assertWriteAccess()` on writes
- [x] Project lookups scoped with `{ _id, organizationId }` via `loadProjectForOrg`
- [x] Removed local `getUserFromReq()` duplicate
- [x] `server/tests/projects.test.ts` — 8 tests (401, org scope, cross-org 404, Bearer spoof)

**Files:** `server/routes/projects.ts`, `server/lib/featureGate.ts`, `server/tests/projects.test.ts`

---

#### PROJ-P0-002 — Auto-compute project stats and progress from tasks

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Data integrity / core product |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-PROJ-002 |
| **Owner** | _TBD_ |

**Problem:** `project.stats` and `project.progress` are initialized to 0 on create and **never updated** when tasks are created, completed, moved, or deleted. Users see 0% progress and zero task counts despite linked work.

**Acceptance criteria:**
- [x] Recompute on task create, update (status/projectId), delete
- [x] Map task statuses: `done` → completed; `in-progress`/`review` → inProgress; `todo` → todo
- [x] `progress = round(completed / total * 100)` when `total > 0`
- [x] When `total === 0`, UI shows "No tasks yet" (not misleading 0%)
- [x] Task moved between projects updates both projects
- [x] Unit/integration tests for rollup logic

**Fix shipped:**
- [x] `server/services/projectStats.ts` — classify, aggregate, `recomputeProjectStats`
- [x] Hooks in `server/routes/tasks.ts`: create, update, delete, clearBacklog
- [x] Client invalidates `["projects"]` on task mutations (`useTasks.ts`)
- [x] List/detail UI: "No tasks yet" when `stats.total === 0`
- [x] `server/services/projectStats.test.ts` — 10 unit tests

**Note:** Existing projects with linked tasks backfill on next task mutation. Optional one-time backfill script not included.

**Files:** `server/services/projectStats.ts`, `server/routes/tasks.ts`, `client/hooks/useTasks.ts`, `client/pages/Projects.tsx`, `client/pages/ProjectDetail.tsx`

---

#### PROJ-P0-003 — Remove fake analytics; honest empty states on detail

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | UX / trust |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-PROJ-003 |
| **Owner** | _TBD_ |

**Problem:** Project detail "Project Progress" section renders a **decorative bar chart** with hardcoded heights (`[40, 60, 45, 70, ...]`). This looks like real analytics but is fake.

**Acceptance criteria:**
- [x] Remove hardcoded bar chart
- [x] Show task stat grid only when stats are real (after PROJ-P0-002)
- [x] Empty state: "No tasks linked yet" with CTA to create task
- [x] Do not show progress bar at 0% without explanatory empty state

**Fix shipped:**
- [x] Removed fake decorative bar chart from `ProjectDetail.tsx`
- [x] When `stats.total > 0`: real completion bar + task breakdown grid
- [x] When no tasks: `EmptyState` with "Create task" → `/tasks?projectId={id}&create=1`
- [x] `Tasks.tsx` + `TaskForm.tsx`: open create dialog with project pre-selected from URL

**Files:** `client/pages/ProjectDetail.tsx`, `client/pages/Tasks.tsx`, `client/components/tasks/TaskForm.tsx`

---

#### PROJ-P0-004 — Project task panel + deep links to Tasks / Backlog

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Integration hub |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-PROJ-004 |
| **Owner** | _TBD_ |

**Problem:** Project detail shows task counts but no tasks and no navigation to filtered Tasks/Backlog. Projects cannot function as command center.

**Acceptance criteria:**
- [x] Add "Tasks" section on detail: top N open tasks (title, status, assignee, due)
- [x] "View all tasks" → `/tasks?projectId={id}` (or equivalent filter)
- [x] "View backlog" → `/backlog?projectId={id}`
- [x] "Create task" opens TaskForm with `projectId` pre-filled
- [x] Backend: `GET /api/projects/:id/tasks?limit=10&status=open` with pagination

**Fix shipped:**
- [x] `GET /api/projects/:id/tasks` — org-scoped, `status=open|all`, limit cap 50
- [x] `useProjectTasks()` hook
- [x] Project detail **Open Tasks** panel with links + task rows → `/tasks?task=…`
- [x] Tasks + Backlog honor `?projectId=` with clearable filter chip
- [x] 3 API tests in `server/tests/projects.test.ts`

**Files:** `server/routes/projects.ts`, `server/index.ts`, `client/hooks/useProjects.ts`, `client/pages/ProjectDetail.tsx`, `client/pages/Tasks.tsx`, `client/pages/Backlog.tsx`

---

#### PROJ-P0-005 — Project list search, filter, and sort

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Discovery / usability |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-PROJ-005 |
| **Owner** | _TBD_ |

**Problem:** Filter button is visible but non-functional. No search or sort on `/projects`. Tasks and Backlog already have these controls — Projects feels incomplete at scale.

**Acceptance criteria:**
- [x] Wire Filter button OR replace with inline filter bar
- [x] Filters (MVP): status, phase, priority, overdue, my projects (member/owner)
- [x] Search by project name/description (client-side MVP OK)
- [x] Sort: recently updated (default), due date, name, progress
- [x] Filter state reflected in URL query params (optional but recommended)
- [x] Remove or implement dead Filter button

**Fix shipped:**
- [x] Inline filter bar between metrics strip and project grid
- [x] URL params: `q`, `status`, `phase`, `priority`, `mine`, `overdue`, `sort`
- [x] `client/lib/projectListFilters.ts` — filter/sort helpers + 4 unit tests
- [x] Distinct empty states: org has no projects vs filters match nothing
- [x] "Showing X of Y" count + overdue due-date highlight on cards
- [x] Removed dead header Filter button; create-modal assignee search renamed to avoid conflict

**Files:** `client/pages/Projects.tsx`, `client/lib/projectListFilters.ts`, `client/lib/projectListFilters.test.ts`

---

#### PROJ-P0-006 — Quick create project flow

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Onboarding / UX |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-PROJ-006 |
| **Owner** | _TBD_ |

**Problem:** Creating a project requires portfolio, phase, priority, and effort before save. Too heavy for first project / quick capture.

**Acceptance criteria:**
- [x] MVP create: **name required**, description optional
- [x] Planning fields default sensibly (current defaults OK) but not blocking
- [x] Optional "Add details" expand section for portfolio/phase/priority/effort/members
- [x] Due date available on create (optional)
- [x] Time-to-first-project under 30 seconds for new user

**Fix shipped:**
- [x] Quick create modal — name + optional description + optional due date upfront
- [x] Collapsible **Add details** for planning fields and team assignees
- [x] Enter key submits from name field; form resets on close/success
- [x] Server schema defaults for portfolio/phase/priority/effort when omitted
- [x] API test: title-only create applies defaults

**Files:** `client/pages/Projects.tsx`, `server/routes/projects.ts`, `shared/api.ts`, `server/tests/projects.test.ts`

---

#### PROJ-P0-007 — Remove TeamDetail mock projects

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Trust / data honesty |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-PROJ-007 |
| **Owner** | _TBD_ |

**Problem:** `TeamDetail.tsx` overview shows hardcoded fake projects ("Authentication V2", etc.). Projects tab trigger exists but no `TabsContent` for projects.

**Acceptance criteria:**
- [x] Remove hardcoded mock project list from team overview
- [x] Either wire Projects tab to real API (filter by team members) OR hide tab until PROJ-P2-004
- [x] No fake progress percentages anywhere in Teams UI

**Fix shipped:**
- [x] Removed mock project list and fake "8 active projects" / +12% trend metrics
- [x] Overview uses `useProjects()` filtered by team member IDs — real linked projects with task-based progress only
- [x] Empty state when no linked projects; links to `/projects`
- [x] Removed dead Projects tab (full tab deferred to PROJ-P2-004)
- [x] Removed decorative 65% progress bar on members metric card

**Files:** `client/pages/TeamDetail.tsx`

---

### P1 — High

#### PROJ-P1-001 — Computed project health system

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Product |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-PROJ-008, BUG-PROJ-017 |
| **Owner** | _TBD_ |

**Problem:** "On Track" / "At Risk" / "Off Track" are manually selected with no relationship to overdue tasks, due dates, or progress.

**Acceptance criteria:**
- [x] Split **lifecycle status** (Planning, Active, Paused, Completed, Archived) from **health** (On Track, At Risk, Off Track)
- [x] Auto-compute health from: overdue open tasks, project due date, completion pace
- [x] Allow manual health override with optional reason (PM judgment)
- [x] Card and detail show computed health; stop storing `statusColor` in DB (derive in UI)
- [x] Fix misleading "Building now" metric (= count of "On Track") on list page

**Fix shipped:**
- [x] `shared/projectHealth.ts` — compute rules + 8 unit tests (QA-P08 scenarios)
- [x] Model fields: `lifecycleStatus`, `computedHealth`, `healthOverride`, `healthOverrideReason`
- [x] Health recomputed in `recomputeProjectStats()` on task changes
- [x] API `formatProject()` derives `health` + `statusColor`; legacy `status` mirrors effective health
- [x] Edit modal: lifecycle select, computed health display, optional override + reason
- [x] List metrics: **Active projects** (lifecycle), **At risk** / **Off track** (health counts)

**Files:** `shared/projectHealth.ts`, `server/models/Project.ts`, `server/services/projectStats.ts`, `server/routes/projects.ts`, `client/pages/Projects.tsx`, `client/pages/ProjectDetail.tsx`, `client/components/projects/ProjectModal.tsx`, `client/lib/projectListFilters.ts`

---

#### PROJ-P1-002 — Deep links to Board and Reports with project filter

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Integration |
| **Effort** | S |
| **Status** | ⬜ Not started |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [ ] Project detail links: Board, Reports with `?projectId=`
- [ ] Tasks and Reports pages honor `projectId` query param
- [ ] Breadcrumb or chip shows active project filter with clear reset

**Files:** `client/pages/ProjectDetail.tsx`, `client/pages/Tasks.tsx`, `client/pages/Reports.tsx`

---

#### PROJ-P1-003 — Project owner and member management

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Collaboration |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-PROJ-009 |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] Add `ownerId` to Project (defaults to creator)
- [x] Show owner on detail and card
- [x] Wire "Add member" button on detail — add/remove members post-create
- [x] Validate members belong to same org

**Fix shipped:**
- [x] Model + API: `ownerId`; create defaults owner to creator and ensures creator in `members`
- [x] Server validates member/owner IDs belong to caller's organization (400 otherwise)
- [x] Detail: owner in About; add-member dialog; remove member (owner protected)
- [x] Edit modal: transfer ownership select
- [x] List cards: owner label + resolved member avatars
- [x] "My projects" filter matches member **or** owner

**Files:** `server/models/Project.ts`, `server/routes/projects.ts`, `shared/api.ts`, `client/pages/ProjectDetail.tsx`, `client/components/projects/ProjectModal.tsx`, `client/pages/Projects.tsx`, `client/lib/projectListFilters.ts`

---

#### PROJ-P1-004 — Archive and restore project lifecycle

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Lifecycle |
| **Effort** | S |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] Add `lifecycleStatus: archived` or `archivedAt` field
- [x] Archive action in project settings / card menu
- [x] Archived projects hidden from default list; filter to view
- [x] Restore archived project
- [x] Completed projects prompt: handle remaining open tasks

**Fix shipped:**
- [x] `archivedAt` set when lifecycle → Archived; cleared on restore
- [x] List: default `lifecycle=active` hides archived; Archived / All filter options
- [x] Card ⋮ menu: Archive / Restore; detail Archive confirm + Restore button
- [x] Edit modal: completing with open tasks shows confirmation prompt
- [x] Filter + API tests for archive behavior

**Files:** `server/models/Project.ts`, `server/routes/projects.ts`, `client/pages/Projects.tsx`, `client/pages/ProjectDetail.tsx`, `client/components/projects/ProjectModal.tsx`, `client/lib/projectListFilters.ts`

---

#### PROJ-P1-005 — Add projects to global search

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Discovery |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-PROJ-010 |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] Extend `shared/search.ts` with project result type
- [x] `GET /api/search` returns matching projects by title/description
- [x] `GlobalSearchCommand` renders project results → `/projects/:id`

**Fix shipped:**
- [x] `GlobalSearchProjectResult` + `projects[]` on response
- [x] Org-scoped title/description search (limit 5)
- [x] Projects group in command palette (⌘K / Ctrl+K)

**Files:** `shared/search.ts`, `server/routes/search.ts`, `client/hooks/useGlobalSearch.ts`, `client/components/search/GlobalSearchCommand.tsx`

---

#### PROJ-P1-006 — Delete project UI with task handling

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Lifecycle / data integrity |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-PROJ-011 |
| **Owner** | _TBD_ |

**Problem:** `useDeleteProject()` exists but is unused. Delete API hard-deletes and orphans `task.projectId`.

**Acceptance criteria:**
- [x] Delete UI with confirmation dialog
- [x] If project has tasks: choose "Unlink tasks" or "Cancel delete"
- [x] On delete: set `task.projectId = null` for linked tasks (or block delete)
- [x] Prefer archive over hard delete in UX copy

**Fix shipped:**
- [x] `DELETE /api/projects/:id` unlinks org tasks (`projectId → null`) before hard delete
- [x] Detail: Delete button + confirm with “Archive instead” / “Unlink tasks & delete”
- [x] Navigates back to `/projects` after delete

**Files:** `client/hooks/useProjects.ts`, `client/pages/ProjectDetail.tsx`, `server/routes/projects.ts`

---

#### PROJ-P1-007 — Validate task `projectId` on write

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Data integrity |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-PROJ-012 |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] Task create/update rejects `projectId` that doesn't exist
- [x] Reject `projectId` from different organization
- [x] Return 400 with clear error message

**Fix shipped:**
- [x] `validateTaskProjectId` on create/update — ObjectId + org-scoped Project lookup; `null` unlinks

**Files:** `server/routes/tasks.ts`

---

#### PROJ-P1-008 — Hide or implement dead UI controls

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | UX polish |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-PROJ-013 |
| **Owner** | _TBD_ |

**Problem:** Share button, card `MoreHorizontal` menu, "View all members" button, add-member `+` — all visible, none functional.

**Acceptance criteria:**
- [x] Remove non-functional controls OR implement minimum actions (archive, delete, edit)
- [x] Card menu: stop propagation so it doesn't navigate when clicked
- [x] No clickable affordances that do nothing

**Fix shipped:**
- [x] Card ⋮: Open / Archive|Restore (stopPropagation); detail: Archive, Delete, Edit, members
- [x] Removed decorative milestone kebab (card click still edits milestone)

**Files:** `client/pages/Projects.tsx`, `client/pages/ProjectDetail.tsx`

---

#### PROJ-P1-009 — Unify create vs edit field enums

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Consistency |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-PROJ-014 |
| **Owner** | _TBD_ |

**Problem:** Create uses priority "Critical"; edit uses "Urgent". Create uses Select for portfolio/phase; edit uses free-text Input. `effort` not editable after create.

**Acceptance criteria:**
- [x] Shared enum constants in `shared/` for status, priority, portfolio, phase, effort
- [x] Create and edit use identical controls
- [x] Server Zod validation uses enums not free strings

**Fix shipped:**
- [x] `shared/projectEnums.ts` — portfolio / phase / priority / effort (+ Urgent→Critical normalize)
- [x] Create + edit Selects share the same enums; server Zod uses enums
- [x] Health/lifecycle remain in `shared/projectHealth.ts`

**Files:** `shared/projectEnums.ts`, `client/pages/Projects.tsx`, `client/components/projects/ProjectModal.tsx`, `server/routes/projects.ts`

---

#### PROJ-P1-010 — Clickable project badges on TaskCard and Backlog

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Navigation |
| **Effort** | S |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] Project pill on `TaskCard.tsx` links to `/projects/:id`
- [x] Project pill on `BacklogTaskItem.tsx` links to `/projects/:id`
- [x] Click does not open task detail (stop propagation)

**Files:** `client/components/tasks/TaskCard.tsx`, `client/components/tasks/BacklogTaskItem.tsx`

---

#### PROJ-P1-011 — List fetch error state

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Resilience |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-PROJ-015 |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] `useProjects()` error surfaced on list page with retry button
- [x] Use shared `EmptyState` pattern where appropriate

**Fix shipped:**
- [x] List shows EmptyState “Could not load projects” + Retry via `refetch()`

**Files:** `client/pages/Projects.tsx`, `client/components/shared/EmptyState.tsx`

---

#### PROJ-P1-012 — Resolve member avatars on list cards

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | UX polish |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-PROJ-016 |
| **Owner** | _TBD_ |

**Problem:** List cards show member ID initials (`mId.slice(0, 2)`); detail page resolves real names via `useMembers`.

**Acceptance criteria:**
- [x] List cards resolve member names/avatars consistently with detail page
- [x] Consider shared member map hook to avoid N+1 fetches

**Fix shipped:**
- [x] Cards use resolved names/avatars/initials
- [x] Shared `useMemberMap()` merges org + team members

**Files:** `client/pages/Projects.tsx`, `client/hooks/useMemberMap.ts`

---

### P2 — Medium

| ID | Title | Bug | Effort | Status |
|----|-------|-----|--------|--------|
| PROJ-P2-001 | Project activity feed (recent events) | — | M | ⬜ |
| PROJ-P2-002 | MongoDB indexes (`organizationId`, `Task.projectId`) | — | S | ⬜ |
| PROJ-P2-003 | Server-side project list pagination | — | M | ⬜ |
| PROJ-P2-004 | TeamDetail Projects tab — real API data | BUG-PROJ-007 | M | ⬜ |
| PROJ-P2-005 | Milestone empty state on detail | — | S | ⬜ |
| PROJ-P2-006 | Extract `ProjectCard` component (minimal/standard variants) | — | S | ⬜ |
| PROJ-P2-007 | Favorites / pinned projects | — | M | ⬜ |
| PROJ-P2-008 | Remove `statusColor` from DB; derive in UI | — | S | ⬜ |
| PROJ-P2-009 | `useProjects()` perf — shared project map context | — | M | ⬜ |
| PROJ-P2-010 | Duplicate project action | — | M | ⬜ |

### P3 — Future product

| ID | Title | Effort | Status |
|----|-------|--------|--------|
| PROJ-P3-001 | Project templates (Software, Marketing, etc.) | M | ⬜ |
| PROJ-P3-002 | Story-point weighted progress | M | ⬜ |
| PROJ-P3-003 | Auto-create project Chat channel (see PROD-P1-003) | M | ⬜ |
| PROJ-P3-004 | Meeting ↔ project association | L | ⬜ |
| PROJ-P3-005 | Private projects + viewer/guest roles | L | ⬜ |
| PROJ-P3-006 | Per-project burndown / velocity in Reports | L | ⬜ |
| PROJ-P3-007 | Sprint ↔ project direct association | M | ⬜ |
| PROJ-P3-008 | Portfolio entity (group projects) | L | ⬜ |

---

## Bug register

| Bug ID | Title | Severity | Status | Task |
|--------|-------|----------|--------|------|
| BUG-PROJ-001 | Unauthenticated project list leak | Critical | ✅ Fixed | PROJ-P0-001 |
| BUG-PROJ-002 | Stats/progress never updated from tasks | Critical | ✅ Fixed | PROJ-P0-002 |
| BUG-PROJ-003 | Fake decorative progress chart | High | ✅ Fixed | PROJ-P0-003 |
| BUG-PROJ-004 | No task list on project detail | High | ✅ Fixed | PROJ-P0-004 |
| BUG-PROJ-005 | Filter button non-functional | High | ✅ Fixed | PROJ-P0-005 |
| BUG-PROJ-006 | Heavy create flow blocks quick start | High | ✅ Fixed | PROJ-P0-006 |
| BUG-PROJ-007 | TeamDetail mock projects | High | ✅ Fixed | PROJ-P0-007 |
| BUG-PROJ-008 | Manual status masquerades as health | Medium | ✅ Fixed | PROJ-P1-001 |
| BUG-PROJ-009 | Members locked after create | Medium | ✅ Fixed | PROJ-P1-003 |
| BUG-PROJ-010 | Projects excluded from global search | Medium | ✅ Fixed | PROJ-P1-005 |
| BUG-PROJ-011 | Delete orphans task.projectId | Medium | ✅ Fixed | PROJ-P1-006 |
| BUG-PROJ-012 | No projectId FK validation on tasks | Medium | ✅ Fixed | PROJ-P1-007 |
| BUG-PROJ-013 | Dead Share/menu/member buttons | Medium | ✅ Fixed | PROJ-P1-008 |
| BUG-PROJ-014 | Create/edit enum mismatch | Low | ✅ Fixed | PROJ-P1-009 |
| BUG-PROJ-015 | No list error state | Low | ✅ Fixed | PROJ-P1-011 |
| BUG-PROJ-016 | List card member avatars show raw IDs | Low | ✅ Fixed | PROJ-P1-012 |
| BUG-PROJ-017 | "Building now" = On Track count | Low | ✅ Fixed | PROJ-P1-001 |
| BUG-PROJ-018 | Project delete API with no UI | Low | ✅ Fixed | PROJ-P1-006 |
| BUG-PROJ-019 | No MongoDB indexes on Project/Task.projectId | Low | 🔍 Confirmed | PROJ-P2-002 |
| BUG-PROJ-020 | `useProjects()` called per TaskCard | Low | ⚠️ Potential | PROJ-P2-009 |

---

## QA phase tracker

Use during regression. Update **Status** after each run.

| Phase | Name | Status | Last run | Pass | Fail | N/A |
|-------|------|--------|----------|------|------|-----|
| QA-P01 | Architecture review | ✅ Done | 2026-07-27 | 5 | 0 | 0 |
| QA-P02 | Project list & cards | ⬜ Not run | — | — | — | — |
| QA-P03 | Project create & edit | ⬜ Not run | — | — | — | — |
| QA-P04 | Project detail & milestones | ⬜ Not run | — | — | — | — |
| QA-P05 | Task ↔ project relationship | ⬜ Not run | — | — | — | — |
| QA-P06 | Docs linking | ⬜ Not run | — | — | — | — |
| QA-P07 | Discovery (search/filter/sort) | ⬜ Not run | — | — | — | — |
| QA-P08 | Health & progress accuracy | ⬜ Not run | — | — | — | — |
| QA-P09 | Cross-module navigation | ⬜ Not run | — | — | — | — |
| QA-P10 | Security & permissions | ⬜ Not run | — | — | — | — |
| QA-P11 | Edge cases & lifecycle | ⬜ Not run | — | — | — | — |
| QA-P12 | Performance | ⬜ Not run | — | — | — | — |

---

### QA-P01 — Architecture (✅ Done)

| Test ID | Scenario | Status | Notes |
|---------|----------|--------|-------|
| QA-P01-001 | Map frontend pages & components | ✅ Pass | `Projects.tsx`, `ProjectDetail.tsx`, modals |
| QA-P01-002 | Map REST endpoints | ✅ Pass | `server/routes/projects.ts` |
| QA-P01-003 | Map data model & relationships | ✅ Pass | Task.projectId one-way; Docs bidirectional |
| QA-P01-004 | Identify missing integrations | ✅ Pass | Chat, Meetings, Reports, Sprints disconnected |
| QA-P01-005 | Document auth gaps | ✅ Pass | BUG-PROJ-001 |

---

### QA-P02 — Project list & cards (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P02-001 | Load project list | Cards render with title, status, progress | ⬜ |
| QA-P02-002 | Empty org | Empty state + create CTA | ⬜ |
| QA-P02-003 | Loading state | Skeleton cards | ⬜ |
| QA-P02-004 | Error state | Error message + retry | ⬜ After PROJ-P1-011 |
| QA-P02-005 | Click card | Navigate to detail | ⬜ |
| QA-P02-006 | Card menu click | Does not navigate; shows actions | ⬜ After PROJ-P1-008 |
| QA-P02-007 | Member avatars | Show names not raw IDs | ⬜ After PROJ-P1-012 |
| QA-P02-008 | Overdue due date | Visual highlight | ⬜ Future |

---

### QA-P03 — Project create & edit (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P03-001 | Quick create (name only) | Project saved with defaults | ⬜ Ready |
| QA-P03-002 | Create with members | Members stored | ⬜ |
| QA-P03-003 | Create without title | Blocked | ⬜ |
| QA-P03-004 | Edit status / due date | Persists on detail | ⬜ |
| QA-P03-005 | Priority Critical vs Urgent | Consistent enum | ⬜ After PROJ-P1-009 |
| QA-P03-006 | Edit members post-create | Add/remove works | ⬜ Ready |

---

### QA-P04 — Project detail & milestones (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P04-001 | Detail loads | Title, description, metadata | ⬜ |
| QA-P04-002 | Not found ID | Error page + back link | ⬜ |
| QA-P04-003 | Add milestone | Appears in list | ⬜ |
| QA-P04-004 | Edit milestone | Updates title/date | ⬜ |
| QA-P04-005 | Empty milestones | Empty state message | ⬜ After PROJ-P2-005 |
| QA-P04-006 | No fake chart | Real data or honest empty | ⬜ After PROJ-P0-003 |

---

### QA-P05 — Task ↔ project relationship (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P05-001 | Create task with projectId | Task linked | ⬜ |
| QA-P05-002 | Project stats update | Counts increment | ⬜ After PROJ-P0-002 |
| QA-P05-003 | Complete task | Progress increases | ⬜ After PROJ-P0-002 |
| QA-P05-004 | Move task to another project | Both projects recalc | ⬜ After PROJ-P0-002 |
| QA-P05-005 | Delete task | Stats decrement | ⬜ After PROJ-P0-002 |
| QA-P05-006 | Invalid projectId on task | 400 rejected | ⬜ After PROJ-P1-007 |
| QA-P05-007 | Cross-org projectId | 400 rejected | ⬜ After PROJ-P1-007 |
| QA-P05-008 | Reopen completed task | Progress decreases | ⬜ After PROJ-P0-002 |

---

### QA-P06 — Docs linking (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P06-001 | Link doc from project detail | Doc appears in list | ⬜ |
| QA-P06-002 | Unlink doc | Removed from project | ⬜ |
| QA-P06-003 | Link project from DocDetails | Bidirectional link works | ⬜ |
| QA-P06-004 | Navigate to linked doc | Opens `/docs/:id` | ⬜ |

---

### QA-P07 — Discovery (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P07-001 | Search by name | Filters list | ⬜ Ready |
| QA-P07-002 | Filter by status | Correct subset | ⬜ Ready |
| QA-P07-003 | Sort by due date | Order correct | ⬜ Ready |
| QA-P07-004 | Global search finds project | Navigates to detail | ⬜ After PROJ-P1-005 |
| QA-P07-005 | Filter bar | Inline controls work | ⬜ Ready |

---

### QA-P08 — Health & progress (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P08-001 | 0 tasks, no due date | Health On Track or neutral | ⬜ Ready |
| QA-P08-002 | 3+ overdue tasks | Health Off Track | ⬜ Ready |
| QA-P08-003 | 90% done, 1 blocker overdue | Health At Risk | ⬜ Ready |
| QA-P08-004 | Past due date, incomplete | At Risk or Off Track | ⬜ Ready |
| QA-P08-005 | Progress matches task completion | Accurate % | ⬜ After PROJ-P0-002 |

---

### QA-P09 — Cross-module navigation (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P09-001 | Detail → View all tasks | Filtered task list | ⬜ After PROJ-P0-004 |
| QA-P09-002 | Detail → Backlog | Filtered backlog | ⬜ After PROJ-P0-004 |
| QA-P09-003 | TaskCard project badge → detail | Navigates correctly | ⬜ After PROJ-P1-010 |
| QA-P09-004 | Detail → Reports | Project filter applied | ⬜ After PROJ-P1-002 |

---

### QA-P10 — Security (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P10-001 | Unauthenticated GET /api/projects | 401 | ⬜ After PROJ-P0-001 |
| QA-P10-002 | Org A reads Org B project | 404 | ⬜ After PROJ-P0-001 |
| QA-P10-003 | Spoof x-user-id cross-org | Rejected | ⬜ After PROJ-P0-001 |
| QA-P10-004 | PATCH without auth | 401 | ⬜ After PROJ-P0-001 |
| QA-P10-005 | Member list not enforced | Documented MVP behavior | ⬜ |

---

### QA-P11 — Edge cases & lifecycle (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P11-001 | Project with 10,000 tasks | Paginated task panel | ⬜ After PROJ-P0-004 |
| QA-P11-002 | Delete project with tasks | Unlink or block | ⬜ After PROJ-P1-006 |
| QA-P11-003 | Archive project | Hidden from default list | ⬜ Ready |
| QA-P11-004 | Restore archived | Returns to active | ⬜ Ready |
| QA-P11-005 | Duplicate project names | Allowed with search | ⬜ |
| QA-P11-006 | Deleted member in members[] | Graceful display | ⬜ |
| QA-P11-007 | Concurrent edit (two tabs) | Last write wins | ⬜ |
| QA-P11-008 | Failed API on save | Error toast | ⬜ |

---

### QA-P12 — Performance (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P12-001 | 100+ projects list load | Acceptable render time | ⬜ |
| QA-P12-002 | Stats rollup on bulk task import | No timeout | ⬜ After PROJ-P0-002 |
| QA-P12-003 | TaskCard useProjects N+1 | Single shared fetch | ⬜ After PROJ-P2-009 |

---

## Recommended automated tests

### Priority 1 — Security (Vitest + supertest)

```typescript
describe("projects tenant isolation", () => {
  it("rejects unauthenticated GET /api/projects");
  it("rejects cross-org project read by ID");
  it("rejects cross-org project PATCH");
});
```

### Priority 2 — Stats rollup

```typescript
describe("project stats rollup", () => {
  it("increments stats when task created with projectId");
  it("updates progress when task marked done");
  it("recalculates both projects when task moved");
  it("decrements stats when task deleted");
});
```

### Priority 3 — E2E (Playwright)

- Create project → create linked task → verify detail stats
- Filter list by status → correct subset
- Global search → navigate to project detail
- Archive project → not in default list

---

## Recommended monitoring

| Metric | Alert |
|--------|-------|
| `projects.list.latency` p95 | > 500ms |
| `projects.stats.recompute.errors` | > 0 |
| `projects.cross_org_access_attempt` | > 0 |
| `projects.list.count` per org | > 500 (pagination trigger) |

---

## Release readiness checklist

| # | Criterion | Status |
|---|-----------|--------|
| 1 | P0 security (PROJ-P0-001) closed | ✅ |
| 2 | Task stats rollup live (PROJ-P0-002) | ✅ |
| 3 | Fake chart removed (PROJ-P0-003) | ✅ |
| 4 | Project detail shows real tasks (PROJ-P0-004) | ✅ |
| 5 | List search/filter works (PROJ-P0-005) | ✅ |
| 6 | No mock project data in Teams UI (PROJ-P0-007) | ✅ |
| 7 | Automated project test suite | 🟡 Auth + tasks API (11) + stats rollup (10) |
| 8 | Two-org penetration test on project APIs | ❌ |

### Verdict

| Environment | Recommendation |
|-------------|----------------|
| **Multi-tenant production** | 🟡 PROJ-P0-001 done; complete remaining P0 before exposure |
| **Marketing "command center" claim** | 🟡 Core hub shipped (P0-002 + P0-004); polish remaining P0 |
| **Internal demo / single org** | 🟡 OK with disclaimer that progress is placeholder |
| **After P0 complete** | ⚠️ Honest portfolio tracking |
| **After P0 + P1** | ✅ Projects as integration hub |

---

## Product roadmap (from audit)

### NOW — Critical (P0)

1. PROJ-P0-001 — API auth  
2. PROJ-P0-002 — Task stats rollup  
3. PROJ-P0-003 — Remove fake chart  
4. PROJ-P0-004 — Task panel + deep links  
5. PROJ-P0-005 — List search/filter/sort  
6. PROJ-P0-006 — Quick create  
7. PROJ-P0-007 — Remove TeamDetail mocks  

### NEXT — High value (P1)

8. PROJ-P1-001 — Computed health  
9. PROJ-P1-002 — Board/Reports deep links  
10. PROJ-P1-003 — Owner + members  
11. PROJ-P1-004 — Archive/restore  
12. PROJ-P1-005 — Global search  
13. PROJ-P1-006 — Delete with task handling  
14. PROJ-P1-007 — projectId validation  
15. PROJ-P1-008 — Dead UI cleanup  
16. PROJ-P1-009 — Enum consistency  
17. PROJ-P1-010 — Clickable task badges  
18. PROJ-P1-011 — List error state  
19. PROJ-P1-012 — Member avatars on cards  

### LATER — Advanced (P2/P3)

- Activity feed, templates, story-point progress, chat/meeting links, private projects, burndown

### AVOID

- Manual progress sliders  
- Empty module tabs without data  
- Fake charts / mock widgets  
- Rebuilding Kanban inside Projects  
- Multi-project tasks  
- Storing Tailwind classes in DB  

---

## Decision log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-07-28 | PROJ-P0-004 shipped — project task panel + deep links | Open tasks API, detail panel, Tasks/Backlog filters |
| 2026-07-28 | PROJ-P0-003 shipped — removed fake chart; honest progress empty state | Real bar + stats when tasks exist; create-task CTA |
| 2026-07-28 | PROJ-P0-002 shipped — task-driven stats rollup | `projectStats` service + task mutation hooks |
| 2026-07-28 | PROJ-P0-001 shipped — requireOrgContext on all project routes | Closes cross-org list leak; aligns with search/sprints pattern |
| 2026-07-27 | Partial redesign, incremental delivery | Preserve visual language and docs integration; fix data truth first |
| 2026-07-27 | Task count-based progress for MVP | Story points optional later (PROJ-P3-002) |
| 2026-07-27 | Split lifecycle status from health | Manual "On Track" is misleading; health should be computed |
| 2026-07-27 | Do not require project on every task | Org-level tasks valid; encourage assignment in UI |
| 2026-07-27 | Archive preferred over hard delete | Safer lifecycle; unlink tasks on delete if forced |

---

## Appendix — Ideal project card hierarchy (target state)

**Standard card (post P0/P1):**

1. Health signal (🟢🟡🔴 + label)  
2. Project name  
3. One context line (phase OR portfolio)  
4. Metrics row: open tasks · overdue · due date  
5. Progress bar (only if tasks exist)  
6. Owner + member avatars  

**Card variants for future (PROJ-P2-006):**

| Variant | Use case |
|---------|----------|
| Minimal | Mobile, dense lists |
| Standard | Default grid |
| Detailed | PM list mode toggle |
| Executive | Dashboard widget with at-risk reason |

---

## Appendix — Ideal project detail sections (target state)

| Section | MVP | Phase 2 | Future |
|---------|-----|---------|--------|
| Overview (health, summary) | ✅ | | |
| Tasks (scoped list + CTAs) | ✅ | | |
| Milestones | ✅ exists | | |
| Team | ✅ exists | member edit | |
| Linked Docs | ✅ exists | | |
| Backlog / Board links | ✅ | | |
| Activity | | ✅ | |
| Reports link | | ✅ | |
| Settings (archive/delete) | ✅ | | |
| Chat | | | ✅ |
| Meetings | | | ✅ |
| Timeline/Gantt | | | ✅ |

---

*Update this document when tasks ship. Mirror status changes in sprint boards or `PRODUCT_STRATEGY_AUDIT_TASKS.md` where cross-cutting (e.g. PROD-P1-003 chat channel).*
