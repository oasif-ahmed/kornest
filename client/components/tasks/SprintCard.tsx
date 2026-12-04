import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ChevronDown,
  ChevronRight,
  Play,
  CheckCircle2,
  MoreHorizontal,
  Calendar,
  Loader2,
  Briefcase,
  AlertTriangle,
} from "lucide-react";
import { BacklogTaskItem } from "./BacklogTaskItem";
import { Task, Sprint, useDeleteSprint, useStartSprint } from "@/hooks/useTasks";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { usePlanFeatures } from "@/hooks/usePlanFeatures";
import { useToast } from "@/hooks/use-toast";
import { useProjects } from "@/hooks/useProjects";
import { Link } from "react-router-dom";
import { computeCapacityLoad } from "@shared/sprintMetrics";
import { LinkedDocsPanel } from "@/components/docs/LinkedDocsPanel";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface SprintCardProps {
  sprint: Sprint;
  tasks: Task[];
  onCompleteSprint?: (sprint: Sprint) => void;
  onEditSprint?: (sprint: Sprint) => void;
  onViewTask?: (task: Task) => void;
  selectedTaskIds?: Set<string>;
  onSelectTask?: (taskId: string, selected: boolean) => void;
  dropOverTaskId?: string | null;
  moveTargets?: Sprint[];
  onMoveToSprint?: (taskIds: string[], sprintId: string | null) => void;
  disableMove?: boolean;
}

