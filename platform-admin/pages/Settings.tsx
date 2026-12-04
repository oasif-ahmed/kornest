import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Save, Settings as SettingsIcon, Info, Clock } from "lucide-react";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@ui/card";
import { Button } from "@ui/button";
import { Switch } from "@ui/switch";
import { Input } from "@ui/input";
import { Label } from "@ui/label";
import { Skeleton } from "@ui/skeleton";
import { useToast } from "@ui/use-toast";
import { authFetch } from "@/lib/api";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";
import { PLATFORM_TOGGLEABLE_NAV_ROUTES, PLATFORM_NAV_MODULES } from "../../shared/platformNavModules";
import { cn } from "@/lib/utils";

interface PlatformSettings {
  hiddenNavRoutes: string[];
  trialLengthDays: number;
}

const TOGGLE_MODULES = PLATFORM_NAV_MODULES.filter((m) => !m.locked);
const MIN_TRIAL_DAYS = 1;
const MAX_TRIAL_DAYS = 365;
const DEFAULT_TRIAL_DAYS = 45;

export default function Settings() {
  const { toast } = useToast();
  const { user } = usePlatformAuth();
  const queryClient = useQueryClient();
  const [isSavingModules, setIsSavingModules] = useState(false);
  const [isSavingTrial, setIsSavingTrial] = useState(false);
  const [pendingHidden, setPendingHidden] = useState<string[] | null>(null);
  const [trialDraft, setTrialDraft] = useState<string>("");
  const canEditSettings = user?.role === "owner" || user?.role === "admin";

  const { data: settings, isLoading } = useQuery({
    queryKey: ["platform-settings-admin"],
    queryFn: async (): Promise<PlatformSettings> => {
      const res = await authFetch("/api/platform/settings");
      if (!res.ok) throw new Error("Failed to load settings");
      return res.json();
    },
  });

  useEffect(() => {
    if (settings?.trialLengthDays != null) {
      setTrialDraft(String(settings.trialLengthDays));
    }
  }, [settings?.trialLengthDays]);

  const hiddenRoutes = pendingHidden ?? settings?.hiddenNavRoutes ?? [];
  const savedTrialDays = settings?.trialLengthDays ?? DEFAULT_TRIAL_DAYS;
  const parsedTrialDraft = Math.floor(Number(trialDraft));
  const trialDraftValid =
    Number.isFinite(parsedTrialDraft) &&
    parsedTrialDraft >= MIN_TRIAL_DAYS &&
    parsedTrialDraft <= MAX_TRIAL_DAYS;
  const isModulesDirty =
    pendingHidden !== null &&
    JSON.stringify([...pendingHidden].sort()) !==
      JSON.stringify([...(settings?.hiddenNavRoutes ?? [])].sort());
  const isTrialDirty = trialDraftValid && parsedTrialDraft !== savedTrialDays;

  const modulesMutation = useMutation({
    mutationFn: async (newHiddenRoutes: string[]) => {
      setIsSavingModules(true);
      const res = await authFetch("/api/platform/settings", {
        method: "PATCH",
        body: JSON.stringify({ hiddenNavRoutes: newHiddenRoutes }),
      });
      setIsSavingModules(false);
      if (!res.ok) throw new Error("Failed to save settings");
      return res.json();
    },
    onSuccess: () => {
      setPendingHidden(null);
      queryClient.invalidateQueries({ queryKey: ["platform-settings-admin"] });
      toast({
        title: "Settings saved",
        description: "Module visibility updated for customer workspaces.",
      });
    },
    onError: () => {
      setIsSavingModules(false);
      toast({
        title: "Error",
        description: "Failed to save platform settings.",
        variant: "destructive",
      });
    },
  });

  const trialMutation = useMutation({
    mutationFn: async (trialLengthDays: number) => {
      setIsSavingTrial(true);
      const res = await authFetch("/api/platform/settings", {
        method: "PATCH",
        body: JSON.stringify({ trialLengthDays }),
      });
      setIsSavingTrial(false);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to save trial length");
      }
      return res.json() as Promise<PlatformSettings>;
    },
    onSuccess: (data) => {
      setTrialDraft(String(data.trialLengthDays));
      queryClient.invalidateQueries({ queryKey: ["platform-settings-admin"] });
      toast({
        title: "Trial length saved",
        description: `New signups get a ${data.trialLengthDays}-day Business trial.`,
      });
    },
    onError: (error: Error) => {
      setIsSavingTrial(false);
      toast({
        title: "Error",
        description: error.message || "Failed to save trial length.",
        variant: "destructive",
      });
    },
  });

  const handleToggle = (moduleId: string, isVisible: boolean) => {
    let next = [...hiddenRoutes];
    if (isVisible) {
      next = next.filter((r) => r !== moduleId);
    } else if (!next.includes(moduleId)) {
      next.push(moduleId);
    }
    setPendingHidden(next);
  };

  const handleSaveModules = () => {
    modulesMutation.mutate(hiddenRoutes);
  };

  const handleSaveTrial = () => {
    if (!trialDraftValid) return;
    trialMutation.mutate(parsedTrialDraft);
  };

  if (isLoading) {
    return (
      <>
        <AdminHeader title="Platform Settings" />
        <main className="flex-1 space-y-6 overflow-y-auto p-8">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-64 w-full" />
        </main>
      </>
    );
  }

  return (
    <>
      <AdminHeader title="Platform Settings" />
      <main className="flex-1 space-y-6 overflow-y-auto p-8">
        <Card className="w-full overflow-hidden border-border/60 bg-gradient-to-br from-card via-card to-primary/5 shadow-sm">
          <CardHeader className="border-b border-border/40 bg-muted/30">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  Billing
                </p>
                <CardTitle className="mt-1 flex items-center gap-2 text-base text-foreground">
                  <Clock size={16} className="text-primary" />
                  Business trial length
                </CardTitle>
                <CardDescription className="mt-1.5">
                  Controls how long new workspaces stay on the Business trial after signup.
                  Existing orgs are unchanged — extend those from the org detail page.
                </CardDescription>
              </div>
              {canEditSettings && (
                <Button
                  onClick={handleSaveTrial}
                  disabled={!isTrialDirty || isSavingTrial || !trialDraftValid}
                  className="gap-2 shrink-0 text-primary-foreground dark:text-foreground"
                >
                  <Save size={16} />
                  {isSavingTrial ? "Saving…" : "Save trial length"}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-4 sm:p-5">
            <div className="flex max-w-md flex-col gap-3">
              <Label htmlFor="trial-length-days">Trial duration (days)</Label>
              <Input
                id="trial-length-days"
                type="number"
                min={MIN_TRIAL_DAYS}
                max={MAX_TRIAL_DAYS}
                step={1}
                value={trialDraft}
                disabled={!canEditSettings || isSavingTrial}
                onChange={(e) => setTrialDraft(e.target.value)}
                aria-invalid={!trialDraftValid}
              />
              <p className="text-sm text-muted-foreground">
                Allowed range: {MIN_TRIAL_DAYS}–{MAX_TRIAL_DAYS} days. Current default:{" "}
                <span className="font-medium text-foreground">{savedTrialDays} days</span>
                {savedTrialDays >= 28 && (
                  <>
                    {" "}
                    (~{Math.round((savedTrialDays / 30) * 10) / 10} months)
                  </>
                )}
                .
              </p>
              {!canEditSettings && (
                <p className="text-sm text-muted-foreground">
                  Only owners and admins can change trial length.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="flex w-full flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight text-foreground">
              <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
                <SettingsIcon size={18} />
              </span>
              Feature toggles
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
              Enable or disable customer sidebar modules for{" "}
              <strong className="font-semibold text-foreground">every environment</strong>,
              including local development. Set{" "}
              <code className="rounded-md border border-border/60 bg-muted px-1.5 py-0.5 text-sm font-medium text-foreground">
                VITE_IGNORE_PLATFORM_NAV=true
              </code>{" "}
              to bypass these toggles while developing.
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
            <Button
              onClick={handleSaveModules}
              disabled={!isModulesDirty || isSavingModules || !canEditSettings}
              className="gap-2 text-primary-foreground dark:text-foreground"
            >
              <Save size={16} />
              {isSavingModules ? "Saving…" : "Save changes"}
            </Button>
            <p className="text-sm text-muted-foreground sm:text-right">
              {hiddenRoutes.length} of {PLATFORM_TOGGLEABLE_NAV_ROUTES.length} modules hidden
            </p>
          </div>
        </div>

        <div className="flex w-full items-start gap-3 rounded-lg border border-primary/25 bg-primary/10 px-4 py-3.5 text-sm text-primary">
          <Info size={18} className="mt-0.5 shrink-0" />
          <p className="leading-relaxed">
            Toggles apply to customer sidebars and direct URLs after save. Signed-in users see
            the change on their next navigation, focus, or reload. Dashboard, Teams, Support and
            Settings always stay visible.
          </p>
        </div>

        <Card className="w-full overflow-hidden border-border/60 bg-gradient-to-br from-card via-card to-primary/5 shadow-sm">
          <CardHeader className="border-b border-border/40 bg-muted/30">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Customer app
            </p>
            <CardTitle className="text-base text-foreground">Module visibility</CardTitle>
            <CardDescription>
              Disabled modules are hidden from the sidebar and direct URLs redirect to Dashboard.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-5">
            <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {TOGGLE_MODULES.map((mod) => {
                const isVisible = !hiddenRoutes.includes(mod.id);
                return (
                  <div
                    key={mod.id}
                    className={cn(
                      "flex items-center justify-between gap-4 rounded-lg border px-4 py-4 transition-colors",
                      isVisible
                        ? "border-border/50 bg-background/60"
                        : "border-warning/25 bg-warning/5"
                    )}
                  >
                    <div className="min-w-0">
                      <h4 className="font-medium leading-snug text-foreground">{mod.name}</h4>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Path:{" "}
                        <code className="rounded-md bg-muted px-1.5 py-0.5 text-sm text-foreground">
                          {mod.id}
                        </code>
                      </p>
                    </div>
                    <Switch
                      checked={isVisible}
                      onCheckedChange={(checked) => handleToggle(mod.id, checked)}
                      disabled={isSavingModules || !canEditSettings}
                      aria-label={`Toggle ${mod.name}`}
                    />
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </main>
    </>
  );
}
