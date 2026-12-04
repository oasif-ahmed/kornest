/** Lightweight automation rule shapes (AGILE-P3-008). */

export type AutomationTriggerType = "status_change";

export type AutomationActionType = "notify_assignees" | "assign" | "set_priority";

export type AutomationRule = {
  id: string;
  name: string;
  enabled: boolean;
  trigger: {
    type: AutomationTriggerType;
    /** When set, only fires when status becomes this value. */
    toStatus?: string;
  };
  actions: {
    type: AutomationActionType;
    userId?: string;
    priority?: "low" | "medium" | "high";
  }[];
};

export const MAX_AUTOMATION_RULES = 20;
export const MAX_ACTIONS_PER_RULE = 3;

export function normalizeAutomationRules(raw: unknown): AutomationRule[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_AUTOMATION_RULES)
    .map((r: any, i: number): AutomationRule | null => {
      if (!r || typeof r !== "object") return null;
      const id = typeof r.id === "string" && r.id ? r.id : `rule-${i}`;
      const name = typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 80) : "Rule";
      const triggerType = r.trigger?.type === "status_change" ? "status_change" : null;
      if (!triggerType) return null;
      const actions = (Array.isArray(r.actions) ? r.actions : [])
        .slice(0, MAX_ACTIONS_PER_RULE)
        .map((a: any) => {
          if (!a || typeof a !== "object") return null;
          if (a.type === "notify_assignees") return { type: "notify_assignees" as const };
          if (a.type === "assign" && typeof a.userId === "string") {
            return { type: "assign" as const, userId: a.userId };
          }
          if (
            a.type === "set_priority" &&
            (a.priority === "low" || a.priority === "medium" || a.priority === "high")
          ) {
            return { type: "set_priority" as const, priority: a.priority };
          }
          return null;
        })
        .filter(Boolean) as AutomationRule["actions"];
      if (actions.length === 0) return null;
      return {
        id,
        name,
        enabled: r.enabled !== false,
        trigger: {
          type: "status_change",
          toStatus: typeof r.trigger?.toStatus === "string" ? r.trigger.toStatus : undefined,
        },
        actions,
      };
    })
    .filter(Boolean) as AutomationRule[];
}

export function rulesMatchingStatusChange(
  rules: AutomationRule[],
  toStatus: string
): AutomationRule[] {
  return rules.filter(
    (r) =>
      r.enabled &&
      r.trigger.type === "status_change" &&
      (!r.trigger.toStatus || r.trigger.toStatus === toStatus)
  );
}
