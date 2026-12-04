import { useMemo, useState, useCallback } from "react";
import { Task } from "./TaskCard";
import { SortableTaskCard } from "./SortableTaskCard";
import { TaskCard } from "./TaskCard";
import { Button } from "@/components/ui/button";
import { Plus, Circle, Clock, CheckCircle2, FileText, Info, AlertTriangle, Rows3 } from "lucide-react";
import { motion } from "framer-motion";
import {
  DndContext,
  rectIntersection,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
  useDroppable,
  defaultDropAnimationSideEffects,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useUpdateTask } from "@/hooks/useTasks";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import { LayoutList } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useOrgAgileSettings } from "@/hooks/useOrgAgileSettings";
import { wouldExceedWip, type TaskStatusKey } from "@shared/wipLimits";
import { useTeamMembers } from "@/hooks/useTeam";
import { useProjects } from "@/hooks/useProjects";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface TaskBoardProps {
  tasks: Task[];
  hasActiveSprint?: boolean;
  onCreateTask?: () => void;
  onEditTask?: (task: Task) => void;
  onDeleteTask?: (taskId: string) => void;
  onViewTask?: (task: Task) => void;
}

type SwimlaneMode = "none" | "assignee" | "priority" | "epic" | "project";

interface KanbanColumnProps {
  status: Task["status"];
  title: string;
  icon: React.ReactNode;
  gradient: string;
  accentTop: string;
  iconColor: string;
  tasks: Task[];
  hasActiveSprint?: boolean;
  onCreateTask?: () => void;
  onEditTask?: (task: Task) => void;
  onDeleteTask?: (taskId: string) => void;
  onViewTask?: (task: Task) => void;
  columnIndex: number;
  wipLimit?: number | null;
  droppableId?: string;
}

function KanbanColumn({
  status,
  title,
  icon,
  gradient,
  accentTop,
  iconColor,
  tasks,
  hasActiveSprint = true,
  onCreateTask,
  onEditTask,
  onDeleteTask,
  onViewTask,
  columnIndex,
  wipLimit,
  droppableId,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: droppableId || status,
  });

  const overWip = wipLimit != null && wipLimit > 0 && tasks.length > wipLimit;
  const nearWip = wipLimit != null && wipLimit > 0 && tasks.length >= wipLimit;

  return (
    <motion.div
      ref={setNodeRef}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: columnIndex * 0.05 }}
      className={cn(
        "relative flex min-h-[160px] flex-col ui-panel transition-colors duration-200 max-lg:w-full",
        isOver && "border-primary/50 bg-primary/5 ring-2 ring-primary/50",
        overWip && "ring-2 ring-amber-500/60"
      )}
    >
      <div className={cn("pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r", accentTop)} />
      <div className={cn("pointer-events-none absolute inset-0 bg-gradient-to-b opacity-60", gradient)} />

      <div className="relative mb-2 flex shrink-0 items-center justify-between border-b border-border/30 p-3 pb-2 max-lg:mb-0 max-lg:px-2.5 max-lg:py-2 lg:mb-3">
        <div className="flex min-w-0 items-center gap-1.5 lg:gap-2">
          <div className={cn(iconColor, "shrink-0 [&_svg]:size-4 lg:[&_svg]:size-[18px]")}>{icon}</div>
          <h3 className="truncate text-xs font-extrabold text-foreground lg:text-sm">{title}</h3>
          <span
            className={cn(
              "shrink-0 rounded-lg border px-1.5 py-0.5 text-xs font-bold tabular-nums lg:px-2 lg:text-sm",
              nearWip
                ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                : "border-border/40 bg-muted/50 text-muted-foreground"
            )}
          >
            {wipLimit != null && wipLimit > 0 ? `${tasks.length}/${wipLimit}` : tasks.length}
          </span>
          {overWip && <AlertTriangle className="size-3.5 shrink-0 text-amber-500" />}
        </div>
        {status === "todo" && hasActiveSprint && onCreateTask && (
          <Button
            size="sm"
            variant="ghost"
            onClick={onCreateTask}
            className="size-8 shrink-0 p-0 text-amber-500 hover:bg-amber-500/10"
          >
            <Plus size={16} />
          </Button>
        )}
      </div>

      <SortableContext
        id={droppableId || status}
        items={tasks.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="relative space-y-2.5 px-2.5 pb-2.5 pt-1 lg:space-y-3 lg:px-3 lg:pb-3 lg:pt-0">
          {tasks.length === 0 ? (
            <div className="flex min-h-[88px] flex-col items-center justify-center rounded-lg border border-dashed border-border/50 bg-muted/20 py-6 text-center lg:min-h-[100px] lg:py-8">
              {status === "todo" && !hasActiveSprint ? (
                <>
                  <LayoutList className="mb-2 size-6 text-muted-foreground" />
                  <Link to="/backlog" className="text-sm font-medium text-primary hover:underline">
                    Go to Backlog
                  </Link>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No tasks</p>
              )}
            </div>
          ) : (
            tasks.map((task) => (
              <SortableTaskCard
                key={task.id}
                task={task}
                onEdit={onEditTask}
                onDelete={onDeleteTask}
                onClick={onViewTask}
              />
            ))
          )}
        </div>
      </SortableContext>
    </motion.div>
  );
}

