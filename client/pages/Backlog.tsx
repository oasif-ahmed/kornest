import { useState, useMemo, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Plus,
  Search,
  LayoutGrid,
  ChevronDown,
  ChevronRight,
  Zap,
  Bug,
  CheckSquare,
  FileText,
  MoreHorizontal,
  X,
  Layers,
  Sparkles,
  CalendarDays,
  ArrowRight,
  Activity,
  Target,
  Trash2,
  Loader2,
  Inbox,
  Briefcase,
  Bookmark,
} from "lucide-react";
import {
  loadSavedFilters,
  upsertSavedFilter,
  deleteSavedFilter,
  type SavedTaskFilter,
} from "@/lib/savedTaskFilters";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { MetricsStrip } from "@/components/dashboard/MetricsStrip";
import {
  useTasks,
  useSprints,
  useCreateSprint,
  useUpdateSprint,
  useBacklog,
  useMoveTasks,
  useReorderTask,
  useClearBacklog,
  Task,
  Sprint,
  useTaskSprintRealtime,
  useBulkUpdateTasks,
} from "@/hooks/useTasks";
import { SprintCard } from "@/components/tasks/SprintCard";
import { BacklogTaskItem } from "@/components/tasks/BacklogTaskItem";
import { SprintForm } from "@/components/tasks/SprintForm";
import { SprintCompletionModal } from "@/components/tasks/SprintCompletionModal";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useTeamMembers } from "@/hooks/useTeam";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Link, useSearchParams } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { usePlanFeatures } from "@/hooks/usePlanFeatures";
import { useProjects } from "@/hooks/useProjects";
import { isAssignedToUser } from "@shared/assignees";
import { sprintMatchesProjectFilter } from "@shared/sprintProject";
import { taskHasAnyLabel } from "@shared/taskLabels";
import { TaskLabelPicker } from "@/components/tasks/TaskLabelPicker";
import { useLabels } from "@/hooks/useLabels";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverEvent,
  useDroppable,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

