# Kornest — Subscription Plan & Implementation Roadmap

This document defines the commercial subscription model, usage limits, product scope, and the step-by-step build plan for Kornest (customer app + platform admin).

---

## Product Scope

**Kornest** is an org-scoped team platform: planning (tasks, scrum, projects, docs), communication (chat, noticeboard), video (**Meetings**), and HR (leave management).

### In scope (ship)

| Area | Notes |
|------|--------|
| Tasks, backlog, scrum, projects, reports | Core planning |
| Chat, noticeboard, docs | Collaboration |
| **Meetings** (`/meetings`, `/meetings/:id`) | Single customer video product (Team+) |
| Leave management | Business tier |
| Agora RTC | Video stack for Meetings |
| Platform admin | Owner dashboard for all orgs |

### Out of scope (removed / not selling)

| Feature | Action |
|---------|--------|
| Custom org SMTP / `emailSettings` | Platform email only |
| SSO / SAML | Not planned |
| YouTube integration | Remove |
| Google Drive integration | Remove |
| Separate **Room** product (`/room` nav) | Hidden; route redirects to Meetings |
| API access / webhooks | Not planned |
| SLA, audit logs, data retention policies | Not planned |

### Video — single entry (PROD-P0-007)

**Decision (July 2026):** Customers see one video product — **Meetings**. The legacy Agora hub at `/room` remains in the codebase for internal use but is **not sold or shown in nav**; direct `/room` URLs redirect to `/meetings`.

| Customer-facing | Route | Stack | Plan gating |
|-----------------|-------|-------|-------------|
| **Meetings** | `/meetings`, `/meetings/:id` | Agora RTC | Module `rooms` (Team+) |

### Video plan limits (source: `server/constants/plans.ts`)

Limits apply per **organization**. Module gate: `rooms` (labeled **Meetings** in UI).

| Plan | Video minutes / month | Max participants per call | Max scheduled meetings (`maxRooms`) |
|------|----------------------|----------------------------|-------------------------------------|
| **Starter** | 0 | — | 0 |
| **Team** | 500 | 10 | 3 |
| **Business** | 2,000 | 25 | 10 |
| **Enterprise** | 10,000 (default) | 50 | 50 |

**How limits work:**

- **Video minutes** — Org-wide monthly pool. Billed as participant-minutes: `(call duration in minutes) × (participants connected)`. Resets monthly (UTC calendar month on free/trial; Stripe billing period when subscribed).
- **Max participants** — Hard cap per live session (`maxMeetingParticipants`).
- **Max scheduled meetings** — Cap on active/planned meetings in the org (`maxRooms` in code; shown as “scheduled meetings” on pricing pages).
- **Recording** — Business+ only (module `recording`).
- **Trial** — New signups get 30-day Business trial limits (includes Meetings + recording).

Enforcement: minute pool on Agora token + video join; participant cap at join; meeting create blocked at `maxRooms`.

---

## How the Board Works (vs Projects)

The core workflow is **not** project-based. In the codebase:

| Layer | What drives the board | Required? |
|-------|----------------------|-----------|
| **Organization** | All tasks scoped to org | Yes |
| **Sprints** | Active sprint → task board, backlog grooming, scrum | Yes for agile flow |
| **Tasks** | Status columns, assignees, epics, types | Yes |
| **`projectId`** | Optional tag on a task | **No** — board works without it |

- **`/tasks`**, **`/backlog`**, **`/scrum`** — driven by **sprints + org**, not projects.
- **`/projects`** — separate **portfolio** view (milestones, phases). Nice for grouping; optional metadata on tasks.

**Do not sell “projects” as core value.** Sell **agile planning (sprints, backlog, scrum)**, then **chat, Meetings, leave** as upgrades.

### Real selling points (honest)

| Strength | Why it matters |
|----------|----------------|
| **Sprint board + backlog** | Jira-lite agile workflow — this is the board |
| **All-in-one** | Tasks + chat + video meetings in one app |
| **Leave / HR** | Business tier — expensive standalone elsewhere |
| **Built-in Meetings** | Schedule and join calls without a separate Zoom license |
| Projects | Optional portfolio layer — **not** a tier hook |

