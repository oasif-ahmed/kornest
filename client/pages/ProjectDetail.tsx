import { MainLayout } from "@/components/layout/MainLayout";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  ChevronRight,
  Edit3,
  Calendar,
  User,
  Briefcase,
  BarChart2,
  CheckCircle2,
  Clock,
  Plus,
  FileText,
  X,
  ListTodo,
  ArrowRight,
  ExternalLink,
  Loader2,
  UserMinus,
  Crown,
  Archive,
  ArchiveRestore,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useProject, useProjectTasks, useUpdateProject, useDeleteProject } from "@/hooks/useProjects";
import { useDocs, useLinkDocItem, useUnlinkDocItem } from "@/hooks/useDocs";
import { Skeleton } from "@/components/ui/skeleton";
import { MilestoneModal } from "@/components/projects/MilestoneModal";
import { ProjectModal } from "@/components/projects/ProjectModal";
import { useMemo, useState } from "react";
import { Milestone } from "@shared/api";
import { useMembers } from "@/hooks/useMembers";
import { EmptyState } from "@/components/shared/EmptyState";
import { toast } from "sonner";
import {
  getEffectiveHealth,
  getProjectHealthColorClass,
  normalizeLifecycleStatus,
} from "@shared/projectHealth";
import { isProjectArchived, openTaskCount } from "@/lib/projectListFilters";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

const formatDisplayDate = (dateStr: string) => {
  if (!dateStr) return "TBD";

  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const parts = dateStr.split("-");
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const date = new Date(year, month, day);

    if (!isNaN(date.getTime())) {
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }
  }
  return dateStr;
};

const TASK_STATUS_LABELS: Record<string, string> = {
  todo: "To Do",
  "in-progress": "In Progress",
  review: "Review",
  done: "Done",
};

