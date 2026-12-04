# Kornest — Docs & Planning: QA Audit & Task Tracker

**Created:** 2026-08-04  
**Last updated:** 2026-08-05  
**Scope:** Docs & Planning module (`/docs`, `/api/docs/*`) — knowledge base, collections, TipTap editor, planning docs, linked items, search, permissions  
**Auditors:** Product / KM architecture / UX / Security / QA / technical audit (static code review)  
**Related:** [PRODUCT_STRATEGY_AUDIT.md](./PRODUCT_STRATEGY_AUDIT.md), [PRODUCT_STRATEGY_AUDIT_TASKS.md](./PRODUCT_STRATEGY_AUDIT_TASKS.md), [KORNEST_SUBSCRIPTION_AND_ROADMAP.md](./KORNEST_SUBSCRIPTION_AND_ROADMAP.md)

---

## How to use this document

1. **Review [Release readiness](#release-readiness-checklist)** before shipping Docs changes.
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
| `DOCS-P0-###` | `DOCS-P0-001` | Engineering fix / security task |
| `QA-P##-###` | `QA-P03-001` | QA test case |
| `BUG-DOCS-###` | `BUG-DOCS-003` | Defect register entry |

---

## Progress summary

| Category | Total | Done | In progress | Not started |
|----------|-------|------|-------------|-------------|
| **P0 — Critical fixes** | 6 | 6 | 0 | 0 |
| **P1 — High fixes** | 12 | 10 | 0 | 2 |
| **P2 — Medium fixes** | 10 | 0 | 0 | 10 |
| **P3 — Future / enterprise** | 6 | 0 | 0 | 6 |
| **QA phases (1–16)** | 16 | 0 | 0 | 16 |
| **Total engineering tasks** | **34** | **16** | **0** | **18** |

### Ship recommendation

| Verdict | Status |
|---------|--------|
| **✅ P0 COMPLETE** | Permissions, full-text search, auth gating, honest UX, private-access model |
| **🟡 OK for internal wiki (small/mid teams)** | After P0 — templates + images/files now available (P1-001/002) |
| **❌ Cannot replace Notion / Confluence yet** | Needs P1 + P2 (templates, images, comments, versions) |
| **After P0 + P1** | Competitive with lightweight team wikis |
| **After P2 + P3** | Enterprise knowledge platform candidate |

### Strategic verdict

| Option | Decision |
|--------|----------|
| Replace Notion for software teams | ❌ No — blockers in collab, permissions, search |
| Internal notes linked to tasks/projects | ✅ Yes — best current use case |
| Marketing as "full knowledge OS" | ❌ No — remove until P0 + P1 ship |
| Improve incrementally (P0 → P1 → P2) | ✅ Yes — preferred delivery approach |
| Complete redesign | ❌ No — TipTap + tree model is sound; fix enforcement + honesty first |

---

## Executive summary

Kornest Docs & Planning is a **functional Notion-lite knowledge base** with a polished UI shell. It ships a TipTap rich-text editor, hierarchical collections (`isCollection` + `parentId`), autosave, export/import, focus mode, private-doc gating, and one-way linking to tasks, sprints, and projects (with project back-links).

It **cannot realistically replace Notion, Confluence, GitBook, Slab, or Coda** today. Critical gaps: **no document-level edit permissions** (any org member can PATCH/DELETE public docs), **no full-text content search**, **no version history**, **no real-time collaboration or comments**, **no template library**, and **multiple UI surfaces that look enterprise-ready but are non-functional** (Planning/Specs filters, Quick Access, fake home metrics, Share/Duplicate stubs).

**Best fit today:** Startup or small team (≤15 people, <50 documents) needing lightweight internal notes inside Kornest, especially when linked to tasks and projects.  
**Not fit today:** Regulated enterprises, teams treating docs as system of record, orgs needing approval workflows, or any team expecting Notion/Confluence parity.

### Key confirmed issues (code review)

| Issue | Severity | Verified |
|-------|----------|----------|
| `PATCH /api/docs/:id` — no edit permission check; any org member can edit any public doc | Critical | 🔍 Code |
| `DELETE /api/docs/:id` — no delete permission check | Critical | 🔍 Code |
| Global + sidebar search exclude document body (`content`) | Critical | 🔍 Code |
| Private docs unlock via **user account password**, not doc-level secret | High | 🔍 Code |
| Planning / Specs sidebar filters — UI only; no tag/template filter logic | High | 🔍 Code |
| DocsHome hardcoded metrics ("32 updated this week", "3 due today") | High | 🔍 Code |
| Quick Access (Favorites, Recent, Needs review) — static UI, count always 0 | High | 🔍 Code |
| Slash commands — placeholder text; `slashMenu` state unused | Medium | 🔍 Code |
| `coverImage`, `template`, `tags` — schema fields without full UI | Medium | 🔍 Code |
| `PATCH /api/docs/:id/reorder` — API exists; client uses parentId PATCH only | Medium | 🔍 Code |
| Module gate (`docs`) only on POST create — GET/PATCH/DELETE skip `assertModule` | Medium | 🔍 Code |
| Zero docs-specific automated tests | Medium | 🔍 Code |
| Concurrent editing — last-write-wins, silent data loss risk | High | 🔍 Code |

### Scorecard

| Dimension | Score | Notes |
|-----------|-------|-------|
| Editor (rich text basics) | 7/10 | TipTap, tables, tasks, export |
| Editor (advanced) | 2/10 | No images, embeds, mermaid, syntax highlight |
| Organization / tree | 6/10 | Collections work; scale concerns |
| Search & discovery | 2/10 | Title/tags only |
| Collaboration | 1/10 | No realtime, comments, mentions |
| Permissions & security | 2/10 | Org-wide edit; weak private model |
| Planning workflows | 2/10 | No templates, no RFC/PRD flows |
| Cross-module integration | 5/10 | Best link: docs ↔ projects/tasks |
| UX polish | 6/10 | Pretty but misleading placeholders |
| Enterprise readiness | 1/10 | No audit, versions, RBAC |
| Test coverage | 0/10 | No docs tests |

### Competitive verdict

| Verdict | Evidence |
|---------|----------|
| **⚠️ Good Foundation but Missing Critical Features** | Real TipTap editor + tree + export; missing permissions, search, collab, templates |
| Replace Notion for software teams | ❌ No |
| Replace Confluence for engineering wiki | ❌ No |
| Lightweight internal wiki inside Kornest | 🟡 Yes (with P0 fixes) |

---

## Architecture reference

### Relationship model (actual)

```
Organization
└── Document (single MongoDB collection)
    ├── isCollection=true  → Collection / folder
    ├── isCollection=false → Page / document
    ├── parentId → tree nesting (collections + pages)
    ├── content → TipTap JSON
    ├── linkedItems[] → task | sprint | doc | project
    ├── isPrivate + collaborators[] → gated access
    └── template, tags → stored; UI incomplete
```

### Stack

| Layer | Location | Notes |
|-------|----------|-------|
| UI page | `client/pages/Docs.tsx` | 3-pane orchestrator |
| Components | `client/components/docs/*` | 11 files |
| Data hooks | `client/hooks/useDocs.ts` | Types + React Query CRUD |
| Editor | `client/components/docs/DocEditor.tsx` | TipTap v3 |
| Export | `client/lib/docExport.ts` | PDF, DOC, MD, HTML, TXT, Google Docs |
| Markdown | `client/lib/markdown.ts` | Import conversion |
| REST API | `server/routes/docs.ts` | 9 endpoints |
| Model | `server/models/Document.ts` | Not exported from `models/index.ts` |
| Search | `server/routes/search.ts` | Docs in global search (title/tags) |
| Storage | `server/routes/upload.ts` | `source: "doc"` supported; editor not wired |
| Gating | `server/lib/featureGate.ts` | `docs` module on create only |

### REST endpoints

| Method | Endpoint | Auth | Module gate | Notes |
|--------|----------|------|-------------|-------|
| GET | `/api/docs` | `x-user-id` | No | Lists all org docs; excludes content |
| POST | `/api/docs` | Bearer + gate | `docs` | Create doc/collection |
| GET | `/api/docs/:id` | `x-user-id` | No | Full doc; private returns locked |
| PATCH | `/api/docs/:id` | `x-user-id` | No | **No edit permission check** |
| DELETE | `/api/docs/:id` | `x-user-id` | No | **No delete permission check**; cascade children |
| PATCH | `/api/docs/:id/reorder` | `x-user-id` | No | position + parentId |
| POST | `/api/docs/:id/verify` | `x-user-id` | No | User password unlock |
| POST | `/api/docs/:id/linked-items` | `x-user-id` | No | Link task/sprint/doc/project |
| DELETE | `/api/docs/:id/linked-items` | `x-user-id` | No | Unlink item |
| GET | `/api/search?q=` | Bearer | No | Docs: title + tags regex, limit 5 |

### Document lifecycle (current)

```
User opens /docs/:id
    → GET /api/docs/:id
    → If private + not verified: PasswordChallenge (user login password)
    → DocEditor loads TipTap content
    → User edits → 800ms debounce → PATCH /api/docs/:id (last-write-wins)
```

**Not implemented:** version snapshots, draft branches, approval states, expiration, audit events.

### Ideal information architecture (target)

```
Workspace (organizationId)
├── Spaces (Engineering, Product, HR)          ← NEW
│   ├── Collections
│   │   ├── Pages (nested, unlimited depth)
│   │   └── Sub-collections (max 3 levels)
│   ├── Templates (space-scoped)
│   └── Permissions (inherited defaults)
├── Personal (user-owned drafts)
├── Archive (soft-deleted, retention)
└── Global registry (tags, owners, review dates, link graph)
```

---

## Feature inventory

| Feature | Status | QA notes |
|---------|--------|----------|
| Docs home dashboard | ✅ Implemented | Fake metric strings |
| Collection tree | ✅ Implemented | Drag-drop, move, delete |
| Collection detail table | ✅ Implemented | Share/Duplicate stubs |
| TipTap rich editor | ✅ Implemented | Headings, lists, tasks, tables |
| Autosave (800ms) | ✅ Implemented | Client debounce only |
| Focus / expand mode | ✅ Implemented | Esc to exit |
| Export (PDF, DOC, MD, HTML, TXT) | ✅ Implemented | Google Docs via clipboard |
| Markdown import | ✅ Implemented | Drag-drop + modal |
| Document outline (TOC) | ⚠️ Partial | Display only; no scroll-to |
| Status (draft/in-progress/published/archived) | ✅ Implemented | Dropdown in details |
| Private documents | ⚠️ Partial | User password model; confusing UX |
| Collaborators (private docs) | ✅ Implemented | Owner-only management |
| Linked items (task/sprint/project) | ✅ Implemented | One-way from doc details |
| Project → linked docs | ✅ Implemented | `ProjectDetail.tsx` |
| Task → linked docs backlink | ➖ N/A | — |
| Global search (docs) | ⚠️ Partial | Title + tags; no body |
| Sidebar title search | ✅ Implemented | Client-side only |
| Planning / Specs filters | ➖ UI placeholder | Same as "all non-archived" |
| Quick Access section | ➖ UI placeholder | No behavior |
| Templates | ➖ N/A | Field only; no library |
| Tags | ➖ N/A | Field only; no editor UI |
| Cover image | ➖ N/A | Schema only |
| Image upload in editor | ➖ N/A | Upload API exists |
| Slash commands | ➖ UI placeholder | Placeholder text only |
| Syntax highlighting | ➖ N/A | Package installed, unused |
| Comments | ➖ N/A | — |
| Real-time collaboration | ➖ N/A | — |
| Version history | ➖ N/A | — |
| @mentions | ➖ N/A | — |
| Mermaid / embeds | ➖ N/A | — |
| Favorites / pinned | ➖ N/A | — |
| Soft delete / restore | ➖ N/A | Hard delete + cascade |
| Share collection button | ➖ UI placeholder | No handler |
| Duplicate document | ➖ UI placeholder | No handler |
| Meeting notes → doc | ➖ N/A | Marketing copy only |
| Chat → doc share | ➖ N/A | — |
| Noticeboard → doc link | ➖ N/A | — |
| HR policy templates | ➖ N/A | — |
| Audit log | ➖ N/A | — |
| Approval workflow | ➖ N/A | — |
| AI features | ➖ N/A | — |
| Paginated doc list | ➖ N/A | Loads entire org catalog |
| Automated tests | ➖ N/A | Zero docs tests |

---

## Engineering task tracker

### P0 — Critical (ship blockers / trust breakers)

#### DOCS-P0-001 — Enforce edit and delete permissions on docs API

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Security / data integrity |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-DOCS-001 |
| **Owner** | _TBD_ |

**Problem:** `PATCH /api/docs/:id` and `DELETE /api/docs/:id` perform no edit-permission check. Any authenticated org member can modify or delete any public document, including company policies and specs.

**Why it matters:** Knowledge bases fail without trust. One mistaken or malicious edit destroys system-of-record credibility.

**User value:** Document owners control who can change content.  
**Business value:** Unblocks enterprise sales conversations; prevents accidental data loss.  
**Technical complexity:** Low — add `canEditDoc(doc, userId, role)` helper.

**Acceptance criteria:**
- [x] Public docs: creator, org admin/owner, and explicit editors can PATCH
- [x] Public docs: only creator and org admin/owner can DELETE
- [x] Non-authorized PATCH returns 403
- [x] Non-authorized DELETE returns 403
- [x] Private docs: creator + collaborators can edit; others 404
- [x] Automated tests for permission matrix

**Fix shipped:**
- [x] `server/lib/docPermissions.ts` — `canViewDoc` / `canEditDoc` / `canDeleteDoc` / `canManageAccess`
- [x] Wired into all write routes in `server/routes/docs.ts`
- [x] Editors list surfaced for public docs (collaborators = editors)
- [x] Tests in `server/lib/docPermissions.test.ts` + `server/tests/docs.test.ts`

**Files:** `server/lib/docPermissions.ts`, `server/routes/docs.ts`, `server/tests/docs.test.ts`, `client/components/docs/DocDetails.tsx`

---

#### DOCS-P0-002 — Full-text document search (title + tags + body)

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Discovery / core product |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-DOCS-002 |
| **Owner** | _TBD_ |

**Problem:** Global search and sidebar search only match `title` and `tags`. Document body (`content` TipTap JSON) is invisible to search — the primary failure mode for a knowledge base.

**Acceptance criteria:**
- [x] Denormalize `contentText` on save (strip TipTap JSON to plain text)
- [x] MongoDB text index on `{ title, tags, contentText }` OR Meilisearch integration
- [x] `GET /api/search` searches body text
- [x] Sidebar search optionally calls backend for body match
- [x] Private docs excluded from search (existing behavior preserved)
- [x] Performance acceptable for 1,000 docs

**Fix shipped:**
- [x] `contentText` field + text index on `Document` model
- [x] `extractContentText()` on create/update + lazy backfill on open
- [x] Global search matches `title`, `tags`, and `contentText`
- [x] Sidebar search also matches tags + owner name

**Files:** `server/models/Document.ts`, `server/lib/docContentText.ts`, `server/routes/docs.ts`, `server/routes/search.ts`

---

#### DOCS-P0-003 — Fix or remove misleading Planning / Specs filters

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | UX / trust |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-DOCS-003 |
| **Owner** | _TBD_ |

**Problem:** Sidebar tabs "Planning" and "Specs" appear to filter content but only exclude archived docs — identical to "All docs" behavior.

**Acceptance criteria:**
- [x] **Option A (preferred):** Filter by `template` or `tags` (e.g. `planning`, `spec`)
- [x] **Option B:** Remove tabs until categorization exists
- [x] No filter tab that does not change results
- [x] Empty state explains how to categorize docs

**Fix shipped:**
- [x] Planning/Specs match title, tags, and template keywords
- [x] Ancestor collections kept so tree context remains
- [x] Quick Access shows real Recent / Needs review counts

**Files:** `client/components/docs/DocSidebar.tsx`

---

#### DOCS-P0-004 — Remove hardcoded fake metrics on DocsHome

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | UX / trust |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-DOCS-004 |
| **Owner** | _TBD_ |

**Problem:** DocsHome `MetricsStrip` hints include hardcoded strings: "32 updated this week", "5 shared across teams", "3 due today" — not computed from data.

**Acceptance criteria:**
- [x] All metric hints computed from real doc data OR removed
- [x] "Needs review" count reflects `status === 'in-progress'` or explicit review flag
- [x] No fabricated statistics visible to users

**Fix shipped:**
- [x] Real counts for updated-this-week, collections, in-progress, templates used

**Files:** `client/components/docs/DocsHome.tsx`

---

#### DOCS-P0-005 — Harden docs API authentication and module gating

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Security / subscription |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-DOCS-005 |
| **Owner** | _TBD_ |

**Problem:** Only `POST /api/docs` uses `requireOrgContext()` + `assertModule("docs")`. Other routes use lightweight `getOrgAndUser()` with `x-user-id` header. Starter-plan orgs could read/write docs if they guess endpoints.

**Acceptance criteria:**
- [x] All `/api/docs/*` routes use `requireOrgContext()`
- [x] Write routes check `assertModule(ctx, res, "docs")`
- [x] Read routes check module access or return 403 for Starter plan
- [x] Align with chat/projects auth pattern
- [x] Tests: Starter org cannot create/edit docs

**Fix shipped:**
- [x] `requireDocsRead` / `requireDocsWrite` helpers on all docs routes
- [x] Starter plan returns `upgrade_required` on GET /api/docs

**Files:** `server/routes/docs.ts`, `server/tests/docs.test.ts`

---

#### DOCS-P0-006 — Replace private-doc user-password unlock model

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Security / UX |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-DOCS-006 |
| **Owner** | _TBD_ |

**Problem:** "Private Document" requires re-entering the user's **account login password** to view content. This is not how Notion/Confluence restricted pages work, confuses users, and couples doc access to auth credentials.

**Acceptance criteria:**
- [x] **Option A (preferred):** Private = collaborator list only; no password re-prompt
- [x] **Option B:** Optional doc-specific PIN set by owner (hashed server-side)
- [x] Remove misleading "password verification" copy if Option A
- [x] Private docs still excluded from global search
- [x] Creator manages collaborator list (existing behavior preserved)

**Fix shipped:**
- [x] Option A: authorized users get full content immediately
- [x] Password challenge removed from Docs page
- [x] `/verify` kept as deprecated no-op (returns doc if already allowed)
- [x] UI copy: "Only you and people listed below can open this document"

**Files:** `server/routes/docs.ts`, `client/pages/Docs.tsx`, `client/components/docs/DocDetails.tsx`

---

### P1 — High value

#### DOCS-P1-001 — Template library + "New from template"

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Planning workflows |
| **Effort** | M |
| **Status** | ✅ Done |
| **Phase** | MVP |

**Problem:** Every document starts blank. PMs, tech leads, and QA cannot quickly create PRDs, specs, meeting notes, RFCs, or retros.

**Acceptance criteria:**
- [x] Seed 5 templates: PRD, Technical Spec, Meeting Notes, RFC/Decision Log, Sprint Retro
- [x] "New from template" on DocsHome and sidebar
- [x] Template sets `template` field + pre-filled TipTap content
- [x] Template picker in create flow

**Fix shipped:**
- [x] `client/lib/docTemplates.ts` — 5 TipTap JSON templates
- [x] `TemplatePicker` dialog (blank + templates)
- [x] Create flow passes `template`, `content`, `category`, `tags`
- [x] DocsHome “Starting points” cards create from PRD / Tech Spec / Meeting Notes when library is empty

**Files:** `client/lib/docTemplates.ts`, `client/components/docs/TemplatePicker.tsx`, `client/pages/Docs.tsx`, `client/components/docs/DocsHome.tsx`, `client/components/docs/DocSidebar.tsx`, `client/components/docs/CollectionDetail.tsx`

---

#### DOCS-P1-002 — Image and file attachments in TipTap editor

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Editor |
| **Effort** | M |
| **Status** | ✅ Done |
| **Phase** | MVP |

**Problem:** Docs cannot contain images or file attachments despite org upload infrastructure supporting `source: "doc"`.

**Acceptance criteria:**
- [x] TipTap Image extension wired to `uploadOrgFile({ source: "doc", sourceId })`
- [x] Drag-drop image into editor
- [x] File attachment block (link to download)

**Fix shipped:**
- [x] `@tiptap/extension-image` + `@tiptap/extension-link`
- [x] Toolbar Image / Attach buttons + paste image support
- [x] Drag-drop: images/files upload; `.md`/`.txt` keep import flow
- [x] Non-image files insert download link with filename + size
- [x] Quota errors surfaced via toast (413 → clear message)

**Files:** `client/components/docs/DocEditor.tsx`, `client/global.css`, `client/lib/upload.ts` (existing)
- [ ] Respects org storage quota

**Files:** `client/components/docs/DocEditor.tsx`, `client/lib/upload.ts`

---

#### DOCS-P1-003 — Bidirectional doc links (tasks and projects)

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Integration hub |
| **Effort** | M |
| **Status** | ✅ Done |
| **Phase** | MVP |

**Problem:** Docs link to tasks/projects one-way. Task detail and sprint views do not show linked docs — Kornest's best differentiation is underused.

**Acceptance criteria:**
- [x] Task detail shows linked docs with open link
- [x] Sprint view shows linked docs (if applicable)
- [x] `GET /api/docs?linkedTo=taskId` or reverse lookup query
- [x] Link/unlink from task detail (optional)

**Fix shipped:**
- [x] `GET /api/docs?linkedTo=&linkedType=` reverse filter
- [x] Shared `LinkedDocsPanel` on TaskDetailDialog + SprintCard
- [x] ProjectDetail reverse lookup preserved

**Files:** `server/routes/docs.ts`, `client/components/docs/LinkedDocsPanel.tsx`, `client/components/tasks/TaskDetailDialog.tsx`, `client/components/tasks/SprintCard.tsx`, `client/hooks/useDocs.ts`

---

#### DOCS-P1-004 — Tags UI in doc details

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | S |
| **Status** | ✅ Done |
| **Phase** | MVP |

**Acceptance criteria:**
- [x] Add/remove tags in DocDetails panel
- [x] Tags persist via PATCH
- [x] Tags searchable in sidebar and global search

**Files:** `client/components/docs/DocDetails.tsx`

---

#### DOCS-P1-005 — Favorites and pinned documents

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | M |
| **Status** | ✅ Done |
| **Phase** | MVP |

**Acceptance criteria:**
- [x] Star/unstar doc from tree or details
- [x] Quick Access "Favorites" shows real pinned docs per user
- [x] Persisted in user preferences or `DocumentFavorite` collection

**Fix shipped:**
- [x] `DocumentFavorite` model + GET/POST/DELETE favorite APIs
- [x] Star in CollectionTree ··· menu; Quick Access Favorites list

**Files:** `server/models/DocumentFavorite.ts`, `server/routes/docs.ts`, `client/hooks/useDocs.ts`, `client/components/docs/CollectionTree.tsx`, `client/components/docs/DocSidebar.tsx`

---

#### DOCS-P1-006 — Slash command menu (TipTap suggestion)

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | M |
| **Status** | ✅ Done |
| **Phase** | MVP |

**Problem:** Editor placeholder says `Type "/" for commands` but no slash menu is wired (`slashMenu` state unused).

**Acceptance criteria:**
- [x] `/` opens block type menu (headings, list, task, table, quote, code, divider)
- [x] Keyboard navigation in menu
- [x] Remove unused dead state

**Files:** `client/components/docs/DocEditor.tsx`, `client/components/docs/SlashCommandMenu.tsx`

---

#### DOCS-P1-007 — Syntax highlighting in code blocks

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | S |
| **Status** | ✅ Done |
| **Phase** | MVP |

**Problem:** `@tiptap/extension-code-block-lowlight` is in `package.json` but not configured in DocEditor.

**Acceptance criteria:**
- [x] Code blocks render with syntax highlighting (JS, TS, Python, JSON, bash minimum)
- [x] Language selector in code block toolbar

**Files:** `client/components/docs/DocEditor.tsx`, `client/global.css`

---

#### DOCS-P1-008 — Soft delete (archive) with restore

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | M |
| **Status** | ✅ Done |
| **Phase** | MVP |

**Problem:** DELETE permanently removes doc and all children — no undo, no admin recovery.

**Acceptance criteria:**
- [x] DELETE sets `deletedAt` instead of hard delete (or moves to archive status)
- [x] Archived docs visible in "Archived" filter with restore action
- [x] Hard purge after 30 days (admin-only, optional cron)

**Fix shipped:**
- [x] Soft delete cascade + restore endpoint
- [x] `?purge=1` permanent delete (already-in-trash or admin + 30d)
- [x] Trash banner + Restore in editor; Delete forever in tree

**Files:** `server/models/Document.ts`, `server/routes/docs.ts`, `client/components/docs/CollectionTree.tsx`, `client/components/docs/DocEditor.tsx`

---

#### DOCS-P1-009 — Wire Quick Access (recent updates, needs review)

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | S |
| **Status** | ✅ Done |
| **Phase** | MVP |

**Acceptance criteria:**
- [x] "Recent updates" lists docs sorted by `updatedAt` (last 10)
- [x] "Needs review" lists docs with `status: in-progress` or `reviewDueAt` past due
- [x] Click navigates to doc
- [x] Real counts displayed

**Files:** `client/components/docs/DocSidebar.tsx`

---

#### DOCS-P1-010 — Docs API automated test suite

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Phase** | MVP |

**Acceptance criteria:**
- [ ] `server/tests/docs.test.ts` with Vitest + supertest
- [ ] CRUD happy path
- [ ] Org isolation (org A cannot read org B doc)
- [ ] Private doc access rules
- [ ] Permission enforcement (after DOCS-P0-001)
- [ ] Linked items add/remove
- [ ] Cascade delete behavior

**Files:** `server/tests/docs.test.ts`

---

#### DOCS-P1-011 — Meeting notes → create doc flow

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Phase** | MVP |

**Acceptance criteria:**
- [ ] "Create meeting notes doc" action from meeting room or meeting history
- [ ] Pre-fills Meeting Notes template with date, attendees, agenda sections
- [ ] Links doc to meeting ID in `linkedItems`

**Files:** `client/pages/MeetingRoom.tsx` or meetings components, `server/routes/docs.ts`

---

#### DOCS-P1-012 — Document owner display + transfer ownership

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | S |
| **Status** | ✅ Done |
| **Phase** | MVP |

**Acceptance criteria:**
- [x] Owner shown in details (uses `createdBy` today)
- [x] "Transfer ownership" action (admin or current owner)
- [x] New owner gains edit/delete rights

**Fix shipped:**
- [x] `POST /api/docs/:id/transfer-ownership` `{ newOwnerId }`
- [x] Previous owner remains as editor; new owner removed from collaborators list
- [x] `permissions.canTransferOwnership` on API responses
- [x] Doc details: Owner row + Transfer dialog (org members)

**Files:** `server/lib/docPermissions.ts`, `server/routes/docs.ts`, `client/hooks/useDocs.ts`, `client/components/docs/DocDetails.tsx`

---

### P2 — Medium

| ID | Task | Effort | Status |
|----|------|--------|--------|
| DOCS-P2-001 | Version history + restore snapshot | L | ⬜ |
| DOCS-P2-002 | Real-time co-editing (Yjs + Socket.IO) | XL | ⬜ |
| DOCS-P2-003 | Page + inline comments with @mentions | L | ⬜ |
| DOCS-P2-004 | Spaces (team-scoped collections + inherited permissions) | L | ⬜ |
| DOCS-P2-005 | Mermaid diagrams + URL embeds (Figma, Loom) | M | ⬜ |
| DOCS-P2-006 | Paginated doc list API (`?page=&limit=&parentId=`) | M | ⬜ |
| DOCS-P2-007 | Knowledge health dashboard (stale docs, orphans) | M | ⬜ |
| DOCS-P2-008 | Outline scroll-to-heading in editor | S | ⬜ |
| DOCS-P2-009 | Wire Collection Share + Duplicate actions | M | ⬜ |
| DOCS-P2-010 | Cover image upload UI | S | ⬜ |

---

### P3 — Future / enterprise

| ID | Task | Effort | Status |
|----|------|--------|--------|
| DOCS-P3-001 | Audit log (view, edit, export, share, permission change) | L | ⬜ |
| DOCS-P3-002 | Approval workflow (Draft → In Review → Published) | L | ⬜ |
| DOCS-P3-003 | AI summarize doc + workspace Q&A (RAG) | XL | ⬜ |
| DOCS-P3-004 | Share links with expiration + optional password | M | ⬜ |
| DOCS-P3-005 | Full RBAC matrix (Guest/Commenter/Viewer/Editor/Admin) | L | ⬜ |
| DOCS-P3-006 | Offline editing with sync queue | XL | ⬜ |

---

## Bug register

| ID | Summary | Severity | Task | Status |
|----|---------|----------|------|--------|
| BUG-DOCS-001 | Any org member can PATCH any public doc | Critical | DOCS-P0-001 | ✅ Fixed |
| BUG-DOCS-002 | Any org member can DELETE any public doc | Critical | DOCS-P0-001 | ✅ Fixed |
| BUG-DOCS-003 | Document body not searchable | Critical | DOCS-P0-002 | ✅ Fixed |
| BUG-DOCS-004 | Planning/Specs filters are non-functional | High | DOCS-P0-003 | ✅ Fixed |
| BUG-DOCS-005 | DocsHome shows fake metric strings | High | DOCS-P0-004 | ✅ Fixed |
| BUG-DOCS-006 | Private doc uses user login password | High | DOCS-P0-006 | ✅ Fixed |
| BUG-DOCS-007 | Quick Access section non-functional | High | DOCS-P1-009 | 🔍 Confirmed (counts real; Favorites still P1) |
| BUG-DOCS-008 | Slash command placeholder never wired | Medium | DOCS-P1-006 | 🔍 Confirmed |
| BUG-DOCS-009 | Concurrent edit last-write-wins (data loss) | High | DOCS-P2-002 | 🔍 Confirmed |
| BUG-DOCS-010 | Module gate only on POST create | Medium | DOCS-P0-005 | ✅ Fixed |
| BUG-DOCS-011 | Share / Duplicate menu items are stubs | Medium | DOCS-P2-009 | 🔍 Confirmed |
| BUG-DOCS-012 | Hard delete cascades all children permanently | Medium | DOCS-P1-008 | 🔍 Confirmed |

---

## QA phase tracker

### QA-P01 — Knowledge architecture (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P01-001 | Create collection at root | Appears in tree | ⬜ |
| QA-P01-002 | Create page inside collection | Nested under parent | ⬜ |
| QA-P01-003 | Create sub-collection | 3-level nesting works | ⬜ |
| QA-P01-004 | Move doc via drag-drop | parentId updates | ⬜ |
| QA-P01-005 | Move doc to root via drop zone | parentId null | ⬜ |
| QA-P01-006 | Delete collection | Children cascade deleted | ⬜ |
| QA-P01-007 | Circular collection move blocked | Move rejected | ⬜ |

---

### QA-P02 — Editor (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P02-001 | Type rich text, wait 1s | Autosave persists | ⬜ |
| QA-P02-002 | Reload page | Content restored | ⬜ |
| QA-P02-003 | Create table | Renders and saves | ⬜ |
| QA-P02-004 | Task checklist toggle | Persists checked state | ⬜ |
| QA-P02-005 | Import .md file | Content converted | ⬜ |
| QA-P02-006 | Export PDF | Print dialog opens | ⬜ |
| QA-P02-007 | Export Markdown | Valid .md downloaded | ⬜ |
| QA-P02-008 | Focus mode | Sidebars hidden; Esc exits | ⬜ |
| QA-P02-009 | Navigate away mid-save | No data loss | ⬜ |
| QA-P02-010 | Large paste (10k chars) | Saves without timeout | ⬜ |

---

### QA-P03 — Organization & navigation (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P03-001 | Open /docs | DocsHome renders | ⬜ |
| QA-P03-002 | Click collection | CollectionDetail table | ⬜ |
| QA-P03-003 | Sidebar title search | Filters tree | ⬜ |
| QA-P03-004 | Archived filter | Shows archived only | ⬜ |
| QA-P03-005 | Planning filter | Filters by tag/template | ⬜ After DOCS-P0-003 |
| QA-P03-006 | Recently edited list | Real docs, sorted by date | ⬜ |
| QA-P03-007 | Breadcrumb in collection | Correct path | ⬜ |

---

### QA-P04 — Search & discovery (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P04-001 | Global search by doc title | Result links to /docs/:id | ⬜ |
| QA-P04-002 | Global search by tag | Doc appears | ⬜ |
| QA-P04-003 | Global search by body text | Doc appears | ⬜ After DOCS-P0-002 |
| QA-P04-004 | Private doc in search | Not returned | ⬜ |
| QA-P04-005 | Search < 2 chars | Empty results | ⬜ |

---

### QA-P05 — Collaboration (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P05-001 | Two users edit same doc | Conflict warning or merge | ⬜ After DOCS-P2-002 |
| QA-P05-002 | Add comment on doc | Comment persists | ⬜ After DOCS-P2-003 |
| QA-P05-003 | @mention user | Notification sent | ⬜ After DOCS-P2-003 |
| QA-P05-004 | View doc while other edits | Presence indicator | ⬜ After DOCS-P2-002 |

---

### QA-P06 — Document lifecycle (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P06-001 | Set status to Published | Badge updates | ⬜ |
| QA-P06-002 | Archive doc | Hidden from default filters | ⬜ |
| QA-P06-003 | Restore archived doc | Returns to active | ⬜ After DOCS-P1-008 |
| QA-P06-004 | View version history | Snapshots listed | ⬜ After DOCS-P2-001 |
| QA-P06-005 | Restore previous version | Content reverted | ⬜ After DOCS-P2-001 |

---

### QA-P07 — Planning workflows (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P07-001 | Create doc from PRD template | Sections pre-filled | ⬜ After DOCS-P1-001 |
| QA-P07-002 | Create meeting notes template | Agenda/actions sections | ⬜ After DOCS-P1-001 |
| QA-P07-003 | Link doc to sprint | Appears in linked items | ⬜ |
| QA-P07-004 | Link doc to project | Bidirectional on project detail | ⬜ |
| QA-P07-005 | Create doc from meeting | Template + meeting link | ⬜ After DOCS-P1-011 |

---

### QA-P08 — Security (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P08-001 | Org A reads Org B doc | 404 | ⬜ |
| QA-P08-002 | Non-collaborator reads private doc | 404 | ⬜ |
| QA-P08-003 | Non-owner toggles private | 403 | ⬜ |
| QA-P08-004 | Member edits doc they don't own | 403 | ⬜ After DOCS-P0-001 |
| QA-P08-005 | Member deletes others' doc | 403 | ⬜ After DOCS-P0-001 |
| QA-P08-006 | Starter plan creates doc | 403 module gate | ⬜ After DOCS-P0-005 |
| QA-P08-007 | Private doc in global search | Excluded | ⬜ |

---

### QA-P09 — Permissions model (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P09-001 | Owner transfers ownership | New owner can edit | ⬜ After DOCS-P1-012 |
| QA-P09-002 | Viewer role cannot edit | 403 on PATCH | ⬜ After DOCS-P3-005 |
| QA-P09-003 | Commenter can comment only | PATCH blocked | ⬜ After DOCS-P3-005 |

---

### QA-P10 — Cross-module integration (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P10-001 | Link task from doc details | Link saved | ⬜ |
| QA-P10-002 | Open linked task | Navigates to /tasks | ⬜ |
| QA-P10-003 | Linked docs on project detail | Shows + unlink | ⬜ |
| QA-P10-004 | Linked docs on task detail | Shows docs | ⬜ After DOCS-P1-003 |
| QA-P10-005 | Chat share doc link | Opens doc | ⬜ Future |

---

### QA-P11 — UX & accessibility (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P11-001 | Empty docs home | CTA to create first doc | ⬜ |
| QA-P11-002 | Empty collection | CTA to create doc | ⬜ |
| QA-P11-003 | Loading state on doc open | Spinner shown | ⬜ |
| QA-P11-004 | Doc not found | Error state | ⬜ |
| QA-P11-005 | Mobile viewport | Usable (degraded OK) | ⬜ |
| QA-P11-006 | Toolbar buttons have labels/titles | Accessible | ⬜ |

---

### QA-P12 — Performance (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P12-001 | Org with 500 docs — list load | < 2s or paginated | ⬜ After DOCS-P2-006 |
| QA-P12-002 | Doc with 50k word content | Editor responsive | ⬜ |
| QA-P12-003 | Search across 1000 docs | < 500ms p95 | ⬜ After DOCS-P0-002 |
| QA-P12-004 | Tree render 200 nodes | No UI freeze | ⬜ |

---

### QA-P13 — Edge cases (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P13-001 | Doc deleted while editing | Save shows error | ⬜ |
| QA-P13-002 | Collection moved while child open | Tree updates on refresh | ⬜ |
| QA-P13-003 | Permission revoked mid-edit | Save blocked | ⬜ After DOCS-P0-001 |
| QA-P13-004 | Two tabs edit same doc | Last write wins (document risk) | ⬜ |
| QA-P13-005 | Very large image upload | Quota error surfaced | ⬜ After DOCS-P1-002 |
| QA-P13-006 | Import malformed markdown | Graceful fallback | ⬜ |

---

### QA-P14 — Analytics (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P14-001 | Open doc | View event recorded | ⬜ Future |
| QA-P14-002 | Admin sees most viewed docs | Ranked list | ⬜ Future |
| QA-P14-003 | Stale doc detection | Docs not edited > 90 days flagged | ⬜ After DOCS-P2-007 |

---

### QA-P15 — AI features (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P15-001 | Summarize doc | Summary generated | ⬜ After DOCS-P3-003 |
| QA-P15-002 | Ask question over workspace docs | Answer with citations | ⬜ After DOCS-P3-003 |
| QA-P15-003 | Generate PRD from prompt | Draft doc created | ⬜ After DOCS-P3-003 |

---

### QA-P16 — Competitive parity smoke (⬜ Not run)

| Test ID | Scenario | Notion/Confluence baseline | Kornest | Status |
|---------|----------|---------------------------|---------|--------|
| QA-P16-001 | Create doc from template | ✅ | ⬜ After P1-001 | ⬜ |
| QA-P16-002 | Full-text search | ✅ | ⬜ After P0-002 | ⬜ |
| QA-P16-003 | Restrict edit to specific users | ✅ | ⬜ After P0-001 | ⬜ |
| QA-P16-004 | Version history | ✅ | ⬜ After P2-001 | ⬜ |
| QA-P16-005 | Real-time co-editing | ✅ | ⬜ After P2-002 | ⬜ |
| QA-P16-006 | Inline comments | ✅ | ⬜ After P2-003 | ⬜ |

---

## Recommended automated tests

### Priority 1 — Security & permissions (Vitest + supertest)

```typescript
describe("docs tenant isolation", () => {
  it("rejects cross-org doc read by ID");
  it("rejects cross-org doc PATCH");
  it("rejects non-owner DELETE on public doc");
  it("rejects non-collaborator read on private doc");
});

describe("docs permissions", () => {
  it("allows creator to PATCH own doc");
  it("blocks random org member from PATCH others doc");
  it("allows org admin to PATCH any doc");
});
```

### Priority 2 — Content & search

```typescript
describe("doc content text extraction", () => {
  it("extracts plain text from TipTap JSON");
  it("updates contentText on PATCH");
  it("finds doc by body text in search");
});
```

### Priority 3 — E2E (Playwright)

- Create collection → add page → edit → reload → content persists
- Link doc to project → visible on project detail
- Private doc → collaborator can open; non-collaborator gets 404
- Export markdown → valid file downloaded

---

## Recommended monitoring

| Metric | Alert |
|--------|-------|
| `docs.list.latency` p95 | > 500ms |
| `docs.patch.conflict` (future) | > 0 |
| `docs.search.latency` p95 | > 300ms |
| `docs.cross_org_access_attempt` | > 0 |
| `docs.list.count` per org | > 500 (pagination trigger) |
| `docs.autosave.errors` | > 1% of saves |

---

## Release readiness checklist

| # | Criterion | Status |
|---|-----------|--------|
| 1 | Edit/delete permissions enforced (DOCS-P0-001) | ✅ |
| 2 | Full-text search live (DOCS-P0-002) | ✅ |
| 3 | No fake metrics or broken filters (DOCS-P0-003, P0-004) | ✅ |
| 4 | Docs API auth + module gating (DOCS-P0-005) | ✅ |
| 5 | Private doc model clarified (DOCS-P0-006) | ✅ |
| 6 | Template library (DOCS-P1-001) | ✅ |
| 7 | Automated docs test suite (DOCS-P1-010) | 🟡 Unit + 8 API tests shipped with P0 |
| 8 | Two-org pen test on docs APIs | ❌ |
| 9 | Image/file attachments (DOCS-P1-002) | ✅ |

### Verdict by environment

| Environment | Recommendation |
|-------------|----------------|
| **Multi-tenant production (knowledge OS claim)** | 🟡 P0 security shipped; complete P1 before marketing as wiki |
| **Internal wiki for small team** | ✅ OK after P0 |
| **Replace Notion/Confluence** | ❌ Not feasible until P0 + P1 + P2 |
| **After P0** | ⚠️ Honest SMB knowledge base |
| **After P0 + P1** | ✅ Credible team wiki with Kornest integration |
| **After P2 + P3** | ✅ Enterprise knowledge platform candidate |

---

## Product roadmap (from audit)

### NOW — Critical (P0)

1. DOCS-P0-001 — Edit/delete permissions  
2. DOCS-P0-002 — Full-text search  
3. DOCS-P0-003 — Fix Planning/Specs filters  
4. DOCS-P0-004 — Remove fake metrics  
5. DOCS-P0-005 — API auth + module gating  
6. DOCS-P0-006 — Private doc access model  

### NEXT — High value (P1)

7. DOCS-P1-001 — Template library  
8. DOCS-P1-002 — Image/file attachments  
9. DOCS-P1-003 — Bidirectional doc links  
10. DOCS-P1-004 — Tags UI  
11. DOCS-P1-005 — Favorites  
12. DOCS-P1-006 — Slash commands  
13. DOCS-P1-007 — Syntax highlighting  
14. DOCS-P1-008 — Soft delete  
15. DOCS-P1-009 — Quick Access  
16. DOCS-P1-010 — Test suite  
17. DOCS-P1-011 — Meeting notes → doc  
18. DOCS-P1-012 — Transfer ownership  

### LATER — Medium (P2)

19. Version history → Realtime collab → Comments → Spaces → Mermaid → Pagination → Knowledge health  

### ENTERPRISE (P3)

25. Audit log → Approval workflows → AI Q&A → Share links → Full RBAC → Offline sync  

---

## Decision log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-08-04 | Audit created; all tasks start at ⬜ | Initial baseline from code review |
| 2026-08-04 | Verdict: ⚠️ Good foundation, not enterprise ready | Permissions + search + collab gaps |
| 2026-08-04 | Prefer collaborator-list private docs over user-password | Aligns with Notion/Confluence mental model |
| 2026-08-04 | Do not claim Notion replacement in marketing until P0+P1 | UX honesty; avoid churn |
| 2026-08-05 | **P0 shipped** (6/6) | Permissions, contentText search, auth gate, honest UX, private = ACL |
| 2026-08-05 | **P1-001 + P1-002 shipped** | Template library + TipTap image/file uploads via org storage |
| 2026-08-05 | **P1-003 → P1-009 shipped** | Bidirectional links, tags, favorites, slash menu, code highlight, soft delete, Quick Access |
| 2026-08-05 | **P1-012 shipped** | Doc ownership transfer; previous owner stays editor |

---

## Appendix — Editor feature parity matrix

| Feature | Kornest | Notion | Confluence | Priority |
|---------|---------|--------|------------|----------|
| Rich text | ✅ | ✅ | ✅ | — |
| Tables | ✅ | ✅ | ✅ | — |
| Task lists | ✅ | ✅ | ✅ | — |
| Code blocks + highlight | ❌ | ✅ | ✅ | P1 |
| Images | ✅ | ✅ | ✅ | P1 |
| File attachments | ✅ | ✅ | ✅ | P1 |
| Embeds | ❌ | ✅ | ✅ | P2 |
| Slash commands | ❌ | ✅ | ✅ | P1 |
| Comments | ❌ | ✅ | ✅ | P2 |
| Realtime collab | ❌ | ✅ | ✅ | P2 |
| Version history | ❌ | ✅ | ✅ | P2 |
| Templates | ❌ | ✅ | ✅ | P1 |
| Full-text search | ❌ | ✅ | ✅ | P0 |
| Permissions | ❌ | ✅ | ✅ | P0 |

---

## Appendix — Ideal doc details panel (target state)

```
Doc Details
├── Outline (scroll-to-heading)
├── Properties
│   ├── Status
│   ├── Owner (transfer)
│   ├── Review due date
│   ├── Template
│   ├── Tags (editable)
│   └── Collection breadcrumb
├── Access
│   ├── Visibility (workspace / private / restricted)
│   └── Collaborators + roles
├── Linked items
│   ├── Projects, Tasks, Sprints, Docs, Meetings
│   └── + Add link
├── Activity
│   ├── Recent edits
│   └── Comments count
└── Actions
    ├── Duplicate
    ├── Export
    ├── Archive
    └── View history
```

---

## Appendix — Blockers ranked by impact (Notion/Confluence replacement)

| Rank | Blocker | Impact | Task |
|------|---------|--------|------|
| 1 | No real-time collaboration or comments | Critical | DOCS-P2-002, P2-003 |
| 2 | No document-level permissions | Critical | DOCS-P0-001 |
| 3 | No full-text search | Critical | DOCS-P0-002 |
| 4 | No version history | Critical | DOCS-P2-001 |
| 5 | No template/workflow system | High | DOCS-P1-001 |
| 6 | Broken/misleading UI (filters, metrics) | High | DOCS-P0-003, P0-004 |
| 7 | One-way integrations only | High | DOCS-P1-003 |
| 8 | Inadequate private doc security model | High | DOCS-P0-006 |
| 9 | No scale architecture | Medium | DOCS-P2-006 |
| 10 | No audit/compliance | Medium | DOCS-P3-001 |
| 11 | Missing rich content (images, embeds) | Medium | DOCS-P1-002, P2-005 |
| 12 | No AI knowledge features | Medium | DOCS-P3-003 |

---

*End of document. Update **Last updated** and progress tables when tasks ship.*
