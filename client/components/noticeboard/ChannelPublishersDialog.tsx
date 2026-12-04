import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { NoticeChannelShared } from "@shared/api";
import { useUpdateChannel } from "@/hooks/useNotices";
import { useTeamMembers } from "@/hooks/useTeam";
import { useAuth } from "@/hooks/useAuth";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface ChannelPublishersDialogProps {
  channel: NoticeChannelShared | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function ChannelPublishersDialog({
  channel,
  open,
  onOpenChange,
}: ChannelPublishersDialogProps) {
  const { user } = useAuth();
  const { data: members = [], isLoading: membersLoading } = useTeamMembers(user?.id);
  const updateChannel = useUpdateChannel();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    if (open && channel) {
      setSelectedIds(channel.publishers ?? []);
      setFilter("");
    }
  }, [open, channel]);

  const filteredMembers = members.filter((m) => {
    if (!filter.trim()) return true;
    const q = filter.toLowerCase();
    const name = `${m.firstName} ${m.lastName}`.toLowerCase();
    return name.includes(q) || m.email.toLowerCase().includes(q);
  });

  const toggleMember = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    if (!channel) return;
    try {
      await updateChannel.mutateAsync({ id: channel.id, publishers: selectedIds });
      toast.success("Publishers updated.");
      onOpenChange(false);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update publishers");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-xl">
        <DialogHeader>
          <DialogTitle>Manage publishers — {channel?.name}</DialogTitle>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">
          Members in this list can publish notices to this channel.
        </p>

        <div className="group relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search members..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="h-9 rounded-lg border-border/60 bg-muted/30 pl-10 text-sm"
          />
        </div>

        {membersLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-border/40 p-2">
            {filteredMembers.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No members found.</p>
            ) : (
              filteredMembers.map((member) => {
                const checked = selectedIds.includes(member.id);
                return (
                  <label
                    key={member.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-muted/40",
                      checked && "bg-primary/5"
                    )}
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => toggleMember(member.id)}
                    />
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold uppercase text-primary">
                      {member.firstName[0]}
                      {member.lastName[0]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {member.firstName} {member.lastName}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                    </div>
                    <span className="shrink-0 text-xs capitalize text-muted-foreground">
                      {member.role}
                    </span>
                  </label>
                );
              })
            )}
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          {selectedIds.length} publisher{selectedIds.length === 1 ? "" : "s"} selected
        </p>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={updateChannel.isPending || !channel}>
            {updateChannel.isPending ? (
              <>
                <Loader2 className="mr-1.5 size-4 animate-spin" />
                Saving…
              </>
            ) : (
              "Save publishers"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
