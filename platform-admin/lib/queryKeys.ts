/**
 * Central query key factory for platform admin TanStack Query.
 */
export const platformQueryKeys = {
  me: (userId?: string) =>
    ["platform", "me", userId].filter(Boolean) as readonly string[],
  overview: ["platform", "overview"] as const,
  orgs: (filters?: Record<string, any>) => ["platform", "orgs", filters ?? {}] as const,
  orgDetail: (orgId: string) => ["platform", "orgs", "detail", orgId] as const,
  orgMembers: (orgId: string) => ["platform", "orgs", "detail", orgId, "members"] as const,
  orgActivity: (orgId: string) => ["platform", "orgs", "detail", orgId, "activity"] as const,
  orgUserActivity: (orgId: string) =>
    ["platform", "orgs", "detail", orgId, "user-activity"] as const,
  orgInvoices: (orgId: string) => ["platform", "orgs", "detail", orgId, "invoices"] as const,
  activity: (filters?: Record<string, unknown>) =>
    ["platform", "activity", filters ?? {}] as const,
  supportStats: ["platform", "support", "stats"] as const,
  supportTickets: (filters?: object) =>
    ["platform", "support", "tickets", filters ?? {}] as const,
  supportTicket: (ticketId: string) =>
    ["platform", "support", "tickets", "detail", ticketId] as const,
  supportArticles: ["platform", "support", "articles"] as const,
} as const;
