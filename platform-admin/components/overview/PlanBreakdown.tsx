import { Badge } from "@ui/badge";
import { PLAN_LABELS, PLAN_STYLES } from "@/lib/format";
import { cn } from "@/lib/utils";

interface PlanBreakdownProps {
  planCounts: {
    starter: number;
    team: number;
    business: number;
    enterprise: number;
  };
}

const PLAN_ORDER = ["starter", "team", "business", "enterprise"] as const;

export function PlanBreakdown({ planCounts }: PlanBreakdownProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {PLAN_ORDER.map((plan) => (
        <div
          key={plan}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-card border border-border"
        >
          <Badge
            className={cn(
              "text-sm font-semibold px-2.5 py-0.5",
              PLAN_STYLES[plan]
            )}
          >
            {PLAN_LABELS[plan]}
          </Badge>
          <span className="text-lg font-bold text-foreground tabular-nums">
            {planCounts[plan]}
          </span>
        </div>
      ))}
    </div>
  );
}
