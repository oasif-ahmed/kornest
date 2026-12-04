import { useQuery } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";
import { cn } from "@/lib/utils";

type BurnupDay = {
  date: string;
  scopeTotal: number;
  completedCumulative: number | null;
  idealCompleted: number;
};

export function SprintBurnupChart({
  sprintId,
  className,
}: {
  sprintId: string;
  className?: string;
}) {
  const { data, isLoading } = useQuery({
    queryKey: [...queryKeys.sprints.detail(sprintId), "burnup"],
    queryFn: async () => {
      const res = await authFetch(`/api/sprints/${sprintId}/burnup`);
      if (!res.ok) throw new Error("Failed to load burnup");
      return res.json() as Promise<{ days: BurnupDay[]; caption?: string }>;
    },
    enabled: !!sprintId,
  });

  const days = data?.days || [];
  const maxY = Math.max(...days.map((d) => d.scopeTotal || 0), 1);

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading burnup…</p>;
  }

  if (days.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {data?.caption || "No burnup data yet."}
      </p>
    );
  }

  const w = 320;
  const h = 120;
  const pad = 8;

  const toX = (i: number) => pad + (i / Math.max(days.length - 1, 1)) * (w - pad * 2);
  const toY = (v: number) => h - pad - (v / maxY) * (h - pad * 2);

  const scopeLine = days
    .map((d, i) => `${i === 0 ? "M" : "L"} ${toX(i)} ${toY(d.scopeTotal)}`)
    .join(" ");
  const completedPts = days
    .map((d, i) =>
      d.completedCumulative == null ? null : `${i === 0 ? "M" : "L"} ${toX(i)} ${toY(d.completedCumulative)}`
    )
    .filter(Boolean)
    .join(" ");
  const idealLine = days
    .map((d, i) => `${i === 0 ? "M" : "L"} ${toX(i)} ${toY(d.idealCompleted)}`)
    .join(" ");

  return (
    <div className={cn("space-y-2", className)}>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-32 w-full">
        <path d={scopeLine} fill="none" stroke="currentColor" className="text-muted-foreground/50" strokeWidth="2" />
        <path d={idealLine} fill="none" stroke="currentColor" className="text-primary/40" strokeWidth="1.5" strokeDasharray="4 3" />
        {completedPts && (
          <path d={completedPts} fill="none" stroke="currentColor" className="text-emerald-500" strokeWidth="2.5" />
        )}
      </svg>
      <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-muted-foreground">
        <span className="text-emerald-600">● Completed</span>
        <span>● Scope</span>
        <span className="text-primary/70">– Ideal</span>
      </div>
      <p className="text-xs text-muted-foreground">{data?.caption}</p>
    </div>
  );
}
