import { useQuery } from "@tanstack/react-query";
import { useMemo, useState, useEffect } from "react";
import { authFetch } from "@/lib/api";
import type { GlobalSearchResponse } from "@shared/search";

const DEBOUNCE_MS = 300;

export function useGlobalSearch(open: boolean) {
  const [input, setInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    if (!open) {
      setInput("");
      setDebouncedQuery("");
      return;
    }
    const timer = window.setTimeout(() => setDebouncedQuery(input.trim()), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [input, open]);

  const enabled = open && debouncedQuery.length >= 2;

  const query = useQuery({
    queryKey: ["global-search", debouncedQuery],
    queryFn: async (): Promise<GlobalSearchResponse> => {
      const params = new URLSearchParams({ q: debouncedQuery });
      const res = await authFetch(`/api/search?${params.toString()}`);
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error(
          "Search API unavailable. Restart the dev server (pnpm dev) so /api/search is loaded."
        );
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          typeof data?.error === "string" ? data.error : `Search failed (${res.status})`
        );
      }
      return data as GlobalSearchResponse;
    },
    enabled,
    staleTime: 30_000,
    gcTime: 60_000,
  });

  const isSearching = enabled && query.isFetching;
  const hasQuery = debouncedQuery.length >= 2;
  const isEmpty =
    hasQuery &&
    !isSearching &&
    !query.isError &&
    (query.data?.tasks.length ?? 0) === 0 &&
    (query.data?.docs.length ?? 0) === 0 &&
    (query.data?.users.length ?? 0) === 0 &&
    (query.data?.projects.length ?? 0) === 0 &&
    (query.data?.notices.length ?? 0) === 0;

  const shortcutLabel = useMemo(
    () => (typeof navigator !== "undefined" && /Mac/i.test(navigator.platform) ? "⌘K" : "Ctrl+K"),
    []
  );

  return {
    input,
    setInput,
    debouncedQuery,
    results: query.data,
    isSearching,
    isError: query.isError,
    error: query.error,
    hasQuery,
    isEmpty,
    shortcutLabel,
  };
}
