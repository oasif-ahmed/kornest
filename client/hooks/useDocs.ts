import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { authFetch } from "@/lib/api";

export interface DocLinkedItem {
  itemId: string;
  itemType: "task" | "sprint" | "doc" | "project";
  title?: string;
}

export interface DocPermissions {
  canEdit: boolean;
  canDelete: boolean;
  canManageAccess: boolean;
  canTransferOwnership?: boolean;
}

export interface Doc {
  id: string;
  title: string;
  icon: string;
  coverImage?: string;
  content: any; // TipTap JSON
  status: "draft" | "in-progress" | "published" | "archived";
  category?: "general" | "planning" | "specs";
  isCollection: boolean;
  parentId: string | null;
  organizationId: string;
  createdBy: { id: string; name: string } | null;
  lastEditedBy: { id: string; name: string } | null;
  collaborators: { id: string; name: string }[];
  linkedItems: DocLinkedItem[];
  position: number;
  isPrivate: boolean;
  isLocked?: boolean;
  template?: string;
  tags: string[];
  deletedAt?: string | null;
  permissions?: DocPermissions;
  createdAt: string;
  updatedAt: string;
}

export type DocsListParams = {
  linkedTo?: string;
  linkedType?: DocLinkedItem["itemType"];
  includeDeleted?: boolean;
};

function docsListUrl(params?: DocsListParams) {
  const qs = new URLSearchParams();
  if (params?.linkedTo) qs.set("linkedTo", params.linkedTo);
  if (params?.linkedType) qs.set("linkedType", params.linkedType);
  if (params?.includeDeleted) qs.set("includeDeleted", "1");
  const q = qs.toString();
  return q ? `/api/docs?${q}` : "/api/docs";
}

async function fetchDocs(params?: DocsListParams): Promise<Doc[]> {
  const res = await authFetch(docsListUrl(params));
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to fetch docs");
  return data.docs ?? [];
}

async function fetchDoc(id: string): Promise<Doc> {
  const res = await authFetch(`/api/docs/${id}`);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Failed to fetch doc");
  }
  return res.json();
}

async function fetchFavoriteIds(): Promise<string[]> {
  const res = await authFetch("/api/docs/favorites");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to fetch favorites");
  return data.documentIds ?? [];
}

export function useDocs(params?: DocsListParams) {
  return useQuery({
    queryKey: queryKeys.docs.list(params),
    queryFn: () => fetchDocs(params),
  });
}

/** All docs including soft-deleted (for Archived / trash restore UI). */
export function useDocsIncludingDeleted() {
  return useDocs({ includeDeleted: true });
}

export function useDocsLinkedTo(
  itemId: string | undefined,
  itemType: DocLinkedItem["itemType"]
) {
  return useQuery({
    queryKey: queryKeys.docs.list({ linkedTo: itemId, linkedType: itemType }),
    queryFn: () =>
      fetchDocs({ linkedTo: itemId!, linkedType: itemType, includeDeleted: false }),
    enabled: !!itemId,
  });
}

export function useDoc(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.docs.detail(id ?? ""),
    queryFn: () => fetchDoc(id!),
    enabled: !!id && enabled,
    refetchInterval: 8_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
}

export function useDocFavorites() {
  return useQuery({
    queryKey: queryKeys.docs.favorites(),
    queryFn: fetchFavoriteIds,
  });
}

/** Drop a doc from sidebar + detail cache (e.g. after access revoked). */
export function removeDocFromListCache(
  queryClient: ReturnType<typeof useQueryClient>,
  docId: string
) {
  queryClient.setQueriesData<Doc[]>(
    { queryKey: [...queryKeys.docs.all, "list"] },
    (prev) => (Array.isArray(prev) ? prev.filter((d) => d.id !== docId) : prev)
  );
  queryClient.removeQueries({ queryKey: queryKeys.docs.detail(docId) });
}

