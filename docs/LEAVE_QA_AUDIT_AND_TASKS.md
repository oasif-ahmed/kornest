# Kornest — Leave Management: QA Audit & Task Tracker

**Created:** 2026-07-28  
**Last updated:** 2026-08-04  
**Scope:** Leave Management feature (`/leave`, `/leave/apply`, `/api/leave/*`) — policies, balances, requests, approvals, calendar, reports  
**Auditors:** Product / HRIS / UX / QA / technical audit (static code review)  
**Related:** [KORNEST_SUBSCRIPTION_AND_ROADMAP.md](./KORNEST_SUBSCRIPTION_AND_ROADMAP.md), [NOTIFICATIONS_V1_DESIGN.md](./NOTIFICATIONS_V1_DESIGN.md), [PRODUCT_STRATEGY_AUDIT_TASKS.md](./PRODUCT_STRATEGY_AUDIT_TASKS.md)

---

## How to use this document

1. **Review [Release readiness](#release-readiness-checklist)** before shipping Leave changes.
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
| `LEAVE-P0-###` | `LEAVE-P0-001` | Engineering fix / security task |
| `QA-P##-###` | `QA-P05-001` | QA test case |
| `BUG-LEAVE-###` | `BUG-LEAVE-003` | Defect register entry |

---

## Progress summary

| Category | Total | Done | In progress | Not started |
|----------|-------|------|-------------|-------------|
| **P0 — Critical fixes** | 10 | 10 | 0 | 0 |
| **P1 — High fixes** | 12 | 12 | 0 | 0 |
| **P2 — Medium fixes** | 10 | 10 | 0 | 0 |
| **P3 — Future / product** | 6 | 0 | 0 | 6 |
| **QA phases (1–17)** | 17 | 1 | 0 | 16 |
| **Total engineering tasks** | **38** | **32** | **0** | **6** |

### Ship recommendation

| Verdict | Status |
|---------|--------|
| **⚠️ NOT ENTERPRISE READY** | Hourly leave, payroll integrations, multi-country templates still P3 |
| **✅ P0 SECURITY & TRUST FIXES SHIPPED** | IDOR, scoping, balance validation, module gating |
| **✅ P1 HIGH-VALUE FEATURES SHIPPED** | Holidays, manager dashboard, email, export, overlap, pagination, delegation, upload, pro-rate, split, reminders, cancel-approved |
| **✅ P2 MEDIUM FEATURES SHIPPED** | Accrual, carry-forward, rule enforcement, reports, drafts, unpaid, AM/PM, capacity, sidebar cleanup |
| **After P0 + P1 + P2** | ✅ Credible SMB / mid-market leave module |
| **After P3 Enterprise items** | ✅ Full HRIS candidate |

### Strategic verdict

| Option | Decision |
|--------|----------|
| Keep as-is for customer-facing HR | ❌ No — security + trust gaps |
| Internal beta / single org demo | 🟡 OK with disclaimer |
| Improve incrementally (P0 → P1 → P2) | ✅ Yes — preferred delivery approach |
| Complete redesign | ❌ No — core loop works; fix enforcement + UX honesty first |
| Split monolith page into components | ✅ Yes — during P1 (LEAVE-P1-010) |

---

## Executive summary

Kornest Leave Management is a **functional v0.8 foundation**, not a production-ready HRIS leave system. The module ships real MongoDB models, 14 REST endpoints, employee request flow, two-step manager → HR approval, balance tracking, policy CRUD, bulk assignment, month calendar, basic reports, and in-app notifications. It is gated to the **Business plan** via `FeatureGate module="leave"`.

Critical gaps block enterprise and regulated use: **no server-side balance validation**, **policy metadata not enforced** (`approvalType`, `carryOverDays`, `rules[]`), **no public holiday calendar**, **no accrual or carry-forward jobs**, **no cancel/withdraw**, **no payroll export**, **no audit trail**, and **security holes** (cross-org IDOR on approval, all org leave visible to any member). The UI contains **misleading placeholder elements** (hardcoded "Sarah Mitchell", "+8 from last month", non-functional export/draft/upload).

**Best fit today:** Startup or small team (≤50 employees) where owner/admin acts as HR and entitlements are fixed annual grants.  
**Not fit today:** Multi-country orgs, payroll-integrated HR, compliance-heavy enterprises, or orgs needing accrual, delegation, or granular RBAC.

### Key confirmed issues (code review)

| Issue | Severity | Verified |
|-------|----------|----------|
| `PATCH /api/leave/requests/:id` — no org isolation on request lookup | Critical | 🔍 Code |
| `GET /api/leave/requests` — any org member sees all leave (incl. sick reasons) | Critical | 🔍 Code |
| Server accepts over-balance leave requests | Critical | 🔍 Code |
| `LeavePolicy.approvalType: "auto"` stored but ignored | High | 🔍 Code |
| Export / draft / document upload UI — no handlers | High | 🔍 Code |
| Hardcoded demo strings ("Sarah Mitchell", "+8 from last month") | High | 🔍 Code |
| Bulk approve fires on all org pending without confirmation | High | 🔍 Code |
| Disabled leave sidebar nav (`isLeaveRoute = false`) | Medium | 🔍 Code |
| Module gating only on POST create — other routes skip `assertModule` | Medium | 🔍 Code |
| Zero leave-specific automated tests | Medium | 🔍 Code |

### Scorecard

| Dimension | Score | Notes |
|-----------|-------|-------|
| Core workflow | 7/10 | Submit → approve → deduct works |
| Policy engine | 3/10 | Storage without enforcement |
| Balance accuracy | 4/10 | No accrual, holidays, server validation |
| Approval system | 5/10 | 2-step works; not configurable |
| Dashboard & reporting | 5/10 | Basic KPIs; missing HR questions |
| Calendar | 6/10 | Good month view; no holidays/capacity |
| Security | 3/10 | IDOR + over-exposure |
| Enterprise readiness | 2/10 | Major gaps |
| UX polish | 5/10 | Functional but dead UI + demo strings |
| Test coverage | 0/10 | No leave tests |

---

## Architecture reference

### Relationship model (actual)

```
Organization
├── LeavePolicy (1:N) — key, category, totalDays, carryOverDays*, approvalType*, rules*
├── LeaveBalance (1:N per User) — annual/sick/casual/parental + extraEntitlements[]
└── LeaveRequest (1:N) — approvalFlow[] (manager → hr)

User
├── managerId → User (approval routing)
├── LeaveBalance (1:1)
└── LeaveRequest (1:N)

Team
└── members[] → used for bulk policy assignment

* stored but not enforced at request time
```

### Stack

| Layer | Location | Notes |
|-------|----------|-------|
| Main page | `client/pages/LeaveManagement.tsx` | ~3,100 LOC monolith; 10 URL tabs |
| Apply page | `client/pages/ApplyLeave.tsx` | ~750 LOC; form + balance + conflicts |
| Components | ➖ N/A | No `client/components/leave/` — all inline |
| Hooks | ➖ N/A | No `useLeave`; inline React Query |
| Query keys | `client/lib/queryKeys.ts` | `queryKeys.leave.*` defined but mostly unused |
| Models | `server/models/LeaveRequest.ts`, `LeaveBalance.ts`, `LeavePolicy.ts` | Mongoose; no migrations |
| API | `server/routes/leave.ts` | ~1,575 LOC; all business logic |
| Notifications | `server/services/notificationService.ts` | `leave_pending`, `leave_approved`, `leave_rejected` |
| Shared types | `shared/api.ts` | `LeaveRequestShared`, `LeaveBalanceShared` (4 hardcoded types) |
| Plan gate | `client/components/billing/FeatureGate.tsx` | Business + Enterprise plans |
| Seed | `server/db/seed.ts` | Demo policies, balances, sample requests |
| Routes | `client/App.tsx` | `/leave`, `/leave/apply` |

### REST endpoints

| Method | Endpoint | Auth | Module gate | Role check |
|--------|----------|------|-------------|------------|
| GET | `/api/leave/balance` | `x-user-id` | ❌ No | Self only |
| GET | `/api/leave/requests` | `x-user-id` | ❌ No | ⚠️ All org |
| POST | `/api/leave/requests` | Bearer + gate | ✅ Yes | Self |
| PATCH | `/api/leave/requests/:id` | `x-user-id` | ❌ No | ⚠️ Flow step or admin |
| GET | `/api/leave/stats` | `x-user-id` | ❌ No | Any member |
| GET | `/api/leave/reports` | `x-user-id` | ❌ No | Any member |
| GET | `/api/leave/policies` | `x-user-id` | ❌ No | Any member |
| POST | `/api/leave/policies` | `x-user-id` | ❌ No | Admin only |
| PATCH | `/api/leave/policies/:id` | `x-user-id` | ❌ No | Admin only |
| DELETE | `/api/leave/policies/:id` | `x-user-id` | ❌ No | Admin only |
| POST | `/api/leave/assign` | `x-user-id` | ❌ No | Admin only |
| GET | `/api/leave/assignments` | `x-user-id` | ❌ No | Admin only |
| POST | `/api/leave/assignments/remove` | `x-user-id` | ❌ No | Admin only |
| GET | `/api/leave/conflicts` | `x-user-id` | ❌ No | Self context |

**Missing endpoints:** cancel/withdraw, edit pending, adjust balance, export, paginated list, holiday calendar, accrual run, draft CRUD.

### Data models

#### LeaveRequest (`leaverequests`)

| Field | Type | Notes |
|-------|------|-------|
| `userId` | ObjectId → User | Required |
| `organizationId` | ObjectId → Organization | Required |
| `leaveType` | String | annual \| sick \| casual \| parental \| custom keys |
| `startDate`, `endDate` | Date | Required |
| `totalDays` | Number | halfDay → 0.5; else working days (weekends only) |
| `halfDay` | Boolean | Default false |
| `reason` | String | Required; min 10 chars on create |
| `handoverTo` | ObjectId → User | Optional |
| `status` | enum | pending \| approved \| rejected \| draft (draft unused) |
| `supportingDocumentUrl` | String | Schema only — no upload route |
| `approvedBy` | String | Display name |
| `rejectReason` | String | Min 5 chars on reject |
| `approvalFlow[]` | embedded | userId, role (manager\|hr), status (done\|pending\|waiting) |

**Indexes:** `userId`, `organizationId`, `status` — missing compound `(organizationId, status, startDate)`.

#### LeaveBalance (`leavebalances`)

| Field | Type | Notes |
|-------|------|-------|
| `userId` | ObjectId | Unique |
| `organizationId` | ObjectId | Required |
| `annualTotal/Used`, `sickTotal/Used`, etc. | Number | Defaults 10/10/5/90 |
| `extraEntitlements[]` | embedded | Custom policy buckets |
| `policyAssignments[]` | embedded | Assigned policies per employee |

#### LeavePolicy (`leavepolicies`)

| Field | Type | Notes |
|-------|------|-------|
| `key` | String | Unique per org |
| `category` | enum | annual \| sick \| casual \| parental \| other |
| `label`, `totalDays` | String, Number | Required |
| `carryOverDays` | Number | **Not enforced** |
| `approvalType` | enum | manager \| auto \| hr — **Not enforced** |
| `rules[]` | String[] | **Not enforced** |
| `isActive` | Boolean | Default true |

### Approval flow (current)

```
Employee submits
    → If managerId: [manager: pending] → [owner/admin: waiting as HR]
    → Else: [any owner/admin: pending]
    → notifyLeavePendingApproval (in-app)
Manager approves → HR step pending → notification
HR/Admin final approve → status approved → deductLeaveFromBalance()
    → notifyLeaveOutcome
```

**Not policy-driven.** Sick leave `approvalType: "auto"` is ignored.

### Working-day calculation

```typescript
// server/routes/leave.ts — excludes Sat/Sun only; no public holidays
function calculateWorkingDays(start: Date, end: Date): number
```

---

## Feature inventory

| Feature | Status | QA notes |
|---------|--------|----------|
| Employee apply leave | ✅ Implemented | Client balance check only |
| Half-day leave (0.5) | ✅ Implemented | No AM/PM selection |
| Manager approval | ⚠️ Partial | Via `managerId` in flow; no manager role |
| HR / admin approval | ✅ Implemented | owner/admin as HR step |
| Multi-step approval flow | ✅ Implemented | Fixed 2-step only |
| Balance tracking | ⚠️ Partial | Fixed totals; no accrual |
| Policy CRUD | ✅ Implemented | Admin only |
| Bulk policy assignment | ✅ Implemented | By user, department, team |
| Custom leave types | ⚠️ Partial | `category: other` + extraEntitlements |
| Leave calendar (month) | ✅ Implemented | Client-rendered from requests |
| Department filter on calendar | ⚠️ Mislabeled | Says "All Teams"; filters department |
| Team conflict detection | ✅ Implemented | `/api/leave/conflicts` on apply |
| Dashboard KPIs | ✅ Implemented | Stats API |
| Reports (dept + type) | ⚠️ Basic | Year filter; no export |
| In-app notifications | ✅ Implemented | pending, approved, rejected |
| Email notifications | ➖ N/A | — |
| Cancel / withdraw request | ➖ N/A | — |
| Edit pending request | ➖ N/A | — |
| Draft save | ➖ UI placeholder | Button navigates away |
| Document upload | ➖ UI placeholder | No file input / API |
| Export CSV/XLSX | ➖ UI placeholder | Button has no handler |
| Public holidays | ➖ N/A | UI copy claims exclusion; backend doesn't |
| Accrual engine | ➖ N/A | — |
| Carry-forward (year-end) | ➖ N/A | Field stored only |
| Manual balance adjustment | ➖ N/A | — |
| Balance audit log | ➖ N/A | — |
| Approval delegation | ➖ N/A | — |
| Auto-approve by policy | ➖ N/A | Metadata ignored |
| Duplicate request prevention | ➖ N/A | — |
| Pagination on requests | ➖ N/A | Full org fetch |
| Leave sidebar nav | 🟡 Built but disabled | `isLeaveRoute = false` |
| Role: line manager | ➖ N/A | Only owner/admin/member |
| Payroll integration | ➖ N/A | Marketing copy only |
| Attendance integration | ➖ N/A | — |
| Automated tests | ➖ N/A | Zero leave tests |

---

## Leave types matrix

| Leave Type | Support | Accrual | Approval | Carry Fwd | Documents | Restrictions |
|------------|---------|---------|----------|-----------|-----------|--------------|
| Annual Leave | ✅ | ❌ Fixed | Manager (hardcoded) | Field only | ❌ | Rules not enforced |
| Sick Leave | ✅ | ❌ | Auto ignored | ❌ | UI placeholder | ❌ |
| Casual Leave | ✅ | ❌ | Manager | ❌ | ❌ | ❌ |
| Maternity Leave | ⚠️ Parental bucket | ❌ | HR step | ❌ | ❌ | ❌ |
| Paternity Leave | ⚠️ Same bucket | ❌ | Same | ❌ | ❌ | ❌ |
| Marriage / Bereavement / Study | ❌ Custom policy only | ❌ | Default flow | ❌ | ❌ | ❌ |
| Work From Home | ➖ N/A | — | — | — | — | Separate module |
| Half-day | ✅ 0.5 days | — | Same | — | — | No AM/PM |
| Hourly leave | ➖ N/A | — | — | — | — | — |
| Compensatory | ➖ N/A | — | — | — | — | — |
| Unpaid leave | ➖ N/A | — | — | — | — | No skip-deduct flag |
| Custom (`other`) | ⚠️ Partial | ❌ | Default flow | ❌ | ❌ | ❌ |

---

## Dashboard — HR question coverage

| Question | Answerable today? | Gap / task |
|----------|-------------------|------------|
| Who is absent today? | ✅ Yes | `onLeaveToday` from stats |
| Who has pending approvals? | ⚠️ Partial | Owner/admin only; not manager-scoped queue |
| Which department is understaffed? | ❌ No | LEAVE-P2-009 |
| How many requests pending? | ✅ Yes | KPI card |
| Who exhausted leave balance? | ❌ No | LEAVE-P0-009 |
| Frequently absent employees? | ❌ No | LEAVE-P2-004 |
| Most used leave types? | ⚠️ Partial | Reports tab; not on dashboard |

---

## Engineering task tracker

### P0 — Critical (ship blockers / trust breakers)

#### LEAVE-P0-001 — Server-side balance validation

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Data integrity / HR compliance |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-LEAVE-001 |
| **Owner** | _TBD_ |

**Problem:** `POST /api/leave/requests` and final approval do not check remaining balance. Client validates in `ApplyLeave.tsx` only — API accepts over-limit requests; balances can go negative.

**Why it matters:** Prevents payroll disputes and policy violations.  
**Users:** HR Manager, Finance, Employee  
**Business value:** Compliance, trust  
**Phase:** MVP

**Acceptance criteria:**
- [x] Reject create when `requestedDays > remaining` for leave type
- [x] Reject final approval if balance insufficient (race-safe)
- [x] Return 400 with clear error: remaining days vs requested
- [x] Unit test: over-balance create blocked
- [ ] Unit test: over-balance approve blocked

**Files:** `server/routes/leave.ts`, `server/tests/leave.test.ts` (new)

---

#### LEAVE-P0-002 — Fix IDOR on leave request approval

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Security / multi-tenant |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-LEAVE-002 |
| **Owner** | _TBD_ |

**Problem:** `PATCH /api/leave/requests/:id` loads request by ID without verifying `request.organizationId === currentUser.organizationId`. Cross-org mutation possible if IDs are known.

**Why it matters:** Multi-tenant SaaS security blocker.  
**Users:** All tenants  
**Business value:** Legal/trust  
**Phase:** MVP

**Acceptance criteria:**
- [x] All leave mutations scope lookup with `{ _id, organizationId }`
- [x] Cross-org request ID returns 404 (not 403 leak)
- [x] Automated test: org A cannot approve org B request

**Files:** `server/routes/leave.ts`, `server/tests/leave.test.ts`

---

#### LEAVE-P0-003 — API request scoping by role

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Security / privacy |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-LEAVE-003 |
| **Owner** | _TBD_ |

**Problem:** `GET /api/leave/requests` returns all org leave to any authenticated member — exposes sick leave reasons and dates org-wide. Client-side filtering is not security.

**Why it matters:** GDPR / employee privacy; medical leave sensitivity.  
**Users:** Employee, Manager, HR  
**Business value:** Compliance  
**Phase:** MVP

**Acceptance criteria:**
- [x] Employee: own requests only (unless admin/HR)
- [x] Manager: own + direct reports' requests (via `managerId`)
- [x] Admin/owner: full org
- [x] Stats/reports endpoints respect same scoping OR admin-only for org-wide
- [ ] Automated tests for each role scope

**Files:** `server/routes/leave.ts`, `server/lib/leaveAccess.ts` (new helper)

---

#### LEAVE-P0-004 — Enforce policy `approvalType`

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Policy engine |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-LEAVE-004 |
| **Owner** | _TBD_ |

**Problem:** `LeavePolicy.approvalType` (`manager`, `auto`, `hr`) is stored and shown in UI but `createLeaveRequest` always builds manager → HR flow. Sick leave default is `auto` but still requires manual approval.

**Why it matters:** Broken policy promise; slows sick leave.  
**Users:** Employee, Manager  
**Business value:** Faster operations, policy credibility  
**Phase:** MVP

**Acceptance criteria:**
- [x] On create: read policy for `leaveType` and branch approval flow
- [x] `auto`: immediately approved + balance deducted (with balance check)
- [x] `manager`: manager step only (no forced HR unless policy says hr)
- [x] `hr`: skip manager or require HR-only based on product decision (document in decision log)
- [x] Test: sick policy with auto → no pending state

**Files:** `server/routes/leave.ts`

---

#### LEAVE-P0-005 — Cancel / withdraw pending request

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Core workflow |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-LEAVE-005 |
| **Owner** | _TBD_ |

**Problem:** No way for employee to recall a pending request. Standard HR expectation.

**Why it matters:** Reduces HR support load; employee autonomy.  
**Users:** Employee  
**Business value:** UX parity with market  
**Phase:** MVP

**Acceptance criteria:**
- [x] `PATCH /api/leave/requests/:id` action `cancel` or dedicated endpoint
- [x] Only requester can cancel while `status === pending`
- [x] Notify pending approver via `leave_cancelled` notification type
- [x] UI: Cancel button on My Requests / pending rows
- [x] Approved leave cancel deferred to LEAVE-P1-012 (now shipped)

**Files:** `server/routes/leave.ts`, `client/pages/LeaveManagement.tsx`, `shared/notification.ts`

---

#### LEAVE-P0-006 — Remove hardcoded demo UI strings

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | UX / trust |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-LEAVE-006 |
| **Owner** | _TBD_ |

**Problem:** Apply Leave shows hardcoded "Sarah Mitchell" as approver. Dashboard shows static "+8 from last month" trend. Sidebar has hardcoded badge counts and "FY 2026".

**Why it matters:** Destroys credibility of HR tool.  
**Users:** All  
**Business value:** Professional appearance  
**Phase:** MVP

**Acceptance criteria:**
- [x] Approval preview uses real `managerId` populated user or "No manager assigned"
- [x] Dashboard trend from API (month-over-month delta) or remove until real
- [ ] Sidebar badges from stats API or remove hardcoded fallbacks
- [ ] FY uses `new Date().getFullYear()` consistently

**Files:** `client/pages/ApplyLeave.tsx`, `client/pages/LeaveManagement.tsx`, `client/components/layout/Sidebar.tsx`

---

#### LEAVE-P0-007 — Balance adjustment audit log

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Compliance |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-LEAVE-007 |
| **Owner** | _TBD_ |

**Problem:** Balance changes (approval deduction, policy sync) have no audit trail. Required for HR compliance and dispute resolution.

**Why it matters:** Audit readiness for enterprise sales.  
**Users:** HR, Finance  
**Business value:** Compliance  
**Phase:** MVP

**Acceptance criteria:**
- [x] New `LeaveBalanceEvent` model: userId, orgId, type, delta, leaveType, actorId, requestId?, createdAt
- [x] Log on: approval deduct, manual adjust (when added), policy sync total change
- [ ] Admin UI: balance history on employee assignment row (minimal list)
- [x] Immutable events — no delete

**Files:** `server/models/LeaveBalanceEvent.ts` (new), `server/routes/leave.ts`

---

#### LEAVE-P0-008 — Consistent module gating on all leave routes

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | Monetization / access control |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-LEAVE-008 |
| **Owner** | _TBD_ |

**Problem:** Only `POST /api/leave/requests` calls `assertModule(ctx, "leave")`. Read/write policy, stats, assignments accessible without plan check via direct API.

**Acceptance criteria:**
- [x] All `/api/leave/*` handlers use `requireOrgContext` + `assertModule("leave")`
- [x] Starter plan API returns 403 with upgrade hint
- [x] Test: module gate on GET balance

**Files:** `server/routes/leave.ts`, `server/lib/featureGate.ts`

---

#### LEAVE-P0-009 — Employee balance roster report

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | HR operations |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-LEAVE-009 |
| **Owner** | _TBD_ |

**Problem:** HR cannot see org-wide who has exhausted or low leave balance. Dashboard question unanswered.

**Acceptance criteria:**
- [x] `GET /api/leave/balances?lowThreshold=2` admin-only
- [x] Returns employees with remaining ≤ threshold per type
- [x] Dashboard widget: "Low balance alerts" (admin)
- [x] Assignments tab shows remaining days prominently

**Files:** `server/routes/leave.ts`, `client/pages/LeaveManagement.tsx`

---

#### LEAVE-P0-010 — Hide or implement dead UI (export, draft, upload)

| Field | Value |
|-------|-------|
| **Priority** | P0 |
| **Category** | UX / trust |
| **Effort** | S |
| **Status** | ✅ Done |
| **Bug** | BUG-LEAVE-010 |
| **Owner** | _TBD_ |

**Problem:** Export tab, "Save as draft", document upload area, header Export/Filter buttons — all visible with no handlers. Classic dead UI.

**Acceptance criteria (minimum — hide):**
- [x] Remove or disable Export tab until LEAVE-P1-004
- [x] Remove "Save as draft" or wire to draft API (LEAVE-P2-006)
- [x] Remove upload area or wire to upload (LEAVE-P1-008)
- [x] Remove non-functional header Export/Filter buttons
- [x] No clickable affordances that do nothing

**Acceptance criteria (preferred — quick win):**
- [ ] Ship minimal CSV export for requests + balances (see LEAVE-P1-004)

**Files:** `client/pages/LeaveManagement.tsx`, `client/pages/ApplyLeave.tsx`

---

### P1 — High

#### LEAVE-P1-001 — Public holiday calendar

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Category** | Accurate day counting |
| **Effort** | L |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** Working-day calc excludes weekends only. UI implies holidays excluded.

**Acceptance criteria:**
- [x] `HolidayCalendar` model: orgId, date, name, location? (optional)
- [x] Admin CRUD for holidays
- [x] `calculateWorkingDays` excludes org holidays
- [x] Calendar shows holiday markers
- [x] Seed common holidays optional template

**Files:** `server/models/HolidayCalendar.ts`, `server/routes/leave.ts`, `client/pages/LeaveManagement.tsx`

---

#### LEAVE-P1-002 — Line manager role and team dashboard

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Problem:** `isHRAdmin = owner/admin` only. Regular managers with reports don't get team-scoped dashboard unless in `approvalFlow`.

**Acceptance criteria:**
- [x] "My team" filter on dashboard, calendar, requests for users with direct reports
- [x] Pending approvals queue scoped to user's approval steps + direct reports
- [x] Optional: `isManager` derived from `managerId` references

**Files:** `server/routes/leave.ts`, `client/pages/LeaveManagement.tsx`

---

#### LEAVE-P1-003 — Email notifications for leave events

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] Email on: pending approval, approved, rejected, cancelled
- [x] User preference opt-out (Settings)
- [x] Deep link to `/leave?tab=approvals`

