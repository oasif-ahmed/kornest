import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Task, Sprint } from "@/hooks/useTasks";
import {
  Flag,
  GripVertical,
  Zap,
  Bug,
  CheckSquare,
  FileText,
  CornerDownRight,
  Target,
  User,
  Ban,
  MoreHorizontal,
  ArrowRightLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useTeamMembers } from "@/hooks/useTeam";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useProjects } from "@/hooks/useProjects";
import { useTeams } from "@/hooks/useTeams";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { resolveAssigneeMembers } from "@shared/assignees";
import { isEffectivelyBlocked } from "@shared/taskDependencies";
import { TaskLabelBadges } from "@/components/tasks/TaskLabelPicker";
import { useLabels } from "@/hooks/useLabels";

interface BacklogTaskItemProps {
  task: Task;
  onClick?: (task: Task) => void;
  isSubTask?: boolean;
  isSelected?: boolean;
  onSelect?: (taskId: string, selected: boolean) => void;
  /** Show insertion line above this row while dragging */
  showDropIndicator?: boolean;
  moveTargets?: Sprint[];
  onMoveToSprint?: (taskIds: string[], sprintId: string | null) => void;
  disableMove?: boolean;
}

const typeConfig = {
  epic: { icon: <Zap size={12} className="fill-purple-500 text-purple-500" />, color: "bg-purple-500/10 text-purple-600 border-purple-500/20" },
  story: { icon: <FileText size={12} className="fill-emerald-500 text-emerald-500" />, color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" },
  task: { icon: <CheckSquare size={12} className="text-primary" />, color: "bg-primary/10 text-primary border-primary/20" },
  bug: { icon: <Bug size={12} className="fill-destructive text-destructive" />, color: "bg-destructive/10 text-destructive border-destructive/20" },
  "sub-task": { icon: <CornerDownRight size={12} className="text-muted-foreground" />, color: "bg-muted text-muted-foreground border-border/40" },
};

const priorityConfig = {
  low: { color: "text-muted-foreground", label: "Low" },
  medium: { color: "text-amber-500", label: "Medium" },
  high: { color: "text-destructive", label: "High" },
};

export function BacklogTaskItem({
  task,
  onClick,
  isSubTask,
  isSelected,
  onSelect,
  showDropIndicator,
  moveTargets,
  onMoveToSprint,
  disableMove,
}: BacklogTaskItemProps) {
  const { user } = useAuth();
  const { data: teamMembers } = useTeamMembers(user?.id);
  const { data: projects } = useProjects();
  const { data: teams } = useTeams();
  const { data: labels = [] } = useLabels();

  const project = useMemo(
    () => (task.projectId ? projects?.find((p) => p.id === task.projectId) : null),
    [task.projectId, projects]
  );

  const team = useMemo(
    () => (task.teamId ? teams?.find((t) => t.id === task.teamId) : null),
    [task.teamId, teams]
  );

  const assignedMembers = useMemo(
    () => resolveAssigneeMembers(task.assignees, teamMembers),
    [task.assignees, teamMembers]
  );

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: "Task", task },
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  };

  const type = task.type || "task";
  const config = typeConfig[type as keyof typeof typeConfig] || typeConfig.task;
  const canMove = Boolean(onMoveToSprint) && !disableMove;
  const sprintChoices = (moveTargets || []).filter(
    (s) => s.status === "PLANNED" || s.status === "ACTIVE"
  );

  return (
    <div className="relative">
      {showDropIndicator && (
        <div
          className="pointer-events-none absolute inset-x-3 -top-px z-20 h-0.5 rounded-full bg-primary shadow-[0_0_8px_hsl(var(--primary)/0.6)]"
          aria-hidden
        />
      )}
      <div
        ref={setNodeRef}
        style={style}
        className={cn(
          "group flex cursor-grab items-start gap-2 px-3 py-3 transition-colors hover:bg-muted/30 active:cursor-grabbing max-lg:flex-wrap lg:items-center sm:gap-3 sm:px-4",
          isSelected ? "border-l-2 border-l-primary bg-primary/5" : "bg-transparent",
          isDragging && "z-50 bg-primary/5 ring-1 ring-primary/40",
          isSubTask && "bg-muted/20 pl-10"
        )}
        {...attributes}
        {...listeners}
        onClick={() => onClick?.(task)}
      >
        <div
          className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground/50 transition-colors group-hover:bg-muted/60 group-hover:text-primary"
          aria-hidden
        >
          <GripVertical size={18} />
        </div>

        <div
          className="flex items-center"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <Checkbox
            checked={isSelected}
            onCheckedChange={(checked) => onSelect?.(task.id, !!checked)}
            className="size-4 rounded-lg border-border/60"
          />
        </div>

        <div className="min-w-0 flex-1 basis-0 pr-2 text-left max-lg:min-w-[calc(100%-5.5rem)] sm:pr-4 lg:min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <div className={cn("rounded-lg border p-1", config.color)}>{config.icon}</div>
            <span className="font-mono text-xs uppercase text-muted-foreground sm:text-sm">
              DEV-{task.id.slice(-4)}
            </span>
            <h4 className="min-w-0 flex-1 basis-full text-sm font-semibold text-foreground transition-colors group-hover:text-primary sm:basis-auto sm:truncate">
              {task.title}
            </h4>
            {isEffectivelyBlocked(task) && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">
                <Ban size={10} />
                Blocked
              </span>
            )}
            <TaskLabelBadges labelIds={task.labels} labels={labels} max={2} />
          </div>

          {(task.projectId || team) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {task.projectId && (
                <Link
                  to={`/projects/${task.projectId}`}
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="flex max-w-[120px] items-center gap-1 truncate rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-sm font-medium text-primary hover:bg-primary/20"
                  title={project?.title || "Open project"}
                >
                  <Target size={12} />
                  <span className="truncate">{project?.title || "Project"}</span>
                </Link>
              )}
              {team && (
                <div className="flex max-w-[120px] items-center gap-1 truncate rounded-full border border-violet-500/20 bg-violet-500/10 px-2 py-0.5 text-sm font-medium text-violet-600 dark:text-violet-400">
                  <User size={12} />
                  <span className="truncate">{team.name}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 max-lg:w-full max-lg:pl-10 sm:gap-3 lg:w-auto lg:pl-0">
          <Flag size={14} className={priorityConfig[task.priority]?.color || priorityConfig.medium.color} />

          {task.storyPoints !== undefined && (
            <div className="flex size-7 items-center justify-center rounded-lg border border-border/40 bg-muted/50 text-sm font-bold tabular-nums text-muted-foreground">
              {task.storyPoints}
            </div>
          )}

          <Badge
            className={cn(
              "inline-flex h-6 border-0 px-2 text-xs font-bold uppercase shadow-none sm:text-sm",
              task.status === "todo" && "bg-muted text-muted-foreground",
              task.status === "in-progress" && "bg-primary/10 text-primary",
              task.status === "review" && "bg-violet-500/10 text-violet-600",
              task.status === "done" && "bg-emerald-500/10 text-emerald-600"
            )}
          >
            {task.status}
          </Badge>

          {assignedMembers.length > 0 && (
            <div className="flex -space-x-2">
              {assignedMembers.slice(0, 4).map((member, i) => (
                <Avatar key={member.id || i} className="size-7 border-2 border-card">
                  <AvatarFallback className="bg-primary text-sm font-bold text-primary-foreground">
                    {member.firstName[0]}
                    {member.lastName[0]}
                  </AvatarFallback>
                </Avatar>
              ))}
              {assignedMembers.length > 4 && (
                <div className="flex size-7 items-center justify-center rounded-full border-2 border-card bg-muted text-sm font-bold text-muted-foreground">
                  +{assignedMembers.length - 4}
                </div>
              )}
            </div>
          )}

          {canMove && (
            <div
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground opacity-100 hover:opacity-100 lg:opacity-70"
                    title="Move to sprint"
                  >
                    <MoreHorizontal size={16} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 border-border/40">
                  <DropdownMenuLabel className="flex items-center gap-1.5 text-xs">
                    <ArrowRightLeft size={12} />
                    Move to
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => onMoveToSprint?.([task.id], null)}>
                    Backlog
                  </DropdownMenuItem>
                  {sprintChoices.map((s) => (
                    <DropdownMenuItem
                      key={s.id}
                      disabled={task.sprintId === s.id}
                      onClick={() => onMoveToSprint?.([task.id], s.id)}
                    >
                      {s.name}
                      <span className="ml-auto text-[10px] uppercase text-muted-foreground">
                        {s.status}
                      </span>
                    </DropdownMenuItem>
                  ))}
                  {sprintChoices.length === 0 && (
                    <p className="px-2 py-1.5 text-xs text-muted-foreground">No open sprints</p>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
