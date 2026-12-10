# Kornest — Product Strategy Audit: Task Tracker

**Created:** 2026-07-19  
**Source:** Full product strategy audit (July 2026)  
**Purpose:** Actionable, trackable tasks to execute the audit recommendations  
**North Star Metric:** Weekly Active Collaborating Users (WACU)

---

## How to use this document

1. **Pick a phase** — Start with P0 (Critical), then P1, P2, P3.
2. **Update status** — Change `[ ]` → `[x]` when done; update the Status column in summary tables.
3. **Assign owners** — Fill in `Owner:` on each task before sprint planning.
4. **Log decisions** — Use the [Decision Log](#decision-log) when scope changes (e.g. video stack).
5. **Review weekly** — Count open P0/P1 items; block releases on open security tasks.

### Status legend

| Status | Meaning |
|--------|---------|
| `⬜ Not started` | Not begun |
| `🟡 In progress` | Active work |
| `✅ Done` | Shipped & verified |
| `⏸ Blocked` | Waiting on dependency |
| `❌ Cancelled` | Won't do (note reason in Decision Log) |

### Effort legend

| Size | Estimate |
|------|----------|
| **S** | 1–2 days |
| **M** | 3–5 days |
| **L** | 1–2 weeks |
| **XL** | 2+ weeks |

### Task ID format

`PROD-{Priority}-{###}` — e.g. `PROD-P0-001`

---

## Progress summary

| Phase | Total | Done | In progress | Not started |
|-------|-------|------|-------------|-------------|
| P0 — Critical | 15 | 8 | 2 | 4 |
| P1 — High | 15 | 0 | 0 | 15 |
| P2 — Medium | 14 | 0 | 0 | 14 |
| P3 — Future | 8 | 0 | 0 | 8 |
| Remove / Deprecate | 7 | 0 | 0 | 7 |
| **Total** | **59** | **8** | **2** | **48** |

> Update this table when tasks are completed. **P0-002** cancelled (org Admin page removed).

---

## Remaining work snapshot (2026-07-23)

**Ship blockers / do next**

| Priority | Task ID | What | Status |
|----------|---------|------|--------|
| 1 | **PROD-P0-013** | Deploy **Kornest Console** to `console.kornest.com` (build + `CONSOLE_HOSTS` + seed admin) | 🟡 App deployed — **nginx sudo step pending** |
| 2 | **PROD-P0-015** | Production email live — verify signup email in prod | 🟡 SMTP wired on VPS |
| 3 | **PROD-P0-007** | Video UX — Meetings single entry, Room hidden | ✅ Done |
| 4 | **PROD-P0-010** | Nav simplification (depends on P0-007) | ⬜ |
| 5 | **PROD-P0-011** | Activation metrics instrumentation | ⬜ |

**Recently completed (P0)**

| Task ID | Summary |
|---------|---------|
| PROD-P0-004 | Onboarding tour (driver.js) |
| PROD-P0-005 | Global search (`/api/search`, Cmd+K) |
| PROD-P0-006 | Landing CTAs → `/signup` |
| PROD-P0-008 | Brand consistency (`Kornest`, `docs/BRAND.md`) |
| PROD-P0-009 | OAuth stub buttons removed |
| PROD-P0-014 | Legal pages (`/privacy`, `/terms`, `/security`) + footer |
| PROD-P0-012 | Empty states (dashboard, tasks, chat) |

**Launch-adjacent (P1, after P0)**

| Task ID | Summary |
|---------|---------|
| PROD-P1-008 | Trial → paid conversion (banner, 7/3/1d emails, Stripe checkout) |
| PROD-P0-014 (Phase 2) | About, Blog (empty), Changelog, Careers — no public roadmap page |

**Infra checklist (Console deploy — PROD-P0-013)**

- [x] Rebrand platform-admin → **Kornest Console**
- [x] Host-based routing (`CONSOLE_HOSTS`) in `server/node-build.ts`
- [x] `docs/CONSOLE_DEPLOY.md`
- [x] `pnpm build` on VPS + restart app
- [x] `CONSOLE_HOSTS=console.kornest.com` in production `.env`
- [ ] Nginx preserves `Host` header for console subdomain — run `sudo bash ~/apply-console-nginx.sh` on VPS
- [x] `pnpm seed:platform-admin` (hello.imtiaz@jetixia.com)
- [ ] Verify https://console.kornest.com/login (after nginx)

**Infra checklist (Email — PROD-P0-015)**

- [x] Mailcow domain `kornest.com` + DNS (MX, SPF, DKIM)
- [x] Mailboxes: `noreply@`, `support@`, `sales@`
- [x] SMTP test script (`pnpm test:smtp`)
- [x] Copy SMTP block to **production** `.env` on VPS
- [ ] Restart app; test signup verification email in prod

---

## Strategic context (1-page)

| Question | Answer |
|----------|--------|
| **What is Kornest?** | Multi-module team workspace — agile PM, chat, video, docs, noticeboard, leave/HR |
| **Primary ICP** | 15–75 person agencies & product teams (founder/ops-led) |
| **Positioning** | Company Operating System — work + internal ops in one affordable workspace |
| **Core bet** | Cross-feature integration (chat→task, unified inbox, search), not more modules |
| **Biggest risk** | Feature buffet without integration |
| **Biggest opportunity** | Leave + notices + agile work — rare combo in collab tools |
| **AI strategy** | Self-hosted **Qwen 2.5 14B** on VPS — ship user-facing AI in **P2**; **90-day Business promo**, then paid add-on (**PROD-P2-014**) |

---

## AI roadmap (Qwen 2.5 14B on VPS)

**Provider:** Self-hosted Qwen 2.5 14B on VPS via OpenAI-compatible API (Ollama / vLLM). Express proxy only — never call VPS from the browser.

**Do not ship user-facing AI in P0.** Build manual integrations in P1; turn on AI in P2 after search + chat→task exist.

| Phase | When | AI work |
|-------|------|---------|
| **P1 (late)** | ~60–90 days | **PROD-P1-015** — `aiService` + env + health check (no UI) |
| **P2** | ~3–6 months | First features: meeting summary → chat suggest → doc summarize → Ask Kornest |
| **P2 (billing)** | At AI launch | **PROD-P2-014** — 90-day Business promo, then Stripe AI add-on |
| **P3** | ~6–12 months | Leave policy Q&A (RAG), deeper copilot |

**Build order (P2):** P1-015 → P2-001 → P2-011 → P2-012 → P2-002 → P2-013

**Plan gating (target):**

| Tier | AI access |
|------|-----------|
| Starter | None |
| Team | Optional teaser (e.g. 5 actions/mo) after P2 stabilizes |
| Business | Full AI during **90-day promo**; then AI add-on or bundled upgrade |
| Enterprise | Negotiated token limits |

---

# P0 — Critical (0–30 days)

> Must fix or build immediately. Block production sales on security items.

---

## PROD-P0-001 — Fix org admin API authorization

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Security |
| **Owner** | _TBD_ |
| **Effort** | S |
| **Status** | ✅ Done |
| **Dependencies** | None |

**Problem:** `GET /api/admin/users`, email settings, and stats are accessible to any org member, not just admin/owner.

**Acceptance criteria:**
- [x] All `/api/admin/*` mutation routes require `owner` or `admin` role
- [x] All `/api/admin/*` read routes require `owner` or `admin` role
- [x] Non-admin receives 403 with clear error message
- [x] Manual test: member role cannot fetch user list or email settings

**Files:** `server/routes/admin.ts`, `server/lib/orgAdminAuth.ts`

---

## PROD-P0-002 — Add frontend role guard on Admin page

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Security |
| **Status** | ❌ Cancelled — `/admin` UI removed; org management lives in **Settings** |

**Note:** Backend `/api/admin/*` routes retained (secured via `requireOrgAdmin`) for potential future use. Member/role management is available under Settings → Members.

---

## PROD-P0-003 — Replace mock header notifications with real notification service (v1)

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Retention / UX |
| **Owner** | _TBD_ |
| **Effort** | L |
| **Status** | ✅ Done |
| **Dependencies** | None |

**Problem:** Header uses hardcoded `initialNotifications` — breaks trust, no daily return loop.

**Acceptance criteria:**
- [x] `Notification` model or aggregated feed from tasks, leave, notices, mentions
- [x] `GET /api/notifications` returns real user-specific items
- [x] Mark-as-read persists
- [x] Header bell shows unread count from API
- [x] Remove hardcoded mock data from `Header.tsx`

**Subtasks:**
- [ ] Define notification event types (task_assigned, leave_pending, notice_published, mention)
- [ ] Emit notifications on server when events occur
- [ ] Build notification dropdown UI wired to API
- [ ] Add "View all" link (can be v1.1)

**Files (likely):** `client/components/layout/Header.tsx`, new `server/routes/notifications.ts`, new model

---

## PROD-P0-004 — Build onboarding wizard (first 5 minutes)

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Activation |
| **Owner** | _TBD_ |
| **Effort** | M |
| **Status** | ✅ Done |
| **Dependencies** | None |

**Problem:** After signup, users land on empty dashboard with no guided path. A naive “create task” step is **wrong for this product** — tasks without a sprint go to **backlog**, and **All Tasks** board only shows the **active sprint**.

### How Kornest work flow actually works

```
Backlog (no sprintId)  →  Create/plan sprint  →  Start sprint  →  Task board (/tasks)
       ↑ optional project tag on tasks — NOT required for board
```

- **Backlog** = tasks with `sprintId: null`
- **Task board** = tasks in the **ACTIVE** sprint only (empty if no sprint started)
- **Projects** = optional portfolio layer — do not make project step 1

### Recommended wizard flow (plan-aware)

**Core path (all plans with sprints — Starter, Team, Business, trial):**

| Step | Action | Where it goes |
|------|--------|---------------|
| 1 | Welcome — explain backlog → sprint → board | — |
| 2 | Add 2–3 **backlog** tasks *(or “Use sample tasks”)* | Backlog |
| 3 | Create a sprint (name + dates) | Backlog / sprints |
| 4 | Move sample tasks into sprint + **Start sprint** | Backlog |
| 5 | Open task board — see kanban | `/tasks` |
| 6 | Invite 1 teammate | Settings invite |

**Plan-gated optional steps (show only if `hasModule()`):**

| Step | Module | Plans |
|------|--------|-------|
| Create a team channel / say hi in chat | `chat` | Team+ |
| Schedule a quick meeting | `rooms` | Team+ |
| Publish a welcome notice | `noticeboard` | Team+ |
| Set up leave policy preview | `leave` | Business+ |

**Starter-specific copy:**
- “You can run **3 open sprints** (planned or active) on Starter — complete anytime.”
- Show complete sprint; `canCompleteSprint: true`
- Do not promise chat/meetings/leave steps

**Trial (30-day Business) signup:**
- Show full core path + optional chat/invite steps
- Badge: “You’re on a Business trial — all modules unlocked for 30 days”

**Read-only / expired trial:**
- Wizard not shown or show upgrade CTA only

### Acceptance criteria (revised)

- [x] New org **owner** sees wizard on first login (dismissible, resumable)
- [x] Step 2 creates tasks in **backlog** (no `sprintId`), not directly on board
- [x] Step 3–4 creates sprint and starts it (respect `maxActiveSprints` from plan)
- [x] Step 5 confirms tasks visible on `/tasks` board
- [x] Step 6 invite teammate (or copy invite link)
- [x] Optional steps hidden when module not in plan (`usePlanFeatures().hasModule`)
- [x] Starter: enforce 1-sprint limit messaging; no locked-module teases without upgrade link
- [x] `onboardingCompleted` (+ step progress) on org or user
- [x] Dashboard empty state → “Continue setup” if wizard incomplete
- [ ] Track step completion for analytics

### Do NOT include in v1 wizard

- [ ] “Create project first” as required step (optional skip only)
- [ ] Create task on `/tasks` before active sprint exists
- [ ] Steps for modules not on plan without clear upgrade path

**Subtasks:**
- [x] `onboardingProgress` on Organization or User
- [x] `OnboardingWizard` component with step state machine
- [x] Reuse `useCreateTask`, `useCreateSprint`, start sprint APIs
- [x] Plan hooks: `usePlanFeatures()` for module + sprint limits
- [x] Sample task seed option (3 backlog items)

**Files:** `shared/onboarding.ts`, `server/routes/onboarding.ts`, `server/models/Organization.ts`, `client/components/onboarding/OnboardingWizard.tsx`, `client/hooks/useOnboarding.ts`, `client/contexts/OnboardingContext.tsx`, `client/App.tsx`, `client/pages/Dashboard.tsx`

---

## PROD-P0-005 — Global search MVP (tasks, docs, people)

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | UX / Differentiation |
| **Owner** | _TBD_ |
| **Effort** | L |
| **Status** | ✅ Done |
| **Dependencies** | None |

**Problem:** No Cmd+K / global search — users stay in silos.

**Acceptance criteria:**
- [x] Cmd+K (Mac) / Ctrl+K (Win) opens command palette
- [x] Search returns tasks, docs, users (min 3 entity types)
- [x] Results navigate to correct page on select
- [x] Search scoped to current organization
- [x] Debounced input; results under 500ms for typical orgs

**Subtasks:**
- [x] Command palette UI component
- [x] `GET /api/search?q=` endpoint
- [x] Index or query tasks, documents, users
- [x] Keyboard navigation in results

---

## PROD-P0-006 — Fix landing page CTAs (Hero + buttons → /signup)

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Acquisition |
| **Owner** | _TBD_ |
| **Effort** | S |
| **Status** | ✅ Done |
| **Dependencies** | None |

**Problem:** Hero "Start for free" and "Watch demo" buttons are not linked.

**Acceptance criteria:**
- [x] "Start for free" → `/signup`
- [x] "Watch demo" → `/product` (product tour page; no separate demo URL yet)
- [x] All landing CTAs audited across Index, Pricing, Product, CTA components

**Files (likely):** `client/components/landing-page/Hero.tsx`, `CTA.tsx`, `Navbar.tsx`

---

## PROD-P0-007 — Video UX consolidation decision + single entry point

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Product / Architecture |
| **Owner** | _TBD_ |
| **Effort** | M |
| **Status** | ✅ Done |
| **Dependencies** | Decision Log entry |

**Problem:** Two video products (Meetings/MediaSoup + Room/Agora) confuse users and inflate cost.

**Decision (2026-07):** **Meetings** (`/meetings`) is the single customer video entry. **Room** (`/room`, Agora hub) is hidden from nav and redirects to Meetings. Dashboard calendar joins use `/meetings/:id`. Marketing and plan limits aligned — see `docs/KORNEST_SUBSCRIPTION_AND_ROADMAP.md` § Video.

**Acceptance criteria:**
- [x] Written decision: primary entry = **Meetings** (Room retained internally, not sold separately)
- [x] Sidebar shows one video item — **Meetings** only (`/room` hidden via `CONSOLIDATED_VIDEO_HIDDEN_ROUTES` + prod toggles)
- [x] Secondary route redirects to primary — `/room` → `/meetings`
- [x] Marketing copy updated to single video story
- [x] Plan limits documented for chosen stack

**Files:** `client/lib/navVisibility.ts`, `client/App.tsx`, pricing/landing/product pages, `docs/KORNEST_SUBSCRIPTION_AND_ROADMAP.md`

---

## PROD-P0-008 — Brand consistency pass (Kornest)

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | GTM |
| **Owner** | _TBD_ |
| **Effort** | S |
| **Status** | ✅ Done |
| **Dependencies** | Brand decision |

**Problem:** Kornest, legacy names (Jettask, DevConnect, Booking Desk), and template strings appeared in different places.

**Acceptance criteria:**
- [x] Single customer-facing brand name documented → **`docs/BRAND.md`** + `shared/brand.ts`
- [x] Logo, page titles, emails, NoOrganization page aligned
- [x] Staging vs production naming rules documented

**Decision:** Customer-facing brand is **Kornest** everywhere (UI, emails, domains, TOTP issuer). Internal only: npm `kornest`, repo `tasks-sys-V2`, Jetixia infra on staging.

**Files (likely):** `Logo.tsx`, `NoOrganization.tsx`, email templates, `index.html`, landing pages

---

## PROD-P0-009 — Remove or hide OAuth stub buttons

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Trust |
| **Owner** | _TBD_ |
| **Effort** | S |
| **Status** | ✅ Done |
| **Dependencies** | None |

**Problem:** GitHub/Google OAuth creates fake users — damages trust if clicked.

**Acceptance criteria:**
- [x] OAuth buttons removed from Login and Signup OR real OAuth implemented
- [x] `POST /api/auth/oauth/:provider` stub removed or gated behind feature flag (`OAUTH_ENABLED=true`)
- [x] No user-facing path to fake OAuth flow

**Files (likely):** `client/pages/auth/Login.tsx`, `Signup.tsx`, `server/routes/auth.ts`

---

## PROD-P0-010 — Navigation simplification (reduce sidebar overload)

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | UX |
| **Owner** | _TBD_ |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | PROD-P0-007 (video consolidation) |

**Problem:** 13 sidebar items cause cognitive overload.

**Acceptance criteria:**
- [ ] Default visible nav ≤ 7 primary items
- [ ] Planning group merged or tabbed (Backlog, Tasks, Reports, Docs)
- [ ] Scrum board accessible from Planning (not hidden orphan route)
- [ ] "More" or collapsible section for secondary items
- [ ] User testing: new user finds tasks + chat within 30 seconds

**Files (likely):** `client/components/layout/Sidebar.tsx`

---

## PROD-P0-011 — Define and instrument activation metric

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Metrics |
| **Owner** | _TBD_ |
| **Effort** | S |
| **Status** | ⬜ Not started |
| **Dependencies** | None |

**Problem:** No shared definition of "activated org."

**Acceptance criteria:**
- [ ] Activation definition documented: 1 project + 5 tasks + 2 members + 1 collaboration event within 14 days
- [ ] Events tracked: signup, project_created, task_created, invite_sent, member_joined, message_sent, meeting_joined
- [ ] Dashboard or admin view shows activation funnel (can be platform-admin first)

---

## PROD-P0-012 — Improve empty states (dashboard, tasks, chat)

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Activation |
| **Owner** | _TBD_ |
| **Effort** | M |
| **Status** | ✅ Done |
| **Dependencies** | PROD-P0-004 |

**Problem:** New orgs see blank screens — high day-1 churn risk.

**Acceptance criteria:**
- [x] Dashboard empty state: CTA to create project or run onboarding
- [x] Tasks empty state: CTA to add tasks or use template
- [x] Chat empty state: CTA to create channel or invite team
- [ ] Optional: seed sample project on signup (feature-flagged)

---

## PROD-P0-013 — Deploy Kornest Console (`console.kornest.com`)

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | GTM / Ops |
| **Owner** | _TBD_ |
| **Effort** | S |
| **Status** | 🟡 In progress |
| **Dependencies** | None |

**Problem:** Platform operator dashboard existed only in dev; needed production deploy and clear branding.

**Acceptance criteria:**
- [x] Rebrand UI to **Kornest Console** (not “Platform Admin”)
- [x] Production build included in `pnpm build` → `dist/platform-admin`
- [x] Host-based routing via `CONSOLE_HOSTS` (default `console.kornest.com`)
- [x] Deploy guide: `docs/CONSOLE_DEPLOY.md`
- [ ] VPS: `pnpm build`, set `CONSOLE_HOSTS`, restart app
- [ ] DNS `console.kornest.com` → app server (Cloudflare ✅)
- [ ] Seed platform admin + verify login at `/login`

**Files:** `platform-admin/`, `server/node-build.ts`, `server/lib/consoleHost.ts`, `shared/brand.ts`

---

## PROD-P0-014 — Marketing legal pages & footer links

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Trust / GTM |
| **Owner** | _TBD_ |
| **Effort** | S |
| **Status** | ✅ Done |
| **Dependencies** | PROD-P0-008 |

**Problem:** Footer links are `#`; Login/Signup link to `/terms` and `/privacy` which 404.

**Acceptance criteria:**
- [x] Routes: `/privacy`, `/terms`, `/security`
- [x] Footer wired (Contact support / Sales already use `@shared/brand` emails)
- [x] Signup checkbox links resolve
- [x] Optional Phase 2: `/about`, `/changelog`, `/blog` (empty — Console CMS later), `/careers` (no `/roadmap`)

**Files:** `client/pages/legal/`, `client/components/legal/LegalPageLayout.tsx`, `client/App.tsx`, `client/components/landing-page/Footer.tsx`

---

## PROD-P0-015 — Production email (Mailcow)

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Trust / Ops |
| **Owner** | _TBD_ |
| **Effort** | S |
| **Status** | 🟡 In progress |
| **Dependencies** | None |

**Problem:** Transactional email required for signup verify, invites, meetings; was on legacy Jetixia SMTP.

**Acceptance criteria:**
- [x] Mailcow domain `kornest.com` + DNS (MX → `mail.jetixia.com`, SPF, DKIM)
- [x] Mailboxes: `noreply@`, `support@`, `sales@` @kornest.com
- [x] App defaults + `pnpm test:smtp` script
- [ ] Production `.env` SMTP vars on VPS
- [ ] End-to-end: signup verification email in prod
- [ ] DMARC/SPF green in Mailcow (monitor)

**Files:** `.env`, `shared/email.config.ts`, `server/services/EmailService.ts`, `docs/BRAND.md`

---

# P1 — High priority (30–90 days)

> Product-market fit and differentiation.

---

## PROD-P1-001 — Chat message → Create task

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Integration |
| **Owner** | _TBD_ |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | None |

**Problem:** Conversations don't become tracked work — core differentiation gap.

**Acceptance criteria:**
- [ ] "Create task" action on message context menu
- [ ] Task pre-filled with message text + link back to message/channel
- [ ] Task stores `sourceMessageId` / `sourceChannelId` (or equivalent)
- [ ] Creator can assign project/sprint in modal
- [ ] (AI “suggest task” from message deferred to **PROD-P2-011**)

---

## PROD-P1-002 — Task detail → Discuss in chat (thread link)

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Integration |
| **Owner** | _TBD_ |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | PROD-P1-003 |

**Acceptance criteria:**
- [ ] Task detail has "Discuss" button
- [ ] Opens or creates channel/DM thread linked to task
- [ ] Task shows linked conversation

---

## PROD-P1-003 — Auto-create project channel

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Integration |
| **Owner** | _TBD_ |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | None |

**Acceptance criteria:**
- [ ] Creating a project optionally creates `#project-name` channel
- [ ] Project members auto-joined to channel
- [ ] Project detail shows linked channel
- [ ] Setting to disable auto-create

---

## PROD-P1-004 — Unified "Today" dashboard

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Retention |
| **Owner** | _TBD_ |
| **Effort** | L |
| **Status** | ⬜ Not started |
| **Dependencies** | PROD-P0-003 |

**Acceptance criteria:**
- [ ] Dashboard section: My tasks due today / overdue
- [ ] Section: Pending leave approvals (managers)
- [ ] Section: Unread mentions / messages
- [ ] Section: Today's meetings
- [ ] Section: Unread notices requiring ack
- [ ] Single scrollable "Today" view — daily habit driver

---

## PROD-P1-005 — Leave → team availability calendar

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Integration / HR |
| **Owner** | _TBD_ |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | None |

**Acceptance criteria:**
- [ ] Team calendar shows approved leave
- [ ] Meeting scheduler shows who's out (optional v1: read-only overlay)
- [ ] Manager view: team coverage this week

---

## PROD-P1-006 — Fix leave sidebar (wire or remove dead code)

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | UX / Polish |
| **Owner** | _TBD_ |
| **Effort** | S |
| **Status** | ⬜ Not started |
| **Dependencies** | None |

**Problem:** `isLeaveRoute = false` hardcoded; fake badge counts.

**Acceptance criteria:**
- [ ] Leave sub-nav works on `/leave` routes OR dead code removed
- [ ] Badge counts from real API (pending approvals, my requests)
- [ ] No hardcoded numbers in Sidebar

---

## PROD-P1-007 — Chat server-side socket broadcast

> **Full chat QA & task tracker:** [docs/CHAT_QA_AUDIT_AND_TASKS.md](./CHAT_QA_AUDIT_AND_TASKS.md) (2026-07-26)

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Reliability |
| **Owner** | _TBD_ |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | None |

**Problem:** Chat real-time depends on client emitting after REST save — fragile.

**Acceptance criteria:**
- [ ] Server emits `chat-message`, `message:edit`, `message:reaction` on successful API write
- [ ] All connected clients in channel receive updates
- [ ] Client fallback if socket disconnected (poll or reconnect)

---

## PROD-P1-008 — Trial → paid conversion flow

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Revenue |
| **Owner** | _TBD_ |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | None |

**Acceptance criteria:**
- [ ] In-app banner 7 days before trial ends
- [ ] Email reminders at 7d, 3d, 1d before expiry
- [ ] Graceful read-only mode messaging (already partially implemented)
- [ ] One-click upgrade from banner to Stripe checkout
- [ ] Track trial conversion rate

---

## PROD-P1-009 — Doc ↔ Task bidirectional links

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Integration |
| **Owner** | _TBD_ |
| **Effort** | S |
| **Status** | ⬜ Not started |
| **Dependencies** | None |

**Problem:** Docs link to tasks but task detail doesn't show linked docs.

**Acceptance criteria:**
- [ ] Task detail panel lists linked documents
- [ ] Click navigates to doc
- [ ] Link/unlink from task side

---

## PROD-P1-010 — Cross-feature adoption analytics

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Metrics |
| **Owner** | _TBD_ |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | PROD-P0-011 |

**Acceptance criteria:**
- [ ] Platform admin or internal dashboard: % orgs using 2+ modules weekly
- [ ] WACU metric computed weekly
- [ ] Feature adoption table by module

---

## PROD-P1-011 — Meeting → manual action items → tasks

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Integration |
| **Owner** | _TBD_ |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | PROD-P0-007 |

**Acceptance criteria:**
- [ ] Meeting end screen: "Add action items"
- [ ] Quick-add tasks assigned to participants
- [ ] Tasks tagged with meeting ID
- [ ] (AI auto-extract deferred to P2)

---

## PROD-P1-012 — Notice → notification + ack tracking for admins

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Integration |
| **Owner** | _TBD_ |
| **Effort** | S |
| **Status** | ⬜ Not started |
| **Dependencies** | PROD-P0-003 |

**Acceptance criteria:**
- [ ] New notice triggers notification for audience
- [ ] Admin view: ack rate per notice
- [ ] Reminder for unacked high-priority notices

---

## PROD-P1-013 — Pricing page ↔ in-app plan parity audit

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Revenue |
| **Owner** | _TBD_ |
| **Effort** | S |
| **Status** | ⬜ Not started |
| **Dependencies** | None |

**Acceptance criteria:**
- [ ] Landing pricing matches `server/constants/plans.ts` limits
- [ ] Feature comparison table accurate for all tiers
- [ ] Enterprise contact email correct and monitored

---

## PROD-P1-014 — Role-based default navigation

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | UX |
| **Owner** | _TBD_ |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | PROD-P0-010 |

**Acceptance criteria:**
- [ ] IC default: Dashboard, Tasks, Chat prominent
- [ ] Manager default: + Leave approvals, Reports
- [ ] Admin default: + Admin, Noticeboard publish
- [ ] User can customize (optional v1.1)

---

## PROD-P1-015 — AI service foundation (VPS Qwen proxy, no user UI)

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | AI / Infrastructure |
| **Owner** | _TBD_ |
| **Effort** | S |
| **Status** | ⬜ Not started |
| **Dependencies** | None (ship late P1, after core P1 integrations) |

**Problem:** P2 AI features need a secure server-side LLM client before any user-facing AI ships.

**Scope:** Infrastructure only — no product UI, no marketing “AI powered” until **PROD-P2-001**.

**Acceptance criteria:**
- [ ] Env vars: `AI_BASE_URL`, `AI_MODEL` (e.g. `qwen2.5:14b`), `AI_API_KEY` (if required)
- [ ] `server/services/aiService.ts` — chat completion wrapper (OpenAI-compatible `/v1/chat/completions`)
- [ ] `POST /api/ai/health` or internal admin ping (auth-guarded)
- [ ] All AI calls server-side only; VPS URL never exposed to client
- [ ] Request timeout, error handling, structured logging (no prompt/response in prod logs)
- [ ] Stub per-org rate limit hook (enforce in P2)
- [ ] `.env.example` documented

**Files (expected):** `server/services/aiService.ts`, `server/routes/ai.ts`, `server/index.ts`, `.env.example`

---

# P2 — Medium priority (3–6 months)

---

## PROD-P2-001 — AI: Meeting summary + action item extraction

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Category** | AI |
| **Effort** | L |
| **Status** | ⬜ Not started |
| **Dependencies** | PROD-P1-011, PROD-P1-015 |

**LLM:** Self-hosted Qwen 2.5 14B on VPS (see [Decision Log](#decision-log)).

**Problem:** First user-facing AI feature — extends manual meeting action items (**PROD-P1-011**) with auto-summary and suggested tasks.

**Acceptance criteria:**
- [ ] Post-meeting: generate summary from captions/transcript (or pasted notes v1)
- [ ] Suggested action items with assignees
- [ ] User confirms before creating tasks (reuse P1-011 UI)
- [ ] Gated: Business during promo or AI add-on active (**PROD-P2-014**)
- [ ] Per-org monthly token/action cap enforced server-side
- [ ] Graceful fallback when VPS unavailable

---

## PROD-P2-002 — AI: Workspace search ("Ask Kornest")

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Category** | AI |
| **Effort** | XL |
| **Status** | ⬜ Not started |
| **Dependencies** | PROD-P0-005, PROD-P1-015 |

**Acceptance criteria:**
- [ ] Natural language query across tasks, docs, notices
- [ ] Citations with links to source entities
- [ ] Uses Qwen 2.5 14B for answer synthesis; keyword search from P0-005 as retrieval v1
- [ ] Gated: Business + AI entitlement; usage limits per org
- [ ] (Optional v2) embeddings + vector index — not required for MVP

---

## PROD-P2-003 — SSO (Business / Enterprise)

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Effort** | L |
| **Status** | ⬜ Not started |
| **Dependencies** | PROD-P0-001, PROD-P0-002 |

**Note:** Conflicts with `KORNEST_SUBSCRIPTION_AND_ROADMAP.md` (SSO not planned). Re-evaluate for Enterprise sales.

---

## PROD-P2-004 — Org admin audit logs

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | PROD-P0-001 |

**Acceptance criteria:**
- [ ] Log: member invite, role change, ownership transfer, plan change
- [ ] Admin UI to view/export logs
- [ ] Enterprise tier feature gate

---

## PROD-P2-005 — Chat → Save message to doc

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | None |

**Acceptance criteria:**
- [ ] Message action: "Save to doc"
- [ ] Creates new doc or appends to selected doc
- [ ] Backlink to source message

---

## PROD-P2-006 — Simple task automations

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Effort** | L |
| **Status** | ⬜ Not started |
| **Dependencies** | None |

**Acceptance criteria:**
- [ ] When task → Done, notify assignees
- [ ] When task overdue, notify assignee + manager
- [ ] When task created in project, notify project members
- [ ] No complex workflow builder in v1

---

## PROD-P2-007 — PWA / mobile polish (leave + chat)

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | None |

**Acceptance criteria:**
- [ ] Responsive pass on LeaveManagement and Chat
- [ ] PWA manifest + install prompt
- [ ] Push notifications (optional, requires service worker)

---

## PROD-P2-008 — Slack import (messages only)

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Effort** | L |
| **Status** | ⬜ Not started |
| **Dependencies** | None |

**Acceptance criteria:**
- [ ] Import channel history to Kornest channel
- [ ] User mapping document
- [ ] One-time admin tool

---

## PROD-P2-009 — Video minute overage billing

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | Stripe metered billing setup |

**Acceptance criteria:**
- [ ] Track minutes per org per month (partially exists in `usage.videoMinutesUsed`)
- [ ] Warn at 80% and 100% of limit
- [ ] Optional auto-charge overage or hard stop

---

## PROD-P2-010 — Sprint risk / blocked task detection (rules-based)

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | None |

**Acceptance criteria:**
- [ ] Dashboard widget: blocked tasks (in progress > N days)
- [ ] Sprint report: overdue vs planned
- [ ] No LLM required in v1
- [ ] (Optional P2+) AI narrative layer in **PROD-P2-013** — not required for v1

---

## PROD-P2-011 — AI: Chat message → suggested task

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Category** | AI / Integration |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | PROD-P1-001, PROD-P1-015, PROD-P2-014 |

**Problem:** Manual chat→task (**PROD-P1-001**) works but users want AI to pre-fill title, description, assignee, due date.

**Acceptance criteria:**
- [ ] “Suggest task” on message context menu (alongside manual “Create task”)
- [ ] Qwen extracts structured task draft; user edits and confirms
- [ ] Stores same `sourceMessageId` / link-back as P1-001
- [ ] Team+ with usage cap; full access on Business promo / AI add-on
- [ ] Never auto-create without explicit user confirm

---

## PROD-P2-012 — AI: Doc & notice summarize

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Category** | AI |
| **Effort** | S |
| **Status** | ⬜ Not started |
| **Dependencies** | PROD-P1-015, PROD-P2-014 |

**Acceptance criteria:**
- [ ] “Summarize” action on doc view and notice detail
- [ ] Short summary + optional bullet key points
- [ ] Team+ teaser limits; Business promo / AI add-on for higher volume
- [ ] Copy summary to clipboard or append as doc section (optional)

---

## PROD-P2-013 — AI: Sprint digest (weekly / on-demand)

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Category** | AI |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | PROD-P2-010, PROD-P1-015, PROD-P2-014 |

**Problem:** Managers spend time reading the board; AI can narrate sprint health from task data.

**Acceptance criteria:**
- [ ] On-demand “Sprint digest” on scrum/reports or Today dashboard
- [ ] Input: active sprint tasks (status, assignee, overdue, blocked heuristics from P2-010)
- [ ] Output: plain-language summary (shipped, at risk, blocked, unassigned)
- [ ] Optional weekly email/notification digest
- [ ] Team+ gate with limits; Business promo / AI add-on for unlimited

---

## PROD-P2-014 — AI pricing: 90-day Business promo + Stripe add-on

| Field | Value |
|-------|-------|
| **Priority** | P2 |
| **Category** | Revenue / AI |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | PROD-P2-001 (launch anchor), Stripe configured |

**Problem:** Need to launch AI with adoption incentive, then monetize without raising base Team/Business prices for everyone.

**Pricing model (decided):**
- **Launch:** Business orgs get AI **free for 90 days** (from first AI use or org signup — pick one at implementation)
- **After promo:** Paid **“Kornest AI” Stripe add-on** (target ~$3–5/seat/mo or flat org fee — finalize before promo ends)
- **Grandfathering:** Existing Business seat prices unchanged; AI is add-on, not silent price bump
- **Starter / Team:** No full AI (optional low teaser limits only)

**Acceptance criteria:**
- [ ] Org fields: `aiPromoEndsAt`, `aiEnabled` (or derive from Stripe subscription items)
- [ ] `limits.modules` includes `"ai"` when promo active or add-on subscribed
- [ ] `usage.aiActionsUsed` (or tokens) + monthly cap in `plans.ts` / org usage
- [ ] Stripe Product + Price for AI add-on; checkout from Settings → Billing
- [ ] In-app + email notice at **day 60** and **day 85** of promo (“AI billing starts on …”)
- [ ] Paywall on `/api/ai/*` when promo expired and no add-on (402 + upgrade URL)
- [ ] Pricing page / Business tier copy: “AI early access — 90 days included”
- [ ] Terms note: early-access AI pricing subject to change with notice

**Files (expected):** `server/constants/plans.ts`, `server/lib/stripeBilling.ts`, `server/routes/billing.ts`, `server/routes/ai.ts`, `client/lib/planFeatures.ts`, Settings billing UI

---

# P3 — Future (6–12 months)

---

## PROD-P3-001 — Read-only public API (tasks + docs)

| **Effort** | L | **Status** | ⬜ Not started |

- [ ] API keys per org
- [ ] Rate limits
- [ ] Documented endpoints for tasks and docs

---

## PROD-P3-002 — Template marketplace (agency playbooks)

| **Effort** | XL | **Status** | ⬜ Not started |

- [ ] Project templates with tasks + docs
- [ ] Share within org; public gallery later

---

## PROD-P3-003 — Native mobile apps (iOS / Android)

| **Effort** | XL | **Status** | ⬜ Not started |

- [ ] Only after web retention proven
- [ ] Leave + chat + notifications first

---

## PROD-P3-004 — HR payroll / benefits integrations

| **Effort** | XL | **Status** | ⬜ Not started |

- [ ] **Defer** — out of Company OS v1 scope
- [ ] Revisit when 100+ Business tier customers

---

## PROD-P3-005 — Integration marketplace

| **Effort** | XL | **Status** | ⬜ Not started |

- [ ] Webhooks, Zapier, GitHub — post-PMF

---

## PROD-P3-006 — White-label / regional reseller program

| **Effort** | XL | **Status** | ⬜ Not started |

- [ ] Custom domain, branding for partners

---

## PROD-P3-007 — Advanced Jira parity (custom fields, complex workflows)

| **Effort** | XL | **Status** | ⬜ Not started |

- [ ] **Low priority** — not primary ICP need

---

## PROD-P3-008 — AI: Leave policy Q&A assistant

| Field | Value |
|-------|-------|
| **Priority** | P3 |
| **Category** | AI |
| **Effort** | M |
| **Status** | ⬜ Not started |
| **Dependencies** | PROD-P2-002, PROD-P2-014 |

**Problem:** Employees repeat HR questions; self-service Q&A over org policies reduces chat noise.

**Acceptance criteria:**
- [ ] RAG over leave policies + handbook docs (org-scoped)
- [ ] Answers cite source doc section; disclaimer for edge cases
- [ ] Business tier + AI add-on (or included in Enterprise)
- [ ] Qwen 2.5 14B on VPS for generation; retrieval index from docs module

---

# Remove / Deprecate

> Do not build further until removal complete.

---

## PROD-RM-001 — Deprecate secondary video stack

| **Status** | ⬜ Not started | **Depends on** | PROD-P0-007 decision |

- [ ] Migration plan documented
- [ ] Remove unused stack from production deploy
- [ ] Update env docs and cost model

---

## PROD-RM-002 — Delete orphaned YouTube / Drive routes

| **Status** | ⬜ Not started |

- [ ] Remove `server/routes/youtube.ts`, `drive.ts` OR mount intentionally
- [ ] Remove dead env vars from docs

---

## PROD-RM-003 — Hide remote control from default meeting UX

| **Status** | ⬜ Not started |

- [ ] Feature flag or labs setting
- [ ] Security review if kept for enterprise

---

## PROD-RM-004 — Remove Settings integrations "Coming soon" tab (or ship one integration)

| **Status** | ⬜ Not started |

- [ ] Don't show broken promises in UI

---

## PROD-RM-005 — Consolidate duplicate task views (Tasks / Scrum / Backlog IA)

| **Status** | ⬜ Not started | **Depends on** | PROD-P0-010 |

- [ ] One mental model for planning; reduce nav duplication

---

## PROD-RM-006 — Remove hardcoded mock data (notifications, leave badges)

| **Status** | ⬜ Not started | **Depends on** | PROD-P0-003, PROD-P1-006 |

---

## PROD-RM-007 — Stop marketing "12 tools" until integration score improves

| **Status** | ⬜ Not started |

- [ ] Update Hero stats and landing copy to honest integrated story
- [ ] Change "All modules connected" until cross-feature workflows ship

---

# Roadmap by timeline

## Next 30 days (P0 focus)

| Task ID | Task | Owner | Status |
|---------|------|-------|--------|
| PROD-P0-001 | Fix admin API auth | | ✅ |
| PROD-P0-002 | Admin page role guard | | ❌ Removed |
| PROD-P0-003 | Real notifications v1 | | ✅ |
| PROD-P0-004 | Onboarding wizard | | ✅ |
| PROD-P0-005 | Global search MVP | | ✅ |
| PROD-P0-006 | Fix landing CTAs | | ✅ |
| PROD-P0-007 | Video UX — Meetings single entry | | ✅ |
| PROD-P0-008 | Brand consistency | | ✅ |
| PROD-P0-009 | Remove OAuth stub | | ✅ |
| PROD-P0-010 | Nav simplification | | ⬜ |
| PROD-P0-011 | Activation metrics | | ⬜ |
| PROD-P0-012 | Empty states | | ✅ |
| PROD-P0-013 | Kornest Console deploy | | 🟡 |
| PROD-P0-014 | Legal pages & footer | | ✅ |
| PROD-P0-015 | Production email (Mailcow) | | 🟡 |

## Next 90 days (P0 + P1)

| Task ID | Task | Owner | Status |
|---------|------|-------|--------|
| PROD-P1-001 | Chat → Task | | ⬜ |
| PROD-P1-002 | Task → Discuss | | ⬜ |
| PROD-P1-003 | Project channel | | ⬜ |
| PROD-P1-004 | Unified Today dashboard | | ⬜ |
| PROD-P1-005 | Leave calendar | | ⬜ |
| PROD-P1-007 | Chat socket broadcast | | ⬜ |
| PROD-P1-008 | Trial conversion flow | | ⬜ |
| PROD-P1-011 | Meeting action items | | ⬜ |
| PROD-P1-015 | AI service foundation (VPS proxy) | | ⬜ |

## 6 months (P2)

| Task ID | Task | Owner | Status |
|---------|------|-------|--------|
| PROD-P1-015 | AI service foundation | | ⬜ |
| PROD-P2-014 | AI pricing (90d promo + add-on) | | ⬜ |
| PROD-P2-001 | AI meeting summaries | | ⬜ |
| PROD-P2-011 | AI chat → suggested task | | ⬜ |
| PROD-P2-012 | AI doc/notice summarize | | ⬜ |
| PROD-P2-013 | AI sprint digest | | ⬜ |
| PROD-P2-002 | AI workspace search | | ⬜ |
| PROD-P2-006 | Task automations | | ⬜ |
| PROD-P2-009 | Video overage billing | | ⬜ |

## 12 months (P3 + platform)

| Task ID | Task | Owner | Status |
|---------|------|-------|--------|
| PROD-P3-008 | AI leave policy Q&A | | ⬜ |
| PROD-P3-001 | Public API | | ⬜ |
| PROD-P3-002 | Template marketplace | | ⬜ |
| PROD-P2-003 | SSO | | ⬜ |
| PROD-P3-006 | White-label / reseller | | ⬜ |

---

# Decision log

| Date | Decision | Rationale | Tasks affected |
|------|----------|-----------|----------------|
| 2026-07-22 | **Primary brand: Kornest** | Single customer-facing name; legacy Jettask/DevConnect/Booking Desk removed from UI/emails | PROD-P0-008 |
| 2026-07-23 | **Platform ops UI: Kornest Console** at `console.kornest.com` | Separate subdomain + host routing; not mixed with tenant SPA | PROD-P0-013 |
| 2026-07-23 | **Transactional email:** Mailcow `@kornest.com` mailboxes | Replace legacy Jetixia SMTP for prod trust | PROD-P0-015 |
| _TBD_ | Primary video stack: Agora vs MediaSoup | See `docs/KORNEST_SUBSCRIPTION_AND_ROADMAP.md` — prior doc says keep both; audit recommends consolidate | PROD-P0-007, PROD-RM-001 |
| _TBD_ | SSO in scope for Enterprise? | Prior roadmap says no | PROD-P2-003 |
| 2026-07-21 | **LLM provider:** Self-hosted Qwen 2.5 14B on VPS (OpenAI-compatible API) | Privacy, fixed infra cost, “private AI” differentiator on Business | PROD-P1-015, PROD-P2-001, P2-002, P2-011–013, P3-008 |
| 2026-07-21 | **AI pricing:** 90-day free on Business at launch, then paid Stripe **AI add-on** (~$3–5/seat/mo TBD) | Drive adoption without raising base Team/Business seat price for all customers; grandfather existing subs | PROD-P2-014 |
| 2026-07-21 | **AI ship phase:** No user-facing AI in P0; infra in late P1; features in P2 | Foundation (search, chat→task, onboarding) must land first | P0–P2 AI tasks |

---

# Metrics checklist

Track weekly once instrumentation exists (PROD-P0-011).

| Metric | Target (initial) | Task |
|--------|------------------|------|
| Signup → activation (14d) | > 25% | PROD-P0-011 |
| Trial → paid | > 15% | PROD-P1-008 |
| WACU / MAU | > 40% | PROD-P1-010 |
| Cross-feature users (2+ modules) | > 50% | PROD-P1-010 |
| Day 7 retention | > 35% | PROD-P0-004 |
| P0 security open | 0 | PROD-P0-001, 002 |

---

# Related documents

| Document | Path |
|----------|------|
| Subscription & implementation roadmap | `docs/KORNEST_SUBSCRIPTION_AND_ROADMAP.md` |
| Brand & naming guide | `docs/BRAND.md` |
| Kornest Console deploy | `docs/CONSOLE_DEPLOY.md` |
| Meet module roadmap | `docs/meet/ROADMAP.md` |
| Platform admin plan | `docs/PLATFORM_ADMIN_V2_PLAN.md` |
| Full strategy audit | [docs/PRODUCT_STRATEGY_AUDIT.md](./PRODUCT_STRATEGY_AUDIT.md) |

---

*Last updated: 2026-07-23 — P0 progress (7 done, 1 in progress); added PROD-P0-013 (Console), P0-014 (legal pages), P0-015 (Mailcow); remaining-work snapshot. Update Progress summary and task statuses as work completes.*
