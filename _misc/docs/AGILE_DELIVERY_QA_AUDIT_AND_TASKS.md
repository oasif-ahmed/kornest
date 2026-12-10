# Kornest — Agile Delivery: QA Audit & Task Tracker

**Created:** 2026-07-28  
**Last updated:** 2026-07-29 (AGILE-P0 + P1 + P2 shipped; P3 enterprise deferred)
**Scope:** Agile delivery system (`/backlog`, `/tasks`, `/scrum`, `/reports`) — product backlog, sprint planning/management, kanban, task workflow, story points, burndown, velocity, sprint history  
**Auditors:** Product / UX / QA / technical audit (static code review)  
**Related:** [PROJECTS_QA_AUDIT_AND_TASKS.md](./PROJECTS_QA_AUDIT_AND_TASKS.md), [TEAMS_QA_AUDIT_AND_TASKS.md](./TEAMS_QA_AUDIT_AND_TASKS.md), [PRODUCT_STRATEGY_AUDIT.md](./PRODUCT_STRATEGY_AUDIT.md), [PRODUCT_STRATEGY_AUDIT_TASKS.md](./PRODUCT_STRATEGY_AUDIT_TASKS.md)

---

## How to use this document

1. **Review [Release readiness](#release-readiness-checklist)** before shipping Agile / sprint changes.
2. **Pick tasks by priority** — P0 → P1 → P2 → P3.
3. **Update status** — Change checkboxes and the Status column when work completes.
4. **Run phase checklists** — Use [QA phase tables](#qa-phase-tracker) during regression.
5. **Log decisions** — Add entries to [Decision log](#decision-log) when scope changes.

### Status legend


| Status           | Meaning                      |
| ---------------- | ---------------------------- |
| `⬜ Not started`  | Not begun                    |
| `🟡 In progress` | Active work                  |
| `✅ Done`         | Shipped & verified           |
| `⏸ Blocked`      | Waiting on dependency        |
| `❌ Cancelled`    | Won't do (note reason)       |
| `🔍 Confirmed`   | Issue verified (code review) |
| `⚠️ Potential`   | Suspected; not live-verified |
| `➖ N/A`          | Feature does not exist       |


### Effort legend


| Size   | Estimate  |
| ------ | --------- |
| **S**  | 1–2 days  |
| **M**  | 3–5 days  |
| **L**  | 1–2 weeks |
| **XL** | 2+ weeks  |


### ID formats


| Prefix          | Example         | Purpose                         |
| --------------- | --------------- | ------------------------------- |
| `AGILE-P0-###`  | `AGILE-P0-001`  | Engineering fix / security task |
| `QA-A##-###`    | `QA-A05-001`    | QA test case                    |
| `BUG-AGILE-###` | `BUG-AGILE-003` | Defect register entry           |


---

## Progress summary


| Category                    | Total  | Done   | In progress | Not started |
| --------------------------- | ------ | ------ | ----------- | ----------- |
| **P0 — Critical fixes**     | 6      | 6      | 0           | 0           |
| **P1 — High fixes**         | 13     | 13     | 0           | 0           |
| **P2 — Medium fixes**       | 10     | 10     | 0           | 0           |
| **P3 — Future / product**   | 8      | 8      | 0           | 0           |
| **QA phases (1–16)**        | 16     | 0      | 0           | 16          |
| **Total engineering tasks** | **37** | **37** | **0**       | **0**       |


### Ship recommendation


| Verdict                                           | Status                                                                            |
| ------------------------------------------------- | --------------------------------------------------------------------------------- |
| **🚫 DO NOT POSITION AS JIRA/LINEAR ALTERNATIVE** | Velocity math wrong; sprint API tenancy gaps; duplicate board IA                  |
| **🚫 SECURITY GAP**                               | ~~Sprint + task GET soft auth~~ AGILE-P0-001/002 done — remaining P1 product gaps |
| **After P0 fixes**                                | ⚠️ Safe for basic Scrum with honest metrics + Starter 3-sprint free loop          |
| **After P0 + P1**                                 | ✅ Credible simple Scrum for SMB teams inside Kornest                              |
| **Enterprise / Jira replacement**                 | P0–P3 engineering spine shipped (workflows = label overrides; Monte Carlo pragmatic) |


### Strategic verdict


| Option                | Decision                                                                     |
| --------------------- | ---------------------------------------------------------------------------- |
| Keep as-is            | ❌ No — misleading velocity, weak sprint auth, confusing `/tasks` vs `/scrum` |
| Improve incrementally | ✅ Yes — preferred delivery approach                                          |
| Partially redesign    | ✅ Yes — unify board IA; add sprint snapshots; harden APIs                    |
| Complete redesign     | ❌ No — preserve backlog → sprint → kanban spine and visual language          |


---

## Executive summary

Kornest Agile Delivery is a **working Scrum spine**, not a full delivery OS. The backlog → sprint planning → active kanban → complete → reports loop is real and mostly connected. It is **not** ready to be marketed against Jira or Linear.

**What works:** Backlog rank + DnD into planned sprints, sprint lifecycle (`PLANNED` → `ACTIVE` → `COMPLETED`) with incomplete carry-over, 4-column kanban with role-gated Done and submission-gated Review, story points, approximate burndown, plan gates (Starter: 3 open sprints free + complete allowed; reports module paid).

**What blocks competitive / enterprise trust:** Incorrect org-wide velocity formula, no sprint metric snapshots, soft auth on some sprint/task reads, duplicate board routes, client-emitted realtime (only ScrumBoard listens), no sprint↔project FK, no labels/dependencies/WIP/capacity/workload.

### Key confirmed issues (code review)


| Issue                                                                  | Severity | Verified                                                             |
| ---------------------------------------------------------------------- | -------- | -------------------------------------------------------------------- |
| ~~`GET /api/sprints` with no org header can return all orgs' sprints~~ | Critical | ✅ Fixed (AGILE-P0-001)                                               |
| ~~`PATCH updateSprint` lacks `requireOrgContext` / write gate~~        | Critical | ✅ Fixed (AGILE-P0-001)                                               |
| Reports velocity = all done points ÷ completed sprint count            | Critical | ✅ Fixed (AGILE-P0-003)                                               |
| No sprint snapshot of committed/completed points on complete           | Critical | ✅ Fixed (AGILE-P0-004)                                               |
| `/tasks` and `/scrum` duplicate boards; `/scrum` hidden from sidebar   | High     | ✅ Fixed (AGILE-P0-005)                                               |
| Realtime listeners only on ScrumBoard (not Tasks/Backlog)              | High     | ✅ Fixed (AGILE-P1-001 — Tasks + Backlog via `useTaskSprintRealtime`) |
| "Recently updated" filter toggles state but never filters              | Medium   | ✅ Fixed (AGILE-P1-003 — last 24h via `updatedAt`)                    |
| Assignees mix user ids / emails / names                                | Medium   | 🔍 Code                                                              |
| Sprint has no `projectId` (link only via tasks)                        | High     | 🔍 Code                                                              |
| Task index only `{ organizationId: 1 }` — no sprint/backlog compounds  | Medium   | 🔍 Code                                                              |
| Starter plan mid-loop trap (`canCompleteSprint: false`)                | High     | ✅ Fixed (AGILE-P0-006 — 3 free + complete)                           |
| Burndown approximates from current tasks + history                     | Medium   | 🔍 Code                                                              |
| Backlog DnD stiff (grip-only, no optimistic UI, silent drop, Sortable/filter mismatch) | Medium | 🔍 Confirmed → AGILE-P1-013 / BUG-AGILE-013 |


---

## Architecture reference

### Relationship model (actual)

```
Organization
├── Sprint (name, goal, dates, status) — NO projectId, NO capacity, NO metric snapshots
│     └── Task.sprintId (optional)
├── Task (status, priority, type, storyPoints, ranks, submissions…)
│     ├── projectId (optional) — Projects rollup separate
│     ├── teamId (optional)
│     ├── parentId (epic/sub-task hierarchy)
│     └── TaskHistory (status/points/assignee/sprint changes)
├── Project — milestones; NO sprint FK
├── Reports page — client aggregation of all tasks + sprints
└── Board surfaces
      ├── /backlog — planning
      ├── /tasks — active sprint kanban (sidebar)
      └── /scrum — same board + burndown (under-surfaced)
```

### Recommended relationship model (target)

```
Organization
├── Sprint
│     ├── projectId? (optional scope)
│     ├── capacityPoints?
│     └── metrics { committedPoints, completedPoints, carryOverCount }  // frozen on complete
├── Task
│     ├── assignees: userId[] only
│     ├── labels[]
│     ├── blockedBy[] / blocks[]
│     └── indexes: (org, sprintId), (org, backlogRank)
├── Board = single /tasks (burndown panel optional)
└── Reports API — server-side velocity series from sprint.metrics
```

### Workflow spine

```
Backlog (sprintId=null)
    │  DnD / PATCH /api/tasks/move
    ▼
Sprint PLANNED ──start──► ACTIVE ──complete──► COMPLETED
                              │                    │
                              ▼                    ▼
                    Kanban /tasks (+ /scrum)    Reports (client)
                    todo → in-progress → review → done
                              │
                    storyPoints + TaskHistory
                              ▼
                    Burndown API (approximate)
```

### Transition connectivity


| Transition                  | Connected? | Notes                             |
| --------------------------- | ---------- | --------------------------------- |
| Backlog → Planned sprint    | ✅          | DnD + bulk move + reorder         |
| Planned → Active            | ✅          | One ACTIVE; plan limits           |
| Active → Kanban             | ✅          | Scoped to ACTIVE or `?projectId=` |
| Status workflow             | ⚠️         | Fixed 4 columns; not configurable |
| Complete → carry incomplete | ✅          | backlog or next sprint            |
| Complete → Reports          | ⚠️         | No frozen metrics                 |
| Done → Historical analytics | ❌          | No velocity history table         |
| Sprint ↔ Project            | ❌          | Via tasks only                    |


### Stack


| Layer              | Location                                                        | Notes                                                      |
| ------------------ | --------------------------------------------------------------- | ---------------------------------------------------------- |
| Backlog page       | `client/pages/Backlog.tsx`                                      | Planning + DnD + sprint cards                              |
| Board page         | `client/pages/Tasks.tsx`                                        | Active sprint kanban + filters                             |
| Scrum page         | `client/pages/ScrumBoard.tsx`                                   | Duplicate board + burndown; socket listeners               |
| Reports page       | `client/pages/Reports.tsx`                                      | Client-side velocity + accordion                           |
| Dashboard burndown | `client/components/dashboard/SprintBurndownChart.tsx`           | Widget                                                     |
| Board component    | `client/components/tasks/TaskBoard.tsx`                         | 4 columns; role drag rules                                 |
| Sprint UI          | `SprintCard.tsx`, `SprintForm.tsx`, `SprintCompletionModal.tsx` | Lifecycle                                                  |
| Burndown           | `client/components/tasks/BurndownChart.tsx`                     | API-backed                                                 |
| Hooks              | `client/hooks/useTasks.ts`                                      | Tasks + sprints CRUD; types live here (not `@shared`)      |
| Task model         | `server/models/Task.ts`                                         | Single org index                                           |
| Sprint model       | `server/models/Sprint.ts`                                       | Org + status indexes                                       |
| Task API           | `server/routes/tasks.ts`                                        | Soft org filter on some reads                              |
| Sprint API         | `server/routes/sprints.ts`                                      | Strong gates on create/start/complete; weak on list/update |
| Plans              | `server/constants/plans.ts`                                     | `maxActiveSprints`, `canCompleteSprint`                    |
| Realtime           | `server/services/taskBroadcast.ts` + `socketEmitter`            | Server emits after mutations; clients listen on org room   |
| Routes             | `client/App.tsx`                                                | `/backlog`, `/tasks`, `/scrum`, `/reports`                 |
| Nav                | `client/components/layout/Sidebar.tsx`                          | Backlog, All Tasks, Reports — **not** Scrum                |


### REST endpoints — Tasks


| Method | Endpoint                     | Auth                | Write / module gate                  |
| ------ | ---------------------------- | ------------------- | ------------------------------------ |
| GET    | `/api/tasks`                 | `requireOrgContext` | Org-scoped list                      |
| GET    | `/api/tasks/backlog`         | `requireOrgContext` | `{ sprintId: null, organizationId }` |
| GET    | `/api/tasks/:id`             | `requireOrgContext` | `{ _id, organizationId }`            |
| GET    | `/api/tasks/:id/history`     | `requireOrgContext` | Task + history org-scoped            |
| GET    | `/api/tasks/activity`        | `requireOrgContext` | Org-scoped history                   |
| POST   | `/api/tasks`                 | `requireOrgContext` | `assertWriteAccess`                  |
| PATCH  | `/api/tasks/:id`             | `requireOrgContext` | `assertWriteAccess` + role rules     |
| PATCH  | `/api/tasks/move`            | `requireOrgContext` | `assertWriteAccess`                  |
| PATCH  | `/api/tasks/reorder`         | `requireOrgContext` | `assertWriteAccess`                  |
| DELETE | `/api/tasks/:id`             | varies              | Org-scoped                           |
| DELETE | `/api/tasks/backlog`         | `requireOrgContext` | `assertWriteAccess`                  |
| POST   | `/api/tasks/:id/comments`    | user header         | —                                    |
| POST   | `/api/tasks/:id/attachments` | user header         | —                                    |


### REST endpoints — Sprints


| Method | Endpoint                    | Auth                | Write / module gate                            |
| ------ | --------------------------- | ------------------- | ---------------------------------------------- |
| GET    | `/api/sprints`              | `requireOrgContext` | Org-scoped list                                |
| GET    | `/api/sprints/:id`          | `requireOrgContext` | `{ _id, organizationId }`                      |
| POST   | `/api/sprints`              | `requireOrgContext` | `assertWriteAccess` + `sprints` module + limit |
| PATCH  | `/api/sprints/:id`          | `requireOrgContext` | `assertWriteAccess` + `sprints` module         |
| PATCH  | `/api/sprints/:id/start`    | `requireOrgContext` | Module + one ACTIVE                            |
| PATCH  | `/api/sprints/:id/complete` | `requireOrgContext` | Module + `canCompleteSprint`                   |
| DELETE | `/api/sprints/:id`          | `requireOrgContext` | Module; tasks → backlog                        |
| GET    | `/api/sprints/:id/burndown` | `requireOrgContext` | Org-scoped sprint                              |


**Missing endpoints:** `/api/reports/velocity`, workload, sprint snapshots, pagination, labels, dependencies, WIP config.

### Data model — Task (`server/models/Task.ts`)


| Field                                     | Type       | Notes                                          |
| ----------------------------------------- | ---------- | ---------------------------------------------- |
| `title`                                   | String     | Required                                       |
| `description`                             | String     | Default `""`                                   |
| `status`                                  | enum       | `todo` | `in-progress` | `review` | `done`     |
| `priority`                                | enum       | `low` | `medium` | `high`                      |
| `type`                                    | enum       | `epic` | `story` | `task` | `bug` | `sub-task` |
| `assignees`                               | `[String]` | Mixed ids/emails/names — fragile               |
| `dueDate`                                 | String     | Optional                                       |
| `organizationId`                          | ObjectId   | Indexed alone                                  |
| `projectId`                               | ObjectId   | Optional                                       |
| `teamId`                                  | ObjectId   | Optional                                       |
| `sprintId`                                | ObjectId   | Optional; null = backlog                       |
| `parentId`                                | ObjectId   | Epic / sub-task                                |
| `storyPoints`                             | Number     | Default 0                                      |
| `backlogRank` / `sprintRank` / `position` | Number     | Ordering                                       |
| `submissions`                             | Embedded   | Max 3; gate for Review                         |
| `comments` / `attachments`                | Embedded   | —                                              |


**Missing fields:** `labels`, `blockedBy`, `blocks`, `isBlocked`, `estimateHours`, `milestoneId`, `version` (OCC).

### Data model — Sprint (`server/models/Sprint.ts`)


| Field                   | Type     | Notes                              |
| ----------------------- | -------- | ---------------------------------- |
| `name`                  | String   | Required; duplicates allowed       |
| `goal`                  | String   | Optional                           |
| `startDate` / `endDate` | Date     | Start overwritten on activate      |
| `status`                | enum     | `PLANNED` | `ACTIVE` | `COMPLETED` |
| `organizationId`        | ObjectId | Indexed                            |


**Missing fields:** `projectId`, `capacityPoints`, `committedPoints`, `completedPoints`, `carryOverCount`, `retrospective`, `templateId`.

### Plan gates (`server/constants/plans.ts`)


| Plan                         | `maxActiveSprints` | `canCompleteSprint` | Reports module |
| ---------------------------- | ------------------ | ------------------- | -------------- |
| Starter                      | 3                  | ✅ true              | ❌              |
| Team / Business / Enterprise | 50                 | ✅                   | ✅              |


---

## Feature inventory


| Feature                                   | Status        | QA notes                                                              |
| ----------------------------------------- | ------------- | --------------------------------------------------------------------- |
| Product backlog list                      | ✅ Implemented | Rank + DnD; no pagination                                             |
| Backlog clear                             | ✅ Implemented | Write-gated                                                           |
| Epic as task type                         | 🟡 Partial    | `type=epic` + `parentId`; weak rollup                                 |
| Sprint create                             | ✅ Implemented | Name, goal, dates; plan limit                                         |
| Sprint start                              | ✅ Implemented | One ACTIVE                                                            |
| Sprint complete + carry-over              | ✅ Implemented | Allowed on Starter; open-sprint cap                                   |
| Sprint delete → backlog                   | ✅ Implemented | —                                                                     |
| Sprint planning DnD                       | 🟡 Partial    | Works; feel issues → AGILE-P1-013                                     |
| Bulk move to sprint                       | 🟡 Partial    | Multi-select + DnD only; sticky bar in P1-013                         |
| Bulk edit fields                          | ➖ N/A         | No priority/assignee/points bulk                                      |
| Team capacity planning                    | ➖ N/A         | —                                                                     |
| Member capacity                           | ➖ N/A         | —                                                                     |
| Sprint templates                          | ➖ N/A         | —                                                                     |
| Kanban 4 columns                          | ✅ Implemented | Fixed workflow                                                        |
| Drag status change                        | ✅ Implemented | Role rules client + server                                            |
| WIP limits                                | ➖ N/A         | —                                                                     |
| Swimlanes                                 | ➖ N/A         | —                                                                     |
| Board filters (search/assignee/epic/type) | ✅ Implemented | Recently updated = last 24h (AGILE-P1-003)                            |
| Saved filters                             | ➖ N/A         | —                                                                     |
| Keyboard shortcuts                        | 🟡 Partial    | dnd-kit keyboard only                                                 |
| Labels / tags                             | ✅ Implemented | Org Label model + filter (AGILE-P1-009)                               |
| Dependencies / blocked                    | ✅ Implemented | `isBlocked` + `blockedBy` (AGILE-P1-008)                              |
| Sub-tasks                                 | 🟡 Partial    | `parentId`; sprint-move not fully enforced                            |
| Story points                              | ✅ Implemented | Form + reports                                                        |
| Burndown                                  | 🟡 Partial    | Approximate API                                                       |
| Burnup                                    | ➖ N/A         | —                                                                     |
| Velocity (Reports)                        | ✅ Fixed       | Per-sprint avg via `shared/sprintMetrics` (AGILE-P0-003)              |
| Sprint history list                       | 🟡 Partial    | Accordion; no snapshots                                               |
| Cycle / lead time                         | ➖ N/A         | —                                                                     |
| Team workload                             | ➖ N/A         | —                                                                     |
| Sprint retrospective                      | ➖ N/A         | —                                                                     |
| Sprint ↔ project link                     | ➖ N/A         | Task-only                                                             |
| Realtime board sync                       | ✅ Implemented | Server emit + `useTaskSprintRealtime` on Tasks/Backlog (AGILE-P1-001) |
| Configurable workflow                     | ➖ N/A         | Hardcoded enums                                                       |
| Automation rules                          | ➖ N/A         | —                                                                     |
| Recurring tasks                           | ➖ N/A         | —                                                                     |
| Duplicate task                            | ➖ N/A         | —                                                                     |
| Reports feature gate                      | ✅ Implemented | Team+                                                                 |
| Automated tests (sprints)                 | ✅ Implemented | `server/tests/sprints.test.ts` — 10 tenant isolation tests            |


---

## Engineering task tracker

### P0 — Critical (ship blockers / trust breakers)

#### AGILE-P0-001 — Harden sprint API authentication


| Field        | Value                   |
| ------------ | ----------------------- |
| **Priority** | P0                      |
| **Category** | Security / multi-tenant |
| **Effort**   | S                       |
| **Phase**    | MVP                     |
| **Status**   | ✅ Done                  |
| **Bug**      | BUG-AGILE-001           |
| **Owner**    | *TBD*                   |


**Problem:** `GET /api/sprints` used `filter = organizationId != null ? { organizationId } : {}` — unauthenticated / missing-header requests could return **all sprints across orgs**. `PATCH updateSprint` did not use `requireOrgContext` / `assertWriteAccess` / module gate (unlike create/start/complete/delete).

**Why it matters:** Cross-tenant data leak and unauthorized sprint mutation.

**User value:** Sprint data stays inside the workspace.

**Business value:** Required for multi-tenant SaaS / enterprise procurement (same class as PROJ-P0-001).

**Acceptance criteria:**

- [x] All `/api/sprints/*` routes require authenticated org context
- [x] Never query with empty `{}` org filter
- [x] `updateSprint` uses `requireOrgContext` + `assertWriteAccess` + `assertModule("sprints")`
- [x] Automated test: unauthenticated GET returns 401
- [x] Automated test: org A cannot read/update org B sprint

**Fix shipped:**

- [x] All handlers use `requireOrgContext()`; writes also `assertWriteAccess` + `assertModule("sprints")`
- [x] Lookups scoped via `loadSprintForOrg` / `loadSprintDocForOrg` (`{ _id, organizationId }`)
- [x] Removed soft `getOrganizationIdFromReq` empty-filter pattern; stripped client `organizationId` from create/update schema
- [x] Carry-over / task updates on complete+delete scoped by `organizationId`; next sprint validated in-org
- [x] `server/tests/sprints.test.ts` — 10 tests (401, org scope, cross-org 404, Bearer spoof, update scope)

**Files:** `server/routes/sprints.ts`, `server/tests/sprints.test.ts`

---

#### AGILE-P0-002 — Align task list/detail GET with requireOrgContext


| Field        | Value                   |
| ------------ | ----------------------- |
| **Priority** | P0                      |
| **Category** | Security / multi-tenant |
| **Effort**   | S                       |
| **Phase**    | MVP                     |
| **Status**   | ✅ Done                  |
| **Bug**      | BUG-AGILE-002           |
| **Owner**    | *TBD*                   |


**Problem:** Several task read routes used soft org filter (`organizationId` optional → `{}`), inconsistent with write paths that use `requireOrgContext`.

**Why it matters:** Potential cross-tenant task list leakage under missing auth headers.

**User value:** Task privacy within org.

**Business value:** Consistent security posture with Projects/Chat/Sprints P0 work.

**Acceptance criteria:**

- [x] `GET /api/tasks`, backlog, detail, history, activity require org context
- [x] Cross-org task ID returns 404
- [x] Tests mirror projects tenancy suite

**Fix shipped:**

- [x] All five GET handlers use `requireOrgContext()`
- [x] List/backlog always filter by `organizationId`; detail via `loadTaskForOrg`
- [x] History verifies task in org, then `{ taskId, organizationId }`; activity never uses `{}`
- [x] `server/tests/tasks.test.ts` — 11 tenant isolation tests (401, org scope, cross-org 404, Bearer spoof)

**Files:** `server/routes/tasks.ts`, `server/tests/tasks.test.ts`

---

#### AGILE-P0-003 — Fix velocity math (per-sprint completed points)


| Field        | Value                      |
| ------------ | -------------------------- |
| **Priority** | P0                         |
| **Category** | Data integrity / reporting |
| **Effort**   | M                          |
| **Phase**    | MVP                        |
| **Status**   | ✅ Done                     |
| **Bug**      | BUG-AGILE-003              |
| **Owner**    | *TBD*                      |


**Problem:** `Reports.tsx` computed `velocity = completedPoints / completedSprints` where `completedPoints` was **all org tasks with status done**, not points completed **in each sprint**. Inflated/deflated velocity arbitrarily.

**Why it matters:** Engineering managers plan capacity on false numbers — same trust class as Teams' "142 issues" and Projects fake chart.

**User value:** Predictable sprint planning.

**Business value:** Credible positioning vs Linear/Jira reports.

**Acceptance criteria:**

- [x] Velocity = average of per-sprint `completedPoints` over last N completed sprints
- [x] Do not divide lifetime done points by sprint count
- [x] Hide or label metric until AGILE-P0-004 snapshots exist (labeled "Live attribution"; prefers `metrics` snapshots when present)
- [x] Unit/integration test for known fixture (e.g. sprint A=20, B=10 → velocity 15)

**Fix shipped:**

- [x] `shared/sprintMetrics.ts` — `computeAverageVelocity` / per-sprint helpers
- [x] `Reports.tsx` uses per-sprint avg (last 6 completed); shows `—` when no sample
- [x] Org-wide done points no longer used for velocity; UI copy clarifies formula
- [x] Ready for AGILE-P0-004: prefers `sprint.metrics.completedPoints` when set
- [x] `shared/sprintMetrics.test.ts` — 9 tests including 20+10→15 regression

**Files:** `shared/sprintMetrics.ts`, `shared/sprintMetrics.test.ts`, `client/pages/Reports.tsx`, `client/hooks/useTasks.ts`

---

#### AGILE-P0-004 — Persist sprint metrics snapshot on complete


| Field        | Value                  |
| ------------ | ---------------------- |
| **Priority** | P0                     |
| **Category** | Data model / reporting |
| **Effort**   | M                      |
| **Phase**    | MVP                    |
| **Status**   | ✅ Done                 |
| **Bug**      | BUG-AGILE-004          |
| **Owner**    | *TBD*                  |


**Problem:** Completing a sprint moves incomplete tasks away and leaves no frozen record of committed vs completed points. Historical analytics cannot be reconstructed reliably after carry-over.

**Why it matters:** Without snapshots, burndown/velocity/history drift forever.

**User value:** Sprint history you can trust in retrospectives.

**Business value:** Unlocks real reports and forecasting later.

**Acceptance criteria:**

- [x] On complete, store `committedPoints`, `completedPoints`, `carryOverCount`, `carryOverPoints` on Sprint
- [x] Done tasks remain attributed to completed sprint for reporting
- [x] Reports read snapshots for COMPLETED sprints
- [x] Migration optional: backfill best-effort or show "no history" for old sprints

**Fix shipped:**

- [x] `Sprint.metrics` subdocument + model re-register for schema refresh
- [x] `completeSprint` snapshots via `buildSprintMetricsSnapshot` **before** carry-over moves
- [x] Done tasks stay on completed sprint; incomplete → backlog / next sprint
- [x] Reports prefer snapshots (P0-003); shows Snapshot badge + carry-over copy
- [x] Old sprints without metrics fall back to live attribution ("Live attribution" chip)
- [x] Unit tests: snapshot builder + complete route

**Files:** `server/models/Sprint.ts`, `server/routes/sprints.ts`, `shared/sprintMetrics.ts`, `client/pages/Reports.tsx`, `server/tests/sprints.test.ts`

---

#### AGILE-P0-005 — Unify board IA (`/tasks` vs `/scrum`)


| Field        | Value                         |
| ------------ | ----------------------------- |
| **Priority** | P0                            |
| **Category** | UX / information architecture |
| **Effort**   | M                             |
| **Phase**    | MVP                           |
| **Status**   | ✅ Done                        |
| **Bug**      | BUG-AGILE-005                 |
| **Owner**    | *TBD*                         |


**Problem:** `/tasks` and `/scrum` are near-duplicate boards. Scrum adds burndown and socket listeners but is **not** in the main sidebar (PROD-RM-005). Users miss realtime + charts; navigational confusion.

**Why it matters:** Duplicate surfaces increase maintenance and hide critical delivery UI.

**User value:** One obvious place to run the sprint.

**Business value:** Cleaner product story; less support confusion.

**Acceptance criteria:**

- [x] Single primary board route (prefer `/tasks`)
- [x] Burndown as collapsible panel / tab on board when sprint active
- [x] Socket listeners on the primary board
- [x] `/scrum` redirects to unified board (or removed from router)
- [x] Sidebar label clarified (e.g. "Board" / "Sprint board")

**Fix shipped:**

- [x] `/tasks` is the only board; burndown lives on Dashboard (not under the board)
- [x] `/scrum` → `Navigate` to `/tasks`; `ScrumBoard.tsx` removed
- [x] Sidebar / platform nav / header label: **Board**
- [x] Doc sprint links → `/tasks`
- [x] Socket listeners via `useTaskSprintRealtime` (server emit in AGILE-P1-001)

**Files:** `client/pages/Tasks.tsx`, `client/App.tsx`, `client/components/layout/Sidebar.tsx`, `shared/platformNavModules.ts`, `client/lib/planFeatures.ts`

---

#### AGILE-P0-006 — Honest Starter plan sprint limits (3 free + complete)


| Field        | Value                     |
| ------------ | ------------------------- |
| **Priority** | P0                        |
| **Category** | Product / monetization UX |
| **Effort**   | S                         |
| **Phase**    | MVP                       |
| **Status**   | ✅ Done                    |
| **Bug**      | BUG-AGILE-006             |
| **Owner**    | *shipped*                 |


**Problem:** Starter had `canCompleteSprint: false` and only 1 open sprint — users could start a sprint and get stuck mid-loop after the 30-day Business trial.

**Why it matters:** Breaks the core Scrum loop on the free tier; feels like a product bug. Most trial users churn or convert within ~1 month; Starter should still feel usable.

**Decision:** Starter gets **3 open sprints free** (ACTIVE + PLANNED) and `**canCompleteSprint: true`**. Upgrade pressure is sprint count + locked modules (reports, chat, etc.), not trapping mid-sprint.

**Acceptance criteria:**

- [x] Starter `maxActiveSprints: 3`, `canCompleteSprint: true` in `plans.ts` (effective limits)
- [x] Create-sprint UX shows “3 open sprints free” usage on Starter
- [x] Pricing / subscription docs match limits
- [x] Complete Sprint visible on Starter; phase3 gate test expects complete allowed
- [x] Decision logged

**Files:** `server/constants/plans.ts`, `client/components/tasks/SprintForm.tsx`, `client/pages/Backlog.tsx`, `client/components/pricing-page/PricingCards.tsx`, `server/scripts/test-phase3-api.ts`

---

### P1 — High (core product gaps)

#### AGILE-P1-001 — Server-emit realtime; listen on Tasks + Backlog


| Field        | Value                    |
| ------------ | ------------------------ |
| **Priority** | P1                       |
| **Category** | Realtime / collaboration |
| **Effort**   | M                        |
| **Phase**    | MVP                      |
| **Status**   | ✅ Done                   |
| **Bug**      | BUG-AGILE-007            |
| **Owner**    | *TBD*                    |


**Problem:** Mutations emitted `task-updated` / `sprint-updated` from the **client** after REST. Boards that did not subscribe stayed stale. Fragile vs Chat’s server-authoritative broadcast.

**Why it matters:** Multi-tab / multi-user boards stay stale.

**User value:** Live board without refresh.

**Business value:** Parity expectation vs Linear.

**Acceptance criteria:**

- [x] Server emits after successful task/sprint mutations
- [x] Tasks + Backlog invalidate/refetch on events
- [x] Client emit removed
- [ ] Two-browser live test passes *(manual QA)*

**Fix shipped:**

- [x] `server/services/taskBroadcast.ts` — `broadcastTaskUpdated` / `broadcastSprintUpdated` via `emitToOrgRoom`
- [x] Wired on task + sprint mutation routes
- [x] Removed client socket relay in `signaling.ts` and client emits in `useTasks` mutations
- [x] `useTaskSprintRealtime()` on `/tasks` and `/backlog` (org room from `user:init`)
- [x] Unit tests for broadcast helper

**Files:** `server/services/taskBroadcast.ts`, `server/routes/tasks.ts`, `server/routes/sprints.ts`, `server/signaling.ts`, `client/hooks/useTasks.ts`, `client/pages/Tasks.tsx`, `client/pages/Backlog.tsx`

---

#### AGILE-P1-002 — Normalize assignees to user IDs only


| Field        | Value               |
| ------------ | ------------------- |
| **Priority** | P1                  |
| **Category** | Data integrity / UX |
| **Effort**   | M                   |
| **Phase**    | MVP                 |
| **Status**   | ✅ Done              |
| **Bug**      | BUG-AGILE-008       |
| **Owner**    | *TBD*               |


**Problem:** `assignees: string[]` stores mixed ids, emails, and display names. "Only my issues" filter checks id OR email OR full name — fragile and filter-breaking after renames.

**Why it matters:** Wrong filter results; broken workload later.

**User value:** Reliable "my issues" and assignee chips.

**Business value:** Prerequisite for workload analytics.

**Fix shipped:**

- [x] API accepts/stores user ObjectIds only (Zod + org membership check)
- [x] UI resolves names via members map (`shared/assignees.ts`)
- [x] Migration script: `pnpm migrate:task-assignees` (`DRY_RUN=1` supported)
- [x] Filter / “my issues” uses id only (Tasks, Backlog, Dashboard)

**Files:** `shared/assignees.ts`, `server/lib/taskAssignees.ts`, `server/routes/tasks.ts`, `server/scripts/migrate-task-assignees.ts`, `client/pages/Tasks.tsx`, `Backlog.tsx`, `Dashboard.tsx`, `TaskForm.tsx`, `TaskDetailDialog.tsx`, `TaskCard.tsx`

---

#### AGILE-P1-003 — Fix or remove "Recently updated" filter


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P1            |
| **Category** | UX / dead UI  |
| **Effort**   | S             |
| **Phase**    | MVP           |
| **Status**   | ✅ Done        |
| **Bug**      | BUG-AGILE-009 |
| **Owner**    | *TBD*         |


**Problem:** `recentlyUpdated` state was toggled and listed in active filters / deps, but **never applied** inside `filteredTasks` in `Tasks.tsx`.

**Why it matters:** Dead control erodes trust (same class as Projects filter button before fix).

**User value:** Filter works or is gone.

**Business value:** Honest UI.

**Acceptance criteria:**

- [x] Either filter by `updatedAt` within N days OR remove the control
- [x] Active filter chips match actual filter logic

**Fix shipped:**

- [x] Filter keeps tasks with `updatedAt` (fallback `createdAt`) within the last **24 hours**
- [x] Button `title` documents window; active-filter debug value = `"last 24 hours"`
- [x] Clear-all still resets the toggle

**Files:** `client/pages/Tasks.tsx`

---

#### AGILE-P1-004 — Optional `projectId` on Sprint + filters


| Field        | Value                    |
| ------------ | ------------------------ |
| **Priority** | P1                       |
| **Category** | Integration / data model |
| **Effort**   | M                        |
| **Phase**    | MVP                      |
| **Status**   | ✅ Done                   |
| **Bug**      | BUG-AGILE-010            |
| **Owner**    | *TBD*                    |


**Problem:** Sprints are org-global. Projects link only via tasks. Reports/board cannot scope a sprint to a project cleanly ([PROJECTS audit](./PROJECTS_QA_AUDIT_AND_TASKS.md)).

**Why it matters:** Multi-project orgs cannot run project-scoped delivery.

**User value:** Filter backlog/board/reports by project sprint.

**Business value:** Closes Projects ↔ Agile gap.

**Fix shipped:**

- [x] Optional `Sprint.projectId` with org validation (`validateOrgProjectId`)
- [x] Sprint form project picker (+ default from `?projectId=`)
- [x] Backlog / Board / Reports respect sprint project scope (org-wide + matching)
- [x] Index `{ organizationId, projectId }`; `GET /api/sprints?projectId=`

**Files:** `server/models/Sprint.ts`, `server/routes/sprints.ts`, `server/lib/orgProject.ts`, `shared/sprintProject.ts`, `SprintForm.tsx`, `SprintCard.tsx`, `Backlog.tsx`, `Tasks.tsx`, `Reports.tsx`

---

#### AGILE-P1-005 — Planning: planned points vs team capacity

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Sprint planning |
| **Effort** | M |
| **Phase** | MVP |
| **Status** | ✅ Done |
| **Bug** | — |
| **Owner** | _TBD_ |

**Problem:** Planning is "put cards in a bucket" with no capacity signal. Overcommit invisible until mid-sprint.

**Why it matters:** Scrum Masters cannot coach commitment.

**User value:** See planned points vs capacity before Start.

**Business value:** Differentiates from toy boards; ADO/Jira expectation.

**Fix shipped:**
- [x] Show sum of story points in planned sprint (`SprintCard`)
- [x] Capacity input on sprint form; default from avg velocity when available
- [x] Visual warn + bar when planned > capacity
- [x] No per-member capacity (team-level `capacityPoints` only)

**Files:** `server/models/Sprint.ts`, `server/routes/sprints.ts`, `shared/sprintMetrics.ts`, `SprintForm.tsx`, `SprintCard.tsx`

---

#### AGILE-P1-006 — Burndown correctness with snapshots + reopen

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Reporting |
| **Effort** | L |
| **Phase** | Phase 2 |
| **Status** | ✅ Done |
| **Bug** | BUG-AGILE-011 |
| **Owner** | _TBD_ |

**Problem:** Burndown approximates initial points from current sprint membership and subtracts on `STATUS_CHANGE` to done. Scope changes, reopen, and complete carry-over distort the chart.

**Why it matters:** Misleading mid-sprint health.

**User value:** Actionable burndown.

**Business value:** Report credibility.

**Fix shipped:**
- [x] Ideal line from committed baseline (completion snapshot when present; else reconstructed start remaining)
- [x] Remaining replays history: done, reopen, points edits, sprint scope changes
- [x] Completed sprints freeze actual at `metrics.completedAt` (carry-over cannot rewrite history)
- [x] UI caption + known-limitations note on charts

**Files:** `shared/burndown.ts`, `server/routes/sprints.ts` (`getBurndown`), `BurndownChart.tsx`, `SprintBurndownChart.tsx`, `Dashboard.tsx`

---

#### AGILE-P1-007 — Compound indexes for board/backlog queries

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Performance |
| **Effort** | S |
| **Phase** | MVP |
| **Status** | ✅ Done |
| **Bug** | BUG-AGILE-012 |
| **Owner** | _TBD_ |

**Problem:** Task has only `{ organizationId: 1 }`. Backlog/board/report queries filter by `sprintId`, status, rank without supporting compounds.

**Why it matters:** Latency cliffs as task count grows.

**User value:** Snappy board at 1k+ tasks.

**Business value:** Scale to Team/Business plans.

**Fix shipped:**
- [x] Indexes: `{ organizationId, sprintId }`, `{ organizationId, backlogRank }`, `{ organizationId, sprintId, status }` (+ `sprintRank` helper)
- [x] Query→index mapping reviewed (backlog / board list); `pnpm migrate:task-indexes` syncs + verifies

**Files:** `server/models/Task.ts`, `server/scripts/migrate-task-indexes.ts`, `server/tests/taskIndexes.test.ts`

**UI:** None — backend performance only (board/backlog feel faster at scale).

---

#### AGILE-P1-008 — Blocked flag + simple dependencies

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Task workflow |
| **Effort** | L |
| **Phase** | Phase 2 |
| **Status** | ✅ Done |
| **Bug** | — |
| **Owner** | _TBD_ |

**Problem:** No way to mark blocked or link blocked-by/blocks. Real engineering workflows stall without visibility.

**Why it matters:** Developers and SMs cannot surface impediments on the board.

**User value:** Blocked badge + dependency list on detail.

**Business value:** Closes gap vs Linear/Jira for eng teams.

**Fix shipped:**
- [x] `isBlocked` + `blockedBy: ObjectId[]` on Task
- [x] Board / backlog **Blocked** badge
- [x] Prevent Done while blocked (board drag + detail save + API 400)
- [x] Cycle detection on dependency link create

**Files:** `shared/taskDependencies.ts`, `server/lib/taskBlocked.ts`, `server/models/Task.ts`, `server/routes/tasks.ts`, `TaskCard.tsx`, `TaskBoard.tsx`, `TaskDetailDialog.tsx`, `BacklogTaskItem.tsx`

---

#### AGILE-P1-009 — Labels + filter

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Backlog / board |
| **Effort** | M |
| **Phase** | Phase 2 |
| **Status** | ✅ Done |
| **Bug** | — |
| **Owner** | _TBD_ |

**Problem:** No labels/tags. Filtering limited to epic/type/assignee/search.

**Why it matters:** Cross-cutting work (platform, tech-debt) hard to find.

**User value:** Tag and filter by label.

**Business value:** Grooming efficiency.

**Fix shipped:**
- [x] Multi labels on task (`Task.labels` ObjectId refs)
- [x] Org Label model + CRUD (`GET/POST/PATCH/DELETE /api/labels`)
- [x] Board + backlog filter by label
- [x] Badges on board/backlog cards; picker on form + detail

**Files:** `shared/taskLabels.ts`, `server/models/Label.ts`, `server/routes/labels.ts`, `server/models/Task.ts`, `server/routes/tasks.ts`, `TaskLabelPicker.tsx`, `TaskForm.tsx`, `TaskDetailDialog.tsx`, `TaskCard.tsx`, `BacklogTaskItem.tsx`, `Tasks.tsx`, `Backlog.tsx`

---

#### AGILE-P1-010 — Bulk edit (assignee, priority, points, labels)

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Backlog grooming |
| **Effort** | M |
| **Phase** | Phase 2 |
| **Status** | ✅ Done |
| **Bug** | — |
| **Owner** | _TBD_ |

**Fix shipped:**
- [x] `PATCH /api/tasks/bulk` — assignees, priority, storyPoints, labels (org-scoped, write-gated)
- [x] Sticky bar: Priority / Points / Assignee / Labels + Move to sprint
- [x] Toast with updated count

**Files:** `server/routes/tasks.ts`, `server/index.ts`, `useTasks.ts` (`useBulkUpdateTasks`), `Backlog.tsx`

---

#### AGILE-P1-011 — Carry-over rate + predictability on Reports

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Reporting |
| **Effort** | M |
| **Phase** | MVP |
| **Status** | ✅ Done |
| **Bug** | — |
| **Owner** | _TBD_ |

**Fix shipped:**
- [x] `computeDeliveryPredictability` — done/committed + carry-over rate
- [x] Reports strip + series (empty until ≥2 completed sprints with commitment)
- [x] Prefers sprint metric snapshots

**Files:** `shared/sprintMetrics.ts`, `client/pages/Reports.tsx`

---

#### AGILE-P1-012 — Shared Task/Sprint types + cursor pagination

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Technical debt / performance |
| **Effort** | M |
| **Phase** | MVP |
| **Status** | ✅ Done |
| **Bug** | — |
| **Owner** | _TBD_ |

**Fix shipped:**
- [x] Types in `shared/tasks.ts` (`TaskDto`, `SprintDto`); hooks re-export
- [x] `GET /api/tasks` + `/api/tasks/backlog` support `limit` + `cursor`
- [x] Backlog client uses infinite query (page 100) and auto-fetches remaining pages

**Files:** `shared/tasks.ts`, `server/routes/tasks.ts`, `client/hooks/useTasks.ts`

---

#### AGILE-P1-013 — Backlog DnD polish (feel + planning UX)

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Backlog / UX |
| **Effort** | M |
| **Phase** | Phase 2 |
| **Status** | ✅ Done |
| **Bug** | BUG-AGILE-013 |
| **Owner** | _TBD_ |

**Problem:** Backlog drag-and-drop works functionally but feels stiff vs Jira/Linear.

**Fix shipped:**
- [x] Optimistic move/reorder + toast; rollback on error
- [x] Drop indicator line + stronger `isOver` highlight
- [x] Row-level drag (distance 10) + larger grip
- [x] `closestCorners` collision
- [x] Sticky multi-select bar: Move to sprint
- [x] Sortable items = visible filtered backlog IDs
- [x] Row ⋮ menu Move to sprint / backlog
- [x] Backlog-first layout for grooming → sprint drop

**Files:** `useTasks.ts`, `Backlog.tsx`, `BacklogTaskItem.tsx`, `SprintCard.tsx`

---

### P2 — Medium

#### AGILE-P2-001 — WIP limits per column


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P2            |
| **Category** | Kanban        |
| **Effort**   | M             |
| **Phase**    | Phase 2       |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |


**Problem:** No WIP limits — cannot run pull-system coaching.

**Acceptance criteria:** Configurable per-status WIP; warn or block on exceed (org setting).

**Files:** org settings or sprint settings, `TaskBoard.tsx`

---

#### AGILE-P2-002 — Swimlanes (assignee / priority / epic)


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P2            |
| **Category** | Kanban        |
| **Effort**   | L             |
| **Phase**    | Phase 2       |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |


**Problem:** Flat columns only; hard to scan ownership.

**Acceptance criteria:** Toggle swimlane mode without breaking DnD.

---

#### AGILE-P2-003 — Team workload view


| Field        | Value          |
| ------------ | -------------- |
| **Priority** | P2             |
| **Category** | Team analytics |
| **Effort**   | L              |
| **Phase**    | Phase 2        |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*          |


**Problem:** No assignee load by points/count in active sprint.

**Acceptance criteria:** Workload panel: points + count per member; depends on AGILE-P1-002.

---

#### AGILE-P2-004 — Burnup chart


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P2            |
| **Category** | Reporting     |
| **Effort**   | M             |
| **Phase**    | Phase 2       |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |


**Problem:** Only burndown; scope increase invisible.

**Acceptance criteria:** Burnup with completed vs total scope over sprint dates.

---

#### AGILE-P2-005 — Cycle time / lead time from TaskHistory


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P2            |
| **Category** | Reporting     |
| **Effort**   | L             |
| **Phase**    | Phase 2       |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |


**Problem:** No flow metrics for continuous improvement.

**Acceptance criteria:** Median cycle time (in-progress→done) and lead time (created→done) for last N sprints.

---

#### AGILE-P2-006 — Saved filters


| Field        | Value            |
| ------------ | ---------------- |
| **Priority** | P2               |
| **Category** | Search / filters |
| **Effort**   | M                |
| **Phase**    | Phase 2          |
| **Status**   | ✅ Done    |
| **Owner**    | *TBD*            |


**Problem:** Filters reset; no personal/org saved views.

**Acceptance criteria:** Save named filter set; apply from dropdown.

**Shipped:** localStorage Views on Tasks + Backlog.

---

#### AGILE-P2-007 — Command palette + board shortcuts


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P2            |
| **Category** | UX / speed    |
| **Effort**   | L             |
| **Phase**    | Phase 2       |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |


**Problem:** Far from Linear keyboard speed; high click tax on Review path.

**Acceptance criteria:** `Cmd/Ctrl+K` create/search; board keys for status (documented).

---

#### AGILE-P2-008 — Sprint templates + retrospective notes


| Field        | Value           |
| ------------ | --------------- |
| **Priority** | P2              |
| **Category** | Sprint ceremony |
| **Effort**   | M               |
| **Phase**    | Phase 2         |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*           |


**Problem:** No templates; no retro capture on complete.

**Acceptance criteria:** Template (duration + default goal); `retrospective` text on sprint after complete.

---

#### AGILE-P2-009 — Due-date / sprint-end reminders


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P2            |
| **Category** | Automation    |
| **Effort**   | M             |
| **Phase**    | Phase 2       |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |


**Problem:** No reminders when sprint ends or tasks overdue.

**Acceptance criteria:** In-app (and optional email) T-2 / T-0 sprint reminders; overdue digest.

---

#### AGILE-P2-010 — Light automation (status → notify / assign)


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P2            |
| **Category** | Automation    |
| **Effort**   | L             |
| **Phase**    | Phase 2       |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |


**Problem:** No rules engine; manual busywork.

**Acceptance criteria:** 3–5 preset rules (e.g. on Review notify admins); defer full Jira-like engine to P3.

---

### P3 — Future / enterprise

#### AGILE-P3-001 — Project-level roles / sprint visibility


| Field        | Value          |
| ------------ | -------------- |
| **Priority** | P3             |
| **Category** | Security / IAM |
| **Effort**   | XL             |
| **Phase**    | Enterprise     |
| **Status**   | ✅ Done  |
| **Owner**    | *TBD*          |


**Problem:** Only org roles (`owner|admin|member`); no project/sprint-scoped permissions.


**Shipped:** `memberRoles`, sprintVisibility, PATCH members/settings, ProjectModal.

---

#### AGILE-P3-002 — Configurable workflows


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P3            |
| **Category** | Workflow      |
| **Effort**   | XL            |
| **Phase**    | Enterprise    |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |


**Problem:** Hardcoded 4 statuses. Jira parity temptation — **defer** until enterprise demand proven.

**Decision lean:** Keep Linear-like fixed flow for SMB; schemes only if enterprise deals require.


**Shipped:** Org workflow status label/visibility overrides; fixed keys.

---

#### AGILE-P3-003 — Audit log UI for sprint/task admin actions


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P3            |
| **Category** | Compliance    |
| **Effort**   | L             |
| **Phase**    | Enterprise    |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |



**Shipped:** Sprint/task/agile activity logs; Settings → Activity (admin).

---

#### AGILE-P3-004 — Advanced forecasting (Monte Carlo)


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P3            |
| **Category** | Analytics     |
| **Effort**   | XL            |
| **Phase**    | Enterprise    |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |



**Shipped:** `shared/monteCarlo` + GET /api/reports/forecast; Reports panel.

---

#### AGILE-P3-005 — Cross-project portfolio sprints


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P3            |
| **Category** | Portfolio     |
| **Effort**   | XL            |
| **Phase**    | Enterprise    |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |



**Shipped:** Sprint `projectIds[]` + filter helpers.

---

#### AGILE-P3-006 — Custom fields


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P3            |
| **Category** | Extensibility |
| **Effort**   | XL            |
| **Phase**    | Enterprise    |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |



**Shipped:** CustomField CRUD + Task.customFields; board Fields tab.

---

#### AGILE-P3-007 — Compliance export + escaped defect reports


| Field        | Value           |
| ------------ | --------------- |
| **Priority** | P3              |
| **Category** | QA / compliance |
| **Effort**   | L               |
| **Phase**    | Enterprise      |
| **Status**   | ✅ Done   |
| **Owner**    | *TBD*           |



**Shipped:** export.csv + escaped-defects APIs; Reports UI.

---

#### AGILE-P3-008 — Full automation rule engine


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P3            |
| **Category** | Automation    |
| **Effort**   | XL            |
| **Phase**    | Enterprise    |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |



**Shipped:** automationRules engine on status change; board Automation tab.

---

## Defect register


| Bug ID        | Severity | Summary                                      | Task         | Status       |
| ------------- | -------- | -------------------------------------------- | ------------ | ------------ |
| BUG-AGILE-001 | Critical | Sprint list unscoped when org header missing | AGILE-P0-001 | ✅ Fixed      |
| BUG-AGILE-002 | Critical | Task GET soft org filter                     | AGILE-P0-002 | ✅ Fixed      |
| BUG-AGILE-003 | Critical | Reports velocity formula wrong               | AGILE-P0-003 | ✅ Fixed      |
| BUG-AGILE-004 | Critical | No sprint metric snapshot on complete        | AGILE-P0-004 | ✅ Fixed      |
| BUG-AGILE-005 | High     | Duplicate `/tasks` vs `/scrum` IA            | AGILE-P0-005 | ✅ Fixed      |
| BUG-AGILE-006 | High     | Starter mid-loop trap (complete locked)      | AGILE-P0-006 | ✅ Fixed      |
| BUG-AGILE-007 | High     | Client-emit realtime; Tasks/Backlog silent   | AGILE-P1-001 | ✅ Fixed      |
| BUG-AGILE-008 | Medium   | Assignees mixed identity types               | AGILE-P1-002 | ✅ Fixed      |
| BUG-AGILE-009 | Medium   | Recently updated filter dead                 | AGILE-P1-003 | ✅ Fixed      |
| BUG-AGILE-010 | High     | Sprint has no projectId                      | AGILE-P1-004 | ✅ Fixed      |
| BUG-AGILE-011 | Medium   | Burndown approximate / fragile               | AGILE-P1-006 | ✅ Fixed |

| BUG-AGILE-012 | Medium   | Missing compound indexes                     | AGILE-P1-007 | ✅ Fixed      |
| BUG-AGILE-013 | Medium   | Backlog DnD feels stiff / easy to miss drops | AGILE-P1-013 | ✅ Fixed      |
---

## QA phase tracker


| Phase  | Focus                         | Status    |
| ------ | ----------------------------- | --------- |
| QA-A01 | Architecture transitions      | ⬜ Not run |
| QA-A02 | Backlog grooming              | ⬜ Not run |
| QA-A03 | Sprint planning / start       | ⬜ Not run |
| QA-A04 | Kanban DnD + roles            | ⬜ Not run |
| QA-A05 | Task workflow / submissions   | ⬜ Not run |
| QA-A06 | Sprint complete / carry-over  | ⬜ Not run |
| QA-A07 | Reports / velocity accuracy   | ⬜ Not run |
| QA-A08 | Burndown                      | ⬜ Not run |
| QA-A09 | UX / IA / empty states        | ⬜ Not run |
| QA-A10 | Search / filters              | ⬜ Not run |
| QA-A11 | Realtime multi-tab            | ⬜ Not run |
| QA-A12 | Edge cases / lifecycle        | ⬜ Not run |
| QA-A13 | Security / tenancy            | ⬜ Not run |
| QA-A14 | Performance @ 1k / 10k tasks  | ⬜ Not run |
| QA-A15 | Plan gates (Starter complete) | ⬜ Not run |
| QA-A16 | Project scoping               | ⬜ Not run |


---

### QA-A03 — Sprint planning / start (⬜ Not run)


| Test ID    | Scenario                             | Expected                     | Status |
| ---------- | ------------------------------------ | ---------------------------- | ------ |
| QA-A03-001 | Create sprint with goal + dates      | PLANNED sprint appears       | ⬜      |
| QA-A03-002 | DnD backlog item into planned sprint | `sprintId` set; rank updated | ⬜      |
| QA-A03-003 | Start sprint while another ACTIVE    | 400 — complete first         | ⬜      |
| QA-A03-004 | Start on Starter at limit            | Gate / upgrade message       | ⬜      |
| QA-A03-005 | Planned points exceed capacity       | Warning (after AGILE-P1-005) | ⬜      |


---

### QA-A04 — Kanban DnD + roles (⬜ Not run)


| Test ID    | Scenario                                 | Expected                 | Status |
| ---------- | ---------------------------------------- | ------------------------ | ------ |
| QA-A04-001 | Member drag To Do → In Progress          | Success                  | ⬜      |
| QA-A04-002 | Member drag to Review without submission | Rejected client + server | ⬜      |
| QA-A04-003 | Member drag to Done                      | 403                      | ⬜      |
| QA-A04-004 | Admin mark Done                          | Success                  | ⬜      |
| QA-A04-005 | Board with no active sprint              | Honest empty / CTA       | ⬜      |


---

### QA-A06 — Sprint complete (⬜ Not run)


| Test ID    | Scenario                           | Expected                                           | Status               |
| ---------- | ---------------------------------- | -------------------------------------------------- | -------------------- |
| QA-A06-001 | Complete with open tasks → backlog | Incomplete leave sprint                            | ⬜                    |
| QA-A06-002 | Complete → next sprint             | Incomplete move to target                          | ⬜                    |
| QA-A06-003 | Done tasks stay attributed         | Snapshot / history correct                         | ✅ After AGILE-P0-004 |
| QA-A06-004 | Starter complete + 3 free          | Complete works; create capped at 3 with clear copy | ✅ After AGILE-P0-006 |
| QA-A06-005 | Delete sprint                      | Tasks → backlog                                    | ⬜                    |


---

### QA-A07 — Reports / velocity (⬜ Not run)


| Test ID    | Scenario                                       | Expected                             | Status      |
| ---------- | ---------------------------------------------- | ------------------------------------ | ----------- |
| QA-A07-001 | Fixture: sprint A completed 20, B completed 10 | Avg velocity 15 — **not** lifetime/2 | ✅ Automated |
| QA-A07-002 | Org with done tasks outside sprints            | Does not inflate velocity            | ✅ Automated |
| QA-A07-003 | < 2 completed sprints                          | Honest empty / limited state         | ⬜           |
| QA-A07-004 | Starter opens Reports                          | Feature gate                         | ⬜           |


---

### QA-A13 — Security (⬜ Not run)


| Test ID    | Scenario                           | Expected | Status      |
| ---------- | ---------------------------------- | -------- | ----------- |
| QA-A13-001 | Unauthenticated GET `/api/sprints` | 401      | ✅ Automated |
| QA-A13-002 | Org A reads Org B sprint           | 404      | ✅ Automated |
| QA-A13-003 | Unauthenticated PATCH sprint       | 401      | ✅ Automated |
| QA-A13-004 | Unauthenticated GET `/api/tasks`   | 401      | ✅ Automated |
| QA-A13-005 | Read-only org write task           | 403      | ⬜           |
| QA-A13-006 | Member sets status done via API    | 403      | ⬜           |


---

### QA-A12 — Edge cases (⬜ Not run)


| Test ID    | Scenario                       | Expected                              | Status |
| ---------- | ------------------------------ | ------------------------------------- | ------ |
| QA-A12-001 | Sprint deleted with tasks      | All → backlog                         | ⬜      |
| QA-A12-002 | Complete with no next sprint   | Resolution = backlog                  | ⬜      |
| QA-A12-003 | Member removed; still assignee | Orphan handling documented            | ⬜      |
| QA-A12-004 | Concurrent drag two tabs       | Last write wins / no crash            | ⬜      |
| QA-A12-005 | Network fail mid-DnD           | Rollback or toast                     | ⬜      |
| QA-A12-006 | Duplicate sprint names         | Allowed or validated (product choice) | ⬜      |


---

## Recommended automated tests

### Priority 1 — Security (Vitest + supertest)

```typescript
describe("sprints tenant isolation", () => {
  it("rejects unauthenticated GET /api/sprints");
  it("rejects cross-org sprint read by ID");
  it("rejects unauthenticated PATCH /api/sprints/:id");
  it("scopes list to caller organization only");
});

describe("tasks tenant isolation", () => {
  it("rejects unauthenticated GET /api/tasks");
  it("rejects cross-org task read by ID");
});
```

### Priority 2 — Sprint lifecycle + metrics

```typescript
describe("sprint complete snapshots", () => {
  it("stores committedPoints and completedPoints on complete");
  it("moves incomplete tasks to backlog or next sprint");
  it("does not count lifetime done points as velocity");
});
```

### Priority 3 — E2E (Playwright)

- Backlog → create sprint → DnD tasks → start → board visible
- Member cannot drag to Done; admin can
- Complete sprint → reports show snapshot velocity
- Starter complete shows upgrade CTA

---

## Recommended monitoring


| Metric                                             | Alert                        |
| -------------------------------------------------- | ---------------------------- |
| `sprints.list.latency` p95                         | > 500ms                      |
| `tasks.list.latency` p95                           | > 800ms                      |
| `sprints.cross_org_access_attempt`                 | > 0                          |
| `sprints.complete.errors`                          | > 0                          |
| `tasks.board.count` per org                        | > 2_000 (pagination trigger) |
| `reports.velocity.computed` with missing snapshots | > 0 after P0-004             |


---

## Release readiness checklist


| #   | Criterion                                        | Status |
| --- | ------------------------------------------------ | ------ |
| 1   | Sprint API auth hardened (AGILE-P0-001)          | ✅      |
| 2   | Task GET org required (AGILE-P0-002)             | ✅      |
| 3   | Velocity formula fixed (AGILE-P0-003)            | ✅      |
| 4   | Sprint metrics snapshots (AGILE-P0-004)          | ✅      |
| 5   | Board IA unified (AGILE-P0-005)                  | ✅      |
| 6   | Starter 3 free sprints + complete (AGILE-P0-006) | ✅      |
| 7   | Automated sprint tenancy tests                   | ❌      |
| 8   | Two-org penetration test on sprint/task APIs     | ❌      |


### Verdict


| Environment                             | Recommendation                                           |
| --------------------------------------- | -------------------------------------------------------- |
| **Multi-tenant production**             | 🚫 Complete P0 security (001–002) before exposure claims |
| **Marketing "Jira/Linear alternative"** | 🚫 Not until P0 + P1 trust/IA shipped                    |
| **Internal demo / single org Scrum**    | ⚠️ OK with disclaimer — velocity not trustworthy         |
| **After P0 complete**                   | ⚠️ Honest basic Scrum + secure APIs                      |
| **After P0 + P1**                       | ✅ Simple Scrum for SMB teams inside Kornest              |
| **Enterprise / replace Jira**           | Requires P2 + P3 (deps, WIP, roles, workflows, scale)    |


### Competitive conclusion


| Question                         | Answer                                               |
| -------------------------------- | ---------------------------------------------------- |
| Replace **Jira** today?          | **No**                                               |
| Replace **Linear** today?        | **No**                                               |
| Run Scrum for 5–15 people today? | **Yes, with caveats**                                |
| Overall audit verdict            | **⚠️ Good Foundation but Missing Critical Features** |


---

## Product roadmap (from audit)

### NOW — Critical (P0)

1. AGILE-P0-001 — Sprint API auth
2. AGILE-P0-002 — Task GET auth
3. AGILE-P0-003 — Fix velocity
4. AGILE-P0-004 — Sprint metric snapshots
5. AGILE-P0-005 — Unify `/tasks` + `/scrum`
6. AGILE-P0-006 — Starter 3 free sprints + complete allowed

### NEXT — High value (P1)

1. AGILE-P1-001 — Server realtime
2. AGILE-P1-002 — Assignee IDs only
3. AGILE-P1-003 — Fix dead recently-updated filter
4. AGILE-P1-004 — Sprint.projectId
5. AGILE-P1-005 — Capacity vs planned points
6. AGILE-P1-006 — Burndown correctness
7. AGILE-P1-007 — Compound indexes
8. AGILE-P1-008 — Blocked + dependencies
9. AGILE-P1-009 — Labels
10. AGILE-P1-010 — Bulk edit
11. AGILE-P1-011 — Predictability / carry-over reports
12. AGILE-P1-012 — Shared types + pagination
13. AGILE-P1-013 — Backlog DnD polish (optimistic, drop line, grab, multi-move bar)

### LATER — Phase 2 / Enterprise (P2/P3)

- WIP, swimlanes, workload, burnup, cycle/lead time  
- Saved filters, command palette, templates, retros, reminders  
- Light automation → full rule engine  
- Project roles, configurable workflows, audit UI, forecasting, custom fields

### AVOID

- Marketing as Jira/Linear replacement before P0+P1  
- Showing "avg velocity" while formula is wrong — hide or label experimental  
- Maintaining two full board pages long-term  
- Building Jira workflow schemes in MVP (complexity trap)  
- Fake charts / decorative analytics without snapshots  
- Kitchen-sink ClickUp feature parity  
- Client-authoritative realtime as the long-term model

---

## Decision log


| Date       | Decision                                                              | Rationale                                                                             |
| ---------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 2026-07-29 | AGILE-P3-001…008 shipped — roles, workflow labels, audit UI, Monte Carlo, portfolio projectIds, custom fields, export/escaped defects, automation rules | Enterprise spine pragmatic MVP |
| 2026-07-29 | Backlog saved Views (P2-006 parity) + AgileReminderService in vite.dev | Polish gaps closed |
| 2026-07-29 | AGILE-P2-001…010 shipped — WIP, swimlanes, workload, burnup, flow, saved filters, cmd palette, templates/retro, reminders, light automation | Phase 2 kanban + reports + ceremony + notify |
| 2026-07-29 | AGILE-P1-012 shipped — shared Task/Sprint types + cursor pagination | shared/tasks.ts; backlog infinite query |
| 2026-07-29 | AGILE-P1-011 shipped — predictability + carry-over on Reports | computeDeliveryPredictability; strip + series |
| 2026-07-29 | AGILE-P1-010 shipped — bulk edit assignees/priority/points/labels | PATCH /api/tasks/bulk; sticky bar actions |
| 2026-07-29 | AGILE-P1-013 shipped — Backlog DnD polish | Optimistic move; drop line; row drag; sticky Move; backlog-first |
| 2026-07-29 | AGILE-P1-013 tracked — Backlog DnD polish (BUG-AGILE-013) | UX review: functional but stiff; P0 feel fixes + sticky multi-move + Sortable/filter align |
| 2026-07-29 | AGILE-P1-009 shipped — org labels + board/backlog filter | Label model CRUD; Task.labels; picker + badges |
| 2026-07-29 | AGILE-P1-008 shipped — blocked flag + blockedBy dependencies | Badge on board/backlog; Done blocked; cycle detection |
| 2026-07-29 | AGILE-P1-007 shipped — Task compound indexes for board/backlog | org+sprint, org+backlogRank, org+sprint+status(+rank); migrate script |
| 2026-07-29 | AGILE-P1-006 shipped — burndown event replay + completion freeze      | Ideal from snapshot/start; reopen/points/scope; freeze actual at complete             |
| 2026-07-29 | AGILE-P1-005 shipped — planned points vs capacity                     | `capacityPoints` on sprint; form default from velocity; SprintCard warn               |
| 2026-07-29 | AGILE-P1-004 shipped — optional Sprint.projectId + filters            | Org validation; backlog/board/reports scope; form picker                              |
| 2026-07-29 | AGILE-P1-002 shipped — assignees are user ObjectIds only              | Zod + org membership on write; migrate script; filters id-only                        |
| 2026-07-29 | AGILE-P1-003 window = 24h (not 7d)                                    | Better match for “what moved today” on the active board                               |
| 2026-07-29 | AGILE-P1-003 shipped — Recently updated filter uses last 7 days       | Fixed dead toggle; filters by updatedAt/createdAt                                     |
| 2026-07-29 | AGILE-P1-001 shipped — server-authoritative task/sprint socket events | Matches Chat pattern; Tasks + Backlog listen; client emit removed                     |
| 2026-07-29 | AGILE-P0-006 — Starter: 3 open sprints free + complete allowed        | After ~1mo trial most churn/convert; don't trap mid-loop; upgrade via count + modules |
| 2026-07-28 | AGILE-P0-003 shipped — per-sprint avg velocity                        | Shared `computeAverageVelocity`; live attribution labeled until P0-004 snapshots      |
| 2026-07-28 | AGILE-P0-002 shipped — requireOrgContext on task GET routes           | Closes cross-org list/detail/history/activity leak                                    |
| 2026-07-28 | AGILE-P0-001 shipped — requireOrgContext on all sprint routes         | Closes cross-org list/update leak; aligns with Projects P0 pattern                    |
| 2026-07-28 | Verdict: ⚠️ Good Foundation but Missing Critical Features             | Core loop real; trust/security/IA block competitive claims                            |
| 2026-07-28 | Incremental delivery; no complete redesign                            | Preserve backlog → sprint → kanban spine                                              |
| 2026-07-28 | Prefer merge `/scrum` into `/tasks` panel                             | IA debt (PROD-RM-005); one board of record                                            |
| 2026-07-28 | Velocity requires sprint snapshots at complete                        | Client aggregation of lifetime done points is incorrect                               |
| 2026-07-28 | Do not build configurable workflows in MVP                            | Keep Linear-like fixed statuses; schemes are Enterprise-only                          |
| 2026-07-28 | Compete on simplicity + integrated workspace                          | Not feature parity with Jira/ClickUp                                                  |
| 2026-07-28 | Align sprint/task auth with Projects P0 pattern                       | Same empty-filter anti-pattern                                                        |


---

## Appendix — Ideal board hierarchy (target state)

**Primary nav**

1. Backlog (planning)
2. Board (active sprint + optional burndown panel)
3. Reports (snapshot-backed)

**Board first viewport**

1. Active sprint name + goal
2. Filter row (search, assignee, epic, type, label, project)
3. Columns: To Do · In Progress · Review · Done
4. Optional: burndown collapsed by default on mobile

**Avoid in first viewport:** duplicate "Scrum" nav item, decorative velocity that is wrong, dead filter chips.

---

## Appendix — Ideal sprint complete payload (target)

```typescript
Sprint {
  id, organizationId, name, goal,
  startDate, endDate,
  status: 'PLANNED' | 'ACTIVE' | 'COMPLETED',
  projectId?: string,
  capacityPoints?: number,
  metrics?: {
    committedPoints: number;
    completedPoints: number;
    carryOverCount: number;
    carryOverPoints: number;
    completedAt: string;
  };
  retrospective?: string;
}
```

---

## Appendix — Replacement blockers (ranked)


| Rank | Blocker                               | Blocks vs             | Impact      |
| ---- | ------------------------------------- | --------------------- | ----------- |
| 1    | Wrong velocity / no snapshots         | Jira, Linear, ADO     | Critical    |
| 2    | Sprint/task API tenancy gaps          | Enterprise            | Critical    |
| 3    | No dependencies / blocked             | Eng teams             | High        |
| 4    | Duplicate board IA + weak keyboard UX | Linear                | High        |
| 5    | Fragile realtime                      | Linear                | High        |
| 6    | No capacity / workload                | SM, ADO               | High        |
| 7    | Sprint–project disconnect             | Jira, ADO             | Medium–High |
| 8    | Missing labels / saved views / bulk   | ClickUp, Jira         | Medium      |
| 9    | No automation                         | Jira, ClickUp, Linear | Medium      |
| 10   | Scale (indexes, pagination)           | Growing orgs          | Medium      |


---

*End of Agile Delivery QA audit & task tracker.*