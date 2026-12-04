import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";

export type CustomFieldType = "text" | "number" | "select" | "date";

export interface CustomFieldDto {
  id: string;
  key: string;
  name: string;
  type: CustomFieldType;
  options: string[];
  appliesTo: string[];
  organizationId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export function useCustomFields() {
  return useQuery({
    queryKey: queryKeys.customFields.list(),
    queryFn: async (): Promise<CustomFieldDto[]> => {
      const res = await authFetch("/api/custom-fields");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch custom fields");
      return data.fields ?? [];
    },
  });
}

export function useCreateCustomField() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      key: string;
      name: string;
      type?: CustomFieldType;
      options?: string[];
      appliesTo?: string[];
    }) => {
      const res = await authFetch("/api/custom-fields", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create custom field");
      return data as CustomFieldDto;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customFields.all });
    },
  });
}

export function useDeleteCustomField() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await authFetch(`/api/custom-fields/${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to delete custom field");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customFields.all });
    },
  });
}
