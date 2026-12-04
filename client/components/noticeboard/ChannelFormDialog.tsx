import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NoticeChannelShared, NoticeChannelType } from "@shared/api";
import { useCreateChannel, useUpdateChannel } from "@/hooks/useNotices";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

interface ChannelFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channel?: NoticeChannelShared | null;
  onCreated?: (channel: NoticeChannelShared) => void;
}

export default function ChannelFormDialog({
  open,
  onOpenChange,
  channel = null,
  onCreated,
}: ChannelFormDialogProps) {
  const isEdit = !!channel;
  const createChannel = useCreateChannel();
  const updateChannel = useUpdateChannel();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<NoticeChannelType>("organization");

  useEffect(() => {
    if (!open) return;
    setName(channel?.name ?? "");
    setDescription(channel?.description ?? "");
    setType(channel?.type ?? "organization");
  }, [open, channel]);

  const pending = createChannel.isPending || updateChannel.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Channel name is required");
      return;
    }

    try {
      if (isEdit && channel) {
        await updateChannel.mutateAsync({
          id: channel.id,
          name: trimmed,
          description: description.trim(),
          type,
        });
        toast.success("Channel updated");
        onOpenChange(false);
      } else {
        const created = await createChannel.mutateAsync({
          name: trimmed,
          description: description.trim() || undefined,
          type,
        });
        toast.success("Channel created");
        onCreated?.(created);
        onOpenChange(false);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit channel" : "Create channel"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update the channel name, type, or description."
              : "Add a custom notice channel for your organization. Default channels are seeded automatically."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="channel-name">Name</Label>
            <Input
              id="channel-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Security alerts"
              maxLength={80}
              autoFocus
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="channel-type">Type</Label>
            <select
              id="channel-type"
              value={type}
              onChange={(e) => setType(e.target.value as NoticeChannelType)}
              className="h-10 rounded-lg border border-border/60 bg-card/80 px-3 text-sm font-medium text-foreground outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="organization">Organization-wide</option>
              <option value="department">Department</option>
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="channel-description">Description</Label>
            <Textarea
              id="channel-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What should people post here?"
              rows={3}
              maxLength={300}
              className="resize-none"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || !name.trim()}>
              {pending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              {isEdit ? "Save changes" : "Create channel"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
