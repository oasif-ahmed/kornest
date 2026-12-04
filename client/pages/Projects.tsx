import { useState, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import {
  Plus,
  Filter,
  MoreHorizontal,
  Clock,
  AlertCircle,
  TrendingUp,
  Layout,
  X,
  Search,
  Loader2,
  Users,
  Sparkles,
  Briefcase,
  CalendarDays,
  ArrowRight,
  Layers,
  Target,
  Timer,
  SlidersHorizontal,
  ChevronDown,
  Archive,
  ArchiveRestore,
} from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useProjects, useCreateProject, useUpdateProject } from "@/hooks/useProjects";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { useTeamMembers } from "@/hooks/useTeam";
import { useTeams } from "@/hooks/useTeams";
import { useMemberMap } from "@/hooks/useMemberMap";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { MetricsStrip } from "@/components/dashboard/MetricsStrip";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  filterProjects,
  hasActiveProjectListFilters,
  isProjectArchived,
  isProjectOverdue,
  projectHealth,
  sortProjects,
  type ProjectLifecycleFilter,
  type ProjectSort,
} from "@/lib/projectListFilters";
import { getProjectHealthColorClass, normalizeLifecycleStatus } from "@shared/projectHealth";
import {
  PROJECT_EFFORT_VALUES,
  PROJECT_PHASE_VALUES,
  PROJECT_PORTFOLIO_VALUES,
  PROJECT_PRIORITY_VALUES,
} from "@shared/projectEnums";
import { Project, Team, getTeamMemberIds } from "@shared/api";
import { format } from "date-fns";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const HEALTH_FILTER_OPTIONS = ["On Track", "At Risk", "Off Track", "Completed"] as const;

const SORT_OPTIONS: { value: ProjectSort; label: string }[] = [
  { value: "updated", label: "Recently updated" },
  { value: "due", label: "Due date" },
  { value: "name", label: "Project name" },
  { value: "progress", label: "Progress" },
];

function uniqueValues(projects: Project[], key: keyof Project): string[] {
  return [...new Set(projects.map((p) => String(p[key] || "")).filter(Boolean))].sort();
}

const DEFAULT_NEW_PROJECT = {
  title: "",
  description: "",
  dueDate: "",
  primaryTeamId: "",
  portfolio: "Core Product" as const,
  phase: "Planning" as const,
  priority: "Medium" as const,
  effort: "~3 Months" as const,
};

