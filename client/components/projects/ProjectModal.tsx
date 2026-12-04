import React, { useState, useEffect, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Project } from "@shared/api";
import {
  useUpdateProject,
  usePatchProjectSettings,
  usePatchProjectMemberRole,
} from "@/hooks/useProjects";
import { useMembers } from "@/hooks/useMembers";
import { useTeams } from "@/hooks/useTeams";
import { toast } from "sonner";
import {
  Briefcase,
  Calendar,
  Layout,
  FileText,
  Layers,
  Target,
  TrendingUp,
  Timer,
  Loader2,
  Activity,
  Crown,
  Users,
  Eye,
} from "lucide-react";
import {
  getEffectiveHealth,
  getProjectHealthColorClass,
  PROJECT_HEALTH_VALUES,
  PROJECT_LIFECYCLE_VALUES,
} from "@shared/projectHealth";
import {
  PROJECT_EFFORT_VALUES,
  PROJECT_PHASE_VALUES,
  PROJECT_PORTFOLIO_VALUES,
  PROJECT_PRIORITY_VALUES,
  normalizeProjectEffort,
  normalizeProjectPhase,
  normalizeProjectPortfolio,
  normalizeProjectPriority,
} from "@shared/projectEnums";
import { PROJECT_MEMBER_ROLES, type ProjectMemberRole } from "@shared/projectAccess";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { openTaskCount } from "@/lib/projectListFilters";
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

