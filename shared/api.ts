/**
 * Shared code between client and server
 * Useful to share types between client and server
 * and/or small pure JS functions that can be used on both client and server
 */

/**
 * Example response type for /api/demo
 */
export interface DemoResponse {
  message: string;
}

export type TeamMemberRole = "admin" | "lead" | "member" | "viewer";

export interface TeamMemberUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatarUrl?: string;
  status?: string;
  orgRole?: "owner" | "admin" | "member";
  teamRole: TeamMemberRole;
  joinedAt: string;
}

export interface TeamAttachmentShared {
  url: string;
  filename: string;
  mimeType?: string;
  size?: number;
  fileId?: string;
}

export interface Team {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  organizationId: string;
  /** User IDs on list responses; populated member records on detail responses */
  members: string[] | TeamMemberUser[];
  memberCount?: number;
  attachments?: TeamAttachmentShared[];
  createdAt: string;
  updatedAt: string;
}

/** Normalize list vs detail team.members shapes to user IDs. */
export function getTeamMemberIds(members: Team["members"] | undefined): string[] {
  if (!members?.length) return [];
  return members.map((member) => (typeof member === "string" ? member : member.id));
}

export function teamIncludesMember(members: Team["members"] | undefined, userId: string): boolean {
  return getTeamMemberIds(members).includes(userId);
}

export interface TeamCreateRequest {
  name: string;
  description?: string;
  icon?: string;
  color?: string;
}

export interface TeamUpdateRequest {
  name?: string;
  description?: string;
  icon?: string;
  color?: string;
  memberIds?: string[];
  attachments?: TeamAttachmentShared[];
}

export interface Milestone {
  id: string;
  title: string;
  description?: string;
  date: string;
  completed: boolean;
  active?: boolean;
  assignee?: string; // User ID
}

export interface MilestoneCreateRequest {
  title: string;
  description?: string;
  date: string;
  assigneeId?: string;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  /** Effective health shown in UI (computed or overridden). */
  health: string;
  computedHealth: string;
  healthOverride?: string | null;
  healthOverrideReason?: string | null;
  lifecycleStatus: string;
  archivedAt?: string | null;
  /** @deprecated Use `health` — kept for backward compatibility */
  status: string;
  /** Derived in API responses — not stored in DB */
  statusColor: string;
  progress: number;
  dueDate?: string;
  portfolio: string;
  phase: string;
  priority: string;
  effort: string;
  ownerId?: string | null;
  members: string[];
  memberRoles?: { userId: string; role: "lead" | "contributor" | "viewer" }[];
  settings?: {
    sprintVisibility?: "org" | "members";
  };
  organizationId: string;
  /** Owning squad — required on new creates; optional on legacy records. */
  primaryTeamId?: string | null;
  stats: {
    total: number;
    completed: number;
    inProgress: number;
    todo: number;
  };
  milestones: Milestone[];
  createdAt: string;
  updatedAt: string;
}

export interface ProjectCreateRequest {
  title: string;
  description?: string;
  lifecycleStatus?: string;
  portfolio?: string;
  phase?: string;
  priority?: string;
  effort?: string;
  dueDate?: string;
  members?: string[];
  primaryTeamId: string;
}

export interface ProjectUpdateRequest extends Partial<Omit<ProjectCreateRequest, "primaryTeamId">> {
  healthOverride?: string | null;
  healthOverrideReason?: string | null;
  ownerId?: string | null;
  members?: string[];
  primaryTeamId?: string | null;
}

export type NoticeChannelType = "organization" | "department";