function patchDocInListCache(
  queryClient: ReturnType<typeof useQueryClient>,
  data: Doc
) {
  queryClient.setQueriesData<Doc[]>(
    { queryKey: [...queryKeys.docs.all, "list"] },
    (prev) => {
      if (!Array.isArray(prev)) return prev;
      return prev.map((d) =>
        d.id === data.id ? { ...d, ...data, content: d.content } : d
      );
    }
  );
  queryClient.setQueryData<Doc>(queryKeys.docs.detail(data.id), (prev) =>
    prev ? { ...prev, ...data, content: data.content ?? prev.content } : data
  );
}

export function useCreateDoc() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (docData: Partial<Doc>) => {
      const res = await authFetch("/api/docs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(docData),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create doc");
      }
      return res.json() as Promise<Doc>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.docs.all });
    },
  });
}

export function useUpdateDoc() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...docData }: Partial<Doc> & { id: string }) => {
      const res = await authFetch(`/api/docs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(docData),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(
          typeof data.error === "string" ? data.error : data.message || "Failed to update doc"
        );
      }
      return res.json() as Promise<Doc>;
    },
    onSuccess: (data) => {
      patchDocInListCache(queryClient, data);
      queryClient.invalidateQueries({ queryKey: queryKeys.docs.all });
    },
  });
}

export function useLinkDocItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      docId,
      itemId,
      itemType,
      title,
    }: {
      docId: string;
      itemId: string;
      itemType: DocLinkedItem["itemType"];
      title?: string;
    }) => {
      const res = await authFetch(`/api/docs/${docId}/linked-items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, itemType, title }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : "Failed to link item"
        );
      }
      return data as Doc;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.docs.all });
    },
  });
}

export function useUnlinkDocItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      docId,
      itemId,
      itemType,
    }: {
      docId: string;
      itemId: string;
      itemType: DocLinkedItem["itemType"];
    }) => {
      const res = await authFetch(`/api/docs/${docId}/linked-items`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, itemType }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : "Failed to unlink item"
        );
      }
      return data as Doc;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.docs.all });
    },
  });
}

export function useDeleteDoc() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: string | { id: string; purge?: boolean }) => {
      const id = typeof input === "string" ? input : input.id;
      const purge = typeof input === "string" ? false : !!input.purge;
      const res = await authFetch(`/api/docs/${id}${purge ? "?purge=1" : ""}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete doc");
      }
      return { id, purged: purge };
    },
    onSuccess: ({ id }) => {
      removeDocFromListCache(queryClient, id);
      queryClient.invalidateQueries({ queryKey: queryKeys.docs.all });
    },
  });
}

export function useRestoreDoc() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await authFetch(`/api/docs/${id}/restore`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to restore doc");
      return data as Doc;
    },
    onSuccess: (data) => {
      patchDocInListCache(queryClient, data);
      queryClient.invalidateQueries({ queryKey: queryKeys.docs.all });
    },
  });
}

export function useToggleDocFavorite() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      documentId,
      favorited,
    }: {
      documentId: string;
      favorited: boolean;
    }) => {
      const res = await authFetch(`/api/docs/${documentId}/favorite`, {
        method: favorited ? "POST" : "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update favorite");
      return data as { favorited: boolean; documentId: string };
    },
    onMutate: async ({ documentId, favorited }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.docs.favorites() });
      const prev = queryClient.getQueryData<string[]>(queryKeys.docs.favorites());
      queryClient.setQueryData<string[]>(queryKeys.docs.favorites(), (ids) => {
        const set = new Set(ids || []);
        if (favorited) set.add(documentId);
        else set.delete(documentId);
        return Array.from(set);
      });
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(queryKeys.docs.favorites(), ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.docs.favorites() });
    },
  });
}

export function useTransferDocOwnership() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      docId,
      newOwnerId,
    }: {
      docId: string;
      newOwnerId: string;
    }) => {
      const res = await authFetch(`/api/docs/${docId}/transfer-ownership`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newOwnerId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : "Failed to transfer ownership"
        );
      }
      return data as Doc;
    },
    onSuccess: (data) => {
      patchDocInListCache(queryClient, data);
      queryClient.invalidateQueries({ queryKey: queryKeys.docs.all });
    },
  });
}

export function useVerifyDoc() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, password }: { id: string; password: string }) => {
      const res = await authFetch(`/api/docs/${id}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed");
      return data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.docs.detail(vars.id) });
    },
  });
}
