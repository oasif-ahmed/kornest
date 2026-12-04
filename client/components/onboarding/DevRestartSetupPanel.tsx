import { Loader2, RotateCcw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useResetOnboarding } from "@/hooks/useOnboarding";
import { useOnboardingWizard } from "@/contexts/OnboardingContext";
import { useToast } from "@/hooks/use-toast";
import { isDevEnvironment } from "@/lib/devEnvironment";
import { cn } from "@/lib/utils";

export function DevRestartSetupPanel() {
  const { user } = useAuth();
  const { toast } = useToast();
  const resetOnboarding = useResetOnboarding();
  const { openWizard } = useOnboardingWizard();

  if (!isDevEnvironment() || user?.role !== "owner") {
    return null;
  }

  const handleRestart = async () => {
    try {
      await resetOnboarding.mutateAsync();
      openWizard();
      toast({
        title: "Setup restarted",
        description: "Onboarding wizard reset to step 1 (dev only).",
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Could not restart setup",
        description: err instanceof Error ? err.message : "Try again",
      });
    }
  };

  return (
    <div
      className={cn(
        "ui-panel ui-panel-padding border-dashed border-amber-500/40 bg-amber-500/5"
      )}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
            <Sparkles size={18} className="text-amber-600" />
            Developer tools
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Reset the owner onboarding wizard for testing. Not available in production.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="shrink-0 border-amber-500/30 hover:bg-amber-500/10"
          disabled={resetOnboarding.isPending}
          onClick={handleRestart}
        >
          {resetOnboarding.isPending ? (
            <Loader2 className="mr-2 size-4 animate-spin" />
          ) : (
            <RotateCcw className="mr-2 size-4" />
          )}
          Restart setup
        </Button>
      </div>
    </div>
  );
}
