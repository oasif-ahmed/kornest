import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";
import { useAuth } from "@/hooks/useAuth";
import type { OnboardingState, OnboardingStep } from "@shared/onboarding";

async function fetchOnboarding(): Promise<OnboardingState> {
  const res = await authFetch("/api/onboarding");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to fetch onboarding");
  return data;
}

export function useOnboarding() {
  const { user, isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.onboarding.state(user?.id),
    queryFn: fetchOnboarding,
    enabled: isAuthenticated && !!user?.organizationId,
    staleTime: 30_000,
  });
}

export function useUpdateOnboarding() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (payload: {
      currentStep?: OnboardingStep;
      completeStep?: OnboardingStep;
      dismissed?: boolean;
      resume?: boolean;
      markCompleted?: boolean;
      createdTaskIds?: string[];
      createdSprintId?: string | null;
      sampleTasksUsed?: boolean;
    }) => {
      const res = await authFetch("/api/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update onboarding");
      return data as OnboardingState;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.onboarding.state(user?.id), data);
    },
  });
}

export function useResetOnboarding() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async () => {
      const res = await authFetch("/api/onboarding/reset", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reset onboarding");
      return data as OnboardingState;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.onboarding.state(user?.id), data);
    },
  });
}

export function shouldShowOnboardingWizard(
  onboarding: OnboardingState | undefined,
  isReadOnly: boolean
): boolean {
  if (!onboarding || isReadOnly) return false;
  if (!onboarding.isOwner || onboarding.completed) return false;
  if (onboarding.progress.dismissedAt) return false;
  return true;
}

export function shouldShowContinueSetup(
  onboarding: OnboardingState | undefined,
  isReadOnly: boolean
): boolean {
  if (!onboarding || isReadOnly) return false;
  if (!onboarding.isOwner || onboarding.completed) return false;
  return Boolean(onboarding.progress.dismissedAt);
}
