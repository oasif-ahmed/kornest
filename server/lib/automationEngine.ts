import {
  normalizeAutomationRules,
  rulesMatchingStatusChange,
  type AutomationRule,
} from "../../shared/automationRules";
import {
  createNotificationsForUsers,
  notifyInBackground,
} from "../services/notificationService";

type TaskLike = {
  _id?: { toString(): string };
  id?: string;
  title?: string;
  status?: string;
  assignees?: string[];
  priority?: string;
};

/**
 * Apply matching automation rules after a status change (AGILE-P3-008).
 * Mutates `task` in memory for assign/set_priority; caller should persist assignees/priority.
 */
export async function applyStatusChangeAutomation(opts: {
  organizationId: string;
  orgSettings?: Record<string, unknown> | null;
  task: TaskLike;
  fromStatus: string;
  toStatus: string;
  actorUserId?: string;
  actorName?: string;
}): Promise<{ appliedRuleIds: string[]; mutated: boolean; assignees?: string[]; priority?: string }> {
  const settings = opts.orgSettings || {};
  let rules = normalizeAutomationRules((settings as any).automationRules);

  if (rules.length === 0 && (settings as any).automation?.notifyOnStatusChange !== false) {
    rules = [
      {
        id: "legacy-notify",
        name: "Notify assignees on status change",
        enabled: true,
        trigger: { type: "status_change" },
        actions: [{ type: "notify_assignees" }],
      },
    ];
  }

  if ((settings as any).automation?.assignOnReview === true && opts.actorUserId) {
    const hasReviewAssign = rules.some(
      (r) =>
        r.trigger.toStatus === "review" && r.actions.some((a) => a.type === "assign")
    );
    if (!hasReviewAssign) {
      rules.push({
        id: "legacy-assign-review",
        name: "Assign on review",
        enabled: true,
        trigger: { type: "status_change", toStatus: "review" },
        actions: [{ type: "assign", userId: opts.actorUserId }],
      });
    }
  }

  const matching = rulesMatchingStatusChange(rules, opts.toStatus);
  let mutated = false;
  const appliedRuleIds: string[] = [];
  let assignees = [...(opts.task.assignees || []).map(String)];
  let priority = opts.task.priority;

  for (const rule of matching) {
    appliedRuleIds.push(rule.id);
    for (const action of rule.actions) {
      if (action.type === "notify_assignees") {
        const recipients = assignees.filter((id) => id && id !== opts.actorUserId);
        if (recipients.length) {
          notifyInBackground(
            createNotificationsForUsers(recipients, {
              organizationId: opts.organizationId,
              type: "task_updated",
              title: "Task status updated",
              body: `"${opts.task.title || "Task"}" moved to ${opts.toStatus}`,
              actorId: opts.actorUserId,
              actorName: opts.actorName,
              entityType: "task",
              entityId: opts.task.id || opts.task._id?.toString?.(),
              href: "/tasks",
              metadata: { ruleId: rule.id, fromStatus: opts.fromStatus, toStatus: opts.toStatus },
            })
          );
        }
      } else if (action.type === "assign" && action.userId) {
        if (!assignees.includes(action.userId)) {
          assignees = [...assignees, action.userId];
          mutated = true;
        }
      } else if (action.type === "set_priority" && action.priority) {
        if (priority !== action.priority) {
          priority = action.priority;
          mutated = true;
        }
      }
    }
  }

  return {
    appliedRuleIds,
    mutated,
    assignees: mutated ? assignees : undefined,
    priority: mutated ? priority : undefined,
  };
}

export function listAutomationRules(orgSettings: unknown): AutomationRule[] {
  return normalizeAutomationRules((orgSettings as any)?.automationRules);
}
