import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MainLayout } from "@/components/layout/MainLayout";
import { useTasks, useSprints } from "@/hooks/useTasks";
import { authFetch } from "@/lib/api";
import { SprintBurnupChart } from "@/components/dashboard/SprintBurnupChart";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Target,
  TrendingUp,
  Users,
  Sparkles,
  CalendarDays,
  Activity,
  Briefcase,
  Timer,
  Clock,
  Download,
  Bug,
  Loader2,
} from "lucide-react";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BacklogTaskItem } from "@/components/tasks/BacklogTaskItem";
import { MetricsStrip, type MetricItem } from "@/components/dashboard/MetricsStrip";
import { MetricsMobilePills } from "@/components/dashboard/MetricsMobilePills";
import {
  computeAverageVelocity,
  computeDeliveryPredictability,
  sprintCommittedPoints,
  sprintCompletedPoints,
} from "@shared/sprintMetrics";
import { useProjects } from "@/hooks/useProjects";
import { sprintMatchesProjectFilter } from "@shared/sprintProject";
import { useToast } from "@/hooks/use-toast";
import type { MonteCarloResult } from "@shared/monteCarlo";

type ForecastResponse = MonteCarloResult & {
  remainingPoints: number;
  velocitySamples: number[];
};

type EscapedDefectsResponse = {
  count: number;
  items: {
    bugId: string;
    title: string;
    detectedAt: string;
    relatedSprintId: string;
    relatedSprintName: string;
    daysAfterComplete: number;
  }[];
  sprintSample: number;
  windowDays: number;
};