---

## Subscription Tiers

Billing unit: **Organization**. Pricing model: **per seat / month** (annual discount ~20% optional).

### Tier summary

| Plan | Price (guide) | Seats | Storage | Video (Agora) | Key modules |
|------|---------------|-------|---------|---------------|-------------|
| **Starter** | Free | 5 | 500 MB | None | Task board, backlog, dashboard (no sprints) |
| **Team** | $8–12 / seat / mo | 50 | 10 GB | 500 min/mo, 3 scheduled, max 10 participants | + **Scrum/sprints**, chat, docs, noticeboard, reports, **Meetings** |
| **Business** | $16–22 / seat / mo | 200 | 50 GB | 2,000 min/mo, 10 scheduled, max 25 participants | + Leave HR, recording, effects, captions |
| **Enterprise** | Custom | 200+ | Negotiated | Negotiated | Volume pricing, dedicated support, annual contract — not a feature bundle |

### Starter (Free)

- **Task board + backlog** (kanban-style, no sprint planning)
- Basic dashboard
- Projects available as **optional** tagging (not gated — not core to the board)
- Up to **5 seats**
- **500 MB** storage
- **No video**, no chat, no scrum/sprints
- No leave module
- Community / self-serve support

### Team

Everything in Starter, plus:

- **Scrum & sprints** (active sprint board, backlog → sprint, burndown, reports) — **main upgrade hook**
- Teams, docs, noticeboard
- Chat (channels + DMs)
- **Meetings** (schedule, join, history)
- **500 video minutes / month** (org-wide pool)
- Max **10** concurrent participants per session
- Up to **3** scheduled meetings
- **10 GB** storage
- Up to **50 seats**

### Business

Everything in Team, plus:

- **Leave management** (policies, approvals, calendar, export)
- Meeting recording, background effects, captions (via Agora)
- Higher **2,000 video minutes / month**
- Max **25** concurrent participants
- Up to **10** scheduled meetings
- **50 GB** storage
- Up to **200 seats**
- Priority support

### Enterprise (lean)

No SSO, custom SMTP, or integrations tier. Enterprise means:

- **200+ seats** at negotiated per-seat rate
- Higher Agora minute pools or metered overage
- Dedicated onboarding / support
- Annual invoice billing
- Optional light **custom branding** (logo in app/emails — not custom SMTP)

### Optional add-ons (phase 2)

| Add-on | Price (guide) |
|--------|----------------|
| Extra video minutes | +$20 / mo per 1,000 min |
| Extra storage | +$10 / mo per 50 GB |
| Extra corporate room | +$15 / mo per room |

Bundle (Business) should cost less than buying add-ons separately.

> **Plans are not changing.** Starter / Team / Business / Enterprise stay as defined above. What we add is **how users try and pay** — trials, coupons, and Stripe — below.

---

## Locked product decisions (June 2026)

| Topic | Decision |
|-------|----------|
| Video | **Meetings** single customer entry (`/meetings`); `/room` hidden + redirects; Agora RTC |
| Modules | Hidden / locked in UI + blocked on API by `subscription.limits.modules` |
| Seats over limit | **Block new invites only** — existing members grandfathered (e.g. 8/5 OK) |
| `past_due` | **Read-only** org (view, no writes/uploads/invites) until payment fixed |
| Trial length | **30 days** |
| Signup trial | **Yes** — new orgs start on trial (Business limits) |
| Trial ends, no payment | **Read-only for 7 days**, then **auto-downgrade to Starter** |
| Starter sprints | **`sprints` module**, max **3** open (ACTIVE/PLANNED) sprints, **`canCompleteSprint: true`** |
| Starter locked | Docs, noticeboard, scrum board route, reports, chat, teams, rooms, leave |
| Phase 3 build order | **Feature gates + seat limits first**, then trial expiry logic |

