import { MarketingPageLayout } from "@/components/marketing/MarketingPageLayout";

type ChangelogEntry = {
  date: string;
  title: string;
  items: string[];
};

/** Customer-visible product updates only — no internal ops or infra. */
const ENTRIES: ChangelogEntry[] = [
  {
    date: "July 2026",
    title: "Easier to start and find your work",
    items: [
      "New onboarding tour when you create a workspace — walkthrough of dashboard, tasks, and key modules.",
      "Global search (Cmd+K / Ctrl+K) — jump to tasks, documents, and people from anywhere in the app.",
      "Privacy Policy, Terms of Service, and Security pages — linked from signup and the site footer.",
      "Clearer signup and pricing paths from the marketing site.",
      "Account emails (verification, invites) now send from @kornest.com.",
    ],
  },
  {
    date: "June 2026",
    title: "Trials, plans, and billing",
    items: [
      "30-day Business trial when you sign up — try chat, docs, video meetings, leave, and recording with no card required.",
      "Upgrade to Team or Business from Settings → Billing (Stripe checkout).",
      "Per-seat limits by plan — Starter (5), Team (50), Business (200 members).",
      "When a trial ends without payment: read-only access for 7 days, then automatic move to the free Starter plan.",
    ],
  },
  {
    date: "Earlier",
    title: "Core workspace",
    items: [
      "Tasks, backlog, sprints, and projects for agile teams.",
      "Team chat, documents, and noticeboard (by plan).",
      "Video meetings and persistent rooms (by plan).",
      "Leave requests and approvals on Business.",
      "Organization invites, roles, and team management.",
    ],
  },
];

export default function Changelog() {
  return (
    <MarketingPageLayout
      eyebrow="Product"
      title="Changelog"
      intro="New features and improvements in Kornest — written for the teams using the product."
      lastUpdated="July 23, 2026"
    >
      <div className="space-y-10">
        {ENTRIES.map((entry) => (
          <article
            key={`${entry.date}-${entry.title}`}
            className="border-l-2 border-primary/30 pl-5"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {entry.date}
            </p>
            <h2 className="mt-1 text-lg font-semibold text-foreground">{entry.title}</h2>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground list-disc ml-4">
              {entry.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </MarketingPageLayout>
  );
}