export default function Backlog() {
  const [searchParams, setSearchParams] = useSearchParams();
  const projectFilterId = searchParams.get("projectId");
  const { data: projects = [] } = useProjects();
  const projectFilter = useMemo(
    () => (projectFilterId ? projects.find((p) => p.id === projectFilterId) : undefined),
    [projectFilterId, projects]
  );

  const { data: allTasks, isLoading: tasksLoading } = useTasks();
  const { data: backlogTasks, isLoading: backlogLoading } = useBacklog();
  const { data: sprints, isLoading: sprintsLoading } = useSprints();
  const createSprint = useCreateSprint();
  const updateSprint = useUpdateSprint();
  const moveTasks = useMoveTasks();
  const reorderTask = useReorderTask();
  const bulkUpdateTasks = useBulkUpdateTasks();
  const clearBacklog = useClearBacklog();
  const { toast } = useToast();
  const { isReadOnly, plan, status, maxActiveSprints } = usePlanFeatures();
  const showStarterSprintHint = plan === "starter" && status !== "trialing";
  const openSprintCount =
    sprints?.filter((s) => s.status === "ACTIVE" || s.status === "PLANNED").length ?? 0;

  const { setNodeRef: setBacklogRef, isOver: isOverBacklog } = useDroppable({
    id: "backlog",
    data: {
      type: "Backlog",
    },
  });

  const [isBacklogExpanded, setIsBacklogExpanded] = useState(true);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [dropOverTaskId, setDropOverTaskId] = useState<string | null>(null);
  const [completingSprint, setCompletingSprint] = useState<Sprint | null>(null);
  const [isSprintFormOpen, setIsSprintFormOpen] = useState(false);
  const [editingSprint, setEditingSprint] = useState<Sprint | null>(null);
  const [showCompleted, setShowCompleted] = useState(false);

  const { user } = useAuth();
  useTaskSprintRealtime();
  const { data: teamMembers } = useTeamMembers(user?.id);
  const { data: orgLabels = [] } = useLabels();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([]);
  const [onlyMyIssues, setOnlyMyIssues] = useState(false);
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>([]);
  const [savedFilters, setSavedFilters] = useState<SavedTaskFilter[]>(() =>
    loadSavedFilters(user?.organizationId)
  );

  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [clearBacklogOpen, setClearBacklogOpen] = useState(false);

  useEffect(() => {
    setSavedFilters(loadSavedFilters(user?.organizationId));
  }, [user?.organizationId]);

  const toggleTaskSelection = (taskId: string, selected: boolean) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (selected) {
        next.add(taskId);
      } else {
        next.delete(taskId);
      }
      return next;
    });
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 10 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const filterTask = (task: Task) => {
    if (projectFilterId && task.projectId !== projectFilterId) {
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
      if (!selectedAssignees.some((val) => taskAssignees.includes(val))) {
        return false;
      }
    }
    if (onlyMyIssues) {
      if (!isAssignedToUser(task.assignees, user?.id)) return false;
    }
    if (selectedType && task.type !== selectedType) {
      return false;
    }
    if (!taskHasAnyLabel(task.labels, selectedLabelIds)) {
      return false;
    }
    return true;
  };

  const filteredBacklogTasks = useMemo(() => {
    if (!backlogTasks) return [];
    return backlogTasks.filter(filterTask);
  }, [backlogTasks, searchQuery, selectedAssignees, onlyMyIssues, selectedType, selectedLabelIds, user, projectFilterId]);

  const groupedBacklog = useMemo(() => {
    const epics = filteredBacklogTasks.filter((t) => t.type === "epic");
    const others = filteredBacklogTasks.filter((t) => t.type !== "epic");

    return [
      ...epics.map((epic) => ({
        epic,
        tasks: others.filter((t) => t.parentId === epic.id),
      })),
      {
        epic: null,
        tasks: others.filter((t) => !t.parentId || !epics.find((e) => e.id === t.parentId)),
      },
    ];
  }, [filteredBacklogTasks]);

  const visibleBacklogIds = useMemo(
    () => filteredBacklogTasks.map((t) => t.id),
    [filteredBacklogTasks]
  );

  const openMoveSprints = useMemo(
    () =>
      (sprints || []).filter(
        (s) =>
          sprintMatchesProjectFilter(s, projectFilterId) &&
          (s.status === "PLANNED" || s.status === "ACTIVE")
      ),
    [sprints, projectFilterId]
  );

  const activeSprintsCount = useMemo(
    () =>
      sprints?.filter(
        (s) => s.status === "ACTIVE" && sprintMatchesProjectFilter(s, projectFilterId)
      ).length ?? 0,
    [sprints, projectFilterId]
  );

  const visibleSprints = useMemo(
    () =>
      (sprints || []).filter(
        (s) =>
          sprintMatchesProjectFilter(s, projectFilterId) &&
          (showCompleted ? true : s.status !== "COMPLETED")
      ),
    [sprints, projectFilterId, showCompleted]
  );

  if (tasksLoading || sprintsLoading || backlogLoading) {
    return (
      <MainLayout>
        <div className="ui-shell-page">
          <div className="ui-shell-bg" />
          <div className="ui-shell-inner">
            <Skeleton className="h-36 w-full rounded-lg" />
            <Skeleton className="h-28 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-[200px] w-full rounded-lg" />
            <Skeleton className="h-[400px] w-full rounded-lg" />
          </div>
        </div>
      </MainLayout>
    );
  }

  const handleCreateSprint = () => {
    setEditingSprint(null);
    setIsSprintFormOpen(true);
  };

  const handleEditSprint = (sprint: Sprint) => {
    setEditingSprint(sprint);
    setIsSprintFormOpen(true);
  };

  const handleSaveSprint = (data: Omit<Sprint, "id">) => {
    if (editingSprint) {
      updateSprint.mutate(
        { id: editingSprint.id, ...data },
        {
          onError: (err) => {
            toast({
              variant: "destructive",
              title: "Could not update sprint",
              description: err instanceof Error ? err.message : "Something went wrong",
            });
          },
        }
      );
    } else {
      createSprint.mutate(data, {
        onError: (err) => {
          toast({
            variant: "destructive",
            title: "Could not create sprint",
            description: err instanceof Error ? err.message : "Something went wrong",
          });
        },
      });
    }
    setEditingSprint(null);
    setIsSprintFormOpen(false);
  };

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const task = allTasks?.find((t) => t.id === active.id);
    if (task) {
      setActiveTask(task);
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const overId = event.over?.id != null ? String(event.over.id) : null;
    if (!overId || overId === "backlog" || sprints?.some((s) => s.id === overId)) {
      setDropOverTaskId(null);
      return;
    }
    setDropOverTaskId(overId);
  };

  const calculateMidpointRank = (tasks: Task[], overIndex: number) => {
    if (tasks.length === 0) return 0;
    if (overIndex === 0) return tasks[0].backlogRank! / 2 || -1;
    if (overIndex >= tasks.length) return tasks[tasks.length - 1].backlogRank! + 1 || tasks.length;

    const prev = tasks[overIndex - 1].backlogRank || 0;
    const next = tasks[overIndex].backlogRank || 0;
    return (prev + next) / 2;
  };

  const runBulkUpdate = (
    patch: {
      assignees?: string[];
      priority?: Task["priority"];
      storyPoints?: number;
      labels?: string[];
    },
    summary: string
  ) => {
    const ids = Array.from(selectedTaskIds);
    if (ids.length === 0) return;
    bulkUpdateTasks.mutate(
      { ids, ...patch },
      {
        onSuccess: (res) => {
          toast({
            title: "Bulk update applied",
            description: `${res.updatedCount ?? ids.length} task(s): ${summary}`,
          });
          setSelectedTaskIds(new Set());
        },
        onError: (err) => {
          toast({
            variant: "destructive",
            title: "Bulk update failed",
            description: err instanceof Error ? err.message : "Something went wrong",
          });
        },
      }
    );
  };

  const notifyMove = (ids: string[], sprintId: string | null) => {
    const sprintName =
      sprintId == null
        ? "Backlog"
        : sprints?.find((s) => s.id === sprintId)?.name || "sprint";
    const n = ids.length;
    toast({
      title: n === 1 ? "Task moved" : `${n} tasks moved`,
      description: `Moved to ${sprintName}.`,
    });
  };

  const runMoveTasks = (ids: string[], sprintId: string | null) => {
    moveTasks.mutate(
      { ids, sprintId },
      {
        onSuccess: () => notifyMove(ids, sprintId),
        onError: (err) => {
          toast({
            variant: "destructive",
            title: "Could not move tasks",
            description: err instanceof Error ? err.message : "Something went wrong",
          });
        },
      }
    );
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    const taskId = active.id as string;
    const draggedTask = allTasks?.find((t) => t.id === taskId) ?? null;
    const isMultiDrag = selectedTaskIds.has(taskId);
    const tasksToMove = isMultiDrag ? Array.from(selectedTaskIds) : [taskId];

    setActiveTask(null);
    setDropOverTaskId(null);
    if (!over) return;

    const overId = over.id as string;

    const targetSprint = sprints?.find((s) => s.id === overId);
    if (targetSprint) {
      runMoveTasks(tasksToMove, targetSprint.id);
      if (isMultiDrag) setSelectedTaskIds(new Set());
      return;
    }

    if (overId === "backlog") {
      runMoveTasks(tasksToMove, null);
      if (isMultiDrag) setSelectedTaskIds(new Set());
      return;
    }

    const overTask = allTasks?.find((t) => t.id === overId);
    if (overTask) {
      if (active.id !== over.id) {
        const draggedSprintId = draggedTask?.sprintId ?? undefined;
        const overSprintId = overTask.sprintId ?? undefined;
        const isSameContainer = draggedSprintId === overSprintId;

        if (isSameContainer) {
          if (isMultiDrag && tasksToMove.length > 1) {
            runMoveTasks(tasksToMove, overTask.sprintId ?? null);
          } else {
            const tasksInContainer = draggedTask?.sprintId
              ? allTasks
                  ?.filter((t) => t.sprintId === draggedTask.sprintId)
                  .sort((a, b) => (a.sprintRank || 0) - (b.sprintRank || 0)) || []
              : filteredBacklogTasks.length > 0
                ? [...filteredBacklogTasks].sort(
                    (a, b) => (a.backlogRank || 0) - (b.backlogRank || 0)
                  )
                : (backlogTasks || []).sort(
                    (a, b) => (a.backlogRank || 0) - (b.backlogRank || 0)
                  );
            const overIndex = tasksInContainer.findIndex((t) => t.id === overId);
            const newRank = calculateMidpointRank(tasksInContainer, overIndex);
            reorderTask.mutate(
              {
                id: taskId,
                type: draggedTask?.sprintId ? "sprint" : "backlog",
                rank: newRank,
              },
              {
                onSuccess: () => {
                  toast({ title: "Reordered", description: "Task order updated." });
                },
                onError: (err) => {
                  toast({
                    variant: "destructive",
                    title: "Could not reorder",
                    description: err instanceof Error ? err.message : "Something went wrong",
                  });
                },
              }
            );
          }
        } else {
          runMoveTasks(tasksToMove, overTask.sprintId ?? null);
        }
        if (isMultiDrag) setSelectedTaskIds(new Set());
      }
    }
  };

  const hasActiveFilters =
    searchQuery ||
    selectedAssignees.length > 0 ||
    onlyMyIssues ||
    selectedType ||
    selectedLabelIds.length > 0 ||
    !!projectFilterId;

  const clearAllFilters = () => {
    setSearchQuery("");
    setSelectedAssignees([]);
    setOnlyMyIssues(false);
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

  const handleClearBacklog = async () => {
    try {
      const result = await clearBacklog.mutateAsync();
      setSelectedTaskIds(new Set());
      setClearBacklogOpen(false);
      toast({
        title: "Backlog cleared",
        description:
          result.deletedCount === 1
            ? "1 unscheduled task was removed."
            : `${result.deletedCount} unscheduled tasks were removed.`,
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Could not clear backlog",
        description: err instanceof Error ? err.message : "Something went wrong",
      });
    }
  };

  return (
    <MainLayout>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => {
          setActiveTask(null);
          setDropOverTaskId(null);
        }}
      >
        <div className="ui-shell-page">
          <div className="ui-shell-bg" />

          <div className="ui-shell-inner">

            {/* Filter toolbar */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-transparent" />

              <div className="relative flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
                <h1 className="text-xl font-bold lg:mb-4 lg:text-2xl">Backlog</h1>

                <div className="grid w-full grid-cols-1 gap-2 md:flex md:items-center md:justify-between md:gap-3 lg:w-auto lg:shrink-0 lg:flex-wrap lg:justify-end lg:gap-2 lg:border-l lg:pl-4">
                  {showStarterSprintHint && (
                    <p className="mr-1 hidden max-w-[220px] text-right text-xs leading-snug text-muted-foreground xl:block">
                      {maxActiveSprints} open sprints free · {openSprintCount}/{maxActiveSprints} used
                    </p>
                  )}
                  <Button
                    variant="outline"
                    className={cn(
                      "h-10 w-full border-border/60 bg-background/80 px-4 text-sm font-semibold shadow-sm backdrop-blur-sm hover:bg-muted hover:text-primary md:h-11 md:w-auto lg:h-11 lg:px-5",
                      showCompleted && "border-primary/30 bg-primary/10 text-primary"
                    )}
                    onClick={() => setShowCompleted(!showCompleted)}
                  >
                    Show completed sprints
                  </Button>
                  <Button
                    onClick={handleCreateSprint}
                    data-tour="create-sprint"
                    className="h-10 w-full gap-2 bg-primary px-4 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 md:h-11 md:w-auto lg:h-11 lg:w-auto lg:px-5 dark:text-foreground"
                    disabled={createSprint.isPending}
                  >
                    <Plus className="size-4" />
                    Create Sprint
                    <ArrowRight className="size-3.5 opacity-70" />
                  </Button>
                </div>
              </div>

              <div className="relative mt-3 flex flex-col gap-3 max-lg:mt-4 lg:mt-0 lg:flex lg:min-w-0 lg:flex-1 lg:flex-row lg:flex-wrap lg:items-center lg:gap-4">
                  {projectFilter && (
                    <span className="inline-flex max-w-full items-center gap-2 rounded-lg border border-primary/25 bg-primary/10 px-3 py-2 text-sm font-semibold text-primary">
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
                  )}
                  <div className="group relative w-full lg:w-56">
                    <Search
                      className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary"
                    />
                    <input
                      placeholder="Search backlog..."
                      className="h-11 w-full rounded-lg border border-border/60 bg-muted/30 pl-10 text-sm text-foreground placeholder:text-muted-foreground transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>

                <div className="flex flex-wrap items-center gap-2 max-lg:w-full lg:contents">
                  <div className="flex items-center -space-x-2">
                    {teamMembers?.slice(0, 4).map((member) => (
                      <Avatar
                        key={member.id}
                        className={cn(
                          "size-9 cursor-pointer ring-2 ring-card transition-all hover:ring-primary",
                          selectedAssignees.includes(member.id) && "z-10 scale-110 ring-primary"
                        )}
                        onClick={() =>
                          setSelectedAssignees((prev) =>
                            prev.includes(member.id)
                              ? prev.filter((a) => a !== member.id)
                              : [...prev, member.id]
                          )
                        }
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

                  <Button
                    variant="ghost"
                    size="sm"
                    className={cn(
                      "h-10 text-sm font-bold transition-colors",
                      onlyMyIssues
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                    )}
                    onClick={() => setOnlyMyIssues(!onlyMyIssues)}
                  >
                    Only my issues
                  </Button>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className={cn(
                          "flex h-10 items-center gap-1.5 text-sm font-bold hover:bg-muted/50 hover:text-foreground",
                          selectedType ? "bg-primary/10 text-primary" : "text-muted-foreground"
                        )}
                      >
                        Type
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

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-10 gap-1.5 text-sm font-bold text-muted-foreground hover:bg-muted/50 hover:text-foreground"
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
                      className="flex h-10 items-center gap-1.5 bg-destructive/10 text-sm font-bold text-destructive hover:bg-destructive/80 hover:text-foreground"
                      onClick={clearAllFilters}
                    >
                      <X size={14} />
                      Clear all filters
                    </Button>
                  )}
                </div>
              </div>
            </motion.div>

            {/* Content area — backlog first for grooming → sprint planning */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="flex flex-col gap-6 pb-24"
            >
              <div
                ref={setBacklogRef}
                data-tour="backlog-tasks"
                className={cn(
                  "ui-panel transition-all duration-200",
                  isOverBacklog &&
                    "bg-primary/10 ring-2 ring-primary ring-offset-2 ring-offset-background scale-[1.01]"
                )}
              >
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-transparent" />

                <div className="relative flex flex-col gap-3 border-b border-border/30 bg-muted/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4 md:px-6 md:py-5">
                  <div
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 sm:gap-3"
                    onClick={() => setIsBacklogExpanded(!isBacklogExpanded)}
                  >
                    {isBacklogExpanded ? (
                      <ChevronDown size={18} className="text-muted-foreground" />
                    ) : (
                      <ChevronRight size={18} className="text-muted-foreground" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-muted-foreground sm:text-sm">Unscheduled work</p>
                      <h3 className="text-base font-extrabold tracking-tight text-foreground sm:text-lg">
                        Backlog
                      </h3>
                    </div>
                    <Badge
                      variant="secondary"
                      className="h-6 border-0 bg-primary/10 px-2.5 text-sm font-bold tabular-nums text-primary"
                    >
                      {backlogTasks?.length || 0}
                    </Badge>
                    {isOverBacklog && (
                      <Badge className="border-0 bg-primary text-primary-foreground">
                        Drop here
                      </Badge>
                    )}
                  </div>
                  {(backlogTasks?.length ?? 0) > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="ml-0 w-full shrink-0 gap-1.5 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive sm:ml-3 sm:w-auto"
                      disabled={isReadOnly || clearBacklog.isPending}
                      onClick={(e) => {
                        e.stopPropagation();
                        setClearBacklogOpen(true);
                      }}
                    >
                      {clearBacklog.isPending ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="size-3.5" />
                      )}
                      Clean backlog
                    </Button>
                  )}
                </div>

                {isBacklogExpanded && (
                  <div className="min-h-[140px] bg-muted/10">
                    {(backlogTasks?.length ?? 0) === 0 ? (
                      <div
                        data-tour="backlog-empty"
                        className={cn(
                          "flex flex-col items-center justify-center px-6 py-10 text-center",
                          isOverBacklog && "bg-primary/5"
                        )}
                      >
                        <div className="mb-3 flex size-12 items-center justify-center rounded-lg border border-dashed border-border/50 bg-muted/30">
                          <Inbox className="size-6 text-muted-foreground" />
                        </div>
                        <p className="text-sm font-semibold text-foreground">
                          {isOverBacklog ? "Drop to move to backlog" : "Your backlog is empty"}
                        </p>
                        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                          Tasks without a sprint appear here. Drag from a sprint or create work
                          manually.
                        </p>
                      </div>
                    ) : (
                      <SortableContext
                        items={visibleBacklogIds}
                        strategy={verticalListSortingStrategy}
                      >
                        <div className="divide-y divide-border/30">
                          {groupedBacklog.map((group, idx) => (
                            <div key={idx} className="space-y-0">
                              {group.epic && (
                                <div className="flex items-center gap-2 border-y border-purple-500/10 bg-purple-500/5 px-5 py-2.5 md:px-6">
                                  <Zap size={14} className="fill-purple-500 text-purple-500" />
                                  <span className="text-sm font-bold uppercase tracking-wide text-purple-600 dark:text-purple-400">
                                    {group.epic.title}
                                  </span>
                                </div>
                              )}
                              {group.tasks.map((task) => (
                                <BacklogTaskItem
                                  key={task.id}
                                  task={task}
                                  isSelected={selectedTaskIds.has(task.id)}
                                  onSelect={toggleTaskSelection}
                                  showDropIndicator={dropOverTaskId === task.id}
                                  moveTargets={openMoveSprints}
                                  onMoveToSprint={(ids, sprintId) => {
                                    runMoveTasks(ids, sprintId);
                                    setSelectedTaskIds(new Set());
                                  }}
                                  disableMove={isReadOnly}
                                />
                              ))}
                            </div>
                          ))}
                        </div>
                      </SortableContext>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-5">
                <p className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Sprints — drop tasks here to plan
                </p>
                {visibleSprints.map((sprint) => (
                  <SprintCard
                    key={sprint.id}
                    sprint={sprint}
                    tasks={
                      allTasks?.filter((t) => t.sprintId === sprint.id).filter(filterTask) || []
                    }
                    onCompleteSprint={(s) => setCompletingSprint(s)}
                    onEditSprint={handleEditSprint}
                    selectedTaskIds={selectedTaskIds}
                    onSelectTask={toggleTaskSelection}
                    dropOverTaskId={dropOverTaskId}
                    moveTargets={openMoveSprints}
                    onMoveToSprint={(ids, sprintId) => {
                      runMoveTasks(ids, sprintId);
                      setSelectedTaskIds(new Set());
                    }}
                    disableMove={isReadOnly}
                  />
                ))}
              </div>
            </motion.div>

            {selectedTaskIds.size > 0 && (
              <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border/40 bg-background/95 px-4 py-3 shadow-lg backdrop-blur-md max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:px-6">
                <div className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
                  <p className="text-sm font-semibold text-foreground">
                    {selectedTaskIds.size} selected
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 font-bold"
                          disabled={isReadOnly || bulkUpdateTasks.isPending}
                        >
                          Priority
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="border-border/40">
                        {(["low", "medium", "high"] as const).map((p) => (
                          <DropdownMenuItem
                            key={p}
                            className="capitalize"
                            onClick={() => runBulkUpdate({ priority: p }, `priority → ${p}`)}
                          >
                            {p}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 font-bold"
                          disabled={isReadOnly || bulkUpdateTasks.isPending}
                        >
                          Points
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="border-border/40">
                        {[0, 1, 2, 3, 5, 8, 13].map((pts) => (
                          <DropdownMenuItem
                            key={pts}
                            onClick={() =>
                              runBulkUpdate({ storyPoints: pts }, `points → ${pts}`)
                            }
                          >
                            {pts}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 font-bold"
                          disabled={isReadOnly || bulkUpdateTasks.isPending}
                        >
                          Assignee
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="max-h-64 w-56 overflow-y-auto border-border/40">
                        <DropdownMenuItem
                          onClick={() => runBulkUpdate({ assignees: [] }, "unassigned")}
                        >
                          Unassigned
                        </DropdownMenuItem>
                        {teamMembers?.map((m) => (
                          <DropdownMenuItem
                            key={m.id}
                            onClick={() =>
                              runBulkUpdate(
                                { assignees: [m.id] },
                                `assignee → ${m.firstName} ${m.lastName}`
                              )
                            }
                          >
                            {m.firstName} {m.lastName}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 font-bold"
                          disabled={isReadOnly || bulkUpdateTasks.isPending || orgLabels.length === 0}
                        >
                          Labels
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="max-h-64 w-56 overflow-y-auto border-border/40">
                        <DropdownMenuItem
                          onClick={() => runBulkUpdate({ labels: [] }, "labels cleared")}
                        >
                          Clear labels
                        </DropdownMenuItem>
                        {orgLabels.map((l) => (
                          <DropdownMenuItem
                            key={l.id}
                            onClick={() =>
                              runBulkUpdate({ labels: [l.id] }, `label → ${l.name}`)
                            }
                          >
                            {l.name}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size="sm"
                          className="h-9 gap-1.5 font-bold"
                          disabled={isReadOnly || moveTasks.isPending}
                        >
                          {moveTasks.isPending ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <ArrowRight className="size-3.5" />
                          )}
                          Move to sprint
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56 border-border/40">
                        <DropdownMenuItem
                          onClick={() => {
                            runMoveTasks(Array.from(selectedTaskIds), null);
                            setSelectedTaskIds(new Set());
                          }}
                        >
                          Backlog
                        </DropdownMenuItem>
                        {openMoveSprints.map((s) => (
                          <DropdownMenuItem
                            key={s.id}
                            onClick={() => {
                              runMoveTasks(Array.from(selectedTaskIds), s.id);
                              setSelectedTaskIds(new Set());
                            }}
                          >
                            {s.name}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-9"
                      onClick={() => setSelectedTaskIds(new Set())}
                    >
                      Clear
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <DragOverlay>
          {activeTask ? (
            <div className="w-[min(420px,calc(100vw-2rem))] rotate-[2deg] overflow-hidden rounded-lg border border-border/40 bg-card opacity-95 shadow-2xl ring-2 ring-primary">
              {selectedTaskIds.has(activeTask.id) && selectedTaskIds.size > 1 ? (
                <div className="flex items-center justify-between bg-primary p-4 text-primary-foreground">
                  <div className="flex items-center gap-3">
                    <LayoutGrid size={20} />
                    <span className="font-bold">Moving {selectedTaskIds.size} tasks</span>
                  </div>
                  <Badge className="border-primary-foreground/30 bg-primary-foreground/20 text-primary-foreground">
                    Group Move
                  </Badge>
                </div>
              ) : (
                <BacklogTaskItem task={activeTask} />
              )}
            </div>
          ) : null}
        </DragOverlay>

        <SprintCompletionModal
          isOpen={!!completingSprint}
          onClose={() => setCompletingSprint(null)}
          sprint={completingSprint}
          tasks={allTasks?.filter((t) => t.sprintId === completingSprint?.id) || []}
        />

        <SprintForm
          open={isSprintFormOpen}
          onClose={() => {
            setIsSprintFormOpen(false);
            setEditingSprint(null);
          }}
          onSave={handleSaveSprint}
          sprint={editingSprint ?? undefined}
          defaultProjectId={projectFilterId}
        />

        <AlertDialog open={clearBacklogOpen} onOpenChange={setClearBacklogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Clear the backlog?</AlertDialogTitle>
              <AlertDialogDescription>
                This permanently deletes all {backlogTasks?.length ?? 0} unscheduled task
                {(backlogTasks?.length ?? 0) === 1 ? "" : "s"} in the backlog. Tasks assigned to
                sprints are not affected.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={clearBacklog.isPending}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={clearBacklog.isPending}
                onClick={(e) => {
                  e.preventDefault();
                  void handleClearBacklog();
                }}
              >
                {clearBacklog.isPending ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Clearing…
                  </>
                ) : (
                  "Clear backlog"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DndContext>
    </MainLayout>
  );
}