### Trial & subscription lifecycle

```
Signup
  → status: trialing, plan: business (trial limits), trialEndsAt: +30 days

Trial ends + no payment
  → read-only (all writes blocked; billing/upgrade still reachable)
  → then auto-downgrade to Starter + status: active (Starter modules only)

Paid upgrade (Stripe, Phase 5)
  → status: active, plan: team | business

Payment fails (past_due)
  → read-only until invoice paid or plan changed
```

---

## Free Trials & Coupons (MVP)

### Default signup flow

| Step | What happens |
|------|----------------|
| Signup | Org starts **30-day Business trial** (`status: trialing`, `trialEndsAt` set) |
| Trial ends | **Read-only** if unpaid → then **downgrade to Starter** |
| Upgrade | Owner goes to **Settings → Billing** → chooses Team or Business |

During trial, treat the org as **Business** limits with `status: "trialing"` and `trialEndsAt` set.

### Credit card during trial

| User type | Method | Card required? |
|-----------|--------|----------------|
| **Public upgrade** | Stripe Checkout + `trial_period_days: 30` | **Yes** (recommended at launch — auto-converts to paid) |
| **Hand-picked beta** | Platform admin sets `plan: business`, `status: trialing` | **No** |
| **VIP / partners** | Stripe **promotion code** (e.g. `BETA30`) | Optional — your choice per campaign |

### Stripe coupons & promotion codes

Use coupons for MVP “taste of subscription” without changing plan tiers.

```
Product: Kornest Business
  └── Price: business_monthly ($/seat/month)
        └── Coupon: 100% off, 30 days (repeating)
              └── Promotion code: BETA30
```

| Code (example) | Coupon rule | Use case |
|----------------|-------------|----------|
| `BETA30` | 100% off, 30 days | Early beta orgs |
| `TEAM50` | 50% off, 3 months | Team plan discount |
| `FOUNDER` | 100% off, 12 months | Early supporters |

Checkout: enable `allow_promotion_codes: true`.

**Rule:** Use **either** a time trial **or** a 100% off coupon for the same offer — not both stacked.

### Two MVP paths

| Path | When | Card? |
|------|------|-------|
| **A — Platform admin manual** | First 10–20 test orgs, before Stripe | No |
| **B — Stripe + promo codes** | Real billing MVP | Yes for public; codes for VIP |

### After trial ends

- **Card on file** → auto-charge Business (or chosen plan) → `status: "active"`
- **Canceled / no card** → downgrade to **Starter** → lock Leave, reduce limits

---

## Stripe Setup

Starter is **not** a Stripe product — it lives only in your database.

### Products & prices to create

| Stripe product | Prices | Kornest plan |
|----------------|--------|---------------|
| Kornest Team | `team_monthly`, `team_annual` (~20% off) | Team |
| Kornest Business | `business_monthly`, `business_annual` | Business |
| — | Custom / invoice | Enterprise |

Billing model: **per-seat** — one subscription per org, `quantity` = active seat count.

### What Stripe owns vs your app

| Stripe | Your DB (`Organization.subscription`) |
|--------|--------------------------------------|
| Product, price, amount | `plan`, `limits` (storage, video, modules) |
| `cus_xxx`, `sub_xxx` | `stripeCustomerId`, `stripeSubscriptionId` |
| Payment status | `status`, `currentPeriodEnd`, `trialEndsAt` |
| Coupons / promo codes | Optional: `promotionCodeUsed` for analytics |

Limits are enforced in **your app**, not in Stripe.

### Webhooks to handle

- `checkout.session.completed`
- `customer.subscription.created` / `updated` / `deleted`
- `invoice.paid` / `invoice.payment_failed`

---

## Feature Gates by Plan

