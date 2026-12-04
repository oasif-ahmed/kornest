import { useState, useEffect } from "react";
import { Meeting } from "../meetings/MeetingCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { DateTimePicker } from "@/components/ui/datetime-picker";
import { Video, FileText, Clock, User, Calendar, Info, Trash2, Sparkles, Link, Search, RefreshCw } from "lucide-react";
import { motion } from "framer-motion";
import { useMembers } from "@/hooks/useMembers";
import { getTeamMemberIds } from "@shared/api";
import { useTeams } from "@/hooks/useTeams";
import { useToast } from "@/hooks/use-toast";
import { Shield } from "lucide-react";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import type { RecurrenceFrequency } from "@/lib/meetingRecurrence";
import { recurrenceLabel } from "@/lib/meetingRecurrence";

interface RoomSchedulerProps {
  open: boolean;
  room?: Meeting;
  onClose: () => void;
  onSave: (room: Omit<Meeting, "id" | "status"> & { type: "room"; sendMail?: boolean; guestEmails?: string[] }) => void;
  onDelete?: (roomId: string) => void;
  defaultOrganizer?: string;
}

export function RoomScheduler({
  open,
  room,
  onClose,
  onSave,
  onDelete,
  defaultOrganizer,
}: RoomSchedulerProps) {
  const { data: members = [], isLoading: loadingMembers } = useMembers();
  const { data: teams = [], isLoading: loadingTeams } = useTeams();
  const { toast } = useToast();
  
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [guestEmails, setGuestEmails] = useState("");
  const [sendMail, setSendMail] = useState(true);
  const [memberSearchQuery, setMemberSearchQuery] = useState("");

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    startTime: "",
    endTime: "",
    participants: [] as { id: string; name: string; avatar: string; status?: "pending" | "accepted" | "rejected" }[],
    organizer: "",
    isPublic: false,
    accessType: "internal" as "internal" | "public" | "invite-only",
    type: "room" as const,
    isRecurring: false,
    recurrenceFrequency: "weekdays" as RecurrenceFrequency,
  });

  useEffect(() => {
    if (room) {
      setFormData({
        title: room.title,
        description: room.description || "",
        startTime: room.startTime,
        endTime: room.endTime,
        participants: room.participants || [],
        organizer: typeof room.organizer === "string" 
          ? room.organizer 
          : `${room.organizer.firstName} ${room.organizer.lastName}`,
        isPublic: room.isPublic || false,
        accessType: (room as any).accessType || (room.isPublic ? "public" : "internal"),
        type: "room",
        isRecurring: room.isRecurring === true,
        recurrenceFrequency: room.recurrence?.frequency || "weekdays",
      });

      // Filter and pre-select team participant IDs
      const existingTeamParticipantIds = (room.participants || [])
        .filter((p: any) => members.some((m: any) => m.id === p.id || m.email === p.id))
        .map((p: any) => p.id);
      setSelectedMembers(existingTeamParticipantIds);

      // Pre-populate guest emails — any participant stored by email address (no account required)
      const existingGuestEmails = (room.participants || [])
        .filter((p: any) => p.id.includes("@"))
        .map((p: any) => p.id)
        .join(", ");
      setGuestEmails(existingGuestEmails);
      
      setSendMail(false); // Default to false on edit to avoid duplicate spam
    } else {
      const now = new Date();
      const inOneHour = new Date(now.getTime() + 60 * 60 * 1000);
      
      setFormData({
        title: "",
        description: "",
        startTime: now.toISOString(),
        endTime: inOneHour.toISOString(),
        participants: [],
        organizer: defaultOrganizer || "",
        isPublic: false,
        accessType: "internal",
        type: "room",
        isRecurring: false,
        recurrenceFrequency: "weekdays",
      });
      setSelectedMembers([]);
      setGuestEmails("");
      setSendMail(true); // Default to true on create
    }
    setMemberSearchQuery(""); // Reset search query on dialog open/edit
  }, [room, open, defaultOrganizer, members]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.startTime || !formData.endTime) {
      return;
    }

    // Map selected team members into participants format
    const invitees = selectedMembers.map(id => {
      const match = members.find((m: any) => m.id === id || m.email === id);
      const name = match ? `${match.firstName} ${match.lastName}` : id;
      const avatar = match ? `${match.firstName[0]}${match.lastName[0]}`.toUpperCase() : "U";
      
      // Preserve existing status if available
      const existingStatus = room?.participants?.find((p: any) => p.id === id)?.status;
      
      return {
        id,
        name,
        avatar,
        status: existingStatus || (sendMail ? "pending" : "accepted"),
      };
    });

    // Guest emails — sent directly to any address, no account or org membership required
    const parsedGuestEmails = guestEmails
      .split(/[,;\n]+/)
      .map(email => email.trim().toLowerCase())
      .filter(email => email.includes("@"));

    const teamMemberEmails = new Set(
      invitees
        .map((inv) => members.find((m: any) => m.id === inv.id || m.email === inv.id)?.email?.toLowerCase())
        .filter(Boolean) as string[]
    );

    const guestInvitees = parsedGuestEmails
      .filter(email => !teamMemberEmails.has(email))
      .filter(email => !invitees.some(inv => inv.id.toLowerCase() === email))
      .map(email => {
        const existingStatus = room?.participants?.find(
          (p: any) => p.id.toLowerCase() === email
        )?.status;
        const localPart = email.split("@")[0] || email;
        return {
          id: email,
          name: localPart,
          avatar: (localPart[0] || "G").toUpperCase(),
          status: existingStatus || (sendMail ? "pending" as const : "accepted" as const),
        };
      });

    onSave({
      title: formData.title,
      description: formData.description,
      startTime: formData.startTime,
      endTime: formData.endTime,
      participants: [...invitees, ...guestInvitees],
      organizer: formData.organizer,
      isPublic: formData.isPublic,
      accessType: formData.accessType,
      type: "room",
      isRecurring: formData.isRecurring,
      recurrence: formData.isRecurring
        ? { frequency: formData.recurrenceFrequency, until: null }
        : null,
      guestEmails: parsedGuestEmails,
      sendMail,
    });
    onClose();
  };

  // Filter members dynamically by name or email
  const filteredMembers = members.filter((member) => {
    const fullName = `${member.firstName} ${member.lastName}`.toLowerCase();
    const email = member.email.toLowerCase();
    const q = memberSearchQuery.toLowerCase();
    return fullName.includes(q) || email.includes(q);
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="custom-scrollbar max-h-[90vh] overflow-y-auto rounded-lg border-border/40 p-0 sm:max-w-[800px]">
        {/* Header with gradient */}
        <div className="bg-primary p-8 shrink-0">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3 text-2xl font-black uppercase tracking-wider text-primary-foreground">
              <Sparkles size={28} />
              {room ? "Edit Room & invites" : "Create Meetings & Rooms"}
            </DialogTitle>
            <DialogDescription className="text-primary-foreground/80 font-bold uppercase text-[10px] tracking-widest mt-2">
              {room
                ? "Update your corporate space and participant invitations"
                : "Initialize a new space with team selection & automated emails"}
            </DialogDescription>
          </DialogHeader>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          {/* Title */}
          <div className="space-y-3">
            <Label htmlFor="title" className="text-[10px] uppercase font-black text-muted-foreground tracking-widest flex items-center gap-2">
              <FileText size={14} className="text-primary" />
              Room / Meeting Title *
            </Label>
            <Input
              id="title"
              name="title"
              value={formData.title}
              onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value.toUpperCase() }))}
              placeholder="e.g. MARKETING-SYNC"
              required
              className="bg-muted/30 border-border/40 h-14 rounded-lg px-6 font-black tracking-widest focus:ring-primary focus:border-primary text-foreground"
            />
          </div>

          {/* Description */}
          <div className="space-y-3">
            <Label htmlFor="description" className="text-[10px] uppercase font-black text-muted-foreground tracking-widest">Purpose & Description</Label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="What's this meeting/space for?"
              rows={2}
              className="w-full px-6 py-4 bg-muted/30 border border-border/40 rounded-lg text-sm font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-none placeholder:text-muted-foreground"
            />
          </div>

          {/* Date and Time */}
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-3">
              <Label htmlFor="startTime" className="text-[10px] uppercase font-black text-muted-foreground tracking-widest flex items-center gap-2">
                <Clock size={14} className="text-primary" />
                Activation Time *
              </Label>
              <DateTimePicker
                id="startTime"
                name="startTime"
                value={formData.startTime}
                onChange={(value) => setFormData((prev) => ({ ...prev, startTime: value }))}
                placeholder="Select start time"
              />
            </div>
            <div className="space-y-3">
              <Label htmlFor="endTime" className="text-[10px] uppercase font-black text-muted-foreground tracking-widest flex items-center gap-2">
                <Calendar size={14} className="text-primary" />
                Expiry Time *
              </Label>
              <DateTimePicker
                id="endTime"
                name="endTime"
                value={formData.endTime}
                onChange={(value) => setFormData((prev) => ({ ...prev, endTime: value }))}
                placeholder="Select end time"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-border/40 bg-muted/20 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <RefreshCw className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-semibold text-foreground">Recurring room</p>
                  <p className="text-sm text-muted-foreground">
                    Same link every day — no need to create it again.
                  </p>
                </div>
              </div>
              <Switch
                checked={formData.isRecurring}
                onCheckedChange={(checked) =>
                  setFormData((prev) => ({ ...prev, isRecurring: checked }))
                }
              />
            </div>
            {formData.isRecurring && (
              <div className="grid grid-cols-1 gap-2 border-t border-border/40 pt-3 sm:grid-cols-3">
                {(
                  [
                    { value: "daily" as const, hint: "Every day" },
                    { value: "weekdays" as const, hint: "Mon–Fri" },
                    { value: "weekly" as const, hint: "Same weekday" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        recurrenceFrequency: opt.value,
                      }))
                    }
                    className={cn(
                      "rounded-lg border px-3 py-2.5 text-left transition-colors",
                      formData.recurrenceFrequency === opt.value
                        ? "border-primary/40 bg-primary/10 text-foreground"
                        : "border-border/50 bg-card/60 text-muted-foreground hover:border-border"
                    )}
                  >
                    <p className="text-sm font-semibold">{recurrenceLabel(opt.value)}</p>
                    <p className="text-sm opacity-80">{opt.hint}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Invite Team Members Section */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <Label className="text-[10px] uppercase font-black text-muted-foreground tracking-widest flex items-center gap-2">
                <User size={14} className="text-primary" />
                Invite Team Members & Employees
              </Label>
              
              {/* Search Box filtering name or email */}
              <div className="relative w-full sm:w-72 shrink-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
                <Input
                  placeholder="Search name or email..."
                  value={memberSearchQuery}
                  onChange={(e) => setMemberSearchQuery(e.target.value)}
                  className="pl-9 pr-4 h-9 bg-muted/30 border-border/40 rounded-lg text-sm font-medium focus-visible:ring-primary/50"
                />
              </div>
            </div>

            {/* Bulk Selection by Sub-Teams */}
            {teams && teams.length > 0 && (
              <div className="space-y-2.5 bg-muted/30 p-4 border border-border/40 rounded-lg">
                <Label className="text-[9px] uppercase font-bold text-muted-foreground tracking-wider">Select All members in a Team</Label>
                <div className="flex flex-wrap gap-2">
                  {teams.map((team) => (
                    <Button
                      key={team.id}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-full text-[11px] font-bold px-3 py-1.5 h-auto border-border/40 hover:border-primary/30 hover:bg-primary/10 flex items-center gap-1.5 shadow-sm transition-all"
                      onClick={() => {
                        const teamMemberIds = getTeamMemberIds(team.members);
                        if (teamMemberIds.length === 0) {
                          toast({
                            variant: "destructive",
                            title: "Team Empty",
                            description: `Team "${team.name}" has no registered members.`,
                          });
                          return;
                        }
                        setSelectedMembers(prev => {
                          const merged = new Set([...prev, ...teamMemberIds]);
                          return Array.from(merged);
                        });
                        toast({
                          title: "Team Selected",
                          description: `All ${teamMemberIds.length} members of "${team.name}" added to invite list.`,
                        });
                      }}
                    >
                      <span className="size-2 rounded-full" style={{ backgroundColor: team.color || "hsl(var(--primary))" }} />
                      {team.name}
                    </Button>
                  ))}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="rounded-full text-[11px] font-bold px-3 py-1.5 h-auto text-red-500 hover:bg-red-50"
                    onClick={() => {
                      setSelectedMembers([]);
                      toast({
                        description: "Checklist selections cleared.",
                      });
                    }}
                  >
                    Clear Selection
                  </Button>
                </div>
              </div>
            )}

            {/* Checkbox checklist area */}
            <div className="border border-border/40 rounded-lg max-h-56 overflow-y-auto p-4 bg-muted/30/40 space-y-3 custom-scrollbar">
              {loadingMembers ? (
                <div className="text-sm text-muted-foreground font-bold uppercase py-2 text-center animate-pulse">Loading team members...</div>
              ) : filteredMembers.length === 0 ? (
                <div className="text-sm text-muted-foreground font-bold uppercase py-2 text-center">No matching employees found</div>
              ) : (
                filteredMembers.map((member) => {
                  const memberName = `${member.firstName} ${member.lastName}`;
                  const isChecked = selectedMembers.includes(member.id);
                  
                  return (
                    <div 
                      key={member.id} 
                      className="flex items-center justify-between p-2.5 bg-card border border-border/40 rounded-lg shadow-sm hover:border-primary/30 transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary text-white text-sm font-black flex items-center justify-center shrink-0 uppercase shadow-inner">
                          {member.firstName[0]}{member.lastName[0]}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-sm font-extrabold text-foreground truncate">{memberName}</span>
                          <span className="text-[10px] font-bold text-muted-foreground dark:text-muted-foreground uppercase tracking-tight truncate">{member.email}</span>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedMembers(prev => [...prev, member.id]);
                          } else {
                            setSelectedMembers(prev => prev.filter(id => id !== member.id));
                          }
                        }}
                        className="w-5 h-5 rounded-lg border-border text-primary focus:ring-primary transition-all cursor-pointer"
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Guest Emails — any external address, no database account required */}
          <div className="space-y-3">
            <Label htmlFor="guestEmails" className="text-[10px] uppercase font-black text-muted-foreground tracking-widest flex items-center gap-2">
              <Link size={14} className="text-primary" />
              Guest Invitation Emails (Comma Separated)
            </Label>
            <Input
              id="guestEmails"
              value={guestEmails}
              onChange={(e) => setGuestEmails(e.target.value)}
              placeholder="e.g. verify@jetixia.com, itamim12202@gmail.com"
              className="bg-muted/30 border-border/40 h-14 rounded-lg px-6 font-medium text-foreground focus:ring-primary focus:border-primary text-sm"
            />
            <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-bold uppercase tracking-tight">
              Invitations go directly to these addresses — no account or team membership required
            </p>
          </div>

          {/* Access Security Grid */}
          <div className="space-y-3">
            <Label className="text-[10px] uppercase font-black text-muted-foreground tracking-widest flex items-center gap-2">
              <Shield size={14} className="text-primary" />
              Access Security
            </Label>
            <div className="grid grid-cols-3 gap-4">
              {[
                {
                  value: "internal",
                  title: "Internal Team",
                  desc: "Org members only",
                },
                {
                  value: "public",
                  title: "Public Room",
                  desc: "Anyone with link joins",
                },
                {
                  value: "invite-only",
                  title: "Invite Only",
                  desc: "RSVP accepted only",
                },
              ].map((opt) => {
                const isSelected = formData.accessType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFormData(prev => ({ 
                      ...prev, 
                      accessType: opt.value as any, 
                      isPublic: opt.value === "public" 
                    }))}
                    className={cn(
                      "flex flex-col text-left p-4 rounded-lg border transition-all duration-200 cursor-pointer relative overflow-hidden select-none",
                      isSelected
                        ? "bg-primary/10 border-primary shadow-md shadow-primary/5 ring-1 ring-primary"
                        : "border-border/40 bg-muted/30 hover:border-border"
                    )}
                  >
                    <span className={cn("text-sm font-black uppercase tracking-wider", isSelected ? "text-primary dark:text-primary" : "text-foreground")}>
                      {opt.title}
                    </span>
                    <span className="text-[10px] font-bold text-muted-foreground dark:text-muted-foreground mt-2 leading-snug">
                      {opt.desc}
                    </span>
                    {isSelected && (
                      <div className="absolute top-2.5 right-2.5 w-1.5 h-1.5 rounded-full bg-primary" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Send Mail Switch Toggle */}
          <div className="flex items-center justify-between p-5 bg-muted/30/50 rounded-lg border border-border/40 shadow-sm">
            <div className="space-y-1 flex-1">
              <Label className="text-sm font-black uppercase tracking-widest text-foreground">Send Email Invitations</Label>
              <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-bold uppercase tracking-tighter">
                Automatically dispatch Accept/Decline emails to invited team members and guests
              </p>
            </div>
            <input
              type="checkbox"
              checked={sendMail}
              onChange={(e) => setSendMail(e.target.checked)}
              className="w-6 h-6 rounded-lg border-border text-primary focus:ring-primary transition-all cursor-pointer"
            />
          </div>

          {/* Info */}
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-primary/5 border border-primary/10 rounded-lg p-6 flex items-start gap-4"
          >
            <Info size={20} className="text-primary mt-0.5" />
            <div>
              <p className="text-sm font-black uppercase tracking-widest text-foreground">
                Invitation Feedback Loop Activated
              </p>
              <p className="text-[10px] text-muted-foreground dark:text-muted-foreground mt-1 font-bold uppercase tracking-tight">
                Invitees can Accept or Decline from their emails, updating their RSVP status automatically.
              </p>
            </div>
          </motion.div>

          {/* Actions */}
          <DialogFooter className="flex flex-col sm:flex-row gap-4 pt-6 border-t border-border/40">
            {room && onDelete && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  if (confirm("Are you sure you want to delete this room?")) {
                    onDelete(room.id);
                    onClose();
                  }
                }}
                className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 sm:mr-auto font-black uppercase tracking-widest text-[10px]"
              >
                <Trash2 size={16} className="mr-2" />
                Archive Room
              </Button>
            )}
            <div className="flex gap-4 w-full sm:w-auto">
              <Button 
                type="button" 
                variant="outline" 
                onClick={onClose}
                className="flex-1 rounded-lg border-border/40 px-8 py-0 h-14 text-[10px] font-black uppercase tracking-widest hover:bg-muted/50 sm:flex-none"
              >
                Cancel
              </Button>
              <Button 
                type="submit"
                className="flex-1 rounded-lg bg-primary px-8 py-0 h-14 text-[10px] font-black uppercase tracking-widest text-primary-foreground shadow-xl hover:bg-primary/95 sm:flex-none"
              >
                <Video size={16} className="mr-2" />
                {room ? "Update Room" : "Initialize Room"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
