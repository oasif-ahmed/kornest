import {
  Search,
  Pin,
  ShieldAlert,
  Archive,
  Users,
  Megaphone,
  Building2,
  Clock,
  Radio,
  FileEdit,
  Settings2,
  Plus,
  Pencil,
  Trash2,
  MoreHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NoticeChannelShared } from "@shared/api";

export type NoticeAudienceScope = "all" | "common" | "team";

export interface NoticeSidebarTeam {
  id: string;
  name: string;
  memberCount?: number;
}

interface NoticeStats {
  total: number;
  unread: number;
  actionRequired: number;
  urgent: number;
  pinned?: number;
  archived?: number;
  scheduled?: number;
  readRate?: number;
}

interface ChannelSidebarProps {
  channels: NoticeChannelShared[];
  selectedChannelId: string | null;
  onSelectChannel: (channelId: string | null) => void;
  teams: NoticeSidebarTeam[];
  selectedAudience: NoticeAudienceScope;
  selectedTeamId: string | null;
  onSelectAudience: (scope: NoticeAudienceScope, teamId?: string | null) => void;
  selectedView: string;
  onSelectView: (view: string) => void;
  stats: NoticeStats | undefined;
  searchTerm: string;
  onSearchChange: (val: string) => void;
  isAdmin?: boolean;
  canPublish?: boolean;
  onManagePublishers?: (channel: NoticeChannelShared) => void;
  onCreateChannel?: () => void;
  onEditChannel?: (channel: NoticeChannelShared) => void;
  onDeleteChannel?: (channel: NoticeChannelShared) => void;
  className?: string;
}

