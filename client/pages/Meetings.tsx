import { useEffect, useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { MeetingCard, Meeting } from "@/components/meetings/MeetingCard";
import { MeetingScheduler, MeetingSchedulerSaveData } from "@/components/meetings/MeetingScheduler";
import { MeetingSessionHistoryList } from "@/components/meetings/MeetingSessionHistoryList";
import { MeetingRecordingsList } from "@/components/meetings/MeetingRecordingsList";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { authFetch } from "@/lib/api";
import { MeetingSessionRecord, isMeetingUpcoming } from "@/lib/meetingSession";
import { cn } from "@/lib/utils";
import {
  Plus,
  Video,
  Calendar as CalendarIcon,
  Clock,
  Search,
  Grid3X3,
  List,
  Users,
  History,
  ArrowRight,
  Activity,
  Film,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePlanFeatures } from "@/hooks/usePlanFeatures";

type MeetingsTab = "schedule" | "history" | "recordings";

export default function Meetings() {
  const [activeTab, setActiveTab] = useState<MeetingsTab>("schedule");
  const [sessionHistory, setSessionHistory] = useState<MeetingSessionRecord[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | undefined>();
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [isRecordingsLoading, setIsRecordingsLoading] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();
  const { hasModule: hasPlanModule } = usePlanFeatures();
  const canViewRecordings = hasPlanModule("recording");

  useEffect(() => {
    fetchMeetings();
  }, []);

  useEffect(() => {
    if (activeTab !== "history") return;

    const fetchHistory = async () => {
      try {
        setIsHistoryLoading(true);
        const res = await authFetch("/api/meetings/history?engine=sfu&type=meeting");
        if (!res.ok) throw new Error("Failed to fetch history");
        const data = await res.json();
        setSessionHistory(data.sessions ?? []);
      } catch {
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to load meeting history",
        });
      } finally {
        setIsHistoryLoading(false);
      }
    };

    fetchHistory();
  }, [activeTab, toast]);

  const fetchMeetings = async () => {
    try {
      setIsLoading(true);
      const response = await authFetch("/api/meetings?type=meeting");
      const data = await response.json();
      setMeetings(data.meetings);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to fetch meetings",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateMeeting = () => {
    setSelectedMeeting(undefined);
    setFormOpen(true);
  };

  const handleEditMeeting = (meeting: Meeting) => {
    setSelectedMeeting(meeting);
    setFormOpen(true);
  };

  const handleDeleteMeeting = async (meetingId: string) => {
    try {
      const response = await authFetch(`/api/meetings/${meetingId}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Failed to delete meeting");

      setMeetings((prev) => prev.filter((m) => m.id !== meetingId));
      toast({
        title: "Success",
        description: "Meeting deleted successfully",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to delete meeting",
      });
    }
  };

  const handleResendInvites = async (meetingId: string) => {
    try {
      const res = await authFetch(`/api/meetings/${meetingId}/send-invites`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to send invitations");

      toast({
        title: "Invitations Sent",
        description: "Invitation emails sent to pending participants.",
      });
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not send invitations. Please try again.",
      });
    }
  };

  const handleSaveMeeting = async (meetingData: MeetingSchedulerSaveData) => {
    try {
      const method = selectedMeeting ? "PATCH" : "POST";
      const url = selectedMeeting
        ? `/api/meetings/${selectedMeeting.id}`
        : "/api/meetings";

      const response = await authFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(meetingData),
      });

      if (!response.ok) throw new Error("Failed to save meeting");

      const savedMeeting = await response.json();

      if (selectedMeeting) {
        setMeetings((prev) =>
          prev.map((m) => (m.id === selectedMeeting.id ? savedMeeting : m))
        );
        toast({
          title: "Success",
          description: "Meeting updated successfully",
        });
      } else {
        setMeetings((prev) => [...prev, savedMeeting]);
        toast({
          title: "Success",
          description: "Meeting scheduled successfully",
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to save meeting",
      });
    }
  };

  const filteredMeetings = meetings.filter((m) =>
    m.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const now = new Date();
  const upcomingMeetings = filteredMeetings
    .filter((m) => isMeetingUpcoming(m))
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  const pastMeetings = filteredMeetings
    .filter((m) => !isMeetingUpcoming(m))
    .sort((a, b) => new Date(b.endTime).getTime() - new Date(a.endTime).getTime());

  const filteredSessionHistory = sessionHistory.filter((session) =>
    session.meetingTitle.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalMeetings = meetings.length;
  const ongoingMeetings = meetings.filter((m) => m.status === "ongoing").length;
  const totalParticipants = meetings.reduce((acc, m) => acc + m.participants.length, 0);

  const meetingBadges = [
    {
      label: "Total meetings",
      value: totalMeetings,
      icon: CalendarIcon,
      className: "border-primary/20 bg-primary/10 text-primary",
      iconClass: "text-primary",
    },
    {
      label: "In progress",
      value: ongoingMeetings,
      icon: Activity,
      className: "border-emerald-500/20 bg-emerald-500/10 text-emerald-600",
      iconClass: "text-emerald-500",
      live: ongoingMeetings > 0,
    },
    {
      label: "Upcoming",
      value: upcomingMeetings.length,
      icon: Clock,
      className: "border-violet-500/20 bg-violet-500/10 text-violet-600 dark:text-violet-400",
      iconClass: "text-violet-600",
    },
    {
      label: "Participants",
      value: totalParticipants,
      icon: Users,
      className: "border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400",
      iconClass: "text-amber-600",
    },
  ];

  return (
    <MainLayout>
      <div className="ui-shell-page">
        <div className="ui-shell-bg" />

        <div className="ui-shell-inner max-lg:pb-8 md:pb-12" data-tour="meetings-main">

          {/* Toolbar */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-transparent" />

            <div className="relative flex flex-col gap-3 md:gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
              <div className="flex min-w-0 flex-1 flex-row flex-wrap items-center gap-2 sm:gap-3 md:flex-nowrap md:justify-between lg:justify-start lg:gap-4">
                <div className="group relative min-w-0 w-full flex-1 lg:w-64 lg:flex-none">
                  <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
                  <Input
                    placeholder="Search meetings..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-10 w-full rounded-lg border-border/60 bg-muted/30 pl-10 text-sm sm:h-11"
                  />
                </div>

                {activeTab === "schedule" && (
                  <div className="flex shrink-0 gap-1 rounded-lg border border-border/40 bg-muted/30 p-1">
                    <button
                      type="button"
                      onClick={() => setViewMode("grid")}
                      className={cn(
                        "flex size-9 items-center justify-center rounded-lg transition-all",
                        viewMode === "grid"
                          ? "bg-card text-primary shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                      aria-label="Grid view"
                    >
                      <Grid3X3 size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("list")}
                      className={cn(
                        "flex size-9 items-center justify-center rounded-lg transition-all",
                        viewMode === "list"
                          ? "bg-card text-primary shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                      aria-label="List view"
                    >
                      <List size={16} />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex min-w-0 flex-col gap-2 md:flex-row md:items-center md:justify-between md:gap-3 lg:shrink-0 lg:justify-start lg:gap-2 lg:border-l lg:border-border/40 lg:pl-4">
                <div
                  className={cn(
                    "grid w-full gap-1 rounded-lg border border-border/40 bg-muted/30 p-1 md:w-auto lg:w-fit",
                    canViewRecordings ? "grid-cols-3" : "grid-cols-2"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTab("schedule")}
                    className={cn(
                      "flex min-w-0 items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold transition-all sm:gap-2 sm:px-3.5 sm:text-sm md:px-4",
                      activeTab === "schedule"
                        ? "bg-card text-primary shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <CalendarIcon size={16} className="shrink-0" />
                    <span className="truncate">Schedule</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("history")}
                    className={cn(
                      "flex min-w-0 items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold transition-all sm:gap-2 sm:px-3.5 sm:text-sm md:px-4",
                      activeTab === "history"
                        ? "bg-card text-primary shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <History size={16} className="shrink-0" />
                    <span className="truncate">History</span>
                    {sessionHistory.length > 0 && activeTab !== "history" && (
                      <span className="shrink-0 rounded-full bg-primary/10 px-1 py-0.5 text-[10px] font-bold text-primary sm:px-1.5 sm:text-xs">
                        {sessionHistory.length}
                      </span>
                    )}
                  </button>
                  {canViewRecordings && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("recordings")}
                      className={cn(
                        "flex min-w-0 items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold transition-all sm:gap-2 sm:px-3.5 sm:text-sm md:px-4",
                        activeTab === "recordings"
                          ? "bg-card text-primary shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Film size={16} className="shrink-0" />
                      <span className="truncate">Recordings</span>
                    </button>
                  )}
                </div>
                <Button
                  onClick={handleCreateMeeting}
                  className="h-10 w-full gap-2 px-4 text-sm font-semibold md:w-auto sm:h-11 lg:w-auto lg:px-5"
                >
                  <Plus className="size-4 shrink-0" />
                  <span className="truncate">Schedule Meeting</span>
                  <ArrowRight className="size-3.5 shrink-0 opacity-70 max-sm:hidden" />
                </Button>
              </div>
            </div>
          </motion.div>

          {/* Content */}
          {activeTab === "history" ? (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="ui-panel"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-transparent" />
              <div className="relative border-b border-border/30 px-4 py-3.5 md:px-5 md:py-4 lg:px-6">
                <p className="text-xs font-semibold text-muted-foreground sm:text-sm">Session archive</p>
                <h2 className="text-lg font-extrabold tracking-tight text-foreground md:text-xl">Meeting history</h2>
              </div>
              <div className="relative p-4 md:p-5 lg:p-6">
                <MeetingSessionHistoryList
                  sessions={filteredSessionHistory}
                  isLoading={isHistoryLoading}
                  emptyTitle="No completed sessions yet"
                  emptyDescription="Duration is recorded when everyone leaves a custom meeting (mediasoup)."
                  engineLabel="CUSTOM"
                  meetingLinkPrefix="/meetings"
                />
              </div>
            </motion.div>
          ) : activeTab === "recordings" ? (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="ui-panel"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-transparent" />
              <div className="relative border-b border-border/30 px-4 py-3.5 md:px-5 md:py-4 lg:px-6">
                <p className="text-xs font-semibold text-muted-foreground sm:text-sm">Org storage</p>
                <h2 className="text-lg font-extrabold tracking-tight text-foreground md:text-xl">Meeting recordings</h2>
                <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                  Play, download, or delete recordings saved from your meetings.
                </p>
              </div>
              <div className="relative p-4 md:p-5 lg:p-6">
                <MeetingRecordingsList
                  searchQuery={searchQuery}
                  isLoading={isRecordingsLoading}
                  onLoadingChange={setIsRecordingsLoading}
                />
              </div>
            </motion.div>
          ) : isLoading ? (
            <div className="flex items-center justify-center rounded-lg border border-border/40 bg-card/60 py-16 backdrop-blur-md max-lg:py-20 lg:py-24">
              <div className="flex flex-col items-center gap-4">
                <div className="size-10 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
                <p className="text-sm font-medium text-muted-foreground">Loading meetings...</p>
              </div>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={viewMode}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-4 max-lg:space-y-5 lg:space-y-6"
              >
                {upcomingMeetings.length > 0 && (
                  <div className="ui-panel">
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-emerald-500/40 via-primary/20 to-transparent" />
                    <div className="relative flex flex-wrap items-center gap-2 border-b border-border/30 px-4 py-3.5 sm:gap-3 md:px-5 md:py-4 lg:px-6">
                      <span className="size-2 shrink-0 animate-pulse rounded-full bg-emerald-500" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-muted-foreground sm:text-sm">On the calendar</p>
                        <h2 className="text-lg font-extrabold tracking-tight text-foreground md:text-xl">Upcoming meetings</h2>
                      </div>
                      <span className="ml-auto rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-xs font-bold tabular-nums text-primary sm:px-3 sm:py-1 sm:text-sm">
                        {upcomingMeetings.length}
                      </span>
                    </div>
                    <div
                      className={cn(
                        "relative p-4 md:p-5 lg:p-6",
                        viewMode === "grid"
                          ? "grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-5"
                          : "space-y-3"
                      )}
                    >
                      {upcomingMeetings.map((meeting, index) => (
                        <motion.div
                          key={meeting.id}
                          initial={{ opacity: 0, y: 16 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.04 }}
                        >
                          <MeetingCard
                            meeting={meeting}
                            onEdit={handleEditMeeting}
                            onDelete={handleDeleteMeeting}
                            onResendInvites={handleResendInvites}
                            viewMode={viewMode}
                          />
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}

                {pastMeetings.length > 0 && (
                  <div>
                    <div className="ui-panel mb-4 px-4 py-3.5 md:px-5 md:py-4 lg:hidden">
                      <p className="text-xs font-semibold text-muted-foreground sm:text-sm">Earlier</p>
                      <h2 className="text-lg font-extrabold tracking-tight text-foreground md:text-xl">Past meetings</h2>
                    </div>
                    <div
                      className={cn(
                        "relative",
                        viewMode === "grid"
                          ? "grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-5"
                          : "space-y-3"
                      )}
                    >
                      {pastMeetings.map((meeting, index) => (
                        <motion.div
                          key={meeting.id}
                          initial={{ opacity: 0, y: 16 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.04 }}
                        >
                          <MeetingCard
                            meeting={meeting}
                            onEdit={handleEditMeeting}
                            onDelete={handleDeleteMeeting}
                            onResendInvites={handleResendInvites}
                            viewMode={viewMode}
                          />
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}

                {filteredMeetings.length === 0 && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="relative overflow-hidden rounded-lg border border-dashed border-border/50 bg-card/40 px-4 py-12 text-center backdrop-blur-md sm:py-16 lg:py-16"
                  >
                    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,hsl(var(--primary)/0.08),transparent_60%)]" />
                    <div className="relative">
                      <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 sm:mb-6 sm:size-20">
                        <Video className="text-primary" size={32} />
                      </div>
                      <h3 className="mb-2 text-lg font-bold text-foreground sm:text-xl">No meetings found</h3>
                      <p className="mb-5 text-sm text-muted-foreground sm:mb-6">
                        {searchQuery ? "Try adjusting your search" : "Schedule your first meeting to get started"}
                      </p>
                      <Button onClick={handleCreateMeeting} className="w-full max-w-xs sm:w-auto">
                        <Plus size={18} className="mr-2" />
                        Schedule Meeting
                      </Button>
                    </div>
                  </motion.div>
                )}
              </motion.div>
            </AnimatePresence>
          )}

          <MeetingScheduler
            open={formOpen}
            meeting={selectedMeeting}
            onClose={() => {
              setFormOpen(false);
              setSelectedMeeting(undefined);
            }}
            onSave={handleSaveMeeting}
            onDelete={handleDeleteMeeting}
            defaultOrganizer={user ? `${user.firstName} ${user.lastName}` : undefined}
          />
        </div>
      </div>
    </MainLayout>
  );
}
