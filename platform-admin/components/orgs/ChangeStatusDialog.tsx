import { useState, useEffect } from "react";
import { Check, Loader2, ToggleLeft } from "lucide-react";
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
import { useChangeStatus } from "@/hooks/usePlatformOrgDetail";
import { STATUS_LABELS, STATUS_STYLES } from "@/lib/format";
import { cn } from "@/lib/utils";

interface ChangeStatusDialogProps {
  orgId: string;
  orgName: string;
  currentStatus: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const STATUSES = ["active", "trialing", "past_due", "canceled"] as const;

export function ChangeStatusDialog({
  orgId,
  orgName,
  currentStatus,
  open,
  onOpenChange,
}: ChangeStatusDialogProps) {
  const [status, setStatus] = useState(currentStatus);
  const changeStatus = useChangeStatus(orgId);

  useEffect(() => {
    if (open) {
      setStatus(currentStatus);
    }
  }, [open, currentStatus]);

  const handleSave = async () => {
    if (status === currentStatus) {
      onOpenChange(false);
      return;
    }
    try {
      await changeStatus.mutateAsync(status);
      toast.success(`Status changed to ${STATUS_LABELS[status] ?? status}`);
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to change status"
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden border-border/40 p-0 shadow-lg sm:max-w-[440px]">
        <DialogHeader className="border-b border-border/40 bg-muted/30 px-6 py-6 sm:px-8 sm:py-7">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <ToggleLeft size={18} />
            </span>
            <div className="min-w-0 space-y-1.5">
              <DialogTitle className="text-xl font-bold tracking-tight text-foreground">
                Change Status
              </DialogTitle>
              <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
                Update the subscription status for{" "}
                <strong className="font-semibold text-foreground">{orgName}</strong>.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-4 px-6 py-6 sm:px-8">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Status
          </p>

          <div
            role="radiogroup"
            aria-label="Status"
            className="grid grid-cols-1 gap-2.5"
          >
            {STATUSES.map((s) => {
              const isSelected = status === s;
              const isCurrent = currentStatus === s;

              return (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  id={`change-status-${s}`}
                  onClick={() => setStatus(s)}
                  disabled={changeStatus.isPending}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg border-2 px-4 py-3.5 text-left transition-all",
                    isSelected
                      ? "border-primary bg-primary/5"
                      : "border-border/40 hover:border-border hover:bg-muted/30"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        "inline-flex rounded-md px-2 py-0.5 text-sm font-semibold",
                        STATUS_STYLES[s] ?? STATUS_STYLES.active
                      )}
                    >
                      {STATUS_LABELS[s]}
                    </span>
                    {isCurrent && (
                      <span className="text-sm font-medium text-muted-foreground">
                        Current status
                      </span>
                    )}
                  </div>
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full ring-1 transition-colors",
                      isSelected
                        ? "bg-primary text-primary-foreground ring-primary"
                        : "bg-muted/50 text-transparent ring-border/60"
                    )}
                  >
                    <Check size={14} strokeWidth={3} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <DialogFooter className="gap-2 border-t border-border/40 bg-muted/30 px-6 py-5 sm:gap-2 sm:px-8">
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={changeStatus.isPending}
            className="h-11 font-semibold dark:text-foreground"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={changeStatus.isPending || status === currentStatus}
            className="h-11 px-6 font-bold text-primary-foreground shadow-md shadow-primary/20 dark:text-foreground"
          >
            {changeStatus.isPending ? (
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