export default function ChannelSidebar({
  channels,
  selectedChannelId,
  onSelectChannel,
  teams,
  selectedAudience,
  selectedTeamId,
  onSelectAudience,
  selectedView,
  onSelectView,
  stats,
  searchTerm,
  onSearchChange,
  isAdmin = false,
  canPublish = false,
  onManagePublishers,
  onCreateChannel,
  onEditChannel,
  onDeleteChannel,
  className,
}: ChannelSidebarProps) {
  const views = [
    { id: "all", label: "All notices", icon: <Megaphone className="size-4" />, count: stats?.total || 0 },
    { id: "pinned", label: "Pinned", icon: <Pin className="size-4" />, count: stats?.pinned || 0 },
    { id: "urgent", label: "Urgent", icon: <ShieldAlert className="size-4" />, count: stats?.urgent || 0 },
    ...(canPublish
      ? [
          {
            id: "draft",
            label: "Drafts",
            icon: <FileEdit className="size-4" />,
            count: 0,
          },
        ]
      : []),
    ...(isAdmin
      ? [
          {
            id: "scheduled",
            label: "Scheduled",
            icon: <Clock className="size-4" />,
            count: stats?.scheduled || 0,
          },
        ]
      : []),
    { id: "archive", label: "Archive", icon: <Archive className="size-4" />, count: stats?.archived || 0 },
  ];

  const readRate = stats?.readRate ?? 0;
  const viewsActive = selectedAudience === "all" && !selectedChannelId;

  return (
    <aside
      className={cn(
        "relative flex h-full w-[17rem] shrink-0 flex-col overflow-y-auto border-r border-border/40 bg-card/50 backdrop-blur-md",
        className
      )}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-transparent" />

      <div className="border-b border-border/30 p-5">
        <div className="mb-1 flex size-9 items-center justify-center rounded-lg bg-primary/10">
          <Megaphone className="size-4 text-primary" />
        </div>
        <h2 className="mt-3 text-lg font-extrabold tracking-tight text-foreground">Noticeboard</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Official company communications
        </p>
      </div>

      <div className="p-4 pb-2">
        <div className="group relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
          <Input
            type="text"
            placeholder="Search notices..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="h-10 rounded-lg border-border/60 bg-muted/30 pl-10 text-sm font-medium"
          />
        </div>
      </div>

      <div className="flex flex-col gap-6 px-3 pb-4">
        <div>
          <div className="mb-2 flex items-center justify-between gap-2 px-2">
            <span className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Channels
            </span>
            {isAdmin && onCreateChannel && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 rounded-lg text-muted-foreground hover:text-primary"
                onClick={onCreateChannel}
                title="Create channel"
              >
                <Plus className="size-4" />
              </Button>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                onSelectChannel(null);
                onSelectAudience("all");
                onSelectView("all");
              }}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-all duration-200",
                !selectedChannelId && selectedAudience === "all" && selectedView === "all"
                  ? "border border-primary/20 bg-primary/10 text-primary shadow-sm"
                  : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
              )}
            >
              <Radio className="size-4 shrink-0" />
              <span className="truncate">All channels</span>
            </button>
            {channels.map((channel) => {
              const isActive = selectedChannelId === channel.id;
              const showMenu = isAdmin && (onEditChannel || onManagePublishers || onDeleteChannel);
              return (
                <div key={channel.id} className="group/channel flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectChannel(channel.id);
                      onSelectAudience("all");
                      onSelectView("all");
                    }}
                    className={cn(
                      "flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-all duration-200",
                      isActive
                        ? "border border-primary/20 bg-primary/10 text-primary shadow-sm"
                        : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                    )}
                  >
                    <Megaphone className={cn("size-4 shrink-0", isActive ? "text-primary" : "text-muted-foreground")} />
                    <span className="truncate">{channel.name}</span>
                  </button>
                  {showMenu && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 shrink-0 rounded-lg opacity-0 transition-opacity group-hover/channel:opacity-100 data-[state=open]:opacity-100"
                          onClick={(e) => e.stopPropagation()}
                          title="Channel options"
                        >
                          <MoreHorizontal className="size-3.5 text-muted-foreground" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        {onEditChannel && (
                          <DropdownMenuItem
                            onClick={() => onEditChannel(channel)}
                            className="gap-2"
                          >
                            <Pencil className="size-3.5" />
                            Edit channel
                          </DropdownMenuItem>
                        )}
                        {onManagePublishers && (
                          <DropdownMenuItem
                            onClick={() => onManagePublishers(channel)}
                            className="gap-2"
                          >
                            <Settings2 className="size-3.5" />
                            Manage publishers
                          </DropdownMenuItem>
                        )}
                        {onDeleteChannel && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => onDeleteChannel(channel)}
                              disabled={channel.isDefault}
                              className="gap-2 text-destructive focus:text-destructive"
                              title={
                                channel.isDefault
                                  ? "Default channels cannot be deleted"
                                  : "Delete channel"
                              }
                            >
                              <Trash2 className="size-3.5" />
                              {channel.isDefault ? "Delete (protected)" : "Delete channel"}
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <span className="mb-2 block px-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
            Views
          </span>
          <div className="flex flex-col gap-1">
            {views.map((view) => {
              const isActive = viewsActive && selectedView === view.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  onClick={() => {
                    onSelectChannel(null);
                    onSelectAudience("all");
                    onSelectView(view.id);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold transition-all duration-200",
                    isActive
                      ? "border border-primary/20 bg-primary/10 text-primary shadow-sm"
                      : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <span className={cn(isActive ? "text-primary" : "text-muted-foreground")}>{view.icon}</span>
                    <span>{view.label}</span>
                  </div>
                  {(view.count > 0 || view.id === "all") && view.id !== "draft" && (
                    <span
                      className={cn(
                        "min-w-[1.25rem] rounded-full px-2 py-0.5 text-center text-sm font-bold tabular-nums",
                        isActive
                          ? "border border-primary/20 bg-card text-primary"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {view.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="mb-2 block px-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
            Common
          </span>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                onSelectChannel(null);
                onSelectAudience("common");
                onSelectView("all");
              }}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-all duration-200",
                selectedAudience === "common"
                  ? "border border-primary/20 bg-primary/10 text-primary shadow-sm"
                  : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
              )}
            >
              <Building2
                className={cn(
                  "size-4",
                  selectedAudience === "common" ? "text-primary" : "text-muted-foreground"
                )}
              />
              <span className="truncate">Company-wide</span>
            </button>
          </div>
        </div>

        <div>
          <span className="mb-2 block px-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
            Teams
          </span>
          <div className="flex flex-col gap-1">
            {teams.length === 0 ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">
                No teams yet. Create a team to target notices.
              </p>
            ) : (
              teams.map((team) => {
                const isActive = selectedAudience === "team" && selectedTeamId === team.id;
                return (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => {
                      onSelectChannel(null);
                      onSelectAudience("team", team.id);
                      onSelectView("all");
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-all duration-200",
                      isActive
                        ? "border border-primary/20 bg-primary/10 text-primary shadow-sm"
                        : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Users className={cn("size-4 shrink-0", isActive ? "text-primary" : "text-muted-foreground")} />
                      <span className="truncate">{team.name}</span>
                    </div>
                    {typeof team.memberCount === "number" && (
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {team.memberCount}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="mt-auto border-t border-border/30 p-4">
        <div className="rounded-lg border border-border/40 bg-card/70 p-4 shadow-sm backdrop-blur-sm">
          <div className="mb-2 flex items-center justify-between text-sm font-semibold text-muted-foreground">
            <span>Read rate</span>
            <span className="font-extrabold tabular-nums text-primary">{readRate}%</span>
          </div>
          <Progress value={readRate} className="h-2 bg-muted [&>div]:rounded-full [&>div]:bg-primary" />
        </div>
      </div>
    </aside>
  );
}
