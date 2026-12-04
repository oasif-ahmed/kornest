import { useState, useEffect, useMemo, useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useSocket } from "@/contexts/SocketContext";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { getTeamMemberIds, type Team } from "@shared/api";
import {
  filterTeams,
  sortTeams,
  getTeamsForMember,
  memberMatchesTeamFilter,
  type TeamSort,
  type TeamsPageView,
} from "@/lib/teamListFilters";
import { TeamEditDialog, type TeamFormValues } from "@/components/teams/TeamEditDialog";
import {
  useTeamMembers,
  useTeamInvites,
  useSendInvite,
  useCancelInvite,
  useUpdateMemberRole,
  useRemoveMember,
  useTransferOwnership,
  type ApiMember,
} from "@/hooks/useTeam";
import { useTeams, useCreateTeam, useUpdateTeam, useDeleteTeam } from "@/hooks/useTeams";
import { useBillingPlan } from "@/hooks/useBilling";
import {
  Users,
  UserPlus,
  Lock,
  Search,
  MoreHorizontal,
  Crown,
  Settings,
  MessageSquare,
  UserCog,
  UserMinus,
  Copy,
  Loader2,
  Plus,
  Terminal,
  Compass,
  Megaphone,
  ShieldCheck,
  Key,
  Building,
  Sparkles,
  CalendarDays,
  ArrowRight,
  Activity,
  FileText,
  Palette,
  AlertCircle,
  RefreshCw,
  Mail,
  Trash2,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: "owner" | "admin" | "member";
  position: string;
  teams: Team[];
  avatar?: string;
  status: "online" | "offline" | "away" | "busy";
  joinedAt: string;
}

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
  purple: "from-violet-500 to-indigo-400",
  green: "from-emerald-500 to-green-400",
  red: "from-rose-500 to-orange-400",
  amber: "from-amber-500 to-yellow-400",
  slate: "from-muted-foreground/80 to-muted-foreground/50",
};

const OUTLINE_BTN =
  "h-10 gap-2 border-border/60 bg-background/80 px-5 text-sm font-semibold shadow-sm backdrop-blur-sm hover:bg-muted hover:text-primary";

