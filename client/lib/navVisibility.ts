import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  isRouteHiddenByList,
  isToggleableNavRoute,
} from "../../shared/platformNavModules";

export interface PlatformSettings {
  hiddenNavRoutes: string[];
}

/**
 * Platform admin nav toggles apply in every environment, including `pnpm dev`.
 * Set VITE_IGNORE_PLATFORM_NAV=true to restore the old "show everything in dev"
 * behaviour while working locally.
 */
export function isPlatformNavControlEnabled(): boolean {
  return import.meta.env.VITE_IGNORE_PLATFORM_NAV !== "true";
}

/** PROD-P0-007: Meetings is the single customer video entry; Room nav stays off until re-enabled. */
const CONSOLIDATED_VIDEO_HIDDEN_ROUTES = ["/room"];

function parseEnvRoutes(value: string | undefined): string[] {
  if (!value?.trim()) return [];
  return value.split(",").map((r) => r.trim()).filter(Boolean);
}

function envHiddenRoutes(): string[] {
  const envRoutes = import.meta.env.DEV
    ? parseEnvRoutes(import.meta.env.VITE_HIDE_IN_DEV)
    : parseEnvRoutes(import.meta.env.VITE_HIDDEN_NAV_ROUTES);

  return [...CONSOLIDATED_VIDEO_HIDDEN_ROUTES, ...envRoutes];
}

export function usePlatformSettings() {
  return useQuery({
    queryKey: ["platform-settings-public"],
    queryFn: async (): Promise<PlatformSettings> => {
      const res = await fetch("/api/platform/settings/public", {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`Platform settings fetch failed: ${res.status}`);
      }
      const json = (await res.json()) as Partial<PlatformSettings>;
      return { hiddenNavRoutes: json.hiddenNavRoutes ?? [] };
    },
    // Keep this short: when a platform admin saves a toggle, returning to a customer
    // tab should refetch instead of showing a menu cached for a full minute.
    staleTime: 15 * 1000,
    refetchOnWindowFocus: "always",
    retry: 2,
    enabled: isPlatformNavControlEnabled(),
  });
}

export function useNavVisibility() {
  const { data, isLoading, isError, isFetched } = usePlatformSettings();

  const isNavRouteVisible = useCallback(
    (href: string): boolean => {
      const envHidden = envHiddenRoutes();

      if (!isPlatformNavControlEnabled()) {
        return !isRouteHiddenByList(href, envHidden);
      }

      // Until settings load (or if fetch failed with no cache), hide admin-toggleable
      // modules in production. In dev, fail open so a server restart does not blank
      // the sidebar while the customer APIs are unavailable anyway.
      if (!isFetched || (isError && !data)) {
        if (import.meta.env.PROD && isToggleableNavRoute(href)) return false;
        return !isRouteHiddenByList(href, envHidden);
      }

      const dbHidden = data?.hiddenNavRoutes ?? [];
      const hidden = [...new Set([...envHidden, ...dbHidden])];
      return !isRouteHiddenByList(href, hidden);
    },
    [data, isError, isFetched]
  );

  return {
    isNavRouteVisible,
    /** True while loading platform settings */
    isLoading: isPlatformNavControlEnabled() && isLoading,
  };
}