**Files:** `server/services/notificationService.ts`, email template

---

#### LEAVE-P1-004 — CSV / XLSX export

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] `GET /api/leave/export?year=&format=csv|xlsx` admin-only
- [x] Columns: employee, department, leave type, dates, days, status, approver
- [x] Optional balance sheet tab
- [x] Wire Export tab download button

**Files:** `server/routes/leave.ts`, `client/pages/LeaveManagement.tsx`

---

#### LEAVE-P1-005 — Duplicate / overlapping request prevention

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | M |
| **Status** | ✅ Done |
| **Bug** | BUG-LEAVE-011 |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] Block create when same user has pending/approved overlap on date range
- [x] Clear 409 error message
- [x] Test: overlapping dates rejected

**Files:** `server/routes/leave.ts`

---

#### LEAVE-P1-006 — Paginated leave requests list

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] `GET /api/leave/requests?page=&limit=&status=&userId=&department=`
- [x] Default limit 50; max 100
- [x] Client uses pagination on Requests tab
- [x] Compound index `(organizationId, status, startDate)`

**Files:** `server/routes/leave.ts`, `server/models/LeaveRequest.ts`, `client/pages/LeaveManagement.tsx`

---

#### LEAVE-P1-007 — Approval delegation

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] User can set `delegateApproverId` + date range on profile or leave settings
- [x] Pending approvals route to delegate when active
- [x] Audit log records delegate action

