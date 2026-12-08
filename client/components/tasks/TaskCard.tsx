import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Calendar,
  MoreHorizontal,
  Pencil,
  Trash2,
  Flag,
  Paperclip,
  Image as ImageIcon,
  Video as VideoIcon,
  Play,
  MessageSquare,
  Zap,
  Bug,
  CheckSquare,
  FileText,
  CornerDownRight,
  Target,
  User,
  Ban,
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useTeamMembers } from "@/hooks/useTeam";
import { useProjects } from "@/hooks/useProjects";
import { useTeams } from "@/hooks/useTeams";
import { resolveAssigneeMembers } from "@shared/assignees";
import { isEffectivelyBlocked } from "@shared/taskDependencies";
import { TaskLabelBadges } from "@/components/tasks/TaskLabelPicker";
import { useLabels } from "@/hooks/useLabels";

export interface Task {
  id: string;
  title: string;
  description: string;
  status: "todo" | "in-progress" | "review" | "done";
  priority: "low" | "medium" | "high";
  type: "epic" | "story" | "task" | "bug" | "sub-task";
  assignees?: string[];
  isBlocked?: boolean;
  blockedBy?: string[];
  labels?: string[];
  customFields?: Record<string, string | number | boolean | null>;
  dueDate?: string;
  projectId?: string | null;
  teamId?: string | null;
  sprintId?: string | null;
  parentId?: string | null;
  backlogRank?: number;
  sprintRank?: number;
  position?: number;
  attachments?: { type: "image" | "video"; url: string; name?: string }[];
  commentsCount?: number;
  submissions?: Submission[];
  submission?: Submission;
  createdAt?: string;
  updatedAt?: string;
}

export interface Submission {
  content?: string;
  attachments?: { type: "image" | "video"; url: string; name?: string }[];
  submittedAt?: string;
  submittedBy?: string;
  submittedById?: string;
}

interface TaskCardProps {
  task: Task;
  onEdit?: (task: Task) => void;
  onDelete?: (taskId: string) => void;
  onClick?: (task: Task) => void;
}

const priorityConfig = {
  low: {
    class: "bg-muted/60 text-muted-foreground border-border/40",
    accent: "border-l-muted-foreground/40",
    icon: <Flag size={11} className="text-muted-foreground" />,
  },
  medium: {
    class: "bg-warning/10 text-warning border-warning/20",
    accent: "border-l-warning",
    icon: <Flag size={11} className="text-warning" />,
  },
  high: {
    class: "bg-destructive/10 text-destructive border-destructive/20",
    accent: "border-l-destructive",
    icon: <Flag size={11} className="text-destructive" />,
  },
};

const typeConfig = {
  epic: {
    icon: <Zap size={11} className="fill-purple-500 text-purple-500" />,
    class: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  },
  story: {
    icon: <FileText size={11} className="fill-emerald-500 text-emerald-500" />,
    class: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  },
  task: {
    icon: <CheckSquare size={11} className="text-primary" />,
    class: "bg-primary/10 text-primary border-primary/20",
  },
  bug: {
    icon: <Bug size={11} className="fill-destructive text-destructive" />,
    class: "bg-destructive/10 text-destructive border-destructive/20",
  },
  "sub-task": {
    icon: <CornerDownRight size={11} className="text-muted-foreground" />,
    class: "bg-muted/60 text-muted-foreground border-border/40",
  },
};

