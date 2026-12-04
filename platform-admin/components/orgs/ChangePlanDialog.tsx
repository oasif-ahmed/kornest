import { useState, useEffect } from "react";
import { Check, Loader2, Pencil } from "lucide-react";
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
import { useChangePlan } from "@/hooks/usePlatformOrgDetail";
import { PLAN_LABELS } from "@/lib/format";
import { cn } from "@/lib/utils";

interface ChangePlanDialogProps {
  orgId: string;
  orgName: string;
  currentPlan: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const PLANS = ["starter", "team", "business", "enterprise"] as const;

export function ChangePlanDialog({
  orgId,
  orgName,
  currentPlan,
  open,
  onOpenChange,
}: ChangePlanDialogProps) {
  const [plan, setPlan] = useState(currentPlan);
  const changePlan = useChangePlan(orgId);

  useEffect(() => {
    if (open) {
      setPlan(currentPlan);
    }
  }, [open, currentPlan]);

  const handleSave = async () => {
    if (plan === currentPlan) {
      onOpenChange(false);
      return;
    }
    try {
      await changePlan.mutateAsync(plan);
      toast.success(`Plan changed to ${PLAN_LABELS[plan] ?? plan}`);
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to change plan"
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden border-border/40 p-0 shadow-lg sm:max-w-[440px]">
        <DialogHeader className="border-b border-border/40 bg-muted/30 px-6 py-6 sm:px-8 sm:py-7">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <Pencil size={18} />
            </span>
            <div className="min-w-0 space-y-1.5">
              <DialogTitle className="text-xl font-bold tracking-tight text-foreground">
                Change Plan
              </DialogTitle>
              <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
                Update the subscription plan for{" "}
                <strong className="font-semibold text-foreground">{orgName}</strong>.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-4 px-6 py-6 sm:px-8">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Plan
          </p>

          <div
            role="radiogroup"
            aria-label="Plan"
            className="grid grid-cols-1 gap-2.5"
          >
            {PLANS.map((p) => {
              const isSelected = plan === p;
              const isCurrent = currentPlan === p;

              return (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  id={`change-plan-${p}`}
                  onClick={() => setPlan(p)}
                  disabled={changePlan.isPending}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg border-2 px-4 py-3.5 text-left transition-all",
                    isSelected
                      ? "border-primary bg-primary/5"
                      : "border-border/40 hover:border-border hover:bg-muted/30"
                  )}
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-semibold text-foreground">
                      {PLAN_LABELS[p]}
                    </span>
                    {isCurrent && (
                      <span className="text-sm font-medium text-muted-foreground">
                        Current plan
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
            disabled={changePlan.isPending}
            className="h-11 font-semibold dark:text-foreground"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={changePlan.isPending || plan === currentPlan}
            className="h-11 px-6 font-bold text-primary-foreground shadow-md shadow-primary/20 dark:text-foreground"
          >
            {changePlan.isPending ? (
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
