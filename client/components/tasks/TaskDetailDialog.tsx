import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import { uploadOrgFile } from "@/lib/upload";
import { useTeamMembers } from "@/hooks/useTeam";
import { Task } from "./TaskCard";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  X,
  Calendar,
  Flag,
  User,
  Image as ImageIcon,
  Video as VideoIcon,
  Play,
  Maximize2,
  Paperclip,
  Clock,
  CheckCircle2,
  Circle,
  Pencil,
  Save,
  Trash2,
  FileText,
  Target,
  History as HistoryIcon,
  ArrowRight,
  Ban,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { authFetch } from "@/lib/api";
import { useProjects } from "@/hooks/useProjects";
import { useTeams } from "@/hooks/useTeams";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { resolveAssigneeIds, resolveAssigneeMembers } from "@shared/assignees";
import { isEffectivelyBlocked } from "@shared/taskDependencies";
import { TaskLabelBadges, TaskLabelPicker } from "@/components/tasks/TaskLabelPicker";
import { LinkedDocsPanel } from "@/components/docs/LinkedDocsPanel";
import { useLabels } from "@/hooks/useLabels";
import { useCustomFields } from "@/hooks/useCustomFields";
import { useTasks } from "@/hooks/useTasks";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";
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

interface Comment {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  userAvatarUrl?: string;
  content: string;
  timestamp: string;
  attachments?: { type: "image" | "video"; url: string; name: string }[];
}

function initialsFromDisplayName(name?: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function commentFromApi(raw: unknown): Comment {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const userName = typeof o.userName === "string" ? o.userName : "Unknown";
  const userAvatarUrl = typeof o.userAvatarUrl === "string" ? o.userAvatarUrl : undefined;
  const userAvatar =
    typeof o.userAvatar === "string" && o.userAvatar
      ? o.userAvatar
      : initialsFromDisplayName(userName);
  return {
    id: String(o.id ?? ""),
    userId: String(o.userId ?? ""),
    userName,
    userAvatar,
    userAvatarUrl,
    content: typeof o.content === "string" ? o.content : "",
    timestamp: typeof o.timestamp === "string" ? o.timestamp : new Date().toISOString(),
    attachments: Array.isArray(o.attachments) ? (o.attachments as Comment["attachments"]) : [],
  };
}

interface TaskWithDetails extends Task {
  comments?: Comment[];
}

interface TaskDetailDialogProps {
  open: boolean;
  task: TaskWithDetails | null;
  onClose: () => void;
  onSave: (task: Partial<Task> & { id: string }) => void;
  onDelete?: () => void;
}

interface AttachmentPreview {
  file: File;
  previewUrl: string;
}

const priorityConfig = {
  low: { class: "bg-muted text-muted-foreground", icon: <Flag size={12} className="text-muted-foreground" /> },
  medium: { class: "bg-amber-500/10 text-amber-600", icon: <Flag size={12} className="text-amber-500" /> },
  high: { class: "bg-destructive/10 text-destructive", icon: <Flag size={12} className="text-destructive" /> },
};

const statusConfig = {
  todo: {
    label: "To Do",
    icon: <Circle size={14} className="text-amber-500" />,
    color: "bg-amber-500",
    strip: "bg-amber-500",
  },
  "in-progress": {
    label: "In Progress",
    icon: <Clock size={14} className="text-primary" />,
    color: "bg-primary",
    strip: "bg-primary",
  },
  review: {
    label: "Review",
    icon: <FileText size={14} className="text-violet-500" />,
    color: "bg-violet-500",
    strip: "bg-violet-500",
  },
  done: {
    label: "Done",
    icon: <CheckCircle2 size={14} className="text-emerald-500" />,
    color: "bg-emerald-500",
    strip: "bg-emerald-500",
  },
};

const typeConfig = {
  epic: { label: "Epic", class: "bg-purple-500/15 text-purple-700 dark:text-purple-300" },
  story: { label: "Story", class: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  task: { label: "Task", class: "bg-primary/15 text-primary" },
  bug: { label: "Bug", class: "bg-destructive/15 text-destructive" },
  "sub-task": { label: "Sub-task", class: "bg-muted text-muted-foreground" },
};

function DetailField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="text-sm text-foreground">{children}</div>
    </div>
  );
}

