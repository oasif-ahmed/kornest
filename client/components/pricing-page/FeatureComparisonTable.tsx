import { Check, HelpCircle, X } from "lucide-react";

const CellIcon = ({ value }: { value: boolean | string }) => {
  if (typeof value === "string") {
    return <span className="text-sm font-medium text-muted-foreground">{value}</span>;
  }
  return value ? (
    <span className="flex size-6 items-center justify-center rounded-lg bg-emerald-500/10">
      <Check className="size-3.5 text-success" />
    </span>
  ) : (
    <span className="flex size-6 items-center justify-center rounded-lg bg-muted">
      <X className="size-3.5 text-muted-foreground/30" />
    </span>
  );
};

type FeatureRow = {
  name: string;
  starter: boolean | string;
  team: boolean | string;
  business: boolean | string;
  enterprise: boolean | string;
};

type FeatureSection = {
  title: string;
  rows: FeatureRow[];
};

/** Limits and modules from `server/constants/plans.ts` + `client/lib/planFeatures.ts`. */
const sections: FeatureSection[] = [
  {
    title: "Workspace limits",
    rows: [
      { name: "Team members", starter: "5", team: "50", business: "200", enterprise: "500+" },
      { name: "Storage", starter: "500 MB", team: "10 GB", business: "50 GB", enterprise: "100 GB" },
    ],
  },
  {
    title: "Tasks & planning",
    rows: [
      { name: "Dashboard", starter: true, team: true, business: true, enterprise: true },
      { name: "Task board", starter: true, team: true, business: true, enterprise: true },
      { name: "Backlog", starter: true, team: true, business: true, enterprise: true },
      { name: "Projects (optional tags)", starter: true, team: true, business: true, enterprise: true },
      { name: "Active sprints", starter: "1", team: "Up to 50", business: "Up to 50", enterprise: "Up to 50" },
      { name: "Complete sprints", starter: false, team: true, business: true, enterprise: true },
      { name: "Reports", starter: false, team: true, business: true, enterprise: true },
    ],
  },
  {
    title: "Collaboration",
    rows: [
      { name: "Team chat", starter: false, team: true, business: true, enterprise: true },
      { name: "Docs", starter: false, team: true, business: true, enterprise: true },
      { name: "Noticeboard", starter: false, team: true, business: true, enterprise: true },
      { name: "Teams", starter: false, team: true, business: true, enterprise: true },
      { name: "Video meetings (scheduled)", starter: false, team: "3", business: "10", enterprise: "50" },
      { name: "Video minutes / month", starter: "—", team: "500", business: "2,000", enterprise: "10,000" },
      { name: "Participants per video session", starter: "—", team: "10", business: "25", enterprise: "50" },
    ],
  },
  {
    title: "HR & advanced",
    rows: [
      { name: "Leave management", starter: false, team: false, business: true, enterprise: true },
      { name: "Meeting recording", starter: false, team: false, business: true, enterprise: true },
    ],
  },
];

const FeatureComparisonTable = () => {
  return (
    <section className="relative overflow-hidden bg-background py-12 md:py-16">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:14px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]" />

      <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
        <div className="mb-10 text-center md:mb-12">
          <div className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold uppercase tracking-wider text-primary">
            <HelpCircle className="size-3.5" />
            Compare plans
          </div>
          <h2 className="mb-4 text-3xl font-bold leading-tight tracking-tight text-foreground md:text-4xl">
            See what&apos;s included
          </h2>
          <p className="mx-auto max-w-2xl text-base leading-relaxed text-muted-foreground">
            Limits and features below match what each plan includes. Enterprise limits are flexible — contact sales for custom needs.
          </p>
        </div>

        <div className="overflow-hidden overflow-x-auto rounded-lg border border-border/40 bg-card shadow-[0_1px_3px_rgba(15,23,42,0.02)]">
          <div className="min-w-[800px]">
            <div className="grid grid-cols-[2.2fr_1fr_1fr_1fr_1fr] border-b border-border/40 bg-muted/50">
              <div className="p-4 text-left text-sm font-semibold text-muted-foreground md:p-5">Feature</div>
              <div className="p-4 text-center text-sm font-bold text-foreground md:p-5">Starter</div>
              <div className="p-4 text-center text-sm font-bold text-primary bg-primary/5 md:p-5">Team</div>
              <div className="p-4 text-center text-sm font-bold text-foreground md:p-5">Business</div>
              <div className="p-4 text-center text-sm font-bold text-foreground md:p-5">Enterprise</div>
            </div>

            {sections.map((section) => (
              <div key={section.title}>
                <div className="grid grid-cols-[2.2fr_1fr_1fr_1fr_1fr] border-t border-border/40 bg-muted/30">
                  <div className="col-span-5 p-3 text-sm font-bold uppercase tracking-wider text-muted-foreground md:px-5">
                    {section.title}
                  </div>
                </div>
                {section.rows.map((row) => (
                  <div
                    key={row.name}
                    className="grid grid-cols-[2.2fr_1fr_1fr_1fr_1fr] border-t border-border/30 transition-colors hover:bg-muted/20"
                  >
                    <div className="flex items-center p-3 text-sm text-foreground md:px-5 md:py-4">{row.name}</div>
                    <div className="flex items-center justify-center p-3 md:py-4">
                      <CellIcon value={row.starter} />
                    </div>
                    <div className="flex items-center justify-center bg-primary/5 p-3 md:py-4">
                      <CellIcon value={row.team} />
                    </div>
                    <div className="flex items-center justify-center p-3 md:py-4">
                      <CellIcon value={row.business} />
                    </div>
                    <div className="flex items-center justify-center p-3 md:py-4">
                      <CellIcon value={row.enterprise} />
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default FeatureComparisonTable;
