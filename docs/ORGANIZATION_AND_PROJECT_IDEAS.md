# Distinguishing tasks by organization (and project)

## Current situation

- **Task** and **Sprint** models have an `organizationId` field.
- **User** has `organizationId` (set at signup or when accepting an invite).
- **Task and sprint APIs do not filter by organization** — they return all tasks/sprints, so every user sees every organization’s data.

So the main issue is **no server-side scoping by organization**, not only the UI.

---

## Recommended approach: organization-based first

### 1. **Scope all task/sprint data by the current user’s organization**

- **Backend**
  - For task and sprint list/detail APIs: resolve the current user (e.g. from `x-user-id` or JWT) and get their `organizationId`.
  - Filter:
    - **Tasks:** only where `organizationId` equals the user’s org (and optionally allow `organizationId: null` for legacy data if you want).
  - **Sprints:** only where `organizationId` equals the user’s org.
  - On **create** task/sprint: set `organizationId` from the current user’s org so new data is always scoped.
- **Result:** Each user only sees tasks (and sprints) for their own organization. No mixing of orgs.

### 2. **Show which organization the user is in (UI)**

- In header or sidebar, show the current org name (e.g. “Acme Corp”) from auth (e.g. `user.organizationName` or a small “Org” API).
- No need to show org on every task card if each user has a single org.

### 3. **Optional: organization switcher (multi-org)**

- If later a user can belong to **multiple** organizations:
  - Add an org switcher (dropdown) and store “current org” (e.g. in context or URL).
  - Send current `organizationId` to APIs (or derive from token) and keep filtering tasks/sprints by that org.

---

## Optional later: project-based

- Add a **Project** model (e.g. `name`, `organizationId`).
- Add `projectId` to **Task** (and optionally to **Sprint**).
- Then you can:
  - **Option A:** One board per project: e.g. `/projects/:projectId/tasks`. User picks a project first, then sees only that project’s tasks.
  - **Option B:** Keep “Global Tasks” but add a **Project** filter and a small **project badge** on each card (name or color) so users can tell which project a task belongs to.

---

## Summary

| Approach              | When to use                         | Main change                                              |
|-----------------------|-------------------------------------|----------------------------------------------------------|
| **Organization-based**| One org per user (current model)   | Filter tasks/sprints by `user.organizationId` on server |
| **Project-based**     | Need grouping within an org        | Add Project, `projectId` on tasks, filter or badge by project |

Recommended first step: **implement organization-based scoping in the backend** (filter by current user’s `organizationId`, set it on create). Then add a small UI hint (e.g. org name in header). After that, if you need finer grouping, add projects and project-based filtering/badges.
