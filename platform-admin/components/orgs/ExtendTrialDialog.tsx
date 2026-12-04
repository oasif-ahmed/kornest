import { useState } from "react";
import { Loader2, CalendarIcon, Clock } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@ui/dialog";
import { Button } from "@ui/button";
import { Input } from "@ui/input";
import { useExtendTrial } from "@/hooks/usePlatformOrgDetail";

interface ExtendTrialDialogProps {
  orgId: string;
  orgName: string;
  currentTrialEnd?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ExtendTrialDialog({
  orgId,
  orgName,
  currentTrialEnd,
  open,
  onOpenChange,
}: ExtendTrialDialogProps) {
  const defaultDate = currentTrialEnd
    ? new Date(currentTrialEnd).toISOString().split("T")[0]
    : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0];

  const [date, setDate] = useState(defaultDate);
  const extendTrial = useExtendTrial(orgId);

  const handleSave = async () => {
    if (!date) return;
    try {
      const isoDate = new Date(date).toISOString();
      await extendTrial.mutateAsync(isoDate);
      toast.success(`Trial extended to ${new Date(date).toLocaleDateString()}`);
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to extend trial"
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden border-border/40 p-0 shadow-lg sm:max-w-[440px]">
        <DialogHeader className="border-b border-border/40 bg-muted/30 px-6 py-6 sm:px-8 sm:py-7">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <Clock size={18} />
            </span>
            <div className="min-w-0 space-y-1.5">
              <DialogTitle className="text-xl font-bold tracking-tight text-foreground">
                Extend Trial
              </DialogTitle>
              <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
                Set a new trial end date for{" "}
                <strong className="font-semibold text-foreground">{orgName}</strong>.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-4 px-6 py-6 sm:px-8">
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Trial End Date
          </p>

          <div>
            <div className="relative">
              <CalendarIcon
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                size={16}
              />
              <Input
                id="trial-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={extendTrial.isPending}
                className="h-11 border-border/60 bg-background/80 pl-9"
                min={new Date().toISOString().split("T")[0]}
              />
            </div>

            {currentTrialEnd && (
              <p className="mt-3 text-sm text-muted-foreground">
                Current trial ends:{" "}
                <span className="font-semibold text-foreground">
                  {new Date(currentTrialEnd).toLocaleDateString()}
                </span>
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2 border-t border-border/40 bg-muted/30 px-6 py-5 sm:gap-2 sm:px-8">
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={extendTrial.isPending}
            className="h-11 font-semibold dark:text-foreground"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={extendTrial.isPending || !date}
            className="h-11 px-6 font-bold text-primary-foreground shadow-md shadow-primary/20 dark:text-foreground"
          >
            {extendTrial.isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Saving…
              </>
            ) : (
              "Save"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