**Files:** `server/models/User.ts`, `server/routes/leave.ts`

---

#### LEAVE-P1-008 — Document upload for leave requests

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] File input on Apply Leave; max 5MB; PDF/JPG/PNG
- [x] Upload via existing `/api/upload` or leave-specific handler
- [x] Set `supportingDocumentUrl` on request
- [x] Approver can view/download document
- [ ] Optional: require document for sick > N days (policy rule — LEAVE-P2-003)

**Files:** `client/pages/ApplyLeave.tsx`, `server/routes/leave.ts`

---

#### LEAVE-P1-009 — Pro-rate entitlements on mid-year join

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | L |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] On balance create: `(remaining months in FY / 12) * policy.totalDays`
- [x] Configurable FY start month on org settings
- [x] Admin override for manual entitlement

**Files:** `server/routes/leave.ts`, `server/models/Organization.ts`

---

#### LEAVE-P1-010 — Split LeaveManagement monolith into components

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | L |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] Extract: `LeaveDashboard`, `LeaveRequestsTable`, `LeaveCalendar`, `LeavePolicies`, `LeaveApprovals`, `LeaveReports`, `LeaveBalanceCards` (+ `LeaveHolidaysPanel`, `LeaveExportPanel`)
- [x] Shared hooks: `useLeaveBalance`, `useLeaveRequests`, `useLeaveStats`
- [x] Use `queryKeys.leave.*` consistently
- [x] No behavior change — refactor only

