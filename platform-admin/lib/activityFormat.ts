import { PLAN_LABELS, STATUS_LABELS } from "@/lib/format";

function parseDetails(details: unknown): Record<string, any> | null {
  if (details == null || details === "") return null;
  if (typeof details === "string") {
    try {
      const parsed = JSON.parse(details);
      return parsed && typeof parsed === "object" ? parsed : { value: details };
    } catch {
      return { value: details };
    }
  }
  if (typeof details === "object") return details as Record<string, any>;
  return { value: details };
}

function labelPlan(plan: unknown): string {
  if (plan == null || plan === "") return "?";
  const key = String(plan);
  return PLAN_LABELS[key] ?? key;
}

function labelStatus(status: unknown): string {
  if (status == null || status === "") return "?";
  const key = String(status);
  return STATUS_LABELS[key] ?? key;
}

function formatDateLabel(value: unknown): string {
  if (!value) return "None";
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** Human-readable details for any activity row (user or platform). Never returns raw JSON. */
export function formatActivityDetailReadable(
  action: string,
  details: unknown,
  targetEmail?: string | null
): string {
  const d = parseDetails(details);
  const target =
    targetEmail || d?.memberName || d?.newOwnerEmail || d?.targetEmail || "";

  switch (action) {
    case "change_plan":
      return `Changed plan from ${labelPlan(d?.oldPlan ?? d?.from)} to ${labelPlan(
        d?.newPlan ?? d?.to
      )}`;
    case "plan_changed":
      return `Plan changed from ${labelPlan(d?.from ?? d?.oldPlan)} to ${labelPlan(
        d?.to ?? d?.newPlan
      )}${d?.via ? ` via ${String(d.via).replace(/_/g, " ")}` : ""}`;
    case "change_status":
      return `Changed status from ${labelStatus(d?.oldStatus ?? d?.from)} to ${labelStatus(
        d?.newStatus ?? d?.to
      )}`;
    case "extend_trial": {
      const to = formatDateLabel(d?.newTrialEndsAt);
      const from = d?.oldTrialEndsAt ? formatDateLabel(d.oldTrialEndsAt) : null;
      if (from && from !== "None") {
        return `Extended trial from ${from} to ${to}`;
      }
      return `Trial extended to ${to}`;
    }
    case "update_notes":
      return "Updated internal admin notes";
    case "org_signup":
      return d?.organizationName
        ? `Organization created (${d.organizationName})`
        : "Organization created";
    case "user_login":
      return "Signed in";
    case "invite_created":
      return `Invited ${target || "member"} as ${d?.role || "member"}`;
    case "invite_accepted":
      return `${target || "Member"} joined as ${d?.role || "member"}`;
    case "invite_cancelled":
      return `Cancelled invite for ${target || "member"}`;
    case "role_changed":
      return `Changed ${target || "member"} role from ${d?.from || "?"} to ${d?.to || "?"}`;
    case "ownership_transferred":
      return `Transferred ownership to ${d?.newOwnerEmail || target || "member"}`;
    case "member_removed":
      return `Removed ${d?.memberName || target || "member"} from organization`;
    default:
      break;
  }

  // Shape-based fallbacks when action is unknown but payload is known
  if (d) {
    if (d.oldPlan != null || d.newPlan != null) {
      return `Changed plan from ${labelPlan(d.oldPlan)} to ${labelPlan(d.newPlan)}`;
    }
    if (d.from != null && d.to != null && (d.via || action.includes("plan"))) {
      return `Plan changed from ${labelPlan(d.from)} to ${labelPlan(d.to)}`;
    }
    if (d.oldStatus != null || d.newStatus != null) {
      return `Changed status from ${labelStatus(d.oldStatus)} to ${labelStatus(d.newStatus)}`;
    }
    if (d.newTrialEndsAt) {
      return `Trial extended to ${formatDateLabel(d.newTrialEndsAt)}`;
    }
    if (typeof d.value === "string") return d.value;
  }

  return "—";
}

export function formatPlatformActivityDetail(action: string, details: any): string {
  return formatActivityDetailReadable(action, details);
}

/** @deprecated use formatActivityDetailReadable */
export const formatActivityDetail = formatActivityDetailReadable;

export function formatUserActivityDetail(
  action: string,
  details: any,
  targetEmail?: string | null
): string {
  return formatActivityDetailReadable(action, details, targetEmail);
}

export function activityActionClass(action: string): string {
  switch (action) {
    case "change_plan":
    case "plan_changed":
      return "text-blue-500 border-blue-500/20 bg-blue-500/5";
    case "change_status":
    case "role_changed":
      return "text-amber-500 border-amber-500/20 bg-amber-500/5";
    case "extend_trial":
    case "ownership_transferred":
      return "text-purple-500 border-purple-500/20 bg-purple-500/5";
    case "update_notes":
    case "user_login":
      return "text-muted-foreground border-muted-foreground/20 bg-muted/5";
    case "invite_created":
    case "invite_accepted":
    case "org_signup":
      return "text-emerald-600 border-emerald-500/20 bg-emerald-500/5";
    case "invite_cancelled":
    case "member_removed":
      return "text-red-500 border-red-500/20 bg-red-500/5";
    default:
      return "";
  }
}

export const PLATFORM_ACTIVITY_ACTIONS = [
  { value: "all", label: "All actions" },
  { value: "change_plan", label: "Change plan" },
  { value: "change_status", label: "Change status" },
  { value: "extend_trial", label: "Extend trial" },
  { value: "update_notes", label: "Update notes" },
] as const;

export const USER_ACTIVITY_ACTIONS = [
  { value: "all", label: "All actions" },
  { value: "org_signup", label: "Org signup" },
  { value: "user_login", label: "Login" },
  { value: "invite_created", label: "Invite created" },
  { value: "invite_accepted", label: "Invite accepted" },
  { value: "invite_cancelled", label: "Invite cancelled" },
  { value: "role_changed", label: "Role changed" },
  { value: "ownership_transferred", label: "Ownership transfer" },
  { value: "member_removed", label: "Member removed" },
  { value: "plan_changed", label: "Plan changed" },
] as const;

/** @deprecated */
export const ACTIVITY_ACTIONS = PLATFORM_ACTIVITY_ACTIONS;
