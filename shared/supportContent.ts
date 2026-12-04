/**
 * Static Support Center help content (not DB seed data).
 * Served by GET /api/support/articles and used by the client UI.
 */

import type { SupportArticle, SupportCategory, SupportCategoryId } from "./support";

export const SUPPORT_CATEGORIES: SupportCategory[] = [
  {
    id: "account",
    label: "Account & access",
    description: "Profile, invites, roles, and login",
  },
  {
    id: "billing",
    label: "Billing & plans",
    description: "Subscriptions, invoices, and upgrades",
  },
  {
    id: "api",
    label: "API & integrations",
    description: "Keys, webhooks, and developer access",
  },
  {
    id: "security",
    label: "Security",
    description: "Passwords, sessions, and privacy",
  },
  {
    id: "workspace",
    label: "Workspace",
    description: "Projects, tasks, teams, and docs",
  },
  {
    id: "other",
    label: "Something else",
    description: "Anything that doesn’t fit above",
  },
];

export const FAQ_FILTER_CATEGORIES: { id: SupportCategoryId | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "account", label: "Account" },
  { id: "billing", label: "Billing" },
  { id: "api", label: "API" },
  { id: "security", label: "Security" },
];

export const POPULAR_TOPICS: { label: string; categoryId: SupportCategoryId; query: string }[] = [
  { label: "Billing setup", categoryId: "billing", query: "billing" },
  { label: "API keys", categoryId: "api", query: "API key" },
  { label: "Reset password", categoryId: "security", query: "password" },
  { label: "Invite team", categoryId: "account", query: "invite" },
];

export const SUPPORT_ARTICLES: SupportArticle[] = [
  {
    id: "invite-teammates",
    categoryId: "account",
    title: "How do I invite team members?",
    summary:
      "Open Teams, click Invite, and enter their email. They’ll receive a link to join your organization. Pending invites can be resent or cancelled from the same page.",
  },
  {
    id: "find-api-key",
    categoryId: "api",
    title: "Where can I find my API key?",
    summary:
      "Go to Settings → Integrations to view and rotate API keys. Treat keys like passwords — never commit them to source control or share them in chat.",
  },
  {
    id: "billing-setup",
    categoryId: "billing",
    title: "How do I set up billing and change my plan?",
    summary:
      "Open Settings → Billing (or Plan & usage in the sidebar) to view seats, storage, invoices, and upgrade options. Changes apply to your whole organization.",
  },
  {
    id: "reset-password",
    categoryId: "security",
    title: "How do I reset my password?",
    summary:
      "Use Forgot password on the login screen, or update your password from Settings → Security while signed in. Active sessions can be reviewed on the same tab.",
  },
  {
    id: "webhook-delays",
    categoryId: "api",
    title: "Why are my webhook payloads delayed?",
    summary:
      "Webhook delivery can lag during retries or rate limits. Check Integrations for delivery logs, confirm your endpoint returns 2xx quickly, and verify the signing secret.",
  },
  {
    id: "account-access",
    categoryId: "account",
    title: "I can’t access my organization — what should I do?",
    summary:
      "Confirm you’re signed in with the correct email, then ask an org admin to re-invite you. If you were removed, only an owner or admin can restore access.",
  },
  {
    id: "security-2fa",
    categoryId: "security",
    title: "How do I secure my account?",
    summary:
      "Use a strong unique password, review active sessions in Settings → Security, and avoid sharing login links. Contact support if you notice unfamiliar activity.",
  },
  {
    id: "organize-work",
    categoryId: "workspace",
    title: "How do I organize projects and the board?",
    summary:
      "Create projects from Projects, move work on the Board, and use Backlog for unscheduled items. Assign teammates so work stays visible across the workspace.",
  },
];