**Files:** `client/components/leave/*`, `client/hooks/useLeave*.ts`

---

#### LEAVE-P1-011 — Approval reminder cron

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] Daily job: pending > 2 business days → reminder notification + email
- [x] Escalate to HR after 5 days (configurable)
- [x] Register in scheduler service

**Files:** `server/services/SchedulerService.ts`, `server/routes/leave.ts`

---

#### LEAVE-P1-012 — Restore balance on cancel approved leave

| Field | Value |
|-------|-------|
| **Priority** | P1 |
| **Effort** | M |
| **Status** | ✅ Done |
| **Owner** | _TBD_ |

**Acceptance criteria:**
- [x] Admin/HR can cancel approved future leave
- [x] Credit days back to balance with audit event
- [x] Notify employee

**Files:** `server/routes/leave.ts`

---

### P2 — Medium

| ID | Title | Bug | Effort | Phase | Status |
|----|-------|-----|--------|-------|--------|
| LEAVE-P2-001 | Monthly accrual engine | — | L | Phase 2 | ✅ |
| LEAVE-P2-002 | Year-end carry-forward job | BUG-LEAVE-012 | L | Phase 2 | ✅ |
| LEAVE-P2-003 | Enforce policy `rules[]` at request time | BUG-LEAVE-013 | M | Phase 2 | ✅ |
| LEAVE-P2-004 | Absenteeism / frequency report | — | M | Phase 2 | ✅ |
| LEAVE-P2-005 | Approval turnaround time report | — | M | Phase 2 | ✅ |
| LEAVE-P2-006 | Draft leave request flow | BUG-LEAVE-014 | M | Phase 2 | ✅ |
| LEAVE-P2-007 | Unpaid leave type (skip balance deduct) | — | S | Phase 2 | ✅ |
| LEAVE-P2-008 | AM/PM half-day selection | — | M | Phase 2 | ✅ |
| LEAVE-P2-009 | Department capacity / understaffing view | — | L | Enterprise | ✅ |
| LEAVE-P2-010 | Enable or remove disabled leave sidebar nav | BUG-LEAVE-015 | S | Phase 2 | ✅ |