export default function Teams() {
  const { toast } = useToast();
  const { user: currentUser } = useAuth();
  const { on, off } = useSocket();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const userId = currentUser?.id;

  const view: TeamsPageView = searchParams.get("view") === "people" ? "people" : "teams";
  const teamSearchQuery = searchParams.get("q") ?? "";
  const teamSort: TeamSort =
    searchParams.get("sort") === "members" || searchParams.get("sort") === "created"
      ? (searchParams.get("sort") as TeamSort)
      : "name";

  const updateSearchParams = useCallback(
    (updates: Record<string, string | null>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(updates)) {
            if (value === null || value === "") next.delete(key);
            else next.set(key, value);
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const setView = (nextView: TeamsPageView) => {
    updateSearchParams({ view: nextView === "teams" ? null : nextView });
  };

  // Hooks
  const membersQuery = useTeamMembers(userId);
  const invitesQuery = useTeamInvites(userId);
  const teamsQuery = useTeams();
  const createTeam = useCreateTeam();
  const updateTeam = useUpdateTeam();
  const deleteTeam = useDeleteTeam();
  const sendInvite = useSendInvite();
  const cancelInvite = useCancelInvite();
  const updateMemberRole = useUpdateMemberRole();
  const removeMember = useRemoveMember();
  const transferOwnership = useTransferOwnership();

  // State
  const [searchQuery, setSearchQuery] = useState("");
  const [filterTeam, setFilterTeam] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [teamMineOnly, setTeamMineOnly] = useState(false);
  const [teamMinMembers, setTeamMinMembers] = useState(0);
  const [isCreateTeamOpen, setIsCreateTeamOpen] = useState(false);
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");
  const [transferUser, setTransferUser] = useState<TeamMember | null>(null);
  const [removeUser, setRemoveUser] = useState<TeamMember | null>(null);
  const [editTeam, setEditTeam] = useState<Team | null>(null);
  const [deleteTeamTarget, setDeleteTeamTarget] = useState<Team | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [soleAdminDeleteTeam, setSoleAdminDeleteTeam] = useState<Team | null>(null);

  const canManageMembers = currentUser?.role === "owner" || currentUser?.role === "admin";
  const { data: billing } = useBillingPlan();
  const seatCount = billing?.usage?.seatCount ?? 0;
  const seatLimit = billing?.subscription?.seatLimit ?? 0;
  const isReadOnly = billing?.access?.isReadOnly ?? false;
  const seatsFull = seatLimit > 0 && seatCount >= seatLimit;
  const canInvite =
    canManageMembers && !isReadOnly && !seatsFull;
  const inviteBlockedReason = !canManageMembers
    ? "Only owners and admins can invite members."
    : isReadOnly
      ? "Your organization is read-only (trial ended, past due, or canceled). Renew or upgrade to invite."
      : seatsFull
        ? `Seat limit reached (${seatCount}/${seatLimit}). Upgrade your plan to invite more members.`
        : null;

  // Create Team Data
  const [newTeam, setNewTeam] = useState({
    name: "",
    description: "",
    icon: "Building",
    color: "blue",
  });

  // Handle socket for real-time status
  useEffect(() => {
    const handleStatusChange = ({ userId: changedUserId, status }: { userId: string, status: "online" | "offline" }) => {
      queryClient.setQueryData(queryKeys.team.members(userId), (oldData: ApiMember[] | undefined) => {
        if (!oldData) return oldData;
        return oldData.map(m => m.id === changedUserId ? { ...m, status } : m);
      });
    };
    on("user:status-changed", handleStatusChange);
    return () => off("user:status-changed", handleStatusChange);
  }, [on, off, queryClient, userId]);

  // Prepared Data
  const teams = teamsQuery.data || [];
  const pendingInvites = invitesQuery.data ?? [];

  const filteredTeams = useMemo(() => {
    const filtered = filterTeams(teams, {
      search: teamSearchQuery,
      mine: teamMineOnly,
      minMembers: teamMinMembers,
      userId,
    });
    return sortTeams(filtered, teamSort);
  }, [teams, teamSearchQuery, teamMineOnly, teamMinMembers, userId, teamSort]);

  const members = useMemo(() => {
    return (membersQuery.data || []).map((m: any) => ({
      id: m.id,
      name: `${m.firstName} ${m.lastName}`.trim() || m.email,
      email: m.email,
      role: m.role as "owner" | "admin" | "member",
      position: m.role === "owner" ? "Owner" : m.role === "admin" ? "Admin" : "Member",
      teams: getTeamsForMember(m.id, teams),
      status: m.status || "offline",
      avatar: m.avatarUrl,
      joinedAt: m.createdAt,
    })) as TeamMember[];
  }, [membersQuery.data, teams]);

  const filteredMembers = members.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTeam = memberMatchesTeamFilter(m.id, filterTeam, teams);
    const matchesStatus = filterStatus === "all" || m.status === filterStatus;
    return matchesSearch && matchesTeam && matchesStatus;
  });

  // Actions
  const handleCreateTeam = async () => {
    if (!newTeam.name.trim()) return;
    try {
      await createTeam.mutateAsync(newTeam);
      toast({ title: "Team Created", description: `${newTeam.name} has been created successfully.` });
      setIsCreateTeamOpen(false);
      setNewTeam({ name: "", description: "", icon: "Building", color: "blue" });
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: e instanceof Error ? e.message : "Failed to create team" });
    }
  };

  const handleCopyEmail = (email: string) => {
    navigator.clipboard.writeText(email);
    toast({ title: "Copied!", description: "Email address copied to clipboard" });
  };

  const handleTransferOwnership = async () => {
    if (!transferUser) return;
    try {
      await transferOwnership.mutateAsync(transferUser.id);
      toast({ title: "Ownership Transferred", description: `You have successfully transferred ownership to ${transferUser.name}.` });
      setTransferUser(null);
    } catch (e) {
      toast({ variant: "destructive", title: "Transfer Failed", description: e instanceof Error ? e.message : "Failed to transfer ownership" });
    }
  };

  const handleRemoveMember = async () => {
    if (!removeUser) return;
    try {
      await removeMember.mutateAsync(removeUser.id);
      toast({ title: "Member Removed", description: `${removeUser.name} has been removed from the organization.` });
      setRemoveUser(null);
    } catch (e) {
      toast({ variant: "destructive", title: "Remove Failed", description: e instanceof Error ? e.message : "Failed to remove member" });
    }
  };

  const handleSendInvite = async () => {
    const email = inviteEmail.trim();
    if (!email) {
      toast({ variant: "destructive", title: "Email required", description: "Please enter an email address." });
      return;
    }
    if (!canInvite) {
      toast({
        variant: "destructive",
        title: "Invite unavailable",
        description: inviteBlockedReason ?? "You cannot invite members right now.",
      });
      return;
    }
    try {
      await sendInvite.mutateAsync({ email, role: inviteRole });
      toast({ title: "Invite Sent", description: `An invitation has been sent to ${email}` });
      setInviteEmail("");
      setInviteRole("member");
      setIsInviteOpen(false);
    } catch (e) {
      toast({ variant: "destructive", title: "Invite Failed", description: e instanceof Error ? e.message : "Failed to send invite" });
    }
  };

  const handleEditTeamSubmit = async (values: TeamFormValues) => {
    if (!editTeam) return;
    try {
      await updateTeam.mutateAsync({ id: editTeam.id, ...values });
      toast({ title: "Team Updated", description: `${values.name} has been updated.` });
      setEditTeam(null);
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: e instanceof Error ? e.message : "Failed to update team" });
    }
  };

  const handleDeleteTeam = async (confirmSoleAdmin = false) => {
    const target = soleAdminDeleteTeam ?? deleteTeamTarget;
    if (!target) return;
    try {
      await deleteTeam.mutateAsync({ id: target.id, confirmSoleAdmin });
      toast({ title: "Team Deleted", description: `${target.name} has been removed.` });
      setDeleteTeamTarget(null);
      setDeleteConfirmOpen(false);
      setSoleAdminDeleteTeam(null);
    } catch (e) {
      const code = (e as Error & { code?: string })?.code;
      if (code === "sole_admin_requires_confirmation") {
        setDeleteConfirmOpen(false);
        setSoleAdminDeleteTeam(target);
        return;
      }
      toast({ variant: "destructive", title: "Error", description: e instanceof Error ? e.message : "Failed to delete team" });
    }
  };

  const handleCancelInvite = async (inviteId: string) => {
    try {
      await cancelInvite.mutateAsync(inviteId);
      toast({ title: "Invite Cancelled", description: "The pending invitation has been revoked." });
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: e instanceof Error ? e.message : "Failed to cancel invite" });
    }
  };

  const handleUpdateMemberRole = async (memberId: string, role: "admin" | "member") => {
    try {
      await updateMemberRole.mutateAsync({ userId: memberId, role });
      toast({ title: "Role Updated", description: `Member role changed to ${role}.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: e instanceof Error ? e.message : "Failed to update role" });
    }
  };

  const onlineMemberCount = members.filter((m) => m.status === "online").length;

  const orgBadges = [
    {
      label: "Teams",
      value: teams.length,
      icon: Building,
      className: "border-primary/20 bg-primary/10 text-primary",
      iconClass: "text-primary",
    },
    {
      label: "Members",
      value: members.length,
      icon: Users,
      className: "border-violet-500/20 bg-violet-500/10 text-violet-600 dark:text-violet-400",
      iconClass: "text-violet-600",
    },
    {
      label: "Online now",
      value: onlineMemberCount,
      icon: Activity,
      className: "border-emerald-500/20 bg-emerald-500/10 text-emerald-600",
      iconClass: "text-emerald-500",
      live: onlineMemberCount > 0,
    },
  ];

  return (
    <MainLayout>
      <div className="ui-shell-page">
        <div className="ui-shell-bg" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_100%_50%,hsl(var(--primary)/0.04),transparent_50%)]" />

        <div className="ui-shell-inner md:pb-12">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/50 via-violet-500/20 to-emerald-500/30" />
            <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-lg bg-primary/[0.06] blur-3xl" />
            <div className="pointer-events-none absolute -left-8 bottom-0 size-32 rounded-lg bg-violet-500/[0.05] blur-2xl" />

            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 flex-1">
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  {onlineMemberCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-sm font-semibold text-emerald-600">
                      <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                      {onlineMemberCount} online
                    </span>
                  )}
                </div>

                <h1 className="flex items-center gap-3 text-2xl font-extrabold tracking-tight text-foreground md:text-3xl">
                  <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
                    <Users className="text-primary" size={20} />
                  </div>
                  {view === "teams" ? "Squads & groups" : "Organization directory"}
                </h1>
                <p className="mt-2 max-w-xl text-sm text-muted-foreground md:text-base">
                  {view === "teams"
                    ? "Browse and manage departments, squads, and working groups"
                    : "View members, roles, team assignments, and pending invitations"}
                </p>
              </div>

              <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    className={OUTLINE_BTN}
                    data-tour="invite-member"
                    onClick={() => {
                      if (!canInvite) {
                        toast({
                          variant: "destructive",
                          title: "Invite unavailable",
                          description: inviteBlockedReason ?? "You cannot invite members right now.",
                        });
                        return;
                      }
                      setIsInviteOpen(true);
                    }}
                    disabled={!canManageMembers || isReadOnly || seatsFull}
                    title={inviteBlockedReason ?? undefined}
                  >
                    {!canInvite ? <Lock size={16} /> : <UserPlus size={18} />}
                    Invite Member
                  </Button>
                  <Button
                    className="gap-2 px-5 text-sm font-semibold text-foreground"
                    onClick={() => {
                      if (!canManageMembers) {
                        toast({
                          variant: "destructive",
                          title: "Action unavailable",
                          description: "Only owners and admins can create teams.",
                        });
                        return;
                      }
                      setIsCreateTeamOpen(true);
                    }}
                    disabled={!canManageMembers || isReadOnly}
                    title={!canManageMembers ? "Only owners and admins can create teams." : undefined}
                  >
                    {!canManageMembers || isReadOnly ? <Lock size={16} /> : <Plus size={18} />}
                    Create Team
                    <ArrowRight className="size-3.5 opacity-70" />
                  </Button>
                </div>
                {inviteBlockedReason && canManageMembers && (
                  <p className="max-w-sm text-right text-xs text-muted-foreground">
                    {inviteBlockedReason}{" "}
                    <Link to="/pricing" className="font-medium text-primary hover:underline">
                      View plans
                    </Link>
                  </p>
                )}
              </div>
            </div>
          </motion.div>

          {/* View tabs */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.03 }}
          >
            <Tabs value={view} onValueChange={(v) => setView(v as TeamsPageView)}>
              <TabsList className="h-auto gap-1 rounded-lg border border-border/40 bg-card/80 p-1 shadow-sm">
                <TabsTrigger
                  value="teams"
                  className="rounded-md px-4 py-2 text-sm font-bold data-[state=active]:bg-primary/10 data-[state=active]:text-primary"
                >
                  <Building className="mr-1.5 size-3.5" />
                  Teams
                </TabsTrigger>
                <TabsTrigger
                  value="people"
                  className="rounded-md px-4 py-2 text-sm font-bold data-[state=active]:bg-primary/10 data-[state=active]:text-primary"
                >
                  <Users className="mr-1.5 size-3.5" />
                  People
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </motion.div>

          {view === "teams" && (
          <>
          {/* Active Teams */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-transparent" />

            <div className="relative flex flex-col gap-3 border-b border-border/30 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-muted-foreground">Squads & groups</p>
                <h2 className="text-xl font-extrabold tracking-tight text-foreground">Active Teams</h2>
              </div>
              {!teamsQuery.isLoading && (
                <span className="inline-flex w-fit items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-sm font-bold text-primary">
                  <Building className="size-3.5" />
                  {filteredTeams.length} of {teams.length} teams
                </span>
              )}
            </div>

            <div className="relative mt-4 flex flex-col gap-4 border-b border-border/30 md:flex-row md:flex-wrap md:items-center">
              <div className="group relative w-full sm:w-64 md:w-72">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
                <Input
                  placeholder="Search teams..."
                  className="h-11 w-full rounded-lg border-border/60 bg-muted/30 pl-10 text-sm"
                  value={teamSearchQuery}
                  onChange={(e) => updateSearchParams({ q: e.target.value || null })}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={teamSort}
                  onValueChange={(v) => updateSearchParams({ sort: v === "name" ? null : v })}
                >
                  <SelectTrigger className="h-11 w-[140px] rounded-lg border-border/60 bg-muted/30">
                    <SelectValue placeholder="Sort by" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="name">Name</SelectItem>
                    <SelectItem value="members">Members</SelectItem>
                    <SelectItem value="created">Created</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={String(teamMinMembers)}
                  onValueChange={(v) => setTeamMinMembers(Number(v))}
                >
                  <SelectTrigger className="h-11 w-[150px] rounded-lg border-border/60 bg-muted/30">
                    <SelectValue placeholder="Min members" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Any size</SelectItem>
                    <SelectItem value="2">2+ members</SelectItem>
                    <SelectItem value="5">5+ members</SelectItem>
                    <SelectItem value="10">10+ members</SelectItem>
                  </SelectContent>
                </Select>
                <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 text-sm font-semibold text-muted-foreground">
                  <Checkbox
                    checked={teamMineOnly}
                    onCheckedChange={(checked) => setTeamMineOnly(checked === true)}
                  />
                  My teams only
                </label>
              </div>
            </div>

            {teamsQuery.isError && (
              <div className="px-5 pb-2 md:px-6">
                <Alert variant="destructive">
                  <AlertCircle className="size-4" />
                  <AlertTitle>Could not load teams</AlertTitle>
                  <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <span>
                      {teamsQuery.error instanceof Error
                        ? teamsQuery.error.message
                        : "Something went wrong while fetching teams."}
                    </span>
                    <Button variant="outline" size="sm" className="shrink-0" onClick={() => void teamsQuery.refetch()}>
                      <RefreshCw className="mr-2 size-3.5" /> Retry
                    </Button>
                  </AlertDescription>
                </Alert>
              </div>
            )}

            <div className="relative mt-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {teamsQuery.isLoading ? (
                  [1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-[220px] w-full rounded-xl" />
                  ))
                ) : filteredTeams.length === 0 ? (
                  <div className="col-span-full relative flex flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed border-border/50 bg-muted/10 py-16 text-center">
                    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,hsl(var(--primary)/0.08),transparent_60%)]" />
                    <div className="relative mb-4 flex size-16 items-center justify-center rounded-lg border border-border/40 bg-card/80">
                      <Users size={28} className="text-muted-foreground" />
                    </div>
                    <p className="relative text-base font-bold text-foreground">
                      {teams.length === 0 ? "No teams created yet" : "No teams match your filters"}
                    </p>
                    <p className="relative mt-1.5 max-w-sm text-sm text-muted-foreground">
                      {teams.length === 0
                        ? "Organize members into departments and working groups."
                        : "Try adjusting search or filter criteria."}
                    </p>
                    {teams.length === 0 && canManageMembers && (
                    <Button
                      variant="link"
                      className="relative mt-4 font-bold text-primary"
                      onClick={() => setIsCreateTeamOpen(true)}
                    >
                      Create your first team
                    </Button>
                    )}
                  </div>
                ) : (
                  filteredTeams.map((team, index) => {
                    const Icon = ICON_MAP[team.icon] || Building;
                    const teamColor = team.color || "blue";
                    const colorClass = COLOR_MAP[teamColor];
                    const teamMemberIdSet = new Set(getTeamMemberIds(team.members));
                    const teamMembers = members.filter((m) => teamMemberIdSet.has(m.id));
                    const onlineCount = teamMembers.filter((m) => m.status === "online").length;
                    const onlinePercent =
                      teamMembers.length > 0
                        ? Math.round((onlineCount / teamMembers.length) * 100)
                        : 0;

                    return (
                      <motion.article
                        key={team.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        role="button"
                        tabIndex={0}
                        onClick={() => navigate(`/teams/${team.id}`)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            navigate(`/teams/${team.id}`);
                          }
                        }}
                        className="group relative flex h-full cursor-pointer flex-col rounded-xl border border-primary/10 bg-card/50 p-5 shadow-[1px_1px_32px_rgba(15,23,42,0.07)] backdrop-blur-sm transition-all duration-300 hover:border-primary/25 hover:shadow-[1px_1px_32px_rgba(37,99,235,0.08)]"
                      >
                        {canManageMembers && (
                          <div className="absolute right-3 top-3 z-10">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="size-8 shrink-0 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <MoreHorizontal className="size-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                                <DropdownMenuItem
                                  className="gap-2"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditTeam(team);
                                  }}
                                >
                                  <Settings className="size-3.5" /> Edit Team
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="gap-2 text-destructive focus:text-destructive"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDeleteTeamTarget(team);
                                    setDeleteConfirmOpen(true);
                                  }}
                                >
                                  <UserMinus className="size-3.5" /> Delete Team
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        )}

                        <div className="flex items-start gap-3 pr-8">
                          <div
                            className={cn(
                              "flex size-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-white shadow-sm",
                              colorClass
                            )}
                          >
                            <Icon className="size-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate text-base font-bold text-foreground transition-colors group-hover:text-primary">
                              {team.name}
                            </h3>
                            <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                              {team.description || "No description provided"}
                            </p>
                          </div>
                        </div>

                        <div className="mt-5 flex flex-wrap items-center gap-2">
                          {teamMembers.length > 0 ? (
                            <div className="flex -space-x-2">
                              {teamMembers.slice(0, 5).map((m) => (
                                <Avatar key={m.id} className="size-6 border-2 border-card">
                                  <AvatarImage src={m.avatar} />
                                  <AvatarFallback className="bg-primary/10 text-[10px] font-bold text-primary">
                                    {m.name.charAt(0)}
                                  </AvatarFallback>
                                </Avatar>
                              ))}
                              {teamMembers.length > 5 && (
                                <div className="flex size-6 items-center justify-center rounded-full border-2 border-card bg-muted text-[10px] font-bold text-muted-foreground">
                                  +{teamMembers.length - 5}
                                </div>
                              )}
                            </div>
                          ) : null}
                          <span className="text-[13px] font-medium text-muted-foreground">
                            {teamMembers.length} {teamMembers.length === 1 ? "Member" : "Members"}
                          </span>
                          <span className="text-[13px] font-semibold text-success">
                            {onlineCount} active
                          </span>
                        </div>

                        <div className="mt-4 space-y-2">
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-[13px] font-medium text-muted-foreground">Team presence</span>
                            <span className="text-base font-bold tabular-nums text-foreground">{onlinePercent}%</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-muted/50">
                            <div
                              className={cn(
                                "h-full rounded-full bg-gradient-to-r transition-all duration-700",
                                colorClass
                              )}
                              style={{
                                width: `${Math.max(onlinePercent, onlineCount > 0 ? 8 : 0)}%`,
                              }}
                            />
                          </div>
                        </div>
                      </motion.article>
                    );
                  })
                )}
              </div>
            </div>
          </motion.section>
          </>
          )}

          {view === "people" && (
          <>
          {/* Member Directory */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="ui-panel"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-violet-500/30 via-primary/20 to-transparent" />

            <div className="relative flex flex-col gap-3 border-b border-border/30 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between md:px-6">
              <div className="flex min-w-0 flex-wrap gap-2">
                {orgBadges.map((badge) => {
                  const Icon = badge.icon;
                  return (
                    <span
                      key={badge.label}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold",
                        badge.className
                      )}
                    >
                      <Icon className={cn("size-3.5 shrink-0", badge.iconClass)} />
                      <span className="font-bold tabular-nums">{badge.value}</span>
                      <span className="opacity-80">{badge.label}</span>
                      {"live" in badge && badge.live && (
                        <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                      )}
                    </span>
                  );
                })}
              </div>
              <div>
                <p className="text-right text-sm font-semibold text-muted-foreground sm:text-left">Organization directory</p>
                <h2 className="text-xl font-extrabold tracking-tight text-foreground">Member Directory</h2>
              </div>
            </div>

            {membersQuery.isError && (
              <div className="px-5 pb-2 md:px-6">
                <Alert variant="destructive">
                  <AlertCircle className="size-4" />
                  <AlertTitle>Could not load members</AlertTitle>
                  <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <span>
                      {membersQuery.error instanceof Error
                        ? membersQuery.error.message
                        : "Something went wrong while fetching members."}
                    </span>
                    <Button variant="outline" size="sm" className="shrink-0" onClick={() => void membersQuery.refetch()}>
                      <RefreshCw className="mr-2 size-3.5" /> Retry
                    </Button>
                  </AlertDescription>
                </Alert>
              </div>
            )}

            <div className="relative flex flex-col gap-4 border-b border-border/30 p-5 md:flex-row md:items-center md:justify-between md:p-6">
              <div className="group relative w-full sm:w-64 md:w-72">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
                <Input
                  placeholder="Search characters, roles, teams..."
                  className="h-11 w-full rounded-lg border-border/60 bg-muted/30 pl-10 text-sm"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={filterTeam} onValueChange={setFilterTeam}>
                  <SelectTrigger className="h-11 w-[140px] rounded-lg border-border/60 bg-muted/30">
                    <SelectValue placeholder="All Teams" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Teams</SelectItem>
                    {teams.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="h-11 w-[120px] rounded-lg border-border/60 bg-muted/30">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Status</SelectItem>
                    <SelectItem value="online">Online</SelectItem>
                    <SelectItem value="offline">Offline</SelectItem>
                    <SelectItem value="away">Away</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="relative divide-y divide-border/30">
              {membersQuery.isLoading ? (
                [1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="flex items-center gap-4 p-5 md:px-6">
                    <Skeleton className="size-11 rounded-lg" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-3 w-56" />
                    </div>
                  </div>
                ))
              ) : filteredMembers.length === 0 ? (
                <div className="px-6 py-16 text-center text-sm text-muted-foreground">
                  No members found matching your filters.
                </div>
              ) : (
                filteredMembers.map((m, index) => (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.02 }}
                    className="group flex flex-col gap-4 p-5 transition-colors hover:bg-muted/20 md:flex-row md:items-center md:px-6"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-4">
                      <div className="relative shrink-0">
                        <Avatar className="size-11 ring-2 ring-border/40">
                          <AvatarImage src={m.avatar} />
                          <AvatarFallback className="bg-primary/10 font-bold text-primary">
                            {m.name.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <span
                          className={cn(
                            "absolute -bottom-0.5 -right-0.5 size-3 rounded-full ring-2 ring-card",
                            m.status === "online"
                              ? "animate-pulse bg-emerald-500"
                              : m.status === "away"
                                ? "bg-amber-500"
                                : "bg-muted-foreground/50"
                          )}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-foreground">{m.name}</p>
                        <p className="truncate text-sm text-muted-foreground">{m.email}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 md:gap-6">
                      <Badge
                        variant="outline"
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-sm font-bold capitalize",
                          m.role === "owner"
                            ? "border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                            : m.role === "admin"
                              ? "border-primary/20 bg-primary/10 text-primary"
                              : "border-border/40 bg-muted/40 text-muted-foreground"
                        )}
                      >
                        {m.role === "owner" && <Crown className="mr-1 size-3" />}
                        {m.role.charAt(0).toUpperCase() + m.role.slice(1)}
                      </Badge>

                      <span className="flex min-w-[7rem] flex-wrap gap-1">
                        {m.teams.length === 0 ? (
                          <span className="text-sm font-medium text-muted-foreground">Unassigned</span>
                        ) : (
                          m.teams.map((team) => (
                            <Badge
                              key={team.id}
                              variant="outline"
                              className="rounded-full px-2 py-0 text-xs font-semibold"
                            >
                              {team.name}
                            </Badge>
                          ))
                        )}
                      </span>

                      <div className="flex min-w-[5rem] items-center gap-2">
                        <span
                          className={cn(
                            "size-2 rounded-full",
                            m.status === "online"
                              ? "animate-pulse bg-emerald-500"
                              : m.status === "away"
                                ? "bg-amber-500"
                                : "bg-muted-foreground/50"
                          )}
                        />
                        <span className="text-sm capitalize text-muted-foreground">{m.status}</span>
                      </div>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-9 rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                          >
                            <MoreHorizontal size={16} />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="rounded-lg">
                          <DropdownMenuItem className="gap-2" onClick={() => handleCopyEmail(m.email)}>
                            <Copy size={14} /> Copy Email
                          </DropdownMenuItem>
                          <DropdownMenuItem className="gap-2" onClick={() => navigate(`/chat?dm=${m.id}`)}>
                            <MessageSquare size={14} /> Message
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {canManageMembers && m.role !== "owner" && m.id !== currentUser?.id && (
                            <DropdownMenuSub>
                              <DropdownMenuSubTrigger className="gap-2">
                                <UserCog size={14} /> Change Role
                              </DropdownMenuSubTrigger>
                              <DropdownMenuSubContent>
                                <DropdownMenuItem
                                  className="gap-2"
                                  disabled={m.role === "admin" || updateMemberRole.isPending}
                                  onClick={() => void handleUpdateMemberRole(m.id, "admin")}
                                >
                                  <ShieldCheck size={14} /> Admin
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="gap-2"
                                  disabled={m.role === "member" || updateMemberRole.isPending}
                                  onClick={() => void handleUpdateMemberRole(m.id, "member")}
                                >
                                  <Users size={14} /> Member
                                </DropdownMenuItem>
                              </DropdownMenuSubContent>
                            </DropdownMenuSub>
                          )}
                          {canManageMembers && m.role !== "owner" && m.id !== currentUser?.id && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="gap-2 text-destructive focus:text-destructive"
                                onClick={() => setRemoveUser(m)}
                              >
                                <UserMinus size={14} /> Remove Member
                              </DropdownMenuItem>
                            </>
                          )}
                          {currentUser?.role === "owner" && m.id !== currentUser.id && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="gap-2 font-medium text-amber-600 dark:text-amber-500"
                                onClick={() => setTransferUser(m)}
                              >
                                <Key size={14} /> Transfer Ownership
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </motion.section>

          {/* Pending Invites */}
          {canManageMembers && (
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="ui-panel"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-amber-500/30 via-primary/20 to-transparent" />

              <div className="relative flex flex-col gap-3 border-b border-border/30 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between md:px-6">
                <div>
                  <p className="text-sm font-semibold text-muted-foreground">Invitations</p>
                  <h2 className="text-xl font-extrabold tracking-tight text-foreground">Pending Invites</h2>
                </div>
                {!invitesQuery.isLoading && (
                  <span className="inline-flex w-fit items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-sm font-bold text-amber-600">
                    <Mail className="size-3.5" />
                    {pendingInvites.length} pending
                  </span>
                )}
              </div>

              <div className="relative p-5 md:p-6">
                {invitesQuery.isLoading ? (
                  <div className="space-y-3">
                    {[1, 2].map((i) => (
                      <Skeleton key={i} className="h-14 w-full rounded-lg" />
                    ))}
                  </div>
                ) : pendingInvites.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border/50 bg-muted/10 py-10 text-center text-sm text-muted-foreground">
                    No pending invitations. Use &quot;Invite Member&quot; to add someone to your organization.
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-lg border border-border/40">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border/40 bg-muted/30 text-left text-xs font-bold uppercase tracking-wide text-muted-foreground">
                          <th className="px-4 py-3">Email</th>
                          <th className="px-4 py-3">Role</th>
                          <th className="px-4 py-3">Sent</th>
                          <th className="px-4 py-3">Expires</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/30">
                        {pendingInvites.map((invite) => (
                          <tr key={invite.id} className="bg-card/50 hover:bg-muted/20">
                            <td className="px-4 py-3 font-medium text-foreground">{invite.email}</td>
                            <td className="px-4 py-3">
                              <Badge variant="secondary" className="capitalize">
                                {invite.role}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {format(new Date(invite.createdAt), "MMM d, yyyy")}
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {format(new Date(invite.expiresAt), "MMM d, yyyy")}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                disabled={cancelInvite.isPending}
                                onClick={() => void handleCancelInvite(invite.id)}
                              >
                                <Trash2 className="mr-1.5 size-3.5" />
                                Cancel
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.section>
          )}
          </>
          )}

          {/* Dialogs */}
          <TeamEditDialog
            open={!!editTeam}
            onOpenChange={(open) => !open && setEditTeam(null)}
            team={editTeam}
            isPending={updateTeam.isPending}
            onSubmit={handleEditTeamSubmit}
          />

          <AlertDialog
            open={deleteConfirmOpen}
            onOpenChange={(open) => {
              setDeleteConfirmOpen(open);
              if (!open && !soleAdminDeleteTeam) setDeleteTeamTarget(null);
            }}
          >
            <AlertDialogContent className="rounded-lg border-border/40">
              <AlertDialogHeader>
                <AlertDialogTitle>Delete team</AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to delete{" "}
                  <span className="font-semibold text-foreground">{deleteTeamTarget?.name}</span>? This action
                  cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="rounded-lg">Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => void handleDeleteTeam(false)}
                  disabled={deleteTeam.isPending}
                  className="rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {deleteTeam.isPending ? (
                    <Loader2 size={16} className="mr-2 animate-spin" />
                  ) : (
                    <Trash2 size={16} className="mr-2" />
                  )}
                  Delete Team
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <AlertDialog open={!!soleAdminDeleteTeam} onOpenChange={(open) => !open && setSoleAdminDeleteTeam(null)}>
            <AlertDialogContent className="rounded-lg border-border/40">
              <AlertDialogHeader>
                <AlertDialogTitle>Sole admin on this team</AlertDialogTitle>
                <AlertDialogDescription>
                  <span className="font-semibold text-foreground">{soleAdminDeleteTeam?.name}</span> has one admin
                  and other members. Confirm you want to delete it anyway.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="rounded-lg">Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => void handleDeleteTeam(true)}
                  disabled={deleteTeam.isPending}
                  className="rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Delete anyway
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <Dialog open={isCreateTeamOpen} onOpenChange={setIsCreateTeamOpen}>
            <DialogContent className="gap-0 overflow-hidden border-border/40 p-0 shadow-[0_24px_60px_rgba(15,23,42,0.15)] sm:max-w-[560px]">
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-primary/50 via-violet-500/25 to-emerald-500/30" />
              <div className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-lg bg-primary/[0.07] blur-3xl" />

              <DialogHeader className="relative space-y-0 border-b border-border/40 bg-card/80 p-6 text-left md:p-8">
                <div className="flex items-start gap-4">
                  <div
                    className={cn(
                      "flex size-12 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-gradient-to-br text-white shadow-sm",
                      COLOR_MAP[newTeam.color] || COLOR_MAP.blue
                    )}
                  >
                    {(() => {
                      const PreviewIcon = ICON_MAP[newTeam.icon] || Building;
                      return <PreviewIcon className="size-5" />;
                    })()}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <DialogTitle className="text-xl font-extrabold tracking-tight text-foreground md:text-2xl">
                      Create new team
                    </DialogTitle>
                    <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
                      Add a new department or group to your organization.
                    </DialogDescription>
                    {newTeam.name.trim() && (
                      <div className="flex flex-wrap gap-2 pt-2">
                        <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-sm font-semibold text-primary">
                          <Users className="size-3 shrink-0" />
                          {newTeam.name.trim()}
                        </span>
                        <span className="inline-flex items-center rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold capitalize text-muted-foreground">
                          {newTeam.icon === "Shield" ? "Compliance" : newTeam.icon}
                        </span>
                        <span className="inline-flex items-center rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold capitalize text-muted-foreground">
                          {newTeam.color}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </DialogHeader>

              <div className="custom-scrollbar max-h-[min(68vh,480px)] overflow-y-auto">
                <div className="space-y-8 p-6 md:p-8">
                  <section className="space-y-4">
                    <div className="flex items-center gap-2">
                      <FileText className="size-4 text-primary" />
                      <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                        Team details
                      </h3>
                    </div>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="name" className="text-sm font-semibold text-foreground">
                          Team name
                        </Label>
                        <Input
                          id="name"
                          placeholder="e.g. Engineering"
                          className="h-11 border-border/60 bg-muted/30 focus-visible:ring-primary/30"
                          value={newTeam.name}
                          onChange={(e) => setNewTeam({ ...newTeam, name: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="description" className="text-sm font-semibold text-foreground">
                          Description
                        </Label>
                        <Input
                          id="description"
                          placeholder="What does this team do?"
                          className="h-11 border-border/60 bg-muted/30 focus-visible:ring-primary/30"
                          value={newTeam.description}
                          onChange={(e) => setNewTeam({ ...newTeam, description: e.target.value })}
                        />
                      </div>
                    </div>
                  </section>

                  <section className="space-y-4">
                    <div className="flex items-center gap-2">
                      <Palette className="size-4 text-primary" />
                      <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                        Appearance
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 gap-4 rounded-lg border border-border/40 bg-muted/20 p-4 sm:grid-cols-2 md:p-5">
                      <div className="space-y-2">
                        <Label className="text-sm font-semibold text-foreground">Icon</Label>
                        <Select value={newTeam.icon} onValueChange={(v) => setNewTeam({ ...newTeam, icon: v })}>
                          <SelectTrigger className="h-11 border-border/60 bg-card/80">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Terminal">Terminal</SelectItem>
                            <SelectItem value="Compass">Compass</SelectItem>
                            <SelectItem value="Megaphone">Megaphone</SelectItem>
                            <SelectItem value="Shield">Compliance</SelectItem>
                            <SelectItem value="Building">Corporate</SelectItem>
                            <SelectItem value="Users">Social</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-semibold text-foreground">Color</Label>
                        <Select value={newTeam.color} onValueChange={(v) => setNewTeam({ ...newTeam, color: v })}>
                          <SelectTrigger className="h-11 border-border/60 bg-card/80">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="blue">Blue</SelectItem>
                            <SelectItem value="purple">Purple</SelectItem>
                            <SelectItem value="green">Green</SelectItem>
                            <SelectItem value="red">Red</SelectItem>
                            <SelectItem value="amber">Amber</SelectItem>
                            <SelectItem value="slate">Slate</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </section>
                </div>
              </div>

              <DialogFooter className="border-t border-border/40 bg-muted/20 px-6 py-5 md:px-8">
                <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="hidden text-sm text-muted-foreground sm:block">
                    {newTeam.name.trim()
                      ? "Ready to add this team to your organization."
                      : "Team name is required to continue."}
                  </p>
                  <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 flex-1 border-border/60 px-6 font-semibold sm:flex-none"
                      onClick={() => setIsCreateTeamOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      className="h-11 min-w-[160px] flex-1 bg-primary px-8 font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 sm:flex-none"
                      onClick={handleCreateTeam}
                      disabled={createTeam.isPending || !newTeam.name.trim()}
                    >
                      {createTeam.isPending ? (
                        <Loader2 size={16} className="mr-2 animate-spin" />
                      ) : (
                        <Plus size={16} className="mr-2" />
                      )}
                      Create team
                    </Button>
                  </div>
                </div>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog
            open={isInviteOpen}
            onOpenChange={(open) => {
              setIsInviteOpen(open);
              if (!open) {
                setInviteEmail("");
                setInviteRole("member");
              }
            }}
          >
            <DialogContent className="overflow-hidden border-border/40 bg-card/95 p-0 shadow-2xl backdrop-blur-xl sm:max-w-[440px]">
              <div className="relative shrink-0 overflow-hidden border-b border-border/40 bg-muted/30 px-6 py-6">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/50 via-primary/15 to-violet-500/30" />
                <DialogHeader className="relative">
                  <DialogTitle className="flex items-center gap-3 text-xl font-extrabold">
                    <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
                      <UserPlus className="size-5 text-primary" />
                    </div>
                    Invite Member
                  </DialogTitle>
                  <DialogDescription className="pl-[3.25rem] text-sm">
                    Send an email invitation to join your organization
                    {seatLimit > 0 ? ` (${seatCount}/${seatLimit} seats used)` : ""}.
                  </DialogDescription>
                </DialogHeader>
              </div>
              <div className="space-y-4 p-6">
                {!canInvite && inviteBlockedReason && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {inviteBlockedReason}
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="invite-email">Email Address</Label>
                  <Input
                    id="invite-email"
                    type="email"
                    placeholder="name@company.com"
                    className="h-11 rounded-lg border-border/60 bg-muted/30"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    disabled={!canInvite}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Select
                    value={inviteRole}
                    onValueChange={(v: "admin" | "member") => setInviteRole(v)}
                    disabled={!canInvite}
                  >
                    <SelectTrigger className="h-11 rounded-lg border-border/60 bg-muted/30">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="member">Member</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter className="border-t border-border/40 bg-muted/10 px-6 py-4">
                <Button
                  variant="outline"
                  className="h-11 rounded-lg"
                  onClick={() => setIsInviteOpen(false)}
                  disabled={sendInvite.isPending}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSendInvite}
                  disabled={!canInvite || !inviteEmail.trim() || sendInvite.isPending}
                  className="px-5"
                >
                  {sendInvite.isPending ? (
                    <>
                      <Loader2 size={16} className="mr-2 animate-spin" /> Sending...
                    </>
                  ) : (
                    "Send Invitation"
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <AlertDialog open={!!removeUser} onOpenChange={(open) => !open && setRemoveUser(null)}>
            <AlertDialogContent className="rounded-lg border-border/40">
              <AlertDialogHeader>
                <AlertDialogTitle>Remove Team Member</AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to remove{" "}
                  <span className="font-semibold text-foreground">{removeUser?.name}</span> from the organization?
                  They will lose access to all teams, projects, and data. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="rounded-lg">Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleRemoveMember}
                  disabled={removeMember.isPending}
                  className="rounded-lg bg-red-600 text-white hover:bg-red-700"
                >
                  {removeMember.isPending ? (
                    <Loader2 size={16} className="mr-2 animate-spin" />
                  ) : (
                    <UserMinus size={16} className="mr-2" />
                  )}
                  Remove Member
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <AlertDialog open={!!transferUser} onOpenChange={(open) => !open && setTransferUser(null)}>
            <AlertDialogContent className="rounded-lg border-amber-200 dark:border-amber-900/50">
              <AlertDialogHeader>
                <AlertDialogTitle className="flex items-center gap-2 text-amber-600">
                  <Crown size={20} /> Transfer Organization Ownership
                </AlertDialogTitle>
                <AlertDialogDescription className="space-y-3 pt-2">
                  <p>
                    Are you sure you want to transfer ownership to{" "}
                    <span className="font-bold text-foreground">{transferUser?.name}</span>?
                  </p>
                  <div className="rounded-lg border border-amber-100 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900/30 dark:bg-amber-900/20 dark:text-amber-400">
                    <p className="mb-1 font-bold italic">Warning: This action is permanent.</p>
                    <ul className="list-disc space-y-1 pl-4">
                      <li>You will lose all owner privileges.</li>
                      <li>
                        Your role will be demoted to <span className="font-bold text-primary">Admin</span>.
                      </li>
                      <li>{transferUser?.name} will have full control over the organization and its settings.</li>
                    </ul>
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="rounded-lg">Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleTransferOwnership}
                  disabled={transferOwnership.isPending}
                  className="rounded-lg border-none bg-amber-600 text-white hover:bg-amber-700"
                >
                  {transferOwnership.isPending ? (
                    <Loader2 size={16} className="mr-2 animate-spin" />
                  ) : (
                    <Key size={16} className="mr-2" />
                  )}
                  Confirm Transfer
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </MainLayout>
  );
}
