# Kornest — Teams: QA Audit & Task Tracker

**Created:** 2026-07-28  
**Last updated:** 2026-07-28  
**Scope:** Teams feature (`/teams`, `/teams/:id`) — organizational groups, member roster, cross-module integration, permissions, health, enterprise readiness  
**Auditors:** Product / UX / IAM / QA / technical audit (static code review)  
**Related:** [PROJECTS_QA_AUDIT_AND_TASKS.md](./PROJECTS_QA_AUDIT_AND_TASKS.md), [CHAT_QA_AUDIT_AND_TASKS.md](./CHAT_QA_AUDIT_AND_TASKS.md), [ORGANIZATION_AND_PROJECT_IDEAS.md](./ORGANIZATION_AND_PROJECT_IDEAS.md)

---

## How to use this document

1. **Review [Release readiness](#release-readiness-checklist)** before shipping Teams changes.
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


| Prefix         | Example        | Purpose                         |
| -------------- | -------------- | ------------------------------- |
| `TEAM-P0-###`  | `TEAM-P0-001`  | Engineering fix / security task |
| `QA-T##-###`   | `QA-T03-001`   | QA test case                    |
| `BUG-TEAM-###` | `BUG-TEAM-003` | Defect register entry           |


---

## Progress summary


| Category                    | Total  | Done  | In progress | Not started |
| --------------------------- | ------ | ----- | ----------- | ----------- |
| **P0 — Critical fixes**     | 7      | 7     | 0           | 0           |
| **P1 — High fixes**         | 12     | 12    | 0           | 0           |
| **P2 — Medium fixes**       | 10     | 0     | 0           | 10          |
| **P3 — Future / product**   | 8      | 0     | 0           | 8           |
| **QA phases (1–18)**        | 18     | 1     | 0           | 17          |
| **Total engineering tasks** | **37** | **19** | **0**       | **18**      |


### Ship recommendation


| Verdict                                  | Status                                                       |
| ---------------------------------------- | ------------------------------------------------------------ |
| **🚫 DO NOT POSITION AS ORG FOUNDATION** | Fake metrics, missing Settings tab, weak auth, no project FK |
| **🚫 SECURITY GAP**                      | Any org member can delete/mutate any team                    |
| **After P0 fixes**                       | ⚠️ Safe for basic team grouping with honest UI               |
| **After P0 + P1**                        | ✅ Teams can serve as integration hub for squads              |
| **Enterprise (500+ employees)**          | Requires P0 + P1 + P2 (pagination, departments, audit)       |


### Strategic verdict


| Option                | Decision                                                               |
| --------------------- | ---------------------------------------------------------------------- |
| Keep as-is            | ❌ No — fake metrics, dead Settings tab, weak auth, no project FK       |
| Improve incrementally | ✅ Yes — preferred delivery approach                                    |
| Partially redesign    | ✅ Yes — data model, permissions, detail page as hub                    |
| Complete redesign     | ❌ No — preserve routes, hooks, visual language, cross-module consumers |


---

## Executive summary

Kornest Teams today is a **lightweight member grouping layer**, not an organizational foundation. The UI positions Teams as the hub for departments, collaboration, and operational visibility — but the backend treats Teams as a **secondary tag** with minimal authorization, almost no cross-module ownership, and misleading analytics in places.

**What works:** Team CRUD API, member add/remove, polished listing cards with presence, org-level invite flow with billing gates, downstream consumption in Tasks, Notices, Leave, and Meetings.

**What blocks enterprise adoption:** No team-level RBAC, no `Project.teamId`, no audit trail, weak authorization on mutations, terminology collision ("team" = org, billing tier, chat, and sub-team), stubbed UI (Settings tab, Edit Team), no pagination/search at scale, and no cascade integrity on delete or org member removal.

### Key confirmed issues (code review)


| Issue                                                      | Severity | Verified              |
| ---------------------------------------------------------- | -------- | --------------------- |
| Any org member can PATCH/DELETE any team                   | Critical | ✅ Fixed (TEAM-P0-001) |
| `addTeamMember` accepts IDs without org validation         | Critical | 🔍 Code               |
| Delete team orphans `Task.teamId`, Notice refs             | Critical | 🔍 Code               |
| Hardcoded "142 issues resolved" on TeamDetail              | High     | ✅ Fixed (TEAM-P0-004) |
| Settings tab exists with no `TabsContent`                  | High     | 🔍 Code               |
| Edit Team menu item has no handler                         | High     | 🔍 Code               |
| No `Project.primaryTeamId` — member-overlap heuristic only | High     | ✅ Fixed (TEAM-P0-006) |
| Pending invites / role update hooks unused on Teams page   | Medium   | 🔍 Code               |
| Global search excludes teams                               | Medium   | 🔍 Code               |
| Org member removal leaves stale `Team.members[]`           | Medium   | 🔍 Code               |
| ~~TeamDetail mock projects~~                               | High     | ✅ Fixed (PROJ-P0-007) |


---

## Architecture reference

### Relationship model (actual)

```
Organization (workspace)
├── User (org role: owner | admin | member; department: free-text string)
├── Team (flat groups; members[] — no roles, no owner)
│     ├── Task.teamId (optional FK, weak validation, no list filter)
│     ├── Notice.audienceTeamIds[]
│     └── Leave policy bulk-assign by teamId
├── Project (NO teamId — linked via member overlap heuristic in UI)
├── Channel/Chat (NO teamId — org-scoped; "team chat" = org chat)
├── Meeting (NO teamId — bulk attendee pick by team name only)
├── Reports (NO team dimension)
└── OrgActivityLog (NO team events)
```

### Recommended relationship model (target)

```
Organization
├── Department (optional hierarchy — Phase 2)
├── Team (type, visibility, settings)
│     ├── TeamMember { role, joinedAt }  ← replaces members[]
│     ├── Project.primaryTeamId (+ contributingTeamIds[])
│     ├── Task.teamId (validated)
│     ├── Channel { teamId, type: team | announcement }
│     ├── Meeting (optional teamId)
│     └── TeamActivity / audit events
└── User (org membership + optional departmentId)
```

### Stack


| Layer               | Location                      | Notes                                              |
| ------------------- | ----------------------------- | -------------------------------------------------- |
| List page           | `client/pages/Teams.tsx`      | Team cards + org member directory (~1,200 LOC)     |
| Detail page         | `client/pages/TeamDetail.tsx` | Overview, Members, dead Settings tab               |
| Hooks (teams)       | `client/hooks/useTeams.ts`    | React Query CRUD                                   |
| Hooks (org members) | `client/hooks/useTeam.ts`     | Misnamed — org members/invites                     |
| Model               | `server/models/Team.ts`       | Minimal schema; `{ organizationId: 1 }` index only |
| API                 | `server/routes/teams.ts`      | 7 REST endpoints; weak auth on writes              |
| Task link           | `server/models/Task.ts`       | Optional `teamId`                                  |
| Leave link          | `server/routes/leave.ts`      | Policy assign + assignments enrichment             |
| Notice link         | `server/routes/notices.ts`    | Audience targeting                                 |
| Shared types        | `shared/api.ts`               | `Team`, `TeamCreateRequest`, `TeamUpdateRequest`   |
| Search              | `shared/search.ts`            | Teams **not** included                             |
| Routes              | `client/App.tsx`              | `/teams`, `/teams/:id`                             |


**No dedicated `client/components/teams/` folder** — all UI inline in page files.

### REST endpoints


| Method | Endpoint                           | Auth                | Write gate          | Role check       |
| ------ | ---------------------------------- | ------------------- | ------------------- | ---------------- |
| GET    | `/api/teams`                       | `x-user-id`         | —                   | Org member       |
| GET    | `/api/teams/:id`                   | `x-user-id`         | —                   | Org member       |
| POST   | `/api/teams`                       | `requireOrgContext` | `assertWriteAccess` | Any org member   |
| PATCH  | `/api/teams/:id`                   | `x-user-id`         | ❌ No                | ❌ Any org member |
| DELETE | `/api/teams/:id`                   | `x-user-id`         | ❌ No                | ❌ Any org member |
| POST   | `/api/teams/:id/members`           | `x-user-id`         | ❌ No                | ❌ Any org member |
| DELETE | `/api/teams/:id/members/:memberId` | `x-user-id`         | ❌ No                | ❌ Any org member |


**Missing endpoints:** list pagination/search, archive, health, stats, tasks-by-team, audit log, transfer ownership.

### Data model — Team (`server/models/Team.ts`)


| Field                     | Type         | Notes                                     |
| ------------------------- | ------------ | ----------------------------------------- |
| `name`                    | String       | Required; duplicate names allowed per org |
| `description`             | String       | Optional                                  |
| `icon`                    | String       | Default `"Users"`                         |
| `color`                   | String       | Default `"blue"`                          |
| `organizationId`          | ObjectId     | Required; indexed                         |
| `members`                 | `[ObjectId]` | Flat array; no roles, no join date        |
| `createdAt` / `updatedAt` | Date         | Via timestamps                            |


**Missing fields:** `ownerId`, `slug`, `type`, `visibility`, `archivedAt`, `departmentId`, `settings`, team-level roles.

### Terminology collision (important)


| Term "team" means           | Location                                       |
| --------------------------- | ---------------------------------------------- |
| Organization member         | `/api/auth/members`, `useTeam.ts`, invite copy |
| Billing plan tier           | `server/constants/plans.ts` — `"team"` plan    |
| Org-wide chat               | `shared/chat.ts`, Socket org rooms             |
| Sub-team / department group | `Team` model, `/teams` routes                  |


---

## Feature inventory


| Feature                        | Status           | QA notes                                              |
| ------------------------------ | ---------------- | ----------------------------------------------------- |
| Team list grid                 | ✅ Implemented    | No search/filter/sort on cards                        |
| Team cards                     | ✅ Implemented    | Presence, member count, online bar                    |
| Team create                    | ✅ Implemented    | Name, description, icon, color                        |
| Team edit                      | ➖ UI placeholder | Menu item; `useUpdateTeam` unused                     |
| Team delete                    | 🟡 Partial       | Card menu only; browser `confirm()`                   |
| Team detail — Overview         | ✅ Implemented | Real member/project/task counts from API                |
| Team detail — Members          | ✅ Implemented    | Add/remove org members                                |
| Team detail — Settings         | ➖ UI placeholder | Tab trigger; no content                               |
| Team detail — Projects tab     | ➖ N/A            | Removed (PROJ-P0-007); overview shows linked projects |
| Archive team                   | ➖ N/A            | Hard delete only                                      |
| Org member directory           | ✅ Implemented    | Search, team filter, status filter                    |
| Org invite                     | ✅ Implemented    | Billing/seat gating                                   |
| Pending invites UI             | ➖ N/A            | Hook queried, not rendered                            |
| Role change UI                 | ➖ N/A            | Hook imported, unused                                 |
| Transfer ownership (org)       | ✅ Implemented    | Owner only                                            |
| Transfer ownership (team)      | ➖ N/A            | No team owner concept                                 |
| Team-level roles               | ✅ Implemented   | admin/lead/member/viewer via TeamMember model           |
| Real-time presence             | ✅ Implemented    | Socket on member directory                            |
| Task assignment by team        | 🟡 Partial       | `Task.teamId` on create; no API filter                |
| Project ownership by team      | ➖ N/A            | Member-overlap heuristic only                         |
| Team chat channel              | ➖ N/A            | Org channels only                                     |
| Meeting bulk invite by team    | ✅ Consumer       | MeetingScheduler, RoomScheduler                       |
| Notice audience by team        | ✅ Consumer       | NoticeComposer, ChannelSidebar                        |
| Leave policy by team           | ✅ Consumer       | `leave.ts` assignments                                |
| Team health score              | ➖ N/A            | —                                                     |
| Team analytics / reports       | ➖ N/A            | —                                                     |
| Global search (teams)          | ➖ N/A            | Excluded from `shared/search.ts`                      |
| Favorites / pinned teams       | ➖ N/A            | —                                                     |
| Private teams                  | ➖ N/A            | All teams visible to org                              |
| Guest / external collaborators | ➖ N/A            | —                                                     |
| Bulk import members            | ➖ N/A            | —                                                     |
| Audit log (team events)        | ➖ N/A            | —                                                     |
| Department entity              | ➖ N/A            | `User.department` is free text                        |
| Pagination (teams list)        | ➖ N/A            | Full fetch                                            |
| Error state on fetch           | ➖ N/A            | Shows empty/not-found                                 |
| Automated tests                | ➖ N/A            | No team tests in `server/tests/`                      |


---

## Engineering task tracker

### P0 — Critical (ship blockers / trust breakers)

#### TEAM-P0-001 — Enforce authorization on team mutations


| Field        | Value          |
| ------------ | -------------- |
| **Priority** | P0             |
| **Category** | Security / IAM |
| **Effort**   | M              |
| **Phase**    | MVP            |
| **Status**   | ✅ Done         |
| **Bug**      | BUG-TEAM-001   |
| **Owner**    | *TBD*          |


**Problem:** Any authenticated org member can PATCH, DELETE, and modify membership on any team. `requireOrgAdmin` exists but is unused in `teams.ts`.

**Why it matters:** Non-admin users can dismantle teams; IDOR-style abuse within org.

**User value:** Teams are trustworthy containers managed by authorized leads.

**Business value:** Required for SOC2 / enterprise procurement.

**Acceptance criteria:**

- [x] PATCH/DELETE/add/remove require org admin OR team admin/lead (after TEAM-P0-005)
- [x] MVP interim: require `owner | admin` org role for all mutations
- [x] Automated test: member role cannot delete team
- [x] Automated test: cross-org team access returns 404

**Fix shipped:**

- [x] `requireTeamMutationAccess()` — `requireOrgAdmin` + `assertWriteAccess` on create/update/delete/add/remove
- [x] Team lookups scoped with `{ _id, organizationId }` helper
- [x] `server/tests/teams.test.ts` — 10 tests (403 for member mutations, 404 cross-org, admin/owner allowed)
- [x] UI: Create/Delete team and header Add Member gated to owner/admin

**Files:** `server/routes/teams.ts`, `server/lib/orgAdminAuth.ts`, `server/tests/teams.test.ts`, `client/pages/Teams.tsx`, `client/pages/TeamDetail.tsx`

---

#### TEAM-P0-002 — Validate member org membership on add


| Field        | Value                   |
| ------------ | ----------------------- |
| **Priority** | P0                      |
| **Category** | Security / multi-tenant |
| **Effort**   | S                       |
| **Phase**    | MVP                     |
| **Status**   | ✅ Done                  |
| **Bug**      | BUG-TEAM-002            |
| **Owner**    | *TBD*                   |


**Problem:** `addTeamMember` and `updateTeam` with `memberIds` accept any valid ObjectId without verifying the user belongs to the same organization.

**Why it matters:** Potential cross-org data leakage via member injection.

**User value:** Safe roster management.

**Business value:** Prevents compliance incident.

**Acceptance criteria:**

- [x] Reject member IDs not in caller's organization
- [x] Reject duplicate members
- [x] Validate all IDs in bulk `memberIds` replace
- [x] Test: cross-org user ID rejected with 400

**Files:** `server/routes/teams.ts`, `server/tests/teams.test.ts`

---

#### TEAM-P0-003 — Cascade cleanup on team delete and org member removal


| Field        | Value          |
| ------------ | -------------- |
| **Priority** | P0             |
| **Category** | Data integrity |
| **Effort**   | M              |
| **Phase**    | MVP            |
| **Status**   | ✅ Done         |
| **Bug**      | BUG-TEAM-003   |
| **Owner**    | *TBD*          |


**Problem:** Deleting a team hard-deletes without unsetting `Task.teamId`, `Notice.audienceTeamIds`, or `NoticeChannel.teamId`. Removing an org member does not scrub them from `Team.members[]`.

**Why it matters:** Orphaned FKs, ghost memberships, wrong leave assignments.

**User value:** Accurate rosters and reports.

**Business value:** Data trust at scale.

**Acceptance criteria:**

- [x] On team delete: unset `Task.teamId`, remove from notice audiences, clear channel teamId
- [x] On org member remove: `$pull` user from all team `members[]` in org
- [x] Test: delete team → tasks have null teamId
- [x] Test: remove org member → not in any team members array

**Files:** `server/routes/teams.ts`, `server/routes/auth.ts`, `server/services/teamCleanup.ts`

---

#### TEAM-P0-004 — Remove fake metrics; honest overview KPIs


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P0            |
| **Category** | UX / trust    |
| **Effort**   | S             |
| **Phase**    | MVP           |
| **Status**   | ✅ Done         |
| **Bug**      | BUG-TEAM-004   |
| **Owner**    | *TBD*          |


**Problem:** TeamDetail overview shows hardcoded **"142 issues resolved"** and **"Target: 200/month"** (`TeamDetail.tsx:273`). Undermines trust (same class of issue as Projects fake chart).

**Why it matters:** Managers make decisions on false data.

**User value:** Reliable dashboards.

**Business value:** Credible product positioning.

**Acceptance criteria:**

- [x] Remove hardcoded issue count and target
- [x] Replace with real task stats when `GET /api/tasks?teamId=` exists (TEAM-P1-002) OR hide metric until then
- [x] Empty state: "No task data yet" with honest copy
- [x] No fake percentages anywhere in Teams UI

**Fix shipped:**

- [x] Third overview KPI renamed to **Tasks Completed**
- [x] Counts derived from `useTasks()` filtered by `task.teamId === team.id` (client-side until TEAM-P1-002)
- [x] Empty copy: "No tasks tagged to this team yet"
- [x] When tasks exist: "{open} open · {total} total tagged to this team"

**Files:** `client/pages/TeamDetail.tsx`

---

#### TEAM-P0-005 — TeamMember join table with roles


| Field        | Value            |
| ------------ | ---------------- |
| **Priority** | P0               |
| **Category** | Data model / IAM |
| **Effort**   | L                |
| **Phase**    | MVP              |
| **Status**   | ✅ Done         |
| **Bug**      | BUG-TEAM-005   |
| **Owner**    | *TBD*          |


**Problem:** Flat `members[]` array provides no team roles, no join date, no invited-by tracking. UI shows org role as "team role."

**Why it matters:** Cannot delegate team admin; blocks permission model.

**User value:** Leads manage squads without org admin.

**Business value:** Scales delegation for 100+ teams.

**Acceptance criteria:**

- [x] New `TeamMember` model: `{ teamId, userId, role: admin|lead|member|viewer, joinedAt, invitedById? }`
- [x] Migration script: populate from existing `Team.members[]`; creator → admin
- [x] API returns populated members with team role and joinedAt
- [x] Deprecate direct `members[]` writes (keep synced or remove field)
- [x] Shared types updated in `shared/api.ts`

**Fix shipped:**

- [x] `server/models/TeamMember.ts` with unique `{ teamId, userId }` index
- [x] `server/services/teamMembers.ts` — CRUD, cache sync, legacy migration
- [x] Team routes use join table; `Team.members[]` kept as synced cache for list/leave/notices
- [x] Auto-migrate legacy teams on first teams API read; `pnpm migrate:team-members` script
- [x] `GET /api/teams/:id` returns `members[]` with `teamRole`, `joinedAt`, `orgRole`
- [x] TeamDetail shows team role badge + real joined dates
- [x] Org member removal clears TeamMember records

**Files:** `server/models/TeamMember.ts`, `server/services/teamMembers.ts`, `server/routes/teams.ts`, `server/routes/auth.ts`, `shared/api.ts`, `client/pages/TeamDetail.tsx`, `server/scripts/migrate-team-members.ts`

---

#### TEAM-P0-006 — Add `primaryTeamId` to Project model


| Field        | Value                    |
| ------------ | ------------------------ |
| **Priority** | P0                       |
| **Category** | Integration / data model |
| **Effort**   | M                        |
| **Phase**    | MVP                      |
| **Status**   | ✅ Done                   |
| **Bug**      | BUG-TEAM-006             |
| **Owner**    | *TBD*                    |


**Problem:** Projects have no team FK. TeamDetail infers projects via member overlap — inaccurate when project members diverge from team roster.

**Why it matters:** Wrong project lists; no team-scoped portfolio.

**User value:** Clear project ownership by squad.

**Business value:** Department capacity and P&L planning.

**Acceptance criteria:**

- [x] Add `primaryTeamId` (optional initially, required on new creates)
- [x] Project create/edit UI: team picker
- [x] TeamDetail uses FK-based project list, not heuristic
- [x] Validate teamId belongs to same org
- [x] Index: `{ primaryTeamId: 1 }`

**Files:** `server/models/Project.ts`, `server/routes/projects.ts`, `client/pages/TeamDetail.tsx`, `client/components/projects/ProjectModal.tsx`

---

#### TEAM-P0-007 — Align team write routes with featureGate


| Field        | Value              |
| ------------ | ------------------ |
| **Priority** | P0                 |
| **Category** | Security / billing |
| **Effort**   | S                  |
| **Phase**    | MVP                |
| **Status**   | ✅ Done             |
| **Bug**      | BUG-TEAM-007       |
| **Owner**    | *TBD*              |


**Problem:** Only `createTeam` uses `requireOrgContext` + `assertWriteAccess`. Update/delete/member routes use raw `x-user-id` with no read-only org gate.

**Why it matters:** Read-only orgs (trial ended, past due) can still mutate teams.

**User value:** Consistent billing enforcement.

**Business value:** Revenue protection.

**Acceptance criteria:**

- [x] All write routes use `requireOrgContext` + `assertWriteAccess`
- [x] Read routes use `requireOrgContext` (not raw header parse)
- [x] Align with projects/tasks auth pattern

**Files:** `server/routes/teams.ts`, `server/tests/teams.test.ts`

---

### P1 — High

#### TEAM-P1-001 — Transfer team ownership / admin


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P1            |
| **Category** | Lifecycle     |
| **Effort**   | M             |
| **Phase**    | MVP           |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |


**Problem:** No owner/admin field on Team. When team lead leaves, no reassignment path.

**Acceptance criteria:**

- [x] Team creator stored as initial admin (via TeamMember)
- [x] "Transfer team admin" action in Settings
- [x] Block delete team if sole admin unless org admin confirms
- [x] Activity log entry on transfer

**Depends on:** TEAM-P0-005

---

#### TEAM-P1-002 — Task list filter by `teamId`


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P1            |
| **Category** | Integration   |
| **Effort**   | S             |
| **Phase**    | MVP           |
| **Status**   | ✅ Done |
| **Bug**      | BUG-TEAM-008  |
| **Owner**    | *TBD*         |


**Problem:** `Task.teamId` exists but `GET /api/tasks` has no team filter.

**Acceptance criteria:**

- [x] `GET /api/tasks?teamId=` with org scope validation
- [x] TeamDetail overview shows real open/done counts from API
- [x] Deep link: `/tasks?teamId={id}`

**Files:** `server/routes/tasks.ts`, `client/pages/TeamDetail.tsx`, `client/pages/Tasks.tsx`

---

#### TEAM-P1-003 — Team list search, filter, and sort


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P1            |
| **Category** | Discovery     |
| **Effort**   | M             |
| **Phase**    | MVP           |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |


**Problem:** Team cards section has no search, filter, or sort. Unusable at 20+ teams.

**Acceptance criteria:**

- [x] Search by team name/description (client MVP OK)
- [x] Sort: name A–Z, member count, recently created
- [x] Filter: my teams (I'm a member), size threshold
- [x] URL query params for filter state (optional)

**Files:** `client/pages/Teams.tsx`, `client/lib/teamListFilters.ts`

---

#### TEAM-P1-004 — Surface pending invites and role management UI


| Field        | Value             |
| ------------ | ----------------- |
| **Priority** | P1                |
| **Category** | People management |
| **Effort**   | M                 |
| **Phase**    | MVP               |
| **Status**   | ✅ Done            |
| **Bug**      | BUG-TEAM-009      |
| **Owner**    | *TBD*             |


**Problem:** `useTeamInvites`, `useCancelInvite`, `useUpdateMemberRole` imported on Teams page but not rendered.

**Acceptance criteria:**

- [x] Pending invites table with cancel action
- [x] Role change dropdown for org members (admin/member)
- [x] Gated to owner/admin only

**Files:** `client/pages/Teams.tsx`

---

#### TEAM-P1-005 — Edit Team dialog and Settings tab


| Field        | Value          |
| ------------ | -------------- |
| **Priority** | P1             |
| **Category** | UX / lifecycle |
| **Effort**   | M              |
| **Phase**    | MVP            |
| **Status**   | ✅ Done  |
| **Bug**      | BUG-TEAM-010   |
| **Owner**    | *TBD*          |


**Problem:** Edit Team menu stub; Settings tab has no content; `useUpdateTeam` unused.

**Acceptance criteria:**

- [x] Edit dialog: name, description, icon, color (reuse create pattern)
- [x] Settings tab: edit metadata, archive (when TEAM-P2-010), delete with AlertDialog
- [x] Wire card menu "Edit Team" and header "Manage Team"
- [x] Replace browser `confirm()` with AlertDialog for delete

**Files:** `client/pages/Teams.tsx`, `client/pages/TeamDetail.tsx`

---

#### TEAM-P1-006 — Team detail task panel


| Field        | Value           |
| ------------ | --------------- |
| **Priority** | P1              |
| **Category** | Integration hub |
| **Effort**   | M               |
| **Phase**    | MVP             |
| **Status**   | ✅ Done   |
| **Owner**    | *TBD*           |


**Problem:** Team detail has no task slice despite task.teamId support.

**Acceptance criteria:**

- [x] Overview or dedicated section: top N open tasks for team
- [x] "View all tasks" → `/tasks?teamId={id}`
- [x] "Create task" with teamId pre-filled

**Depends on:** TEAM-P1-002

---

#### TEAM-P1-007 — Clarify information architecture: People vs Teams


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P1            |
| **Category** | UX / IA       |
| **Effort**   | M             |
| **Phase**    | MVP           |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |


**Problem:** "Teams & Members" page mixes org roster and sub-teams — confusing for HR vs engineering leads.

**Acceptance criteria:**

- [ ] Option A: Split into `/people` (org directory) and `/teams` (groups only)
- [x] Option B: Clear tab separation with distinct headings and reduced scroll (`?view=teams|people`)
- [x] Document decision in decision log
- [x] Update onboarding tour targets

**Files:** `client/pages/Teams.tsx`, `client/App.tsx`, `client/components/layout/Sidebar.tsx`

---

#### TEAM-P1-008 — Error states on Teams pages


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P1            |
| **Category** | UX            |
| **Effort**   | S             |
| **Phase**    | MVP           |
| **Status**   | ✅ Done |
| **Bug**      | BUG-TEAM-011  |
| **Owner**    | *TBD*         |


**Problem:** Failed queries show empty state or "Team not found" instead of error + retry.

**Acceptance criteria:**

- [x] List page: error banner + retry on teams/members fetch failure
- [x] Detail page: distinguish 404 vs 500 vs network error

**Files:** `client/pages/Teams.tsx`, `client/pages/TeamDetail.tsx`

---

#### TEAM-P1-009 — Consistent permission gating on team actions


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P1            |
| **Category** | UX / security |
| **Effort**   | S             |
| **Phase**    | MVP           |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |


**Problem:** "Add Member" header button visible to all users; remove correctly gated to admin.

**Acceptance criteria:**

- [x] Header "Add Member" hidden for non-managers
- [x] Create/delete team gated consistently
- [x] Dead menu items (Send Email, Manage Role) wired or removed

**Files:** `client/pages/TeamDetail.tsx`, `client/pages/Teams.tsx`

---

#### TEAM-P1-010 — Real joined dates from TeamMember


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P1            |
| **Category** | Data honesty  |
| **Effort**   | S             |
| **Phase**    | MVP           |
| **Status**   | ✅ Done |
| **Bug**      | BUG-TEAM-012  |
| **Owner**    | *TBD*         |


**Problem:** Member joined date always shows `new Date().toLocaleDateString()` (today).

**Acceptance criteria:**

- [x] Display `TeamMember.joinedAt` from API
- [x] Fallback to team createdAt for migrated legacy members

**Depends on:** TEAM-P0-005

---

#### TEAM-P1-011 — Multi-team display in member directory


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P1            |
| **Category** | UX            |
| **Effort**   | S             |
| **Phase**    | MVP           |
| **Status**   | ✅ Done |
| **Bug**      | BUG-TEAM-013  |
| **Owner**    | *TBD*         |


**Problem:** Directory shows only first matching team: `teams.find(t => t.members?.includes(m.id))?.name`.

**Acceptance criteria:**

- [x] Show all team badges for multi-team members
- [x] Team filter matches if member in any selected team

**Files:** `client/pages/Teams.tsx`

---

#### TEAM-P1-012 — Sidebar active state for team detail


| Field        | Value         |
| ------------ | ------------- |
| **Priority** | P1            |
| **Category** | Navigation    |
| **Effort**   | S             |
| **Phase**    | MVP           |
| **Status**   | ✅ Done |
| **Owner**    | *TBD*         |


**Problem:** Sidebar uses exact path match — `/teams/:id` does not highlight Teams nav.

**Acceptance criteria:**

- [x] Teams nav active when path starts with `/teams`

**Files:** `client/components/layout/Sidebar.tsx`

---

### P2 — Medium


| ID          | Title                                             | Bug          | Effort | Phase   | Status |
| ----------- | ------------------------------------------------- | ------------ | ------ | ------- | ------ |
| TEAM-P2-001 | Private vs public team visibility                 | BUG-TEAM-014 | M      | Phase 2 | ⬜      |
| TEAM-P2-002 | Team events in OrgActivityLog                     | —            | M      | Phase 2 | ⬜      |
| TEAM-P2-003 | Team health API (`GET /api/teams/:id/health`)     | —            | L      | Phase 2 | ⬜      |
| TEAM-P2-004 | Team analytics (velocity, workload, leave impact) | —            | L      | Phase 2 | ⬜      |
| TEAM-P2-005 | Global search includes teams                      | BUG-TEAM-015 | S      | Phase 2 | ⬜      |
| TEAM-P2-006 | Favorites, pinned, recently viewed teams          | —            | M      | Phase 2 | ⬜      |
| TEAM-P2-007 | Auto-provision team chat channel on create        | —            | M      | Phase 2 | ⬜      |
| TEAM-P2-008 | Department entity linked to teams                 | —            | L      | Phase 2 | ⬜      |
| TEAM-P2-009 | Paginated teams API + compound indexes            | BUG-TEAM-016 | M      | Phase 2 | ⬜      |
| TEAM-P2-010 | Archive team (soft delete)                        | —            | S      | Phase 2 | ⬜      |


---

### P3 — Future / Enterprise


| ID          | Title                                             | Effort | Phase      | Status |
| ----------- | ------------------------------------------------- | ------ | ---------- | ------ |
| TEAM-P3-001 | Guest / external collaborators with scoped access | L      | Enterprise | ⬜      |
| TEAM-P3-002 | Org chart + reporting managers                    | XL     | Enterprise | ⬜      |
| TEAM-P3-003 | Bulk CSV import/remove members                    | M      | Phase 2    | ⬜      |
| TEAM-P3-004 | SCIM / SSO group → team sync                      | XL     | Enterprise | ⬜      |
| TEAM-P3-005 | Business units, locations, cost centers           | L      | Enterprise | ⬜      |
| TEAM-P3-006 | Team templates and provisioning policies          | M      | Enterprise | ⬜      |
| TEAM-P3-007 | Auto-provision team wiki / doc space              | M      | Phase 2    | ⬜      |
| TEAM-P3-008 | Member history timeline on team detail            | M      | Phase 2    | ⬜      |


---

## Permission model (target)


| Role           | Manage team | Invite | Remove     | Delete | Archive | Projects   | Docs       | Meetings | Reports | Permissions |
| -------------- | ----------- | ------ | ---------- | ------ | ------- | ---------- | ---------- | -------- | ------- | ----------- |
| **Org Owner**  | All teams   | ✅      | ✅          | ✅      | ✅       | ✅          | ✅          | ✅        | ✅       | ✅           |
| **Org Admin**  | All teams   | ✅      | ✅          | ✅      | ✅       | ✅          | ✅          | ✅        | ✅       | ✅           |
| **Team Admin** | Own team    | ✅      | ✅          | ✅      | ✅       | ✅          | ✅          | ✅        | View    | ✅           |
| **Team Lead**  | Own team    | ✅      | ✅          | ❌      | ✅       | ✅          | ✅          | ✅        | View    | ❌           |
| **Member**     | ❌           | ❌      | Self-leave | ❌      | ❌       | Contribute | Contribute | Create   | View    | ❌           |
| **Viewer**     | ❌           | ❌      | ❌          | ❌      | ❌       | Read       | Read       | Join     | View    | ❌           |
| **Guest**      | ❌           | ❌      | ❌          | ❌      | ❌       | Scoped     | Scoped     | Invited  | ❌       | ❌           |


**Current state:** Org role only (`owner | admin | member`). No team-level roles. Any member can mutate any team.

---

## Team health formula (recommended — Phase 2)

Display only when ≥7 days of data. Score 0–100:


| Signal                     | Weight | Source                          |
| -------------------------- | ------ | ------------------------------- |
| Task completion rate (14d) | 25%    | Tasks where `teamId` matches    |
| On-time delivery           | 20%    | Sprint/project due dates        |
| Project health (avg)       | 15%    | Linked projects                 |
| Meeting participation      | 10%    | Team member attendance          |
| Chat response time         | 10%    | Team channel (when TEAM-P2-007) |
| Member availability        | 10%    | Presence minus approved leave   |
| Document activity          | 10%    | Team-linked docs                |


**Bands:** Healthy (75+) · At risk (50–74) · Critical (<50) — always with drill-down.

---

## Bug register


| Bug ID       | Title                                                    | Severity | Status       | Task        |
| ------------ | -------------------------------------------------------- | -------- | ------------ | ----------- |
| BUG-TEAM-001 | Any org member can delete/mutate any team                | Critical | ✅ Fixed      | TEAM-P0-001 |
| BUG-TEAM-002 | Cross-org member injection on add                        | Critical | ✅ Fixed      | TEAM-P0-002 |
| BUG-TEAM-003 | Delete team orphans Task/Notice refs                     | Critical | ✅ Fixed      | TEAM-P0-003 |
| BUG-TEAM-004 | Hardcoded "142 issues resolved"                          | High     | ✅ Fixed     | TEAM-P0-004 |
| BUG-TEAM-005 | No team-level roles or join dates                        | High     | ✅ Fixed     | TEAM-P0-005 |
| BUG-TEAM-006 | No Project.teamId; heuristic linkage                     | High     | ✅ Fixed     | TEAM-P0-006 |
| BUG-TEAM-007 | Write routes skip assertWriteAccess                      | High     | ✅ Fixed     | TEAM-P0-007 |
| BUG-TEAM-008 | No task API filter by teamId                             | Medium   | ✅ Fixed     | TEAM-P1-002 |
| BUG-TEAM-009 | Pending invites not shown on Teams page                  | Medium   | ✅ Fixed     | TEAM-P1-004 |
| BUG-TEAM-010 | Settings tab / Edit Team dead                            | Medium   | ✅ Fixed     | TEAM-P1-005 |
| BUG-TEAM-011 | No error state on fetch failure                          | Medium   | ✅ Fixed     | TEAM-P1-008 |
| BUG-TEAM-012 | Joined date always shows today                           | Low      | ✅ Fixed     | TEAM-P1-010 |
| BUG-TEAM-013 | Multi-team members show one team only                    | Low      | ✅ Fixed     | TEAM-P1-011 |
| BUG-TEAM-014 | All teams visible to all org members                     | Medium   | 🔍 Confirmed | TEAM-P2-001 |
| BUG-TEAM-015 | Teams excluded from global search                        | Medium   | 🔍 Confirmed | TEAM-P2-005 |
| BUG-TEAM-016 | No pagination; full team fetch                           | Medium   | 🔍 Confirmed | TEAM-P2-009 |
| BUG-TEAM-017 | Org member removal leaves stale Team.members             | Medium   | ✅ Fixed      | TEAM-P0-003 |
| BUG-TEAM-018 | `team_invite_accepted` notification misnamed (org event) | Low      | 🔍 Confirmed | —           |
| BUG-TEAM-019 | Terminology collision: team = org/chat/plan/entity       | Low      | 🔍 Confirmed | TEAM-P1-007 |


---

## QA phase tracker

Use during regression. Update **Status** after each run.


| Phase  | Name                          | Status    | Last run   | Pass | Fail | N/A |
| ------ | ----------------------------- | --------- | ---------- | ---- | ---- | --- |
| QA-T01 | Architecture review           | ✅ Done    | 2026-07-28 | 6    | 0    | 0   |
| QA-T02 | Team list & cards             | ⬜ Not run | —          | —    | —    | —   |
| QA-T03 | Team create & edit            | ⬜ Not run | —          | —    | —    | —   |
| QA-T04 | Team detail & tabs            | ⬜ Not run | —          | —    | —    | —   |
| QA-T05 | Member management             | ⬜ Not run | —          | —    | —    | —   |
| QA-T06 | Roles & permissions           | ⬜ Not run | —          | —    | —    | —   |
| QA-T07 | Team health & analytics       | ⬜ Not run | —          | —    | —    | —   |
| QA-T08 | Team ↔ project relationship   | ⬜ Not run | —          | —    | —    | —   |
| QA-T09 | Team chat & meetings          | ⬜ Not run | —          | —    | —    | —   |
| QA-T10 | Search & discovery            | ⬜ Not run | —          | —    | —    | —   |
| QA-T11 | Enterprise features           | ⬜ Not run | —          | —    | —    | —   |
| QA-T12 | Security & authorization      | ⬜ Not run | —          | —    | —    | —   |
| QA-T13 | Performance & scale           | ⬜ Not run | —          | —    | —    | —   |
| QA-T14 | UX (empty/loading/error/a11y) | ⬜ Not run | —          | —    | —    | —   |
| QA-T15 | Cross-module navigation       | ⬜ Not run | —          | —    | —    | —   |
| QA-T16 | Edge cases & lifecycle        | ⬜ Not run | —          | —    | —    | —   |
| QA-T17 | Leave & notice integration    | ⬜ Not run | —          | —    | —    | —   |
| QA-T18 | Competitive parity check      | ⬜ Not run | —          | —    | —    | —   |


---

### QA-T01 — Architecture (✅ Done)


| Test ID    | Scenario                           | Status | Notes                                                      |
| ---------- | ---------------------------------- | ------ | ---------------------------------------------------------- |
| QA-T01-001 | Map frontend pages & hooks         | ✅ Pass | `Teams.tsx`, `TeamDetail.tsx`, `useTeams.ts`, `useTeam.ts` |
| QA-T01-002 | Map REST endpoints                 | ✅ Pass | `server/routes/teams.ts` — 7 routes                        |
| QA-T01-003 | Map data model & relationships     | ✅ Pass | Flat Team; weak Task link; no Project link                 |
| QA-T01-004 | Identify cross-module integrations | ✅ Pass | Tasks, Notices, Leave, Meetings consumers                  |
| QA-T01-005 | Document auth gaps                 | ✅ Pass | BUG-TEAM-001, BUG-TEAM-007                                 |
| QA-T01-006 | Terminology audit                  | ✅ Pass | BUG-TEAM-019                                               |


---

### QA-T02 — Team list & cards (⬜ Not run)


| Test ID    | Scenario                                 | Expected                             | Status              |
| ---------- | ---------------------------------------- | ------------------------------------ | ------------------- |
| QA-T02-001 | Load team list                           | Cards with name, members, online bar | ⬜                   |
| QA-T02-002 | Empty org (no teams)                     | Empty state + create CTA             | ⬜                   |
| QA-T02-003 | Loading state                            | 3 skeleton cards                     | ⬜                   |
| QA-T02-004 | Error state                              | Error + retry                        | ⬜ After TEAM-P1-008 |
| QA-T02-005 | Click card                               | Navigate to `/teams/:id`             | ⬜                   |
| QA-T02-006 | Card menu — delete                       | Confirm + team removed               | ⬜                   |
| QA-T02-007 | Card menu — edit                         | Opens edit dialog                    | ⬜ After TEAM-P1-005 |
| QA-T02-008 | Search/filter teams                      | Subset shown                         | ⬜ After TEAM-P1-003 |
| QA-T02-009 | Manager question: teams with no projects | Visible indicator                    | ⬜ Ready to verify |


---

### QA-T03 — Team create & edit (⬜ Not run)


| Test ID    | Scenario                    | Expected                       | Status              |
| ---------- | --------------------------- | ------------------------------ | ------------------- |
| QA-T03-001 | Create team (name required) | Team saved; creator in members | ⬜                   |
| QA-T03-002 | Create with icon/color      | Persists on card               | ⬜                   |
| QA-T03-003 | Edit name/description       | Persists on detail             | ⬜ After TEAM-P1-005 |
| QA-T03-004 | Duplicate team names        | Allowed (document behavior)    | ⬜                   |
| QA-T03-005 | Create in read-only org     | Blocked with message           | ⬜ After TEAM-P0-007 |


---

### QA-T04 — Team detail & tabs (⬜ Not run)


| Test ID    | Scenario                   | Expected                | Status              |
| ---------- | -------------------------- | ----------------------- | ------------------- |
| QA-T04-001 | Overview — member count    | Matches API             | ⬜                   |
| QA-T04-002 | Overview — linked projects | Real FK data            | ⬜ Ready to verify |
| QA-T04-003 | Overview — no fake metrics | No hardcoded 142        | ✅ |
| QA-T04-004 | Members tab                | Roster with actions     | ⬜                   |
| QA-T04-005 | Settings tab               | Edit/archive/delete     | ⬜ After TEAM-P1-005 |
| QA-T04-006 | Team not found             | 404 message + back link | ⬜                   |


---

### QA-T05 — Member management (⬜ Not run)


| Test ID    | Scenario                       | Expected                 | Status              |
| ---------- | ------------------------------ | ------------------------ | ------------------- |
| QA-T05-001 | Add org member to team         | Appears in roster        | ⬜                   |
| QA-T05-002 | Remove from team (stay in org) | Removed from roster only | ⬜                   |
| QA-T05-003 | Add member already on team     | 400 error                | ⬜                   |
| QA-T05-004 | Add non-org member ID          | Rejected                 | ✅ Pass              |
| QA-T05-005 | Org invite flow                | Email invite works       | ⬜                   |
| QA-T05-006 | Pending invites visible        | Table with cancel        | ⬜ After TEAM-P1-004 |
| QA-T05-007 | Multi-team member              | All teams shown          | ⬜ After TEAM-P1-011 |


---

### QA-T06 — Roles & permissions (⬜ Not run)


| Test ID    | Scenario                    | Expected             | Status              |
| ---------- | --------------------------- | -------------------- | ------------------- |
| QA-T06-001 | Member role deletes team    | 403 Forbidden        | ⬜ After TEAM-P0-001 |
| QA-T06-002 | Admin adds/removes members  | Success              | ⬜                   |
| QA-T06-003 | Team admin manages own team | Success              | ⬜ After TEAM-P0-005 |
| QA-T06-004 | Viewer cannot mutate        | 403                  | ⬜ After TEAM-P0-005 |
| QA-T06-005 | Transfer team admin         | New admin can manage | ⬜ After TEAM-P1-001 |


---

### QA-T12 — Security (⬜ Not run)


| Test ID    | Scenario                          | Expected             | Status              |
| ---------- | --------------------------------- | -------------------- | ------------------- |
| QA-T12-001 | Unauthenticated GET /api/teams    | 401                  | ⬜                   |
| QA-T12-002 | Org A reads Org B team            | 404                  | ⬜                   |
| QA-T12-003 | Member deletes team without admin | 403                  | ⬜ After TEAM-P0-001 |
| QA-T12-004 | Inject cross-org user ID          | 400                  | ✅ Pass              |
| QA-T12-005 | Read-only org PATCH team          | 403                  | ⬜ After TEAM-P0-007 |
| QA-T12-006 | IDOR on team by sequential ID     | Blocked by org scope | ⬜                   |


---

### QA-T16 — Edge cases & lifecycle (⬜ Not run)


| Test ID    | Scenario                     | Expected                 | Status              |
| ---------- | ---------------------------- | ------------------------ | ------------------- |
| QA-T16-001 | Delete team with tasks       | task.teamId cleared      | ✅ Pass              |
| QA-T16-002 | Remove org member in 3 teams | Removed from all         | ✅ Pass              |
| QA-T16-003 | Delete last member from team | Empty state              | ⬜                   |
| QA-T16-004 | No admins on team            | Block delete or promote  | ⬜ After TEAM-P1-001 |
| QA-T16-005 | Archive team                 | Hidden from default list | ⬜ After TEAM-P2-010 |
| QA-T16-006 | Workspace/org deletion       | Teams cascade            | ⬜                   |
| QA-T16-007 | Concurrent member edits      | Last write wins          | ⬜                   |


---

## Recommended automated tests

### Priority 1 — Security (Vitest + supertest)

```typescript
describe("teams tenant isolation", () => {
  it("rejects unauthenticated GET /api/teams");
  it("rejects cross-org team read by ID");
  it("rejects member-role DELETE /api/teams/:id");
  it("rejects cross-org member ID on POST members");
});
```

### Priority 2 — Data integrity

```typescript
describe("team lifecycle", () => {
  it("clears Task.teamId when team deleted");
  it("removes user from all teams when org member removed");
  it("validates memberIds belong to org on bulk update");
});
```

### Priority 3 — E2E (Playwright)

- Create team → add member → verify on detail
- Admin deletes team → tasks unlinked
- Filter member directory by team
- Edit team name → persists on card

---

## Recommended monitoring


| Metric                                                       | Alert                      |
| ------------------------------------------------------------ | -------------------------- |
| `teams.list.latency` p95                                     | > 500ms                    |
| `teams.mutation.unauthorized`                                | > 0                        |
| `teams.cross_org_access_attempt`                             | > 0                        |
| `teams.list.count` per org                                   | > 100 (pagination trigger) |
| `teams.membership.stale` (user removed from org but in team) | > 0                        |


---

## Release readiness checklist


| #   | Criterion                                     | Status |
| --- | --------------------------------------------- | ------ |
| 1   | P0 auth on mutations (TEAM-P0-001)            | ✅      |
| 2   | Member org validation (TEAM-P0-002)           | ✅      |
| 3   | Cascade on delete/member remove (TEAM-P0-003) | ✅      |
| 4   | Fake metrics removed (TEAM-P0-004)            | ✅      |
| 5   | TeamMember roles (TEAM-P0-005)                | ✅      |
| 6   | Project.primaryTeamId (TEAM-P0-006)           | ✅      |
| 7   | featureGate on writes (TEAM-P0-007)           | ✅      |
| 8   | Edit Team + Settings tab (TEAM-P1-005)        | ✅      |
| 9   | Automated team test suite                     | ✅      |
| 10  | Two-org penetration test on team APIs         | ❌      |


### Verdict


| Environment                          | Recommendation                                              |
| ------------------------------------ | ----------------------------------------------------------- |
| **Multi-tenant production**          | 🚫 Complete P0 before exposure                              |
| **Marketing "org foundation" claim** | 🚫 Not until P0 + P1 hub shipped                            |
| **Internal demo / single org**       | ⚠️ OK with disclaimer — grouping only, not command center   |
| **After P0 complete**                | ⚠️ Honest team grouping + secure mutations                  |
| **After P0 + P1**                    | ✅ Teams as squad integration hub                            |
| **Enterprise (500+)**                | Requires P2 (pagination, departments, audit, private teams) |


---

## Product roadmap (from audit)

### NOW — Critical (P0)

1. TEAM-P0-001 — Mutation RBAC
2. TEAM-P0-002 — Member org validation
3. TEAM-P0-003 — Cascade cleanup
4. TEAM-P0-004 — Remove fake metrics
5. TEAM-P0-005 — TeamMember join table
6. TEAM-P0-006 — Project.primaryTeamId
7. TEAM-P0-007 — featureGate on writes

### NEXT — High value (P1)

1. TEAM-P1-001 — Transfer team admin
2. TEAM-P1-002 — Task filter by teamId
3. TEAM-P1-003 — List search/filter/sort
4. TEAM-P1-004 — Invites + role UI
5. TEAM-P1-005 — Edit + Settings tab
6. TEAM-P1-006 — Task panel on detail
7. TEAM-P1-007 — People vs Teams IA
8. TEAM-P1-008 — Error states
9. TEAM-P1-009 — Permission gating
10. TEAM-P1-010 — Real joined dates
11. TEAM-P1-011 — Multi-team display
12. TEAM-P1-012 — Sidebar active state

### LATER — Phase 2 / Enterprise (P2/P3)

- Private teams, audit log, health API, analytics, global search, team chat channel, departments, pagination, archive, guests, org chart, SCIM

### AVOID

- Replacing Organization with Team (breaks billing/auth)  
- Forcing strict hierarchy only (blocks cross-functional squads)  
- Team-level billing/seats  
- Opaque per-person productivity scores  
- Fake metrics while building real ones  
- Merging org directory and sub-teams on one page long-term (at 50+ employees)  
- Copying Slack channel-per-topic defaults (default: 1 team channel + announcements)

---

## Decision log


| Date       | Decision                                                    | Rationale                                                              |
| ---------- | ----------------------------------------------------------- | ---------------------------------------------------------------------- |
| 2026-08-03 | P1 batch shipped (TEAM-P1-001…012)                          | Team admin transfer, task filter, list filters, invites UI, settings tab, IA tabs |
| 2026-08-03 | IA decision: Option B — tabs on `/teams?view=teams|people`   | Avoids new route; clearer People vs Squads separation without `/people` split     |
| 2026-08-03 | TEAM-P0-006 shipped — Project.primaryTeamId FK              | Required on create; team picker in UI; TeamDetail FK filter; cascade on team delete |
| 2026-08-03 | TEAM-P0-005 shipped — TeamMember join table with roles      | teamRole/joinedAt on detail; legacy migration + cache sync |
| 2026-08-03 | TEAM-P0-004 shipped — honest task KPIs on TeamDetail        | Client-side teamId filter via useTasks(); removed fake 142/target      |
| 2026-07-29 | TEAM-P0-001 shipped — requireOrgAdmin on all team mutations | Closes member-role delete/update; UI aligned                           |
| 2026-07-28 | Partial redesign, incremental delivery                      | Preserve routes, hooks, visual language; fix auth and data truth first |
| 2026-07-28 | TeamMember join table replaces flat members[]               | Required for roles, join dates, delegation                             |
| 2026-07-28 | Project.primaryTeamId required on new creates               | Heuristic member-overlap is inaccurate                                 |
| 2026-07-28 | Organization remains workspace boundary                     | Team is grouping inside org, not tenant replacement                    |
| 2026-07-28 | Hybrid flat + optional department hierarchy                 | Supports cross-functional squads and HRIS alignment                    |
| 2026-07-28 | Do not position Teams as org foundation until P0+P1         | Fake metrics and weak auth undermine enterprise claims                 |
| 2026-07-28 | Archive preferred over hard delete (Phase 2)                | Safer lifecycle; cascade unset FKs on either                           |


---

## Appendix — Recommended data model (target)

```typescript
Organization {
  id, name, ownerId, members[], settings, billing...
}

Department {                    // Phase 2
  id, organizationId, name, parentId?, headUserId?
}

Team {
  id, organizationId,
  name, slug, description, icon, color,
  type: 'department' | 'cross_functional' | 'project' | 'temporary',
  visibility: 'public' | 'private',
  primaryDepartmentId?,          // Phase 2
  createdById,
  archivedAt?, expiresAt?,
  settings: {
    autoCreateChannel: boolean,
    defaultProjectTemplateId?: string
  }
}

TeamMember {
  teamId, userId,
  role: 'admin' | 'lead' | 'member' | 'viewer',
  joinedAt, invitedById?
}

Project {
  ...existing fields,
  primaryTeamId: ObjectId,
  contributingTeamIds?: ObjectId[]
}

Task {
  ...existing,
  teamId                         // validate org + optional member check
}

Channel {
  ...existing,
  teamId?, type: 'team' | 'announcement' | 'general'
}
```

**Indexes:**

- `{ organizationId: 1, archivedAt: 1, name: 1 }`
- `{ organizationId: 1, slug: 1 }` unique
- `{ teamId: 1, userId: 1 }` unique on TeamMember
- `{ userId: 1 }` on TeamMember
- `{ primaryTeamId: 1 }` on Project
- `{ teamId: 1, status: 1 }` on Task

---

## Appendix — Ideal team detail sections (target state)

1. **Header** — name, description, health badge, team type, primary actions
2. **Overview** — health score, active projects, open tasks, online members, upcoming meetings, recent activity
3. **Members** — roster, team roles, join date, workload indicator
4. **Projects** — owned + contributing (FK-based)
5. **Tasks** — filtered backlog slice + deep links
6. **Meetings** — recurring + recent
7. **Documents** — team wiki/files
8. **Activity** — audit + collaboration feed
9. **Settings** — visibility, defaults, integrations, archive, danger zone

---

## Appendix — Ideal team card (target state)

1. Health signal (🟢🟡🔴) — when TEAM-P2-003
2. Team name + type badge
3. Member count · online count · project count
4. Last activity (relative time)
5. Avatar stack
6. Pin/favorite indicator — when TEAM-P2-006

---

## Appendix — Competitive patterns (adopt / avoid)


| Platform | Adopt for Kornest                 | Avoid                    |
| -------- | --------------------------------- | ------------------------ |
| Slack    | Auto team channel; @team mentions | Infinite channel sprawl  |
| MS Teams | Team as container hub tabs        | Heavy admin center       |
| Linear   | Team-scoped issues/projects       | Workflow rigidity        |
| Jira     | Team backlog filter               | Admin overhead           |
| Notion   | Team wiki auto-provision          | Blank-slate emptiness    |
| Asana    | Cross-team portfolio view         | Duplicate project models |


**Kornest differentiation:** Teams as **integration hub** linking tasks, projects, chat, meetings, leave, notices — not another chat clone.