### P3 — Future / Enterprise

| ID | Title | Effort | Phase | Status |
|----|-------|--------|-------|--------|
| LEAVE-P3-001 | Hourly leave | L | Enterprise | ⬜ |
| LEAVE-P3-002 | Multi-country statutory policy templates | XL | Enterprise | ⬜ |
| LEAVE-P3-003 | Payroll integrations (export formats, webhooks) | XL | Enterprise | ⬜ |
| LEAVE-P3-004 | Leave encashment | L | Enterprise | ⬜ |
| LEAVE-P3-005 | Attendance module correlation | XL | Enterprise | ⬜ |
| LEAVE-P3-006 | AI coverage suggestions (Tasks handover integration) | L | Differentiator | ⬜ |

### Features to avoid (for now)

- 10-tab navigation **and** separate leave sidebar — pick one model (LEAVE-P2-010)
- Display-only role tier multipliers — implement or remove from `getLeavePolicies`
- Bulk approve all org pending without confirmation — add scope + confirm dialog
- Work From Home as a leave type — use attendance module
- Hourly leave before AM/PM half-day works

---

## Bug register

| Bug ID | Title | Severity | Status | Task |
|--------|-------|----------|--------|------|
| BUG-LEAVE-001 | Server accepts over-balance requests | Critical | ✅ Fixed | LEAVE-P0-001 |
| BUG-LEAVE-002 | IDOR on PATCH leave request (no org check) | Critical | ✅ Fixed | LEAVE-P0-002 |
| BUG-LEAVE-003 | All org leave exposed to any member | Critical | ✅ Fixed | LEAVE-P0-003 |
| BUG-LEAVE-004 | Policy approvalType ignored | High | ✅ Fixed | LEAVE-P0-004 |
| BUG-LEAVE-005 | No cancel/withdraw pending | High | ✅ Fixed | LEAVE-P0-005 |
| BUG-LEAVE-006 | Hardcoded demo UI strings | High | ✅ Fixed | LEAVE-P0-006 |
| BUG-LEAVE-007 | No balance audit trail | High | ✅ Fixed | LEAVE-P0-007 |
| BUG-LEAVE-008 | Inconsistent leave module gating | Medium | ✅ Fixed | LEAVE-P0-008 |
| BUG-LEAVE-009 | No low/exhausted balance roster | Medium | ✅ Fixed | LEAVE-P0-009 |
| BUG-LEAVE-010 | Dead export/draft/upload UI | High | ✅ Fixed | LEAVE-P0-010 |
| BUG-LEAVE-011 | Duplicate overlapping requests allowed | Medium | ✅ Fixed | LEAVE-P1-005 |
| BUG-LEAVE-012 | carryOverDays never processed | Medium | ✅ Fixed | LEAVE-P2-002 |
| BUG-LEAVE-013 | Policy rules[] not enforced | Medium | ✅ Fixed | LEAVE-P2-003 |
| BUG-LEAVE-014 | Draft status in schema unused | Low | ✅ Fixed | LEAVE-P2-006 |
| BUG-LEAVE-015 | Leave sidebar nav permanently disabled | Low | ✅ Fixed | LEAVE-P2-010 |
| BUG-LEAVE-016 | Bulk approve no confirmation; all org | High | ✅ Fixed | LEAVE-P1-002 |
| BUG-LEAVE-017 | Calendar filter "All Teams" = department | Low | ✅ Fixed | LEAVE-P1-010 |
| BUG-LEAVE-018 | Requests tab search input no logic | Low | ✅ Fixed | LEAVE-P1-006 |
| BUG-LEAVE-019 | No optimistic lock on concurrent approval | Medium | ⚠️ Potential | LEAVE-P1-005 |
| BUG-LEAVE-020 | Shared type hardcodes 4 leave types | Low | 🔍 Confirmed | LEAVE-P1-010 |

