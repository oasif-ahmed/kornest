/** Shared Task / Sprint API shapes (AGILE-P1-012). */

export type TaskStatus = "todo" | "in-progress" | "review" | "done";
export type TaskPriority = "low" | "medium" | "high";
export type TaskType = "epic" | "story" | "task" | "bug" | "sub-task";
export type SprintStatus = "PLANNED" | "ACTIVE" | "COMPLETED";

export interface TaskSubmission {
  content?: string;
  attachments?: { type: "image" | "video" | "file" | "doc"; url: string; name?: string }[];
  submittedAt?: string;
  submittedBy?: string;
  submittedById?: string;
}

export interface TaskDto {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  type: TaskType;
  assignees?: string[];
  isBlocked?: boolean;
  blockedBy?: string[];
  labels?: string[];
  dueDate?: string;
  sprintId?: string | null;
  projectId?: string | null;
  teamId?: string | null;
  parentId?: string | null;
  backlogRank?: number;
  sprintRank?: number;
  position?: number;
  attachments?: { type: "image" | "video" | "file" | "doc"; url: string; name?: string }[];
  commentsCount?: number;
  submissions?: TaskSubmission[];
  /** Create/update payload helper — not always persisted as a top-level field */
  submission?: TaskSubmission;
  customFields?: Record<string, string | number | boolean | null>;
  createdAt?: string;
  updatedAt?: string;
}

export interface SprintDto {
  id: string;
  name: string;
  goal?: string;
  startDate?: string;
  endDate?: string;
  status: SprintStatus;
  organizationId?: string;
  projectId?: string | null;
  /** Multi-project / portfolio sprint membership (AGILE-P3-005). */
  projectIds?: string[];
  capacityTasks?: number | null;
  retrospective?: string;
  createdAt?: string;
  updatedAt?: string;
  metrics?: {
    committedTasks?: number;
    completedTasks?: number;
    carryOverCount?: number;
    carryOverTasks?: number;
    completedAt?: string;
  } | null;
}

export interface TaskListPage {
  tasks: TaskDto[];
  nextCursor: string | null;
  hasMore: boolean;
}
