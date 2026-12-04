import { Project } from "@shared/api";
import {
  getEffectiveHealth,
  normalizeLifecycleStatus,
  parseDateOnly,
} from "@shared/projectHealth";

export type ProjectSort = "updated" | "due" | "name" | "progress";

/** Default list view hides archived projects. */
export type ProjectLifecycleFilter = "active" | "archived" | "all";

export interface ProjectListFilters {
  search: string;
  status: string;
  phase: string;
  priority: string;
  mine: boolean;
  overdue: boolean;
  lifecycle: ProjectLifecycleFilter;
  userId?: string;
}

export function projectHealth(project: Project): string {
  return getEffectiveHealth(project.computedHealth ?? project.health ?? project.status, project.healthOverride);
}

export function isProjectArchived(project: Project): boolean {
  return normalizeLifecycleStatus(project.lifecycleStatus) === "Archived";
}

export function isProjectOverdue(project: Project): boolean {
  if (!project.dueDate) return false;
  const lifecycle = normalizeLifecycleStatus(project.lifecycleStatus);
  if (lifecycle === "Completed" || lifecycle === "Archived") return false;
  const due = parseDateOnly(project.dueDate);
  if (!due) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  return due < today;
}

export function openTaskCount(project: Project): number {
  const total = project.stats?.total ?? 0;
  const completed = project.stats?.completed ?? 0;
  return Math.max(0, total - completed);
}

export function filterProjects(projects: Project[], filters: ProjectListFilters): Project[] {
  const q = filters.search.trim().toLowerCase();
  const lifecycleView = filters.lifecycle || "active";

  return projects.filter((project) => {
    const archived = isProjectArchived(project);
    if (lifecycleView === "active" && archived) return false;
    if (lifecycleView === "archived" && !archived) return false;

    if (q) {
      const haystack = `${project.title} ${project.description || ""}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    if (filters.status !== "all") {
      if (filters.status === "Completed") {
        if (normalizeLifecycleStatus(project.lifecycleStatus) !== "Completed") return false;
      } else if (projectHealth(project) !== filters.status) {
        return false;
      }
    }
    if (filters.phase !== "all" && project.phase !== filters.phase) return false;
    if (filters.priority !== "all" && project.priority !== filters.priority) return false;
    if (filters.mine && filters.userId) {
      const isMember = project.members?.includes(filters.userId);
      const isOwner = project.ownerId === filters.userId;
      if (!isMember && !isOwner) return false;
    }
    if (filters.overdue && !isProjectOverdue(project)) return false;
    return true;
  });
}

export function sortProjects(projects: Project[], sort: ProjectSort): Project[] {
  const copy = [...projects];

  copy.sort((a, b) => {
    switch (sort) {
      case "name":
        return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
      case "progress":
        return (b.progress ?? 0) - (a.progress ?? 0);
      case "due": {
        const aDue = parseDateOnly(a.dueDate);
        const bDue = parseDateOnly(b.dueDate);
        if (!aDue && !bDue) return 0;
        if (!aDue) return 1;
        if (!bDue) return -1;
        return aDue.getTime() - bDue.getTime();
      }
      case "updated":
      default: {
        const aTime = Date.parse(a.updatedAt || "") || 0;
        const bTime = Date.parse(b.updatedAt || "") || 0;
        return bTime - aTime;
      }
    }
  });

  return copy;
}

export function hasActiveProjectListFilters(filters: ProjectListFilters): boolean {
  return (
    filters.search.trim().length > 0 ||
    filters.status !== "all" ||
    filters.phase !== "all" ||
    filters.priority !== "all" ||
    filters.mine ||
    filters.overdue ||
    (filters.lifecycle && filters.lifecycle !== "active")
  );
}
