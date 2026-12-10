# Platform Admin v2 — High-Level Plan

Kornest owner dashboard (`platform-admin/`, port 8001). Builds on Phase 2 + Phase 5 Slice 4 MVP.

**Goal:** Run beta and early production from one place — org lifecycle, billing visibility, trials, and ops — without touching MongoDB manually.

---

## Current state (done)

| Area | Route | Notes |
|------|-------|-------|
| Login | `/login` | Separate `platform_admins` auth |
| Overview | `/` | Total orgs, signups, storage, plan breakdown, recent signups, Stripe MRR |
| Organizations | `/orgs` | Search, plan/status filter, pagination |
| Org detail | `/orgs/:id` | Plan, status, trial extend, usage bars, Stripe summary |

**API:** `/api/platform/overview`, `/orgs`, `/orgs/:id`, PATCH plan/status/trial

---

## Target architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│  Platform Admin (admin.kornest.com)                                 │
├──────────────┬──────────────┬──────────────┬──────────────────────┤
│  Overview    │  Orgs        │  Billing     │  Trials                │
│  stats +     │  lifecycle   │  revenue +   │  expiring + funnel     │
│  📊 charts   │  + filters   │  📊 charts   │  📊 charts             │
├──────────────┴──────────────┴──────────────┴──────────────────────┤
│  Settings — platform admin users, env health (optional)              │
└──────────────────────────────────────────────────────────────────────┘
```

**Chart library:** `recharts` (already in repo) + shared `@ui/chart` wrappers from `client/components/ui/chart.tsx`. No new dependency.

---

## Charts & analytics (cross-cutting)

Visual dashboards on top of stat cards. MongoDB for org/signup trends; Stripe for revenue (when configured).

### Overview `/` — charts

| Chart | Type | Data source | Purpose |
|-------|------|-------------|---------|
| **Signups over time** | Area or line | Orgs grouped by `createdAt` (daily, last 30/90 days) | Growth trend |
| **Plan distribution** | Donut / pie | `planCounts` (existing) | Starter vs Team vs Business mix |
| **Storage growth** | Line | Sum `usage.storageUsedBytes` snapshots or daily aggregate | Capacity planning |
| **Trial funnel** | Stacked bar | `trialing` / `active` / `past_due` counts | Subscription health |

**Layout (Overview):**

```
[ Stat cards row — existing ]
[ Signups chart (2/3 width) ] [ Plan donut (1/3) ]
[ Storage line chart — full width ]
[ Plan badges — keep or replace with chart toggle ]
[ Recent signups table ]
```

### Billing `/billing` — charts

| Chart | Type | Data source | Purpose |
|-------|------|-------------|---------|
| **MRR trend** | Line | Stripe invoices or subscription snapshots (weekly/monthly) | Revenue direction |
| **Revenue by plan** | Bar | Active subs × price, grouped Team vs Business | Plan mix revenue |
| **Paid invoices** | Bar (monthly) | Stripe `invoices.list` `amount_paid` by month | Cash collected |
| **Failed vs paid** | Small donut | `past_due` orgs vs active paid | Payment health |

*Note:* Full MRR history needs Stripe data or a nightly snapshot job (`PlatformMetrics` collection). **v2 MVP:** compute last 30 days from Stripe invoices; **v2.1:** store daily snapshots for true trend lines.

### Trials `/trials` — charts

| Chart | Type | Data source | Purpose |
|-------|------|-------------|---------|
| **Trials expiring** | Bar (by week) | Orgs with `trialEndsAt` in next 4 weeks | Who to contact |
| **Conversion funnel** | Funnel / horizontal bar | Signup → trialing → paid → Starter downgrade | Trial effectiveness |

### Org detail `/orgs/:id` — mini charts

| Chart | Type | Data |
|-------|------|------|
| **Usage vs limits** | Radial / progress rings | Storage, seats, video (already have bars — optional upgrade) |
| **Invoice history** | Sparkline | Last 6 months paid amount for this org |

---

### API for charts (new / extend)

Extend `GET /api/platform/overview` or add `GET /api/platform/analytics`:

```ts
{
  signupsByDay: [{ date: "2026-06-01", count: 3 }, ...],     // last 30 days
  planCounts: { starter, team, business, enterprise },        // existing
  statusCounts: { trialing, active, past_due, canceled },
  storageByDay?: [{ date, totalBytes }],                      // v2.1 if snapshots
  billing?: {
    mrrCents,
    revenueByPlan: [{ plan: "team", mrrCents }, ...],
    invoicesByMonth: [{ month: "2026-05", amountCents, count }],
  }
}
```

**Mongo aggregation (signups by day):**

```js
Organization.aggregate([
  { $match: { createdAt: { $gte: thirtyDaysAgo } } },
  { $group: {
      _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
      count: { $sum: 1 }
  }},
  { $sort: { _id: 1 } }
])
```

**Stripe (billing charts):** `stripe.invoices.list` + group by month; optional `GET /api/platform/billing/analytics?months=6`.

---

### Shared UI components (platform-admin)

| Component | Path | Used on |
|-----------|------|---------|
| `SignupsChart` | `platform-admin/components/charts/SignupsChart.tsx` | Overview |
| `PlanDistributionChart` | `platform-admin/components/charts/PlanDistributionChart.tsx` | Overview |
| `StorageTrendChart` | `platform-admin/components/charts/StorageTrendChart.tsx` | Overview (v2.1) |
| `MrrTrendChart` | `platform-admin/components/charts/MrrTrendChart.tsx` | Billing |
| `RevenueByPlanChart` | `platform-admin/components/charts/RevenueByPlanChart.tsx` | Billing |
| `TrialsExpiringChart` | `platform-admin/components/charts/TrialsExpiringChart.tsx` | Trials |
| `ChartCard` | wrapper: title + empty state + skeleton | all pages |

Use `@ui/chart` (`ChartContainer`, `ChartTooltip`) for consistent dark mode and tooltips — same pattern as `client/components/dashboard/IssueBreakdownChart.tsx`.

**Empty states:** When &lt; 2 data points or Stripe not configured, show “Not enough data yet” instead of empty chart.

---

### Slice 1b — Overview charts ⭐ include in MVP

Ship with or immediately after Slice 1:

1. Backend: `signupsByDay` + `statusCounts` on overview API  
2. Frontend: Signups area chart + Plan donut on Overview  
3. Replace or supplement badge-only `PlanBreakdown` with toggle “Cards / Chart”

**Effort:** ~1 day (backend half day + 2 charts)

---

## Build slices (recommended order)

### Slice 0 — Nav visibility (customer app) ⭐ do first

**Problem:** Some modules are WIP. Hide them from customers in **production**, keep them visible in **local dev** for development.

**Not the same as plan gating:** Plan gates lock by subscription. Nav visibility hides entire modules from the product surface in prod while devs still test locally.

| Environment | Behavior |
|-------------|----------|
| `pnpm dev` (import.meta.env.DEV) | Apply Admin Console toggles; set `VITE_IGNORE_PLATFORM_NAV=true` to show all nav items |
| Production build | Apply Admin Console toggles + hide routes listed in `VITE_HIDDEN_NAV_ROUTES` |

**Env (production `.env` or hosting):**

```env
# Comma-separated hrefs to hide from sidebar + block direct URL (redirect to dashboard)
VITE_HIDDEN_NAV_ROUTES=/meetings,/leave

