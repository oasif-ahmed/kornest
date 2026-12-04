import { useState, useMemo } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useTeamMembers } from "@/hooks/useTeam";
import { useTeam, useAddTeamMember, useRemoveTeamMember, useUpdateTeam, useDeleteTeam, useTransferTeamAdmin, usePatchTeamMemberRole } from "@/hooks/useTeams";
import { useTasksByTeam } from "@/hooks/useTasks";
import { useProjects } from "@/hooks/useProjects";
import { TeamEditDialog } from "@/components/teams/TeamEditDialog";
import { uploadOrgFile } from "@/lib/upload";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/shared/EmptyState";
import { getProjectHealthColorClass } from "@shared/projectHealth";
import { projectHealth } from "@/lib/projectListFilters";
import {
  Users,
  Plus,
  Settings,
  ChevronRight,
  LayoutGrid,
  CheckCircle2,
  Calendar,
  MoreHorizontal,
  Mail,
  UserCog,
  UserMinus,
  Loader2,
  Terminal,
  Compass,
  Megaphone,
  ShieldCheck,
  Building,
  UserPlus,
  Briefcase,
  AlertCircle,
  RefreshCw,
  ListTodo,
  FileUp,
  FileText,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<string, any> = {
  Terminal,
  Compass,
  Megaphone,
  Shield: ShieldCheck,
  Building,
  Users,
};

const COLOR_MAP: Record<string, string> = {
  blue: "from-primary to-blue-400",
  purple: "from-purple-500 to-indigo-400",
  green: "from-emerald-500 to-green-400",
  red: "from-rose-500 to-orange-400",
  amber: "from-amber-500 to-yellow-400",
  slate: "from-muted-foreground/80 to-muted-foreground/50",
};

function formatJoinedDate(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString();
}

function teamRoleBadgeClass(role?: string) {
  return cn(
    "rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase",
    role === "admin" && "border-primary/20 bg-primary/10 text-primary hover:bg-primary/20",
    role === "lead" && "border-violet-500/20 bg-violet-500/10 text-violet-600 hover:bg-violet-500/20",
    role === "viewer" && "border-border/40 bg-muted/30 text-muted-foreground hover:bg-muted/40",
    (!role || role === "member") && "border-border/40 bg-muted/40 text-muted-foreground hover:bg-muted/50"
  );
}

function displayTeamRole(role?: string) {
  if (!role) return "Member";
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export default function TeamDetail() {
  const { id } = useParams();
  const { toast } = useToast();
  const { user: currentUser } = useAuth();
  const navigate = useNavigate();
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string>("");
  const [removeMember, setRemoveMember] = useState<{ id: string; name: string } | null>(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [soleAdminDeleteOpen, setSoleAdminDeleteOpen] = useState(false);
  const [transferAdminUserId, setTransferAdminUserId] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  const canManageMembers = currentUser?.role === "owner" || currentUser?.role === "admin";

  const { data: team, isLoading: isTeamLoading, isError: isTeamError, error: teamError, refetch: refetchTeam } = useTeam(id);
  const { data: allMembers = [] } = useTeamMembers(team?.organizationId);
  const { data: allProjects = [] } = useProjects();
  const { data: teamTasks = [], isLoading: isTeamTasksLoading } = useTasksByTeam(id, { limit: 50, status: "all" });
  const { data: openTeamTasks = [] } = useTasksByTeam(id, { limit: 5, status: "open" });
  const addMemberMutation = useAddTeamMember();
  const removeMemberMutation = useRemoveTeamMember();
  const updateTeamMutation = useUpdateTeam();
  const deleteTeamMutation = useDeleteTeam();
  const transferTeamAdminMutation = useTransferTeamAdmin();
  const patchTeamRoleMutation = usePatchTeamMemberRole();

  // Derived Data
  const teamMembers = Array.isArray(team?.members) ? team.members : [];
  const teamProjects = useMemo(
    () => (id ? allProjects.filter((project) => project.primaryTeamId === id) : []),
    [allProjects, id]
  );
  const teamTaskStats = useMemo(() => {
    const total = teamTasks.length;
    const completed = teamTasks.filter((task) => task.status === "done").length;
    const open = total - completed;
    return { total, completed, open };
  }, [teamTasks]);
  const nonTeamMembers = useMemo(() => {
    const teamMemberIds = new Set(teamMembers.map((m: any) => m.id || m._id));
    return allMembers.filter((m: any) => !teamMemberIds.has(m._id || m.id));
  }, [allMembers, teamMembers]);

  const selectedMember = nonTeamMembers.find(
    (m: any) => (m._id || m.id) === selectedMemberId
  );

  const Icon = team?.icon ? ICON_MAP[team.icon] || Building : Building;
  const colorClass = team?.color ? COLOR_MAP[team.color] || "from-primary to-blue-400" : "from-primary to-blue-400";
  const teamAttachments = team?.attachments || [];

  // Actions
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !id) return;
    try {
      setIsUploading(true);
      const result = await uploadOrgFile(file, { source: "other", sourceId: id });
      const newAttachment = {
        url: result.url,
        filename: result.name,
        mimeType: file.type || "application/octet-stream",
        size: result.sizeBytes,
        fileId: result.fileId,
      };
      await updateTeamMutation.mutateAsync({
        id,
        attachments: [...teamAttachments, newAttachment],
      });
      toast({ title: "Document uploaded successfully." });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Error uploading file",
      });
    } finally {
      setIsUploading(false);
      // Reset input
      e.target.value = '';
    }
  };

  const handleAddMember = async () => {
    if (!id || !selectedMemberId) return;
    try {
      await addMemberMutation.mutateAsync({ teamId: id, memberId: selectedMemberId });
      toast({ title: "Member Added", description: "The member has been successfully added to the team." });
      setIsAddMemberOpen(false);
      setSelectedMemberId("");
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: e instanceof Error ? e.message : "Failed to add member" });
    }
  };

  const handleRemoveFromTeam = async () => {
    if (!id || !removeMember) return;
    try {
      await removeMemberMutation.mutateAsync({ teamId: id, memberId: removeMember.id });
      toast({ title: "Member Removed", description: `${removeMember.name} has been removed from ${team?.name}.` });
      setRemoveMember(null);
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: e instanceof Error ? e.message : "Failed to remove member" });
    }
  };

  const handleSaveTeam = async (values: { name: string; description: string; icon: string; color: string }) => {
    if (!id) return;
    try {
      await updateTeamMutation.mutateAsync({ id, ...values });
      toast({ title: "Team updated", description: "Team details saved successfully." });
      setIsEditOpen(false);
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: e instanceof Error ? e.message : "Failed to update team" });
    }
  };

  const handleDeleteTeam = async (confirmSoleAdmin = false) => {
    if (!id) return;
    try {
      await deleteTeamMutation.mutateAsync({ id, confirmSoleAdmin });
      toast({ title: "Team deleted", description: "The team has been removed." });
      navigate("/teams");
    } catch (e) {
      const code = (e as Error & { code?: string })?.code;
      if (code === "sole_admin_requires_confirmation") {
        setDeleteConfirmOpen(false);
        setSoleAdminDeleteOpen(true);
        return;
      }
      toast({ variant: "destructive", title: "Error", description: e instanceof Error ? e.message : "Failed to delete team" });
    }
  };

  const handleTransferTeamAdmin = async () => {
    if (!id || !transferAdminUserId) return;
    try {
      await transferTeamAdminMutation.mutateAsync({ teamId: id, toUserId: transferAdminUserId });
      toast({ title: "Admin transferred", description: "Team admin role updated." });
      setTransferAdminUserId("");
      void refetchTeam();
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: e instanceof Error ? e.message : "Failed to transfer admin" });
    }
  };

  if (isTeamLoading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="size-10 animate-spin text-primary" />
        </div>
      </MainLayout>
    );
  }

  if (isTeamError) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-lg p-8">
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertTitle>Could not load team</AlertTitle>
            <AlertDescription>
              {teamError instanceof Error ? teamError.message : "Something went wrong loading this team."}
            </AlertDescription>
          </Alert>
          <div className="mt-4 flex gap-2">
            <Button variant="outline" onClick={() => void refetchTeam()}>
              <RefreshCw className="mr-2 size-4" /> Retry
            </Button>
            <Button variant="link" onClick={() => navigate("/teams")}>Back to Teams</Button>
          </div>
        </div>
      </MainLayout>
    );
  }

  if (!team) {
    return (
      <MainLayout>
        <div className="p-8 text-center">
          <h2 className="text-2xl font-bold">Team not found</h2>
          <Button variant="link" onClick={() => navigate("/teams")}>Back to Teams</Button>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="ui-shell-page">
        <div className="ui-shell-bg" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/0.3)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.3)_1px,transparent_1px)] bg-[size:48px_48px]" />
        <div className="ui-shell-inner max-w-[1600px] gap-8 md:gap-8 lg:p-10">
        {/* Breadcrumb */}
        <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
          <Link to="/teams" className="transition-colors hover:text-primary">Teams</Link>
          <ChevronRight size={14} />
          <span className="font-medium text-foreground">{team.name}</span>
        </div>

        {/* Team Header */}
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="flex items-center gap-5">
            <div className={cn(
              "flex size-20 items-center justify-center rounded-full bg-gradient-to-br text-white shadow-xl",
              colorClass
            )}>
              <Icon size={40} />
            </div>
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-foreground md:text-4xl">{team.name}</h1>
              <p className="mt-1 max-w-xl text-muted-foreground">{team.description || "Core team operations and collaborative projects."}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              className="gap-2 border-border/60 bg-card shadow-sm hover:bg-muted/50 hover:text-primary"
              onClick={() => setActiveTab("settings")}
            >
              <Settings size={18} />
              Manage Team
            </Button>
            {canManageMembers && (
              <Button
                className="gap-2 bg-primary px-6 text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95"
                onClick={() => setIsAddMemberOpen(true)}
              >
                <Plus size={18} />
                Add Member
              </Button>
            )}
          </div>
        </div>

        {/* Dynamic Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="h-auto w-full justify-start gap-8 rounded-none border-b border-border/40 bg-transparent p-0">
            <TabsTrigger
              value="overview"
              className="rounded-none border-b-2 border-transparent bg-transparent px-2 py-3 font-semibold data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary"
            >
              Overview
            </TabsTrigger>
            <TabsTrigger
              value="members"
              className="rounded-none border-b-2 border-transparent bg-transparent px-2 py-3 font-semibold data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary"
            >
              Members ({teamMembers.length})
            </TabsTrigger>
            <TabsTrigger
              value="settings"
              className="rounded-none border-b-2 border-transparent bg-transparent px-2 py-3 font-semibold data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary"
            >
              Settings
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-8 space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="relative overflow-hidden border-border/40 bg-card/80 p-6 shadow-sm backdrop-blur-sm">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm font-medium text-muted-foreground">Total Members</span>
                  <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Users size={20} />
                  </div>
                </div>
                <div className="text-4xl font-bold text-foreground">{teamMembers.length}</div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {teamMembers.length === 1 ? "Member in this team" : "Members in this team"}
                </p>
              </Card>

              <Card className="border-border/40 bg-card/80 p-6 shadow-sm backdrop-blur-sm">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm font-medium text-muted-foreground">Linked Projects</span>
                  <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <LayoutGrid size={20} />
                  </div>
                </div>
                <div className="text-4xl font-bold text-foreground">{teamProjects.length}</div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {teamProjects.length === 0
                    ? "No projects assigned to this team yet"
                    : teamProjects.length === 1
                      ? "Project owned by this team"
                      : "Projects owned by this team"}
                </p>
              </Card>

              <Card className="border-border/40 bg-card/80 p-6 shadow-sm backdrop-blur-sm">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm font-medium text-muted-foreground">Tasks Completed</span>
                  <div className="flex size-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                    <CheckCircle2 size={20} />
                  </div>
                </div>
                <div className="text-4xl font-bold text-foreground">{teamTaskStats.completed}</div>
                {teamTaskStats.total === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    No tasks tagged to this team yet
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    {teamTaskStats.open} open · {teamTaskStats.total} total tagged to this team
                  </p>
                )}
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Team Members List */}
              <Card className="border-border/40 bg-card/80 backdrop-blur-sm">
                <div className="flex items-center justify-between border-b border-border/40 p-5">
                  <h3 className="font-bold text-foreground">Team Members</h3>
                  <Button variant="ghost" size="sm" className="text-sm text-primary">View all {teamMembers.length}</Button>
                </div>
                <div className="divide-y divide-border/40 p-2">
                  {teamMembers.slice(0, 5).map((m: any) => (
                    <div key={m._id || m.id} className="flex items-center justify-between rounded-lg p-3 transition-colors hover:bg-muted/30">
                      <div className="flex items-center gap-3">
                        <Avatar className="size-10 border border-border/40">
                          <AvatarImage src={m.avatarUrl} />
                          <AvatarFallback>{m.firstName[0]}</AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm font-semibold text-foreground">{m.firstName} {m.lastName}</p>
                          <p className="text-[10px] font-bold uppercase tracking-tight text-muted-foreground">
                            {displayTeamRole(m.teamRole)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className={cn("size-1.5 rounded-full", m.status === 'online' ? 'bg-emerald-500' : 'bg-muted-foreground/50')} />
                        <span className="text-sm capitalize text-muted-foreground">{m.status || 'Offline'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="border-border/40 bg-card/80 backdrop-blur-sm">
                <div className="flex items-center justify-between border-b border-border/40 p-5">
                  <h3 className="font-bold text-foreground">Linked Projects</h3>
                  {teamProjects.length > 0 && (
                    <Button variant="ghost" size="sm" className="text-sm text-primary" asChild>
                      <Link to="/projects">View all</Link>
                    </Button>
                  )}
                </div>
                {teamProjects.length === 0 ? (
                  <div className="p-5">
                    <EmptyState
                      icon={Briefcase}
                      title="No linked projects yet"
                      description="Assign a primary team when creating or editing a project to link it here."
                      minHeight="min-h-[12rem]"
                      actions={[
                        {
                          label: "Browse projects",
                          to: "/projects",
                        },
                      ]}
                    />
                  </div>
                ) : (
                  <div className="space-y-6 p-5">
                    {teamProjects.slice(0, 5).map((project) => {
                      const health = projectHealth(project);
                      const healthColor = getProjectHealthColorClass(health);
                      return (
                      <Link
                        key={project.id}
                        to={`/projects/${project.id}`}
                        className="block space-y-2 rounded-lg transition-colors hover:bg-muted/20"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <h4 className="truncate text-sm font-bold text-foreground">{project.title}</h4>
                            <p className="text-[10px] text-muted-foreground">
                              Due {project.dueDate || "TBD"} • {project.members?.length || 0} members
                            </p>
                          </div>
                          <Badge
                            variant="secondary"
                            className={cn("shrink-0 text-[10px] uppercase text-white", healthColor)}
                          >
                            {health}
                          </Badge>
                        </div>
                        {(project.stats?.total ?? 0) > 0 ? (
                          <>
                            <div className="h-1.5 w-full overflow-hidden rounded-lg bg-muted">
                              <div
                                className={cn("h-full rounded-lg", healthColor)}
                                style={{ width: `${project.progress ?? 0}%` }}
                              />
                            </div>
                            <div className="text-right text-[10px] font-bold text-muted-foreground">
                              {project.progress ?? 0}%
                            </div>
                          </>
                        ) : (
                          <p className="text-[10px] font-medium text-muted-foreground">No tasks yet</p>
                        )}
                      </Link>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>

            {/* Documents & Files Card */}
            <Card className="border-border/40 bg-card/80 backdrop-blur-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 p-5">
                <div className="flex items-center gap-2">
                  <FileText className="size-5 text-primary" />
                  <h3 className="font-bold text-foreground">Documents & Files</h3>
                </div>
                {canManageMembers && id && (
                  <div>
                    <input
                      type="file"
                      id="team-file-upload"
                      className="hidden"
                      accept="application/pdf,.pdf"
                      onChange={handleFileUpload}
                      disabled={isUploading}
                    />
                    <Button size="sm" variant="outline" asChild disabled={isUploading}>
                      <label htmlFor="team-file-upload" className="cursor-pointer">
                        {isUploading ? (
                          <Loader2 className="mr-2 size-4 animate-spin" />
                        ) : (
                          <FileUp className="mr-2 size-4" />
                        )}
                        Upload PDF
                      </label>
                    </Button>
                  </div>
                )}
              </div>
              <div className="p-5">
                {teamAttachments.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    title="No documents yet"
                    description="Upload PDFs or other files to share with the team."
                    minHeight="min-h-[10rem]"
                  />
                ) : (
                  <ul className="divide-y divide-border/30">
                    {teamAttachments.map((doc, idx) => (
                      <li key={doc.fileId || idx}>
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-muted/20"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex items-center justify-center size-9 rounded-md bg-primary/10 text-primary shrink-0">
                              <FileText size={18} />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-foreground hover:underline">
                                {doc.filename}
                              </p>
                              {doc.size ? (
                                <p className="text-xs text-muted-foreground">
                                  {(doc.size / 1024 / 1024).toFixed(2)} MB
                                </p>
                              ) : null}
                            </div>
                          </div>
                          <Button size="sm" variant="ghost" className="text-primary shrink-0">
                            <ExternalLink size={16} className="mr-1.5" />
                            Open
                          </Button>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>

            <Card className="border-border/40 bg-card/80 backdrop-blur-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 p-5">
                <div className="flex items-center gap-2">
                  <ListTodo className="size-5 text-primary" />
                  <h3 className="font-bold text-foreground">Open Tasks</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {canManageMembers && id && (
                    <Button size="sm" variant="outline" asChild>
                      <Link to={`/tasks?teamId=${id}&create=1`}>Create task</Link>
                    </Button>
                  )}
                  {id && (
                    <Button size="sm" variant="ghost" className="text-primary" asChild>
                      <Link to={`/tasks?teamId=${id}`}>View all tasks</Link>
                    </Button>
                  )}
                </div>
              </div>
              <div className="p-5">
                {isTeamTasksLoading ? (
                  <div className="flex items-center justify-center py-8 text-muted-foreground">
                    <Loader2 className="mr-2 size-5 animate-spin" /> Loading tasks…
                  </div>
                ) : openTeamTasks.length === 0 ? (
                  <EmptyState
                    icon={ListTodo}
                    title="No open tasks"
                    description="Tasks tagged to this team will appear here."
                    minHeight="min-h-[10rem]"
                    actions={id ? [{ label: "Create task", to: `/tasks?teamId=${id}&create=1` }] : []}
                  />
                ) : (
                  <ul className="divide-y divide-border/30">
                    {openTeamTasks.map((task) => (
                      <li key={task.id}>
                        <Link
                          to={`/tasks?task=${task.id}`}
                          className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-muted/20"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">{task.title}</p>
                            <p className="text-xs capitalize text-muted-foreground">{task.status.replace("-", " ")}</p>
                          </div>
                          <Badge variant="outline" className="shrink-0 capitalize">
                            {task.priority}
                          </Badge>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="members" className="mt-8 space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Users className="size-5 text-primary" />
                  <h2 className="text-lg font-bold tracking-tight text-foreground">Team roster</h2>
                </div>
                <p className="max-w-xl text-sm text-muted-foreground">
                  Manage who belongs to {team.name} and their roles within the team.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <span className="inline-flex items-center rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold tabular-nums text-muted-foreground">
                  {teamMembers.length} {teamMembers.length === 1 ? "member" : "members"}
                </span>
                {canManageMembers && (
                  <Button
                    className="gap-2 bg-primary text-primary-foreground shadow-md shadow-primary/15 hover:bg-primary/95"
                    onClick={() => setIsAddMemberOpen(true)}
                  >
                    <UserPlus size={16} />
                    Add member
                  </Button>
                )}
              </div>
            </div>

            <Card className="overflow-hidden border-border/40 bg-card/80 shadow-sm backdrop-blur-sm">
              {teamMembers.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                  <div className="mb-4 flex size-14 items-center justify-center rounded-lg border border-border/40 bg-muted/30 text-muted-foreground">
                    <Users size={28} className="opacity-50" />
                  </div>
                  <p className="font-semibold text-foreground">No members in this team yet</p>
                  <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                    Add organization members to start collaborating on team projects.
                  </p>
                  {canManageMembers && (
                    <Button
                      className="mt-6 gap-2"
                      onClick={() => setIsAddMemberOpen(true)}
                    >
                      <Plus size={16} />
                      Add first member
                    </Button>
                  )}
                </div>
              ) : (
                <>
                  <div className="hidden border-b border-border/40 bg-muted/20 px-6 py-3 md:grid md:grid-cols-[minmax(0,1.6fr)_minmax(0,0.7fr)_minmax(0,0.7fr)_auto] md:gap-4">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Member</span>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Role</span>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Joined</span>
                    <span className="text-right text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Actions</span>
                  </div>

                  <div className="divide-y divide-border/40">
                    {teamMembers.map((m: any) => {
                      const memberId = m._id || m.id;
                      const memberName = `${m.firstName} ${m.lastName}`.trim() || m.email;
                      const isOnline = m.status === "online";

                      return (
                        <div
                          key={memberId}
                          className="group flex flex-col gap-4 px-4 py-4 transition-colors hover:bg-muted/20 sm:px-6 md:grid md:grid-cols-[minmax(0,1.6fr)_minmax(0,0.7fr)_minmax(0,0.7fr)_auto] md:items-center md:gap-4"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="relative shrink-0">
                              <Avatar className="size-11 border border-border/40 shadow-sm">
                                <AvatarImage src={m.avatarUrl} />
                                <AvatarFallback className="bg-primary/10 font-semibold text-primary">
                                  {m.firstName?.[0]}
                                  {m.lastName?.[0]}
                                </AvatarFallback>
                              </Avatar>
                              <span
                                className={cn(
                                  "absolute bottom-0 right-0 size-2.5 rounded-full border-2 border-card",
                                  isOnline ? "bg-success" : "bg-muted-foreground/40"
                                )}
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-foreground">{memberName}</p>
                              <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                              <p className="mt-1 flex items-center gap-1.5 text-[11px] capitalize text-muted-foreground md:hidden">
                                <span className={cn("size-1.5 rounded-full", isOnline ? "bg-success" : "bg-muted-foreground/40")} />
                                {m.status || "offline"}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 md:block">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground md:hidden">
                              Role
                            </span>
                            <Badge variant="secondary" className={teamRoleBadgeClass(m.teamRole)}>
                              {displayTeamRole(m.teamRole)}
                            </Badge>
                          </div>

                          <div className="flex items-center gap-2 md:block">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground md:hidden">
                              Joined
                            </span>
                            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                              <Calendar size={13} className="shrink-0 opacity-70" />
                              {formatJoinedDate(m.joinedAt)}
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-2">
                            <span className="hidden items-center gap-1.5 text-xs capitalize text-muted-foreground lg:flex">
                              <span className={cn("size-1.5 rounded-full", isOnline ? "bg-success" : "bg-muted-foreground/40")} />
                              {m.status || "offline"}
                            </span>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="size-8 text-muted-foreground opacity-80 transition-opacity hover:text-primary group-hover:opacity-100"
                                >
                                  <MoreHorizontal size={16} />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuItem className="gap-2" asChild>
                                  <a href={`mailto:${m.email}`}>
                                    <Mail size={14} />
                                    Send Email
                                  </a>
                                </DropdownMenuItem>
                                {canManageMembers && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <div className="px-2 py-2">
                                      <Label className="mb-1.5 block text-[10px] uppercase text-muted-foreground">
                                        Team role
                                      </Label>
                                      <Select
                                        value={m.teamRole || "member"}
                                        disabled={patchTeamRoleMutation.isPending}
                                        onValueChange={(role: "admin" | "lead" | "member" | "viewer") => {
                                          if (!id) return;
                                          void patchTeamRoleMutation
                                            .mutateAsync({ teamId: id, memberId, role })
                                            .then(() => toast({ title: "Role updated" }))
                                            .catch((err) =>
                                              toast({
                                                variant: "destructive",
                                                title: "Error",
                                                description: err instanceof Error ? err.message : "Failed to update role",
                                              })
                                            );
                                        }}
                                      >
                                        <SelectTrigger className="h-8">
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                          <SelectItem value="admin">Admin</SelectItem>
                                          <SelectItem value="lead">Lead</SelectItem>
                                          <SelectItem value="member">Member</SelectItem>
                                          <SelectItem value="viewer">Viewer</SelectItem>
                                        </SelectContent>
                                      </Select>
                                    </div>
                                  </>
                                )}
                                {canManageMembers && memberId !== currentUser?.id && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      className="gap-2 text-destructive focus:text-destructive"
                                      onClick={() =>
                                        setRemoveMember({
                                          id: memberId,
                                          name: memberName,
                                        })
                                      }
                                    >
                                      <UserMinus size={14} />
                                      Remove from Team
                                    </DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="settings" className="mt-8 space-y-6">
            <Card className="border-border/40 bg-card/80 p-6">
              <h3 className="text-lg font-bold text-foreground">Team settings</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Edit metadata, transfer team admin, or delete this team.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                {canManageMembers && (
                  <Button variant="outline" onClick={() => setIsEditOpen(true)}>
                    Edit team details
                  </Button>
                )}
                {canManageMembers && (
                  <Button variant="destructive" onClick={() => setDeleteConfirmOpen(true)}>
                    Delete team
                  </Button>
                )}
              </div>
            </Card>

            {canManageMembers && teamMembers.length > 0 && (
              <Card className="border-border/40 bg-card/80 p-6">
                <h4 className="font-bold text-foreground">Transfer team admin</h4>
                <p className="mt-1 text-sm text-muted-foreground">
                  Promote another member to team admin. The current admin becomes a lead.
                </p>
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-1 space-y-2">
                    <Label>New team admin</Label>
                    <Select value={transferAdminUserId || undefined} onValueChange={setTransferAdminUserId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select member" />
                      </SelectTrigger>
                      <SelectContent>
                        {teamMembers.map((m: any) => {
                          const memberId = m.id || m._id;
                          return (
                            <SelectItem key={memberId} value={memberId}>
                              {m.firstName} {m.lastName}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    onClick={() => void handleTransferTeamAdmin()}
                    disabled={!transferAdminUserId || transferTeamAdminMutation.isPending}
                  >
                    Transfer admin
                  </Button>
                </div>
              </Card>
            )}
          </TabsContent>
        </Tabs>

        <TeamEditDialog
          open={isEditOpen}
          onOpenChange={setIsEditOpen}
          team={team}
          isPending={updateTeamMutation.isPending}
          onSubmit={handleSaveTeam}
        />

        <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete team?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently remove {team.name} and unlink related tasks and projects.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => void handleDeleteTeam(false)}
              >
                Delete team
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={soleAdminDeleteOpen} onOpenChange={setSoleAdminDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Sole admin on this team</AlertDialogTitle>
              <AlertDialogDescription>
                This team has one admin and other members. Confirm you want to delete it anyway.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => void handleDeleteTeam(true)}
              >
                Delete anyway
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Add Member Dialog */}
        <Dialog open={isAddMemberOpen} onOpenChange={setIsAddMemberOpen}>
          <DialogContent className="gap-0 overflow-hidden border-border/40 p-0 shadow-[0_24px_60px_rgba(15,23,42,0.15)] sm:max-w-[560px]">
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-primary/50 via-violet-500/25 to-emerald-500/30" />
            <div className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-lg bg-primary/[0.07] blur-3xl" />

            <DialogHeader className="relative space-y-0 border-b border-border/40 bg-card/80 p-6 text-left md:p-8">
              <div className="flex items-start gap-4">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary shadow-sm">
                  <UserPlus className="size-5" />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <DialogTitle className="text-xl font-extrabold tracking-tight text-foreground md:text-2xl">
                    Add team member
                  </DialogTitle>
                  <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
                    Select an organization member to join {team.name}.
                  </DialogDescription>
                  {selectedMember && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-sm font-semibold text-primary">
                        <Users className="size-3 shrink-0" />
                        {selectedMember.firstName} {selectedMember.lastName}
                      </span>
                      <span className="inline-flex items-center rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold capitalize text-muted-foreground">
                        {selectedMember.role || "Member"}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </DialogHeader>

            <div className="custom-scrollbar max-h-[min(68vh,480px)] overflow-y-auto">
              <div className="space-y-8 p-6 md:p-8">
                <section className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <UserCog className="size-4 text-primary" />
                      <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                        Select member
                      </h3>
                    </div>
                    {nonTeamMembers.length > 0 && (
                      <span className="rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold tabular-nums text-muted-foreground">
                        {nonTeamMembers.length} available
                      </span>
                    )}
                  </div>
                  <div className="rounded-lg border border-border/40 bg-muted/20 p-3 md:p-4">
                    <div className="grid max-h-[300px] gap-2 overflow-y-auto pr-1">
                      {nonTeamMembers.length === 0 ? (
                        <div className="rounded-lg border-2 border-dashed border-border/60 bg-card/60 p-8 text-center text-sm text-muted-foreground">
                          All organization members are already in this team.
                        </div>
                      ) : (
                        nonTeamMembers.map((m: any) => (
                          <div
                            key={m._id || m.id}
                            className={cn(
                              "flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-all",
                              selectedMemberId === (m._id || m.id)
                                ? "border-primary/30 bg-primary/10"
                                : "border-border/40 bg-card/80 hover:bg-muted/30"
                            )}
                            onClick={() => setSelectedMemberId(m._id || m.id)}
                          >
                            <Avatar className="size-10 border border-border/40">
                              <AvatarImage src={m.avatarUrl} />
                              <AvatarFallback>{m.firstName[0]}</AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-bold text-foreground">
                                {m.firstName} {m.lastName}
                              </p>
                              <p className="truncate text-[10px] uppercase tracking-tighter text-muted-foreground">
                                {m.role || "Member"}
                              </p>
                            </div>
                            {selectedMemberId === (m._id || m.id) && (
                              <div className="flex size-5 shrink-0 items-center justify-center rounded-lg bg-primary">
                                <Plus className="size-3 rotate-45 text-primary-foreground" />
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </section>
              </div>
            </div>

            <DialogFooter className="border-t border-border/40 bg-muted/20 px-6 py-5 md:px-8">
              <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="hidden text-sm text-muted-foreground sm:block">
                  {selectedMemberId
                    ? `Ready to add ${selectedMember?.firstName} to ${team.name}.`
                    : "Select a member to continue."}
                </p>
                <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsAddMemberOpen(false)}
                    className="h-11 flex-1 border-border/60 px-6 font-semibold sm:flex-none"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    onClick={handleAddMember}
                    disabled={!selectedMemberId || addMemberMutation.isPending}
                    className="h-11 min-w-[160px] flex-1 bg-primary px-8 font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 sm:flex-none"
                  >
                    {addMemberMutation.isPending ? (
                      <Loader2 size={16} className="mr-2 animate-spin" />
                    ) : (
                      <Plus size={16} className="mr-2" />
                    )}
                    Add to team
                  </Button>
                </div>
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={!!removeMember} onOpenChange={(open) => !open && setRemoveMember(null)}>
          <AlertDialogContent className="border-border/40">
            <AlertDialogHeader>
              <AlertDialogTitle>Remove from Team</AlertDialogTitle>
              <AlertDialogDescription>
                Remove <span className="font-semibold text-foreground">{removeMember?.name}</span> from {team.name}? They will remain in the organization but will no longer be part of this team.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleRemoveFromTeam}
                disabled={removeMemberMutation.isPending}
                className="bg-red-600 hover:bg-red-700 text-white border-none"
              >
                {removeMemberMutation.isPending ? <Loader2 size={16} className="animate-spin mr-2" /> : <UserMinus size={16} className="mr-2" />}
                Remove from Team
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        </div>
      </div>
    </MainLayout>
  );
}
