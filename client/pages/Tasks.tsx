import React, { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { TaskBoard } from "@/components/tasks/TaskBoard";
import { TaskForm } from "@/components/tasks/TaskForm";
import { TaskDetailDialog } from "@/components/tasks/TaskDetailDialog";
import { Task } from "@/components/tasks/TaskCard";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  useTasks,
  useTask,
  useCreateTask,
  useUpdateTask,
  useDeleteTask,
  useSprints,
  useTaskSprintRealtime,
  Sprint,
} from "@/hooks/useTasks";
import {
  Plus,
  Search,
  ChevronDown,
  Bug,
  CheckSquare,
  FileText,
  X,
  Kanban,
  Loader2,
  ArrowRight,
  Briefcase,
  Bookmark,
  Users,
} from "lucide-react";
import { motion } from "framer-motion";
import { SprintCompletionModal } from "@/components/tasks/SprintCompletionModal";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/useAuth";
import { usePlanFeatures } from "@/hooks/usePlanFeatures";
import {
  useOnboarding,
  useUpdateOnboarding,
} from "@/hooks/useOnboarding";
import { useOnboardingWizard } from "@/contexts/OnboardingContext";
import { EmptyState } from "@/components/shared/EmptyState";
import { useTeamMembers } from "@/hooks/useTeam";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useProjects } from "@/hooks/useProjects";
import { useTeams } from "@/hooks/useTeams";
import { isAssignedToUser } from "@shared/assignees";
import { sprintMatchesProjectFilter } from "@shared/sprintProject";
import { taskHasAnyLabel } from "@shared/taskLabels";
import { TaskLabelPicker } from "@/components/tasks/TaskLabelPicker";
import { AgileBoardSettingsButton } from "@/components/tasks/AgileBoardSettingsButton";
import {
  deleteSavedFilter,
  loadSavedFilters,
  upsertSavedFilter,
  type SavedTaskFilter,
} from "@/lib/savedTaskFilters";

