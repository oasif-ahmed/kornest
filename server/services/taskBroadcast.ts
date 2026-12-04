import { emitToOrgRoom } from "./socketEmitter";

function orgIdString(organizationId: string | { toString(): string } | null | undefined): string | null {
  if (organizationId == null) return null;
  const id = typeof organizationId === "string" ? organizationId.trim() : organizationId.toString().trim();
  return id || null;
}

/** Notify org members that task data changed (board / backlog refetch). */
export function broadcastTaskUpdated(
  organizationId: string | { toString(): string } | null | undefined
) {
  const id = orgIdString(organizationId);
  if (!id) return;
  emitToOrgRoom(id, "task-updated", { at: Date.now() });
}

/** Notify org members that sprint data changed (and often tasks). */
export function broadcastSprintUpdated(
  organizationId: string | { toString(): string } | null | undefined
) {
  const id = orgIdString(organizationId);
  if (!id) return;
  emitToOrgRoom(id, "sprint-updated", { at: Date.now() });
}