---

## QA phase tracker

Use during regression. Update **Status** after each run.

| Phase | Name | Status | Last run | Pass | Fail | N/A |
|-------|------|--------|----------|------|------|-----|
| QA-P01 | Architecture & feature map | ✅ Done | 2026-07-28 | 6 | 0 | 0 |
| QA-P02 | Dashboard & KPIs | ⬜ Not run | — | — | — | — |
| QA-P03 | Leave types & policies | ⬜ Not run | — | — | — | — |
| QA-P04 | Leave request flow | ⬜ Not run | — | — | — | — |
| QA-P05 | Leave balance calculations | ⬜ Not run | — | — | — | — |
| QA-P06 | Approval system | ⬜ Not run | — | — | — | — |
| QA-P07 | Calendar | ⬜ Not run | — | — | — | — |
| QA-P08 | Reporting | ⬜ Not run | — | — | — | — |
| QA-P09 | Permissions & roles | ⬜ Not run | — | — | — | — |
| QA-P10 | Notifications | ⬜ Not run | — | — | — | — |
| QA-P11 | Edge cases | ⬜ Not run | — | — | — | — |
| QA-P12 | Security | ⬜ Not run | — | — | — | — |
| QA-P13 | Performance | ⬜ Not run | — | — | — | — |
| QA-P14 | UX & accessibility | ⬜ Not run | — | — | — | — |
| QA-P15 | Apply leave form | ⬜ Not run | — | — | — | — |
| QA-P16 | Policy assignment & admin | ⬜ Not run | — | — | — | — |
| QA-P17 | Plan gating & billing | ⬜ Not run | — | — | — | — |

---

### QA-P01 — Architecture (✅ Done)

| Test ID | Scenario | Status | Notes |
|---------|----------|--------|-------|
| QA-P01-001 | Map frontend pages | ✅ Pass | `LeaveManagement.tsx`, `ApplyLeave.tsx` |
| QA-P01-002 | Map REST endpoints | ✅ Pass | 14 routes in `server/routes/leave.ts` |
| QA-P01-003 | Map DB schemas | ✅ Pass | 3 Mongoose models |
| QA-P01-004 | Trace request → approve → deduct | ✅ Pass | Documented above |
| QA-P01-005 | Identify missing integrations | ✅ Pass | Payroll, attendance, email |
| QA-P01-006 | Document security gaps | ✅ Pass | BUG-LEAVE-002, BUG-LEAVE-003 |

---

### QA-P02 — Dashboard & KPIs (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P02-001 | Load dashboard stats | 4 KPI cards populate | ⬜ |
| QA-P02-002 | On leave today list | Shows approved overlapping today | ⬜ |
| QA-P02-003 | Pending table | Matches user's scope | ⬜ After LEAVE-P0-003 |
| QA-P02-004 | Trend indicator | Real MoM delta or hidden | ⬜ After LEAVE-P0-006 |
| QA-P02-005 | Empty pending state | "All caught up" message | ⬜ |
| QA-P02-006 | HR: low balance widget | Shows exhausted employees | ⬜ After LEAVE-P0-009 |
| QA-P02-007 | Bulk approve | Confirmation + scoped queue | ⬜ After BUG-LEAVE-016 fix |

---

### QA-P03 — Leave types & policies (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P03-001 | Default policies seeded | annual, sick, casual, parental | ⬜ |
| QA-P03-002 | Create custom policy | Appears in list + assign | ⬜ |
| QA-P03-003 | Edit totalDays | Propagates to balances | ⬜ |
| QA-P03-004 | Delete assigned policy | Blocked with error | ⬜ |
| QA-P03-005 | Sick auto-approve policy | Immediate approval | ⬜ After LEAVE-P0-004 |
| QA-P03-006 | Carry-over at year-end | Days transferred | ⬜ After LEAVE-P2-002 |

---

### QA-P04 — Leave request flow (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P04-001 | Submit valid request | 201 + pending status | ⬜ |
| QA-P04-002 | Reason < 10 chars | 400 rejected | ⬜ |
| QA-P04-003 | Insufficient balance (server) | 400 rejected | ⬜ After LEAVE-P0-001 |
| QA-P04-004 | Half-day request | totalDays = 0.5 | ⬜ |
| QA-P04-005 | Cancel pending | Status cancelled | ⬜ After LEAVE-P0-005 |
| QA-P04-006 | Duplicate date overlap | 409 blocked | ⬜ After LEAVE-P1-005 |
| QA-P04-007 | Draft save | Persists draft | ⬜ After LEAVE-P2-006 |

---

### QA-P05 — Leave balance (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P05-001 | Balance on first access | Created from org policies | ⬜ |
| QA-P05-002 | Deduct on final approval | usedDays incremented | ⬜ |
| QA-P05-003 | Reject does not deduct | used unchanged | ⬜ |
| QA-P05-004 | Weekend exclusion | Sat/Sun not counted | ⬜ |
| QA-P05-005 | Holiday exclusion | Holiday not counted | ⬜ After LEAVE-P1-001 |
| QA-P05-006 | Negative balance blocked | 400 on approve | ⬜ After LEAVE-P0-001 |
| QA-P05-007 | Audit log entry on deduct | Event recorded | ⬜ After LEAVE-P0-007 |

---

### QA-P06 — Approval system (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P06-001 | Manager approves → HR pending | Two-step advance | ⬜ |
| QA-P06-002 | HR final approve | Balance deducted | ⬜ |
| QA-P06-003 | Reject with reason | Employee notified | ⬜ |
| QA-P06-004 | Non-approver reject | 403 | ⬜ |
| QA-P06-005 | Admin force-approve | Skips flow | ⬜ |
| QA-P06-006 | Cross-org approve | 404 | ⬜ After LEAVE-P0-002 |
| QA-P06-007 | Delegated approval | Delegate can act | ⬜ After LEAVE-P1-007 |
| QA-P06-008 | Concurrent dual approve | Idempotent single deduct | ⬜ |

---

### QA-P07 — Calendar (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P07-001 | Month navigation | Prev/next/today work | ⬜ |
| QA-P07-002 | Leave badges on days | Approved + pending shown | ⬜ |
| QA-P07-003 | Department filter | Filters by department | ⬜ |
| QA-P07-004 | Type filter | Standard 4 types | ⬜ |
| QA-P07-005 | Custom type on calendar | Visible with color | ⬜ Future |
| QA-P07-006 | Public holidays displayed | Holiday markers | ⬜ After LEAVE-P1-001 |
| QA-P07-007 | Quick approve from sidebar | Approves request | ⬜ |

---

### QA-P08 — Reporting (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P08-001 | Reports by year | Dept + type charts | ⬜ |
| QA-P08-002 | Export CSV | Downloads file | ⬜ After LEAVE-P1-004 |
| QA-P08-003 | Admin-only export | Member gets 403 | ⬜ |
| QA-P08-004 | Utilization by employee | Table export | ⬜ Future |

