import { useState, useEffect } from "react";
import { Meeting } from "./MeetingCard";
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
import { Video, FileText, Clock, User, Calendar, Info, Trash2, Shield, Link, Search, Plus, Users, CalendarDays, Mail, RefreshCw } from "lucide-react";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useMembers } from "@/hooks/useMembers";
import { getTeamMemberIds } from "@shared/api";
import { useTeams } from "@/hooks/useTeams";
import { useToast } from "@/hooks/use-toast";
import { Switch } from "@/components/ui/switch";
import type { RecurrenceFrequency } from "@/lib/meetingRecurrence";
import { recurrenceLabel } from "@/lib/meetingRecurrence";

export type MeetingSchedulerSaveData = Omit<Meeting, "id" | "status"> & {
  type: "meeting";
  sendMail?: boolean;
  guestEmails?: string[];
};

interface MeetingSchedulerProps {
  open: boolean;
  meeting?: Meeting;
  onClose: () => void;
  onSave: (meeting: MeetingSchedulerSaveData) => void;
  onDelete?: (meetingId: string) => void;
  defaultOrganizer?: string;
}

export function MeetingScheduler({
  open,
  meeting,
  onClose,
  onSave,
  onDelete,
  defaultOrganizer,
}: MeetingSchedulerProps) {
  const { data: members = [], isLoading: loadingMembers } = useMembers();
  const { data: teams = [] } = useTeams();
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
    isRecurring: false,
    recurrenceFrequency: "weekdays" as RecurrenceFrequency,
  });

  useEffect(() => {
    if (meeting) {
      setFormData({
        title: meeting.title,
        description: meeting.description || "",
        startTime: meeting.startTime,
        endTime: meeting.endTime,
        participants: meeting.participants || [],
        organizer:
          typeof meeting.organizer === "string"
            ? meeting.organizer
            : `${meeting.organizer.firstName} ${meeting.organizer.lastName}`,
        isPublic: meeting.isPublic || false,
        accessType: meeting.accessType || (meeting.isPublic ? "public" : "internal"),
        isRecurring: meeting.isRecurring === true,
        recurrenceFrequency: meeting.recurrence?.frequency || "weekdays",
      });

      const existingTeamParticipantIds = (meeting.participants || [])
        .filter((p) => members.some((m) => m.id === p.id || m.email === p.id))
        .map((p) => p.id);
      setSelectedMembers(existingTeamParticipantIds);

      const existingGuestEmails = (meeting.participants || [])
        .filter((p) => p.id.includes("@"))
        .map((p) => p.id)
        .join(", ");
      setGuestEmails(existingGuestEmails);
      setSendMail(false);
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
        isRecurring: false,
        recurrenceFrequency: "weekdays",
      });
      setSelectedMembers([]);
      setGuestEmails("");
      setSendMail(true);
    }
    setMemberSearchQuery("");
  }, [meeting, open, defaultOrganizer, members]);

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

    const invitees = selectedMembers.map((id) => {
      const match = members.find((m) => m.id === id || m.email === id);
      const name = match ? `${match.firstName} ${match.lastName}` : id;
      const avatar = match
        ? `${match.firstName[0]}${match.lastName[0]}`.toUpperCase()
        : "U";
      const existingStatus = meeting?.participants?.find((p) => p.id === id)?.status;

      return {
        id,
        name,
        avatar,
        status: existingStatus || (sendMail ? ("pending" as const) : ("accepted" as const)),
      };
    });

    const parsedGuestEmails = guestEmails
      .split(/[,;\n]+/)
      .map((email) => email.trim().toLowerCase())
      .filter((email) => email.includes("@"));

    const teamMemberEmails = new Set(
      invitees
        .map((inv) => members.find((m) => m.id === inv.id || m.email === inv.id)?.email?.toLowerCase())
        .filter(Boolean) as string[]
    );

    const guestInvitees = parsedGuestEmails
      .filter((email) => !teamMemberEmails.has(email))
      .filter((email) => !invitees.some((inv) => inv.id.toLowerCase() === email))
      .map((email) => {
        const existingStatus = meeting?.participants?.find(
          (p) => p.id.toLowerCase() === email
        )?.status;
        const localPart = email.split("@")[0] || email;
        return {
          id: email,
          name: localPart,
          avatar: (localPart[0] || "G").toUpperCase(),
          status: existingStatus || (sendMail ? ("pending" as const) : ("accepted" as const)),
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
      isRecurring: formData.isRecurring,
      recurrence: formData.isRecurring
        ? { frequency: formData.recurrenceFrequency, until: null }
        : null,
      type: "meeting",
      guestEmails: parsedGuestEmails,
      sendMail,
    });
    onClose();
  };

  const filteredMembers = members.filter((member) => {
    const fullName = `${member.firstName} ${member.lastName}`.toLowerCase();
    const email = member.email.toLowerCase();
    const q = memberSearchQuery.toLowerCase();
    return fullName.includes(q) || email.includes(q);
  });

  const formatMeetingTime = (iso: string) => {
    if (!iso) return "";
    try {
      return format(new Date(iso), "MMM d, yyyy · h:mm a");
    } catch {
      return "";
    }
  };

  const accessLabels: Record<typeof formData.accessType, string> = {
    internal: "Internal",
    public: "Public",
    "invite-only": "Invite only",
  };

  const guestCount = guestEmails
    .split(/[,;\n]+/)
    .map((email) => email.trim())
    .filter((email) => email.includes("@")).length;

  const inviteCount = selectedMembers.length + guestCount;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="flex max-md:max-h-[90dvh] flex-col gap-0 overflow-hidden border-border/40 p-0 shadow-[0_24px_60px_rgba(15,23,42,0.15)] max-md:w-[calc(100vw-1rem)] max-md:max-w-[calc(100vw-1rem)] max-md:overflow-x-hidden sm:max-w-[800px]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          <div className="absolute -right-12 -top-12 size-40 rounded-lg bg-primary/[0.07] blur-3xl" />
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-primary/50 via-violet-500/25 to-emerald-500/30" />

        <DialogHeader className="sticky top-0 z-10 shrink-0 space-y-0 border-b border-border/40 bg-card/80 p-6 pr-12 text-left max-md:py-3 max-md:pl-4 max-md:pr-12 md:p-8 md:pr-14">
          <div className="flex items-start gap-4 max-md:items-center max-md:gap-2.5">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary shadow-sm max-md:size-9">
              <Video className="size-5 max-md:size-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <DialogTitle className="text-xl font-extrabold tracking-tight text-foreground max-md:text-base md:text-2xl">
                {meeting ? "Edit meeting" : "Schedule new meeting"}
              </DialogTitle>
              <DialogDescription className="text-sm leading-relaxed text-muted-foreground max-md:hidden">
                {meeting
                  ? "Update meeting details and invitations."
                  : "Schedule a meeting with team invites and email notifications."}
              </DialogDescription>
              {formData.title.trim() && (
                <div className="flex flex-wrap gap-2 pt-2 max-md:hidden">
                  <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-sm font-semibold text-primary">
                    <Video className="size-3 shrink-0" />
                    {formData.title.trim()}
                  </span>
                  {formData.startTime && formData.endTime && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold text-muted-foreground">
                      <CalendarDays className="size-3 shrink-0" />
                      {formatMeetingTime(formData.startTime)} – {formatMeetingTime(formData.endTime)}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold text-muted-foreground">
                    <Shield className="size-3 shrink-0" />
                    {accessLabels[formData.accessType]}
                  </span>
                  {formData.isRecurring && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/20 bg-violet-500/10 px-2.5 py-0.5 text-sm font-semibold text-violet-600">
                      <RefreshCw className="size-3 shrink-0" />
                      {recurrenceLabel(formData.recurrenceFrequency)}
                    </span>
                  )}
                  {inviteCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold text-muted-foreground">
                      <Users className="size-3 shrink-0" />
                      {inviteCount} invited
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="custom-scrollbar min-h-0 flex-1 overflow-x-hidden overflow-y-auto max-lg:max-h-[calc(90dvh-5.5rem)] lg:max-h-[min(68vh,620px)]">
            <div className="space-y-8 p-6 max-md:space-y-6 max-md:p-4 md:p-8">
              {/* Meeting details */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <FileText className="size-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Meeting details
                  </h3>
                </div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="title" className="text-sm font-semibold text-foreground">
                      Meeting title *
                    </Label>
                    <Input
                      id="title"
                      name="title"
                      value={formData.title}
                      onChange={handleChange}
                      placeholder="Team standup, Project kickoff, etc."
                      required
                      className="h-11 border-border/60 bg-muted/30 focus-visible:ring-primary/30"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description" className="text-sm font-semibold text-foreground">
                      Description
                    </Label>
                    <textarea
                      id="description"
                      name="description"
                      value={formData.description}
                      onChange={handleChange}
                      placeholder="Meeting description and agenda..."
                      rows={4}
                      className="w-full resize-none rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </div>
                </div>
              </section>

              {/* Schedule */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Clock className="size-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Schedule
                  </h3>
                </div>
                <div className="space-y-4 rounded-lg border border-border/40 bg-muted/20 p-4 max-md:p-3 md:p-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="startTime" className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <Clock className="size-3.5 text-muted-foreground" />
                        Start time *
                      </Label>
                      <DateTimePicker
                        id="startTime"
                        name="startTime"
                        value={formData.startTime}
                        onChange={(value) => setFormData((prev) => ({ ...prev, startTime: value }))}
                        placeholder="Select start time"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="endTime" className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <Calendar className="size-3.5 text-muted-foreground" />
                        End time *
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
                  <div className="space-y-2">
                    <Label htmlFor="organizer" className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <User className="size-3.5 text-muted-foreground" />
                      Organizer
                    </Label>
                    <Input
                      id="organizer"
                      name="organizer"
                      value={formData.organizer}
                      onChange={handleChange}
                      placeholder="Your name"
                      readOnly
                      className="h-11 cursor-not-allowed border-border/60 bg-card/80 text-muted-foreground"
                    />
                  </div>

                  <div className="space-y-3 rounded-lg border border-border/40 bg-card/60 p-4 max-md:p-3">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-start gap-2.5">
                        <RefreshCw className="mt-0.5 size-4 shrink-0 text-primary" />
                        <div>
                          <p className="text-sm font-semibold text-foreground">Recurring meeting</p>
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
                      <div className="space-y-2 border-t border-border/40 pt-3">
                        <Label className="text-sm font-semibold text-foreground">Repeats</Label>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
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
                                  : "border-border/50 bg-muted/30 text-muted-foreground hover:border-border hover:bg-muted/50"
                              )}
                            >
                              <p className="text-sm font-semibold">
                                {recurrenceLabel(opt.value)}
                              </p>
                              <p className="text-sm opacity-80">{opt.hint}</p>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Invitations */}
              <section className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="size-4 text-primary" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                      Invitations
                    </h3>
                  </div>
                  {inviteCount > 0 && (
                    <span className="w-fit rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold tabular-nums text-muted-foreground">
                      {inviteCount} selected
                    </span>
                  )}
                </div>
                <div className="space-y-4 rounded-lg border border-border/40 bg-muted/20 p-4 max-md:p-3 md:p-5">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Search name or email..."
                      value={memberSearchQuery}
                      onChange={(e) => setMemberSearchQuery(e.target.value)}
                      className="h-11 border-border/60 bg-card/80 pl-9 focus-visible:ring-primary/30"
                    />
                  </div>

                  {teams.length > 0 && (
                    <div className="space-y-2">
                      <Label className="text-sm text-muted-foreground">Select all members in a team</Label>
                      <div className="flex flex-wrap gap-2">
                        {teams.map((team) => (
                          <Button
                            key={team.id}
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-auto rounded-lg py-1.5 text-sm"
                            onClick={() => {
                              const teamMemberIds = getTeamMemberIds(team.members);
                              if (teamMemberIds.length === 0) {
                                toast({
                                  variant: "destructive",
                                  title: "Team Empty",
                                  description: `Team "${team.name}" has no members.`,
                                });
                                return;
                              }
                              setSelectedMembers((prev) => Array.from(new Set([...prev, ...teamMemberIds])));
                              toast({
                                title: "Team Selected",
                                description: `Added ${teamMemberIds.length} members from "${team.name}".`,
                              });
                            }}
                          >
                            <span
                              className="mr-1.5 h-2 w-2 rounded-lg"
                              style={{ backgroundColor: team.color || "#00ACEC" }}
                            />
                            {team.name}
                          </Button>
                        ))}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-auto rounded-lg py-1.5 text-sm text-destructive hover:bg-destructive/10"
                          onClick={() => setSelectedMembers([])}
                        >
                          Clear
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="max-h-56 space-y-2 overflow-y-auto rounded-lg border border-border/40 bg-card/60 p-3">
                    {loadingMembers ? (
                      <div className="py-4 text-center text-sm text-muted-foreground">Loading team members...</div>
                    ) : filteredMembers.length === 0 ? (
                      <div className="py-4 text-center text-sm text-muted-foreground">No matching members found</div>
                    ) : (
                      filteredMembers.map((member) => {
                        const memberName = `${member.firstName} ${member.lastName}`;
                        const isChecked = selectedMembers.includes(member.id);

                        return (
                          <div
                            key={member.id}
                            className="flex items-center justify-between rounded-lg border border-border/40 bg-card p-2.5"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                                {member.firstName[0]}{member.lastName[0]}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-foreground">{memberName}</p>
                                <p className="truncate text-sm text-muted-foreground">{member.email}</p>
                              </div>
                            </div>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedMembers((prev) => [...prev, member.id]);
                                } else {
                                  setSelectedMembers((prev) => prev.filter((id) => id !== member.id));
                                }
                              }}
                              className="size-4 cursor-pointer rounded border-border text-primary focus:ring-primary"
                            />
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="guestEmails" className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Link className="size-3.5 text-muted-foreground" />
                      Guest emails <span className="font-normal text-muted-foreground">(comma separated)</span>
                    </Label>
                    <Input
                      id="guestEmails"
                      value={guestEmails}
                      onChange={(e) => setGuestEmails(e.target.value)}
                      placeholder="guest@example.com, client@company.com"
                      className="h-11 border-border/60 bg-card/80 focus-visible:ring-primary/30"
                    />
                    <p className="text-sm text-muted-foreground">
                      External guests receive invitations by email — no account required.
                    </p>
                  </div>
                </div>
              </section>

              {/* Access & notifications */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Shield className="size-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Access & notifications
                  </h3>
                </div>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {[
                      { value: "internal", title: "Internal Team", desc: "Org members only" },
                      { value: "public", title: "Public", desc: "Anyone with link joins" },
                      { value: "invite-only", title: "Invite Only", desc: "RSVP accepted only" },
                    ].map((opt) => {
                      const isSelected = formData.accessType === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              accessType: opt.value as typeof formData.accessType,
                              isPublic: opt.value === "public",
                            }))
                          }
                          className={cn(
                            "relative flex cursor-pointer select-none flex-col overflow-hidden rounded-lg border p-3.5 text-left transition-all duration-200",
                            isSelected
                              ? "border-primary bg-primary/10 shadow-md shadow-primary/5 ring-1 ring-primary"
                              : "border-border/40 bg-muted/30 hover:border-border"
                          )}
                        >
                          <span className={cn("text-sm font-bold", isSelected ? "text-primary" : "text-foreground")}>
                            {opt.title}
                          </span>
                          <span className="mt-1 text-[10px] leading-snug text-muted-foreground">
                            {opt.desc}
                          </span>
                          {isSelected && (
                            <div className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-primary" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 rounded-lg border border-border/40 bg-muted/20 p-4 max-md:p-3 md:p-5">
                    <div className="min-w-0 flex-1 space-y-1">
                      <Label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <Mail className="size-3.5 text-muted-foreground" />
                        Send email invitations
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Dispatch Accept/Decline emails to invited members and guests.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={sendMail}
                      onChange={(e) => setSendMail(e.target.checked)}
                      className="size-5 shrink-0 cursor-pointer rounded border-border text-primary focus:ring-primary"
                    />
                  </div>

                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-start gap-3 rounded-lg border border-primary/20 bg-primary/5 p-4"
                  >
                    <Info size={18} className="mt-0.5 shrink-0 text-primary" />
                    <div>
                      <p className="text-sm font-medium text-foreground">RSVP tracking</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Invitees can accept or decline from their email, updating their status automatically.
                      </p>
                    </div>
                  </motion.div>
                </div>
              </section>
            </div>

            <DialogFooter className="border-t border-border/40 bg-muted/20 px-6 py-5 max-md:px-4 max-md:py-3 lg:hidden md:px-8">
              <div className="flex w-full flex-col gap-3">
                <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    {meeting && onDelete && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          if (confirm("Are you sure you want to delete this meeting?")) {
                            onDelete(meeting.id);
                            onClose();
                          }
                        }}
                        className="hidden text-destructive hover:bg-destructive/10 hover:text-destructive sm:inline-flex"
                      >
                        <Trash2 size={16} className="mr-2" />
                        Delete meeting
                      </Button>
                    )}
                    <p className="hidden text-sm text-muted-foreground sm:block">
                      {formData.title.trim()
                        ? meeting
                          ? "Save changes to this meeting."
                          : "Ready to schedule this meeting."
                        : "Meeting title is required to continue."}
                    </p>
                  </div>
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
                      className="h-11 min-w-[180px] flex-1 bg-primary px-8 font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 max-md:h-9 max-md:min-w-0 max-md:px-4 max-md:text-sm sm:flex-none"
                    >
                      {!meeting && <Plus className="mr-2 size-4" />}
                      {meeting ? (
                        <>
                          <Video size={16} className="mr-2" />
                          Update
                        </>
                      ) : (
                        "Schedule"
                      )}
                    </Button>
                  </div>
                </div>
                {meeting && onDelete && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      if (confirm("Are you sure you want to delete this meeting?")) {
                        onDelete(meeting.id);
                        onClose();
                      }
                    }}
                    className="h-11 w-full text-destructive hover:bg-destructive/10 hover:text-destructive sm:hidden max-md:h-9"
                  >
                    <Trash2 size={16} className="mr-2" />
                    Delete meeting
                  </Button>
                )}
              </div>
            </DialogFooter>
          </div>

          <DialogFooter className="hidden shrink-0 border-t border-border/40 bg-muted/20 px-6 py-5 md:px-8 lg:block">
            <div className="flex w-full flex-col gap-3">
              <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  {meeting && onDelete && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        if (confirm("Are you sure you want to delete this meeting?")) {
                          onDelete(meeting.id);
                          onClose();
                        }
                      }}
                      className="hidden text-destructive hover:bg-destructive/10 hover:text-destructive sm:inline-flex"
                    >
                      <Trash2 size={16} className="mr-2" />
                      Delete meeting
                    </Button>
                  )}
                  <p className="hidden text-sm text-muted-foreground sm:block">
                    {formData.title.trim()
                      ? meeting
                        ? "Save changes to this meeting."
                        : "Ready to schedule this meeting."
                      : "Meeting title is required to continue."}
                  </p>
                </div>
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
                    className="h-11 min-w-[180px] flex-1 bg-primary px-8 font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 sm:flex-none"
                  >
                    {!meeting && <Plus className="mr-2 size-4" />}
                    {meeting ? (
                      <>
                        <Video size={16} className="mr-2" />
                        Update meeting
                      </>
                    ) : (
                      "Schedule meeting"
                    )}
                  </Button>
                </div>
              </div>
              {meeting && onDelete && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    if (confirm("Are you sure you want to delete this meeting?")) {
                      onDelete(meeting.id);
                      onClose();
                    }
                  }}
                  className="h-11 w-full text-destructive hover:bg-destructive/10 hover:text-destructive sm:hidden"
                >
                  <Trash2 size={16} className="mr-2" />
                  Delete meeting
                </Button>
              )}
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