export function TaskDetailDialog({ open, task, onClose, onSave, onDelete }: TaskDetailDialogProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedTitle, setEditedTitle] = useState("");
  const [editedDescription, setEditedDescription] = useState("");
  const [editedStatus, setEditedStatus] = useState<Task["status"]>("todo");
  const [editedPriority, setEditedPriority] = useState<Task["priority"]>("medium");
  const [editedAssignees, setEditedAssignees] = useState<string[]>([]);
  const [editedProjectId, setEditedProjectId] = useState<string | null>(null);
  const [editedTeamId, setEditedTeamId] = useState<string | null>(null);
  const [editedIsBlocked, setEditedIsBlocked] = useState(false);
  const [editedBlockedBy, setEditedBlockedBy] = useState<string[]>([]);
  const [editedLabels, setEditedLabels] = useState<string[]>([]);
  const [newComment, setNewComment] = useState("");
  const [commentAttachments, setCommentAttachments] = useState<AttachmentPreview[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentSending, setCommentSending] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [lightboxMedia, setLightboxMedia] = useState<{ type: "image" | "video"; url: string; name: string } | null>(null);
  
  // Work submission state
  const [isSubmittingWork, setIsSubmittingWork] = useState(false);
  const [submissionContent, setSubmissionContent] = useState("");
  const [submissionAttachments, setSubmissionAttachments] = useState<AttachmentPreview[]>([]);
  const [submissionSending, setSubmissionSending] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [submissionToDeleteIndex, setSubmissionToDeleteIndex] = useState<number | null>(null);
  const [isDeletingSubmission, setIsDeletingSubmission] = useState(false);
  
  // History state
  const [history, setHistory] = useState<any[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("general");
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const submissionFileInputRef = useRef<HTMLInputElement>(null);
  const commentInputRef = useRef<HTMLTextAreaElement>(null);
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: teamMembers } = useTeamMembers(user?.id);
  const { data: projects } = useProjects();
  const { data: teams } = useTeams();
  const { data: allTasks = [] } = useTasks();
  const { data: orgLabels = [] } = useLabels();
  const { data: customFieldDefs = [] } = useCustomFields();
  const { toast } = useToast();

  const fetchHistory = async () => {
    if (!task?.id) return;
    setIsHistoryLoading(true);
    try {
      const res = await authFetch(`/api/tasks/${task.id}/history`);
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch (error) {
      console.error("Failed to fetch history:", error);
    } finally {
      setIsHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (task?.id) {
      setEditedTitle(task.title);
      setEditedDescription(task.description);
      setEditedStatus(task.status);
      setEditedPriority(task.priority);
      setEditedAssignees(resolveAssigneeIds(task.assignees, teamMembers));
      setEditedProjectId(task.projectId || null);
      setEditedTeamId(task.teamId || null);
      setEditedIsBlocked(Boolean(task.isBlocked) || (task.blockedBy?.length ?? 0) > 0);
      setEditedBlockedBy(task.blockedBy || []);
      setEditedLabels(task.labels || []);
      setComments((task.comments || []).map((c) => commentFromApi(c)));
      setIsEditing(false);
      setActiveTab("general");
      setHistory([]);
      fetchHistory();
    }
  }, [task?.id]);

  useEffect(() => {
    if (!task?.id || isEditing || !teamMembers?.length) return;
    setEditedAssignees(resolveAssigneeIds(task.assignees, teamMembers));
  }, [task?.id, task?.assignees, teamMembers, isEditing]);

  useEffect(() => {
    if (activeTab === "history" && task?.id) {
      fetchHistory();
    }
  }, [activeTab]);

  // Cleanup preview URLs
  useEffect(() => {
    return () => {
      commentAttachments.forEach((att) => URL.revokeObjectURL(att.previewUrl));
      submissionAttachments.forEach((att) => URL.revokeObjectURL(att.previewUrl));
    };
  }, []);

  const handleSaveChanges = () => {
    if (!task) return;
    if (
      editedStatus === "done" &&
      isEffectivelyBlocked({ isBlocked: editedIsBlocked, blockedBy: editedBlockedBy })
    ) {
      toast({
        title: "Task is blocked",
        description: "Clear Blocked or remove blockers before marking Done.",
        variant: "destructive",
      });
      return;
    }
    onSave({
      id: task.id,
      title: editedTitle,
      description: editedDescription,
      status: editedStatus,
      priority: editedPriority,
      assignees: editedAssignees,
      projectId: editedProjectId,
      teamId: editedTeamId,
      isBlocked: editedIsBlocked || editedBlockedBy.length > 0,
      blockedBy: editedBlockedBy,
      labels: editedLabels,
    });
    setIsEditing(false);
  };

  const toggleBlockedBy = (blockerId: string) => {
    setEditedBlockedBy((prev) => {
      const next = prev.includes(blockerId)
        ? prev.filter((id) => id !== blockerId)
        : [...prev, blockerId];
      if (next.length > 0) setEditedIsBlocked(true);
      return next;
    });
  };

  const handleFileSelect = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const newAttachments = files.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setCommentAttachments((prev) => [...prev, ...newAttachments]);
    if (e.target) e.target.value = "";
  };

  const removeAttachment = (index: number) => {
    setCommentAttachments((prev) => {
      const removed = prev[index];
      if (removed) {
        URL.revokeObjectURL(removed.previewUrl);
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSendComment = async () => {
    if (!newComment.trim() && commentAttachments.length === 0) return;
    if (!task) return;

    setCommentError(null);
    setCommentSending(true);

    try {
      const attachmentsData: { type: "image" | "video"; url: string; name: string }[] = [];
      for (const att of commentAttachments) {
        const { url } = await uploadOrgFile(att.file, {
          source: "comment",
          queryClient,
          userId: user?.id,
        });
        attachmentsData.push({
          type: att.file.type.startsWith("image") ? "image" : "video",
          url,
          name: att.file.name,
        });
      }

      const response = await authFetch(`/api/tasks/${task.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: newComment,
          attachments: attachmentsData,
        }),
      });

      if (response.ok) {
        const savedComment = await response.json();
        const comment = commentFromApi(savedComment);
        setComments((prev) => [...prev, comment]);
        setNewComment("");
        setCommentAttachments([]);
        fetchHistory();
      } else {
        const errorData = await response.json().catch(() => ({}));
        const msg = (errorData as { error?: string }).error || "Failed to save comment";
        setCommentError(msg);
      }
    } catch (error) {
      console.error("Error saving comment:", error);
      setCommentError(error instanceof Error ? error.message : "Failed to upload or save comment");
    } finally {
      setCommentSending(false);
    }
  };

  const toggleAssignee = (memberId: string) => {
    setEditedAssignees((prev) => {
      const isAssigned = prev.includes(memberId);
      if (isAssigned) {
        return prev.filter((id) => id !== memberId);
      } else {
        return [...prev, memberId];
      }
    });
  };

  const handleSubmissionFileSelect = () => {
    submissionFileInputRef.current?.click();
  };

  const handleSubmissionFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const newAttachments = files.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setSubmissionAttachments((prev) => [...prev, ...newAttachments]);
    if (e.target) e.target.value = "";
  };

  const removeSubmissionAttachment = (index: number) => {
    setSubmissionAttachments((prev) => {
      const removed = prev[index];
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSubmitWork = async () => {
    if (!submissionContent.trim() && submissionAttachments.length === 0) return;
    if (!task) return;

    setSubmissionError(null);
    setSubmissionSending(true);

    try {
      const attachmentsData: { type: "image" | "video"; url: string; name: string }[] = [];
      for (const att of submissionAttachments) {
        const { url } = await uploadOrgFile(att.file, {
          source: "submission",
          queryClient,
          userId: user?.id,
        });
        attachmentsData.push({
          type: att.file.type.startsWith("image") ? "image" : "video",
          url,
          name: att.file.name,
        });
      }

      onSave({
        id: task.id,
        status: "review",
        submission: {
          content: submissionContent,
          attachments: attachmentsData,
        },
      });

      setIsSubmittingWork(false);
      setSubmissionContent("");
      setSubmissionAttachments([]);
    } catch (error) {
      console.error("Error submitting work:", error);
      setSubmissionError(error instanceof Error ? error.message : "Failed to upload or submit work");
    } finally {
      setSubmissionSending(false);
    }
  };

  const handleDeleteSubmission = async () => {
    if (submissionToDeleteIndex === null || !task) return;
    setIsDeletingSubmission(true);
    const index = submissionToDeleteIndex;
    try {
      const response = await authFetch(`/api/tasks/${task.id}/submissions/${index}`, {
        method: "DELETE",
      });
      if (response.ok) {
        const updatedTask = await response.json();
        onSave(updatedTask);
        toast({ title: "Submission deleted" });
      } else {
        const errorData = await response.json().catch(() => ({}));
        toast({
          title: "Error",
          description: (errorData as { error?: string }).error || "Failed to delete submission",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error deleting submission:", error);
      toast({
        title: "Error",
        description: "Failed to delete submission",
        variant: "destructive",
      });
    } finally {
      setIsDeletingSubmission(false);
      setSubmissionToDeleteIndex(null);
    }
  };

  if (!task) return null;

  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "done";
  const issueKey = `TASK-${task.id.slice(-6).toUpperCase()}`;
  const typeStyle = typeConfig[task.type as keyof typeof typeConfig] || typeConfig.task;
  const assignedMembers = resolveAssigneeMembers(task.assignees, teamMembers);
  const linkedProject = task.projectId ? projects?.find((p) => p.id === task.projectId) : null;
  const linkedTeam = task.teamId ? teams?.find((t) => t.id === task.teamId) : null;
  const displayStatus = isEditing ? editedStatus : task.status;

  return (
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent
          hideCloseButton
          onPointerDownOutside={(e) => {
            if (lightboxMedia) e.preventDefault();
          }}
          onInteractOutside={(e) => {
            if (lightboxMedia) e.preventDefault();
          }}
          onEscapeKeyDown={(e) => {
            if (lightboxMedia) {
              e.preventDefault();
              setLightboxMedia(null);
            }
          }}
          className="!flex h-[min(90vh,860px)] max-w-5xl flex-col gap-0 overflow-hidden border-border/40 bg-card p-0 shadow-[0_24px_60px_rgba(15,23,42,0.15)]"
        >
          <DialogTitle className="sr-only">{task.title}</DialogTitle>

          {/* Trello-style list color strip */}
          <div className={cn("h-1.5 w-full shrink-0", statusConfig[displayStatus].strip)} />

          {/* Jira-style header */}
          <div className="shrink-0 border-b border-border/40 bg-card px-5 py-4 md:px-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded px-2 py-0.5 text-sm font-bold uppercase tracking-wide",
                      typeStyle.class
                    )}
                  >
                    {typeStyle.label}
                  </span>
                  <span className="font-mono text-sm font-medium text-muted-foreground">{issueKey}</span>
                </div>
                {isEditing ? (
                  <Input
                    value={editedTitle}
                    onChange={(e) => setEditedTitle(e.target.value)}
                    className="h-11 border-border/60 bg-muted/30 text-lg font-semibold text-foreground"
                  />
                ) : (
                  <h2 className="text-xl font-semibold leading-snug text-foreground md:text-2xl">{task.title}</h2>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => (isEditing ? handleSaveChanges() : setIsEditing(true))}
                  className="h-8 border-border/60 px-3 text-sm font-semibold"
                >
                  {isEditing ? (
                    <>
                      <Save size={14} className="mr-1" />
                      Save
                    </>
                  ) : (
                    <>
                      <Pencil size={14} className="mr-1" />
                      Edit
                    </>
                  )}
                </Button>
                {onDelete && (
                  <button
                    onClick={onDelete}
                    className="flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                    title="Delete task"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
          </div>

          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="flex min-h-0 flex-1 flex-col overflow-hidden [&_[role=tabpanel]]:mt-0"
          >
            <div className="shrink-0 border-b border-border/40 px-5 md:px-6">
              <TabsList className="h-10 w-full justify-start gap-6 rounded-none border-0 bg-transparent p-0">
                <TabsTrigger
                  value="general"
                  className="rounded-none border-b-2 border-transparent px-0 pb-2.5 pt-2 text-sm font-semibold data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
                >
                  Details
                </TabsTrigger>
                <TabsTrigger
                  value="history"
                  className="rounded-none border-b-2 border-transparent px-0 pb-2.5 pt-2 text-sm font-semibold data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
                >
                  Activity
                </TabsTrigger>
              </TabsList>
            </div>

            <div className="relative min-h-0 flex-1 overflow-hidden">
            <TabsContent
              value="general"
              className="absolute inset-0 m-0 mt-0 flex h-full flex-col overflow-hidden focus-visible:outline-none focus-visible:ring-0 data-[state=inactive]:hidden"
            >
              <div className="flex h-full min-h-0 flex-col lg:flex-row">
                {/* Main column — Trello/Jira left pane */}
                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                  <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-5 md:p-6">
                    <div className="space-y-6">
                      <section>
                        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                          Description
                        </h3>
                        {isEditing ? (
                          <textarea
                            value={editedDescription}
                            onChange={(e) => setEditedDescription(e.target.value)}
                            rows={5}
                            placeholder="Add a more detailed description…"
                            className="w-full resize-none rounded-md border border-border/60 bg-muted/20 px-3 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary/30"
                          />
                        ) : (
                          <div className="min-h-[72px] rounded-md bg-muted/15 px-3 py-2.5 text-sm leading-relaxed text-foreground">
                            {task.description ? (
                              <p className="whitespace-pre-wrap">{task.description}</p>
                            ) : (
                              <p className="text-muted-foreground italic">Add a more detailed description…</p>
                            )}
                          </div>
                        )}
                      </section>

                      {task.attachments && task.attachments.length > 0 && (
                        <section>
                          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                            <Paperclip size={12} />
                            Attachments
                          </h3>
                          <div className="flex flex-wrap gap-2">
                            {task.attachments.map((att, idx) => (
                              att.type === "file" || att.type === "doc" ? (
                                <a
                                  key={idx}
                                  href={att.url}
                                  target={att.type === "file" ? "_blank" : undefined}
                                  rel={att.type === "file" ? "noopener noreferrer" : undefined}
                                  className="flex h-[72px] max-w-[160px] items-center gap-2 rounded-md border border-border/50 bg-muted/30 px-2.5 text-xs font-medium text-foreground hover:bg-muted/60"
                                  title={att.name || "Attachment"}
                                >
                                  <FileText size={16} className="shrink-0 text-primary" />
                                  <span className="truncate">{att.name || "Attachment"}</span>
                                </a>
                              ) : (
                              <button
                                key={idx}
                                type="button"
                                onClick={() =>
                                  setLightboxMedia({
                                    type: att.type,
                                    url: att.url,
                                    name: att.name || `Attachment ${idx + 1}`,
                                  })
                                }
                                className="group relative size-[72px] overflow-hidden rounded-md border border-border/50 bg-muted/30 hover:ring-2 hover:ring-primary/30"
                              >
                                {att.type === "image" ? (
                                  <img src={att.url} alt={att.name || ""} className="size-full object-cover" />
                                ) : (
                                  <>
                                    <video src={att.url} className="size-full object-cover" />
                                    <div className="absolute inset-0 flex items-center justify-center bg-foreground/25">
                                      <Play size={16} className="text-primary-foreground" />
                                    </div>
                                  </>
                                )}
                                <div className="absolute inset-0 flex items-center justify-center bg-foreground/0 opacity-0 transition-opacity group-hover:bg-foreground/20 group-hover:opacity-100">
                                  <Maximize2 size={14} className="text-primary-foreground" />
                                </div>
                              </button>
                              )
                            ))}
                          </div>
                        </section>
                      )}

                      <section className="rounded-lg border border-border/40 bg-muted/10 p-3">
                        <LinkedDocsPanel
                          itemId={task.id}
                          itemType="task"
                          itemTitle={task.title}
                        />
                      </section>

                      <section>
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                            Work submissions
                          </h3>
                          {!isSubmittingWork && (task.status === "in-progress" || task.status === "todo") && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setIsSubmittingWork(true)}
                              className="h-7 text-sm"
                            >
                              Submit work
                            </Button>
                          )}
                        </div>

                        {isSubmittingWork && (
                          <div className="mb-3 space-y-2 rounded-md border border-border/50 bg-muted/20 p-3">
                            <textarea
                              value={submissionContent}
                              onChange={(e) => setSubmissionContent(e.target.value)}
                              placeholder="What did you accomplish?"
                              className="w-full rounded-md border border-border/60 bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                              rows={3}
                            />
                            {submissionAttachments.length > 0 && (
                              <div className="flex flex-wrap gap-2 rounded-md border border-border/50 bg-card p-2">
                                {submissionAttachments.map((att, idx) => (
                                  <div key={idx} className="group relative size-14 overflow-hidden rounded-md border border-border/50 bg-muted/30">
                                    {att.file.type.startsWith("image") ? (
                                      <img src={att.previewUrl} alt={att.file.name} className="size-full object-cover" />
                                    ) : (
                                      <div className="flex size-full items-center justify-center bg-muted text-[10px] text-muted-foreground p-1 text-center truncate">
                                        {att.file.name}
                                      </div>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => removeSubmissionAttachment(idx)}
                                      className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow hover:bg-destructive/90"
                                    >
                                      <X size={10} />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                            <div className="flex items-center justify-between">
                              <Button size="sm" variant="ghost" className="h-7 text-sm" onClick={handleSubmissionFileSelect}>
                                <Paperclip size={12} className="mr-1" />
                                Attach
                              </Button>
                              <div className="flex gap-2">
                                <Button size="sm" variant="ghost" className="h-7 text-sm" onClick={() => setIsSubmittingWork(false)}>
                                  Cancel
                                </Button>
                                <Button size="sm" className="h-7 text-sm" onClick={handleSubmitWork} disabled={submissionSending}>
                                  {submissionSending ? "Sending…" : "Submit"}
                                </Button>
                              </div>
                            </div>
                            <input ref={submissionFileInputRef} type="file" multiple className="hidden" onChange={handleSubmissionFileChange} />
                            {submissionError && <p className="text-sm text-destructive">{submissionError}</p>}
                          </div>
                        )}

                        <div className="space-y-2">
                          {task.submissions?.map((submission, idx) => (
                            <div key={idx} className="group relative rounded-md border border-border/40 bg-muted/15 p-3">
                              <div className="mb-1 flex items-start justify-between gap-2">
                                <span className="text-[11px] text-muted-foreground">
                                  {submission.submittedBy} · {new Date(submission.submittedAt!).toLocaleDateString()}
                                </span>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => setSubmissionToDeleteIndex(idx)}
                                  className="size-6 text-destructive opacity-0 group-hover:opacity-100"
                                >
                                  <Trash2 size={12} />
                                </Button>
                              </div>
                              {submission.content ? (
                                <p className="text-sm text-foreground">{submission.content}</p>
                              ) : null}
                              {submission.attachments && submission.attachments.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {submission.attachments.map((att, attIdx) => (
                                    <button
                                      key={attIdx}
                                      type="button"
                                      onClick={() =>
                                        setLightboxMedia({
                                          type: att.type,
                                          url: att.url,
                                          name: att.name || `Submission Attachment ${attIdx + 1}`,
                                        })
                                      }
                                      className="group relative size-16 overflow-hidden rounded-md border border-border/50 bg-muted/30 hover:ring-2 hover:ring-primary/30"
                                    >
                                      {att.type === "image" ? (
                                        <img src={att.url} alt={att.name || ""} className="size-full object-cover" />
                                      ) : (
                                        <>
                                          <video src={att.url} className="size-full object-cover" />
                                          <div className="absolute inset-0 flex items-center justify-center bg-foreground/25">
                                            <Play size={14} className="text-primary-foreground" />
                                          </div>
                                        </>
                                      )}
                                      <div className="absolute inset-0 flex items-center justify-center bg-foreground/0 opacity-0 transition-opacity group-hover:bg-foreground/20 group-hover:opacity-100">
                                        <Maximize2 size={12} className="text-primary-foreground" />
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                          {!task.submissions?.length && !isSubmittingWork && (
                            <p className="text-sm italic text-muted-foreground">No submissions yet.</p>
                          )}
                        </div>
                      </section>

                      <section>
                        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                          Comments
                        </h3>
                        <div className="space-y-3">
                          {comments.length === 0 ? (
                            <p className="text-sm italic text-muted-foreground">No comments yet.</p>
                          ) : (
                            comments.map((comment) => (
                              <div key={comment.id} className="flex gap-2.5">
                                <Avatar className="size-7 shrink-0">
                                  <AvatarImage src={comment.userAvatarUrl} />
                                  <AvatarFallback className="bg-primary/10 text-[10px] font-bold text-primary">
                                    {comment.userAvatar}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0 flex-1">
                                  <div className="mb-0.5 flex items-baseline gap-2">
                                    <span className="text-sm font-semibold text-foreground">{comment.userName}</span>
                                    <span className="text-[10px] text-muted-foreground">
                                      {formatDistanceToNow(new Date(comment.timestamp), { addSuffix: true })}
                                    </span>
                                  </div>
                                  {comment.content && (
                                    <p className="text-sm leading-relaxed text-foreground">{comment.content}</p>
                                  )}
                                  {comment.attachments && comment.attachments.length > 0 && (
                                    <div className="mt-2 flex flex-wrap gap-2">
                                      {comment.attachments.map((att, idx) => (
                                        <button
                                          key={idx}
                                          type="button"
                                          onClick={() =>
                                            setLightboxMedia({
                                              type: att.type,
                                              url: att.url,
                                              name: att.name || `Attachment ${idx + 1}`,
                                            })
                                          }
                                          className="group relative size-16 overflow-hidden rounded-md border border-border/50 bg-muted/30 hover:ring-2 hover:ring-primary/30"
                                        >
                                          {att.type === "image" ? (
                                            <img src={att.url} alt={att.name || ""} className="size-full object-cover" />
                                          ) : (
                                            <>
                                              <video src={att.url} className="size-full object-cover" />
                                              <div className="absolute inset-0 flex items-center justify-center bg-foreground/25">
                                                <Play size={14} className="text-primary-foreground" />
                                              </div>
                                            </>
                                          )}
                                          <div className="absolute inset-0 flex items-center justify-center bg-foreground/0 opacity-0 transition-opacity group-hover:bg-foreground/20 group-hover:opacity-100">
                                            <Maximize2 size={12} className="text-primary-foreground" />
                                          </div>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </section>
                    </div>
                  </div>

                  {/* Trello-style comment composer */}
                  <div className="shrink-0 border-t border-border/40 bg-muted/15 p-4">
                    {commentError && <p className="mb-2 text-sm text-destructive">{commentError}</p>}
                    <div className="flex items-start gap-2">
                      <Avatar className="mt-0.5 size-7 shrink-0">
                        <AvatarFallback className="bg-primary/10 text-[10px] font-bold text-primary">
                          {user?.firstName?.[0]}
                          {user?.lastName?.[0]}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1 space-y-2">
                        <textarea
                          ref={commentInputRef}
                          value={newComment}
                          onChange={(e) => setNewComment(e.target.value)}
                          placeholder="Write a comment…"
                          rows={2}
                          className="w-full resize-none rounded-md border border-border/60 bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                        />
                        {commentAttachments.length > 0 && (
                          <div className="flex flex-wrap gap-2 rounded-md border border-border/50 bg-card p-2">
                            {commentAttachments.map((att, idx) => (
                              <div key={idx} className="group relative size-14 overflow-hidden rounded-md border border-border/50 bg-muted/30">
                                {att.file.type.startsWith("image") ? (
                                  <img src={att.previewUrl} alt={att.file.name} className="size-full object-cover" />
                                ) : (
                                  <div className="flex size-full items-center justify-center bg-muted text-[10px] text-muted-foreground p-1 text-center truncate">
                                    {att.file.name}
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={() => removeAttachment(idx)}
                                  className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow hover:bg-destructive/90"
                                >
                                  <X size={10} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="flex items-center justify-between">
                          <Button variant="ghost" size="sm" className="h-7 px-2 text-sm" onClick={handleFileSelect}>
                            <ImageIcon size={14} className="mr-1" />
                            Attach
                          </Button>
                          <Button size="sm" className="h-7 text-sm" onClick={handleSendComment} disabled={commentSending}>
                            {commentSending ? "Saving…" : "Comment"}
                          </Button>
                        </div>
                      </div>
                    </div>
                    <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileChange} />
                  </div>
                </div>

                {/* Jira-style details sidebar */}
                <aside className="w-full shrink-0 overflow-y-auto border-t border-border/40 bg-muted/20 lg:h-full lg:w-[280px] lg:border-l lg:border-t-0">
                  <div className="space-y-4 p-4">
                    <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Details</p>

                    <DetailField label="Status">
                      {isEditing ? (
                        <Select value={editedStatus} onValueChange={(v) => setEditedStatus(v as Task["status"])}>
                          <SelectTrigger className="h-9 border-border/60 bg-card text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="todo">To Do</SelectItem>
                            <SelectItem value="in-progress">In Progress</SelectItem>
                            <SelectItem value="review">Review</SelectItem>
                            <SelectItem value="done">Done</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-card px-2 py-1 text-sm font-medium shadow-sm">
                          {statusConfig[task.status].icon}
                          {statusConfig[task.status].label}
                        </span>
                      )}
                    </DetailField>

                    <DetailField label="Priority">
                      {isEditing ? (
                        <Select value={editedPriority} onValueChange={(v) => setEditedPriority(v as Task["priority"])}>
                          <SelectTrigger className="h-9 border-border/60 bg-card text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="low">Low</SelectItem>
                            <SelectItem value="medium">Medium</SelectItem>
                            <SelectItem value="high">High</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium capitalize",
                            (priorityConfig[task.priority as keyof typeof priorityConfig] || priorityConfig.medium).class
                          )}
                        >
                          {(priorityConfig[task.priority as keyof typeof priorityConfig] || priorityConfig.medium).icon}
                          {task.priority || "medium"}
                        </span>
                      )}
                    </DetailField>

                    <DetailField label="Blocked">
                      {isEditing ? (
                        <div className="space-y-2">
                          <label className="flex items-center gap-2 text-sm">
                            <Checkbox
                              checked={editedIsBlocked}
                              onCheckedChange={(v) => {
                                const on = v === true;
                                setEditedIsBlocked(on);
                                if (!on) setEditedBlockedBy([]);
                              }}
                            />
                            <span className="font-medium">Mark as blocked</span>
                          </label>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="outline"
                                className="h-9 w-full justify-start border-border/60 bg-card text-left text-sm font-normal"
                              >
                                {editedBlockedBy.length > 0
                                  ? `Blocked by ${editedBlockedBy.length} task(s)`
                                  : "Blocked by… (optional)"}
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="max-h-[280px] w-[280px] overflow-y-auto">
                              {allTasks
                                .filter((t) => t.id !== task.id)
                                .map((t) => (
                                  <DropdownMenuCheckboxItem
                                    key={t.id}
                                    checked={editedBlockedBy.includes(t.id)}
                                    onSelect={(e) => e.preventDefault()}
                                    onCheckedChange={() => toggleBlockedBy(t.id)}
                                  >
                                    <span className="truncate text-sm">{t.title}</span>
                                  </DropdownMenuCheckboxItem>
                                ))}
                              {allTasks.filter((t) => t.id !== task.id).length === 0 && (
                                <p className="px-2 py-1.5 text-sm text-muted-foreground">
                                  No other tasks yet
                                </p>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      ) : isEffectivelyBlocked(task) ? (
                        <div className="space-y-1.5">
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-sm font-semibold text-amber-700 dark:text-amber-400">
                            <Ban size={12} />
                            Blocked
                          </span>
                          {(task.blockedBy?.length ?? 0) > 0 && (
                            <ul className="space-y-1 text-sm text-muted-foreground">
                              {task.blockedBy!.map((id) => {
                                const blocker = allTasks.find((t) => t.id === id);
                                return (
                                  <li key={id} className="truncate">
                                    ← {blocker?.title || id.slice(-6)}
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">Not blocked</span>
                      )}
                    </DetailField>

                    <DetailField label="Labels">
                      {isEditing ? (
                        <TaskLabelPicker
                          mode="edit"
                          value={editedLabels}
                          onChange={setEditedLabels}
                          className="h-9 w-full justify-start border border-border/60 bg-card px-3"
                        />
                      ) : (task.labels?.length ?? 0) > 0 ? (
                        <TaskLabelBadges labelIds={task.labels} labels={orgLabels} max={8} />
                      ) : (
                        <span className="text-sm text-muted-foreground">None</span>
                      )}
                    </DetailField>

                    <DetailField label="Assignees">
                      {isEditing ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline" className="h-9 w-full justify-start border-border/60 bg-card text-left text-sm font-normal">
                              {editedAssignees.length > 0 ? (
                                <span className="truncate">
                                  {editedAssignees
                                    .map((id) => teamMembers?.find((m) => m.id === id)?.firstName)
                                    .filter(Boolean)
                                    .join(", ")}
                                </span>
                              ) : (
                                <span className="text-muted-foreground">Unassigned</span>
                              )}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent className="max-h-[280px] w-[260px] overflow-y-auto">
                            {teamMembers?.map((member) => (
                              <DropdownMenuCheckboxItem
                                key={member.id}
                                checked={editedAssignees.includes(member.id)}
                                onSelect={(e) => e.preventDefault()}
                                onCheckedChange={() => toggleAssignee(member.id)}
                              >
                                <span className="text-sm">
                                  {member.firstName} {member.lastName}
                                </span>
                              </DropdownMenuCheckboxItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : assignedMembers.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {assignedMembers.map((member) => (
                            <div key={member.id} className="flex items-center gap-1.5 rounded-md bg-card px-2 py-1 shadow-sm">
                              <Avatar className="size-5">
                                <AvatarFallback className="bg-primary text-[8px] font-bold text-primary-foreground">
                                  {member.firstName[0]}
                                  {member.lastName[0]}
                                </AvatarFallback>
                              </Avatar>
                              <span className="text-sm font-medium">
                                {member.firstName} {member.lastName}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">Unassigned</span>
                      )}
                    </DetailField>

                    <DetailField label="Project">
                      {isEditing ? (
                        <Select value={editedProjectId || "none"} onValueChange={(v) => setEditedProjectId(v === "none" ? null : v)}>
                          <SelectTrigger className="h-9 border-border/60 bg-card text-sm">
                            <SelectValue placeholder="None" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">None</SelectItem>
                            {projects?.map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.title}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : linkedProject ? (
                        <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                          <Target size={12} />
                          {linkedProject.title}
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">None</span>
                      )}
                    </DetailField>

                    <DetailField label="Team">
                      {isEditing ? (
                        <Select value={editedTeamId || "none"} onValueChange={(v) => setEditedTeamId(v === "none" ? null : v)}>
                          <SelectTrigger className="h-9 border-border/60 bg-card text-sm">
                            <SelectValue placeholder="None" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">None</SelectItem>
                            {teams?.map((t) => (
                              <SelectItem key={t.id} value={t.id}>
                                {t.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : linkedTeam ? (
                        <span className="inline-flex items-center gap-1 text-sm font-medium">
                          <User size={12} />
                          {linkedTeam.name}
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">None</span>
                      )}
                    </DetailField>

                    {task.dueDate && (
                      <DetailField label="Due date">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 text-sm",
                            isOverdue ? "font-medium text-destructive" : "text-foreground"
                          )}
                        >
                          <Calendar size={12} />
                          {task.dueDate}
                        </span>
                      </DetailField>
                    )}

                    {customFieldDefs.map((field) => {
                      const value = task.customFields?.[field.key];
                      if (value == null || value === "") return null;
                      return (
                        <DetailField key={field.id} label={field.name}>
                          <span className="text-sm font-medium">{String(value)}</span>
                        </DetailField>
                      );
                    })}
                  </div>
                </aside>
              </div>
            </TabsContent>

            <TabsContent
              value="history"
              className="absolute inset-0 m-0 mt-0 flex h-full flex-col overflow-hidden focus-visible:outline-none focus-visible:ring-0 data-[state=inactive]:hidden"
            >
              <div className="custom-scrollbar h-full min-h-0 overflow-y-auto p-5 md:p-6">
                {isHistoryLoading ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex animate-pulse gap-3">
                        <div className="size-8 rounded-full bg-muted" />
                        <div className="flex-1 space-y-2 py-0.5">
                          <div className="h-3 w-1/3 rounded bg-muted" />
                          <div className="h-3 w-2/3 rounded bg-muted" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : history.length === 0 ? (
                  <p className="py-12 text-center text-sm text-muted-foreground">No activity yet.</p>
                ) : (
                  <div className="space-y-0">
                    {history.map((event, index) => (
                      <div key={event.id} className="relative flex gap-3 pb-6 last:pb-0">
                        {index < history.length - 1 && (
                          <div className="absolute bottom-0 left-4 top-8 w-px bg-border/60" />
                        )}
                        <Avatar className="size-8 shrink-0">
                          <AvatarImage src={event.userAvatarUrl} />
                          <AvatarFallback className="bg-muted text-[10px] font-bold text-muted-foreground">
                            {initialsFromDisplayName(event.userName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1 pt-0.5">
                          <p className="text-sm text-foreground">
                            <span className="font-semibold">{event.userName || "System"}</span>{" "}
                            <span className="text-muted-foreground">{event.action}</span>
                          </p>
                          {event.fromValue && event.toValue && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm">
                              <span className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground line-through">
                                {String(event.fromValue)}
                              </span>
                              <ArrowRight size={10} className="text-muted-foreground" />
                              <span className="rounded bg-primary/10 px-1.5 py-0.5 font-medium text-primary">
                                {String(event.toValue)}
                              </span>
                            </div>
                          )}
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            {(() => {
                              try {
                                return formatDistanceToNow(new Date(event.timestamp), { addSuffix: true });
                              } catch {
                                return "recently";
                              }
                            })()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>
            </div>
          </Tabs>

        </DialogContent>
      </Dialog>

      {/* Full-screen Image/video lightbox */}
      <AnimatePresence>
        {lightboxMedia && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md cursor-zoom-out"
            onPointerDown={(e) => {
              // Prevent click from propagating to underlying dialog listeners
              e.stopPropagation();
            }}
            onClick={(e) => {
              e.stopPropagation();
              setLightboxMedia(null);
            }}
          >
            <div
              className="max-w-5xl max-h-[90vh] flex items-center justify-center cursor-default"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
            >
              {lightboxMedia.type === "image" ? (
                <img src={lightboxMedia.url} alt={lightboxMedia.name} className="max-w-full max-h-full object-contain rounded-lg shadow-2xl" />
              ) : (
                <video src={lightboxMedia.url} controls autoPlay className="max-w-full max-h-full rounded-lg shadow-2xl" />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AlertDialog
        open={submissionToDeleteIndex !== null}
        onOpenChange={(open) => !open && setSubmissionToDeleteIndex(null)}
      >
        <AlertDialogContent className="rounded-xl sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-bold text-foreground">
              Delete Submission
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-relaxed text-muted-foreground">
              Are you sure you want to delete this work submission? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel className="rounded-lg">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteSubmission}
              disabled={isDeletingSubmission}
              className="rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeletingSubmission ? "Deleting…" : "Delete submission"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