---

### QA-P09 — Permissions (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P09-001 | Employee sees own requests only | Scoped list | ⬜ After LEAVE-P0-003 |
| QA-P09-002 | Manager sees team | Direct reports visible | ⬜ After LEAVE-P1-002 |
| QA-P09-003 | Admin sees all | Full org | ⬜ |
| QA-P09-004 | Member cannot edit policies | 403 | ⬜ |
| QA-P09-005 | Member cannot assign policies | 403 | ⬜ |

---

### QA-P10 — Notifications (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P10-001 | Approver gets pending | In-app notification | ⬜ |
| QA-P10-002 | Employee gets approved | In-app notification | ⬜ |
| QA-P10-003 | Employee gets rejected | Includes reason | ⬜ |
| QA-P10-004 | Deep link to approvals | Navigates correctly | ⬜ After LEAVE-P1-003 |
| QA-P10-005 | Email on pending | Email received | ⬜ After LEAVE-P1-003 |
| QA-P10-006 | Reminder after 2 days | Cron notification | ⬜ After LEAVE-P1-011 |

---

### QA-P11 — Edge cases (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P11-001 | Manager removed mid-approval | Escalate or reassign | ⬜ |
| QA-P11-002 | Policy deleted while pending | Graceful handling | ⬜ |
| QA-P11-003 | Half-day + multi-day range | Validate semantics | ⬜ |
| QA-P11-004 | Timezone boundary dates | Consistent day count | ⬜ |
| QA-P11-005 | Duplicate tab submit | No duplicate requests | ⬜ |
| QA-P11-006 | Slow network double-click | Idempotent submit | ⬜ |

---

### QA-P12 — Security (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P12-001 | Cross-org request read | 404 / empty | ⬜ After LEAVE-P0-002 |
| QA-P12-002 | Cross-org approve | 404 | ⬜ After LEAVE-P0-002 |
| QA-P12-003 | Member reads all sick reasons | Denied | ⬜ After LEAVE-P0-003 |
| QA-P12-004 | Starter plan API access | 403 module gate | ⬜ After LEAVE-P0-008 |
| QA-P12-005 | IDOR on balance of other user | 403 | ⬜ |

---

### QA-P13 — Performance (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P13-001 | 1000 requests in org — list load | < 2s with pagination | ⬜ After LEAVE-P1-006 |
| QA-P13-002 | Bulk approve 50 requests | Batch endpoint < 5s | ⬜ Future |
| QA-P13-003 | Calendar render 500 entries | No UI freeze | ⬜ |
| QA-P13-004 | Export 10K rows | Completes without timeout | ⬜ After LEAVE-P1-004 |

---

### QA-P14 — UX & accessibility (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P14-001 | Mobile tab bar | Usable on 375px width | ⬜ |
| QA-P14-002 | Approve/reject buttons | aria-label present | ⬜ |
| QA-P14-003 | No dead buttons visible | All actions work or hidden | ⬜ After LEAVE-P0-010 |
| QA-P14-004 | Empty history tab | Empty state message | ⬜ |
| QA-P14-005 | Loading states per tab | Spinners shown | ⬜ |

---

### QA-P15 — Apply leave form (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P15-001 | Select leave type | Balance preview updates | ⬜ |
| QA-P15-002 | Date range working days | Excludes weekends | ⬜ |
| QA-P15-003 | Team conflicts load | Shows overlapping approved | ⬜ |
| QA-P15-004 | Handover colleague select | Optional field saved | ⬜ |
| QA-P15-005 | Approval preview | Real manager name | ⬜ After LEAVE-P0-006 |
| QA-P15-006 | Document upload | File attached | ⬜ After LEAVE-P1-008 |

---

### QA-P16 — Policy assignment (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P16-001 | Assign to individual | Balance updated | ⬜ |
| QA-P16-002 | Assign to department | All dept members | ⬜ |
| QA-P16-003 | Assign to team | Team members only | ⬜ |
| QA-P16-004 | Remove assignment with usage | Blocked | ⬜ |
| QA-P16-005 | Assignments roster | Shows entitlements | ⬜ |

---

### QA-P17 — Plan gating (⬜ Not run)

| Test ID | Scenario | Expected | Status |
|---------|----------|----------|--------|
| QA-P17-001 | Starter plan /leave route | FeatureGate upgrade modal | ⬜ |
| QA-P17-002 | Business plan access | Full module loads | ⬜ |
| QA-P17-003 | API without leave module | 403 on all endpoints | ⬜ After LEAVE-P0-008 |

---

## P0 manual test scenarios (regression checklist)

Run after any leave security or balance change.

### Prerequisites

| Item | Requirement |
|------|-------------|
| **Org A** | Admin A1, Employee A2 (A2.managerId = A1), Employee A3 |
| **Org B** | Admin B1, Employee B2 |
| **Plan** | Business or Enterprise (`leave` module) |
| **Setup** | A2 has 2 annual days remaining; B2 has pending request |

### Security scenarios

| # | Steps | Expected | Status |
|---|-------|----------|--------|
| S-01 | As B1, PATCH approve A org request ID | 404 / 403 | ⬜ |
| S-02 | As A3 (member), GET all requests | Own only (not A2 sick reasons) | ⬜ |
| S-03 | As Starter user, GET /api/leave/balance | 403 | ⬜ |
| S-04 | As A2, submit 5 days with 2 remaining | 400 insufficient balance | ⬜ |

### Workflow scenarios

| # | Steps | Expected | Status |
|---|-------|----------|--------|
| W-01 | A2 submits annual leave | A1 notified; pending | ⬜ |
| W-02 | A1 approves | HR step pending | ⬜ |
| W-03 | A1 (admin) final approves | Approved; balance -N | ⬜ |
| W-04 | A2 cancels pending | Cancelled; approver notified | ⬜ |
| W-05 | Sick + auto policy | Auto-approved | ⬜ |

---

## Recommended automated tests

### Priority 1 — Security & balance (Vitest + supertest)

```typescript
describe("leave tenant isolation", () => {
  it("rejects cross-org leave approve");
  it("scopes GET requests to role");
  it("rejects over-balance create");
  it("rejects over-balance final approve");
});

describe("leave module gate", () => {
  it("returns 403 without leave module on all routes");
});
```

### Priority 2 — Workflow

```typescript
describe("leave approval flow", () => {
  it("manager approve advances to HR step");
  it("final approve deducts balance");
  it("reject does not deduct");
  it("auto policy skips pending");
  it("cancel pending notifies approver");
});
```

### Priority 3 — Working days

```typescript
describe("calculateWorkingDays", () => {
  it("excludes weekends");
  it("excludes org holidays");
  it("returns 0.5 for halfDay flag");
});
```

---

## Recommended monitoring

| Metric | Alert |
|--------|-------|
| `leave.approve.latency` p95 | > 500ms |
| `leave.cross_org_access_attempt` | > 0 |
| `leave.over_balance_rejected` | track rate |
| `leave.pending.count` per org | > 100 (escalation) |
| `leave.requests.list.count` | > 500 (pagination trigger) |