| Feature | Starter | Team | Business |
|---------|---------|------|----------|
| Task board | Yes | Yes | Yes |
| Backlog | Yes | Yes | Yes |
| **Scrum / sprints** | — | **Yes** | Yes |
| Projects (optional portfolio) | Yes | Yes | Yes |
| Teams | — | Yes | Yes |
| Chat | — | Yes | Yes |
| Docs / noticeboard | Limited | Yes | Yes |
| Reports / burndown | — | Yes | Yes |
| **Meetings** (video) | — | Yes | Yes |
| Recording / effects | — | — | Yes |
| Leave / HR | — | — | Yes |

**Gate sprints, not projects.** Block `POST /api/sprints`, sprint board routes, and scrum nav on Starter. Projects stay available on all tiers (optional metadata).

Enforce on server (invite, upload, video join, leave, sprint create) and in UI (sidebar locks + upgrade CTA).

---

## Storage Measurement

Storage = **bytes in Hetzner/S3** attributed to the organization.

### What counts

| Source | Attribution |
|--------|-------------|
| Task attachments, comments, submissions | `Task.organizationId` |
| Chat message attachments | `Channel.organizationId` or sender’s org (DMs) |
| Profile avatars (if uploaded to bucket) | `User.organizationId` |
| Doc cover images / inline images (bucket URLs) | `Document.organizationId` |

### What does not count

- MongoDB text (tasks, messages, doc content)
- Agora live video (billed by **minutes**, not storage)
- External avatar URLs (GitHub, Google, etc.)

### Implementation

1. **`OrganizationFile`** collection: `organizationId`, `storageKey`, `sizeBytes`, `mimeType`, `source`, `sourceId`, `deletedAt`
2. **`Organization.usage.storageUsedBytes`** — cached counter
3. Upload path: `orgs/{organizationId}/uploads/{uuid}.ext`
4. On upload: `buffer.length` → check quota → write object → ledger row → increment counter
5. On delete: remove object → soft-delete ledger → decrement counter
6. Per-file cap: **50 MB** (existing); org cap from plan

```
orgStorageUsed = Σ sizeBytes where organizationId = X and deletedAt is null
```

---

## Video Measurement (Agora + Custom Meetings)

- **Agora (Meetings):** participant-minutes = `(durationSeconds / 60) × unique participants`
- Track sessions in `MeetingSession` with `videoEngine: "agora" | "sfu"`
- Reset **videoMinutesUsed** monthly via `VideoBillingService` cron (align with Stripe period in Phase 5)
- Enforce org minute pool, max concurrent participants, and max rooms per plan
- Video socket joins require Bearer auth; guests allowed on public meetings only
- Optional overage: ~$0.02–0.04 / min beyond included pool (Phase 5)

---

## Data Model (Organization)

```ts
// Organization.subscription
{
  plan: "starter" | "team" | "business" | "enterprise",
  status: "trialing" | "active" | "past_due" | "canceled",
  seatLimit: number,
  limits: {
    storageBytes: number,
    videoMinutesPerMonth: number,
    maxMeetingParticipants: number,
    maxRooms: number,
    modules: string[],  // e.g. ["tasks","chat","rooms","leave"]
  },
  stripeCustomerId?: string,
  stripeSubscriptionId?: string,
  currentPeriodEnd?: Date,
  trialEndsAt?: Date,
}

// Organization.usage (cached)
{
  storageUsedBytes: number,
  videoMinutesUsed: number,
  seatCount: number,
}
```

Default new orgs to **Starter**. Trial starts only on upgrade (Stripe or platform admin).

---

## Customer UI — Where Users See Plans

| Location | Who | Purpose |
|----------|-----|---------|
| **Settings → Billing** (`/settings?tab=billing`) | All users (upgrade: owner/admin) | Current plan, storage/seats/video usage, modules — **live (Phase 1 UI)** |
| **Sidebar “Plan & usage”** | All users | Link to Settings → Billing |
| **Upgrade modals** | Users hitting limits | Storage full, seat cap, locked Leave, etc. |
| **Org admin** (`/admin`) | Org owner/admin | Team members only — **not** subscription |

Platform admin (`admin.kornest.com`) is for **you** — not shown to customers.

### App folder layout