interface ProjectModalProps {
  project: Project;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

const toInputDateFormat = (dateStr: string) => {
  if (!dateStr) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;

  const parsed = Date.parse(dateStr);
  if (!isNaN(parsed)) {
    const d = new Date(parsed);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  if (/^\d+$/.test(dateStr)) {
    const dayNum = parseInt(dateStr, 10);
    if (dayNum >= 1 && dayNum <= 31) {
      const d = new Date();
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(dayNum).padStart(2, "0");
      return `${year}-${month}-${day}`;
    }
  }
  return "";
};

export function ProjectModal({ project, isOpen, onOpenChange }: ProjectModalProps) {
  const [title, setTitle] = useState(project.title);
  const [description, setDescription] = useState(project.description);
  const [lifecycleStatus, setLifecycleStatus] = useState(project.lifecycleStatus || "Active");
  const [portfolio, setPortfolio] = useState(normalizeProjectPortfolio(project.portfolio));
  const [phase, setPhase] = useState(normalizeProjectPhase(project.phase));
  const [priority, setPriority] = useState(normalizeProjectPriority(project.priority));
  const [effort, setEffort] = useState(normalizeProjectEffort(project.effort));
  const [dueDate, setDueDate] = useState(toInputDateFormat(project.dueDate || ""));
  const [healthOverride, setHealthOverride] = useState<string | null>(project.healthOverride ?? null);
  const [healthOverrideReason, setHealthOverrideReason] = useState(project.healthOverrideReason ?? "");
  const [ownerId, setOwnerId] = useState(project.ownerId || "");
  const [primaryTeamId, setPrimaryTeamId] = useState(project.primaryTeamId || "");
  const [completeConfirmOpen, setCompleteConfirmOpen] = useState(false);
  const [sprintVisibility, setSprintVisibility] = useState<"org" | "members">(
    project.settings?.sprintVisibility === "members" ? "members" : "org"
  );
  const { data: members = [] } = useMembers();
  const { data: teams = [] } = useTeams();

  useEffect(() => {
    if (isOpen) {
      setTitle(project.title);
      setDescription(project.description);
      setLifecycleStatus(project.lifecycleStatus || "Active");
      setPortfolio(normalizeProjectPortfolio(project.portfolio));
      setPhase(normalizeProjectPhase(project.phase));
      setPriority(normalizeProjectPriority(project.priority));
      setEffort(normalizeProjectEffort(project.effort));
      setDueDate(toInputDateFormat(project.dueDate || ""));
      setHealthOverride(project.healthOverride ?? null);
      setHealthOverrideReason(project.healthOverrideReason ?? "");
      setOwnerId(project.ownerId || "");
      setPrimaryTeamId(project.primaryTeamId || "");
      setSprintVisibility(
        project.settings?.sprintVisibility === "members" ? "members" : "org"
      );
      setCompleteConfirmOpen(false);
    }
  }, [isOpen, project]);

  const updateProject = useUpdateProject();
  const patchSettings = usePatchProjectSettings();
  const patchMemberRole = usePatchProjectMemberRole();
  const computedHealth = getEffectiveHealth(
    project.computedHealth ?? project.health ?? project.status,
    null
  );
  const displayedHealth = healthOverride
    ? getEffectiveHealth(computedHealth, healthOverride)
    : computedHealth;
  const remainingOpenTasks = openTaskCount(project);

  const memberRoleMap = useMemo(() => {
    const map = new Map<string, ProjectMemberRole>();
    for (const entry of project.memberRoles || []) {
      map.set(entry.userId, entry.role);
    }
    return map;
  }, [project.memberRoles]);

  const projectMembers = useMemo(() => {
    const ids = new Set(project.members || []);
    if (project.ownerId) ids.add(project.ownerId);
    for (const entry of project.memberRoles || []) ids.add(entry.userId);
    return members.filter((m) => ids.has(m.id));
  }, [members, project.members, project.memberRoles, project.ownerId]);

  const resolveMemberRole = (userId: string): ProjectMemberRole => {
    if (project.ownerId === userId) return "lead";
    return memberRoleMap.get(userId) || "contributor";
  };

  const saveProject = async () => {
    try {
      await updateProject.mutateAsync({
        id: project.id,
        title,
        description,
        lifecycleStatus,
        portfolio,
        phase,
        priority,
        effort,
        dueDate: dueDate || undefined,
        ownerId: ownerId || null,
        primaryTeamId: primaryTeamId || null,
        healthOverride: healthOverride || null,
        healthOverrideReason: healthOverride ? healthOverrideReason.trim() || null : null,
      });
      if (sprintVisibility !== (project.settings?.sprintVisibility || "org")) {
        await patchSettings.mutateAsync({
          id: project.id,
          sprintVisibility,
        });
      }
      toast.success("Project updated successfully");
      setCompleteConfirmOpen(false);
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update project");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const markingComplete =
      lifecycleStatus === "Completed" && project.lifecycleStatus !== "Completed";
    if (markingComplete && remainingOpenTasks > 0) {
      setCompleteConfirmOpen(true);
      return;
    }
    await saveProject();
  };

  return (
    <>
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-md:max-h-[90dvh] flex-col gap-0 overflow-hidden border-border/40 p-0 shadow-[0_24px_60px_rgba(15,23,42,0.15)] max-md:w-[calc(100vw-1rem)] max-md:max-w-[calc(100vw-1rem)] max-md:overflow-x-hidden sm:max-w-[680px]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          <div className="absolute -right-12 -top-12 size-40 rounded-lg bg-primary/[0.07] blur-3xl" />
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-primary/50 via-violet-500/25 to-emerald-500/30" />

        <DialogHeader className="sticky top-0 z-10 shrink-0 space-y-0 border-b border-border/40 bg-card/80 p-6 pr-12 text-left max-md:py-3 max-md:pl-4 max-md:pr-12 md:p-8 md:pr-14">
          <div className="flex items-start gap-4 max-md:items-center max-md:gap-2.5">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary shadow-sm max-md:size-8">
              <Briefcase className="size-5 max-md:size-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 md:block md:space-y-1.5">
                <DialogTitle className="text-xl font-extrabold tracking-tight text-foreground max-md:text-base md:text-2xl">
                  Edit project details
                </DialogTitle>
                {title.trim() && (
                  <div className="flex flex-wrap items-center gap-2 md:pt-2">
                    <Badge className={cn("text-[10px] uppercase text-white", getProjectHealthColorClass(displayedHealth))}>
                      {displayedHealth}
                    </Badge>
                    <span className="inline-flex items-center rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold text-muted-foreground max-md:px-2 max-md:py-0.5 max-md:text-xs">
                      {lifecycleStatus}
                    </span>
                  </div>
                )}
              </div>
              <DialogDescription className="text-sm leading-relaxed text-muted-foreground max-md:hidden">
                Update lifecycle, planning metadata, and optional health override.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="custom-scrollbar min-h-0 flex-1 overflow-x-hidden overflow-y-auto max-lg:max-h-[calc(90dvh-5.5rem)] lg:max-h-[min(68vh,620px)]">
            <div className="space-y-8 p-6 max-md:space-y-6 max-md:p-4 md:p-8">
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <FileText className="size-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Project details
                  </h3>
                </div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="project-title" className="text-sm font-semibold text-foreground">
                      Project title
                    </Label>
                    <Input
                      id="project-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="h-11 border-border/60 bg-muted/30 focus-visible:ring-primary/30"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="project-description" className="text-sm font-semibold text-foreground">
                      Description
                    </Label>
                    <Textarea
                      id="project-description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="min-h-[108px] resize-none border-border/60 bg-muted/30 focus-visible:ring-primary/30"
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Activity className="size-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Lifecycle & health
                  </h3>
                </div>
                <div className="space-y-4 rounded-lg border border-border/40 bg-muted/20 p-4 max-md:p-3 md:p-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label className="text-sm font-semibold text-foreground">Lifecycle status</Label>
                      <Select value={lifecycleStatus} onValueChange={setLifecycleStatus}>
                        <SelectTrigger className="h-11 border-border/60 bg-card/80">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PROJECT_LIFECYCLE_VALUES.map((value) => (
                            <SelectItem key={value} value={value}>
                              {value}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <Crown className="size-3.5 text-muted-foreground" />
                        Owner
                      </Label>
                      <Select value={ownerId || "none"} onValueChange={(v) => setOwnerId(v === "none" ? "" : v)}>
                        <SelectTrigger className="h-11 border-border/60 bg-card/80">
                          <SelectValue placeholder="Select owner" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Unassigned</SelectItem>
                          {members.map((m) => (
                            <SelectItem key={m.id} value={m.id}>
                              {m.firstName} {m.lastName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label className="text-sm font-semibold text-foreground">Computed health</Label>
                      <div className="flex h-11 items-center rounded-lg border border-border/60 bg-card/80 px-3 max-md:min-h-11 max-md:h-auto max-md:flex-wrap max-md:py-2">
                        <Badge className={cn("text-[10px] uppercase text-white", getProjectHealthColorClass(computedHealth))}>
                          {computedHealth}
                        </Badge>
                        <span className="ml-2 text-xs text-muted-foreground max-md:ml-0">From tasks & due dates</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-border/40 pt-4">
                    <Label className="text-sm font-semibold text-foreground">Manual health override (optional)</Label>
                    <Select
                      value={healthOverride ?? "none"}
                      onValueChange={(value) => setHealthOverride(value === "none" ? null : value)}
                    >
                      <SelectTrigger className="h-11 border-border/60 bg-card/80">
                        <SelectValue placeholder="Use computed health" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Use computed health</SelectItem>
                        {PROJECT_HEALTH_VALUES.map((value) => (
                          <SelectItem key={value} value={value}>
                            {value}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {healthOverride && (
                      <Textarea
                        placeholder="Reason for override (optional)"
                        value={healthOverrideReason}
                        onChange={(e) => setHealthOverrideReason(e.target.value)}
                        className="min-h-[72px] resize-none border-border/60 bg-card/80"
                      />
                    )}
                  </div>
                </div>
              </section>

              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Layers className="size-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Planning & scope
                  </h3>
                </div>
                <div className="grid grid-cols-1 gap-4 rounded-lg border border-border/40 bg-muted/20 p-4 sm:grid-cols-2 max-md:p-3 md:p-5">
                  <div className="space-y-2 sm:col-span-2">
                    <Label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Users className="size-3.5 text-muted-foreground" />
                      Primary team
                    </Label>
                    {teams.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No teams in this organization yet.
                      </p>
                    ) : (
                      <Select
                        value={primaryTeamId || "none"}
                        onValueChange={(value) => setPrimaryTeamId(value === "none" ? "" : value)}
                      >
                        <SelectTrigger className="h-11 border-border/60 bg-card/80">
                          <SelectValue placeholder="Select owning team" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Unassigned</SelectItem>
                          {teams.map((team) => (
                            <SelectItem key={team.id} value={team.id}>
                              {team.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Layout className="size-3.5 text-muted-foreground" />
                      Portfolio
                    </Label>
                    <Select value={portfolio} onValueChange={setPortfolio}>
                      <SelectTrigger className="h-11 border-border/60 bg-card/80">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PROJECT_PORTFOLIO_VALUES.map((value) => (
                          <SelectItem key={value} value={value}>
                            {value}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <TrendingUp className="size-3.5 text-muted-foreground" />
                      Phase
                    </Label>
                    <Select value={phase} onValueChange={setPhase}>
                      <SelectTrigger className="h-11 border-border/60 bg-card/80">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PROJECT_PHASE_VALUES.map((value) => (
                          <SelectItem key={value} value={value}>
                            {value}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Target className="size-3.5 text-muted-foreground" />
                      Priority
                    </Label>
                    <Select value={priority} onValueChange={setPriority}>
                      <SelectTrigger className="h-11 border-border/60 bg-card/80">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PROJECT_PRIORITY_VALUES.map((value) => (
                          <SelectItem key={value} value={value}>
                            {value}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Timer className="size-3.5 text-muted-foreground" />
                      Est. effort
                    </Label>
                    <Select value={effort} onValueChange={setEffort}>
                      <SelectTrigger className="h-11 border-border/60 bg-card/80">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PROJECT_EFFORT_VALUES.map((value) => (
                          <SelectItem key={value} value={value}>
                            {value}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2 sm:col-span-2">
                    <Label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Calendar className="size-3.5 text-muted-foreground" />
                      Target date
                    </Label>
                    <div className="relative">
                      <Calendar className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="h-11 cursor-pointer border-border/60 bg-card/80 pl-10 pr-4 text-sm focus-visible:ring-primary/30 dark:[color-scheme:dark]"
                      />
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Eye className="size-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Agile access
                  </h3>
                </div>
                <div className="space-y-4 rounded-lg border border-border/40 bg-muted/20 p-4 max-md:p-3 md:p-5">
                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-foreground">
                      Sprint visibility
                    </Label>
                    <Select
                      value={sprintVisibility}
                      onValueChange={(v: "org" | "members") => setSprintVisibility(v)}
                    >
                      <SelectTrigger className="h-11 border-border/60 bg-card/80">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="org">Entire organization</SelectItem>
                        <SelectItem value="members">Project members only</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Controls who can see sprints linked to this project.
                    </p>
                  </div>

                  <div className="space-y-3 border-t border-border/40 pt-4">
                    <div className="flex items-center gap-2">
                      <Users className="size-3.5 text-muted-foreground" />
                      <Label className="text-sm font-semibold text-foreground">
                        Member roles
                      </Label>
                    </div>
                    {projectMembers.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No members on this project yet.
                      </p>
                    ) : (
                      <ul className="divide-y divide-border/30 overflow-hidden rounded-lg border border-border/40 bg-card/60">
                        {projectMembers.map((m) => (
                          <li
                            key={m.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 max-md:flex-col max-md:items-stretch"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-foreground">
                                {m.firstName} {m.lastName}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                            </div>
                            <Select
                              value={resolveMemberRole(m.id)}
                              disabled={patchMemberRole.isPending}
                              onValueChange={(role: ProjectMemberRole) => {
                                void patchMemberRole
                                  .mutateAsync({
                                    id: project.id,
                                    userId: m.id,
                                    role,
                                  })
                                  .then(() => toast.success("Member role updated"))
                                  .catch((err) =>
                                    toast.error(
                                      err instanceof Error
                                        ? err.message
                                        : "Failed to update role"
                                    )
                                  );
                              }}
                            >
                              <SelectTrigger className="h-9 w-[140px] border-border/60 bg-muted/30 max-md:w-full">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {PROJECT_MEMBER_ROLES.map((role) => (
                                  <SelectItem key={role} value={role}>
                                    {role.charAt(0).toUpperCase() + role.slice(1)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </section>
            </div>

            <DialogFooter className="border-t border-border/40 bg-muted/20 px-6 py-5 max-md:px-4 max-md:py-3 lg:hidden md:px-8">
              <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="hidden text-sm text-muted-foreground sm:block">
                  {title.trim()
                    ? "Save changes to update this project."
                    : "Project title is required to continue."}
                </p>
                <div className="flex w-full items-center justify-end gap-3 max-md:gap-2 sm:w-auto">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    className="h-11 flex-1 border-border/60 px-6 font-semibold max-md:h-9 max-md:px-4 max-md:text-sm sm:flex-none"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="h-11 min-w-[160px] flex-1 bg-primary px-8 font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 max-md:h-9 max-md:min-w-0 max-md:px-4 max-md:text-sm sm:flex-none"
                    disabled={
                      updateProject.isPending || patchSettings.isPending || !title.trim()
                    }
                  >
                    {(updateProject.isPending || patchSettings.isPending) && (
                      <Loader2 className="mr-2 size-4 animate-spin" />
                    )}
                    {updateProject.isPending || patchSettings.isPending
                      ? "Saving..."
                      : "Save changes"}
                  </Button>
                </div>
              </div>
            </DialogFooter>
          </div>

          <DialogFooter className="hidden shrink-0 border-t border-border/40 bg-muted/20 px-6 py-5 md:px-8 lg:block">
            <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="hidden text-sm text-muted-foreground sm:block">
                {title.trim()
                  ? "Save changes to update this project."
                  : "Project title is required to continue."}
              </p>
              <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  className="h-11 flex-1 border-border/60 px-6 font-semibold sm:flex-none"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="h-11 min-w-[160px] flex-1 bg-primary px-8 font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 sm:flex-none"
                  disabled={
                    updateProject.isPending || patchSettings.isPending || !title.trim()
                  }
                >
                  {(updateProject.isPending || patchSettings.isPending) && (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  )}
                  {updateProject.isPending || patchSettings.isPending
                    ? "Saving..."
                    : "Save changes"}
                </Button>
              </div>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <AlertDialog open={completeConfirmOpen} onOpenChange={setCompleteConfirmOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Mark project as completed?</AlertDialogTitle>
          <AlertDialogDescription>
            This project still has {remainingOpenTasks} open{" "}
            {remainingOpenTasks === 1 ? "task" : "tasks"}. Completing the project does not close
            those tasks — you can finish or reassign them later from Tasks / Backlog.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <AlertDialogAction onClick={saveProject} disabled={updateProject.isPending}>
            Complete anyway
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