export default function Reports() {
  const { toast } = useToast();
  const { data: tasks, isLoading: tasksLoading } = useTasks();
  const { data: sprints, isLoading: sprintsLoading } = useSprints();
  const { data: projects = [] } = useProjects();
  const [projectFilterId, setProjectFilterId] = useState<string>("all");
  const [exporting, setExporting] = useState(false);

  const forecastParams = useMemo(() => {
    const params = new URLSearchParams({ lastN: "6" });
    if (projectFilterId !== "all") params.set("projectId", projectFilterId);
    return params.toString();
  }, [projectFilterId]);

  const { data: flowMetrics } = useQuery({
    queryKey: ["reports", "flow-metrics", projectFilterId],
    queryFn: async () => {
      const res = await authFetch("/api/reports/flow-metrics?lastN=6");
      if (!res.ok) throw new Error("Failed to load flow metrics");
      return res.json() as Promise<{
        sampleSize: number;
        medianCycleDays: number | null;
        medianLeadDays: number | null;
        avgCycleDays: number | null;
        avgLeadDays: number | null;
        sprintSample: number;
      }>;
    },
  });

  const { data: forecast } = useQuery({
    queryKey: ["reports", "forecast", forecastParams],
    queryFn: async () => {
      const res = await authFetch(`/api/reports/forecast?${forecastParams}`);
      if (!res.ok) throw new Error("Failed to load forecast");
      return res.json() as Promise<ForecastResponse>;
    },
  });

  const escapedParams = useMemo(() => {
    const params = new URLSearchParams({ lastN: "6" });
    if (projectFilterId !== "all") params.set("projectId", projectFilterId);
    return params.toString();
  }, [projectFilterId]);

  const { data: escapedDefects } = useQuery({
    queryKey: ["reports", "escaped-defects", escapedParams],
    queryFn: async () => {
      const res = await authFetch(`/api/reports/escaped-defects?${escapedParams}`);
      if (!res.ok) throw new Error("Failed to load escaped defects");
      return res.json() as Promise<EscapedDefectsResponse>;
    },
  });

  const exportCsv = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (projectFilterId !== "all") params.set("projectId", projectFilterId);
      const qs = params.toString();
      const res = await authFetch(`/api/reports/export.csv${qs ? `?${qs}` : ""}`);
      if (res.status === 403) {
        toast({
          variant: "destructive",
          title: "Export restricted",
          description: "Only organization admins can export compliance CSV.",
        });
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Export failed");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `kornest-tasks-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({ title: "CSV downloaded" });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Export failed",
        description: err instanceof Error ? err.message : "Could not export CSV",
      });
    } finally {
      setExporting(false);
    }
  };

  const scopedSprints = useMemo(() => {
    if (!sprints) return [];
    const filterId = projectFilterId === "all" ? null : projectFilterId;
    return sprints.filter((s) => sprintMatchesProjectFilter(s, filterId));
  }, [sprints, projectFilterId]);

  const activeSprint = useMemo(
    () => scopedSprints.find((s) => s.status === "ACTIVE"),
    [scopedSprints]
  );

  const scopedTasks = useMemo(() => {
    if (!tasks) return [];
    if (projectFilterId === "all") return tasks;
    return tasks.filter((t) => t.projectId === projectFilterId);
  }, [tasks, projectFilterId]);

  const sortedSprints = useMemo(() => {
    const order = { ACTIVE: 0, PLANNED: 1, COMPLETED: 2 };
    return [...scopedSprints].sort((a, b) => {
      if (order[a.status] !== order[b.status]) {
        return order[a.status] - order[b.status];
      }
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
  }, [scopedSprints]);

  const stats = useMemo(() => {
    if (!scopedTasks || !scopedSprints) return null;
    const completedSprints = scopedSprints.filter((s) => s.status === "COMPLETED").length;
    const activeSprints = scopedSprints.filter((s) => s.status === "ACTIVE").length;
    const velocityResult = computeAverageVelocity(scopedSprints, scopedTasks);
    const predictability = computeDeliveryPredictability(scopedSprints, scopedTasks);

    return {
      completedSprints,
      activeSprints,
      velocity: velocityResult.velocity,
      velocitySampleSize: velocityResult.sampleSize,
      velocityWindow: velocityResult.window,
      velocitySource: velocityResult.source,
      sampleCompletedPoints: velocityResult.sampleCompletedPoints,
      predictability,
    };
  }, [scopedTasks, scopedSprints]);

  const velocityLabel = stats?.velocity == null ? "—" : `${stats.velocity}`;

  const velocityHint =
    stats?.velocity == null
      ? "Complete a sprint to measure velocity"
      : stats.velocitySource === "snapshot"
        ? `Avg of last ${stats.velocitySampleSize} completed sprint${stats.velocitySampleSize === 1 ? "" : "s"} (snapshots)`
        : stats.velocitySource === "mixed"
          ? `Avg of last ${stats.velocitySampleSize} completed sprints (partial snapshots)`
          : `Avg of last ${stats.velocitySampleSize} completed sprint${stats.velocitySampleSize === 1 ? "" : "s"} (from tasks on those sprints)`;

  const velocityMetrics = useMemo<MetricItem[]>(
    () => [
      {
        label: "Completed sprints",
        value: stats?.completedSprints ?? 0,
        icon: CheckCircle2,
        accent: "emerald",
        hint: "Historical delivery cycles",
      },
      {
        label: "Sample completed pts",
        value: stats?.sampleCompletedPoints ?? 0,
        icon: Target,
        accent: "primary",
        hint:
          stats?.velocitySampleSize && stats.velocitySampleSize > 0
            ? `Across last ${stats.velocitySampleSize} completed sprint${stats.velocitySampleSize === 1 ? "" : "s"}`
            : "No completed sprints yet",
      },
      {
        label: "Avg velocity",
        value: stats?.velocity == null ? "—" : `${stats.velocity} pts`,
        icon: TrendingUp,
        accent: "violet",
        hint: velocityHint,
      },
      {
        label: "Predictability",
        value:
          stats?.predictability?.avgPredictabilityPercent == null
            ? "—"
            : `${stats.predictability.avgPredictabilityPercent}%`,
        icon: Target,
        accent: "emerald",
        hint: stats?.predictability?.empty
          ? "Need ≥2 completed sprints with committed points"
          : `Done ÷ committed · last ${stats?.predictability?.sampleSize ?? 0} sprints`,
      },
      {
        label: "Carry-over rate",
        value:
          stats?.predictability?.avgCarryOverRatePercent == null
            ? "—"
            : `${stats.predictability.avgCarryOverRatePercent}%`,
        icon: Activity,
        accent: "amber",
        hint: stats?.predictability?.empty
          ? "Need ≥2 completed sprints with snapshots"
          : `Incomplete pts ÷ committed · last ${stats?.predictability?.sampleSize ?? 0}`,
      },
      {
        label: "Median cycle",
        value: flowMetrics?.medianCycleDays == null ? "—" : `${flowMetrics.medianCycleDays}d`,
        icon: Timer,
        accent: "violet",
        hint: flowMetrics?.sampleSize
          ? `In progress → Done · n=${flowMetrics.sampleSize}`
          : "Needs done tasks with status history",
      },
      {
        label: "Median lead",
        value: flowMetrics?.medianLeadDays == null ? "—" : `${flowMetrics.medianLeadDays}d`,
        icon: Clock,
        accent: "primary",
        hint: flowMetrics?.sampleSize
          ? `Created → Done · n=${flowMetrics.sampleSize}`
          : "Needs completed work history",
      },
    ],
    [stats, velocityHint, flowMetrics]
  );

  if (tasksLoading || sprintsLoading) {
    return (
      <MainLayout>
        <div className="ui-shell-page">
          <div className="ui-shell-bg" />
          <div className="ui-shell-inner">
            <Skeleton className="h-36 w-full rounded-lg" />
            <Skeleton className="h-28 w-full rounded-lg" />
            <Skeleton className="h-[400px] w-full rounded-lg" />
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="ui-shell-page">
        <div className="ui-shell-bg" />

        <div className="ui-shell-inner">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/50 via-violet-500/20 to-emerald-500/30" />
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
              <div className="absolute -right-16 -top-16 size-48 rounded-lg bg-primary/[0.06] blur-3xl" />
            </div>

            <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 flex-1">
                <div className="mb-3 flex flex-wrap items-center gap-2 lg:mb-4">
                  {stats && stats.activeSprints > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-sm font-semibold text-emerald-600">
                      <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                      {stats.activeSprints} active sprint{stats.activeSprints > 1 ? "s" : ""}
                    </span>
                  )}
                  {stats && stats.velocity != null && stats.velocitySource !== "snapshot" && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-sm font-semibold text-amber-700 dark:text-amber-400">
                      Live attribution
                    </span>
                  )}
                </div>

                <h1 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl md:text-3xl lg:text-[2rem] lg:leading-tight">
                  Sprint Reports
                </h1>
                <p className="mt-1.5 text-sm font-medium text-muted-foreground sm:text-base">
                  Velocity is the average of points completed in each finished sprint — not all-time done points.
                </p>

                <div className="mt-4 flex flex-wrap gap-2 lg:mt-5">
                  <span className="inline-flex items-center gap-2 rounded-full border border-border/40 bg-muted/30 px-3 py-2 text-sm font-semibold text-muted-foreground">
                    <CheckCircle2 className="size-3.5 text-emerald-600" />
                    <span className="tabular-nums text-foreground">{stats?.completedSprints ?? 0}</span>
                    completed sprints
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-full border border-border/40 bg-muted/30 px-3 py-2 text-sm font-semibold text-muted-foreground">
                    <Target className="size-3.5 text-primary" />
                    <span className="tabular-nums text-foreground">
                      {stats?.sampleCompletedPoints ?? 0}
                    </span>
                    pts in velocity sample
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-2 text-sm font-semibold text-violet-600">
                    <TrendingUp className="size-3.5" />
                    <span className="tabular-nums">{velocityLabel}</span>
                    avg velocity
                  </span>
                </div>
              </div>

              <div className="flex w-full shrink-0 flex-col gap-2 md:flex-row md:items-center md:justify-between md:gap-3 lg:w-auto lg:justify-start">
              <div className="flex w-full items-center gap-3 rounded-lg border border-border/40 bg-muted/30 px-4 py-3 sm:px-5 sm:py-4 lg:w-auto">
                  <div className="flex size-12 items-center justify-center rounded-lg border border-primary/20 bg-primary/10">
                    <BarChart3 className="size-6 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-muted-foreground">Sprint history</p>
                    <p className="text-2xl font-extrabold tabular-nums text-foreground">
                      {sortedSprints.length}
                    </p>
                  </div>
                </div>
                <Select value={projectFilterId} onValueChange={setProjectFilterId}>
                  <SelectTrigger className="h-11 w-full border-border/60 bg-muted/30 md:w-[min(100%,280px)] lg:w-[220px]">
                    <Briefcase className="mr-2 size-4 shrink-0 text-muted-foreground" />
                    <SelectValue placeholder="All projects" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All projects</SelectItem>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 w-full gap-2 border-border/60 bg-muted/30 font-bold md:w-auto lg:w-auto"
                  disabled={exporting}
                  onClick={() => void exportCsv()}
                >
                  {exporting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Download className="size-4" />
                  )}
                  Export CSV
                </Button> 
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
          >
            <MetricsMobilePills
              className="md:hidden"
              title="Velocity pulse"
              metrics={velocityMetrics}
            />
            <MetricsStrip
              className="hidden md:block"
              title="Velocity pulse"
              metrics={velocityMetrics}
            />
          </motion.div>

          {forecast && forecast.sampleSize > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.06 }}
              className="ui-panel"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-violet-500/40 via-primary/20 to-transparent" />
              <div className="relative border-b border-border/30 px-4 py-3 sm:px-5 sm:py-4 md:px-6 md:py-5">
                <p className="text-sm font-semibold text-muted-foreground">Monte Carlo forecast</p>
                <h2 className="text-xl font-extrabold tracking-tight text-foreground">
                  Delivery forecast
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {forecast.remainingPoints} remaining pts · n={forecast.sampleSize} completed
                  sprints · {forecast.sprintLengthDays}d sprint length
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-3 md:p-6">
                {(
                  [
                    ["P50", forecast.p50Days, forecast.p50Sprints],
                    ["P85", forecast.p85Days, forecast.p85Sprints],
                    ["P95", forecast.p95Days, forecast.p95Sprints],
                  ] as const
                ).map(([label, days, sprintsCount]) => (
                  <div
                    key={label}
                    className="rounded-lg border border-border/40 bg-muted/20 px-4 py-4"
                  >
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      {label}
                    </p>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums text-foreground">
                      {days == null ? "—" : `${days}d`}
                    </p>
                    <p className="text-sm font-medium text-muted-foreground">
                      {sprintsCount == null ? "—" : `${sprintsCount} sprint${sprintsCount === 1 ? "" : "s"}`}
                    </p>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {escapedDefects && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.07 }}
              className="ui-panel"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-rose-500/40 via-amber-500/20 to-transparent" />
              <div className="relative flex flex-col gap-3 border-b border-border/30 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between md:px-6 md:py-5">
                <div>
                  <p className="text-sm font-semibold text-muted-foreground">QA / compliance</p>
                  <h2 className="text-xl font-extrabold tracking-tight text-foreground">
                    Escaped defects
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Bugs opened within {escapedDefects.windowDays}d after sprint complete · last{" "}
                    {escapedDefects.sprintSample} sprints
                  </p>
                </div>
                <span className="inline-flex items-center gap-2 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm font-bold text-rose-600">
                  <Bug className="size-4" />
                  <span className="tabular-nums">{escapedDefects.count}</span>
                </span>
              </div>
              {escapedDefects.items.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground md:px-6">
                  No escaped defects detected in the sample window.
                </p>
              ) : (
                <ul className="divide-y divide-border/30">
                  {escapedDefects.items.slice(0, 8).map((item) => (
                    <li
                      key={`${item.bugId}-${item.relatedSprintId}`}
                      className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between md:px-6"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-foreground">{item.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.relatedSprintName} · +{item.daysAfterComplete}d after complete
                        </p>
                      </div>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {format(new Date(item.detectedAt), "MMM d, yyyy")}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </motion.div>
          )}

          {activeSprint && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="ui-panel p-4 md:p-6"
            >
              <p className="text-sm font-semibold text-muted-foreground">Active sprint burnup</p>
              <h2 className="mb-3 text-xl font-extrabold text-foreground">{activeSprint.name}</h2>
              <SprintBurnupChart sprintId={activeSprint.id} />
            </motion.div>
          )}

          {!stats?.predictability?.empty && (stats?.predictability?.series.length ?? 0) > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
              className="ui-panel"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-emerald-500/40 via-amber-500/20 to-transparent" />
              <div className="relative border-b border-border/30 px-4 py-3 sm:px-5 sm:py-4 md:px-6 md:py-5">
                <p className="text-sm font-semibold text-muted-foreground">Delivery quality</p>
                <h2 className="text-xl font-extrabold tracking-tight text-foreground">
                  Predictability & carry-over
                </h2>
              </div>
              <div className="divide-y divide-border/30">
                {stats!.predictability!.series.map((row) => {
                  const sprint = scopedSprints.find((s) => s.id === row.sprintId);
                  return (
                    <div
                      key={row.sprintId}
                      className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between md:px-6"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-foreground">
                          {sprint?.name || row.sprintId.slice(-6)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {row.completedPoints}/{row.committedPoints} pts done
                          {row.usedSnapshot ? " · snapshot" : " · live"}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-sm font-bold tabular-nums sm:gap-4">
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {row.predictabilityPercent == null
                            ? "—"
                            : `${row.predictabilityPercent}% pred.`}
                        </span>
                        <span className="text-amber-700 dark:text-amber-400">
                          {row.carryOverRatePercent == null
                            ? "—"
                            : `${row.carryOverRatePercent}% carry`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="ui-panel"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-transparent" />

            <div className="relative flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between md:px-6 md:py-5">
              <div>
                <p className="text-sm font-semibold text-muted-foreground">Historical delivery</p>
                <h2 className="text-xl font-extrabold tracking-tight text-foreground">Sprint history</h2>
              </div>
              <span className="rounded-lg border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-bold tabular-nums text-primary">
                {sortedSprints.length}
              </span>
            </div>

            <Accordion type="single" collapsible className="w-full">
              {sortedSprints.length === 0 ? (
                <div className="px-4 py-12 text-center text-sm font-medium text-muted-foreground md:px-6">
                  No sprints yet. Create and complete sprints to build velocity history.
                </div>
              ) : (
                sortedSprints.map((sprint) => {
                  const sprintTasks = scopedTasks.filter((t) => t.sprintId === sprint.id);
                  const sprintPoints = sprintCommittedPoints(sprint, scopedTasks);
                  const sprintCompletedPts = sprintCompletedPoints(sprint, scopedTasks);
                  const completionPercentage =
                    sprintPoints > 0 ? Math.round((sprintCompletedPts / sprintPoints) * 100) : 0;
                  const usedSnapshot = sprint.metrics?.completedPoints != null;

                  return (
                    <AccordionItem
                      key={sprint.id}
                      value={sprint.id}
                      className="border-b border-border/30 transition-colors last:border-0 hover:bg-muted/20"
                    >
                      <AccordionTrigger className="group px-4 py-4 hover:no-underline md:px-6 md:py-5">
                        <div className="flex w-full flex-col gap-3 pr-2 text-left md:flex-row md:items-center md:justify-between md:pr-4">
                          <div className="flex min-w-0 items-start gap-3 md:items-center md:gap-4">
                            <div
                              className={cn(
                                "flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors md:size-11",
                                sprint.status === "ACTIVE"
                                  ? "bg-primary/10 text-primary"
                                  : sprint.status === "COMPLETED"
                                    ? "bg-emerald-500/10 text-emerald-500"
                                    : "bg-muted text-muted-foreground"
                              )}
                            >
                              <Target size={20} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-extrabold text-foreground">{sprint.name}</span>
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "h-6 border-0 px-2.5 text-sm font-bold uppercase",
                                    sprint.status === "ACTIVE"
                                      ? "bg-primary text-primary-foreground"
                                      : sprint.status === "COMPLETED"
                                        ? "bg-emerald-500/10 text-emerald-600"
                                        : "bg-muted text-muted-foreground"
                                  )}
                                >
                                  {sprint.status}
                                </Badge>
                                {usedSnapshot && (
                                  <Badge
                                    variant="outline"
                                    className="h-6 border-0 bg-muted px-2.5 text-sm font-semibold text-muted-foreground"
                                  >
                                    Snapshot
                                  </Badge>
                                )}
                              </div>
                              <div className="mt-1.5 flex flex-col gap-1.5 text-sm font-medium text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                                <span className="flex items-center gap-1.5">
                                  <Calendar size={14} className="shrink-0" />
                                  <span className="min-w-0">
                                    {sprint.startDate
                                      ? new Date(sprint.startDate).toLocaleDateString()
                                      : "No Date"}{" "}
                                    –{" "}
                                    {sprint.endDate
                                      ? new Date(sprint.endDate).toLocaleDateString()
                                      : "No Date"}
                                  </span>
                                </span>
                                <span className="hidden size-1 rounded-full bg-border sm:inline-block" />
                                <span className="flex items-center gap-1.5">
                                  <Users size={14} className="shrink-0" />
                                  {usedSnapshot
                                    ? `${sprint.metrics?.carryOverCount ?? 0} carried · ${sprintCompletedPts} pts done`
                                    : `${sprintTasks.length} Issues`}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="w-full space-y-2 md:hidden">
                            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                              <span>Progress</span>
                              <span className="tabular-nums text-foreground">{completionPercentage}%</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-lg bg-muted/60">
                              <div
                                className={cn(
                                  "h-full rounded-lg transition-all duration-1000",
                                  completionPercentage === 100
                                    ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.3)]"
                                    : "bg-primary shadow-[0_0_8px_rgba(2,86,255,0.25)]"
                                )}
                                style={{ width: `${completionPercentage}%` }}
                              />
                            </div>
                            <p className="text-xs font-extrabold tabular-nums text-foreground">
                              {sprintCompletedPts} / {sprintPoints}{" "}
                              <span className="font-medium text-muted-foreground">pts</span>
                            </p>
                          </div>

                          <div className="hidden shrink-0 items-center gap-6 md:flex lg:gap-8">
                            <div className="w-36">
                              <div className="mb-2 flex items-center justify-between text-sm font-semibold text-muted-foreground">
                                <span>Progress</span>
                                <span className="tabular-nums text-foreground">{completionPercentage}%</span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-lg bg-muted/60">
                                <div
                                  className={cn(
                                    "h-full rounded-lg transition-all duration-1000",
                                    completionPercentage === 100
                                      ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.3)]"
                                      : "bg-primary shadow-[0_0_8px_rgba(2,86,255,0.25)]"
                                  )}
                                  style={{ width: `${completionPercentage}%` }}
                                />
                              </div>
                            </div>
                            <div className="min-w-[88px] text-right">
                              <div className="mb-1 text-sm font-semibold text-muted-foreground">Score</div>
                              <div className="text-sm font-extrabold tabular-nums text-foreground">
                                {sprintCompletedPts} / {sprintPoints}{" "}
                                <span className="text-sm font-medium text-muted-foreground">pts</span>
                              </div>
                            </div>
                            <ChevronRight className="size-5 text-muted-foreground/40 transition-transform group-data-[state=open]:rotate-90" />
                          </div>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="animate-in px-4 pb-5 fade-in slide-in-from-top-2 duration-300 md:px-6 md:pb-6">
                        <div className="border-t border-border/30 pt-4">
                          {sprintTasks.length === 0 ? (
                            <div className="rounded-lg border border-dashed border-border/50 bg-muted/20 py-12 text-center">
                              <p className="text-sm font-medium italic text-muted-foreground">
                                {usedSnapshot
                                  ? `Snapshot: ${sprintCompletedPts}/${sprintPoints} pts completed` +
                                    (sprint.metrics?.carryOverCount
                                      ? ` · ${sprint.metrics.carryOverCount} task(s) / ${sprint.metrics.carryOverPoints ?? 0} pts carried over.`
                                      : " (tasks may have moved after complete).")
                                  : "No tasks recorded for this sprint."}
                              </p>
                            </div>
                          ) : (
                            <div className="overflow-hidden rounded-lg border border-border/30 divide-y divide-border/30">
                              {sprintTasks.map((task) => (
                                <BacklogTaskItem key={task.id} task={task} />
                              ))}
                            </div>
                          )}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  );
                })
              )}
            </Accordion>
          </motion.div>
        </div>
      </div>
    </MainLayout>
  );
}