| UI | Folder | URL |
|----|--------|-----|
| **Product (customer app)** | `client/` | `app.kornest.com` |
| **Platform admin (owner)** | `platform-admin/` (to build) | `admin.kornest.com` |
| **API** | `server/` | Shared by both |

---

## Platform Admin (Owner Dashboard)

**Not** the same as org `/admin` (which manages users inside one company).

| | Customer org admin | Platform admin |
|--|-------------------|----------------|
| Users | Org owner / admin | Kornest owner / `platform_admins` account |
| Scope | Single organization | All organizations |
| URL | `app.kornest.com/admin` | `admin.kornest.com` |

### Architecture

- **Same repo**, new folder: `platform-admin/`
- **Same API server**, routes: `/api/platform/*`
- **Separate deploy** URL (customer spikes do not block owner UI)
- Auth: separate `platform_admins` collection + `POST /api/platform/auth/login` (not customer `User` login)

### MVP screens

1. Overview — total orgs, signups, storage total, active subscriptions
2. Org list — name, plan, status, seats, storage used, created (paginated)
3. Org detail — usage bars, change plan manually, suspend org, extend trial
4. Later — Stripe sync, MRR, failed payments

### Scaling note

Admin stays fast with **pre-aggregated `usage` counters** and **paginated APIs** — not full bucket scans per page load.

---

## Implementation Roadmap

### Phase 1 — Foundation (Week 1) ✅ Implemented

1. ✅ Add `subscription` + `usage` on `Organization` — `server/models/Organization.ts`, `server/constants/plans.ts`
2. ✅ Add `OrganizationFile` model (file ledger) — `server/models/OrganizationFile.ts`
3. ✅ Org-prefixed uploads: `orgs/{orgId}/uploads/...` — `server/services/StorageService.ts`
4. ✅ Enforce storage quota on `POST /api/upload` (auth + org required) — `server/routes/upload.ts`
5. ✅ `GET /api/billing/plan` — `server/routes/billing.ts`, `client/hooks/useBilling.ts`
6. ✅ Signup defaults to Starter plan — `server/routes/auth.ts`
7. ✅ Seat count sync on invite accept / member remove
8. ✅ Backfill script: `pnpm migrate:billing`
9. ✅ Video UX consolidation — Meetings single nav entry; `/room` → `/meetings` redirect — `client/lib/navVisibility.ts`, `App.tsx`

### Phase 2 — Platform admin (Week 2) ✅ Implemented

6. ✅ Separate `platform_admins` collection + `POST /api/platform/auth/login` (not customer `User`)
7. ✅ `/api/platform/*` routes (overview, org list, detail, change plan/status/trial)
8. ✅ `platform-admin/` app on port **8001** (`pnpm dev:admin`) → deploy at `admin.kornest.com`
9. ✅ MVP: org list + storage used + plan + manual plan override (applies full `plans.ts` limits)
10. ✅ Seed: `pnpm seed:platform-admin` (default `hello.imtiaz@jetixia.com`)
11. ✅ Tests: `pnpm test:phase2`

### Phase 3 — Feature gates & enforcement (Week 2–3) ✅ Implemented

**Order:** (1) gates + seats → (2) trial read-only + downgrade → (3) cleanup

13. ✅ **Feature gates** — `server/lib/featureGate.ts` + `subscriptionAccess.ts`; API gates on writes; `FeatureGate` + locked Sidebar + `/pricing` upgrade UI
14. ✅ **Seat limit** — block new invites when `seatCount >= seatLimit` (grandfather existing members)
15. ✅ **Read-only mode** — `past_due` + 7-day post-trial grace; `ReadOnlyBanner` + write gates
16. ✅ **Trial cron** — `TrialService` daily job; signup → 30-day Business trial; grace → Starter downgrade
17. ✅ **Starter sprints** — 3 open (planned/active) sprints free; complete allowed (`canCompleteSprint: true`)
18. ✅ Remove YouTube + Drive routes and Settings UI
19. ~~Agora-only / remove mediasoup~~ — **cancelled**; keep both video stacks until product decision
20. ✅ Tests: `pnpm test:phase3`

