import { useEffect, useRef, useState } from "react";
import {
  Send,
  Globe,
  ShieldAlert,
  Pin,
  AlertCircle,
  Plus,
  X,
  MailCheck,
  Megaphone,
  Paperclip,
  Loader2,
  Calendar,
  Layers,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useTeams } from "@/hooks/useTeams";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NoticeChannelShared, NoticeAttachmentShared, NoticeType } from "@shared/api";
import { useCreateNotice } from "@/hooks/useNotices";
import { authFetch } from "@/lib/api";
import { toast } from "sonner";
import NoticeRichEditor from "./NoticeRichEditor";
import NoticeAttachments from "./NoticeAttachments";
import {
  NOTICE_TYPES,
  NOTICE_TEMPLATES,
  NoticeTemplateKey,
  applyNoticeTypeDefaults,
  isHtmlContentEmpty,
} from "./noticeTypes";
import { cn } from "@/lib/utils";

interface NoticeComposerProps {
  channels: NoticeChannelShared[];
  activeChannel: NoticeChannelShared | undefined;
  onChannelChange?: (channelId: string) => void;
}

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

function toDatetimeLocalValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function NoticeComposer({ channels, activeChannel, onChannelChange }: NoticeComposerProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [noticeType, setNoticeType] = useState<NoticeType>("general");
  const [templateKey, setTemplateKey] = useState<NoticeTemplateKey>("blank");
  const [titlePlaceholder, setTitlePlaceholder] = useState("Title of announcement…");
  const [priority, setPriority] = useState<"normal" | "urgent">("normal");
  const [isPinned, setIsPinned] = useState(false);
  const [actionRequired, setActionRequired] = useState(false);
  const [actionLabel, setActionLabel] = useState("Acknowledge");
  const [actionUrl, setActionUrl] = useState("");
  const [audience, setAudience] = useState<string>("all_staff");
  const [sendEmailNotification, setSendEmailNotification] = useState(false);
  const [sendAckReminders, setSendAckReminders] = useState(false);
  const [publishedAt, setPublishedAt] = useState<string>(toDatetimeLocalValue(new Date()));
  const [expiresAt, setExpiresAt] = useState<string>("");
  const [channelId, setChannelId] = useState<string>("");
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [attachments, setAttachments] = useState<NoticeAttachmentShared[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: teams = [] } = useTeams();
  const createNoticeMutation = useCreateNotice();

  useEffect(() => {
    if (activeChannel?.id && channels.some((c) => c.id === activeChannel.id)) {
      setChannelId(activeChannel.id);
    } else if (channels[0]?.id && !channelId) {
      setChannelId(channels[0].id);
    } else if (channelId && !channels.some((c) => c.id === channelId) && channels[0]?.id) {
      setChannelId(channels[0].id);
    }
  }, [activeChannel?.id, channels, channelId]);

  const selectedChannel = channels.find((c) => c.id === channelId) || activeChannel;

  const handleAddTag = () => {
    if (!tagInput.trim()) return;
    if (!tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
    }
    setTagInput("");
  };

  const handleRemoveTag = (t: string) => {
    setTags(tags.filter((x) => x !== t));
  };

  const handleNoticeTypeChange = (type: NoticeType) => {
    setNoticeType(type);
    applyNoticeTypeDefaults(type, { setPriority, setActionRequired, setTags });
  };

  const handleTemplateChange = (key: NoticeTemplateKey) => {
    setTemplateKey(key);
    const template = NOTICE_TEMPLATES[key];
    setTitlePlaceholder(template.titlePlaceholder);
    if (template.content) setContent(template.content);
    if (template.noticeType) handleNoticeTypeChange(template.noticeType);
  };

  const handleAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;

    setIsUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (file.size > MAX_ATTACHMENT_BYTES) {
          toast.error(`${file.name} exceeds the 10MB limit.`);
          continue;
        }

        const formData = new FormData();
        formData.append("file", file);
        formData.append("source", "notice");

        const uploadRes = await authFetch("/api/upload", { method: "POST", body: formData });
        if (!uploadRes.ok) {
          const err = await uploadRes.json().catch(() => ({}));
          throw new Error((err as { error?: string }).error || `Failed to upload ${file.name}`);
        }

        const uploaded = await uploadRes.json();
        const mimeType =
          (file.type && file.type.includes("/") ? file.type : undefined) ||
          (typeof uploaded.mimeType === "string" && uploaded.mimeType.includes("/")
            ? uploaded.mimeType
            : undefined) ||
          "application/octet-stream";
        setAttachments((prev) => [
          ...prev,
          {
            url: uploaded.url,
            filename: uploaded.name || file.name,
            mimeType,
            size: uploaded.sizeBytes ?? file.size,
            fileId: uploaded.fileId,
          },
        ]);
      }
      toast.success("Attachment(s) uploaded successfully.");
    } catch (err: any) {
      toast.error(err.message || "Attachment upload failed");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const handleRemoveAttachment = (idx: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== idx));
  };

  const resetForm = () => {
    setTitle("");
    setContent("");
    setNoticeType("general");
    setTemplateKey("blank");
    setTitlePlaceholder("Title of announcement…");
    setPriority("normal");
    setIsPinned(false);
    setActionRequired(false);
    setActionLabel("Acknowledge");
    setActionUrl("");
    setTags([]);
    setAttachments([]);
    setAudience("all_staff");
    setSendEmailNotification(false);
    setSendAckReminders(false);
    setPublishedAt(toDatetimeLocalValue(new Date()));
    setExpiresAt("");
  };

  const buildPayload = (asDraft: boolean) => {
    const finalTags = [...tags];
    if (priority === "urgent" && !finalTags.includes("Urgent")) finalTags.push("Urgent");
    if (isPinned && !finalTags.includes("Pinned")) finalTags.push("Pinned");
    if (actionRequired && !finalTags.includes("Action Required")) finalTags.push("Action Required");

    let finalAudience: "all_staff" | "team" = "all_staff";
    let finalAudienceTeamIds: string[] = [];

    if (audience.startsWith("team:")) {
      finalAudience = "team";
      finalAudienceTeamIds = [audience.substring(5)];
    }

    return {
      title: title.trim() || (asDraft ? "Untitled draft" : title),
      content: content.trim() || (asDraft ? "(draft)" : content),
      contentFormat: "html" as const,
      noticeType,
      attachments,
      channelId,
      priority,
      isPinned,
      actionRequired,
      actionLabel,
      actionUrl: actionUrl || undefined,
      audience: finalAudience,
      audienceTeamIds: finalAudienceTeamIds,
      tags: finalTags,
      publishedAt: publishedAt ? new Date(publishedAt).toISOString() : undefined,
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      sendEmailNotification,
      sendAckReminders: actionRequired ? sendAckReminders : undefined,
      status: asDraft ? ("draft" as const) : undefined,
    };
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isHtmlContentEmpty(content)) {
      toast.error("Please enter a title and content for your notice.");
      return;
    }
    if (!channelId) {
      toast.error("Select a channel to publish to.");
      return;
    }

    try {
      const payload = buildPayload(false);
      const result = await createNoticeMutation.mutateAsync(payload);
      const scheduled = result.status === "scheduled";
      toast.success(scheduled ? "Notice scheduled successfully!" : "Notice published successfully!");
      resetForm();
    } catch (err: any) {
      toast.error(err.message || "Failed to publish notice");
    }
  };

  const handleSaveDraft = async () => {
    if (!channelId) {
      toast.error("Select a channel first.");
      return;
    }
    if (!title.trim() && isHtmlContentEmpty(content)) {
      toast.error("Add a title or content before saving a draft.");
      return;
    }
    try {
      await createNoticeMutation.mutateAsync(buildPayload(true));
      toast.success("Draft saved.");
      resetForm();
    } catch (err: any) {
      toast.error(err.message || "Failed to save draft");
    }
  };

  const isHR = selectedChannel?.slug === "hr-people-updates";
  const isEng = selectedChannel?.slug === "engineering-notices";
  const channelLabel = selectedChannel?.name || "Notice Channel";
  const placeholderText = isHR
    ? "Write an announcement regarding HR matters (benefits, compliance, new hires)…"
    : isEng
      ? "Write an announcement regarding engineering matters (deployments, incidents, architecture)…"
      : "Write an announcement regarding operations, leaves or company updates…";

  const publishAtDate = publishedAt ? new Date(publishedAt) : new Date();
  const willSchedule = publishAtDate.getTime() > Date.now() + 30_000;

  return (
    <div className="ui-panel overflow-hidden border border-border/40 shadow-sm transition-all hover:shadow">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-violet-500 to-amber-500" />

      <form onSubmit={handlePublish}>
        {/* Header Bar */}
        <div className="flex items-center justify-between border-b border-border/30 bg-muted/20 px-5 py-3.5 md:px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 border border-primary/20">
              <Megaphone className="size-5 text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="size-2 animate-pulse rounded-full bg-primary" />
                <h3 className="text-base font-bold text-foreground">
                  Post {isHR ? "an HR" : isEng ? "an engineering" : "a new"} update
                </h3>
              </div>
              <p className="text-xs text-muted-foreground">Compose and publish to your team</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsExpanded(!isExpanded)}
              className="h-8 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              {isExpanded ? (
                <>
                  <ChevronUp className="mr-1 size-3.5" /> Collapse
                </>
              ) : (
                <>
                  <ChevronDown className="mr-1 size-3.5" /> Expand options
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Content Body */}
        <div className="space-y-4 p-5 md:p-6">
          {/* Metadata Row: Channel, Type, Template */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <Layers className="size-3.5 text-primary" /> Channel
              </label>
              <Select
                value={channelId || channels[0]?.id || ""}
                onValueChange={(val) => {
                  setChannelId(val);
                  onChannelChange?.(val);
                }}
              >
                <SelectTrigger className="h-10 rounded-lg border-border/60 bg-card text-sm font-semibold">
                  <SelectValue placeholder="Select channel" />
                </SelectTrigger>
                <SelectContent>
                  {channels.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {channels.length === 1 && (
                <p className="mt-1 text-[11px] font-medium text-muted-foreground">
                  You can publish only to this channel.
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Notice Type
              </label>
              <Select
                value={noticeType}
                onValueChange={(val) => handleNoticeTypeChange(val as NoticeType)}
              >
                <SelectTrigger className="h-10 rounded-lg border-border/60 bg-card text-sm font-semibold capitalize">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {NOTICE_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value} className="capitalize">
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <Sparkles className="size-3.5 text-amber-500" /> Template
              </label>
              <Select
                value={templateKey}
                onValueChange={(val) => handleTemplateChange(val as NoticeTemplateKey)}
              >
                <SelectTrigger className="h-10 rounded-lg border-border/60 bg-card text-sm font-semibold">
                  <SelectValue placeholder="Select template" />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(NOTICE_TEMPLATES) as NoticeTemplateKey[]).map((key) => (
                    <SelectItem key={key} value={key}>
                      {NOTICE_TEMPLATES[key].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Title Input */}
          <div>
            <Input
              type="text"
              placeholder={titlePlaceholder}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-11 rounded-lg border-border/60 bg-background text-base font-bold placeholder:font-normal placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {/* TipTap Rich Text Editor */}
          <NoticeRichEditor
            value={content}
            onChange={setContent}
            placeholder={placeholderText}
            minHeight="120px"
          />

          {attachments.length > 0 && (
            <NoticeAttachments
              attachments={attachments}
              compact
              onRemove={handleRemoveAttachment}
              className="pt-1"
            />
          )}

          {/* Expandable Options Panel */}
          {isExpanded && (
            <div className="space-y-4 rounded-xl border border-border/40 bg-muted/10 p-4 md:p-5">
              {/* Feature Badges & Toggle Row */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPriority(priority === "urgent" ? "normal" : "urgent")}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-all",
                    priority === "urgent"
                      ? "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400 shadow-sm"
                      : "border-border/60 bg-card text-muted-foreground hover:bg-muted/40"
                  )}
                >
                  <ShieldAlert className="size-3.5 text-rose-500" />
                  Urgent Alert
                </button>

                <button
                  type="button"
                  onClick={() => setIsPinned(!isPinned)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-all",
                    isPinned
                      ? "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 shadow-sm"
                      : "border-border/60 bg-card text-muted-foreground hover:bg-muted/40"
                  )}
                >
                  <Pin className="size-3.5 text-amber-500" />
                  Pin Notice
                </button>

                <button
                  type="button"
                  onClick={() => setActionRequired(!actionRequired)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-all",
                    actionRequired
                      ? "border-violet-500/40 bg-violet-500/10 text-violet-600 dark:text-violet-400 shadow-sm"
                      : "border-border/60 bg-card text-muted-foreground hover:bg-muted/40"
                  )}
                >
                  <AlertCircle className="size-3.5 text-violet-500" />
                  Action Required
                </button>

                <button
                  type="button"
                  onClick={() => setSendEmailNotification(!sendEmailNotification)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-all",
                    sendEmailNotification
                      ? "border-primary/40 bg-primary/10 text-primary shadow-sm"
                      : "border-border/60 bg-card text-muted-foreground hover:bg-muted/40"
                  )}
                >
                  <MailCheck className="size-3.5 text-primary" />
                  Send Email
                </button>

                <div className="ml-auto">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip"
                    multiple
                    className="hidden"
                    onChange={handleAttachmentUpload}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-8 rounded-lg border-border/60 bg-card text-xs font-semibold hover:bg-muted/40"
                  >
                    {isUploading ? (
                      <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    ) : (
                      <Paperclip className="mr-1.5 size-3.5 text-muted-foreground" />
                    )}
                    Attach file {attachments.length > 0 && `(${attachments.length})`}
                  </Button>
                </div>
              </div>

              {/* Audience & Schedule Controls */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <Globe className="size-3.5 text-primary" /> Audience
                  </label>
                  <Select
                    value={audience}
                    onValueChange={(val) => {
                      setAudience(val);
                      if (val.startsWith("team:")) setSendEmailNotification(true);
                    }}
                  >
                    <SelectTrigger className="h-9 rounded-lg border-border/60 bg-card text-xs font-semibold">
                      <SelectValue placeholder="Audience" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all_staff">All Staff</SelectItem>
                      {teams.map((t) => (
                        <SelectItem key={t.id} value={`team:${t.id}`}>
                          Team: {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <Calendar className="size-3.5 text-violet-500" /> Publish At
                  </label>
                  <Input
                    type="datetime-local"
                    value={publishedAt}
                    onChange={(e) => setPublishedAt(e.target.value)}
                    className="h-9 rounded-lg border-border/60 bg-card text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Expires Date
                  </label>
                  <Input
                    type="date"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="h-9 rounded-lg border-border/60 bg-card text-xs font-semibold"
                  />
                </div>
              </div>

              {willSchedule && (
                <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  ⚡ This notice will be scheduled and automatically published at the selected time.
                </p>
              )}

              {/* Action Required Details */}
              {actionRequired && (
                <div className="space-y-3 rounded-lg border border-violet-500/20 bg-violet-500/5 p-3.5">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                    Action / Acknowledgement Button Settings
                  </span>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase text-muted-foreground">
                        Button Label
                      </label>
                      <Input
                        type="text"
                        placeholder="e.g. Acknowledge policy"
                        value={actionLabel}
                        onChange={(e) => setActionLabel(e.target.value)}
                        className="h-9 rounded-lg border-border/60 bg-card text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase text-muted-foreground">
                        Button Action URL / Link
                      </label>
                      <Input
                        type="text"
                        placeholder="e.g. /settings or external https://"
                        value={actionUrl}
                        onChange={(e) => setActionUrl(e.target.value)}
                        className="h-9 rounded-lg border-border/60 bg-card text-xs font-semibold"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Checkbox
                      id="send-ack-reminders"
                      checked={sendAckReminders}
                      onCheckedChange={(checked) => setSendAckReminders(!!checked)}
                      className="border-border data-[state=checked]:border-violet-500 data-[state=checked]:bg-violet-500"
                    />
                    <label htmlFor="send-ack-reminders" className="cursor-pointer text-xs font-semibold text-muted-foreground">
                      Send automatic acknowledgement reminders to unconfirmed staff
                    </label>
                  </div>
                </div>
              )}

              {/* Tags Builder */}
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Notice Tags
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="flex items-center gap-1 rounded-lg border border-border/40 bg-card px-2.5 py-1 text-xs font-bold text-foreground shadow-sm"
                    >
                      {tag}
                      <X
                        onClick={() => handleRemoveTag(tag)}
                        className="size-3 cursor-pointer text-muted-foreground hover:text-foreground"
                      />
                    </span>
                  ))}
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="text"
                      placeholder="Add tag..."
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddTag();
                        }
                      }}
                      className="h-8 w-28 rounded-lg border-border/60 bg-card text-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleAddTag}
                      className="size-8 rounded-lg border-border/60 p-0"
                    >
                      <Plus className="size-3.5 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Action Bar */}
        <div className="flex flex-col gap-3 border-t border-border/30 bg-muted/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <span>Publishing to:</span>
            <span className="rounded-md border border-border/40 bg-card px-2 py-0.5 font-bold text-foreground">
              {channelLabel}
            </span>
            <span>•</span>
            <span className="flex items-center gap-1 font-medium">
              <Globe className="size-3" />
              {audience === "all_staff" ? "All Staff" : "Team only"}
            </span>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleSaveDraft}
              disabled={createNoticeMutation.isPending || isUploading}
              className="h-9 rounded-lg border-border/60 px-4 text-xs font-semibold"
            >
              Save draft
            </Button>
            <Button
              type="submit"
              disabled={createNoticeMutation.isPending || isUploading}
              className="h-9 rounded-lg bg-primary px-5 text-xs font-bold text-primary-foreground shadow-md shadow-primary/20 hover:bg-primary/95"
            >
              <Send className="mr-1.5 size-3.5" />
              {willSchedule ? "Schedule notice" : "Publish notice"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}