export interface NoticeChannelShared {
  id: string;
  name: string;
  slug: string;
  type: NoticeChannelType;
  description?: string;
  organizationId: string;
  teamId?: string;
  publishers: string[];
  quickResources: {
    label: string;
    url: string;
    icon: string;
  }[];
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export type NoticeType =
  | "general"
  | "hr"
  | "policy"
  | "emergency"
  | "event"
  | "recognition"
  | "compliance"
  | "maintenance";

export interface NoticeAttachmentShared {
  url: string;
  filename: string;
  mimeType?: string;
  size?: number;
  fileId?: string;
}

export interface NoticeShared {
  id: string;
  title: string;
  content: string;
  contentFormat?: "plain" | "html";
  noticeType?: NoticeType;
  channelId: string;
  organizationId: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl?: string;
  priority: "normal" | "urgent";
  status: "draft" | "scheduled" | "published" | "archived";
  isPinned: boolean;
  actionRequired: boolean;
  actionLabel: string;
  actionUrl?: string;
  tags: string[];
  attachments?: NoticeAttachmentShared[];
  sendAckReminders?: boolean;
  audience: "all_staff" | "full_time" | "team" | "custom";
  audienceTeamIds: string[];
  expiresAt?: string;
  publishedAt: string;
  seenBy: string[];
  acknowledgedBy: string[];
  seenCount?: number;
  acknowledgedCount?: number;
  commentCount?: number;
  hasRead?: boolean;
  hasAcknowledged?: boolean;
  pendingAcknowledgment?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NoticeListResponse {
  notices: NoticeShared[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface NoticeReceiptRow {
  userId: string;
  name: string;
  email: string;
  hasRead: boolean;
  hasAcknowledged: boolean;
  readAt: string | null;
  ackAt: string | null;
  status: "acknowledged" | "read" | "pending";
}

export interface NoticeCommentShared {
  id: string;
  noticeId: string;
  organizationId: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl?: string;
  authorRole: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoticeAuditEntryShared {
  id: string;
  noticeId: string;
  actorId: string;
  actorName?: string;
  action: string;
  meta?: Record<string, unknown>;
  createdAt: string;
}

export interface NoticeCreateRequest {
  title: string;
  content: string;
  contentFormat?: "plain" | "html";
  noticeType?: NoticeType;
  channelId: string;
  priority?: "normal" | "urgent";
  status?: "draft" | "scheduled" | "published" | "archived";
  isPinned?: boolean;
  actionRequired?: boolean;
  actionLabel?: string;
  actionUrl?: string;
  tags?: string[];
  attachments?: NoticeAttachmentShared[];
  audience?: "all_staff" | "full_time" | "team" | "custom";
  audienceTeamIds?: string[];
  expiresAt?: string;
  publishedAt?: string;
  sendEmailNotification?: boolean;
  sendAckReminders?: boolean;
}

export interface NoticeChannelCreateRequest {
  name: string;
  type: NoticeChannelType;
  description?: string;
  teamId?: string;
  publishers?: string[];
}

export interface NoticeChannelUpdateRequest {
  name?: string;
  description?: string;
  type?: NoticeChannelType;
  publishers?: string[];
  quickResources?: {
    label: string;
    url: string;
    icon: string;
  }[];
}

export interface LeaveRequestShared {
  id: string;
  userId: string;
  user?: {
    firstName: string;
    lastName: string;
    avatarUrl?: string;
    title?: string;
    department?: string;
  };
  leaveType: "annual" | "sick" | "casual" | "parental";
  startDate: string;
  endDate: string;
  totalDays: number;
  halfDay: boolean;
  halfDayPeriod?: "am" | "pm";
  reason: string;
  status: "pending" | "approved" | "rejected" | "cancelled" | "draft";
  handoverTo?: string;
  handoverUser?: {
    firstName: string;
    lastName: string;
  };
  supportingDocumentUrl?: string;
  approvedBy?: string;
  approvalFlow: {
    userId: string;
    userName?: string;
    avatarUrl?: string;
    role: "manager" | "hr";
    status: "done" | "pending" | "waiting";
    updatedAt?: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface LeaveBalanceShared {
  userId: string;
  annualTotal: number;
  annualUsed: number;
  sickTotal: number;
  sickUsed: number;
  casualTotal: number;
  casualUsed: number;
  parentalTotal: number;
  parentalUsed: number;
}