### Phase 4 — Video & auth (Week 3–4) ✅ Implemented

14. ✅ **Video metering** — Agora: participant-minutes; **SFU (custom Meetings): duration-only**; shared `usage.videoMinutesUsed` pool
15. ✅ **Enforcement** — minute pool on Agora token + video `join-room`; `maxMeetingParticipants`; `maxRooms` on room create
16. ✅ **Auth hardening** — HMAC `v1` Bearer tokens; socket auth for video joins; `AUTH_STRICT=true` to disable header-only auth
17. ✅ **Monthly reset** — `VideoBillingService` cron (1st of month UTC)
18. ✅ Tests: `pnpm test:phase4`

### Phase 5 — Billing ✅ Complete

**Slice 1 ✅**
- Stripe Checkout + webhooks + checkout confirm fallback
- Settings → Billing upgrade UI + Pricing checkout buttons

**Slice 2 ✅**
- Customer Portal (`POST /api/billing/portal`) + Billing UI
- Seat quantity sync on invite / member remove
- Stripe reconcile on billing refresh (missed webhooks, cancel-at-period-end)
- Admin Starter override cancels all Stripe subs

**Slice 3 ✅**
- Video reset: Stripe orgs on `invoice.paid`; Starter/trial on 1st of month UTC

**Slice 4 ✅**
- Platform admin MRR + active subs on Overview
- Org detail Stripe billing summary
- Payment receipt email on `invoice.paid`

**Tests:** `pnpm test:phase5`

### Phase 6 — Launch (Week 6)

20. Trial policy, annual pricing, prod secrets rotation
21. Monitor signups, storage, and payments via platform admin

### Build order

```
Schema & storage → Platform admin MVP → Feature gates & trial enforcement → Video metering & auth → Stripe → Launch
```

**Do not start Stripe until** schema, storage enforcement, and feature gates work with manual plan assignment in MongoDB.

---

## Environment Variables (billing & prod)

```env
# Production nav — hide legacy Room; Meetings is the customer video product
VITE_HIDDEN_NAV_ROUTES=/room

# Platform admin
PLATFORM_ADMIN_EMAILS=owner@kornest.com

# Stripe (phase 5) — use _TEST locally, _LIVE in production (see .env.example)
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRICE_TEAM_MONTHLY=
STRIPE_PRICE_TEAM_ANNUAL=
STRIPE_PRICE_BUSINESS_MONTHLY=
STRIPE_PRICE_BUSINESS_ANNUAL=
# Promotion codes (BETA30, etc.) are created in Stripe Dashboard

# Existing
AUTH_SECRET=                        # HMAC signing for login Bearer tokens (required in prod)
AUTH_STRICT=false                   # set true to reject x-user-id without Bearer
AGORA_APP_ID=
AGORA_APP_CERTIFICATE=
HETZNER_* / STORAGE_PROVIDER=
```

---

## Plan Limits Reference (bytes)

| Plan | storageBytes |
|------|----------------|
| Starter | 524_288_000 (500 MB) |
| Team | 10_737_418_240 (10 GB) |
| Business | 53_687_091_200 (50 GB) |
| Enterprise | Custom |

---

## Related docs

- [KORNEST_SALES_CONTEXT.md](../../docs/kornest/KORNEST_SALES_CONTEXT.md) — sales scripts, objection handling, tier gates
- [KORNEST_MARKETING_ONE_PAGER.md](../../docs/kornest/KORNEST_MARKETING_ONE_PAGER.md) — campaign one-pager
- [ORGANIZATION_AND_PROJECT_IDEAS.md](./ORGANIZATION_AND_PROJECT_IDEAS.md) — org scoping for tasks/projects
- [TURN_SERVER_HETZNER.md](./TURN_SERVER_HETZNER.md) — deprecated when Agora-only migration completes

---

*Last updated: June 2026*