export default function Tasks() {
  const [searchParams, setSearchParams] = useSearchParams();
  const projectFilterId = searchParams.get("projectId");
  const teamFilterId = searchParams.get("teamId");
  const { canCompleteSprint, isReadOnly } = usePlanFeatures();
  const { data: onboarding } = useOnboarding();
  const updateOnboarding = useUpdateOnboarding();
  const { openWizard } = useOnboardingWizard();
  const [formOpen, setFormOpen] = useState(false);
  const [defaultProjectId, setDefaultProjectId] = useState<string | null>(null);
  const [defaultTeamId, setDefaultTeamId] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | undefined>();
  const [detailOpen, setDetailOpen] = useState(false);
  const [taskForDetail, setTaskForDetail] = useState<Task | undefined>();
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"board" | "list">("board");
  const { toast } = useToast();
  const { user } = useAuth();
  const { data: teamMembers } = useTeamMembers(user?.id);

  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([]);
  const [onlyMyIssues, setOnlyMyIssues] = useState(false);
  const [recentlyUpdated, setRecentlyUpdated] = useState(false);
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>([]);
  const [completingSprint, setCompletingSprint] = useState<Sprint | null>(null);
  const [savedFilters, setSavedFilters] = useState<SavedTaskFilter[]>(() =>
    loadSavedFilters(user?.organizationId)
  );

  useEffect(() => {
    setSavedFilters(loadSavedFilters(user?.organizationId));
  }, [user?.organizationId]);

  useTaskSprintRealtime();

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setFormOpen(true);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("new");
          return next;
        },
        { replace: true }
      );
    }
  }, [searchParams, setSearchParams]);

  const tasksQuery = useTasks();
  const sprintsQuery = useSprints();
  const { data: projects = [] } = useProjects();
  const { data: teams = [] } = useTeams();
  const projectFilter = useMemo(
    () => (projectFilterId ? projects.find((p) => p.id === projectFilterId) : undefined),
    [projectFilterId, projects]
  );
  const teamFilter = useMemo(
    () => (teamFilterId ? teams.find((t) => t.id === teamFilterId) : undefined),
    [teamFilterId, teams]
  );
  const taskDetailQuery = useTask(detailOpen && taskForDetail ? taskForDetail.id : undefined, detailOpen);
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const tasks = tasksQuery.data ?? [];
  const sprints = sprintsQuery.data ?? [];
  const isLoading = tasksQuery.isLoading || sprintsQuery.isLoading;
  const detailTask = taskDetailQuery.data ?? taskForDetail;

  const currentSprintId = useMemo(() => {
    const scoped = sprints.filter((s) => sprintMatchesProjectFilter(s, projectFilterId));
    return scoped.find((s) => s.status === "ACTIVE")?.id ?? "none";
  }, [sprints, projectFilterId]);

  React.useEffect(() => {
    const sprintLabel =
      currentSprintId === "none"
        ? "No active sprint"
        : (sprints.find((s) => s.id === currentSprintId)?.name ?? currentSprintId);
    const assigneeLabels = selectedAssignees.length
      ? selectedAssignees
          .map((id) => {
            const m = teamMembers?.find((m) => m.id === id);
            return m ? `${m.firstName} ${m.lastName}` : id;
          })
          .join(", ")
      : null;
    const active = [
      searchQuery && { filter: "Search", value: searchQuery },
      assigneeLabels && { filter: "Assignee(s)", value: assigneeLabels },
      onlyMyIssues && { filter: "Only my issues", value: true },
      recentlyUpdated && { filter: "Recently updated", value: "last 24 hours" },
      selectedType && { filter: "Type", value: selectedType },
      selectedLabelIds.length > 0 && {
        filter: "Labels",
        value: `${selectedLabelIds.length} selected`,
      },
      { filter: "Sprint (always on)", value: sprintLabel },
    ].filter(Boolean);
    console.log("[Tasks] Active filters:", active);
  }, [
    searchQuery,
    selectedAssignees,
    onlyMyIssues,
    recentlyUpdated,
    selectedType,
    selectedLabelIds,
    currentSprintId,
    sprints,
    tasks,
    teamMembers,
  ]);

  const handleCreateTask = () => {
    setSelectedTask(undefined);
    setFormOpen(true);
  };

  const handleEditTask = (task: Task) => {
    setSelectedTask(task);
    setFormOpen(true);
  };

  const handleViewTask = (task: Task) => {
    setTaskForDetail(task);
    setDetailOpen(true);
  };

  useEffect(() => {
    const taskId = searchParams.get("task");
    if (!taskId || tasks.length === 0) return;
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    setTaskForDetail(task);
    setDetailOpen(true);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("task");
        return next;
      },
      { replace: true }
    );
  }, [searchParams, setSearchParams, tasks]);

  useEffect(() => {
    const shouldCreate = searchParams.get("create") === "1";
    if (!shouldCreate) return;

    const projectId = searchParams.get("projectId");
    const teamId = searchParams.get("teamId");
    setSelectedTask(undefined);
    setDefaultProjectId(projectId);
    setDefaultTeamId(teamId);
    setFormOpen(true);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("create");
        return next;
      },
      { replace: true }
    );
  }, [searchParams, setSearchParams]);

  const handleDeleteTask = async (taskId: string) => {
    try {
      await deleteTask.mutateAsync(taskId);
      toast({
        title: "Success",
        description: "Task deleted successfully",
      });
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to delete task",
      });
    }
  };

  const handleSaveTask = async (taskData: Omit<Task, "id">) => {
    try {
      if (selectedTask) {
        await updateTask.mutateAsync({ id: selectedTask.id, ...taskData });
        toast({
          title: "Success",
          description: "Task updated successfully",
        });
      } else {
        await createTask.mutateAsync(taskData);
        toast({
          title: "Success",
          description: "Task created successfully",
        });
        setSelectedAssignees([]);
        setSearchQuery("");
      }
      setFormOpen(false);
      setSelectedTask(undefined);
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to save task",
      });
    }
  };

  const filteredTasks = useMemo(() => {
    const recentCutoffMs = Date.now() - 24 * 60 * 60 * 1000;

    return tasks.filter((task) => {
      if (projectFilterId && task.projectId !== projectFilterId) {
        return false;
      }
      if (teamFilterId && task.teamId !== teamFilterId) {
        return false;
      }
      if (
        searchQuery &&
        !task.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !task.description.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      if (selectedAssignees.length > 0) {
        const taskAssignees = task.assignees || [];
        if (!selectedAssignees.some((id) => taskAssignees.includes(id))) {
          return false;
        }
      }
      if (onlyMyIssues) {
        if (!isAssignedToUser(task.assignees, user?.id)) return false;
      }
      if (recentlyUpdated) {
        const stamp = task.updatedAt || task.createdAt;
        if (!stamp) return false;
        const ts = new Date(stamp).getTime();
        if (Number.isNaN(ts) || ts < recentCutoffMs) return false;
      }
      if (selectedType && task.type !== selectedType) {
        return false;
      }
      if (!taskHasAnyLabel(task.labels, selectedLabelIds)) {
        return false;
      }
      if (projectFilterId || teamFilterId) {
        return true;
      }
      if (currentSprintId === "none") return false;
      if (task.sprintId !== currentSprintId) return false;
      return true;
    });
  }, [
    tasks,
    projectFilterId,
    teamFilterId,
    searchQuery,
    selectedAssignees,
    onlyMyIssues,
    recentlyUpdated,
    selectedType,
    selectedLabelIds,
    currentSprintId,
    user,
  ]);

  const taskStats = useMemo(() => {
    const filtered = tasks.filter((t) => {
      if (projectFilterId) return t.projectId === projectFilterId;
      if (teamFilterId) return t.teamId === teamFilterId;
      if (currentSprintId === "none") return false;
      return t.sprintId === currentSprintId;
    });
    return {
      total: filtered.length,
      todo: filtered.filter((t) => t.status === "todo").length,
      inProgress: filtered.filter((t) => t.status === "in-progress" || t.status === "review").length,
      done: filtered.filter((t) => t.status === "done").length,
    };
  }, [tasks, currentSprintId, projectFilterId, teamFilterId]);

  const hasActiveFilters =
    searchQuery ||
    selectedAssignees.length > 0 ||
    onlyMyIssues ||
    recentlyUpdated ||
    selectedType ||
    selectedLabelIds.length > 0 ||
    !!projectFilterId ||
    !!teamFilterId;

  const clearAllFilters = () => {
    setSearchQuery("");
    setSelectedAssignees([]);
    setOnlyMyIssues(false);
    setRecentlyUpdated(false);
    setSelectedType(null);
    setSelectedLabelIds([]);
    if (projectFilterId) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("projectId");
          return next;
        },
        { replace: true }
      );
    }
  };

  const sprintTasks = useMemo(() => {
    if (currentSprintId === "none") return [];
    return tasks.filter((task) => task.sprintId === currentSprintId);
  }, [tasks, currentSprintId]);

  const showTasksEmpty = !isLoading && !hasActiveFilters && sprintTasks.length === 0;
  const showSetupGuide =
    Boolean(onboarding?.isOwner && !onboarding.completed && !isReadOnly);

  const handleRunSetupGuide = async () => {
    if (onboarding?.progress.dismissedAt) {
      await updateOnboarding.mutateAsync({ resume: true });
    }
    openWizard();
  };

  return (
    <MainLayout>
      <div className="ui-shell-page">
        <div className="ui-shell-bg" />

        <div className="ui-shell-inner">

          {/* Filter toolbar */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
          >
            <h1 className="text-xl font-bold max-lg:mb-3 lg:mb-4 lg:text-2xl">Task Board</h1>

            {/* Context + search + primary actions */}
            <div className="relative flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
              <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center">
                {teamFilter ? (
                  <span className="inline-flex max-w-full shrink-0 items-center gap-2 rounded-lg border border-violet-500/25 bg-violet-500/10 px-3 py-2 text-sm font-semibold text-violet-700 dark:text-violet-300">
                    <Users className="size-3.5 shrink-0" />
                    <span className="truncate">Team: {teamFilter.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSearchParams(
                          (prev) => {
                            const next = new URLSearchParams(prev);
                            next.delete("teamId");
                            return next;
                          },
                          { replace: true }
                        )
                      }
                      className="rounded p-0.5 hover:bg-violet-500/15"
                      aria-label="Clear team filter"
                    >
                      <X className="size-3.5" />
                    </button>
                  </span>
                ) : projectFilter ? (
                  <span className="inline-flex max-w-full shrink-0 items-center gap-2 rounded-lg border border-primary/25 bg-primary/10 px-3 py-2 text-sm font-semibold text-primary">
                    <Briefcase className="size-3.5 shrink-0" />
                    <span className="truncate">Project: {projectFilter.title}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSearchParams(
                          (prev) => {
                            const next = new URLSearchParams(prev);
                            next.delete("projectId");
                            return next;
                          },
                          { replace: true }
                        )
                      }
                      className="rounded p-0.5 hover:bg-primary/15"
                      aria-label="Clear project filter"
                    >
                      <X className="size-3.5" />
                    </button>
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 rounded-full border border-border/40 bg-muted/40 px-3 py-2 text-sm font-semibold text-primary">
                    Showing:{" "}
                    {currentSprintId === "none"
                      ? "No active sprint"
                      : (sprints.find((s) => s.id === currentSprintId)?.name ?? "Current sprint")}
                  </span>
                )}

                <div className="group relative w-full min-w-0 flex-1 lg:max-w-md">
                  <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
                  <input
                    type="search"
                    autoComplete="off"
                    placeholder="Search tasks..."
                    className="h-11 w-full rounded-lg border border-border/60 bg-muted/30 pl-10 text-sm text-foreground placeholder:text-muted-foreground transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:items-center sm:justify-between sm:gap-3 lg:w-auto lg:shrink-0 lg:flex-wrap lg:justify-end lg:gap-2">
                <Button
                  onClick={() => {
                    setSelectedTask(undefined);
                    setFormOpen(true);
                  }}
                  className="h-10 w-full gap-2 bg-primary px-4 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 sm:h-11 sm:w-auto lg:h-11 lg:px-5 dark:text-foreground"
                >
                  <Plus className="size-4" />
                  New Task
                  <ArrowRight className="size-3.5 opacity-70" />
                </Button>

                {canCompleteSprint && sprints.some((s) => s.status === "ACTIVE") && (
                  <Button
                    onClick={() => {
                      const sprintToComplete = sprints.find((s) => s.status === "ACTIVE");
                      if (sprintToComplete) {
                        setCompletingSprint(sprintToComplete);
                      }
                    }}
                    variant="outline"
                    className="h-10 w-full border-border/60 bg-background/80 px-4 text-sm font-bold shadow-sm backdrop-blur-sm hover:bg-primary/5 hover:text-foreground text-primary sm:h-11 sm:w-auto lg:h-11 lg:px-5"
                  >
                    <CheckSquare className="mr-1.5 size-4" />
                    Complete Sprint
                  </Button>
                )}
              </div>
            </div>

            {/* Filters */}
            <div className="relative mt-4 flex flex-col gap-3 lg:mt-6 lg:flex-row lg:flex-wrap lg:items-center lg:gap-2">
              <div className="flex flex-wrap items-center gap-2 max-lg:w-full lg:contents">
              <div className="flex items-center -space-x-2">
                {teamMembers?.slice(0, 4).map((member) => (
                  <Avatar
                    key={member.id}
                    tabIndex={-1}
                    className={cn(
                      "size-9 cursor-pointer ring-2 ring-card transition-all hover:ring-primary",
                      selectedAssignees.includes(member.id) && "z-10 scale-110 ring-primary"
                    )}
                    onClick={(e) => {
                      e.preventDefault();
                      setSelectedAssignees((prev) =>
                        prev.includes(member.id)
                          ? prev.filter((a) => a !== member.id)
                          : [...prev, member.id]
                      );
                    }}
                    title={`${member.firstName} ${member.lastName} (${member.email})`}
                  >
                    <AvatarFallback className="bg-muted text-sm font-bold text-muted-foreground">
                      {member.firstName[0]}
                      {member.lastName[0]}
                    </AvatarFallback>
                  </Avatar>
                ))}
                {teamMembers && teamMembers.length > 4 && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        title="Filter by more members"
                        className={cn(
                          "flex size-9 items-center justify-center rounded-full bg-muted text-sm font-bold text-muted-foreground ring-2 ring-card transition-all hover:ring-primary",
                          teamMembers
                            .slice(4)
                            .some((m) => selectedAssignees.includes(m.id)) &&
                            "z-10 scale-110 text-primary ring-primary"
                        )}
                      >
                        +{teamMembers.length - 4}
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-56 border-border/40">
                      {teamMembers.map((member) => (
                        <DropdownMenuCheckboxItem
                          key={member.id}
                          checked={selectedAssignees.includes(member.id)}
                          onCheckedChange={() =>
                            setSelectedAssignees((prev) =>
                              prev.includes(member.id)
                                ? prev.filter((a) => a !== member.id)
                                : [...prev, member.id]
                            )
                          }
                        >
                          <span className="truncate">
                            {member.firstName} {member.lastName}
                          </span>
                        </DropdownMenuCheckboxItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>

              <div className="mx-1 hidden h-6 w-px bg-border/50 lg:block" aria-hidden />

              <div
                role="group"
                aria-label="Quick filters"
                className="flex h-11 w-full items-center gap-1 rounded-lg border border-border/40 bg-muted/30 p-1 lg:inline-flex lg:w-auto"
              >
                <button
                  type="button"
                  className={cn(
                    "inline-flex h-full flex-1 items-center justify-center rounded-md px-3 text-sm font-semibold transition-all lg:flex-none lg:px-3.5",
                    onlyMyIssues
                      ? "bg-card text-primary shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  onClick={() => setOnlyMyIssues(!onlyMyIssues)}
                  aria-pressed={onlyMyIssues}
                >
                  Only my issues
                </button>
                <button
                  type="button"
                  title="Show tasks updated in the last 24 hours"
                  className={cn(
                    "inline-flex h-full flex-1 items-center justify-center rounded-md px-3 text-sm font-semibold transition-all lg:flex-none lg:px-3.5",
                    recentlyUpdated
                      ? "bg-card text-primary shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  onClick={() => setRecentlyUpdated(!recentlyUpdated)}
                  aria-pressed={recentlyUpdated}
                >
                  Recently updated
                </button>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={cn(
                      "flex h-11 items-center gap-1.5 text-sm font-bold hover:bg-muted/50 hover:text-foreground",
                      selectedType ? "bg-primary/10 text-primary" : "text-muted-foreground"
                    )}
                  >
                    {selectedType
                      ? selectedType.charAt(0).toUpperCase() + selectedType.slice(1).replace("-", " ")
                      : "Type"}
                    <ChevronDown size={14} className="text-muted-foreground/60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="border-border/40">
                  <DropdownMenuItem onClick={() => setSelectedType(null)} className="font-bold">
                    All Types
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setSelectedType("story")}>
                    <FileText size={12} className="mr-2 text-emerald-500" /> Story
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setSelectedType("task")}>
                    <CheckSquare size={12} className="mr-2 text-primary" /> Task
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setSelectedType("bug")}>
                    <Bug size={12} className="mr-2 text-destructive" /> Bug
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <TaskLabelPicker
                mode="filter"
                value={selectedLabelIds}
                onChange={setSelectedLabelIds}
              />

              <AgileBoardSettingsButton />

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-11 gap-1.5 text-sm font-bold text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  >
                    <Bookmark size={14} />
                    Views
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56 border-border/40">
                  <DropdownMenuItem
                    onClick={() => {
                      const name = window.prompt("Name this view");
                      if (!name?.trim()) return;
                      const next = upsertSavedFilter(user?.organizationId, {
                        id: `f-${Date.now()}`,
                        name: name.trim(),
                        searchQuery,
                        selectedAssignees,
                        selectedType,
                        selectedLabelIds,
                        onlyMyIssues,
                        recentlyUpdated,
                      });
                      setSavedFilters(next);
                      toast({ title: "View saved", description: name.trim() });
                    }}
                  >
                    Save current filters…
                  </DropdownMenuItem>
                  {savedFilters.length > 0 && (
                    <>
                      <DropdownMenuItem disabled className="text-xs font-bold uppercase opacity-60">
                        Saved
                      </DropdownMenuItem>
                      {savedFilters.map((f) => (
                        <DropdownMenuItem
                          key={f.id}
                          className="flex items-center justify-between gap-2"
                          onClick={() => {
                            setSearchQuery(f.searchQuery || "");
                            setSelectedAssignees(f.selectedAssignees || []);
                            setSelectedType(f.selectedType ?? null);
                            setSelectedLabelIds(f.selectedLabelIds || []);
                            setOnlyMyIssues(Boolean(f.onlyMyIssues));
                            setRecentlyUpdated(Boolean(f.recentlyUpdated));
                          }}
                        >
                          <span className="truncate">{f.name}</span>
                          <button
                            type="button"
                            className="text-[10px] text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSavedFilters(deleteSavedFilter(user?.organizationId, f.id));
                            }}
                          >
                            Delete
                          </button>
                        </DropdownMenuItem>
                      ))}
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>

              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="flex h-11 items-center gap-1.5 bg-destructive/10 text-sm font-bold text-destructive hover:bg-destructive/80 hover:text-foreground"
                  onClick={clearAllFilters}
                >
                  <X size={14} />
                  Clear all filters
                </Button>
              )}
              </div>
            </div>
          </motion.div>

          {/* Board */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px" />

            <div className="relative">
              {isLoading ? (
                <div className="flex flex-1 items-center justify-center py-24">
                  <Loader2 className="size-8 animate-spin text-primary" />
                </div>
              ) : showTasksEmpty ? (
                <EmptyState
                  icon={Kanban}
                  title={currentSprintId === "none" ? "No active sprint yet" : "No tasks in this sprint"}
                  description={
                    currentSprintId === "none"
                      ? "Plan work in the backlog, start a sprint, and your board will fill in here."
                      : "Add your first task or pull sample work from the backlog to see the board in action."
                  }
                  minHeight="min-h-[500px]"
                  actions={[
                    ...(currentSprintId === "none"
                      ? [{ label: "Go to Backlog", to: "/backlog" }]
                      : [
                          {
                            label: "New Task",
                            onClick: () => {
                              setSelectedTask(undefined);
                              setFormOpen(true);
                            },
                          },
                          { label: "Use sample tasks", to: "/backlog", variant: "outline" as const },
                        ]),
                    ...(showSetupGuide
                      ? [
                          {
                            label: "Run setup guide",
                            onClick: handleRunSetupGuide,
                            variant: "outline" as const,
                          },
                        ]
                      : []),
                  ]}
                />
              ) : (
                <div className="min-h-[500px] max-lg:pb-4 lg:min-h-[500px]" data-tour="task-board">
                  <TaskBoard
                    tasks={filteredTasks}
                    hasActiveSprint={currentSprintId !== "none"}
                    onCreateTask={handleCreateTask}
                    onEditTask={handleEditTask}
                    onDeleteTask={handleDeleteTask}
                    onViewTask={handleViewTask}
                  />
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </div>

      <SprintCompletionModal
        isOpen={!!completingSprint}
        onClose={() => setCompletingSprint(null)}
        sprint={completingSprint}
        tasks={tasks.filter((t) => t.sprintId === completingSprint?.id)}
      />

      <TaskForm
        open={formOpen}
        task={selectedTask}
        defaultProjectId={defaultProjectId}
        defaultTeamId={defaultTeamId}
        onClose={() => {
          setFormOpen(false);
          setSelectedTask(undefined);
          setDefaultProjectId(null);
          setDefaultTeamId(null);
        }}
        onSave={handleSaveTask}
      />

      {detailTask && (
        <TaskDetailDialog
          open={detailOpen}
          task={detailTask}
          onClose={() => {
            setDetailOpen(false);
            setTaskForDetail(undefined);
          }}
          onSave={async (updatedTask) => {
            try {
              await updateTask.mutateAsync({
                id: updatedTask.id,
                title: updatedTask.title,
                description: updatedTask.description,
                status: updatedTask.status,
                priority: updatedTask.priority,
                assignees: updatedTask.assignees,
                projectId: updatedTask.projectId,
                teamId: updatedTask.teamId,
                dueDate: updatedTask.dueDate,
                submission: updatedTask.submission,
              });
              setTaskForDetail(undefined);
              toast({
                title: "Success",
                description: "Task updated successfully",
              });
            } catch {
              toast({
                variant: "destructive",
                title: "Error",
                description: "Failed to update task",
              });
            }
          }}
          onDelete={async () => {
            if (detailTask) {
              await handleDeleteTask(detailTask.id);
              setDetailOpen(false);
              setTaskForDetail(undefined);
            }
          }}
        />
      )}
    </MainLayout>
  );
}