# Optional: hide specific items even in dev (rare)
VITE_HIDE_IN_DEV=/some-wip-route
```

**Code changes:**

1. `client/lib/navVisibility.ts` — `isNavRouteVisible(href)`, `getHiddenNavRoutes()`
2. `client/lib/features.ts` — migrate `hideMeetings` → uses nav visibility (keep `VITE_HIDE_MEETINGS` as alias)
3. `client/components/layout/Sidebar.tsx` — filter `navItems` through `isNavRouteVisible`
4. `client/App.tsx` — route guard: hidden routes → `<Navigate to="/dashboard" />` in prod
5. `.env.example` — document vars

**Acceptance:**

- Dev: Meetings + Leave visible with default `.env`
- Prod build with `VITE_HIDDEN_NAV_ROUTES=/meetings`: Meetings hidden, direct `/meetings` redirects
- Plan gating still works independently (lock icon on visible but unpaid modules)

---

### Slice 1 — Billing hub

**Page:** `/billing`

| Section | Content |
|---------|---------|
| Summary cards | MRR, active subs, canceling subs, failed payments (last 30d) |
| All invoices table | Cross-org Stripe invoices (org name, amount, status, PDF link) |
| Failed payments | Orgs with `past_due` or recent `invoice.payment_failed` |

**API (new):**

- `GET /api/platform/billing/overview` — extend metrics
- `GET /api/platform/billing/invoices?limit=50&page=1` — paginated all-org invoices from Stripe

**UI:** Reuse customer invoice table pattern; add org name column + link to org detail.

**Charts on this page:** MRR/revenue line, revenue-by-plan bar, monthly paid invoices bar (see Charts section).

**Effort:** ~1.5–2 days (table + charts)

---

### Slice 2 — Trials & lifecycle

**Page:** `/trials` (or widget on Overview + dedicated page)

| Widget / table | Content |
|----------------|---------|
| Expiring in 7 days | Orgs with `status: trialing` and `trialEndsAt` soon |
| In grace (read-only) | Trial ended, within 7-day grace window |
| Recently downgraded | Auto-downgraded to Starter (last 7 days) — needs optional audit field or query |

**Actions from table:**

- Extend trial (existing PATCH)
- Open org detail
- Send reminder email (future — optional)

**API:**

- `GET /api/platform/trials?filter=expiring|grace|all`

**Charts:** Trials expiring by week (bar), conversion funnel (horizontal bar).

**Effort:** ~1–1.5 days

---

### Slice 3 — Org list v2

Enhance existing `/orgs`:

| Feature | Detail |
|---------|--------|
| Filters | Trial expiring, has Stripe sub, storage > 90%, seat over limit |
| Sort | Created, storage used, trial end, plan |
| Export | `GET /api/platform/orgs/export.csv` |
| Row badges | `past_due`, canceling, trial days left |

**Effort:** ~1 day

---

### Slice 4 — Org detail v2

Enhance `/orgs/:id`:

| Section | Detail |
|---------|--------|
| Members | Read-only list (email, role, joined) — `GET /api/platform/orgs/:id/members` |
| Invoice history | Org-scoped invoice table (reuse billing API) |
| Activity | Plan/status/trial changes with timestamp + admin email |
| Notes | Internal admin note on org (Mongo field `adminNotes`) |

**Effort:** ~1–2 days

---

### Slice 5 — Platform admin users

**Page:** `/settings/admins`

| Feature | Detail |
|---------|--------|
| List admins | Email, last login, active |
| Invite admin | Create `platform_admins` row |
| Deactivate | `isActive: false` |

**API:**

- `GET /api/platform/admins`
- `POST /api/platform/admins`
- `PATCH /api/platform/admins/:id`

**Effort:** ~1 day

---

### Slice 6 — Ops & health (optional)

**Page:** `/system`

| Check | Source |
|-------|--------|
| Stripe connected | `isStripeConfigured()` + live/test mode label |
| Last trial cron | Log timestamp or `SystemJob` collection |
| Webhook errors | Simple counter from logs (future) |

**Effort:** ~0.5 day (minimal)

---

## Sidebar nav (platform admin)

After slices, expand `AdminSidebar`:

```ts
const navItems = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/orgs", label: "Organizations", icon: Building2 },
  { to: "/billing", label: "Billing", icon: CreditCard },      // Slice 1
  { to: "/trials", label: "Trials", icon: Clock },            // Slice 2
  { to: "/settings/admins", label: "Admins", icon: Shield }, // Slice 5
];
```

Use same **nav visibility** pattern if you want to ship admin pages gradually:

```env
VITE_ADMIN_HIDDEN_ROUTES=/billing,/trials
```

---

## Data & security rules

| Rule | Why |
|------|-----|
| Platform routes use `requirePlatformAdmin` | Never expose to customer JWT |
| Stripe list calls server-side only | Never put secret key in admin frontend |
| No “login as customer” in v1 | Impersonation is high risk; defer |
| Audit log on plan/status/trial PATCH | Accountability for manual overrides |
| CSV export rate-limited | Avoid abuse |

---

## Testing

| Script | Covers |
|--------|--------|
| `pnpm test:phase2` | Existing platform CRUD |
| `pnpm test:platform-v2` (new) | Billing hub, trials list, export |
| Manual | Login → each new page → org drill-down |

---

## Timeline (estimate)

| Slice | Days | Cumulative |
|-------|------|------------|
| 0 Nav visibility | 0.5 | 0.5 |
| 1b Overview charts | 1 | 1.5 |
| 1 Billing hub + charts | 2 | 3.5 |
| 2 Trials + charts | 1.5 | 5 |
| 3 Org list v2 | 1 | 6 |
| 4 Org detail v2 | 1.5 | 7.5 |
| 5 Admin users | 1 | 8.5 |
| 6 Ops (optional) | 0.5 | 9 |

**MVP of v2 for beta:** Slices **0 + 1b + 1 + 2** (~4 days) — nav control, overview graphs, billing hub with revenue charts, trials dashboard.

---

## Out of scope (v2)

- Customer impersonation
- In-app chat support
- Custom analytics / BI
- Editing customer data (tasks, docs)
- SLA / audit log export for compliance

---

## Related docs

- [KORNEST_SUBSCRIPTION_AND_ROADMAP.md](./KORNEST_SUBSCRIPTION_AND_ROADMAP.md) — billing model
- `.env.example` — Stripe TEST/LIVE keys

*Last updated: June 2026*
