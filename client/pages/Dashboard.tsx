import { useEffect, useState, useMemo } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import {
  Plus,
  Download,
  CheckSquare2,
  Target,
  Activity,
  Video,
  Bug,
  ArrowRight,
  Sparkles,
  CalendarDays,
} from "lucide-react";
import { motion } from "framer-motion";
import { MetricsStrip } from "@/components/dashboard/MetricsStrip";
import { SprintBurndownChart } from "@/components/dashboard/SprintBurndownChart";
import { IssueBreakdownChart } from "@/components/dashboard/IssueBreakdownChart";
import { TaskList } from "@/components/dashboard/TaskList";
import { ActivityTimeline } from "@/components/dashboard/ActivityTimeline";
import ProjectScheduleCalendar from "@/components/dashboard/ProjectScheduleCalendar";
import { useAuth } from "@/hooks/useAuth";
import { useTasks, useSprints } from "@/hooks/useTasks";
import { authFetch } from "@/lib/api";
import { format, isSameDay } from "date-fns";
import { useNavigate } from "react-router-dom";
import { useProfile } from "@/hooks/useProfile";
import {
  useOnboarding,
  shouldShowContinueSetup,
  useUpdateOnboarding,
} from "@/hooks/useOnboarding";
import { useOnboardingWizard } from "@/contexts/OnboardingContext";
import { usePlanFeatures } from "@/hooks/usePlanFeatures";
import { EmptyState } from "@/components/shared/EmptyState";
import { isAssignedToUser } from "@shared/assignees";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { isReadOnly } = usePlanFeatures();
  const { data: onboarding } = useOnboarding();
  const updateOnboarding = useUpdateOnboarding();
  const { openWizard } = useOnboardingWizard();
  const showContinueSetup = shouldShowContinueSetup(onboarding, isReadOnly);
  const { data: tasks = [], isLoading: tasksLoading } = useTasks();
  const { data: sprints = [], isLoading: sprintsLoading } = useSprints();
  const [meetings, setMeetings] = useState<any[]>([]);
  const [burndownData, setBurndownData] = useState<any[]>([]);
  const [burndownMeta, setBurndownMeta] = useState<{
    caption?: string;
    initialPoints?: number;
    currentRemaining?: number | null;
  }>({});

  const activeSprint = useMemo(() => sprints.find((s) => s.status === "ACTIVE"), [sprints]);
  const [recentActivities, setRecentActivities] = useState<any[]>([]);
  const { profile } = useProfile();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [meetingsRes, activityRes] = await Promise.all([
          authFetch("/api/meetings"),
          authFetch("/api/tasks/activity"),
        ]);

        const [meetingsData, activityData] = await Promise.all([
          meetingsRes.json(),
          activityRes.json(),
        ]);

        setMeetings(meetingsData.meetings || []);

        if (activityData.activity) {
          setRecentActivities(
            activityData.activity.map((a: any) => ({
              id: a.id,
              user: {
                name: a.userName,
                avatar: a.userAvatarUrl,
                initials: a.userName
                  .split(" ")
                  .map((n: string) => n[0])
                  .join("")
                  .toUpperCase(),
              },
              action: a.action,
              target: a.target,
              time: format(new Date(a.time), "h:mm a"),
            }))
          );
        }

        if (activeSprint) {
          const burndownRes = await authFetch(`/api/sprints/${activeSprint.id}/burndown`);
          const bData = await burndownRes.json();
          if (bData.days) {
            setBurndownData(
              bData.days.map((d: any) => ({
                day: format(new Date(d.date), "EEE"),
                actual: d.remainingPoints,
                ideal: Math.round(d.idealPoints),
              }))
            );
            setBurndownMeta({
              caption: bData.caption,
              initialPoints: bData.initialPoints,
              currentRemaining: bData.currentRemaining,
            });
          }
        } else {
          setBurndownData([]);
          setBurndownMeta({});
        }
      } catch (error) {
        console.error("Failed to fetch dashboard data:", error);
      }
    };
    fetchData();
  }, [activeSprint]);

  const openTasksCount = useMemo(() => tasks.filter((t) => t.status !== "done").length, [tasks]);

  const activeSprintTasks = useMemo(
    () => tasks.filter((t) => t.sprintId === activeSprint?.id),
    [tasks, activeSprint]
  );

  const storyPointsTotal = useMemo(
    () => activeSprintTasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0),
    [activeSprintTasks]
  );

  const activeSprintsCount = useMemo(() => sprints.filter((s) => s.status === "ACTIVE").length, [sprints]);

  const meetingsToday = useMemo(() => {
    const today = new Date();
    return meetings.filter((m) => isSameDay(new Date(m.startTime), today));
  }, [meetings]);

  const breakdownData = useMemo(() => {
    const counts = {
      todo: activeSprintTasks.filter((t) => t.status === "todo").length,
      "in-progress": activeSprintTasks.filter((t) => t.status === "in-progress").length,
      review: activeSprintTasks.filter((t) => t.status === "review").length,
      done: activeSprintTasks.filter((t) => t.status === "done").length,
    };
    return [
      { name: "To do", value: counts.todo, color: "#94A3B8" },
      { name: "In progress", value: counts["in-progress"], color: "#0195FF" },
      { name: "In review", value: counts.review, color: "#F59E0B" },
      { name: "Done", value: counts.done, color: "#10B981" },
    ];
  }, [activeSprintTasks]);

  const myTasks = useMemo(() => {
    return tasks
      .filter((t) => isAssignedToUser(t.assignees, user?.id))
      .slice(0, 4)
      .map((t) => ({
        id: t.id,
        title: t.title,
        code: t.id.substring(t.id.length - 6).toUpperCase(),
        priority: (t.priority.charAt(0).toUpperCase() + t.priority.slice(1)) as
          | "High"
          | "Medium"
          | "Low"
          | "Critical",
        dueDate: t.dueDate ? format(new Date(t.dueDate), "MMM d") : "No date",
        status: (t.status === "in-progress"
          ? "In Progress"
          : t.status === "todo"
            ? "To Do"
            : t.status === "review"
              ? "In Review"
              : "Done") as "In Progress" | "To Do" | "In Review" | "Done",
        icon:
          t.type === "bug" ? (
            <Bug className="size-5 text-destructive" />
          ) : (
            <CheckSquare2 className="size-5 text-primary" />
          ),
      }));
  }, [tasks, user]);

  const formatLocalTime = () => {
    try {
      return new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
        timeZone: profile.timezone || undefined,
      }).format(new Date());
    } catch {
      return new Date().toLocaleTimeString();
    }
  };

  const isLoading = tasksLoading || sprintsLoading;
  const firstName = user?.firstName || "there";
  const isWorkspaceEmpty = tasks.length === 0 && sprints.length === 0;
  const showSetupGuide =
    Boolean(onboarding?.isOwner && !onboarding.completed && !isReadOnly);

  const handleContinueSetup = async () => {
    await updateOnboarding.mutateAsync({ resume: true });
    openWizard();
  };

  if (isLoading) {
    return (
      <MainLayout>
        <div className="flex min-h-[400px] items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div className="size-10 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
            <p className="text-sm font-medium text-muted-foreground">Loading workspace...</p>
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
          {showContinueSetup && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-5 flex flex-col gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-semibold text-foreground">Finish setting up your workspace</p>
                <p className="text-sm text-muted-foreground">
                  Complete backlog → sprint → board setup to get your team started.
                </p>
              </div>
              <Button onClick={handleContinueSetup} className="shrink-0 gap-2">
                Continue setup
                <ArrowRight className="size-4" />
              </Button>
            </motion.div>
          )}

          {/* Editorial header */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/50 via-primary/15 to-violet-500/30" />
            <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-lg bg-primary/[0.06] blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 left-1/3 size-40 rounded-lg bg-violet-500/[0.04] blur-3xl" />

            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 flex-1">
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  {activeSprint && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-sm font-semibold text-emerald-600">
                      <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                      Sprint active
                    </span>
                  )}
                </div>
               {/* Current Route */}
               <h1 className="text-xl font-extrabold tracking-tight text-foreground lg:text-3xl">Dashboard</h1>

                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span className="hidden sm:inline">Welcome back, {firstName}! Here's what's happening today</span>
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-border/40 bg-muted/30 px-3 py-2 text-sm font-semibold text-muted-foreground">
                    <CheckSquare2 className="size-3.5 text-primary" />
                    <span className="tabular-nums text-foreground">{openTasksCount}</span>
                    open tasks
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-full border border-border/40 bg-muted/30 px-3 py-2 text-sm font-semibold text-muted-foreground">
                    <Video className="size-3.5 text-violet-600" />
                    <span className="tabular-nums text-foreground">{meetingsToday.length}</span>
                    meetings today
                  </span>
                  {!activeSprint && (
                    <span className="inline-flex items-center rounded-lg border border-dashed border-border/50 bg-muted/20 px-3 py-2 text-sm font-medium text-muted-foreground">
                      No active sprint — plan your next cycle
                    </span>
                  )}
                </div>
              </div>

              <div className="flex w-full shrink-0 flex-col gap-2 md:flex-row md:items-center md:justify-between md:gap-3 lg:w-auto lg:flex-col lg:justify-start xl:flex-row">
                <Button
                  variant="outline"
                  className="h-11 w-full border-border/60 bg-background/80 px-5 text-sm font-semibold shadow-sm backdrop-blur-sm hover:bg-muted hover:text-primary md:w-auto"
                >
                  <Download className="mr-2 size-4" />
                  Export Report
                </Button>
                <Button
                  onClick={() => navigate("/tasks")}
                  className="h-11 w-full gap-2 bg-primary px-5 text-sm font-bold text-primary-foreground dark:text-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 md:w-auto"
                >
                  <Plus className="size-4" />
                  Create Task
                  <ArrowRight className="size-3.5 opacity-70" />
                </Button>
              </div>
            </div>
          </motion.div>

          {isWorkspaceEmpty ? (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
            >
              <EmptyState
                icon={Sparkles}
                title="Welcome to your workspace"
                description="Create a project, plan work in the backlog, or run the setup guide to get your team moving on day one."
                minHeight="min-h-[22rem]"
                actions={[
                  ...(showSetupGuide
                    ? [
                        {
                          label: showContinueSetup ? "Continue setup" : "Run setup guide",
                          onClick: showContinueSetup ? handleContinueSetup : openWizard,
                        },
                      ]
                    : []),
                  { label: "Create project", to: "/projects" },
                  { label: "Plan in backlog", to: "/backlog", variant: "outline" as const },
                ]}
              />
            </motion.div>
          ) : (
            <>
          {/* Metrics strip */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
          >
            <MetricsStrip
              metrics={[
                {
                  label: "Open tasks",
                  value: openTasksCount,
                  icon: CheckSquare2,
                  accent: "primary",
                  hint: `${tasks.length - openTasksCount} completed`,
                },
                {
                  label: "Story points",
                  value: storyPointsTotal,
                  icon: Target,
                  accent: "violet",
                  hint: activeSprint?.name || "No active sprint",
                },
                {
                  label: "Active sprints",
                  value: activeSprintsCount,
                  icon: Activity,
                  accent: "emerald",
                  hint: activeSprint ? "On track" : "None running",
                },
                {
                  label: "Meetings today",
                  value: meetingsToday.length,
                  icon: Video,
                  accent: "amber",
                  hint: `${meetings.length} total scheduled`,
                },
              ]}
            />
          </motion.div>

          {/* Calendar */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
          >
            <ProjectScheduleCalendar meetings={meetings} tasks={tasks} sprints={sprints} />
          </motion.div>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <motion.div
              className="xl:col-span-7"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <SprintBurndownChart
                data={
                  burndownData.length > 0
                    ? burndownData
                    : [
                      { day: "Mon", actual: 0, ideal: 0 },
                      { day: "Sun", actual: 0, ideal: 0 },
                    ]
                }
                sprintName={activeSprint?.name || "No active sprint"}
                daysLeft={
                  activeSprint?.endDate
                    ? Math.ceil(
                      (new Date(activeSprint.endDate).getTime() - Date.now()) / (1000 * 3600 * 24)
                    )
                    : 0
                }
                caption={burndownMeta.caption}
                stats={{
                  completed: `${Math.max(
                    0,
                    (burndownMeta.initialPoints ?? storyPointsTotal) -
                      (burndownMeta.currentRemaining ??
                        activeSprintTasks
                          .filter((t) => t.status !== "done")
                          .reduce((s, t) => s + (t.storyPoints || 0), 0))
                  )} pts`,
                  remaining: `${
                    burndownMeta.currentRemaining ??
                    activeSprintTasks
                      .filter((t) => t.status !== "done")
                      .reduce((s, t) => s + (t.storyPoints || 0), 0)
                  } pts`,
                  scopeChange: `${burndownMeta.initialPoints ?? storyPointsTotal} pts`,
                }}
              />
            </motion.div>

            <motion.div
              className="xl:col-span-5"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
            >
              <IssueBreakdownChart data={breakdownData} totalIssues={activeSprintTasks.length} />
            </motion.div>
          </div>

          {/* Tasks & activity */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <motion.div
              className="xl:col-span-8"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <TaskList tasks={myTasks} />
            </motion.div>

            <motion.div
              className="xl:col-span-4"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45 }}
            >
              <ActivityTimeline activities={recentActivities} />
            </motion.div>
          </div>
            </>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