export function SprintCard({
  sprint,
  tasks,
  onCompleteSprint,
  onEditSprint,
  onViewTask,
  selectedTaskIds,
  onSelectTask,
  dropOverTaskId,
  moveTargets,
  onMoveToSprint,
  disableMove,
}: SprintCardProps) {
  const { canCompleteSprint, isReadOnly } = usePlanFeatures();
  const startSprint = useStartSprint();
  const deleteSprint = useDeleteSprint();
  const { toast } = useToast();
  const { data: projects = [] } = useProjects();
  const linkedProject = sprint.projectId
    ? projects.find((p) => p.id === sprint.projectId)
    : null;
  const [isExpanded, setIsExpanded] = useState(true);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { setNodeRef, isOver } = useDroppable({
    id: sprint.id,
    data: { type: "Sprint", sprint },
  });

  const totalPoints = tasks.reduce((sum, task) => sum + (task.storyPoints || 0), 0);
  const completedPoints = tasks
    .filter((t) => t.status === "done")
    .reduce((sum, task) => sum + (task.storyPoints || 0), 0);
  const capacityLoad = computeCapacityLoad(totalPoints, sprint.capacityPoints);
  const showCapacity =
    sprint.status === "PLANNED" || sprint.status === "ACTIVE";

  const handleDeleteSprint = async () => {
    try {
      await deleteSprint.mutateAsync(sprint.id);
      setDeleteOpen(false);
      toast({
        title: "Sprint deleted",
        description: `"${sprint.name}" was removed. Tasks were moved to the backlog.`,
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Could not delete sprint",
        description: err instanceof Error ? err.message : "Something went wrong",
      });
    }
  };

  const accentGradient =
    sprint.status === "ACTIVE"
      ? "from-emerald-500/50 via-emerald-500/15 to-transparent"
      : sprint.status === "COMPLETED"
        ? "from-muted/50 via-muted/15 to-transparent"
        : "from-violet-500/50 via-violet-500/15 to-transparent";

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "ui-panel transition-all duration-200",
        isOver && "bg-primary/10 ring-2 ring-primary ring-offset-2 ring-offset-background scale-[1.01]"
      )}
    >
      <div className={cn("pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r", accentGradient)} />

      <div className="relative flex flex-col gap-4 border-b border-border/30 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between lg:p-6">
        <div className="flex min-w-0 items-start gap-3">
          <Button
            variant="ghost"
            size="sm"
            className="mt-0.5 size-8 shrink-0 p-0 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </Button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 lg:gap-3">
              <h3 className="text-base font-extrabold tracking-tight text-foreground">{sprint.name}</h3>
              <Badge
                variant="outline"
                className={cn(
                  "text-sm font-bold uppercase",
                  sprint.status === "ACTIVE"
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 shadow-sm"
                    : "border-border/40 bg-muted text-muted-foreground"
                )}
              >
                {sprint.status}
              </Badge>
              {linkedProject && (
                <Link
                  to={`/projects/${linkedProject.id}`}
                  className="inline-flex max-w-[180px] items-center gap-1 truncate rounded-md border border-border/40 bg-muted/40 px-2 py-0.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/30 hover:text-primary"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Briefcase className="size-3 shrink-0" />
                  <span className="truncate">{linkedProject.title}</span>
                </Link>
              )}
              <div className="flex w-full flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-medium text-muted-foreground sm:text-sm lg:w-auto">
                <Calendar size={14} className="shrink-0" />
                {sprint.startDate && sprint.endDate ? (
                  <span className="min-w-0">
                    {new Date(sprint.startDate).toLocaleDateString()} –{" "}
                    {new Date(sprint.endDate).toLocaleDateString()}
                  </span>
                ) : (
                  <span>No dates set</span>
                )}
              </div>
            </div>
            <p className="mt-1 text-sm italic text-muted-foreground">
              {sprint.goal || "No sprint goal defined"}
            </p>
          </div>
        </div>

        <div className="flex w-full shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 lg:w-auto lg:pl-0">
          <div className="flex items-center gap-3 border-border/30 sm:border-r sm:pr-4">
            <div className="min-w-0 flex-1 text-left text-sm sm:min-w-[7.5rem] sm:text-right">
              <div className="flex items-center justify-start gap-1.5 sm:justify-end">
                <span className="text-muted-foreground">Issues</span>
                <span className="font-extrabold tabular-nums text-foreground">{tasks.length}</span>
              </div>
              <div className="flex items-center justify-start gap-1.5 sm:justify-end">
                <span className="text-muted-foreground">
                  {sprint.status === "PLANNED" ? "Planned" : "Points"}
                </span>
                <span className="font-mono font-bold tabular-nums text-foreground">
                  {sprint.status === "PLANNED"
                    ? totalPoints
                    : `${completedPoints}/${totalPoints}`}
                </span>
              </div>
              {showCapacity && capacityLoad.capacityPoints != null && (
                <div className="mt-1.5 space-y-1">
                  <div className="flex items-center justify-start gap-1.5 sm:justify-end">
                    <span className="text-muted-foreground">Capacity</span>
                    <span
                      className={cn(
                        "font-mono font-bold tabular-nums",
                        capacityLoad.overCapacity
                          ? "text-amber-700 dark:text-amber-400"
                          : "text-foreground"
                      )}
                    >
                      {capacityLoad.plannedPoints}/{capacityLoad.capacityPoints}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        capacityLoad.overCapacity ? "bg-amber-500" : "bg-primary"
                      )}
                      style={{
                        width: `${Math.min(capacityLoad.loadPercent ?? 0, 100)}%`,
                      }}
                    />
                  </div>
                  {capacityLoad.overCapacity && (
                    <p className="flex items-center justify-start gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 sm:justify-end">
                      <AlertTriangle className="size-3 shrink-0" />
                      Over capacity ({capacityLoad.loadPercent}%)
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sprint.status === "PLANNED" && (
              <Button
                size="sm"
                className="h-9 bg-primary font-semibold text-primary-foreground shadow-sm shadow-primary/20 hover:bg-primary/95"
                onClick={() =>
                  startSprint.mutate(sprint.id, {
                    onError: (err) => {
                      toast({
                        variant: "destructive",
                        title: "Could not start sprint",
                        description: err instanceof Error ? err.message : "Something went wrong",
                      });
                    },
                  })
                }
                disabled={startSprint.isPending || isReadOnly}
              >
                <Play size={14} className="mr-1.5 fill-current" />
                Start Sprint
              </Button>
            )}
            {canCompleteSprint && sprint.status === "ACTIVE" && (
              <Button
                size="sm"
                variant="outline"
                className="h-9 border-border/60 font-semibold"
                onClick={() => onCompleteSprint?.(sprint)}
              >
                <CheckCircle2 size={14} className="mr-1.5 text-emerald-500" />
                Complete Sprint
              </Button>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="size-9 p-0 text-muted-foreground hover:bg-muted/50 hover:text-foreground">
                  <MoreHorizontal size={16} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="border-border/40">
                <DropdownMenuItem onClick={() => onEditSprint?.(sprint)}>Edit Sprint</DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  disabled={isReadOnly || deleteSprint.isPending}
                  onSelect={(e) => {
                    e.preventDefault();
                    setDeleteOpen(true);
                  }}
                >
                  Delete Sprint
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {sprint.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {tasks.length > 0
                ? `${tasks.length} task${tasks.length === 1 ? "" : "s"} will move back to the backlog. `
                : ""}
              {sprint.status === "ACTIVE"
                ? "This sprint is currently active — the task board will be empty until you start another sprint."
                : "This action cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteSprint.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteSprint.isPending}
              onClick={(e) => {
                e.preventDefault();
                void handleDeleteSprint();
              }}
            >
              {deleteSprint.isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Deleting…
                </>
              ) : (
                "Delete sprint"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="min-h-[60px] bg-muted/10">
              <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                {tasks.length === 0 ? (
                  <div
                    className={cn(
                      "m-5 rounded-lg border border-dashed border-border/50 bg-muted/20 p-10 text-center transition-colors",
                      isOver && "border-primary/50 bg-primary/10"
                    )}
                  >
                    <p className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
                      {isOver ? "Drop to add to this sprint" : "Planned slot for your tasks"}
                    </p>
                    <p className="mt-1.5 text-sm text-muted-foreground/70">
                      Drag and drop issues here to plan this sprint
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-border/30">
                    {tasks.map((task) => (
                      <BacklogTaskItem
                        key={task.id}
                        task={task}
                        onClick={onViewTask}
                        isSelected={selectedTaskIds?.has(task.id)}
                        onSelect={onSelectTask}
                        showDropIndicator={dropOverTaskId === task.id}
                        moveTargets={moveTargets}
                        onMoveToSprint={onMoveToSprint}
                        disableMove={disableMove}
                      />
                    ))}
                  </div>
                )}
              </SortableContext>
              <div className="border-t border-border/30 bg-card/40 px-4 py-3">
                <LinkedDocsPanel
                  itemId={sprint.id}
                  itemType="sprint"
                  itemTitle={sprint.name}
                  compact
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
