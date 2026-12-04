/** Named board/backlog filters in localStorage (AGILE-P2-006). */

export type SavedTaskFilter = {
  id: string;
  name: string;
  searchQuery?: string;
  selectedAssignees?: string[];
  selectedType?: string | null;
  selectedEpic?: string | null;
  selectedLabelIds?: string[];
  onlyMyIssues?: boolean;
  recentlyUpdated?: boolean;
};

function storageKey(orgId: string) {
  return `kornest.taskFilters.${orgId}`;
}

export function loadSavedFilters(orgId: string | undefined): SavedTaskFilter[] {
  if (!orgId || typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(storageKey(orgId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSavedFilters(orgId: string | undefined, filters: SavedTaskFilter[]) {
  if (!orgId || typeof window === "undefined") return;
  localStorage.setItem(storageKey(orgId), JSON.stringify(filters.slice(0, 20)));
}

export function upsertSavedFilter(orgId: string | undefined, filter: SavedTaskFilter) {
  const list = loadSavedFilters(orgId).filter((f) => f.id !== filter.id);
  list.unshift(filter);
  saveSavedFilters(orgId, list);
  return list;
}

export function deleteSavedFilter(orgId: string | undefined, id: string) {
  const list = loadSavedFilters(orgId).filter((f) => f.id !== id);
  saveSavedFilters(orgId, list);
  return list;
}