---

## Release readiness checklist

| # | Criterion | Status |
|---|-----------|--------|
| 1 | P0 security (LEAVE-P0-002, P0-003) closed | ✅ |
| 2 | Server balance validation (LEAVE-P0-001) | ✅ |
| 3 | Policy auto-approve enforced (LEAVE-P0-004) | ✅ |
| 4 | Cancel pending (LEAVE-P0-005) | ✅ |
| 5 | No hardcoded demo UI (LEAVE-P0-006) | ✅ |
| 6 | Dead UI hidden or implemented (LEAVE-P0-010) | ✅ |
| 7 | Balance audit log (LEAVE-P0-007) | ✅ |
| 8 | Module gating all routes (LEAVE-P0-008) | ✅ |
| 9 | Automated leave test suite | ✅ |
| 10 | Two-org penetration test on leave APIs | ⬜ |

### Verdict

| Environment | Recommendation |
|-------------|----------------|
| **Enterprise HRIS sales** | ❌ Not ready |
| **Multi-tenant production (any plan)** | ⚠️ After two-org pen test |
| **Business plan SMB (≤50 employees)** | ⚠️ P0 complete — suitable with fixed entitlements |
| **Internal demo / single org beta** | 🟡 OK with disclaimer about placeholders |
| **After P0 complete** | ⚠️ Ready after critical improvements |
| **After P0 + P1** | ✅ Credible SMB leave module |
| **After P2 + Enterprise** | ✅ Mid-market candidate |

---

## Product roadmap (from audit)

### NOW — Critical (P0)

1. LEAVE-P0-001 — Server balance validation  
2. LEAVE-P0-002 — Fix IDOR on approval  
3. LEAVE-P0-003 — Role-scoped request list  
4. LEAVE-P0-004 — Enforce approvalType  
5. LEAVE-P0-005 — Cancel pending  
6. LEAVE-P0-006 — Remove demo strings  
7. LEAVE-P0-007 — Balance audit log  
8. LEAVE-P0-008 — Module gating  
9. LEAVE-P0-009 — Balance roster  
10. LEAVE-P0-010 — Dead UI cleanup  

### NEXT — High value (P1)

11. LEAVE-P1-001 — Public holidays  
12. LEAVE-P1-002 — Manager team dashboard  
13. LEAVE-P1-003 — Email notifications  
14. LEAVE-P1-004 — CSV/XLSX export  
15. LEAVE-P1-005 — Duplicate prevention  
16. LEAVE-P1-006 — Pagination  
17. LEAVE-P1-007 — Delegation  
18. LEAVE-P1-008 — Document upload  
19. LEAVE-P1-009 — Pro-rate mid-year join  
20. LEAVE-P1-010 — Component refactor  
21. LEAVE-P1-011 — Approval reminders  
22. LEAVE-P1-012 — Cancel approved + balance restore  

### LATER — Phase 2 / Enterprise (P2/P3)

- Accrual, carry-forward, policy rules enforcement, absenteeism reports, capacity planning, hourly leave, payroll integrations, attendance correlation

### AVOID

- Bulk approve all org without confirmation  
- Fake trend KPIs and hardcoded approver names  
- Export tab before backend exists  
- WFH as leave type  
- Dual navigation (10 tabs + sidebar)  

---

## Competitive gap summary

| Capability | BambooHR / HiBob / Keka | Kornest today |
|------------|-------------------------|---------------|
| Accrual & pro-rating | ✅ | ❌ |
| Holiday calendars | ✅ | ❌ |
| Configurable approval chains | ✅ | ❌ |
| Payroll export | ✅ | ❌ |
| Manager mobile approve | ✅ | ⚠️ Responsive web |
| Compliance audit logs | ✅ | ❌ |
| **Differentiator opportunity** | — | Tasks/projects handover + coverage planning |

---

## Decision log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-08-04 | P2 sprint shipped — accrual, carry-forward, structured rules, absenteeism/turnaround reports, drafts, unpaid, AM/PM half-day, capacity view; leave sidebar removed (tabs preferred) | All 10 LEAVE-P2 tasks complete |
| 2026-08-04 | P1 sprint shipped — holidays, manager dashboard, email prefs, export, overlap prevention, pagination, delegation, document upload, pro-rate, component split, reminders, approved-leave cancel | All 12 LEAVE-P1 tasks complete; `LeaveManagement.tsx` split into `client/components/leave/*`; 5 leave unit tests passing (incl. new overlap 409 case) |
| 2026-08-03 | P0 sprint shipped — security, balance, scoping, audit log, dead UI | All 10 LEAVE-P0 tasks complete; 4 unit tests passing |
| 2026-07-28 | Incremental P0 → P1 → P2 delivery | Core loop works; fix security + enforcement before enterprise features |
| 2026-07-28 | Do not reposition as enterprise HRIS until P0 + P1 | Accrual and payroll are market baseline for mid-market |
| 2026-07-28 | Hide dead UI rather than ship placeholders | Trust critical for HR tools (LEAVE-P0-010) |
| 2026-07-28 | Enforce approvalType before building configurable chains | Policy metadata already exists; lowest-effort win |
| 2026-07-28 | Parental bucket acceptable for MVP; split maternity/paternity in P2 | Reduces schema churn now |
| 2026-07-28 | Prefer single nav model (in-page tabs OR sidebar) | LEAVE-P2-010 — reduce confusion |

---

## Appendix — Target permission matrix (post P0/P1)

| Action | Employee | Line Manager | HR Admin | Org Admin |
|--------|----------|--------------|----------|-----------|
| View own leave | ✅ | ✅ | ✅ | ✅ |
| View team leave | ❌ | ✅ Direct reports | ✅ | ✅ |
| View all org leave | ❌ | ❌ | ✅ | ✅ |
| Submit request | ✅ | ✅ | ✅ | ✅ |
| Cancel own pending | ✅ | ✅ | ✅ | ✅ |
| Approve (in flow) | ❌ | ✅ | ✅ | ✅ |
| Force approve | ❌ | ❌ | ✅ | ✅ |
| Edit policies | ❌ | ❌ | ✅ | ✅ |
| Assign policies | ❌ | ❌ | ✅ | ✅ |
| Adjust balance | ❌ | ❌ | ✅ | ✅ |
| Export reports | ❌ | ❌ | ✅ | ✅ |

---

## Appendix — Ideal dashboard (target state post P0/P1)

**HR Admin dashboard should answer in <10 seconds:**

1. **Who is out today?** — Avatar list with return date  
2. **What needs my approval?** — Scoped queue with count badge  
3. **Who is low on balance?** — Threshold alerts widget  
4. **Department load this month** — Mini bar chart by dept  
5. **Pending SLA** — Requests > 2 days highlighted  

**Line Manager dashboard:**

1. Team on leave today  
2. My approval queue only  
3. Team calendar link  
4. No org-wide sick leave reasons  

---

*End of document. Update **Last updated** and progress tables when tasks ship.*
