import { useState, useEffect, useRef, useMemo } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import { uploadOrgFile } from "@/lib/upload";
import { useTeamMembers } from "@/hooks/useTeam";
import { Task } from "./TaskCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSprints, Sprint, useTasks } from "@/hooks/useTasks";
import { useProjects } from "@/hooks/useProjects";
import { useTeams } from "@/hooks/useTeams";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DatePicker } from "@/components/ui/date-picker";
import { X, Upload, FileText, Flag, User, Calendar, CheckCircle2, Clock, Circle, Target, Hash, Zap, Bug, CheckSquare, CornerDownRight, Plus, Loader2, Users, Layers, Paperclip } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { resolveAssigneeIds } from "@shared/assignees";
import { TaskLabelPicker } from "@/components/tasks/TaskLabelPicker";
import { useCustomFields } from "@/hooks/useCustomFields";

interface TaskFormProps {
  open: boolean;
  task?: Task;
  defaultProjectId?: string | null;
  defaultTeamId?: string | null;
  onClose: () => void;
  onSave: (task: Omit<Task, "id">) => void;
}

export function TaskForm({ open, task, defaultProjectId, defaultTeamId, onClose, onSave }: TaskFormProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: teamMembers } = useTeamMembers(user?.id);
  const { data: sprints } = useSprints();
  const { data: projects } = useProjects();
  const { data: teams } = useTeams();
  const { data: customFieldDefs = [] } = useCustomFields();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    status: "todo" as Task["status"],
    priority: "medium" as Task["priority"],
    type: "task" as Task["type"],
    dueDate: "",
    storyPoints: 0,
    sprintId: "" as string | null | undefined,
    parentId: "" as string | null | undefined,
    projectId: "" as string | null | undefined,
    teamId: "" as string | null | undefined,
    assignees: [] as string[],
    labels: [] as string[],
    customFields: {} as Record<string, string | number | boolean | null>,
  });

  useEffect(() => {
    if (!open) return;
    if (task) {
      setFormData({
        title: task.title,
        description: task.description,
        status: task.status,
        priority: task.priority,
        type: task.type || "task",
        dueDate: task.dueDate || "",
        storyPoints: task.storyPoints || 0,
        sprintId: task.sprintId || "",
        parentId: task.parentId || "",
        projectId: task.projectId || "",
        teamId: task.teamId || "",
        assignees: resolveAssigneeIds(task.assignees, teamMembers),
        labels: task.labels || [],
        customFields: task.customFields ?? {},
      });
      setAttachments([]);
    } else {
      const activeSprint = sprints?.find((s) => s.status === "ACTIVE");
      setFormData({
        title: "",
        description: "",
        status: "todo",
        priority: "low" as Task["priority"],
        type: "task" as Task["type"],
        dueDate: "",
        storyPoints: 0,
        sprintId: activeSprint?.id ?? "backlog",
        parentId: "",
        projectId: defaultProjectId || "",
        teamId: defaultTeamId || "",
        assignees: [],
        labels: [],
        customFields: {},
      });
      setAttachments([]);
    }
  }, [task, open, sprints, teamMembers, defaultProjectId, defaultTeamId]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ 
      ...prev, 
      [name]: name === "storyPoints" ? parseInt(value) || 0 : value 
    }));
  };

  const handleSelectChange = (name: string, value: string) => {
    setFormData((prev) => ({ ...prev, [name]: value === "backlog" || value === "none" ? null : value }));
  };

  const toggleAssignee = (memberId: string) => {
    setFormData((prev) => {
      const isAssigned = prev.assignees.includes(memberId);
      if (isAssigned) {
        return { ...prev, assignees: prev.assignees.filter((id) => id !== memberId) };
      } else {
        return { ...prev, assignees: [...prev.assignees, memberId] };
      }
    });
  };

  const handleAttachmentClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setAttachments((prev) => [...prev, ...files]);
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const sprintId = formData.sprintId === "backlog" || formData.sprintId === "" || !formData.sprintId
        ? null
        : formData.sprintId;
        
      const uploadedAttachments: { type: "image" | "video"; url: string; name: string }[] = [];
      for (const file of attachments) {
        const { url } = await uploadOrgFile(file, {
          source: "task",
          queryClient,
          userId: user?.id,
        });
        uploadedAttachments.push({
          type: file.type.startsWith("image") ? "image" : "video",
          url,
          name: file.name,
        });
      }

      const existingAttachments = task?.attachments ?? [];
      const allAttachments =
        uploadedAttachments.length > 0
          ? [...existingAttachments, ...uploadedAttachments]
          : existingAttachments;

      onSave({
        ...formData,
        sprintId,
        parentId: formData.parentId || null,
        projectId: formData.projectId || null,
        teamId: formData.teamId || null,
        assignees: formData.assignees,
        ...(allAttachments.length > 0 ? { attachments: allAttachments } : {}),
      });
      onClose();
    } catch (error) {
      console.error("Task creation error:", error);
      toast({
        title: "Upload Failed",
        description: error instanceof Error ? error.message : "Failed to upload attachments",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const typeOptions = [
    { value: "epic", label: "Epic", icon: <Zap size={14} className="text-purple-500 fill-purple-500" /> },
    { value: "story", label: "Story", icon: <FileText size={14} className="text-emerald-500 fill-emerald-500" /> },
    { value: "task", label: "Task", icon: <CheckSquare size={14} className="text-primary" /> },
    { value: "bug", label: "Bug", icon: <Bug size={14} className="text-red-500 fill-red-500" /> },
    { value: "sub-task", label: "Sub-task", icon: <CornerDownRight size={14} className="text-muted-foreground" /> },
  ];

  const { data: allTasks } = useTasks();
  const parentOptions = useMemo(() => {
    if (!allTasks) return [];
    if (formData.type === "story") return allTasks.filter(t => t.type === "epic");
    if (formData.type === "sub-task") return allTasks.filter(t => t.type === "story" || t.type === "task" || t.type === "bug");
    return [];
  }, [allTasks, formData.type]);

  const statusOptions = [
    { value: "todo", label: "To Do", icon: <Circle size={14} className="text-amber-500" /> },
    { value: "in-progress", label: "In Progress", icon: <Clock size={14} className="text-primary" /> },
    { value: "review", label: "Review", icon: <FileText size={14} className="text-indigo-500" /> },
    { value: "done", label: "Done", icon: <CheckCircle2 size={14} className="text-emerald-500" /> },
  ];

  const priorityOptions = [
    { value: "low", label: "Low", color: "text-muted-foreground" },
    { value: "medium", label: "Medium", color: "text-amber-500" },
    { value: "high", label: "High", color: "text-red-500" },
  ];

  const selectedType = typeOptions.find((opt) => opt.value === formData.type);
  const selectedStatus = statusOptions.find((opt) => opt.value === formData.status);
  const selectedPriority = priorityOptions.find((opt) => opt.value === formData.priority);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="flex max-md:max-h-[90dvh] min-w-0 flex-col gap-0 overflow-hidden border-border/40 p-0 shadow-[0_24px_60px_rgba(15,23,42,0.15)] max-md:w-[calc(100vw-1rem)] max-md:max-w-[calc(100vw-1rem)] max-md:overflow-x-hidden sm:max-w-[680px]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          <div className="absolute -right-12 -top-12 size-40 rounded-lg bg-primary/[0.07] blur-3xl" />
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-primary/50 via-violet-500/25 to-emerald-500/30" />

        <DialogHeader className="sticky top-0 z-10 shrink-0 space-y-0 border-b border-border/40 bg-card/80 p-6 pr-12 text-left max-md:py-3 max-md:pl-4 max-md:pr-12 md:p-8 md:pr-14">
          <div className="max-md:space-y-2">
            <div className="flex items-center gap-2.5 md:items-start md:gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary shadow-sm max-md:size-9">
                <CheckSquare className="size-5 max-md:size-4" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <DialogTitle className="text-xl font-extrabold leading-tight tracking-tight text-foreground max-md:text-base md:text-2xl">
                  {task ? "Edit task" : "Create new task"}
                </DialogTitle>
                <DialogDescription className="text-sm leading-relaxed text-muted-foreground max-md:hidden">
                  {task ? "Update the task details below." : "Add a new task to your project."}
                </DialogDescription>
                {formData.title.trim() && (
                  <div className="hidden flex-wrap gap-2 pt-2 md:flex">
                    <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-sm font-semibold text-primary">
                      {selectedType?.icon}
                      {formData.title.trim()}
                    </span>
                    {selectedType && (
                      <span className="inline-flex items-center rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold capitalize text-muted-foreground">
                        {selectedType.label}
                      </span>
                    )}
                    {selectedPriority && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold capitalize text-muted-foreground">
                        <Flag size={12} className={selectedPriority.color} />
                        {selectedPriority.label}
                      </span>
                    )}
                    {selectedStatus && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold text-muted-foreground">
                        {selectedStatus.icon}
                        {selectedStatus.label}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="custom-scrollbar min-h-0 flex-1 overflow-x-hidden overflow-y-auto max-lg:max-h-[calc(90dvh-5.5rem)] lg:max-h-[min(68vh,620px)]">
            <div className="space-y-8 p-6 max-md:space-y-6 max-md:p-4 md:p-8">
              {/* Task details */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <FileText className="size-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Task details
                  </h3>
                </div>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-[140px_1fr]">
                    <div className="space-y-2">
                      <Label htmlFor="type" className="text-sm font-semibold text-foreground">
                        Type
                      </Label>
                      <Select
                        value={formData.type}
                        onValueChange={(value) => handleSelectChange("type", value)}
                      >
                        <SelectTrigger className="h-11 border-border/60 bg-muted/30">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {typeOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              <div className="flex items-center gap-2">
                                {opt.icon}
                                {opt.label}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="title" className="text-sm font-semibold text-foreground">
                        Title *
                      </Label>
                      <Input
                        id="title"
                        name="title"
                        value={formData.title}
                        onChange={handleChange}
                        placeholder="Enter task title"
                        required
                        className="h-11 border-border/60 bg-muted/30 focus-visible:ring-primary/30"
                      />
                    </div>
                  </div>

                  {(formData.type === "story" || formData.type === "sub-task") && (
                    <div className="space-y-2 animate-in fade-in slide-in-from-top-1">
                      <Label htmlFor="parentId" className="text-sm font-semibold text-foreground">
                        {formData.type === "story" ? "Parent epic" : "Parent issue"}
                      </Label>
                      <Select
                        value={formData.parentId || "none"}
                        onValueChange={(value) => handleSelectChange("parentId", value === "none" ? null : value)}
                      >
                        <SelectTrigger className="h-11 border-border/60 bg-muted/30">
                          <SelectValue placeholder="Select parent..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No Parent</SelectItem>
                          {parentOptions.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[10px] opacity-50">DEV-{p.id.slice(-4)}</span>
                                {p.title}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="description" className="text-sm font-semibold text-foreground">
                      Description
                    </Label>
                    <textarea
                      id="description"
                      name="description"
                      value={formData.description}
                      onChange={handleChange}
                      placeholder="Describe your task..."
                      rows={4}
                      className="w-full resize-none rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </div>
                </div>
              </section>

              {/* Organization */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Layers className="size-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Organization
                  </h3>
                </div>
                <div className="grid grid-cols-1 gap-4 rounded-lg border border-border/40 bg-muted/20 p-4 max-md:p-3 lg:grid-cols-2 md:p-5">
                  <div className="space-y-2">
                    <Label htmlFor="projectId" className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Target className="size-3.5 text-muted-foreground" />
                      Project
                    </Label>
                    <Select
                      value={formData.projectId || "none"}
                      onValueChange={(value) => handleSelectChange("projectId", value === "none" ? "" : value)}
                    >
                      <SelectTrigger className="h-11 border-border/60 bg-card/80">
                        <SelectValue placeholder="Select project" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No Project</SelectItem>
                        {projects?.map((project) => (
                          <SelectItem key={project.id} value={project.id}>
                            {project.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="teamId" className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Users className="size-3.5 text-muted-foreground" />
                      Team
                    </Label>
                    <Select
                      value={formData.teamId || "none"}
                      onValueChange={(value) => handleSelectChange("teamId", value === "none" ? "" : value)}
                    >
                      <SelectTrigger className="h-11 border-border/60 bg-card/80">
                        <SelectValue placeholder="Select team" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No Team</SelectItem>
                        {teams?.map((team) => (
                          <SelectItem key={team.id} value={team.id}>
                            {team.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </section>

              {/* Status & assignment */}
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Clock className="size-4 text-primary" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                      Status & assignment
                    </h3>
                  </div>
                  {formData.assignees.length > 0 && (
                    <span className="rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold tabular-nums text-muted-foreground">
                      {formData.assignees.length} assigned
                    </span>
                  )}
                </div>
                <div className="space-y-4 rounded-lg border border-border/40 bg-muted/20 p-4 max-md:p-3 md:p-5">
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="status" className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <Circle className="size-3.5 text-muted-foreground" />
                        Status
                      </Label>
                      <Select
                        value={formData.status}
                        onValueChange={(value) => handleSelectChange("status", value)}
                      >
                        <SelectTrigger className="h-11 border-border/60 bg-card/80">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {statusOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              <div className="flex items-center gap-2">
                                {option.icon}
                                {option.label}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="priority" className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <Flag className="size-3.5 text-muted-foreground" />
                        Priority
                      </Label>
                      <Select
                        value={formData.priority}
                        onValueChange={(value) => handleSelectChange("priority", value)}
                      >
                        <SelectTrigger className="h-11 border-border/60 bg-card/80">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {priorityOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              <div className="flex items-center gap-2">
                                <Flag size={12} className={option.color} />
                                {option.label}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="assignees" className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <User className="size-3.5 text-muted-foreground" />
                        Assignees
                      </Label>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="outline"
                            className="h-11 w-full justify-start border-border/60 bg-card/80 text-left font-normal hover:bg-muted/50 focus:ring-primary/30"
                          >
                            {formData.assignees.length === 0 ? (
                              <span className="text-muted-foreground">Unassigned</span>
                            ) : (
                              <div className="flex items-center gap-2 overflow-hidden">
                                <div className="flex -space-x-2 overflow-hidden">
                                  {formData.assignees.slice(0, 5).map((id) => {
                                    const member = teamMembers?.find((m) => m.id === id);
                                    if (!member) return null;
                                    return (
                                      <Avatar key={id} className="size-6 border-0 ring-2 ring-card">
                                        <AvatarFallback className="bg-primary text-[10px] font-bold text-primary-foreground">
                                          {member.firstName[0]}{member.lastName[0]}
                                        </AvatarFallback>
                                      </Avatar>
                                    );
                                  })}
                                </div>
                                {formData.assignees.length > 5 && (
                                  <div className="flex size-6 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground ring-2 ring-card">
                                    +{formData.assignees.length - 5}
                                  </div>
                                )}
                                <span className="ml-1 truncate text-sm text-muted-foreground">
                                  {formData.assignees.length} assigned
                                </span>
                              </div>
                            )}
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="max-h-[300px] w-[300px] overflow-y-auto border-border/40">
                          <DropdownMenuCheckboxItem
                            checked={formData.assignees.length === 0}
                            onSelect={(e) => e.preventDefault()}
                            onCheckedChange={() => setFormData((prev) => ({ ...prev, assignees: [] }))}
                            className=""
                          >
                            Unassigned
                          </DropdownMenuCheckboxItem>
                          {teamMembers?.map((member) => (
                            <DropdownMenuCheckboxItem
                              key={member.id}
                              checked={formData.assignees.includes(member.id)}
                              onSelect={(e) => e.preventDefault()}
                              onCheckedChange={() => toggleAssignee(member.id)}
                              className=""
                            >
                              <div className="flex items-center gap-2">
                                <Avatar className="h-6 w-6">
                                  <AvatarFallback className="bg-primary text-[10px] font-bold text-primary-foreground">
                                    {member.firstName[0]}{member.lastName[0]}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex flex-col">
                                  <span className="text-sm font-medium">{member.firstName} {member.lastName}</span>
                                  <span className="text-[10px] text-muted-foreground">{member.email}</span>
                                </div>
                              </div>
                            </DropdownMenuCheckboxItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="dueDate" className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <Calendar className="size-3.5 text-muted-foreground" />
                        Due date
                      </Label>
                      <DatePicker
                        id="dueDate"
                        name="dueDate"
                        value={formData.dueDate}
                        onChange={(value) => setFormData((prev) => ({ ...prev, dueDate: value }))}
                        placeholder="Select due date"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      Labels
                    </Label>
                    <TaskLabelPicker
                      mode="edit"
                      value={formData.labels}
                      onChange={(labels) => setFormData((prev) => ({ ...prev, labels }))}
                      className="h-11 w-full justify-start border border-border/60 bg-card/80 px-3 hover:bg-muted/50"
                    />
                  </div>

                  {customFieldDefs.length > 0 && (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      {customFieldDefs.map((field) => {
                        const raw = formData.customFields?.[field.key];
                        const value = raw == null ? "" : String(raw);
                        const setValue = (next: string) =>
                          setFormData((prev) => ({
                            ...prev,
                            customFields: {
                              ...prev.customFields,
                              [field.key]:
                                next === ""
                                  ? null
                                  : field.type === "number"
                                    ? Number(next)
                                    : next,
                            },
                          }));
                        return (
                          <div key={field.id} className="space-y-2">
                            <Label
                              htmlFor={`cf-${field.key}`}
                              className="text-sm font-semibold text-foreground"
                            >
                              {field.name}
                            </Label>
                            {field.type === "select" ? (
                              <Select value={value} onValueChange={setValue}>
                                <SelectTrigger
                                  id={`cf-${field.key}`}
                                  className="h-11 border-border/60 bg-card/80"
                                >
                                  <SelectValue placeholder={`Select ${field.name}`} />
                                </SelectTrigger>
                                <SelectContent>
                                  {field.options.map((option) => (
                                    <SelectItem key={option} value={option}>
                                      {option}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : field.type === "date" ? (
                              <DatePicker
                                id={`cf-${field.key}`}
                                name={`cf-${field.key}`}
                                value={value}
                                onChange={setValue}
                                placeholder={`Select ${field.name}`}
                              />
                            ) : (
                              <Input
                                id={`cf-${field.key}`}
                                type={field.type === "number" ? "number" : "text"}
                                value={value}
                                onChange={(e) => setValue(e.target.value)}
                                placeholder={field.name}
                                className="h-11 border-border/60 bg-card/80 focus-visible:ring-primary/30"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>

              {/* Estimation */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Hash className="size-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Estimation
                  </h3>
                </div>
                <div
                  className={cn(
                    "rounded-lg border border-border/40 bg-muted/20 p-4 max-md:p-3 md:p-5",
                    task ? "grid grid-cols-1 gap-4 lg:grid-cols-2" : "space-y-4"
                  )}
                >
                  {task && (
                    <div className="space-y-2">
                      <Label htmlFor="sprintId" className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <Target className="size-3.5 text-muted-foreground" />
                        Sprint
                      </Label>
                      <Select
                        value={formData.sprintId || "backlog"}
                        onValueChange={(value) => handleSelectChange("sprintId", value)}
                      >
                        <SelectTrigger className="h-11 border-border/60 bg-card/80">
                          <SelectValue placeholder="Select sprint" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="backlog">Backlog</SelectItem>
                          {sprints?.map((sprint) => (
                            <SelectItem key={sprint.id} value={sprint.id}>
                              {sprint.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="storyPoints" className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Hash className="size-3.5 text-muted-foreground" />
                      Story points
                    </Label>
                    <Input
                      id="storyPoints"
                      name="storyPoints"
                      type="number"
                      min="0"
                      value={formData.storyPoints}
                      onChange={handleChange}
                      placeholder="Estimation"
                      className="h-11 border-border/60 bg-card/80 focus-visible:ring-primary/30"
                    />
                  </div>
                </div>
              </section>

              {/* Attachments */}
              <section className="min-w-0 space-y-4">
                <div className="flex items-center gap-2">
                  <Paperclip className="size-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Attachments
                  </h3>
                </div>
                <div className="min-w-0 space-y-3 rounded-lg border border-border/40 bg-muted/20 p-4 max-md:p-3 md:p-5">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleAttachmentClick}
                    className="h-11 w-full border-2 border-dashed border-border/60 bg-card/60 transition-colors hover:border-primary hover:bg-primary/5"
                  >
                    <Upload size={16} className="mr-2 text-primary" />
                    <span className="text-muted-foreground">Add images or videos</span>
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    onChange={handleFileChange}
                    className="hidden"
                    title="Upload attachments"
                  />

                  <AnimatePresence>
                    {attachments.length > 0 && (
                      <motion.div
                        className="min-w-0 w-full space-y-2"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                      >
                        {attachments.map((file, idx) => (
                          <motion.div
                            key={idx}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 10 }}
                            className="flex min-w-0 max-w-full items-center gap-2 overflow-hidden rounded-lg border border-border/40 bg-card/80 p-3 text-sm"
                          >
                            <div className="min-w-0 flex-1 overflow-hidden">
                              <span className="block truncate text-foreground" title={file.name}>
                                {file.name}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeAttachment(idx)}
                              className="flex-shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:text-destructive"
                              title="Remove attachment"
                            >
                              <X size={16} />
                            </button>
                          </motion.div>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </section>
            </div>

            <DialogFooter className="border-t border-border/40 bg-muted/20 px-6 py-5 max-md:px-4 max-md:py-3 lg:hidden md:px-8">
              <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="hidden text-sm text-muted-foreground sm:block">
                  {formData.title.trim()
                    ? task
                      ? "Save changes to this task."
                      : "Ready to add this task to your board."
                    : "Task title is required to continue."}
                </p>
                <div className="flex w-full items-center justify-end gap-3 max-md:gap-2 sm:w-auto">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onClose}
                    className="h-11 flex-1 border-border/60 px-6 font-semibold max-md:h-9 max-md:px-4 max-md:text-sm sm:flex-none"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="h-11 min-w-[160px] flex-1 bg-primary px-8 font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 max-md:h-9 max-md:min-w-0 max-md:px-4 max-md:text-sm sm:flex-none"
                  >
                    {isSubmitting ? (
                      <Loader2 className="mr-2 size-4 animate-spin" />
                    ) : !task ? (
                      <Plus className="mr-2 size-4" />
                    ) : null}
                    {isSubmitting ? "Saving..." : task ? "Update task" : "Create task"}
                  </Button>
                </div>
              </div>
            </DialogFooter>
          </div>

          <DialogFooter className="hidden shrink-0 border-t border-border/40 bg-muted/20 px-6 py-5 md:px-8 lg:block">
            <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="hidden text-sm text-muted-foreground sm:block">
                {formData.title.trim()
                  ? task
                    ? "Save changes to this task."
                    : "Ready to add this task to your board."
                  : "Task title is required to continue."}
              </p>
              <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  className="h-11 flex-1 border-border/60 px-6 font-semibold sm:flex-none"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-11 min-w-[160px] flex-1 bg-primary px-8 font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 sm:flex-none"
                >
                  {isSubmitting ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : !task ? (
                    <Plus className="mr-2 size-4" />
                  ) : null}
                  {isSubmitting ? "Saving..." : task ? "Update task" : "Create task"}
                </Button>
              </div>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