export function TaskCard({ task, onEdit, onDelete, onClick }: TaskCardProps) {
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

  const isOverdue =
    task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "done";
  const blocked = isEffectivelyBlocked(task);

  const typeStyle = typeConfig[task.type as keyof typeof typeConfig] || typeConfig.task;
  const priorityStyle =
    priorityConfig[task.priority] || priorityConfig.medium;

  const handleCardClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (
      target.closest("[data-radix-collection-item]") ||
      target.closest("button") ||
      target.closest("a")
    ) {
      return;
    }
    onClick?.(task);
  };

  const hasFooterMeta =
    task.dueDate ||
    (task.commentsCount !== undefined && task.commentsCount > 0) ||
    (task.attachments && task.attachments.length > 0) ||
    project ||
    team ||
    assignedMembers.length > 0;

  const issueKey = `TASK-${task.id.slice(-6).toUpperCase()}`;
  const coverAttachment = task.attachments?.[0];
  const inlineAttachments =
    task.attachments && task.attachments.length > 1 ? task.attachments.slice(1, 4) : [];
  const inlineAttachmentOverflow =
    task.attachments && task.attachments.length > 4 ? task.attachments.length - 4 : 0;

  return (
    <motion.div whileHover={{ y: -1 }} transition={{ duration: 0.18 }}>
      <div
        className={cn(
          "group relative cursor-pointer overflow-hidden rounded-lg border border-border/50 bg-card shadow-[0_1px_2px_rgba(15,23,42,0.06),0_4px_12px_rgba(15,23,42,0.04)] transition-all duration-200 hover:border-border/80 hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)]",
          "border-l-[3px]",
          priorityStyle.accent,
          blocked && "ring-1 ring-amber-500/30",
          task.status === "done" && "opacity-80"
        )}
        onClick={handleCardClick}
      >
        {coverAttachment && (
          <div className="relative h-[120px] w-full shrink-0 overflow-hidden border-b border-border/30 bg-muted/20">
            {coverAttachment.type === "image" ? (
              <>
                <img
                  src={coverAttachment.url}
                  alt=""
                  className="absolute inset-0 block h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = "none";
                    const fallback = target.nextElementSibling as HTMLElement;
                    if (fallback) fallback.style.display = "flex";
                  }}
                />
                <div className="absolute inset-0 hidden items-center justify-center bg-muted/40">
                  <ImageIcon size={18} className="text-muted-foreground" />
                </div>
              </>
            ) : coverAttachment.type === "video" ? (
              <>
                <video
                  src={coverAttachment.url}
                  className="absolute inset-0 block h-full w-full object-cover object-center"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-foreground/20">
                  <div className="flex size-8 items-center justify-center rounded-full bg-card/90 shadow-sm">
                    <Play size={14} className="ml-0.5 text-foreground" />
                  </div>
                </div>
              </>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center gap-2 bg-muted/40 px-4 text-sm font-medium text-foreground">
                <FileText size={18} className="shrink-0 text-primary" />
                <span className="truncate">{coverAttachment.name || "Attachment"}</span>
              </div>
            )}
            {task.attachments && task.attachments.length > 1 && (
              <span className="absolute bottom-2 right-2 z-10 inline-flex items-center gap-1 rounded-md border border-border/40 bg-card/90 px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground shadow-sm backdrop-blur-sm">
                <Paperclip size={10} />
                {task.attachments.length}
              </span>
            )}
          </div>
        )}

        <div className="space-y-2.5 p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span
                className={cn(
                  "inline-flex size-5 shrink-0 items-center justify-center rounded border",
                  typeStyle.class
                )}
                title={task.type}
              >
                {typeStyle.icon}
              </span>
              <span className="truncate font-mono text-[11px] font-semibold tracking-tight text-muted-foreground">
                {issueKey}
              </span>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="size-7 shrink-0 p-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
                >
                  <MoreHorizontal size={14} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="border-border/40">
                {onEdit && (
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(task);
                    }}
                  >
                    <Pencil size={14} className="mr-2" />
                    Edit
                  </DropdownMenuItem>
                )}
                {onDelete && (
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(task.id);
                    }}
                    className="text-destructive"
                  >
                    <Trash2 size={14} className="mr-2" />
                    Delete
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-1">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                typeStyle.class
              )}
            >
              {task.type}
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                priorityStyle.class
              )}
            >
              {priorityStyle.icon}
              {task.priority || "medium"}
            </span>
            {blocked && (
              <span
                className="inline-flex items-center gap-1 rounded-sm border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400"
                title={
                  task.blockedBy?.length
                    ? `Blocked by ${task.blockedBy.length} task(s)`
                    : "Blocked"
                }
              >
                <Ban size={10} />
                Blocked
              </span>
            )}
            <TaskLabelBadges labelIds={task.labels} labels={labels} max={2} />
          </div>

          <div className="space-y-1">
            <h4
              className={cn(
                "text-[13px] font-semibold leading-snug text-foreground transition-colors group-hover:text-primary",
                task.status === "done" && "text-muted-foreground line-through decoration-border/60"
              )}
            >
              {task.title}
            </h4>
            {task.description && (
              <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                {task.description}
              </p>
            )}
          </div>

          {inlineAttachments.length > 0 && (
            <div className="flex items-center gap-1.5">
              {inlineAttachments.map((att, idx) => (
                <div
                  key={idx}
                  className="relative size-10 shrink-0 overflow-hidden rounded-md border border-border/40 bg-muted/40"
                >
                  {att.type === "image" ? (
                    <img
                      src={att.url}
                      alt=""
                      className="size-full object-cover"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.style.display = "none";
                        const fallback = target.nextElementSibling as HTMLElement;
                        if (fallback) fallback.style.display = "flex";
                      }}
                    />
                  ) : att.type === "video" ? (
                    <>
                      <video src={att.url} className="size-full object-cover" />
                      <div className="absolute inset-0 flex items-center justify-center bg-foreground/20">
                        <Play size={10} className="text-primary-foreground" />
                      </div>
                    </>
                  ) : (
                    <div className="flex size-full items-center justify-center bg-muted/40" title={att.name || "Attachment"}>
                      <FileText size={14} className="text-primary" />
                    </div>
                  )}
                  <div className="hidden size-full items-center justify-center">
                    {att.type === "image" ? (
                      <ImageIcon size={12} className="text-muted-foreground" />
                    ) : (
                      <VideoIcon size={12} className="text-muted-foreground" />
                    )}
                  </div>
                </div>
              ))}
              {inlineAttachmentOverflow > 0 && (
                <div className="flex size-10 shrink-0 items-center justify-center rounded-md border border-dashed border-border/50 bg-muted/30 text-[10px] font-bold text-muted-foreground">
                  +{inlineAttachmentOverflow}
                </div>
              )}
            </div>
          )}

          {hasFooterMeta && (
            <div className="flex items-end justify-between gap-2 border-t border-border/30 pt-2">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
                {task.dueDate && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[10px] font-semibold",
                      isOverdue
                        ? "bg-destructive/10 text-destructive"
                        : "bg-muted/50 text-muted-foreground"
                    )}
                    title={task.dueDate}
                  >
                    <Calendar size={10} />
                    {task.dueDate}
                  </span>
                )}

                {task.commentsCount !== undefined && task.commentsCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-sm bg-muted/50 px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    <MessageSquare size={10} />
                    {task.commentsCount}
                  </span>
                )}

                {task.attachments && task.attachments.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-sm bg-muted/50 px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    <Paperclip size={10} />
                    {task.attachments.length}
                  </span>
                )}

                {task.projectId && (
                  <Link
                    to={`/projects/${task.projectId}`}
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    className="inline-flex max-w-[100px] items-center gap-1 truncate rounded-sm bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary hover:bg-primary/20"
                    title={project?.title || "Open project"}
                  >
                    <Target size={10} className="shrink-0" />
                    <span className="truncate">{project?.title || "Project"}</span>
                  </Link>
                )}

                {team && (
                  <span className="inline-flex max-w-[100px] items-center gap-1 truncate rounded-sm bg-highlight/10 px-1.5 py-0.5 text-[10px] font-semibold text-highlight">
                    <User size={10} className="shrink-0" />
                    <span className="truncate">{team.name}</span>
                  </span>
                )}
              </div>

              {assignedMembers.length > 0 && (
                <div className="flex shrink-0 -space-x-1.5">
                  {assignedMembers.slice(0, 5).map((member, i) => (
                    <Avatar
                      key={member.id || i}
                      className="size-6 border-2 border-card ring-1 ring-border/30"
                      title={`${member.firstName} ${member.lastName}`}
                    >
                      <AvatarFallback className="bg-primary text-[9px] font-bold text-primary-foreground">
                        {member.firstName[0]}
                        {member.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                  ))}
                  {assignedMembers.length > 5 && (
                    <div
                      className="flex size-6 items-center justify-center rounded-full border-2 border-card bg-muted text-[9px] font-bold text-muted-foreground ring-1 ring-border/30"
                      title={`${assignedMembers.length - 5} more assignees`}
                    >
                      +{assignedMembers.length - 5}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