export default function Projects() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  const { user } = useAuth();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [showCreateDetails, setShowCreateDetails] = useState(false);
  const [assigneeSearchQuery, setAssigneeSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const { data: fetchedProjects = [], isLoading, isError, refetch } = useProjects();
  const { data: allMembers = [] } = useTeamMembers(user?.id);
  const { data: allTeams = [] } = useTeams();
  const createProjectMutation = useCreateProject();
  const updateProjectMutation = useUpdateProject();
  const memberById = useMemberMap();

  const [assignees, setAssignees] = useState<any[]>([]);

  const listSort = (searchParams.get("sort") as ProjectSort) || "updated";
  const listFilters = useMemo(
    () => ({
      search: searchParams.get("q") || "",
      status: searchParams.get("status") || "all",
      phase: searchParams.get("phase") || "all",
      priority: searchParams.get("priority") || "all",
      mine: searchParams.get("mine") === "1",
      overdue: searchParams.get("overdue") === "1",
      lifecycle: (searchParams.get("lifecycle") as ProjectLifecycleFilter) || "active",
      userId: user?.id,
    }),
    [searchParams, user?.id]
  );

  const updateListParams = (updates: Record<string, string | null>) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(updates).forEach(([key, value]) => {
          if (
            value == null ||
            value === "" ||
            value === "all" ||
            (key === "lifecycle" && value === "active")
          ) {
            next.delete(key);
          } else {
            next.set(key, value);
          }
        });
        return next;
      },
      { replace: true }
    );
  };

  const clearListFilters = () => {
    setSearchParams({}, { replace: true });
  };

  const displayProjects = useMemo(() => {
    const filtered = filterProjects(fetchedProjects, listFilters);
    return sortProjects(filtered, listSort);
  }, [fetchedProjects, listFilters, listSort]);

  const activeListFilters = hasActiveProjectListFilters(listFilters);
  const phaseOptions = useMemo(() => {
    const dynamic = uniqueValues(fetchedProjects, "phase");
    return dynamic.length > 0 ? dynamic : [...PROJECT_PHASE_VALUES];
  }, [fetchedProjects]);
  const priorityOptions = useMemo(() => {
    const dynamic = uniqueValues(fetchedProjects, "priority");
    return dynamic.length > 0 ? dynamic : [...PROJECT_PRIORITY_VALUES];
  }, [fetchedProjects]);

  const filteredMembers = allMembers
    .filter(
      (m) =>
        (m.firstName + " " + m.lastName).toLowerCase().includes(assigneeSearchQuery.toLowerCase()) ||
        m.email.toLowerCase().includes(assigneeSearchQuery.toLowerCase())
    )
    .filter((m) => !assignees.some((a) => a.id === m.id));

  const filteredTeams = allTeams.filter((t) =>
    t.name.toLowerCase().includes(assigneeSearchQuery.toLowerCase())
  );

  const [newProject, setNewProject] = useState(DEFAULT_NEW_PROJECT);

  const resetCreateForm = () => {
    setNewProject(DEFAULT_NEW_PROJECT);
    setAssignees([]);
    setAssigneeSearchQuery("");
    setIsSearchOpen(false);
    setShowCreateDetails(false);
  };

  const handleCreateModalOpenChange = (open: boolean) => {
    setIsCreateModalOpen(open);
    if (!open) resetCreateForm();
  };

  const handleCreateProject = async () => {
    if (!newProject.title.trim() || !newProject.primaryTeamId) return;
    try {
      await createProjectMutation.mutateAsync({
        title: newProject.title.trim(),
        description: newProject.description.trim() || undefined,
        dueDate: newProject.dueDate || undefined,
        portfolio: newProject.portfolio,
        phase: newProject.phase,
        priority: newProject.priority,
        effort: newProject.effort,
        primaryTeamId: newProject.primaryTeamId,
        members: assignees.map((a) => a.id),
      });
      setIsCreateModalOpen(false);
      resetCreateForm();
      toast({
        title: "Project Created",
        description: `${newProject.title.trim()} has been added to your pipeline.`,
      });
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Error",
        description: e instanceof Error ? e.message : "Failed to create project",
      });
    }
  };

  const activeProjectsCount = fetchedProjects.filter(
    (p) =>
      normalizeLifecycleStatus(p.lifecycleStatus) === "Active" ||
      normalizeLifecycleStatus(p.lifecycleStatus) === "Planning"
  ).filter((p) => !isProjectArchived(p)).length;
  const archivedCount = fetchedProjects.filter((p) => isProjectArchived(p)).length;
  const atRiskCount = fetchedProjects.filter(
    (p) => !isProjectArchived(p) && projectHealth(p) === "At Risk"
  ).length;
  const offTrackCount = fetchedProjects.filter(
    (p) => !isProjectArchived(p) && projectHealth(p) === "Off Track"
  ).length;

  const projectStatsPills = (
    <div className="flex flex-wrap gap-2">
      <span className="inline-flex items-center gap-2 rounded-full border border-border/40 bg-muted/30 px-3 py-2 text-sm font-semibold text-muted-foreground">
        <Layout className="size-3.5 text-primary" />
        <span className="tabular-nums text-foreground">{fetchedProjects.length}</span>
        total projects
      </span>
      {(atRiskCount > 0 || offTrackCount > 0) && (
        <span className="inline-flex items-center gap-2 rounded-full border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm font-semibold text-rose-600">
          <AlertCircle className="size-3.5" />
          <span className="tabular-nums">{atRiskCount + offTrackCount}</span>
          need attention
        </span>
      )}
    </div>
  );

  const newProjectButton = (
    <Button
      className="h-11 gap-2 bg-primary px-5 text-sm font-bold text-primary-foreground dark:text-foreground shadow-lg shadow-primary/20 hover:bg-primary/95"
      onClick={() => setIsCreateModalOpen(true)}
    >
      <Plus className="size-4" />
      New Project
      <ArrowRight className="size-3.5 opacity-70" />
    </Button>
  );

  const handleArchiveToggle = async (project: Project, e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    const archived = isProjectArchived(project);
    try {
      const updated = await updateProjectMutation.mutateAsync({
        id: project.id,
        lifecycleStatus: archived ? "Active" : "Archived",
      });
      const nowArchived = isProjectArchived(updated);
      if (!archived && !nowArchived) {
        toast({
          variant: "destructive",
          title: "Archive did not save",
          description:
            "Restart the dev server (pnpm dev) so project API changes load, then try again.",
        });
        return;
      }
      toast({
        title: nowArchived ? "Project archived" : "Project restored",
        description: nowArchived
          ? `${project.title} moved to Archived. Use the portfolio filter → Archived to view or restore it.`
          : `${project.title} is back in your active portfolio.`,
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to update project",
      });
    }
  };

  const removeAssignee = (id: string) => {
    setAssignees((prev) => prev.filter((a) => a.id !== id));
  };

  const addAssignee = (member: any) => {
    if (!assignees.some((a) => a.id === member.id)) {
      setAssignees((prev) => [
        ...prev,
        {
          id: member.id,
          name: `${member.firstName} ${member.lastName}`,
          avatar: member.avatarUrl,
        },
      ]);
    }
    setAssigneeSearchQuery("");
    setIsSearchOpen(false);
  };

  const addTeamMembers = (team: Team) => {
    const teamMemberIds = new Set(getTeamMemberIds(team.members));
    const teamMembers = allMembers.filter((m) => teamMemberIds.has(m.id));
    teamMembers.forEach((m) => addAssignee(m));
  };

  return (
    <MainLayout>
      <div className="ui-shell-page">
        <div className="ui-shell-bg" />

        <div className="ui-shell-inner">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/50 via-violet-500/20 to-emerald-500/30" />
            <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-lg bg-primary/[0.06] blur-3xl" />

            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-extrabold tracking-tight text-foreground md:text-3xl lg:text-[2rem] lg:leading-tight">
                  Projects
                </h1>
                <p className="mt-1.5 text-base font-medium text-muted-foreground">
                  Overview of all ongoing builds and upcoming initiatives.
                </p>

                <div className="mt-5 hidden lg:block">{projectStatsPills}</div>
              </div>

              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between lg:hidden">
                {projectStatsPills}
                <div className="flex shrink-0 flex-col gap-2 sm:flex-row">{newProjectButton}</div>
              </div>

              <div className="hidden shrink-0 flex-col gap-2 sm:flex-row lg:flex lg:flex-col xl:flex-row">
                {newProjectButton}
              </div>
            </div>
          </motion.div>

          {/* Create Project Modal */}
          <Dialog open={isCreateModalOpen} onOpenChange={handleCreateModalOpenChange}>
            <DialogContent className="flex max-md:max-h-[90dvh] flex-col gap-0 overflow-hidden border-border/40 p-0 shadow-[0_24px_60px_rgba(15,23,42,0.15)] max-md:w-[calc(100vw-1rem)] max-md:max-w-[calc(100vw-1rem)] max-md:overflow-x-hidden sm:max-w-[520px]">
              <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
                <div className="absolute -right-12 -top-12 size-40 rounded-lg bg-primary/[0.07] blur-3xl" />
              </div>
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-primary/50 via-violet-500/25 to-emerald-500/30" />

              <DialogHeader className="sticky top-0 z-10 shrink-0 space-y-0 border-b border-border/40 bg-card/80 p-6 pr-12 text-left max-md:py-3 max-md:pl-4 max-md:pr-12">
                <div className="flex items-start gap-4 max-md:items-center max-md:gap-2.5">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary shadow-sm max-md:size-8">
                    <Briefcase className="size-5 max-md:size-4" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <DialogTitle className="text-xl font-extrabold tracking-tight text-foreground max-md:text-base">
                      Quick create project
                    </DialogTitle>
                    <DialogDescription className="text-sm leading-relaxed text-muted-foreground max-md:hidden">
                      Just a name gets you started. Add planning details and team members if you want them now.
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <div className="custom-scrollbar min-h-0 flex-1 overflow-x-hidden overflow-y-auto max-lg:max-h-[calc(90dvh-5.5rem)] lg:max-h-[min(70vh,560px)]">
              <div className="space-y-4 p-6 max-md:p-4">
                  <div className="space-y-2">
                    <Label htmlFor="project-name" className="text-sm font-semibold text-foreground">
                      Project name <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="project-name"
                      autoFocus
                      placeholder="e.g. AI Copilot Integration"
                      className="h-11 border-border/60 bg-muted/30 focus-visible:ring-primary/30"
                      value={newProject.title}
                      onChange={(e) => setNewProject({ ...newProject, title: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newProject.title.trim() && newProject.primaryTeamId && !createProjectMutation.isPending) {
                          e.preventDefault();
                          handleCreateProject();
                        }
                      }}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="project-team" className="text-sm font-semibold text-foreground">
                      Primary team <span className="text-destructive">*</span>
                    </Label>
                    {allTeams.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-border/60 bg-muted/20 px-3 py-2.5 text-sm text-muted-foreground">
                        Create a team first under Teams, then assign it as the owning squad.
                      </p>
                    ) : (
                      <Select
                        value={newProject.primaryTeamId || undefined}
                        onValueChange={(value) => setNewProject({ ...newProject, primaryTeamId: value })}
                      >
                        <SelectTrigger id="project-team" className="h-11 border-border/60 bg-muted/30 max-md:w-full">
                          <SelectValue placeholder="Select owning team" />
                        </SelectTrigger>
                        <SelectContent>
                          {allTeams.map((team) => (
                            <SelectItem key={team.id} value={team.id}>
                              {team.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="project-desc" className="text-sm font-semibold text-foreground">
                      Description <span className="font-normal text-muted-foreground">(optional)</span>
                    </Label>
                    <Textarea
                      id="project-desc"
                      placeholder="What is this project about?"
                      className="min-h-[72px] resize-none border-border/60 bg-muted/30 focus-visible:ring-primary/30"
                      value={newProject.description}
                      onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="project-due-date" className="text-sm font-semibold text-foreground">
                      Due date <span className="font-normal text-muted-foreground">(optional)</span>
                    </Label>
                    <Input
                      id="project-due-date"
                      type="date"
                      className="h-11 border-border/60 bg-muted/30 focus-visible:ring-primary/30"
                      value={newProject.dueDate}
                      onChange={(e) => setNewProject({ ...newProject, dueDate: e.target.value })}
                    />
                  </div>

                  <Collapsible open={showCreateDetails} onOpenChange={setShowCreateDetails}>
                    <CollapsibleTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-11 w-full justify-between border-border/60 bg-muted/20 px-4 font-semibold text-foreground hover:bg-muted/40"
                      >
                        <span className="flex items-center gap-2">
                          <Layers className="size-4 text-primary" />
                          Add details
                        </span>
                        <ChevronDown
                          className={cn(
                            "size-4 text-muted-foreground transition-transform duration-200",
                            showCreateDetails && "rotate-180"
                          )}
                        />
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="space-y-8 pt-4 max-md:space-y-6">
                      <section className="space-y-4">
                        <div className="flex items-center gap-2">
                          <Layers className="size-4 shrink-0 text-primary" />
                          <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                            Planning & scope
                          </h3>
                        </div>
                        <div className="grid grid-cols-1 gap-4 rounded-lg border border-border/40 bg-muted/20 p-4 sm:grid-cols-2 max-md:p-3">
                          <div className="space-y-2">
                            <Label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                              <Layout className="size-3.5 text-muted-foreground" />
                              Portfolio
                            </Label>
                            <Select
                              value={newProject.portfolio}
                              onValueChange={(v) =>
                                setNewProject({ ...newProject, portfolio: v as typeof newProject.portfolio })
                              }
                            >
                              <SelectTrigger className="h-11 border-border/60 bg-card/80 max-md:w-full">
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
                            <Select
                              value={newProject.phase}
                              onValueChange={(v) => setNewProject({ ...newProject, phase: v as typeof newProject.phase })}
                            >
                              <SelectTrigger className="h-11 border-border/60 bg-card/80 max-md:w-full">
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
                            <Select
                              value={newProject.priority}
                              onValueChange={(v) =>
                                setNewProject({ ...newProject, priority: v as typeof newProject.priority })
                              }
                            >
                              <SelectTrigger className="h-11 border-border/60 bg-card/80 max-md:w-full">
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
                            <Select
                              value={newProject.effort}
                              onValueChange={(v) =>
                                setNewProject({ ...newProject, effort: v as typeof newProject.effort })
                              }
                            >
                              <SelectTrigger className="h-11 border-border/60 bg-card/80 max-md:w-full">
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
                        </div>
                      </section>

                      <section className="space-y-4">
                        <div className="flex items-center justify-between gap-3 max-md:flex-wrap max-md:gap-2">
                          <div className="flex items-center gap-2">
                            <Users className="size-4 text-primary" />
                            <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                              Team & assignees
                            </h3>
                          </div>
                          {assignees.length > 0 && (
                            <span className="rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold tabular-nums text-muted-foreground max-md:text-xs">
                              {assignees.length} selected
                            </span>
                          )}
                        </div>
                        <div className="group flex min-h-[56px] cursor-text flex-wrap items-center gap-2 rounded-lg border border-border/60 bg-muted/20 p-3 shadow-sm transition-all duration-200 focus-within:border-primary/30 focus-within:ring-2 focus-within:ring-primary/20 hover:border-border max-md:p-2.5">
                          {assignees.length === 0 && (
                            <p className="px-1 text-sm text-muted-foreground">
                              No assignees yet — search below to add people or teams.
                            </p>
                          )}
                          {assignees.map((person) => (
                            <div
                              key={person.id}
                              className="group/chip flex items-center gap-2 rounded-full border border-border/40 bg-card py-1 pl-1 pr-2 shadow-sm transition-colors hover:bg-muted/60"
                            >
                              <Avatar className="size-6 border border-border/40">
                                <AvatarImage src={person.avatar} />
                                <AvatarFallback className="text-[9px] font-bold">{person.name[0]}</AvatarFallback>
                              </Avatar>
                              <span className="max-w-[120px] truncate text-sm font-semibold text-foreground max-md:max-w-[96px]">
                                {person.name}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeAssignee(person.id);
                                }}
                                className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                              >
                                <X className="size-3.5" />
                              </button>
                            </div>
                          ))}
                          <div className={cn("flex min-w-[160px] flex-1 items-center max-md:min-w-0", assignees.length > 0 && "max-md:basis-full md:basis-auto")}>
                            <Popover open={isSearchOpen} onOpenChange={setIsSearchOpen}>
                              <PopoverTrigger asChild>
                                <div className="flex h-9 w-full items-center rounded-lg border border-dashed border-border/50 bg-card/60 px-3">
                                  <Search className="mr-2 size-4 shrink-0 text-muted-foreground transition-colors group-focus-within:text-primary" />
                                  <input
                                    type="text"
                                    value={assigneeSearchQuery}
                                    onChange={(e) => {
                                      setAssigneeSearchQuery(e.target.value);
                                      if (!isSearchOpen) setIsSearchOpen(true);
                                    }}
                                    placeholder={assignees.length === 0 ? "Search users or teams..." : "Add more..."}
                                    className="w-full border-none bg-transparent p-0 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:ring-0 focus-visible:outline-none"
                                  />
                                </div>
                              </PopoverTrigger>
                              <PopoverContent
                                className="w-[min(320px,calc(100vw-2rem))] overflow-hidden rounded-lg border-border/40 p-0 shadow-[0_12px_40px_rgba(15,23,42,0.12)]"
                                align="start"
                                sideOffset={8}
                                onWheel={(e) => e.stopPropagation()}
                              >
                                <div className="custom-scrollbar max-h-[380px] space-y-4 overflow-y-auto p-2.5">
                                  {filteredTeams.length > 0 && (
                                    <div>
                                      <p className="px-2 py-2 text-sm font-bold uppercase tracking-widest text-muted-foreground">
                                        Teams
                                      </p>
                                      <div className="flex flex-col gap-1">
                                        {filteredTeams.map((team) => (
                                          <button
                                            key={team.id}
                                            type="button"
                                            onClick={() => addTeamMembers(team)}
                                            className="group flex w-full items-center gap-3 rounded-lg border border-transparent px-2.5 py-2.5 text-left transition-all hover:border-border/40 hover:bg-muted/50"
                                          >
                                            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform group-hover:scale-105">
                                              <Users className="size-4" />
                                            </div>
                                            <div>
                                              <p className="mb-1 text-sm font-bold leading-none text-foreground">
                                                {team.name}
                                              </p>
                                              <p className="text-sm font-medium text-muted-foreground">
                                                {getTeamMemberIds(team.members).length || team.memberCount || 0} members
                                              </p>
                                            </div>
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  <div className="flex flex-col gap-1">
                                    <p className="px-2 py-2 text-sm font-bold uppercase tracking-widest text-muted-foreground">
                                      Users
                                    </p>
                                    {filteredMembers.length === 0 && (
                                      <div className="px-2 py-8 text-center">
                                        <p className="text-sm font-medium italic text-muted-foreground">No users found</p>
                                      </div>
                                    )}
                                    {filteredMembers.map((member) => (
                                      <button
                                        key={member.id}
                                        type="button"
                                        onClick={() => addAssignee(member)}
                                        className="group flex w-full items-center gap-3 rounded-lg border border-transparent px-2.5 py-2.5 text-left transition-all hover:border-border/40 hover:bg-muted/50"
                                      >
                                        <Avatar className="size-9 border border-border/40 transition-transform group-hover:scale-105">
                                          <AvatarImage src={member.avatarUrl} />
                                          <AvatarFallback className="bg-primary/10 font-bold text-primary">
                                            {member.firstName[0]}
                                          </AvatarFallback>
                                        </Avatar>
                                        <div className="min-w-0 flex-1">
                                          <p className="mb-1 truncate text-sm font-bold leading-none text-foreground">
                                            {member.firstName} {member.lastName}
                                          </p>
                                          <p className="truncate text-sm font-medium text-muted-foreground">
                                            {member.email}
                                          </p>
                                        </div>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </PopoverContent>
                            </Popover>
                          </div>
                        </div>
                      </section>
                    </CollapsibleContent>
                  </Collapsible>
              </div>

              <DialogFooter className="border-t border-border/40 bg-muted/20 px-6 py-5 max-md:px-4 max-md:py-3 lg:hidden">
                <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="hidden text-sm text-muted-foreground sm:block">
                    {newProject.title.trim() && newProject.primaryTeamId
                      ? "Press Enter or click Create to save."
                      : !newProject.title.trim()
                        ? "Project name is required."
                        : "Select a primary team to continue."}
                  </p>
                  <div className="flex w-full items-center justify-end gap-3 max-md:gap-2 sm:w-auto">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleCreateModalOpenChange(false)}
                      className="h-11 flex-1 border-border/60 px-6 font-semibold max-md:h-9 max-md:px-4 max-md:text-sm sm:flex-none"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      onClick={handleCreateProject}
                      disabled={
                        createProjectMutation.isPending ||
                        !newProject.title.trim() ||
                        !newProject.primaryTeamId
                      }
                      className="h-11 min-w-[160px] flex-1 bg-primary px-8 font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 max-md:h-9 max-md:min-w-0 max-md:px-4 max-md:text-sm sm:flex-none"
                    >
                      {createProjectMutation.isPending ? (
                        <Loader2 className="mr-2 size-4 animate-spin" />
                      ) : (
                        <Plus className="mr-2 size-4" />
                      )}
                      Create project
                    </Button>
                  </div>
                </div>
              </DialogFooter>
              </div>

              <DialogFooter className="hidden shrink-0 border-t border-border/40 bg-muted/20 px-6 py-5 lg:block">
                <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="hidden text-sm text-muted-foreground sm:block">
                    {newProject.title.trim() && newProject.primaryTeamId
                      ? "Press Enter or click Create to save."
                      : !newProject.title.trim()
                        ? "Project name is required."
                        : "Select a primary team to continue."}
                  </p>
                  <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleCreateModalOpenChange(false)}
                      className="h-11 flex-1 border-border/60 px-6 font-semibold sm:flex-none"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      onClick={handleCreateProject}
                      disabled={
                        createProjectMutation.isPending ||
                        !newProject.title.trim() ||
                        !newProject.primaryTeamId
                      }
                      className="h-11 min-w-[160px] flex-1 bg-primary px-8 font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 sm:flex-none"
                    >
                      {createProjectMutation.isPending ? (
                        <Loader2 className="mr-2 size-4 animate-spin" />
                      ) : (
                        <Plus className="mr-2 size-4" />
                      )}
                      Create project
                    </Button>
                  </div>
                </div>
              </DialogFooter>
              </div>
            </DialogContent>
          </Dialog>

          {/* Metrics strip */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
          >
            <MetricsStrip
              title="Portfolio pulse"
              metrics={[
                {
                  label: "Active projects",
                  value: activeProjectsCount,
                  icon: TrendingUp,
                  accent: "emerald",
                  hint: "Lifecycle status: Active",
                },
                {
                  label: "In pipeline",
                  value: fetchedProjects.filter((p) => p.phase === "Planning").length,
                  icon: Clock,
                  accent: "violet",
                  hint: "Planning phase",
                },
                {
                  label: "At risk",
                  value: atRiskCount,
                  icon: AlertCircle,
                  accent: "amber",
                  hint: "Computed or overridden health",
                },
                {
                  label: "Off track",
                  value: offTrackCount,
                  icon: AlertCircle,
                  accent: "rose",
                  hint: "Needs immediate attention",
                },
              ]}
            />
          </motion.div>

          {/* List controls */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="ui-panel"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-transparent" />

            {/* Search + sort */}
            <div className="relative flex flex-col gap-3 border-b border-border/30 p-4 md:flex-row md:items-center md:gap-4 md:px-6 md:py-4 lg:grid lg:grid-cols-[minmax(0,1fr)_auto]">
              <div className="group relative w-full lg:max-w-md">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
                <input
                  type="search"
                  autoComplete="off"
                  placeholder="Search projects..."
                  className="h-11 w-full rounded-lg border border-border/60 bg-muted/30 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                  value={listFilters.search}
                  onChange={(e) => updateListParams({ q: e.target.value })}
                />
              </div>

              <div className="flex w-full items-center gap-2 md:w-auto md:shrink-0 md:justify-end">
                <SlidersHorizontal className="size-4 shrink-0 text-muted-foreground hidden sm:block" />
                <Select value={listSort} onValueChange={(value) => updateListParams({ sort: value })}>
                  <SelectTrigger className="h-11 min-w-0 flex-1 border-border/60 bg-muted/30 md:w-[190px] md:flex-none">
                    <SelectValue placeholder="Sort by" />
                  </SelectTrigger>
                  <SelectContent>
                    {SORT_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Filters */}
            <div className="relative grid gap-3 p-4 md:px-6 md:py-3.5">
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:flex lg:flex-wrap lg:items-center lg:gap-2">
                <Select
                  value={listFilters.status}
                  onValueChange={(value) => updateListParams({ status: value })}
                >
                  <SelectTrigger className="h-11 w-full min-w-0 border-border/60 bg-muted/30 lg:w-[140px]">
                    <SelectValue placeholder="Health" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All health</SelectItem>
                    {HEALTH_FILTER_OPTIONS.map((status) => (
                      <SelectItem key={status} value={status}>
                        {status === "Completed" ? "Completed (lifecycle)" : status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={listFilters.phase}
                  onValueChange={(value) => updateListParams({ phase: value })}
                >
                  <SelectTrigger className="h-11 w-full min-w-0 border-border/60 bg-muted/30 lg:w-[140px]">
                    <SelectValue placeholder="Phase" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All phases</SelectItem>
                    {phaseOptions.map((phase) => (
                      <SelectItem key={phase} value={phase}>
                        {phase}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={listFilters.priority}
                  onValueChange={(value) => updateListParams({ priority: value })}
                >
                  <SelectTrigger className="h-11 w-full min-w-0 border-border/60 bg-muted/30 lg:w-[140px]">
                    <SelectValue placeholder="Priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All priorities</SelectItem>
                    {priorityOptions.map((priority) => (
                      <SelectItem key={priority} value={priority}>
                        {priority}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={listFilters.lifecycle}
                  onValueChange={(value) =>
                    updateListParams({ lifecycle: value as ProjectLifecycleFilter })
                  }
                >
                  <SelectTrigger className="h-11 w-full min-w-0 border-border/60 bg-muted/30 lg:w-[170px]">
                    <Archive className="mr-1.5 size-3.5 shrink-0 text-muted-foreground" />
                    <SelectValue placeholder="Lifecycle" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active portfolio</SelectItem>
                    <SelectItem value="archived">
                      Archived{archivedCount > 0 ? ` (${archivedCount})` : ""}
                    </SelectItem>
                    <SelectItem value="all">All projects</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <div
                  role="group"
                  aria-label="Quick filters"
                  className="flex h-11 w-full items-center gap-1 rounded-lg border border-border/40 bg-muted/30 p-1 sm:inline-flex sm:w-auto"
                >
                  <button
                    type="button"
                    className={cn(
                      "inline-flex h-full flex-1 items-center justify-center rounded-md px-3 text-sm font-semibold transition-all sm:flex-none sm:px-3.5",
                      listFilters.mine
                        ? "bg-card text-primary shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                    onClick={() => updateListParams({ mine: listFilters.mine ? null : "1" })}
                    aria-pressed={listFilters.mine}
                  >
                    My projects
                  </button>
                  <button
                    type="button"
                    className={cn(
                      "inline-flex h-full flex-1 items-center justify-center rounded-md px-3 text-sm font-semibold transition-all sm:flex-none sm:px-3.5",
                      listFilters.overdue
                        ? "bg-card text-rose-600 shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                    onClick={() => updateListParams({ overdue: listFilters.overdue ? null : "1" })}
                    aria-pressed={listFilters.overdue}
                  >
                    Overdue
                  </button>
                </div>

                {activeListFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-11 w-full gap-1.5 bg-destructive/10 text-sm font-bold text-destructive hover:bg-destructive/20 hover:text-foreground sm:w-auto"
                    onClick={clearListFilters}
                  >
                    <X className="size-4" />
                    Clear filters
                  </Button>
                )}
              </div>

              {!isLoading && fetchedProjects.length > 0 && (
                <p className="text-xs font-medium leading-relaxed text-muted-foreground sm:text-sm">
                  Showing{" "}
                  <span className="font-bold tabular-nums text-foreground">{displayProjects.length}</span> of{" "}
                  <span className="font-bold tabular-nums text-foreground">{fetchedProjects.length}</span> projects
                  {listFilters.lifecycle === "active" && archivedCount > 0 && (
                    <>
                      {" · "}
                      <button
                        type="button"
                        className="font-semibold text-primary hover:underline"
                        onClick={() => updateListParams({ lifecycle: "archived" })}
                      >
                        {archivedCount} archived
                      </button>
                    </>
                  )}
                  {listFilters.lifecycle === "archived" && (
                    <>
                      {" · "}
                      <button
                        type="button"
                        className="font-semibold text-primary hover:underline"
                        onClick={() => updateListParams({ lifecycle: "active" })}
                      >
                        Back to active
                      </button>
                    </>
                  )}
                </p>
              )}
            </div>
          </motion.div>

          {/* Projects grid */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px" />

            <div className="relative">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {isLoading ? (
                  [1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-[300px] w-full rounded-lg" />
                  ))
                ) : isError ? (
                  <div className="col-span-full">
                    <EmptyState
                      icon={AlertCircle}
                      title="Could not load projects"
                      description="Something went wrong while fetching your project list. Try again."
                      actions={[
                        {
                          label: "Retry",
                          onClick: () => refetch(),
                        },
                      ]}
                    />
                  </div>
                ) : fetchedProjects.length === 0 ? (
                  <div className="col-span-full flex flex-col items-center justify-center rounded-lg border border-dashed border-border/50 bg-muted/20 py-16 text-center">
                    <div className="mb-4 flex size-14 items-center justify-center rounded-lg border border-border/40 bg-muted/40">
                      <Briefcase className="size-7 text-muted-foreground/50" />
                    </div>
                    <p className="text-lg font-semibold text-foreground">No projects found in this organization.</p>
                    <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                      Create your first project to start tracking delivery.
                    </p>
                    <Button
                      variant="link"
                      className="mt-3 font-bold text-primary"
                      onClick={() => setIsCreateModalOpen(true)}
                    >
                      Create your first project
                    </Button>
                  </div>
                ) : displayProjects.length === 0 ? (
                  <div className="col-span-full">
                    <EmptyState
                      icon={Filter}
                      title="No projects match your filters"
                      description="Try adjusting search terms or clearing filters to see more of your portfolio."
                      actions={[
                        {
                          label: "Clear filters",
                          onClick: clearListFilters,
                        },
                      ]}
                    />
                  </div>
                ) : (
                  displayProjects.map((project) => {
                    const health = projectHealth(project);
                    const healthColor = getProjectHealthColorClass(health);
                    const archived = isProjectArchived(project);
                    return (
                    <div key={project.id} className="group relative h-full">
                    <Link
                      to={`/projects/${project.id}`}
                      className="block h-full"
                    >
                      <article
                        className={cn(
                          "relative flex h-full flex-col overflow-hidden rounded-lg border border-border/40 bg-card/80 transition-all duration-300 hover:border-primary/25 hover:shadow-[0_16px_40px_rgba(15,23,42,0.08)]",
                          archived && "opacity-80"
                        )}
                      >
                        <div className="flex flex-1 flex-col p-5 md:p-6">
                          <div className="mb-4 flex items-start justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full bg-success/10 px-3 py-1 text-sm font-bold uppercase tracking-wide text-success">
                                {health}
                              </span>
                              {archived && (
                                <span className="rounded-full border border-border/50 bg-muted/50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                                  Archived
                                </span>
                              )}
                            </div>
                            <div className="size-8" />
                          </div>

                          <h3 className="mb-1 text-lg font-bold leading-snug text-foreground transition-colors group-hover:text-primary">
                            {project.title}
                          </h3>
                          {project.ownerId && (
                            <p className="mb-2 text-xs font-medium text-muted-foreground">
                              Owner{" "}
                              <span className="text-foreground">
                                {memberById.get(project.ownerId)?.name || "Unknown"}
                              </span>
                            </p>
                          )}
                          <p className="mb-6 line-clamp-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                            {project.description}
                          </p>

                          <div className="mt-auto space-y-4 pt-4">
                            {(project.stats?.total ?? 0) > 0 ? (
                              <div>
                                <div className="mb-2 flex items-center justify-between text-sm">
                                  <span className="font-medium text-muted-foreground">Progress</span>
                                  <span className="font-extrabold tabular-nums text-foreground">
                                    {project.progress}%
                                  </span>
                                </div>
                                <div className="h-2 overflow-hidden rounded-lg bg-muted/60">
                                  <div
                                    className={cn("h-full rounded-lg transition-all duration-500", healthColor)}
                                    style={{ width: `${project.progress}%` }}
                                  />
                                </div>
                              </div>
                            ) : (
                              <p className="text-sm font-medium text-muted-foreground">No tasks yet</p>
                            )}

                            <div className="flex items-center justify-between">
                              <div className="flex -space-x-2">
                                {project.members?.slice(0, 3).map((mId) => {
                                  const member = memberById.get(mId);
                                  return (
                                    <Avatar key={mId} className="size-8 border-2 border-card">
                                      <AvatarImage src={member?.avatarUrl} />
                                      <AvatarFallback className="bg-primary/10 text-sm uppercase text-primary">
                                        {member?.initials || "?"}
                                      </AvatarFallback>
                                    </Avatar>
                                  );
                                })}
                                {project.members && project.members.length > 3 && (
                                  <div className="flex size-8 items-center justify-center rounded-full border-2 border-card bg-muted text-sm font-bold text-muted-foreground">
                                    +{project.members.length - 3}
                                  </div>
                                )}
                              </div>
                              <div
                                className={cn(
                                  "flex items-center gap-1.5 text-sm font-medium",
                                  isProjectOverdue(project)
                                    ? "font-semibold text-rose-600"
                                    : "text-muted-foreground"
                                )}
                              >
                                <Clock className="size-3.5" />
                                Due {project.dueDate || "TBD"}
                              </div>
                            </div>
                          </div>
                        </div>
                      </article>
                    </Link>
                    <div className="absolute right-5 top-5 z-10 md:right-6 md:top-6">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground hover:bg-muted hover:text-foreground"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                          >
                            <MoreHorizontal className="size-5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenuItem asChild>
                            <Link to={`/projects/${project.id}`}>Open project</Link>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={(e) => handleArchiveToggle(project, e)}
                            disabled={updateProjectMutation.isPending}
                          >
                            {archived ? (
                              <>
                                <ArchiveRestore className="mr-2 size-4" />
                                Restore
                              </>
                            ) : (
                              <>
                                <Archive className="mr-2 size-4" />
                                Archive
                              </>
                            )}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    </div>
                    );
                  })
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </MainLayout>
  );
}
