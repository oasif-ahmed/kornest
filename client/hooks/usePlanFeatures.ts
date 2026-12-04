import { useBillingPlan, BillingAccess } from "@/hooks/useBilling";

export function usePlanFeatures() {
  const { data: billing, isLoading, isError } = useBillingPlan();
  const access: BillingAccess | undefined = billing?.access;

  const modules = access?.modules ?? [];

  return {
    isLoading,
    isError,
    access,
    plan: access?.plan ?? "starter",
    status: access?.status ?? "active",
    trialEndsAt: access?.trialEndsAt ?? null,
    maxActiveSprints: access?.maxActiveSprints ?? 3,
    canCompleteSprint: access?.canCompleteSprint ?? true,
    isReadOnly: access?.isReadOnly ?? false,
    isTrialGraceReadOnly: access?.isTrialGraceReadOnly ?? false,
    hasModule: (module: string) => modules.includes(module),
  };
}
