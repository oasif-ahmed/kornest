import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";
import type { WipLimits } from "@shared/wipLimits";
import type { WorkflowStatusConfig } from "@shared/workflow";
import type { AutomationRule } from "@shared/automationRules";

export interface OrgAgileSettings {
  wipLimits: WipLimits;
  wipEnforce: boolean;
  swimlaneDefault: "none" | "assignee" | "priority" | "epic" | "project";
  automation: {
    notifyOnStatusChange: boolean;
    assignOnReview: boolean;
  };
  automationRules?: AutomationRule[];
  workflow?: {
    statuses: WorkflowStatusConfig[];
  };
  sprintTemplate: {
    durationDays: number;
    defaultGoal: string;
  };
}

export function useOrgAgileSettings() {
  return useQuery({
    queryKey: queryKeys.orgSettings.agile(),
    queryFn: async (): Promise<OrgAgileSettings> => {
      const res = await authFetch("/api/org/agile-settings");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load settings");
      return data;
    },
  });
}

export function usePatchOrgAgileSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<OrgAgileSettings>) => {
      const res = await authFetch("/api/org/agile-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings");
      return data as OrgAgileSettings;
    },
    onSuccess: (data) => {
      qc.setQueryData(queryKeys.orgSettings.agile(), data);
    },
  });
}