const TASK_STATUS_CLASS: Record<string, string> = {
  todo: "bg-muted text-muted-foreground",
  "in-progress": "bg-primary/10 text-primary",
  review: "bg-violet-500/10 text-violet-600",
  done: "bg-emerald-500/10 text-emerald-600",
};

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: project, isLoading, error } = useProject(id);
  const { data: projectTasksData, isLoading: tasksLoading } = useProjectTasks(id, {
    limit: 10,
    status: "open",
  });
  const { data: members } = useMembers();
  const { data: docs = [] } = useDocs();
  const linkItem = useLinkDocItem();
  const unlinkItem = useUnlinkDocItem();
  const [isMilestoneModalOpen, setIsMilestoneModalOpen] = useState(false);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [selectedMilestone, setSelectedMilestone] = useState<Milestone | undefined>(
    undefined
  );
  const [showDocPicker, setShowDocPicker] = useState(false);
  const updateProject = useUpdateProject();
  const deleteProject = useDeleteProject();

  const linkedDocs = useMemo(() => {
    if (!id) return [];
    return docs.filter(
      (d) =>
        !d.isCollection &&
        (d.linkedItems || []).some(
          (item) => item.itemType === "project" && String(item.itemId) === String(id)
        )
    );
  }, [docs, id]);

  const linkableDocs = useMemo(() => {
    if (!id) return [];
    const linkedIds = new Set(linkedDocs.map((d) => d.id));
    return docs.filter((d) => !d.isCollection && !linkedIds.has(d.id));
  }, [docs, linkedDocs, id]);

  const availableMembers = useMemo(() => {
    const assigned = new Set(project?.members || []);
    const q = memberSearch.trim().toLowerCase();
    return (members || []).filter((m) => {
      if (assigned.has(m.id)) return false;
      if (!q) return true;
      const name = `${m.firstName} ${m.lastName}`.toLowerCase();
      return name.includes(q) || m.email.toLowerCase().includes(q);
    });
  }, [members, project?.members, memberSearch]);

  const handleLinkDoc = (docId: string) => {
    if (!id || !project) return;
    linkItem.mutate(
      {
        docId,
        itemId: id,
        itemType: "project",
        title: project.title,
      },
      {
        onSuccess: () => {
          toast.success("Document linked to project");
          setShowDocPicker(false);
        },
        onError: (err) => {
          toast.error(err.message || "Failed to link document");
        },
      }
    );
  };

  const handleUnlinkDoc = (docId: string) => {
    if (!id) return;
    unlinkItem.mutate(
      { docId, itemId: id, itemType: "project" },
      {
        onSuccess: () => toast.success("Document unlinked"),
        onError: (err) => toast.error(err.message || "Failed to unlink"),
      }
    );
  };

  const handleEditMilestone = (milestone: Milestone) => {
    setSelectedMilestone(milestone);
    setIsMilestoneModalOpen(true);
  };

  const handleAddMilestone = () => {
    setSelectedMilestone(undefined);
    setIsMilestoneModalOpen(true);
  };

  if (isLoading) {
    return (
      <MainLayout>
        <div className="ui-shell-page">
          <div className="ui-shell-bg" />
          <div className="ui-shell-inner space-y-8">
            <Skeleton className="h-10 w-48" />
            <div className="flex flex-col justify-between gap-4 sm:flex-row">
              <Skeleton className="h-20 w-full sm:w-1/2" />
              <Skeleton className="h-10 w-full sm:w-32" />
            </div>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
              <Skeleton className="h-[400px] lg:col-span-2" />
              <Skeleton className="h-[400px]" />
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  if (error || !project) {
    return (
      <MainLayout>
        <div className="ui-shell-page">
          <div className="ui-shell-bg" />
          <div className="ui-shell-inner py-20 text-center">
            <h2 className="mb-4 text-2xl font-bold text-foreground">Project Not Found</h2>
            <p className="mb-8 text-muted-foreground">
              The project you are looking for doesn't exist or you don't have access.
            </p>
            <Button asChild>
              <Link to="/projects">Back to Projects</Link>
            </Button>
          </div>
        </div>
      </MainLayout>
    );
  }

  const taskTotal = project.stats?.total ?? 0;
  const hasLinkedTasks = taskTotal > 0;
  const openTasks = projectTasksData?.tasks ?? [];
  const openTaskTotal = projectTasksData?.total ?? 0;
  const health = getEffectiveHealth(
    project.computedHealth ?? project.health ?? project.status,
    project.healthOverride
  );
  const healthColor = getProjectHealthColorClass(health);
  const lifecycleStatus = normalizeLifecycleStatus(project.lifecycleStatus);
  const owner = members?.find((m) => m.id === project.ownerId);
  const ownerName = owner
    ? `${owner.firstName} ${owner.lastName}`
    : project.ownerId
      ? "Unknown owner"
      : "Unassigned";

  const handleAddMember = async () => {
    if (!selectedMemberId || !project) return;
    const nextMembers = [...new Set([...(project.members || []), selectedMemberId])];
    try {
      await updateProject.mutateAsync({ id: project.id, members: nextMembers });
      toast.success("Member added to project");
      setIsAddMemberOpen(false);
      setSelectedMemberId("");
      setMemberSearch("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add member");
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!project) return;
    if (memberId === project.ownerId) {
      toast.error("Transfer ownership before removing the project owner");
      return;
    }
    const nextMembers = (project.members || []).filter((id) => id !== memberId);
    try {
      await updateProject.mutateAsync({ id: project.id, members: nextMembers });
      toast.success("Member removed from project");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove member");
    }
  };

  const handleArchiveToggle = async () => {
    if (!project) return;
    const archived = isProjectArchived(project);
    try {
      const updated = await updateProject.mutateAsync({
        id: project.id,
        lifecycleStatus: archived ? "Active" : "Archived",
      });
      const nowArchived = isProjectArchived(updated);
      if (!archived && !nowArchived) {
        toast.error("Archive did not save — restart pnpm dev and try again");
        return;
      }
      toast.success(
        nowArchived
          ? "Project archived — open portfolio filter → Archived to find it"
          : "Project restored"
      );
      setArchiveConfirmOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update project");
    }
  };

  const handleDeleteProject = async () => {
    if (!project) return;
    try {
      await deleteProject.mutateAsync(project.id);
      toast.success("Project deleted — linked tasks were unlinked (not deleted)");
      setDeleteConfirmOpen(false);
      navigate("/projects");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete project");
    }
  };

  const linkedTaskCount = project?.stats?.total ?? 0;

  const resolveAssigneeLabel = (assigneeIds?: string[]) => {
    if (!assigneeIds?.length) return "Unassigned";
    const member = members?.find((m) => assigneeIds.includes(m.id));
    if (member) return `${member.firstName} ${member.lastName}`;
    return "Assigned";
  };

  return (
    <MainLayout>
      <div className="ui-shell-page">
        <div className="ui-shell-bg" />
        <div className="ui-shell-inner">
          <div className="mb-5 flex items-center gap-2 text-sm text-muted-foreground md:mb-6">
            <Link
              to="/projects"
              className="flex min-w-0 items-center gap-1 transition-colors hover:text-primary"
            >
              <ChevronRight className="size-4 shrink-0 rotate-180" />
              <span className="truncate">Projects & Pipeline</span>
            </Link>
          </div>

          <div className="mb-6 flex flex-col justify-between gap-4 md:mb-7 md:gap-5 lg:mb-8 lg:flex-row lg:items-start lg:gap-6">
            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-2 sm:gap-3">
                <h1 className="text-2xl font-bold text-foreground md:text-[1.75rem] lg:text-3xl">{project.title}</h1>
                <Badge className={cn("px-2.5 py-0.5 text-[10px] uppercase text-white sm:px-3 sm:py-1", healthColor)}>
                  {health}
                </Badge>
                <Badge variant="outline" className="px-2.5 py-0.5 text-[10px] uppercase sm:px-3 sm:py-1">
                  {lifecycleStatus}
                </Badge>
                {project.healthOverride && (
                  <span className="w-full text-xs font-medium text-muted-foreground sm:w-auto">
                    Override{project.healthOverrideReason ? `: ${project.healthOverrideReason}` : ""}
                  </span>
                )}
              </div>
              <p className="max-w-2xl text-base text-muted-foreground lg:text-lg">{project.description}</p>
            </div>
            <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:w-auto lg:flex-wrap lg:items-center lg:gap-3">
              {isProjectArchived(project) ? (
                <Button
                  variant="outline"
                  className="col-span-1 w-full gap-2 bg-card lg:w-auto"
                  onClick={handleArchiveToggle}
                  disabled={updateProject.isPending}
                >
                  {updateProject.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArchiveRestore className="h-4 w-4" />
                  )}
                  Restore
                </Button>
              ) : (
                <Button
                  variant="outline"
                  className="col-span-1 w-full gap-2 bg-card lg:w-auto"
                  onClick={() => setArchiveConfirmOpen(true)}
                >
                  <Archive className="h-4 w-4" />
                  Archive
                </Button>
              )}
              <Button
                variant="outline"
                className="col-span-1 w-full gap-2 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-foreground lg:w-auto"
                onClick={() => setDeleteConfirmOpen(true)}
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </Button>
              <Button
                className="col-span-2 w-full gap-2 bg-primary text-white hover:bg-primary/90 sm:col-span-1 lg:w-auto"
                onClick={() => setIsProjectModalOpen(true)}
              >
                <Edit3 className="h-4 w-4" />
                Edit Project
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 md:gap-6 lg:grid-cols-3 lg:gap-8">
            <div className="space-y-5 md:space-y-6 lg:col-span-2 lg:space-y-8">
              <Card className="relative overflow-hidden border-border p-4 shadow-sm dark:border-border sm:p-6 md:p-8">
                {hasLinkedTasks ? (
                  <>
                    <div className="mb-5 flex items-start justify-between gap-3 sm:mb-6 sm:gap-4">
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-foreground sm:text-lg">Project Progress</h3>
                        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                          Based on {taskTotal} linked {taskTotal === 1 ? "task" : "tasks"}
                        </p>
                      </div>
                      <span className="shrink-0 text-xl font-extrabold tabular-nums text-foreground sm:text-2xl">
                        {project.progress ?? 0}%
                      </span>
                    </div>

                    <div className="mb-6 sm:mb-8">
                      <div className="mb-2 flex items-center justify-between text-sm">
                        <span className="font-medium text-muted-foreground">Completion</span>
                        <span className="font-semibold tabular-nums text-foreground">
                          {project.stats?.completed ?? 0} of {taskTotal} done
                        </span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-lg bg-muted/60">
                        <div
                          className="h-full rounded-lg bg-primary transition-all duration-500"
                          style={{ width: `${project.progress ?? 0}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 border-t border-border pt-5 dark:border-border sm:gap-6 sm:pt-6 md:grid-cols-4">
                      <div>
                        <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:text-sm">
                          Total Tasks
                        </p>
                        <p className="text-xl font-bold text-foreground sm:text-2xl">{taskTotal}</p>
                      </div>
                      <div>
                        <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:text-sm">
                          Completed
                        </p>
                        <p className="text-xl font-bold text-foreground sm:text-2xl">
                          {project.stats?.completed ?? 0}
                        </p>
                      </div>
                      <div>
                        <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:text-sm">
                          In Progress
                        </p>
                        <p className="text-xl font-bold text-foreground sm:text-2xl">
                          {project.stats?.inProgress ?? 0}
                        </p>
                      </div>
                      <div>
                        <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:text-sm">
                          To Do
                        </p>
                        <p className="text-xl font-bold text-foreground sm:text-2xl">
                          {project.stats?.todo ?? 0}
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <EmptyState
                    icon={ListTodo}
                    title="No tasks linked yet"
                    description="Create a task for this project to track completion, workload, and progress from real work data."
                    actions={[
                      {
                        label: "Create task",
                        to: `/tasks?projectId=${id}&create=1`,
                      },
                      {
                        label: "View all tasks",
                        to: "/tasks",
                        variant: "outline",
                      },
                    ]}
                    className="border-none bg-transparent p-0"
                    minHeight="min-h-[12rem]"
                  />
                )}
              </Card>

              <Card className="border-border p-4 shadow-sm dark:border-border sm:p-6">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-foreground sm:text-lg">Open Tasks</h3>
                    <p className="text-xs text-muted-foreground sm:text-sm">
                      {openTaskTotal > 0
                        ? `${openTaskTotal} open ${openTaskTotal === 1 ? "task" : "tasks"} linked to this project`
                        : "Work items assigned to this project"}
                    </p>
                  </div>
                  <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
                    <Button variant="outline" size="sm" className="h-9 w-full gap-1.5 text-xs font-semibold sm:w-auto" asChild>
                      <Link to={`/tasks?projectId=${id}`}>
                        View all tasks
                        <ExternalLink className="size-3.5" />
                      </Link>
                    </Button>
                    <Button variant="outline" size="sm" className="h-9 w-full gap-1.5 text-xs font-semibold sm:w-auto" asChild>
                      <Link to={`/backlog?projectId=${id}`}>
                        View backlog
                        <ExternalLink className="size-3.5" />
                      </Link>
                    </Button>
                    <Button size="sm" className="col-span-2 h-9 w-full gap-1.5 text-xs font-semibold sm:col-span-1 sm:w-auto" asChild>
                      <Link to={`/tasks?projectId=${id}&create=1`}>
                        <Plus className="size-3.5" />
                        Create task
                      </Link>
                    </Button>
                  </div>
                </div>

                {tasksLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-14 w-full rounded-lg" />
                    ))}
                  </div>
                ) : openTasks.length === 0 ? (
                  <EmptyState
                    icon={ListTodo}
                    title="No open tasks"
                    description={
                      hasLinkedTasks
                        ? "All linked tasks are complete. Create new work or check the backlog."
                        : "Create a task for this project to start tracking delivery work."
                    }
                    actions={[
                      {
                        label: "Create task",
                        to: `/tasks?projectId=${id}&create=1`,
                      },
                      {
                        label: "View backlog",
                        to: `/backlog?projectId=${id}`,
                        variant: "outline",
                      },
                    ]}
                    className="border-none bg-muted/20"
                    minHeight="min-h-[10rem]"
                  />
                ) : (
                  <div className="space-y-2">
                    {openTasks.map((task) => (
                      <Link
                        key={task.id}
                        to={`/tasks?task=${task.id}&projectId=${id}`}
                        className="group flex flex-col gap-2 rounded-lg border border-border/40 bg-muted/20 px-3 py-3 transition-colors hover:border-primary/30 hover:bg-muted/40 sm:flex-row sm:items-center sm:gap-3 sm:px-4"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-foreground group-hover:text-primary">
                            {task.title}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {resolveAssigneeLabel(task.assignees)}
                            {task.dueDate ? ` · Due ${formatDisplayDate(task.dueDate)}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center justify-between gap-2 sm:shrink-0 sm:justify-end">
                          <Badge
                            variant="secondary"
                            className={cn(
                              "shrink-0 text-[10px] uppercase",
                              TASK_STATUS_CLASS[task.status] ?? TASK_STATUS_CLASS.todo
                            )}
                          >
                            {TASK_STATUS_LABELS[task.status] ?? task.status}
                          </Badge>
                          <ArrowRight className="size-4 shrink-0 text-muted-foreground sm:opacity-0 sm:transition-opacity group-hover:sm:opacity-100" />
                        </div>
                      </Link>
                    ))}
                    {openTaskTotal > openTasks.length && (
                      <Button variant="ghost" className="mt-1 w-full text-sm font-bold text-primary" asChild>
                        <Link to={`/tasks?projectId=${id}`}>
                          View all {openTaskTotal} open tasks
                          <ArrowRight className="ml-1 size-4" />
                        </Link>
                      </Button>
                    )}
                  </div>
                )}
              </Card>

              <div className="space-y-4">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <h3 className="text-base font-bold text-foreground sm:text-lg">Milestones</h3>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 shrink-0 gap-1.5 px-2 text-xs font-bold text-primary sm:px-3 sm:text-sm"
                    onClick={handleAddMilestone}
                  >
                    Add Milestone
                  </Button>
                </div>
                <div className="space-y-3">
                  {project.milestones?.map((m) => (
                    <Card
                      key={m.id}
                      className="group cursor-pointer border-border p-3 shadow-sm transition-shadow hover:shadow-md dark:border-border sm:p-4"
                      onClick={() => handleEditMilestone(m)}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                          <div
                            className={cn(
                              "flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors sm:size-10",
                              m.completed
                                ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20"
                                : m.active
                                  ? "animate-pulse border border-dashed border-primary/20 bg-primary/10 text-primary dark:border-primary/30 dark:bg-primary/10"
                                  : "bg-muted text-muted-foreground dark:bg-background"
                            )}
                          >
                            {m.completed ? (
                              <CheckCircle2 className="size-5" />
                            ) : m.active ? (
                              <Clock className="size-5" />
                            ) : (
                              <div className="size-2.5 rounded-lg bg-muted dark:bg-muted" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p
                              className={cn(
                                "truncate font-bold transition-colors",
                                m.completed
                                  ? "text-muted-foreground line-through decoration-muted"
                                  : "text-foreground"
                              )}
                            >
                              {m.title}
                            </p>
                            <p className="text-xs font-medium text-muted-foreground sm:text-sm">
                              {m.completed ? "Completed" : "Upcoming"}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 pl-12 text-xs font-bold text-muted-foreground sm:pl-0 sm:text-sm">
                          {formatDisplayDate(m.date)}
                        </span>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-5 md:space-y-6 lg:space-y-8">
              <Card className="border-border p-4 shadow-sm dark:border-border sm:p-6">
                <h3 className="mb-5 text-base font-bold text-foreground sm:mb-6 sm:text-lg">About Project</h3>
                <div className="space-y-5 sm:space-y-6">
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground dark:bg-background sm:size-10">
                      <Calendar className="size-5" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        Target Date
                      </p>
                      <p className="text-sm font-bold text-foreground">
                        {formatDisplayDate(project.dueDate || "")}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground dark:bg-background sm:size-10">
                      <Crown className="size-5" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        Owner
                      </p>
                      <p className="text-sm font-bold text-foreground">{ownerName}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground dark:bg-background sm:size-10">
                      <User className="size-5" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        Portfolio
                      </p>
                      <p className="text-sm font-bold text-foreground">{project.portfolio}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground dark:bg-background sm:size-10">
                      <Briefcase className="size-5" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        Phase
                      </p>
                      <p className="text-sm font-bold text-foreground">{project.phase}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground dark:bg-background sm:size-10">
                      <BarChart2 className="size-5" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        Priority
                      </p>
                      <p className="text-sm font-bold text-foreground">{project.priority}</p>
                    </div>
                  </div>
                </div>
              </Card>

              <Card className="border-border p-4 shadow-sm dark:border-border sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h3 className="min-w-0 text-base font-bold text-foreground sm:text-lg">
                    Linked Docs{" "}
                    <span className="ml-1 font-medium text-muted-foreground">
                      ({linkedDocs.length})
                    </span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowDocPicker((v) => !v)}
                    className="rounded-lg bg-muted p-1.5 text-muted-foreground transition-colors hover:text-primary dark:bg-background"
                    aria-label="Link a document"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {showDocPicker && (
                  <div className="mb-4 max-h-40 space-y-0.5 overflow-y-auto rounded-lg border border-border/40 bg-muted/30 p-2">
                    {linkableDocs.length === 0 ? (
                      <p className="px-2 py-1 text-sm italic text-muted-foreground">
                        No documents available to link
                      </p>
                    ) : (
                      linkableDocs.map((doc) => (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => handleLinkDoc(doc.id)}
                          className="flex w-full items-center gap-2 truncate rounded px-2 py-1.5 text-left text-sm text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
                        >
                          <span>{doc.icon || "📄"}</span>
                          <span className="truncate">{doc.title || "Untitled"}</span>
                        </button>
                      ))
                    )}
                  </div>
                )}

                {linkedDocs.length === 0 && !showDocPicker ? (
                  <p className="text-sm italic text-muted-foreground">
                    No linked documents yet. Link a doc from here or from Docs → Linked Items.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {linkedDocs.map((doc) => (
                      <div
                        key={doc.id}
                        className="group flex items-center gap-3 rounded-lg border border-border/40 bg-muted/20 px-3 py-2.5 transition-colors hover:bg-muted/40"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-sm">
                          {doc.icon || <FileText className="h-4 w-4 text-primary" />}
                        </div>
                        <Link to={`/docs/${doc.id}`} className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-foreground hover:text-primary">
                            {doc.title || "Untitled"}
                          </p>
                          <p className="text-[11px] font-medium capitalize text-muted-foreground">
                            {doc.status.replace("-", " ")}
                          </p>
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleUnlinkDoc(doc.id)}
                          className="rounded p-1 text-muted-foreground opacity-100 transition-all hover:bg-destructive/10 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100"
                          aria-label="Unlink document"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="border-border p-4 shadow-sm dark:border-border sm:p-6">
                <div className="mb-5 flex items-center justify-between gap-3 sm:mb-6">
                  <h3 className="min-w-0 text-base font-bold text-foreground sm:text-lg">
                    Team Members{" "}
                    <span className="ml-1 font-medium text-muted-foreground">
                      ({project.members?.length || 0})
                    </span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsAddMemberOpen(true)}
                    className="rounded-lg bg-muted p-1.5 text-muted-foreground transition-colors hover:text-primary dark:bg-background"
                    aria-label="Add member"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <div className="space-y-4">
                  {(project.members?.length || 0) === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No members yet. Add people from your organization.
                    </p>
                  ) : (
                    project.members?.map((mId) => {
                      const member = members?.find((m) => m.id === mId);
                      const name = member
                        ? `${member.firstName} ${member.lastName}`
                        : "Unknown member";
                      const initials = member
                        ? `${member.firstName[0]}${member.lastName[0]}`.toUpperCase()
                        : "?";
                      const isOwner = mId === project.ownerId;

                      return (
                        <div key={mId} className="group flex items-center gap-3">
                          <Avatar className="h-10 w-10 border border-border transition-transform group-hover:scale-105 dark:border-border">
                            <AvatarImage src={member?.avatarUrl} />
                            <AvatarFallback className="bg-muted text-sm font-semibold uppercase text-muted-foreground">
                              {initials}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-1.5 text-sm font-bold leading-tight text-foreground">
                              <span className="truncate">{name}</span>
                              {isOwner && (
                                <Badge variant="secondary" className="shrink-0 px-1.5 py-0 text-[9px] uppercase">
                                  Owner
                                </Badge>
                              )}
                            </p>
                            <p className="truncate text-[11px] font-medium text-muted-foreground">
                              {member?.email || "Contributor"}
                            </p>
                          </div>
                          {!isOwner && (
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(mId)}
                              disabled={updateProject.isPending}
                              className="shrink-0 rounded-lg p-1.5 text-muted-foreground opacity-100 transition-all hover:bg-destructive/10 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100"
                              aria-label={`Remove ${name}`}
                            >
                              <UserMinus className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                  <Button
                    variant="ghost"
                    className="mt-2 w-full text-sm font-bold text-primary hover:bg-primary/10 hover:text-primary dark:hover:bg-primary/10"
                    onClick={() => setIsAddMemberOpen(true)}
                  >
                    <Plus className="mr-1.5 h-4 w-4" />
                    Add member
                  </Button>
                </div>
              </Card>
            </div>
          </div>

          {id && (
            <MilestoneModal
              projectId={id}
              isOpen={isMilestoneModalOpen}
              onOpenChange={setIsMilestoneModalOpen}
              milestone={selectedMilestone}
            />
          )}

          {project && (
            <ProjectModal
              project={project}
              isOpen={isProjectModalOpen}
              onOpenChange={setIsProjectModalOpen}
            />
          )}

          <Dialog
            open={isAddMemberOpen}
            onOpenChange={(open) => {
              setIsAddMemberOpen(open);
              if (!open) {
                setSelectedMemberId("");
                setMemberSearch("");
              }
            }}
          >
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[480px]">
              <DialogHeader>
                <DialogTitle>Add project member</DialogTitle>
                <DialogDescription>
                  Choose an organization member to add to this project.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <Input
                  placeholder="Search by name or email..."
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  className="h-11"
                />
                <div className="custom-scrollbar max-h-[280px] space-y-1 overflow-y-auto rounded-lg border border-border/40 p-2">
                  {availableMembers.length === 0 ? (
                    <p className="px-2 py-8 text-center text-sm text-muted-foreground">
                      No available members to add.
                    </p>
                  ) : (
                    availableMembers.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMemberId(m.id)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors",
                          selectedMemberId === m.id
                            ? "border-primary/30 bg-primary/10"
                            : "border-transparent hover:bg-muted/40"
                        )}
                      >
                        <Avatar className="size-9 border border-border/40">
                          <AvatarImage src={m.avatarUrl} />
                          <AvatarFallback className="bg-primary/10 text-sm font-bold text-primary">
                            {m.firstName[0]}
                            {m.lastName[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-foreground">
                            {m.firstName} {m.lastName}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
              <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={() => setIsAddMemberOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleAddMember}
                  disabled={!selectedMemberId || updateProject.isPending}
                >
                  {updateProject.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                  Add member
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <AlertDialog open={archiveConfirmOpen} onOpenChange={setArchiveConfirmOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Archive this project?</AlertDialogTitle>
                <AlertDialogDescription>
                  {project.title} will be hidden from the default portfolio list. Prefer archive over
                  permanent delete — you can restore anytime from the Archived filter
                  {openTaskCount(project) > 0
                    ? `. There ${openTaskCount(project) === 1 ? "is" : "are"} still ${openTaskCount(project)} open ${openTaskCount(project) === 1 ? "task" : "tasks"} linked to this project.`
                    : "."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleArchiveToggle} disabled={updateProject.isPending}>
                  Archive project
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete “{project.title}” permanently?</AlertDialogTitle>
                <AlertDialogDescription asChild>
                  <div className="space-y-2 text-sm text-muted-foreground">
                    <p>
                      This cannot be undone. Prefer{" "}
                      <strong className="text-foreground">Archive</strong> if you might need this
                      project again.
                    </p>
                    {linkedTaskCount > 0 ? (
                      <p>
                        This project has <strong className="text-foreground">{linkedTaskCount}</strong>{" "}
                        linked task{linkedTaskCount === 1 ? "" : "s"}. Deleting will{" "}
                        <strong className="text-foreground">unlink</strong> them (tasks stay; project
                        link is cleared).
                      </p>
                    ) : (
                      <p>No linked tasks will be affected.</p>
                    )}
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                {!isProjectArchived(project) && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setDeleteConfirmOpen(false);
                      setArchiveConfirmOpen(true);
                    }}
                  >
                    Archive instead
                  </Button>
                )}
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={handleDeleteProject}
                  disabled={deleteProject.isPending}
                >
                  {deleteProject.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  {linkedTaskCount > 0 ? "Unlink tasks & delete" : "Delete project"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </MainLayout>
  );
}
