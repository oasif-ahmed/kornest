/**
 * Central query key factory for TanStack Query.
 * Use these keys in useQuery/useMutation queryKey and invalidateQueries.
 */
export const queryKeys = {
  auth: {
    me: ["auth", "me"] as const,
  },
  team: {
    all: ["team"] as const,
    members: (userId?: string) => [...queryKeys.team.all, "members", userId].filter(Boolean) as readonly string[],
    invites: (userId?: string) => [...queryKeys.team.all, "invites", userId].filter(Boolean) as readonly string[],
  },
  tasks: {
    all: ["tasks"] as const,
    list: (sub?: string) => sub ? [...queryKeys.tasks.all, "list", sub] : [...queryKeys.tasks.all, "list"],
    detail: (id: string) => [...queryKeys.tasks.all, "detail", id] as const,
  },
  sprints: {
    all: ["sprints"] as const,
    list: (sub?: string) => sub ? [...queryKeys.sprints.all, "list", sub] : [...queryKeys.sprints.all, "list"],
    detail: (id: string) => [...queryKeys.sprints.all, "detail", id] as const,
  },
  labels: {
    all: ["labels"] as const,
    list: () => [...queryKeys.labels.all, "list"] as const,
  },
  orgSettings: {
    all: ["org-settings"] as const,
    agile: () => [...queryKeys.orgSettings.all, "agile"] as const,
  },
  orgActivity: {
    all: ["org-activity"] as const,
    list: (page: number, limit: number, action: string) =>
      [...queryKeys.orgActivity.all, "list", page, limit, action] as const,
  },
  customFields: {
    all: ["custom-fields"] as const,
    list: () => [...queryKeys.customFields.all, "list"] as const,
  },
  docs: {
    all: ["docs"] as const,
    list: (params?: {
      linkedTo?: string;
      linkedType?: string;
      includeDeleted?: boolean;
    }) => [...queryKeys.docs.all, "list", params ?? {}] as const,
    detail: (id: string) => [...queryKeys.docs.all, "detail", id] as const,
    favorites: () => [...queryKeys.docs.all, "favorites"] as const,
  },
  notices: {
    all: ["notices"] as const,
    channels: () => [...queryKeys.notices.all, "channels"] as const,
    list: (
      channelId?: string,
      view?: string,
      audience?: string,
      teamId?: string,
      limit?: number,
      mode?: string,
      noticeType?: string
    ) =>
      [...queryKeys.notices.all, "list", channelId, view, audience, teamId, limit, mode, noticeType] as const,
    stats: (channelId?: string | null) =>
      [...queryKeys.notices.all, "stats", channelId || "all"] as const,
    comments: (noticeId: string) => [...queryKeys.notices.all, "comments", noticeId] as const,
    receipts: (noticeId: string) => [...queryKeys.notices.all, "receipts", noticeId] as const,
    detail: (id: string) => [...queryKeys.notices.all, "detail", id] as const,
    search: (q: string) => [...queryKeys.notices.all, "search", q] as const,
    audit: (noticeId: string) => [...queryKeys.notices.all, "audit", noticeId] as const,
  },
  billing: {
    plan: (userId?: string) => ["billing", "plan", userId].filter(Boolean) as readonly string[],
    invoices: (userId?: string) => ["billing", "invoices", userId].filter(Boolean) as readonly string[],
  },
  leave: {
    all: ["leave"] as const,
    balance: (userId?: string) => [...queryKeys.leave.all, "balance", userId].filter(Boolean) as readonly string[],
    requests: (userId?: string) => [...queryKeys.leave.all, "requests", userId].filter(Boolean) as readonly string[],
    stats: () => [...queryKeys.leave.all, "stats"] as const,
    policies: () => [...queryKeys.leave.all, "policies"] as const,
    conflicts: (start?: string, end?: string) => [...queryKeys.leave.all, "conflicts", start, end].filter(Boolean) as readonly string[],
    holidays: (year?: number) => [...queryKeys.leave.all, "holidays", year].filter((v) => v !== undefined) as readonly string[],
    balances: (userId?: string) => [...queryKeys.leave.all, "balances", userId].filter(Boolean) as readonly string[],
    assignments: (userId?: string) => [...queryKeys.leave.all, "assignments", userId].filter(Boolean) as readonly string[],
    approvalPreview: (leaveType?: string) => [...queryKeys.leave.all, "approval-preview", leaveType].filter(Boolean) as readonly string[],
    managerMeta: (userId?: string) => [...queryKeys.leave.all, "manager-meta", userId].filter(Boolean) as readonly string[],
    delegation: (userId?: string) => [...queryKeys.leave.all, "delegation", userId].filter(Boolean) as readonly string[],
    reports: (userId?: string) => [...queryKeys.leave.all, "reports", userId].filter(Boolean) as readonly string[],
  },
  chat: {
    all: ["chat"] as const,
    unreadCount: (userId?: string) =>
      [...queryKeys.chat.all, "unread-count", userId].filter(Boolean) as readonly string[],
  },
  onboarding: {
    all: ["onboarding"] as const,
    state: (userId?: string) =>
      [...queryKeys.onboarding.all, "state", userId].filter(Boolean) as readonly string[],
  },
  support: {
    all: ["support"] as const,
    articles: () => [...queryKeys.support.all, "articles"] as const,
    status: () => [...queryKeys.support.all, "status"] as const,
    tickets: () => [...queryKeys.support.all, "tickets"] as const,
    ticket: (id: string) => [...queryKeys.support.all, "ticket", id] as const,
  },
} as const;