const COLUMN_DEFS: Array<{
  status: Task["status"];
  title: string;
  icon: React.ReactNode;
  gradient: string;
  accentTop: string;
  iconColor: string;
}> = [
  {
    status: "todo",
    title: "To Do",
    icon: <Circle size={18} />,
    gradient: "from-amber-500/[0.05] to-orange-500/[0.05]",
    accentTop: "from-amber-500/50 via-amber-500/15 to-transparent",
    iconColor: "text-amber-500",
  },
  {
    status: "in-progress",
    title: "In Progress",
    icon: <Clock size={18} />,
    gradient: "from-primary/[0.05] to-primary/[0.02]",
    accentTop: "from-primary/50 via-primary/15 to-transparent",
    iconColor: "text-primary",
  },
  {
    status: "review",
    title: "Review",
    icon: <FileText size={18} />,
    gradient: "from-indigo-500/[0.05] to-purple-500/[0.05]",
    accentTop: "from-violet-500/50 via-violet-500/15 to-transparent",
    iconColor: "text-indigo-500",
  },
  {
    status: "done",
    title: "Done",
    icon: <CheckCircle2 size={18} />,
    gradient: "from-emerald-500/[0.05] to-green-500/[0.05]",
    accentTop: "from-emerald-500/50 via-emerald-500/15 to-transparent",
    iconColor: "text-emerald-500",
  },
];

