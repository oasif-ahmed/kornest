import { OrgActivityLog } from "../models/OrgActivityLog";

export type OrgActivityAction =
  | "org_signup"
  | "user_login"
  | "invite_created"
  | "invite_accepted"
  | "invite_cancelled"
  | "role_changed"
  | "ownership_transferred"
  | "member_removed"
  | "plan_changed"
  | "sprint_created"
  | "sprint_updated"
  | "sprint_started"
  | "sprint_completed"
  | "sprint_deleted"
  | "task_deleted"
  | "agile_settings_changed"
  | "custom_field_created"
  | "custom_field_deleted"
  | "project_member_role_changed";

export type OrgActivitySource = "user" | "system" | "stripe";

export interface LogOrgActivityInput {
  organizationId: string | { toString(): string };
  action: OrgActivityAction | string;
  actorUserId?: string | { toString(): string } | null;
  actorEmail?: string | null;
  actorName?: string | null;
  targetUserId?: string | { toString(): string } | null;
  targetEmail?: string | null;
  details?: Record<string, unknown>;
  source?: OrgActivitySource;
}

function idStr(v: string | { toString(): string } | null | undefined): string | undefined {
  if (v == null) return undefined;
  return typeof v === "string" ? v : v.toString();
}

/** Fire-and-forget org user activity log. Never throws to callers. */
export async function logOrgActivity(input: LogOrgActivityInput): Promise<void> {
  try {
    const organizationId = idStr(input.organizationId);
    if (!organizationId) return;

    await OrgActivityLog.create({
      organizationId,
      action: input.action,
      actorUserId: idStr(input.actorUserId),
      actorEmail: input.actorEmail || undefined,
      actorName: input.actorName || undefined,
      targetUserId: idStr(input.targetUserId),
      targetEmail: input.targetEmail || undefined,
      details: input.details ?? {},
      source: input.source ?? "user",
    });
  } catch (err) {
    console.error("[OrgActivityLog] failed to write:", err);
  }
}

export function actorDisplayName(user: {
  firstName?: string;
  lastName?: string;
  email?: string;
}): string {
  const name = `${user.firstName || ""} ${user.lastName || ""}`.trim();
  return name || user.email || "Unknown";
}
