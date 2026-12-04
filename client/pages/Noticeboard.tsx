import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import ChannelSidebar, { NoticeAudienceScope } from "@/components/noticeboard/ChannelSidebar";
import ChannelPublishersDialog from "@/components/noticeboard/ChannelPublishersDialog";
import ChannelFormDialog from "@/components/noticeboard/ChannelFormDialog";
import NoticeStatCards from "@/components/noticeboard/NoticeStatCards";
import NoticeComposer from "@/components/noticeboard/NoticeComposer";
import NoticeFilterBar from "@/components/noticeboard/NoticeFilterBar";
import NoticeCard from "@/components/noticeboard/NoticeCard";
import NoticeSchedulePanel from "@/components/noticeboard/NoticeSchedulePanel";
import NoticeDetailDialog from "@/components/noticeboard/NoticeDetailDialog";
import {
  useNoticeChannels,
  useNotices,
  useNoticeStats,
  useNoticeSearch,
  useDeleteChannel,
} from "@/hooks/useNotices";
import { useTeams } from "@/hooks/useTeams";
import { useAuth } from "@/hooks/useAuth";
import { Megaphone, AlertTriangle, ArrowUpDown, Loader2, Menu, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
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
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { NoticeChannelShared } from "@shared/api";
import { toast } from "sonner";

const SEARCH_DEBOUNCE_MS = 300;

export default function Noticeboard() {
  const { user } = useAuth();
  const { id: routeNoticeId } = useParams<{ id?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [selectedAudience, setSelectedAudience] = useState<NoticeAudienceScope>("all");
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [selectedView, setSelectedView] = useState<string>("all");
  const [selectedFilter, setSelectedFilter] = useState<string>("all");
  const [selectedNoticeType, setSelectedNoticeType] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [sortBy, setSortBy] = useState<"created" | "upcoming">("created");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobileScheduleOpen, setMobileScheduleOpen] = useState(false);
  const [publishersChannel, setPublishersChannel] = useState<NoticeChannelShared | null>(null);
  const [channelFormOpen, setChannelFormOpen] = useState(false);
  const [editingChannel, setEditingChannel] = useState<NoticeChannelShared | null>(null);
  const [channelPendingDelete, setChannelPendingDelete] = useState<NoticeChannelShared | null>(null);

  const deleteChannel = useDeleteChannel();

  const noticeIdFromQuery = searchParams.get("notice");
  const detailNoticeId = routeNoticeId || noticeIdFromQuery || null;
  const isSearching = debouncedSearch.length >= 2;

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchTerm.trim()), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  const { data: channels = [], isLoading: channelsLoading } = useNoticeChannels();
  const { data: teams = [] } = useTeams();
  const {
    data: notices = [],
    isLoading: noticesLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useNotices({
    channelId: selectedChannelId || undefined,
    view: selectedView !== "all" ? selectedView : undefined,
    audience: selectedAudience === "common" ? "common" : undefined,
    teamId: selectedAudience === "team" ? selectedTeamId || undefined : undefined,
    noticeType: selectedNoticeType !== "all" ? selectedNoticeType : undefined,
  });
  const { data: searchResults = [], isLoading: searchLoading } = useNoticeSearch(debouncedSearch);
  const { data: orgStats } = useNoticeStats(null);
  const { data: channelStats } = useNoticeStats(selectedChannelId);
  const cardStats = selectedChannelId ? channelStats : orgStats;

  const isAdmin = user?.role === "owner" || user?.role === "admin";

  const isChannelPublisher = (channel: NoticeChannelShared | undefined, userId?: string | null) => {
    if (!channel || !userId) return false;
    return (channel.publishers || []).some((p) => String(p) === String(userId));
  };

  const canPublish = useMemo(() => {
    if (isAdmin) return true;
    if (!user?.id) return false;
    return channels.some((c) => isChannelPublisher(c, user.id));
  }, [isAdmin, user?.id, channels]);

  const publishableChannels = useMemo(() => {
    if (isAdmin) return channels;
    if (!user?.id) return [];
    return channels.filter((c) => isChannelPublisher(c, user.id));
  }, [isAdmin, user?.id, channels]);

  const activeChannel = useMemo(() => {
    if (selectedChannelId) {
      return channels.find((c) => c.id === selectedChannelId) || channels[0];
    }
    return channels[0];
  }, [channels, selectedChannelId]);

  /** Composer only when viewing a feed context the user may publish into. */
  const canComposeHere = useMemo(() => {
    if (!canPublish || publishableChannels.length === 0) return false;
    if (isAdmin) return true;
    // All-channels / views / common / team filters → show composer with their allowed channels only
    if (!selectedChannelId) return true;
    return publishableChannels.some((c) => c.id === selectedChannelId);
  }, [canPublish, publishableChannels, isAdmin, selectedChannelId]);

  const readOnlyForSelectedChannel =
    !!selectedChannelId &&
    !isAdmin &&
    canPublish &&
    !publishableChannels.some((c) => c.id === selectedChannelId);

  const selectedTeam = teams.find((t) => t.id === selectedTeamId);

  const baseNotices = isSearching ? searchResults : notices;

  const filteredNotices = baseNotices.filter((notice) => {
    if (!isSearching && searchTerm.trim() !== "") {
      const q = searchTerm.toLowerCase();
      const matchTitle = notice.title.toLowerCase().includes(q);
      const matchContent = notice.content.toLowerCase().includes(q);
      if (!matchTitle && !matchContent) return false;
    }

    if (selectedFilter === "urgent") return notice.priority === "urgent";
    if (selectedFilter === "pinned") return notice.isPinned;
    if (selectedFilter === "unread") return !notice.seenBy.includes(user?.id || "");
    return true;
  });

  const sortedNotices = [...filteredNotices].sort((a, b) => {
    if (sortBy === "upcoming") {
      return new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime();
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  // Keep the shell usable: only block the first paint on channels.
  // Notices/stats can load in the feed without hiding the composer.
  const isLoading = channelsLoading;

  const feedSubtitle = isSearching
    ? `Search: "${debouncedSearch}"`
    : selectedChannelId && activeChannel
      ? activeChannel.name
      : selectedAudience === "common"
        ? "Company-wide notices"
        : selectedAudience === "team" && selectedTeam
          ? `Team: ${selectedTeam.name}`
          : selectedView === "pinned"
            ? "Pinned notices"
            : selectedView === "urgent"
              ? "Urgent notices"
              : selectedView === "archive"
                ? "Archived notices"
                : selectedView === "scheduled"
                  ? "Scheduled notices"
                  : selectedView === "draft"
                    ? "Draft notices"
                    : "All notices";

  const closeDetail = () => {
    if (routeNoticeId) {
      navigate("/noticeboard");
    } else if (noticeIdFromQuery) {
      const next = new URLSearchParams(searchParams);
      next.delete("notice");
      setSearchParams(next, { replace: true });
    }
  };

  const sidebarProps = {
    channels,
    selectedChannelId,
    onSelectChannel: (id: string | null) => {
      setSelectedChannelId(id);
      setMobileSidebarOpen(false);
    },
    teams: teams.map((t) => ({
      id: t.id,
      name: t.name,
      memberCount: Array.isArray(t.members)
        ? t.members.length
        : (t as { memberCount?: number }).memberCount,
    })),
    selectedAudience,
    selectedTeamId,
    onSelectAudience: (scope: NoticeAudienceScope, teamId: string | null = null) => {
      setSelectedAudience(scope);
      setSelectedTeamId(scope === "team" ? teamId : null);
      setMobileSidebarOpen(false);
    },
    selectedView,
    onSelectView: (view: string) => {
      setSelectedView(view);
      setMobileSidebarOpen(false);
    },
    stats: orgStats,
    searchTerm,
    onSearchChange: setSearchTerm,
    isAdmin,
    canPublish,
    onManagePublishers: isAdmin ? setPublishersChannel : undefined,
    onCreateChannel: isAdmin
      ? () => {
          setEditingChannel(null);
          setChannelFormOpen(true);
        }
      : undefined,
    onEditChannel: isAdmin
      ? (channel: NoticeChannelShared) => {
          setEditingChannel(channel);
          setChannelFormOpen(true);
        }
      : undefined,
    onDeleteChannel: isAdmin ? setChannelPendingDelete : undefined,
  };

  return (
    <MainLayout>
      <div className="relative flex h-full min-h-0 flex-1 overflow-hidden">
        <ChannelSidebar {...sidebarProps} className="hidden lg:flex" />

        <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
          <SheetContent side="left" className="w-[17rem] p-0">
            <SheetHeader className="sr-only">
              <SheetTitle>Noticeboard navigation</SheetTitle>
            </SheetHeader>
            <ChannelSidebar {...sidebarProps} className="h-full w-full border-r-0" />
          </SheetContent>
        </Sheet>

        <div className="relative flex min-w-0 flex-1 flex-col overflow-y-auto">
          <div className="ui-shell-bg" />

          <div className="sticky top-0 z-20 flex items-center gap-2 border-b border-border/40 bg-background/95 px-4 py-2 backdrop-blur lg:hidden">
            <Button
              variant="outline"
              size="sm"
              className="h-9 rounded-lg"
              onClick={() => setMobileSidebarOpen(true)}
            >
              <Menu className="mr-1.5 size-4" />
              Menu
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-9 rounded-lg"
              onClick={() => setMobileScheduleOpen(true)}
            >
              <Calendar className="mr-1.5 size-4" />
              Calendar
            </Button>
            <span className="ml-auto truncate text-sm font-semibold text-muted-foreground">
              {feedSubtitle}
            </span>
          </div>

          {isLoading ? (
            <div className="relative z-10 flex min-h-[400px] flex-1 flex-col items-center justify-center gap-4">
              <Loader2 className="size-10 animate-spin text-primary" />
              <p className="text-sm font-medium text-muted-foreground">Loading noticeboard...</p>
            </div>
          ) : (
            <div className="ui-shell-inner ui-shell-inner--narrow space-y-5 md:space-y-6" data-tour="noticeboard-main">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
              >
                <NoticeStatCards stats={cardStats} />
              </motion.div>

              {!canPublish && (
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.08 }}
                  className="relative overflow-hidden rounded-lg border border-amber-500/20 bg-amber-500/5 p-4 backdrop-blur-sm md:p-5"
                >
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-amber-500/40 via-amber-500/10 to-transparent" />
                  <div className="relative flex items-start gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-amber-500/20 bg-amber-500/10">
                      <AlertTriangle className="size-4 text-amber-500" />
                    </div>
                    <div>
                      <span className="text-sm font-bold uppercase tracking-wider text-amber-600">
                        Employee View · Read Only
                      </span>
                      <p className="mt-1 text-sm leading-relaxed text-amber-600/90">
                        You can read notices here. Contact an admin if you need publishing access.
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {readOnlyForSelectedChannel && (
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.08 }}
                  className="relative overflow-hidden rounded-lg border border-border/40 bg-muted/20 p-4 md:p-5"
                >
                  <div className="relative flex items-start gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/40 bg-card">
                      <Megaphone className="size-4 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-sm font-bold text-foreground">
                        Read-only for {activeChannel?.name || "this channel"}
                      </span>
                      <p className="mt-1 text-sm text-muted-foreground">
                        You can read notices here, but publishing is limited to:{" "}
                        <span className="font-semibold text-foreground">
                          {publishableChannels.map((c) => c.name).join(", ") || "none"}
                        </span>
                        . Open one of those channels (or All channels) to compose.
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {canComposeHere && (
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.08 }}
                >
                  <NoticeComposer
                    channels={publishableChannels}
                    activeChannel={
                      publishableChannels.find((c) => c.id === selectedChannelId) ||
                      publishableChannels[0]
                    }
                    onChannelChange={(id) => setSelectedChannelId(id)}
                  />
                </motion.div>
              )}

              <motion.section
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="ui-panel"
              >
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-transparent" />

                <div className="relative flex flex-col gap-3 border-b border-border/30 px-4 py-3.5 sm:px-5 md:px-6">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10">
                        <Megaphone className="size-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-extrabold tracking-tight text-foreground md:text-lg">
                          {feedSubtitle}
                        </h2>
                        <p className="text-sm text-muted-foreground">
                          <span className="font-bold tabular-nums text-foreground">{sortedNotices.length}</span> in
                          current view
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 self-end lg:self-auto">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSortBy(sortBy === "created" ? "upcoming" : "created")}
                        className={cn(
                          "flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold",
                          sortBy === "upcoming"
                            ? "border-primary/30 bg-primary/10 text-primary"
                            : "border-border/40 text-muted-foreground hover:bg-muted/50 hover:text-primary"
                        )}
                      >
                        <ArrowUpDown className="size-3.5" />
                        {sortBy === "upcoming" ? "Upcoming" : "Newest"}
                      </Button>
                    </div>
                  </div>

                  {!isSearching && (
                    <NoticeFilterBar
                      selectedFilter={selectedFilter}
                      onFilterChange={setSelectedFilter}
                      selectedNoticeType={selectedNoticeType}
                      onNoticeTypeChange={setSelectedNoticeType}
                    />
                  )}
                </div>

                <div className="relative space-y-2.5 p-4 sm:p-5 md:p-6">
                  {(isSearching ? searchLoading : noticesLoading) ? (
                    <div className="flex min-h-[200px] flex-col items-center justify-center gap-3 py-12">
                      <Loader2 className="size-8 animate-spin text-primary" />
                      <p className="text-sm font-medium text-muted-foreground">Loading notices…</p>
                    </div>
                  ) : sortedNotices.length > 0 ? (
                    <>
                      {sortedNotices.map((notice, index) => (
                        <motion.div
                          key={notice.id}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.03 }}
                        >
                          <NoticeCard notice={notice as any} channels={channels} />
                        </motion.div>
                      ))}
                      {!isSearching && hasNextPage && (
                        <div className="flex justify-center pt-2">
                          <Button
                            variant="outline"
                            onClick={() => fetchNextPage()}
                            disabled={isFetchingNextPage}
                            className="rounded-lg"
                          >
                            {isFetchingNextPage ? (
                              <>
                                <Loader2 className="mr-2 size-4 animate-spin" />
                                Loading…
                              </>
                            ) : (
                              "Load more"
                            )}
                          </Button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed border-border/50 bg-muted/10 py-16 text-center">
                      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,hsl(var(--primary)/0.08),transparent_60%)]" />
                      <div className="relative mb-4 flex size-16 items-center justify-center rounded-lg border border-border/40 bg-card/80">
                        <Megaphone size={28} className="text-muted-foreground" />
                      </div>
                      <h3 className="relative text-lg font-bold text-foreground">
                        {isSearching ? "No search results" : "No notices yet"}
                      </h3>
                      <p className="relative mt-1.5 max-w-sm text-sm text-muted-foreground">
                        {isSearching
                          ? `No notices match "${debouncedSearch}". Try different keywords.`
                          : selectedAudience === "team"
                            ? "No notices for this team. Publish one with Audience set to this team."
                            : "There are no published announcements matching the current filters."}
                      </p>
                    </div>
                  )}
                </div>
              </motion.section>
            </div>
          )}
        </div>

        <NoticeSchedulePanel activeChannel={activeChannel} className="hidden lg:flex" />

        <Sheet open={mobileScheduleOpen} onOpenChange={setMobileScheduleOpen}>
          <SheetContent side="right" className="w-80 p-0">
            <SheetHeader className="sr-only">
              <SheetTitle>Schedule and resources</SheetTitle>
            </SheetHeader>
            <NoticeSchedulePanel activeChannel={activeChannel} className="h-full w-full border-l-0" />
          </SheetContent>
        </Sheet>

        <ChannelPublishersDialog
          channel={publishersChannel}
          open={!!publishersChannel}
          onOpenChange={(open) => {
            if (!open) setPublishersChannel(null);
          }}
        />

        <ChannelFormDialog
          open={channelFormOpen}
          onOpenChange={(open) => {
            setChannelFormOpen(open);
            if (!open) setEditingChannel(null);
          }}
          channel={editingChannel}
          onCreated={(channel) => {
            setSelectedChannelId(channel.id);
            setSelectedAudience("all");
            setSelectedView("all");
          }}
        />

        <AlertDialog
          open={!!channelPendingDelete}
          onOpenChange={(open) => {
            if (!open) setChannelPendingDelete(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete channel?</AlertDialogTitle>
              <AlertDialogDescription>
                {channelPendingDelete?.isDefault
                  ? "Default channels cannot be deleted."
                  : `“${channelPendingDelete?.name}” will be permanently removed. Channels with existing notices cannot be deleted.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={
                  !channelPendingDelete ||
                  channelPendingDelete.isDefault ||
                  deleteChannel.isPending
                }
                onClick={async (e) => {
                  e.preventDefault();
                  if (!channelPendingDelete || channelPendingDelete.isDefault) return;
                  try {
                    await deleteChannel.mutateAsync(channelPendingDelete.id);
                    if (selectedChannelId === channelPendingDelete.id) {
                      setSelectedChannelId(null);
                    }
                    toast.success("Channel deleted");
                    setChannelPendingDelete(null);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Failed to delete channel");
                  }
                }}
              >
                {deleteChannel.isPending ? "Deleting…" : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <NoticeDetailDialog
          noticeId={detailNoticeId}
          open={!!detailNoticeId}
          onOpenChange={(open) => {
            if (!open) closeDetail();
          }}
        />
      </div>
    </MainLayout>
  );
}
