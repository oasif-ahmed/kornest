# Kornest (Kornest) — SaaS Product Strategy Audit

**Audit date:** July 19, 2026  
**Product:** Kornest — all-in-one team workspace (production brand: Kornest)  
**Methodology:** Full codebase review, route/architecture analysis, pricing/billing inspection, UX audit, competitive framing  
**Companion doc:** [Product Strategy Audit — Task Tracker](./PRODUCT_STRATEGY_AUDIT_TASKS.md) (51 trackable tasks)

**Assumption:** This audit reflects the product as built in code, not roadmap promises or unreleased features.

---

## Table of contents

1. [Executive Summary](#1-executive-summary)
2. [Current Product Understanding](#2-current-product-understanding)
3. [Product Architecture Map](#3-product-architecture-map)
4. [Product Positioning Analysis](#4-product-positioning-analysis)
5. [Ideal Customer Profile](#5-ideal-customer-profile)
6. [User Persona Analysis](#6-user-persona-analysis)
7. [Complete Feature Audit](#7-complete-feature-audit)
8. [UX / Product Experience Audit](#8-ux--product-experience-audit)
9. [Cross-Feature Integration Opportunities](#9-cross-feature-integration-opportunities)
10. [Competitive Analysis](#10-competitive-analysis)
11. [Pricing & Packaging Strategy](#11-pricing--packaging-strategy)
12. [Infrastructure & Unit Economics](#12-infrastructure--unit-economics)
13. [Retention & Engagement Strategy](#13-retention--engagement-strategy)
14. [AI Opportunity Analysis](#14-ai-opportunity-analysis)
15. [Product Metrics & North Star Metric](#15-product-metrics--north-star-metric)
16. [Feature Prioritization Matrix](#16-feature-prioritization-matrix)
17. [30-Day Roadmap](#17-30-day-roadmap)
18. [90-Day Roadmap](#18-90-day-roadmap)
19. [6-Month Roadmap](#19-6-month-roadmap)
20. [12-Month Vision](#20-12-month-vision)
21. [Features to Remove or Delay](#21-features-to-remove-or-delay)
22. [Biggest Product Risks](#22-biggest-product-risks)
23. [Biggest Growth Opportunities](#23-biggest-growth-opportunities)
24. [Final Product Strategy](#24-final-product-strategy)

---

## 1. Executive Summary

Kornest is a **multi-tenant B2B workspace** combining agile project management, chat, video meetings, documentation, noticeboard, and leave/HR workflows under one organization model with Stripe billing and a separate platform-admin console.

**Verdict:** The product is **technically ambitious and unusually broad for its stage**, but it currently behaves more like **a collection of capable modules sharing a login** than a unified platform with a defensible workflow advantage. Implementation depth is real in tasks/sprints, docs, leave management, and video — but cross-module integration, onboarding, search, notifications, and AI are weak or absent.

**Strategic recommendation:** Do not compete head-on with Jira + Slack or ClickUp on feature breadth. Instead, reposition as a **Company Operating System for 15–75 person teams** — work + internal ops (leave, announcements, docs) in one place — and invest heavily in **context-linked workflows** (chat→task, meeting→actions, unified search, real notifications). Consolidate video to one stack. Delay or deprioritize commodity features (dual meeting products, remote control, OAuth stubs) until core integration and retention are proven.

| | |
|---|---|
| **Biggest risk** | Spreading engineering across 12+ modules without a unifying workflow → high cost, weak retention, no clear reason to switch |
| **Biggest opportunity** | Leave management + noticeboard + agile work in one product is rare; if connected properly, this can win **SMBs and agencies** that cannot afford or administrate a tool stack |

---

## 2. Current Product Understanding

### What the product is today

| Dimension | Reality |
|-----------|---------|
| **Brand** | Kornest (marketing), Kornest (production domain), internal package name `kornest` — inconsistent |
| **Architecture** | React SPA + Express + MongoDB + Socket.IO + MediaSoup SFU + Agora RTC |
| **Tenancy** | Single org per user; org owns all data |
| **Billing** | Stripe; Starter free, Team/Business paid; 30-day Business trial on signup |
| **Platform ops** | Separate platform-admin app for org/trial/billing management |
| **AI** | None (only browser captions + MediaPipe video effects) |
| **Mobile** | Responsive web only; no native apps observed |

### Module inventory (implementation status)

| Module | Status | Depth |
|--------|--------|-------|
| Dashboard | ✅ Live | Burndown, activity, calendar, metrics |
| Projects | ✅ Live | Milestones, members, stats |
| Tasks / Kanban | ✅ Live | Epics, stories, bugs, comments, attachments, history |
| Backlog & Sprints | ✅ Live | Rank, move, start/complete, burndown |
| Scrum Board | ✅ Live | **Hidden from sidebar** — reachable via `/scrum` only |
| Chat | ✅ Live | Channels, DMs, reactions, attachments |
| Meetings (scheduled) | ✅ Live | MediaSoup SFU, recordings, captions, remote control |
| Room (Agora) | ✅ Live | Separate video hub — **duplicate product surface** |
| Teams | ✅ Live | Sub-groups within org |
| Docs | ✅ Live | TipTap editor, collections, password lock, linked items |
| Reports | ✅ Live | Client-side sprint analytics |
| Noticeboard | ✅ Live | Channels, audience targeting, ack, comments |
| Leave / HR | ✅ Live | Policies, balances, approvals, calendar (~3000 LOC) |
| Admin | ⚠️ Partial | Rich UI; weak auth guards |
| Settings / Billing | ✅ Live | Profile, 2FA, invites, Stripe |
| Integrations | ❌ Stub | OAuth fake, Slack/Zoom "coming soon", YouTube/Drive unmounted |

---

## 3. Product Architecture Map

```
Platform Operator (Kornest Admin)
└── Organization (tenant)
    ├── Subscription + Usage limits (seats, storage, video minutes)
    ├── Users (owner | admin | member)
    ├── Teams
    ├── Projects → Tasks (optional projectId, teamId, sprintId)
    ├── Sprints → Tasks
    ├── Channels → Messages (no project/task linkage)
    ├── Meetings / MeetingSessions (no task linkage)
    ├── Documents (linkedItems → task | sprint | project only)
    ├── NoticeChannels → Notices (optional teamId audience)
    └── Leave (policies, balances, requests — manager hierarchy via managerId)
```

### Coherence assessment

**Current state: Several products under one roof (~60% coherent)**

- **Strong shared foundation:** Org, users, roles, billing, teams, file storage
- **Weak cross-module graph:** Chat, meetings, and tasks do not share context IDs
- **Partial linking:** Docs can link to tasks/projects/sprints; nothing else reciprocates
- **Navigation groups modules** (Workspace / Planning / Collaboration / Organization) but does not unify workflows

**Well connected:** Org → Projects → Tasks → Sprints; Docs → Tasks/Projects  
**Weakly connected:** Chat, Meetings, Room, Leave, Noticeboard (org-scoped only)

### Classification

The product feels like **a platform with modules** moving toward **one coherent platform**, but is not there yet. It is **not** a collection of totally disconnected features — shared org, billing, and teams exist — but **workflows do not flow across modules**.

---

## 4. Product Positioning Analysis

### Current marketing claim

*"Your team's workspace, unified"* — sprints, docs, meetings, HR, chat in one canvas.

### The strategic question

**Why should a customer choose Kornest instead of Jira + Slack, Linear + Slack, Notion + Slack, Microsoft Teams, ClickUp, or Asana?**

**Honest answer today:** Consolidation cost and leave/HR in the same app — **not** superior depth in any single category.

### Positioning options evaluated

| Option | Fit with product | Market demand | Defensibility | Verdict |
|--------|------------------|---------------|---------------|---------|
| **A: Unified Context** | Low today | High | High if built | **Best long-term target** |
| **B: Company Operating System** | Medium-high | Medium | Medium | **Best near-term positioning** |
| **C: SMB all-in-one (anti-stack)** | Medium | High in SMB | Low (ClickUp, Notion) | Viable if simplified |
| **D: Communication→Execution** | Low today | High | High | Requires integration sprint |
| **E: AI-Native Work Platform** | None today | Very high | High | 6–12 month bet |

### Recommended positioning

> **Kornest is the operating system for growing teams (15–75 people) who need project delivery, internal communication, and basic HR ops in one affordable workspace — without stitching together Jira, Slack, BambooHR, and Google Docs.**

**What must be true to earn this positioning:**

1. Cross-module context (task threads, meeting action items, leave on team calendar)
2. Simpler navigation than ClickUp
3. Credible security/admin for Business tier
4. One video experience, not two

---

## 5. Ideal Customer Profile

### PRIMARY ICP

| Attribute | Definition |
|-----------|------------|
| **Company size** | 15–75 employees |
| **Team size (buying unit)** | 8–40 active users |
| **Industry** | Software agencies, product studios, digital services, remote-first SMBs |
| **Geography** | Cost-conscious markets (SEA, MENA, Eastern Europe, LatAm) + US/EU startups avoiding tool sprawl |
| **Main pain** | Paying for 4–6 tools; context lost between Slack, PM tool, docs, and HR spreadsheets |
| **Existing tools** | Slack/Discord + Trello/Asana/Notion + Google Meet + Excel/Email for leave |
| **Why they switch** | Consolidation cost, one admin, unified onboarding, leave + work in one place |
| **Decision maker** | Founder, COO, or Head of Ops (not IT procurement) |
| **Willingness to pay** | $8–16/seat/month for 20–50 seats = $160–800 MRR anchor |
| **Expansion** | Add teams, upgrade for video/recording/leave as company grows |

### Who NOT to target (yet)

- Enterprise (500+) — SSO, SCIM, audit, compliance not ready
- HR departments alone — leave module not deep enough vs BambooHR/Gusto
- Pure engineering orgs wanting Linear/Jira depth — sprint UX is good but not best-in-class
- Companies needing best-in-class video — Zoom/Teams win on reliability brand

---

## 6. User Persona Analysis

| Segment | Pain | Budget | Adoption | Retention | Expansion | Priority |
|---------|------|--------|----------|-----------|-----------|----------|
| Startups (5–15) | Tool cost, chaos | Low | Easy | Low unless daily habit | Medium | Secondary |
| Agencies (15–50) | Client projects + internal ops | Medium | Medium | High if PM+chat stick | High | **Primary** |
| Software companies (20–100) | Sprint + comms fragmentation | Medium-high | Hard vs incumbents | High | High | Primary |
| Remote teams | Async coordination | Medium | Medium | Medium | Medium | Primary |
| HR-led buyers | Leave compliance | Medium | Hard (feature gap) | Medium | Low | Tertiary |
| Corporate teams | Security, integrations | High | Very hard | N/A | N/A | Avoid now |

### Key personas

1. **Ops-led Founder ("Sam")** — wants one bill, one admin panel, visibility across projects and people
2. **Engineering Lead ("Priya")** — lives in backlog/sprints; needs chat and docs linked to tasks
3. **People/Ops Manager ("Jordan")** — manages leave approvals; needs team calendar + notifications
4. **Individual Contributor ("Alex")** — wants today's tasks, messages, meetings in one morning view

---

## 7. Complete Feature Audit

Classification key: **CD** Core Differentiator · **CF** Core Feature · **SF** Supporting · **CM** Commodity · **NH** Nice-to-have · **UN** Unnecessary · **SR** Strategic Risk · **FO** Future Opportunity

---

### 7.1 Project Management (Projects, Tasks, Backlog, Sprints, Reports)

| Question | Assessment |
|----------|------------|
| Problem solved | Plan and track work across projects and sprints |
| Target user | PM, eng lead, IC |
| Frequency | Daily |
| Business value | High — core retention driver |
| User value | High |
| Necessary? | Yes |
| Complete enough? | **Yes for SMB agile** — epics, story points, burndown, history |
| Too complex? | Moderate — backlog + tasks + scrum board + projects overlaps |
| vs competitors | Weaker than Jira/Linear on speed, shortcuts, automation |
| Differentiation? | Only if linked to chat/meetings/docs |
| Connects naturally? | Strong internal links; weak external |
| UX intuitive? | Good board UX; scrum hidden from nav is confusing |
| Missing | Automations, dependencies, custom fields, global search, task-from-chat |
| Remove | Duplicate surfaces between `/tasks`, `/scrum`, `/backlog` without clear IA |
| Simplify | One "Planning" hub with tabs instead of 4 nav items |
| Improve | Sidebar scrum link, keyboard shortcuts, task deep links everywhere |

**Classification:** **CF** (anchor module)

---

### 7.2 Chat (Channels, DMs)

| Question | Assessment |
|----------|------------|
| Problem solved | Team communication |
| Target user | All users |
| Frequency | Daily |
| Business value | High retention if sticky |
| Complete enough? | Basic Slack-like — no threads-to-task, no search, no pins-to-doc |
| vs Slack | Much weaker — no integrations, search, workflow |
| Differentiation? | Only as part of unified context |
| Connects? | **No task/project linkage in data model** |
| UX | Acceptable; real-time relies on client socket emit (fragile) |
| Missing | Message→task, channel per project, unified search, proper server broadcast |

**Classification:** **CM** today · **CF** if integrated · **SR** if built as Slack clone

---

### 7.3 Video — Meetings (MediaSoup) + Room (Agora)

| Question | Assessment |
|----------|------------|
| Problem solved | Sync collaboration |
| Target user | All users |
| Frequency | Weekly |
| Business value | Medium — expensive to operate |
| Complete enough? | Meetings: very feature-rich. Room: separate UX |
| Too complex? | **Yes — two video stacks is strategic and engineering debt** |
| vs Zoom/Teams | Weaker brand trust, reliability perception |
| Differentiation? | Remote control is niche; not mass market |
| Connects? | No meeting→task/notes pipeline |
| Missing | Action items, calendar sync, single video product |
| Remove/Simplify | **Merge to one engine; hide remote control from default UX** |

**Classification:** **CM** · **SR** (unit economics + maintenance) · **UN** (dual stacks)

---

### 7.4 Docs & Planning

| Question | Assessment |
|----------|------------|
| Problem solved | Internal knowledge, planning docs |
| Target user | PM, leads, ops |
| Frequency | Weekly |
| Complete enough? | Good — TipTap, collections, privacy, linked items |
| vs Notion | Weaker on templates, databases, collaboration |
| Differentiation? | **Linked items to tasks/projects** — undermarketed |
| Connects? | Best integration in product today |
| Missing | Chat→doc, meeting notes, templates, version history |
| Improve | Surface links from task detail back to docs |

**Classification:** **SF** → **CD** if becomes system of record for project context

---

### 7.5 Noticeboard

| Question | Assessment |
|----------|------------|
| Problem solved | Company announcements, policy comms |
| Target user | Admin, all staff |
| Frequency | Weekly–monthly |
| Complete enough? | Yes — channels, audience, ack tracking |
| vs Slack/Email | Niche but useful for formal comms |
| Differentiation? | **Moderate** — pairs with leave/HR positioning |
| Connects? | Weak — no link to tasks or docs |
| Missing | Read receipts dashboard for admins, scheduled posts |

**Classification:** **SF** · supports **CD** (Company OS)

---

### 7.6 Leave Management / HR

| Question | Assessment |
|----------|------------|
| Problem solved | Leave requests, approvals, balances, policies |
| Target user | Employees, managers, HR ops |
| Frequency | Weekly (managers), monthly (employees) |
| Complete enough? | **Surprisingly deep** for a collab tool |
| vs BambooHR | Much weaker — no payroll, benefits, compliance |
| Differentiation? | **High within collab category** — rare combo |
| Connects? | **Weak** — no calendar integration with meetings/tasks |
| UX issues | Dead sidebar sub-nav code; hardcoded badge counts |
| Missing | Team availability in meeting scheduler, Slack/email notifications |
| Improve | Calendar overlay, manager dashboard, clean sidebar |

**Classification:** **CD** (for Company OS positioning) · **SR** if sold to HR-only buyers

---

### 7.7 Teams

| Question | Assessment |
|----------|------------|
| Problem solved | Sub-group organization |
| Necessary? | Yes |
| Connects? | Tasks and notices partially; not chat channels |
| Missing | Auto-provision project channel per team |

**Classification:** **SF**

---

### 7.8 Dashboard

| Question | Assessment |
|----------|------------|
| Problem solved | Morning overview |
| Complete enough? | Good for eng-centric view |
| Missing | Cross-module inbox (tasks + messages + leave approvals + notices) |
| Improve | **Unified "Today" feed** — highest ROI UX change |

**Classification:** **CF**

---

### 7.9 Admin & Platform Admin

| Question | Assessment |
|----------|------------|
| Org Admin | Partial — **security gap**: non-admins can access admin APIs/UI |
| Platform Admin | Solid for SaaS operator |
| Missing | Frontend role guard, audit logs for org admin |

**Classification:** **SR** until auth fixed

---

### 7.10 Auth, Billing, Settings

| Area | Assessment |
|------|------------|
| Signup | Creates org + 30-day Business trial — strong PLG hook |
| OAuth | **Stub — remove from UI or implement properly** |
| 2FA | Implemented |
| Billing | Stripe checkout, portal, webhooks — solid |
| Integrations tab | Commented out / coming soon |

**Classification:** Billing **CF** · OAuth stub **SR**

---

## 8. UX / Product Experience Audit

| # | Problem | User Impact | Business Impact | Severity | Recommended Solution | Expected Benefit |
|---|---------|-------------|-----------------|----------|---------------------|------------------|
| 1 | **13 sidebar items** | Cognitive overload | Low activation | **Critical** | Role-based nav + "More" menu; default 6–7 items | Faster TTV, higher activation |
| 2 | **No global search / Cmd+K** | Can't find tasks, docs, messages | Users stay in silos | **Critical** | Unified search across tasks, docs, people, channels | Retention, differentiation |
| 3 | **Mock notifications in header** | Breaks trust | Perceived immaturity | **High** | Real notification service | Daily return loop |
| 4 | **Meetings + Room duplication** | "Which do I use?" | Support burden | **High** | Single "Video" module | Clarity, lower cost |
| 5 | **Scrum board hidden** | Power users can't find sprints board | Underutilized feature | **Medium** | Add to Planning group or merge with Tasks | Sprint adoption |
| 6 | **No onboarding wizard** | Blank dashboard after signup | Poor activation | **Critical** | 5-min guided setup | +activation rate |
| 7 | **Brand inconsistency** | Trust erosion | Confusing GTM | **Medium** | Single brand guideline | Conversion |
| 8 | **Admin page unguarded** | Data exposure risk | Legal/reputation risk | **Critical** | Role guard frontend + API | Enterprise readiness |
| 9 | **Leave sidebar dead code** | Confusing maintenance | Polish gap | **Low** | Wire or remove | Cleaner UX |
| 10 | **Hero CTA not linked** | Lost conversions | Acquisition leak | **High** | Link to `/signup` | Acquisition |
| 11 | **No mobile app** | Field/manager friction | Limits HR use case | **Medium** | PWA or responsive pass | Segment expansion |
| 12 | **Weak empty states** | New orgs feel abandoned | Churn day 1–7 | **High** | Sample project + templates | Activation |
| 13 | **Plan gating shows locks** | Frustration on trial end | Monetization vs churn | **Medium** | Clear upgrade paths, preserve read access | Conversion without churn spike |

---

## 9. Cross-Feature Integration Opportunities

### Current integration score: **2/10**

Only docs↔tasks/projects/sprints linking exists. Everything else is siloed.

### Prioritized integration roadmap

| Workflow | User Value | Differentiation | Complexity | Revenue Impact | Priority |
|----------|-----------|-----------------|------------|----------------|----------|
| **Chat message → Task** | Very High | Very High | Medium | High | **P0** |
| **Unified inbox/notifications** | Very High | High | Medium | High | **P0** |
| **Meeting → action items → tasks** | Very High | Very High | High | High | **P1** |
| **Project → auto channel** | High | High | Low | Medium | **P1** |
| **Task detail → discuss in chat** | High | High | Medium | High | **P1** |
| **Leave → team availability calendar** | High | High (Company OS) | Medium | Medium | **P1** |
| **Notice → ack in notification center** | Medium | Medium | Low | Low | **P2** |
| **Chat → save to doc** | Medium | Medium | Medium | Medium | **P2** |
| **AI: workspace search + summaries** | Very High | Very High | High | Very High | **P1–P2** |
| **Meeting → auto notes doc** | High | High | High | High | **P2** |

**Highest-value bet:** Communication→Execution loop (chat/meeting → task → doc → dashboard).

---

## 10. Competitive Analysis

### Competitive matrix (qualitative)

| Capability | Kornest | Jira+Slack | Linear+Slack | Notion+Slack | MS Teams | ClickUp |
|------------|----------|------------|--------------|--------------|----------|---------|
| Agile PM depth | ★★★☆ | ★★★★★ | ★★★★★ | ★★☆ | ★★☆ | ★★★★ |
| Chat | ★★☆ | ★★★★★ | ★★★★★ | ★★☆ | ★★★★ | ★★★☆ |
| Docs | ★★★☆ | ★★☆ | ★★☆ | ★★★★★ | ★★★☆ | ★★★☆ |
| Video | ★★★☆ | ★★☆ | ★★☆ | ★★☆ | ★★★★★ | ★★★☆ |
| HR/Leave | ★★★★ | ★☆ | ★☆ | ★☆ | ★★☆ | ★★☆ |
| Unified context | ★★☆ | ★★★ (w/ integrations) | ★★★ | ★★★ | ★★★★ | ★★★★ |
| Price (SMB) | ★★★★ | ★★ | ★★★ | ★★★ | ★★★ | ★★★ |
| Enterprise readiness | ★★☆ | ★★★★★ | ★★★★ | ★★★★ | ★★★★★ | ★★★☆ |
| AI | ☆ | ★★★ | ★★★★ | ★★★★ | ★★★★ | ★★★ |

### Why competitors win

- **Jira/Linear:** Speed, keyboard UX, dev workflow trust, ecosystem
- **Slack:** Search, integrations, mobile, habit
- **Notion:** Flexible docs, templates, sharing
- **Teams:** Distribution via Microsoft 365
- **ClickUp:** Breadth with more integration than Kornest today

### Where Kornest can win

- **Consolidation for 20–50 seat teams** at lower total cost
- **Leave + notices + work** without a separate HR tool
- **Single vendor relationship** for agencies with tight ops

### Copy vs avoid

| Copy | Avoid |
|------|-------|
| ClickUp-style unified sidebar search | Jira's configurability complexity |
| Linear's speed in task creation | Slack's integration marketplace scope |
| Notion-style doc linking | Teams' enterprise compliance scope before ready |
| Loom-style meeting summaries (AI) | Building two video platforms |

### Underserved opportunity

**"Ops-conscious SMB workspace"** — teams that outgrew Trello but won't adopt Jira + Slack + BambooHR.

---

## 11. Pricing & Packaging Strategy

### Current pricing (from codebase)

| Plan | Price | Seats | Storage | Video | Key modules |
|------|-------|-------|---------|-------|-------------|
| Starter | Free | 5 | 500 MB | None | Tasks, backlog, dashboard, 1 sprint |
| Team | $8–10/seat | 50 | 10 GB | 500 min, 3 rooms | + chat, docs, noticeboard, reports, video |
| Business | $16–20/seat | 200 | 50 GB | 2000 min, 10 rooms | + leave, recording |
| Enterprise | Custom | 500+ | 100 GB+ | 10,000 min | Same as Business + support |

**Trial:** 30-day Business on signup — strong PLG wedge.

### Recommended adjustments

| Change | Reasoning |
|--------|-----------|
| Keep freemium Starter | PLG top-of-funnel; 5 seats is right |
| **Rename "Team" to "Growth"** | Clearer upgrade story from Starter |
| **Gate AI on Business+** | Margin protection, upsell lever |
| **HR/Leave stays Business+** | Differentiator worth paying for |
| **Video as usage-metered on all paid tiers** | Protects margin |
| Consider **$99/mo flat "Studio" plan** | 15 seats cap for agencies — simpler buying |

### What should be free vs paid

| Free (Starter) | Paid (Team+) | Business+ | Enterprise |
|----------------|--------------|-----------|------------|
| Tasks, backlog, 1 sprint | Chat, docs, video, reports | Leave, recording | SSO, SLA, custom limits |
| 5 seats | 50 seats | 200 seats | 500+ |
| Basic dashboard | Noticeboard | Advanced admin | Dedicated support |

**Main monetization driver:** Seats + module unlock (chat/video) + Business tier for leave/recording.

---

## 12. Infrastructure & Unit Economics

### High-cost features (ranked)

1. **Video (MediaSoup + TURN + Agora)** — compute, bandwidth, TURN relay
2. **Meeting recordings** — S3 storage + egress
3. **File uploads** — storage accumulation
4. **Real-time signaling** — scales with concurrent meetings
5. **Future AI** — per-token API cost

### Video economics (assumptions)

| Metric | Estimate |
|--------|----------|
| Cost per participant-hour (SFU+TURN) | $0.03–$0.12 |
| 500 min/mo × 10 participants avg | ~$25–$100/org/mo infra |
| At Team $10/seat × 20 seats | $200 MRR → video can be 12–50% of margin |

**Recommendations:**

- Keep video in paid tiers with hard minute caps (current approach is correct)
- Remove Agora duplicate — pick one stack to halve engineering and licensing complexity
- Recording = Business+ only (already gated)
- Remote control: enterprise/niche or remove — security liability + support cost
- Overage billing for video minutes at $0.05/min above cap

### AI economics (when built)

- Workspace Q&A: ~$0.01–0.05 per query → include 100 queries/seat/mo on Business, usage-based above
- Meeting summary: ~$0.10–0.30 per hour of audio → 10 hrs/mo included Business+

### Negative margin risk

- Unlimited video on low-tier plans
- Large file storage without enforcement
- Business trial abuse (30-day full access) — monitor conversion; consider credit card for trial

---

## 13. Retention & Engagement Strategy

### Natural loops (current vs potential)

| Loop | Current | Potential |
|------|---------|-----------|
| **Daily** | Tasks, chat (if team onboarded) | Unified "Today" inbox |
| **Team** | Invites via settings | Invite during project setup |
| **Data** | Tasks/docs accumulate | Cross-linked context increases switch cost |
| **Workflow** | Weak | Chat→task→done loop |
| **Collaboration** | Siloed | Project channels |
| **Knowledge** | Docs grow | AI search over workspace |
| **AI** | None | Summaries improve with usage |

### Recommended retention mechanisms (no dark patterns)

1. **Daily digest email:** your tasks, pending approvals, unread mentions
2. **Activation milestone rewards:** unlock templates when 3 teammates join
3. **Workspace health score for admins:** "8/12 members active this week"
4. **Leave approval SLA nudges** for managers
5. **Sprint completion celebrations** on dashboard

### Retention targets (benchmarks)

| Period | Goal | Mechanism |
|--------|------|-----------|
| Day 1 | Create project + 3 tasks | Onboarding wizard |
| Day 7 | 2+ members active | Invite prompt |
| Day 30 | Weekly sprint or daily chat | Integration features |
| Day 90 | Paid conversion or habit | Leave + docs + tasks intertwined |

---

## 14. AI Opportunity Analysis

**Current state:** No AI — competitive gap in 2026.

| AI Feature | User Problem | Complexity | API Cost | Differentiation | Monetization |
|------------|-------------|------------|----------|-----------------|--------------|
| **Meeting action items** | Manual note-taking | Medium | Low-med | High | Business+ |
| **Chat → task extraction** | Ideas lost in chat | Medium | Low | **Very High** | Team+ |
| **Workspace search ("Ask Kornest")** | Can't find anything | High | Med | **Very High** | Usage-based |
| **Sprint risk detection** | Blockers unnoticed | Medium | Low | High | Team+ |
| **Doc draft from project** | Blank page problem | Medium | Med | Medium | Team+ |
| **Leave policy Q&A** | HR inbox noise | Low | Low | Medium (niche) | Business+ |
| **Notice summarization** | Long announcements | Low | Low | Low | Included |

**Recommended AI sequence:**

1. Chat→task (rules + LLM)
2. Meeting summary + actions
3. Workspace search
4. Sprint/status intelligence

**Do not ship:** Generic chatbot with no workspace context — commodity, low retention impact.

---

## 15. Product Metrics & North Star Metric

### Acquisition

- Landing → signup conversion
- Signup → org created
- Invite sent within 7 days

### Activation

**Activated org =** 1 project + 5 tasks + 2 members + 1 collaboration event (message or meeting) within 14 days

### Engagement

- WAU/MAU ratio (target > 40% for SMB)
- Tasks completed per active user per week
- Cross-feature users (% who use 2+ modules weekly)

### Retention

- Logo retention M1, M3, M6
- Seat expansion rate
- Trial → paid conversion (target 15–25%)

### Revenue

- ARPU, MRR, net revenue retention
- Upgrade rate Starter→Team→Business

### Product health

- Feature adoption by module
- Search usage (when built)
- Support tickets per MAU
- Video minutes consumed vs plan limits

### North Star Metric

> **Weekly Active Collaborating Users (WACU)** — users who complete at least one task action AND one collaboration action (message, meeting, doc edit, or leave workflow) in the same week.

**Why:** It measures whether Kornest is achieving its positioning as a *unified* workspace, not a task tool or chat tool alone. It predicts retention and expansion better than DAU on a single module.

---

## 16. Feature Prioritization Matrix

**Score = (Impact × Strategic Value × Confidence) ÷ Effort** (1–5 scale)

### P0 — Critical (next 30 days)

| Feature | Score | Reason |
|---------|-------|--------|
| Fix admin auth guards | 25 | Security/trust blocker |
| Real notification system | 20 | Daily loop broken |
| Onboarding wizard | 20 | Activation blocker |
| Link hero CTAs to signup | 15 | Acquisition leak |
| Consolidate video UX | 18 | Confusion + cost |
| Global search MVP | 22 | Differentiation foundation |

### P1 — High Priority (30–90 days)

| Feature | Score | Reason |
|---------|-------|--------|
| Chat message → create task | 24 | Core differentiation |
| Project auto-channel | 16 | Collaboration loop |
| Unified "Today" dashboard | 18 | Daily habit |
| Leave → team calendar overlay | 15 | Company OS positioning |
| Remove OAuth stub from UI | 12 | Trust |
| Chat server-side socket broadcast | 14 | Reliability |

### P2 — Medium Priority (3–6 months)

| Feature | Score | Reason |
|---------|-------|--------|
| Meeting → action items (manual then AI) | 18 | Differentiation |
| AI workspace search | 16 | Market expectation |
| Mobile/PWA polish | 12 | Segment expansion |
| Task automations (simple) | 14 | PM competitiveness |
| SSO (Business/Enterprise) | 15 | Upgrade driver |

### P3 — Future (6–12 months)

| Feature | Score | Reason |
|---------|-------|--------|
| Slack import | 12 | Switching assist |
| Advanced HR (payroll) | 8 | Scope creep risk |
| Integration marketplace | 10 | Enterprise path |
| Native mobile apps | 9 | Expensive |

### REMOVE / DEPRECATE

| Item | Reason |
|------|--------|
| Dual video stacks | Cost, confusion, maintenance |
| OAuth stub UI | Damages trust |
| Remote control (default) | Niche, security risk |
| YouTube/Drive orphaned routes | Dead code |
| Mock header notifications | Misleading UX |
| Hardcoded leave nav badges | Broken polish |
| "12 tools" marketing without integration | Overpromise |

> **Track execution:** See [PRODUCT_STRATEGY_AUDIT_TASKS.md](./PRODUCT_STRATEGY_AUDIT_TASKS.md) for 51 tasks with IDs, owners, and checkboxes.

---

## 17. 30-Day Roadmap

| Item | Problem | User | Impact | Complexity |
|------|---------|------|--------|------------|
| Admin API + UI role guards | Security hole | Admin | Trust | Low |
| Notification service v1 | Fake notifications | All | Daily return | Medium |
| Onboarding wizard (3 steps) | Blank state | New admin | Activation | Medium |
| Global search v1 | Siloed product | All | UX win | Medium |
| Video IA consolidation | Two video products | All | Clarity | Low |
| Fix landing page CTAs | Conversion leak | Visitor | Acquisition | Trivial |
| Brand cleanup pass | Trust | All | GTM | Low |

---

## 18. 90-Day Roadmap

| Item | Problem | Impact |
|------|---------|--------|
| Chat → Task | Context loss | Very High |
| Project → Channel auto-create | Siloed comms | High |
| Unified Today dashboard | No daily home | High |
| Leave calendar on team view | Company OS gap | Medium-high |
| Navigation simplification (7 items) | Overwhelm | High |
| Meeting notes doc template | Meeting output lost | Medium |
| Trial conversion flow + in-app upgrade | Revenue | High |
| Cross-feature analytics | Blind spots | Medium |

---

## 19. 6-Month Roadmap

| Item | Strategic reason |
|------|------------------|
| AI: meeting summaries + action items | Market parity + differentiation |
| AI: workspace "Ask" search | Defensibility moat |
| SSO + audit logs (org admin) | Business tier enterprise path |
| Single video platform migration | Margin + velocity |
| Slack webhook/import (messages only) | Reduce switching friction |
| Sprint automations (move on done, reminders) | PM competitiveness |
| API for tasks/docs (read-only) | Agency integrations |

---

## 20. 12-Month Vision

Kornest becomes the **default workspace for 15–75 person product/agency teams** where:

- Every conversation can become tracked work in one click
- Every project has a channel, doc hub, and sprint board
- Leave and announcements live alongside delivery work
- AI understands project status across tasks, docs, and meetings
- One admin panel replaces 4–5 SaaS subscriptions

**Platform opportunities:** Template marketplace (agency playbooks), partner/reseller channel in cost-conscious markets, white-label for regional SI partners.

---

## 21. Features to Remove or Delay

| Remove/Delay | When |
|--------------|------|
| Second video engine | Now |
| OAuth buttons (until real) | Now |
| Remote control as default | Now (hide behind labs) |
| Google YouTube/Drive routes | Now (delete or mount) |
| HR payroll/benefits | Delay 12+ months |
| Native mobile apps | Delay until web retention proven |
| Integration marketplace | Delay until 100+ paying orgs |
| Advanced Jira parity | Delay — not ICP |

---

## 22. Biggest Product Risks

1. **"Feature buffet" without integration** — customers compare each module to best-in-class and leave
2. **Video unit economics** — generous limits + dual stack erode margin
3. **Security incident via admin API gaps** — blocks Business/Enterprise sales
4. **No daily habit loop** — tasks-only or chat-only usage → churn
5. **Brand fragmentation** — undermines word-of-mouth and SEO
6. **Trial gives everything free for 30 days** — users never experience paid tier value until cliff

---

## 23. Biggest Growth Opportunities

1. **Company OS for agencies** — project delivery + leave + announcements in one sale
2. **Chat→Task→Doc loop** — rare done well; creates switching cost
3. **Cost consolidation narrative** — "Replace $45/seat of tools with $10–16"
4. **Regional SMB GTM** — underserved vs US-centric competitors
5. **AI workspace intelligence** — greenfield, no legacy bolt-on
6. **Platform-admin maturity** — operator tooling many competitors lack at this stage

---

## 24. Final Product Strategy

| # | Question | Answer |
|---|----------|--------|
| 1 | **What is the product really?** | A multi-module team workspace with strong agile PM and deep leave/HR — but **not yet a unified platform** |
| 2 | **Who is it really for?** | **15–75 person agencies and product teams** led by founders/ops who want consolidation over best-of-breed |
| 3 | **What problem does it solve better?** | **Tool sprawl + internal ops fragmentation** — not deep engineering workflow, enterprise HR, or video reliability |
| 4 | **Core product experience?** | **"Morning → Today view → work in context"** — tasks, messages, approvals, meetings, docs in one flow |
| 5 | **Prioritize** | Integration (chat→task, notifications, search), onboarding, security, nav simplification, single video |
| 6 | **Remove or delay** | Dual video, OAuth stub, remote control default, HR payroll ambitions, Slack-clone depth without integration |
| 7 | **Pricing strategy** | Freemium + 30-day Business trial; monetize seats, collaboration modules, leave/recording on Business+, AI usage on Business+ |
| 8 | **Primary growth strategy** | **PLG** targeting agency founders via consolidation ROI + trial; expand seats through project invites |
| 9 | **Biggest strategic risk** | Building more modules instead of connecting existing ones |
| 10 | **Biggest opportunity** | **Company Operating System for SMBs** — leave + notices + agile work is a wedge no pure PM or chat tool owns |
| 11 | **Build next (in order)** | Admin security → Real notifications → Onboarding + search → Chat→task → Unified Today → AI meeting summaries |
| 12 | **Stop building** | Second video platform, Slack parity features, enterprise compliance before 50 paying customers, unconnected modules |

---

## Appendix: Assumptions & Information Gaps

| Topic | Assumption |
|-------|------------|
| Active customers / MRR | Unknown — no production analytics reviewed |
| Churn / activation rates | Unknown — metrics framework proposed in §15 |
| Mobile usage | Assumed low without native app |
| Primary market geography | Inferred from pricing page email domain and multi-brand staging |
| Competitive win/loss data | Not available — positioning based on product structure |

---

## Related documents

| Document | Path |
|----------|------|
| **Task tracker (51 tasks)** | [docs/PRODUCT_STRATEGY_AUDIT_TASKS.md](./PRODUCT_STRATEGY_AUDIT_TASKS.md) |
| Subscription & implementation roadmap | [docs/KORNEST_SUBSCRIPTION_AND_ROADMAP.md](./KORNEST_SUBSCRIPTION_AND_ROADMAP.md) |
| Meet module roadmap | [docs/meet/ROADMAP.md](./meet/ROADMAP.md) |
| Platform admin plan | [docs/PLATFORM_ADMIN_V2_PLAN.md](./PLATFORM_ADMIN_V2_PLAN.md) |

---

*Last updated: 2026-07-19*