export function TaskBoard({
  tasks: initialTasks,
  hasActiveSprint = true,
  onCreateTask,
  onEditTask,
  onDeleteTask,
  onViewTask,
}: TaskBoardProps) {
  const updateTask = useUpdateTask();
  const [activeId, setActiveId] = useState<string | null>(null);
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: agileSettings } = useOrgAgileSettings();
  const { data: teamMembers } = useTeamMembers(user?.id);
  const { data: projects = [] } = useProjects();
  const [swimlane, setSwimlane] = useState<SwimlaneMode>("none");
  const [activeColumnKey, setActiveColumnKey] = useState<string | null>(null);

  const wipLimits = agileSettings?.wipLimits;
  const wipEnforce = agileSettings?.wipEnforce === true;

  const columns = useMemo(() => {
    const statuses = agileSettings?.workflow?.statuses;
    return COLUMN_DEFS.map((col) => {
      const cfg = statuses?.find((s) => s.key === col.status);
      return {
        ...col,
        title: cfg?.label || col.title,
        visible: cfg?.visible !== false,
      };
    }).filter((c) => c.visible);
  }, [agileSettings?.workflow?.statuses]);

  const scrollLaneColumn = useCallback(
    (
      laneId: string,
      columnIndex: number,
      boardEl: HTMLDivElement | null,
      columnRefs: (HTMLDivElement | null)[]
    ) => {
      const column = columns[columnIndex];
      const columnEl = columnRefs[columnIndex];
      if (!column || !columnEl || !boardEl) return;

      const maxScrollLeft = boardEl.scrollWidth - boardEl.clientWidth;
      const targetScrollLeft =
        columnEl.offsetLeft - (boardEl.clientWidth - columnEl.offsetWidth) / 2;

      boardEl.scrollTo({
        left: Math.max(0, Math.min(targetScrollLeft, maxScrollLeft)),
        behavior: "smooth",
      });
      setActiveColumnKey(`${laneId}::${column.status}`);
    },
    [columns]
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const lanes = useMemo(() => {
    if (swimlane === "none") {
      return [{ id: "all", label: null as string | null, tasks: initialTasks }];
    }
    const map = new Map<string, { label: string; tasks: Task[] }>();
    const push = (key: string, label: string, task: Task) => {
      const row = map.get(key) || { label, tasks: [] };
      row.tasks.push(task);
      map.set(key, row);
    };
    for (const task of initialTasks) {
      if (swimlane === "priority") {
        push(task.priority || "medium", (task.priority || "medium").toUpperCase(), task);
      } else if (swimlane === "epic") {
        const epicId = task.parentId || "none";
        const epic = initialTasks.find((t) => t.id === epicId && t.type === "epic");
        push(epicId, epic?.title || (task.parentId ? "Epic" : "No epic"), task);
      } else if (swimlane === "project") {
        const projectId = task.projectId || "none";
        const project = projectId !== "none" ? projects.find((p) => p.id === projectId) : null;
        push(projectId, project?.title || (projectId === "none" ? "No project" : "Unknown project"), task);
      } else {
        const id = task.assignees?.[0] || "unassigned";
        const member = teamMembers?.find((m) => m.id === id);
        push(
          id,
          member ? `${member.firstName} ${member.lastName}` : id === "unassigned" ? "Unassigned" : id.slice(-6),
          task
        );
      }
    }
    return Array.from(map.entries()).map(([id, v]) => ({ id, label: v.label, tasks: v.tasks }));
  }, [initialTasks, swimlane, teamMembers, projects]);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;

    const taskId = active.id as string;
    const overId = String(over.id);
    const task = initialTasks.find((t) => t.id === taskId);
    if (!task) return;

    let newStatus: Task["status"] | null = null;
    const statusKeys = ["todo", "in-progress", "review", "done"];
    if (statusKeys.includes(overId)) {
      newStatus = overId as Task["status"];
    } else if (overId.includes("::")) {
      const statusPart = overId.split("::").pop();
      if (statusPart && statusKeys.includes(statusPart)) {
        newStatus = statusPart as Task["status"];
      }
    } else {
      const overTask = initialTasks.find((t) => t.id === overId);
      if (overTask) newStatus = overTask.status;
    }

    if (!newStatus || newStatus === task.status) return;

    if (user?.role === "member" && (newStatus === "review" || newStatus === "done")) {
      toast({
        title: "Action restricted",
        description:
          newStatus === "done"
            ? "Only admins and owners can mark tasks as Done."
            : "Please use the 'Submit Work' button in task details to move to Review.",
        variant: "destructive",
      });
      return;
    }

    if (newStatus === "done" && (task.isBlocked || (task.blockedBy && task.blockedBy.length > 0))) {
      toast({
        title: "Task is blocked",
        description: "Clear the blocked flag or remove blockers before marking Done.",
        variant: "destructive",
      });
      return;
    }

    const columnCount = initialTasks.filter((t) => t.status === newStatus && t.id !== taskId).length;
    if (wouldExceedWip(wipLimits, newStatus as TaskStatusKey, columnCount)) {
      if (wipEnforce) {
        toast({
          title: "WIP limit reached",
          description: `Cannot move into ${newStatus}: limit is ${wipLimits?.[newStatus as TaskStatusKey]}.`,
          variant: "destructive",
        });
        return;
      }
      toast({
        title: "Over WIP limit",
        description: `${newStatus} will exceed its WIP limit (${wipLimits?.[newStatus as TaskStatusKey]}).`,
      });
    }

    updateTask.mutate({ id: taskId, status: newStatus });
  };

  const activeTask = activeId ? initialTasks.find((t) => t.id === activeId) : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={rectIntersection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="mb-3 flex flex-col gap-2.5 lg:mb-4 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-3">
        <div className="hidden min-w-0 gap-2.5 rounded-lg border border-border/50 bg-muted/30 px-3.5 py-3 text-sm text-muted-foreground md:flex lg:gap-2.5">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <p className="min-w-0 leading-relaxed">
            <span className="font-semibold text-foreground">How work moves:</span> To Do → In
            Progress (drag). Submit Work for Review. Admins mark Done.
            {wipEnforce ? " WIP limits are enforced." : ""}
          </p>
        </div>
        <div className="flex w-full items-center gap-2 lg:w-auto">
          <Rows3 className="size-4 shrink-0 text-muted-foreground" />
          <Select value={swimlane} onValueChange={(v) => setSwimlane(v as SwimlaneMode)}>
            <SelectTrigger className="h-9 w-full min-w-0 border-border/60 bg-background text-sm font-semibold lg:w-[160px]">
              <SelectValue placeholder="Swimlanes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No swimlanes</SelectItem>
              <SelectItem value="assignee">By assignee</SelectItem>
              <SelectItem value="priority">By priority</SelectItem>
              <SelectItem value="epic">By epic</SelectItem>
              <SelectItem value="project">By project</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-5 pb-4 lg:space-y-6">
        {lanes.map((lane) => {
          const columnRefs: (HTMLDivElement | null)[] = [];
          let boardScrollEl: HTMLDivElement | null = null;

          return (
          <div key={lane.id} className="space-y-2.5 lg:space-y-3">
            {lane.label && (
              <h4 className="px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                {lane.label}
                <span className="ml-2 tabular-nums text-muted-foreground/70">({lane.tasks.length})</span>
              </h4>
            )}

            <div className="sticky top-0 z-20 -mx-1 space-y-1.5 border-b border-border/40 bg-background/95 px-1 py-2 backdrop-blur-md lg:hidden">
              <div
                role="tablist"
                aria-label="Board columns"
                className="flex gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {columns.map((column, columnIndex) => {
                  const count = lane.tasks.filter((t) => t.status === column.status).length;
                  const columnKey = `${lane.id}::${column.status}`;
                  const isActive = activeColumnKey === columnKey || (activeColumnKey === null && columnIndex === 0);

                  return (
                    <button
                      key={columnKey}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => scrollLaneColumn(lane.id, columnIndex, boardScrollEl, columnRefs)}
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors",
                        isActive
                          ? "border-primary/40 bg-primary/10 text-primary shadow-sm"
                          : "border-border/40 bg-muted/30 text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <span className={column.iconColor}>{column.icon}</span>
                      <span className="max-w-[7rem] truncate">{column.title}</span>
                      <span className="tabular-nums opacity-80">{count}</span>
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] font-medium text-muted-foreground">
                Swipe sideways to browse columns · drag cards to move work
              </p>
            </div>

            <div
              ref={(el) => {
                boardScrollEl = el;
              }}
              className={cn(
                "flex gap-3 overflow-x-auto overscroll-x-contain pb-2",
                "snap-x snap-mandatory scroll-px-3",
                "max-lg:-mx-1 max-lg:touch-pan-x max-lg:px-1",
                "[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                "lg:grid lg:grid-cols-4 lg:gap-6 lg:overflow-visible lg:pb-0"
              )}
            >
              {columns.map((column, columnIndex) => (
                <div
                  key={`${lane.id}-${column.status}`}
                  ref={(el) => {
                    columnRefs[columnIndex] = el;
                  }}
                  className={cn(
                    "max-lg:snap-center max-lg:shrink-0",
                    "max-md:w-[min(88vw,320px)]",
                    "md:max-lg:w-[min(46vw,340px)]"
                  )}
                >
                  <KanbanColumn
                    {...column}
                    droppableId={swimlane === "none" ? column.status : `${lane.id}::${column.status}`}
                    tasks={lane.tasks.filter((t) => t.status === column.status)}
                    hasActiveSprint={hasActiveSprint}
                    onCreateTask={swimlane === "none" ? onCreateTask : undefined}
                    onEditTask={onEditTask}
                    onDeleteTask={onDeleteTask}
                    onViewTask={onViewTask}
                    columnIndex={columnIndex}
                    wipLimit={wipLimits?.[column.status]}
                  />
                </div>
              ))}
            </div>
          </div>
          );
        })}
      </div>

      <DragOverlay
        dropAnimation={{
          sideEffects: defaultDropAnimationSideEffects({
            styles: { active: { opacity: "0.5" } },
          }),
        }}
      >
        {activeTask ? (
          <div className="w-[min(320px,calc(100vw-2rem))] rotate-2 cursor-grabbing overflow-hidden rounded-lg border border-border/40 shadow-2xl ring-2 ring-primary">
            <TaskCard task={activeTask} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
