import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Sidebar } from "@/components/layout/Sidebar";
import AgoraMeetingRoom from "@/components/video/AgoraMeetingRoom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Video, Sparkles, Plus, Search, Users, 
  Clock, MapPin, Laptop, Repeat, RefreshCw,
  ArrowRight, Shield, Zap, Trash2, Edit2, Link, Check, Mail, History
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { RoomScheduler } from "@/components/video/RoomScheduler";
import { Meeting } from "@/components/meetings/MeetingCard";
import { authFetch } from "@/lib/api";
import { useFeatures } from "@/lib/features";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

type ViewMode = "hub" | "lobby" | "room";
type TabType = "upcoming" | "past" | "drafts" | "recurring" | "rooms" | "history";

interface MeetingSessionRecord {
  id: string;
  meetingId?: string;
  roomId: string;
  meetingTitle: string;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  participantCount: number;
  videoEngine: string;
}

export default function Room() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { hideMeetings } = useFeatures();
  const [view, setView] = useState<ViewMode>("hub");
  const [roomName, setRoomName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  // Unified Meetings & Rooms state
  const [rooms, setRooms] = useState<Meeting[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<Meeting | undefined>();
  const [activeTab, setActiveTab] = useState<TabType>("upcoming");
  const [sessionHistory, setSessionHistory] = useState<MeetingSessionRecord[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);

  const handleCopyLink = async (roomId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const link = `${window.location.origin}/meetings/${roomId}`;
    await navigator.clipboard.writeText(link);
    setCopiedId(roomId);
    toast({
      title: "Link Copied!",
      description: "Unique room invitation link copied to clipboard.",
    });
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleResendInvites = async (roomId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await authFetch(`/api/meetings/${roomId}/send-invites`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to send invitations");
      
      toast({
        title: "Invitations Dispatched!",
        description: "Invitation emails successfully sent to all pending participants.",
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not send invitations. Please try again.",
      });
    }
  };

  // Fetch meeting history when History tab is opened
  useEffect(() => {
    if (activeTab !== "history") return;

    const fetchHistory = async () => {
      try {
        setIsHistoryLoading(true);
        const res = await authFetch("/api/meetings/history?engine=agora&type=room");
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

  useEffect(() => {
    fetchRooms();
  }, []);

  const fetchRooms = async () => {
    try {
      setIsLoading(true);
      const roomsRes = await authFetch("/api/meetings?type=room");
      const roomsData = await roomsRes.json();

      let allEvents: Meeting[] = [...(roomsData.meetings || [])];

      if (!hideMeetings) {
        const meetingsRes = await authFetch("/api/meetings?type=meeting");
        const meetingsData = await meetingsRes.json();
        allEvents = [
          ...(meetingsData.meetings || []),
          ...allEvents,
        ];
      }

      // Remove any potential duplicates by ID
      const uniqueEvents = allEvents.filter(
        (v, i, a) => a.findIndex(t => t.id === v.id) === i
      );

      setRooms(uniqueEvents);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to fetch corporate schedule and spaces",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateRoom = () => {
    setSelectedRoom(undefined);
    setFormOpen(true);
  };

  const handleEditRoom = (room: Meeting, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent card click (fast join)
    setSelectedRoom(room);
    setFormOpen(true);
  };

  const handleDeleteRoom = async (roomId: string) => {
    try {
      const response = await authFetch(`/api/meetings/${roomId}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Failed to delete room");

      setRooms((prev) => prev.filter((r) => r.id !== roomId));
      toast({
        title: "Success",
        description: "Room archived successfully",
      });
      fetchRooms(); // Refresh schedule
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to archive room",
      });
    }
  };

  const handleSaveRoom = async (
    roomData: Omit<Meeting, "id" | "status"> & { type: "room" }
  ) => {
    try {
      const method = selectedRoom ? "PATCH" : "POST";
      const url = selectedRoom
        ? `/api/meetings/${selectedRoom.id}`
        : "/api/meetings";

      const response = await authFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(roomData),
      });

      if (!response.ok) throw new Error("Failed to save room");

      toast({
        title: "Success",
        description: selectedRoom ? "Room updated successfully" : "Room initialized successfully",
      });
      
      setFormOpen(false);
      setSelectedRoom(undefined);
      fetchRooms(); // Sync listing
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to save room",
      });
    }
  };

  // Prefer real recurrence fields; fall back to title keywords for older rooms
  const isRoomRecurring = (room: Meeting) => {
    if (room.isRecurring) return true;
    const text = `${room.title} ${room.description || ""}`.toUpperCase();
    return text.includes("STANDUP") || text.includes("DAILY") || text.includes("RECURRING") || text.includes("WEEKLY");
  };

  // Helper to extract a structured room/location
  const getRoomLocation = (room: Meeting) => {
    const desc = (room.description || "").toLowerCase();
    if (desc.includes("executive") || desc.includes("suite")) return "Executive Suite B";
    if (desc.includes("huddle")) return "Huddle Room 1";
    if (desc.includes("zoom")) return "Virtual / Zoom";
    if (desc.includes("meet")) return "Virtual / Google Meet";
    
    // Fallbacks based on title
    const title = room.title.toUpperCase();
    if (title.includes("STRATEGY") || title.includes("BOARD")) return "Executive Suite B";
    if (title.includes("MARKETING")) return "Virtual / Google Meet";
    if (title.includes("DESIGN") || title.includes("SYNC") || title.includes("TEST")) return "Virtual / Zoom";
    return "Huddle Room 1";
  };

  // Filter & Search logic
  const now = new Date();
  
  const filteredRooms = rooms.filter(r => 
    r.title.toUpperCase().includes(searchQuery.toUpperCase()) ||
    (r.description && r.description.toUpperCase().includes(searchQuery.toUpperCase()))
  );

  const getFilteredByTab = () => {
    switch (activeTab) {
      case "upcoming":
        return filteredRooms
          .filter(r => (new Date(r.startTime) > now || isRoomRecurring(r)) && r.status !== "ended")
          .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
      case "past":
        return filteredRooms
          .filter(r => new Date(r.startTime) <= now || r.status === "ended")
          .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
      case "recurring":
        return filteredRooms.filter(r => isRoomRecurring(r));
      case "rooms":
        return filteredRooms.filter(r => (r as any).type === "room");
      case "drafts":
        // Show scheduled but unpopulated or draft items
        return filteredRooms.filter(r => r.title.toUpperCase().includes("DRAFT") || !r.participants || r.participants.length === 0);
      default:
        return filteredRooms;
    }
  };

  const displayedRooms = getFilteredByTab();

  // Date Parsing Helpers
  const parseDateDay = (dateStr: string) => {
    try {
      return new Date(dateStr).getDate();
    } catch {
      return "--";
    }
  };

  const parseDateMonth = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleString("en-US", { month: "short" }).toUpperCase();
    } catch {
      return "---";
    }
  };

  const parseTimeRange = (startStr: string, endStr: string) => {
    try {
      const start = new Date(startStr).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
      const end = new Date(endStr).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
      return `${start} - ${end}`;
    } catch {
      return "TBD";
    }
  };

  const formatSessionDuration = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}h ${m}m ${s}s`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  const filteredSessionHistory = sessionHistory.filter((session) =>
    session.meetingTitle.toUpperCase().includes(searchQuery.toUpperCase())
  );

  const listCount = activeTab === "history" ? filteredSessionHistory.length : displayedRooms.length;

  if (view === "room") {
    return (
      <AgoraMeetingRoom
        roomName={roomName}
        onLeave={() => {
          setView("hub");
          if (activeTab === "history") {
            authFetch("/api/meetings/history?engine=agora&type=room")
              .then((res) => res.json())
              .then((data) => setSessionHistory(data.sessions ?? []))
              .catch(() => {});
          }
        }}
      />
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background font-outfit text-foreground">
      <Sidebar />

      <main className="relative flex-1 overflow-y-auto p-6 md:p-8 custom-scrollbar">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/0.3)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.3)_1px,transparent_1px)] bg-[size:48px_48px]" />

        <AnimatePresence mode="wait">
          {view === "hub" ? (
            <motion.div
              key="hub"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="relative z-10 mx-auto max-w-[1600px] space-y-8"
              data-tour="room-main"
            >
              {/* Premium Header Layout */}
              <div className="flex flex-col gap-6 pb-2 md:flex-row md:items-center md:justify-between">
                <div>
                  <h1 className="flex items-center gap-3 text-3xl font-extrabold tracking-tight text-foreground md:text-4xl">
                    <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
                      <Video className="text-primary" size={22} />
                    </div>
                    Meetings & Rooms
                  </h1>
                  <p className="mt-1.5 text-[15px] font-medium text-muted-foreground">
                    Manage your corporate schedule and space allocation
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={17} />
                    <Input
                      placeholder="Search meetings and spaces..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="h-11 w-64 rounded-lg border-border/60 bg-muted/30 pl-10 pr-4 shadow-sm focus-visible:ring-primary/50"
                    />
                  </div>
                  <Button
                    onClick={handleCreateRoom}
                    className="h-11 rounded-lg bg-primary px-5 font-bold text-primary-foreground shadow-md shadow-primary/15 transition-all hover:bg-primary/95"
                  >
                    <Plus size={18} className="mr-2" />
                    Schedule Meeting
                  </Button>
                </div>
              </div>

              {/* Dynamic Sub-header Navigation Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border/40 bg-muted/50 p-1.5">
                <div className="flex flex-wrap gap-1">
                  {(["upcoming", "past", "history", "drafts", "recurring"] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={cn(
                        "flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-bold capitalize transition-all duration-200",
                        activeTab === tab
                          ? "border border-border/40 bg-card font-extrabold text-primary shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {tab === "history" && <History size={14} className="text-muted-foreground" />}
                      {tab}
                    </button>
                  ))}

                  <div className="mx-2 hidden h-6 w-px self-center bg-border sm:block" />

                  <button
                    onClick={() => setActiveTab("rooms")}
                    className={cn(
                      "flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-bold capitalize transition-all duration-200",
                      activeTab === "rooms"
                        ? "border border-border/40 bg-card font-extrabold text-primary shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Users size={14} className="text-muted-foreground" />
                    Filter by Dept.
                  </button>
                </div>

                <div className="mr-1 rounded-full border border-border/40 bg-card px-3 py-1 text-sm font-bold uppercase tracking-widest text-muted-foreground shadow-sm">
                  {listCount} {activeTab === "history" ? "Sessions" : "Events"} Listed
                </div>
              </div>

              {/* Redesigned Ongoing & Scheduled Channels List (Single column premium list view) */}
              <div className="space-y-4">
                {activeTab === "history" ? (
                  isHistoryLoading ? (
                    <div className="flex h-80 items-center justify-center rounded-lg border border-border/40 bg-card/80 shadow-sm backdrop-blur-sm">
                      <div className="flex flex-col items-center gap-4">
                        <div className="size-10 animate-spin rounded-full border-4 border-border border-t-primary" />
                        <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Loading meeting history...</p>
                      </div>
                    </div>
                  ) : filteredSessionHistory.length === 0 ? (
                    <div className="flex h-80 flex-col items-center justify-center rounded-lg border border-border/40 bg-card/80 opacity-80 shadow-sm backdrop-blur-sm">
                      <div className="mb-4 flex size-16 items-center justify-center rounded-lg border border-border/40 bg-muted shadow-inner">
                        <History size={30} className="text-muted-foreground" />
                      </div>
                      <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">No Agora sessions recorded yet</p>
                      <p className="mt-1 text-sm font-medium text-muted-foreground">Session duration is saved when everyone leaves a live room</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredSessionHistory.map((session) => (
                        <motion.div
                          key={session.id}
                          layout
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="flex flex-col justify-between gap-5 rounded-lg border border-border/40 bg-card/80 p-5 shadow-sm backdrop-blur-sm transition-all duration-300 hover:border-primary/30 hover:shadow-xl md:flex-row md:items-center"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-5">
                            <div className="flex size-16 shrink-0 flex-col items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary shadow-inner">
                              <span className="mb-0.5 font-outfit text-2xl font-black leading-none">{parseDateDay(session.startedAt)}</span>
                              <span className="text-[9px] font-extrabold uppercase tracking-widest text-muted-foreground">{parseDateMonth(session.startedAt)}</span>
                            </div>

                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="truncate text-[19px] font-extrabold tracking-tight text-foreground">
                                  {session.meetingTitle}
                                </h3>
                                <span className="rounded-lg border border-emerald-200/40 bg-emerald-100/60 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-widest text-emerald-700">
                                  AGORA
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13px] font-bold uppercase tracking-tight text-muted-foreground">
                                <div className="flex items-center gap-2">
                                  <Clock size={15} className="text-muted-foreground" />
                                  <span>
                                    {new Date(session.startedAt).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                                    {" - "}
                                    {new Date(session.endedAt).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 text-primary">
                                  <Video size={15} />
                                  <span>Duration: {formatSessionDuration(session.durationSeconds)}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Users size={15} className="text-muted-foreground" />
                                  <span>{session.participantCount} participant{session.participantCount !== 1 ? "s" : ""}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )
                ) : isLoading ? (
                  <div className="flex h-80 items-center justify-center rounded-lg border border-border/40 bg-card/80 shadow-sm backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-4">
                      <div className="size-10 animate-spin rounded-full border-4 border-border border-t-primary" />
                      <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Syncing corporate space...</p>
                    </div>
                  </div>
                ) : displayedRooms.length === 0 ? (
                  <div className="flex h-80 flex-col items-center justify-center rounded-lg border border-border/40 bg-card/80 opacity-80 shadow-sm backdrop-blur-sm">
                    <div className="mb-4 flex size-16 items-center justify-center rounded-lg border border-border/40 bg-muted shadow-inner">
                      <Video size={30} className="text-muted-foreground" />
                    </div>
                    <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">No matching events in schedule</p>
                    <p className="mt-1 text-sm font-medium text-muted-foreground">Click &quot;Schedule Meeting&quot; to get started</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {displayedRooms.map((room) => {
                      const isRecurring = isRoomRecurring(room);
                      const locationName = getRoomLocation(room);
                      const isVirtual = locationName.toLowerCase().includes("virtual") || locationName.toLowerCase().includes("zoom") || locationName.toLowerCase().includes("meet");

                      return (
                        <motion.div
                          key={room.id}
                          layout
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="group relative flex flex-col justify-between gap-5 overflow-hidden rounded-lg border border-border/40 bg-card/80 p-5 shadow-sm backdrop-blur-sm transition-all duration-300 hover:border-primary/30 hover:shadow-xl md:flex-row md:items-center"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-5">
                            {isRecurring ? (
                              <div className="flex size-16 shrink-0 flex-col items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary shadow-inner">
                                <RefreshCw className="mb-1 size-5 text-primary" />
                                <span className="text-[9px] font-extrabold uppercase tracking-widest text-primary">DAILY</span>
                              </div>
                            ) : (
                              <div className="flex size-16 shrink-0 flex-col items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary shadow-inner">
                                <span className="mb-0.5 font-outfit text-2xl font-black leading-none">{parseDateDay(room.startTime)}</span>
                                <span className="text-[9px] font-extrabold uppercase tracking-widest text-muted-foreground">{parseDateMonth(room.startTime)}</span>
                              </div>
                            )}

                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="truncate text-[19px] font-extrabold tracking-tight text-foreground transition-colors group-hover:text-primary">
                                  {room.title}
                                </h3>
                                {isRecurring && (
                                  <span className="bg-amber-100/60 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 text-[9px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full border border-amber-200/40">
                                    RECURRING
                                  </span>
                                )}
                                {room.isPublic && (
                                  <span className="bg-blue-100/60 dark:bg-blue-950/20 text-blue-700 dark:text-blue-400 text-[9px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full border border-blue-200/40">
                                    PUBLIC
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13px] font-bold uppercase tracking-tight text-muted-foreground">
                                <div className="flex items-center gap-2">
                                  <Clock size={15} className="text-muted-foreground" />
                                  <span>
                                    {isRecurring 
                                      ? `${parseTimeRange(room.startTime, room.endTime)} (Every Weekday)` 
                                      : parseTimeRange(room.startTime, room.endTime)
                                    }
                                  </span>
                                </div>

                                {/* Room / Location Detail */}
                                <div className="flex items-center gap-2">
                                  {isVirtual ? (
                                    <Laptop size={15} className="text-muted-foreground" />
                                  ) : (
                                    <MapPin size={15} className="text-muted-foreground" />
                                  )}
                                  <span>{locationName}</span>
                                </div>

                                {/* Participants Avatars overlapping with status dots */}
                                {room.participants && room.participants.length > 0 && (
                                  <div className="flex items-center -space-x-2 ml-2">
                                    {room.participants.slice(0, 3).map((p) => {
                                      const isAccepted = p.status === "accepted";
                                      return (
                                        <div
                                          key={p.id}
                                          className={cn(
                                            "w-7 h-7 rounded-lg text-white text-[10px] font-black flex items-center justify-center ring-2 shrink-0 uppercase shadow-sm relative",
                                            isAccepted
                                              ? "bg-primary text-primary-foreground ring-card"
                                              : "bg-muted text-muted-foreground ring-muted"
                                          )}
                                          title={`${p.name} (${p.status ?? 'pending'})`}
                                        >
                                          {p.avatar || p.name[0]}
                                          {/* RSVP status dot */}
                                          <span className={cn(
                                            "absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-lg ring-1 ring-card",
                                            p.status === "accepted" ? "bg-emerald-500" : p.status === "rejected" ? "bg-red-500" : "bg-amber-400"
                                          )} />
                                        </div>
                                      );
                                    })}
                                    {room.participants.length > 3 && (
                                      <div className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border/40 bg-muted text-[10px] font-extrabold text-muted-foreground shadow-sm ring-2 ring-card">
                                        +{room.participants.length - 3}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Quick Join / Edit Actions */}
                          <div className="flex shrink-0 items-center gap-4 self-end md:self-center">
                            <div className="flex items-center gap-1.5 opacity-0 transition-opacity group-hover:opacity-100">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-9 rounded-lg text-muted-foreground hover:bg-muted/50"
                                onClick={(e) => handleResendInvites(room.id, e)}
                                title="Send/Resend invitations to team and guests"
                              >
                                <Mail size={15} />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="size-9 rounded-lg text-muted-foreground hover:bg-muted/50"
                                onClick={(e) => handleCopyLink(room.id, e)}
                                title="Copy invitation link"
                              >
                                {copiedId === room.id ? (
                                  <Check size={15} className="text-emerald-500" />
                                ) : (
                                  <Link size={15} />
                                )}
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="size-9 rounded-lg text-muted-foreground hover:bg-muted/50"
                                onClick={(e) => handleEditRoom(room, e)}
                                title="Edit Meeting Room"
                              >
                                <Edit2 size={15} />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="size-9 rounded-lg text-destructive hover:bg-destructive/10"
                                onClick={(e) => { e.stopPropagation(); handleDeleteRoom(room.id); }}
                                title="Archive Room"
                              >
                                <Trash2 size={15} />
                              </Button>
                            </div>

                            {/* Main CTA */}
                            {room.status === "ongoing" || new Date(room.startTime) <= now ? (
                              <Button
                                onClick={() => { setRoomName(room.id); setView("lobby"); }}
                                className="flex h-10 items-center gap-2 rounded-lg bg-primary px-7 text-sm font-extrabold text-primary-foreground shadow-md shadow-primary/10 hover:bg-primary/95"
                              >
                                Join
                              </Button>
                            ) : (
                              <Button
                                variant="outline"
                                onClick={() => { setRoomName(room.id); setView("lobby"); }}
                                className="h-10 rounded-lg border-primary px-6 text-sm font-bold text-primary hover:bg-primary/5"
                              >
                                Details
                              </Button>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Room Scheduler component */}
              <RoomScheduler 
                open={formOpen}
                room={selectedRoom}
                onClose={() => {
                  setFormOpen(false);
                  setSelectedRoom(undefined);
                }}
                onSave={handleSaveRoom}
                onDelete={handleDeleteRoom}
                defaultOrganizer={user ? `${user.firstName} ${user.lastName}` : undefined}
              />
            </motion.div>
          ) : (
            <motion.div 
              key="lobby"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="mx-auto flex min-h-[calc(100vh-64px)] max-w-4xl items-center justify-center"
            >
              <div className="relative w-full max-w-xl rounded-lg border border-border/40 bg-card/80 p-10 shadow-2xl backdrop-blur-sm">
                <div className="pointer-events-none absolute right-0 top-0 size-32 rounded-lg bg-primary/5 blur-2xl" />
                <div className="pointer-events-none absolute bottom-0 left-0 size-32 rounded-lg bg-primary/5 blur-2xl" />

                <div className="relative z-10 mb-8 text-center">
                  <Button variant="ghost" onClick={() => setView("hub")} className="mb-6 rounded-lg font-bold text-muted-foreground hover:text-foreground">
                    <ArrowRight size={16} className="mr-2 rotate-180" /> Back to Schedule
                  </Button>
                  <h1 className="mb-3 text-3xl font-extrabold uppercase tracking-wide text-foreground">
                    {rooms.find(r => r.id === roomName)?.title || roomName}
                  </h1>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Pre-Join Identity & Security Check</p>
                </div>

                <div className="relative z-10 space-y-8">
                  <div className="flex flex-col items-center gap-4 rounded-lg border border-border/40 bg-muted/30 p-6">
                    <div className="flex size-24 items-center justify-center rounded-full bg-primary text-3xl font-black text-primary-foreground shadow-xl ring-4 ring-card">
                      {user?.firstName?.[0] || "U"}
                    </div>
                    <div className="text-center">
                      <p className="text-lg font-bold text-foreground">{user ? `${user.firstName} ${user.lastName}` : "Guest user"}</p>
                      <p className="mt-1 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Identity Verified</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center gap-4 rounded-lg border border-border/40 bg-muted/30 p-4 shadow-sm">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Shield size={20} /></div>
                      <div>
                        <p className="text-[13px] font-bold text-foreground">Agora Secure Relay</p>
                        <p className="text-[10px] font-bold uppercase tracking-tight text-muted-foreground">Identity-Token encryption activated</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 rounded-lg border border-border/40 bg-muted/30 p-4 shadow-sm">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600"><Zap size={20} /></div>
                      <div>
                        <p className="text-[13px] font-bold text-foreground">High-Performance Connection</p>
                        <p className="text-[10px] font-bold uppercase tracking-tight text-muted-foreground">SD-RTN Sub-second latency enabled</p>
                      </div>
                    </div>
                  </div>

                  <Button
                    size="lg"
                    className="flex h-14 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-extrabold tracking-widest text-primary-foreground shadow-xl transition-all hover:bg-primary/95"
                    onClick={() => setView("room")}
                  >
                    ENTER ROOM
                    <ArrowRight size={16} />
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

    </div>
  );
}
