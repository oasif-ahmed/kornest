import { Check, CreditCard, Crown, RotateCcw, X } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { PlanCheckoutButton } from "../billing/PlanCheckoutButton";
import { BRAND_EMAIL } from "@shared/brand";

const FeatureItem = ({
  included,
  children,
  highlight = false,
}: {
  included: boolean;
  children: React.ReactNode;
  highlight?: boolean;
}) => (
  <li
    className={cn(
      "flex items-center gap-2.5 text-sm",
      included
        ? highlight
          ? "font-semibold text-foreground"
          : "text-muted-foreground"
        : "text-muted-foreground/40 line-through"
    )}
  >
    <span
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-lg",
        included ? "bg-emerald-500/10" : "bg-muted"
      )}
    >
      {included ? (
        <Check className="size-3.5 text-success" />
      ) : (
        <X className="size-3.5 text-muted-foreground/30" />
      )}
    </span>
    {children}
  </li>
);

const PricingCards = ({ isAnnual }: { isAnnual: boolean }) => {
  return (
    <section className="relative overflow-hidden bg-muted/20 py-12 md:py-16">
      <div className="pointer-events-none absolute left-1/4 top-1/4 size-96 rounded-lg bg-primary/5 blur-3xl" />
      <div className="pointer-events-none absolute bottom-1/4 right-1/4 size-96 rounded-lg bg-blue-500/5 blur-3xl" />

      <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
        <div className="mb-10 grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 xl:grid-cols-4">
          {/* Starter */}
          <article className="group relative flex flex-col overflow-hidden rounded-lg border border-border/40 bg-card/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_50px_rgba(15,23,42,0.1)]">
            <div className="h-1 w-full bg-gradient-to-r from-muted-foreground/20 to-transparent" />
            <div className="flex flex-1 flex-col justify-between p-8">
              <div>
                <h3 className="mb-1 text-lg font-bold text-foreground">Starter</h3>
                <p className="mb-6 text-sm text-muted-foreground">Free forever · up to 5 members</p>
                <div className="mb-4 flex items-baseline text-foreground">
                  <span className="text-4xl font-extrabold">$0</span>
                  <span className="ml-1 text-sm text-muted-foreground">/seat/mo</span>
                </div>
                <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
                  Task board, backlog, dashboard, and 3 open sprints free — complete the full Scrum loop.
                </p>
                <ul className="mb-8 space-y-3">
                  <FeatureItem included>Up to 5 team members</FeatureItem>
                  <FeatureItem included>500 MB storage</FeatureItem>
                  <FeatureItem included>Task board & backlog</FeatureItem>
                  <FeatureItem included highlight>3 open sprints free</FeatureItem>
                  <FeatureItem included={false}>Video meetings</FeatureItem>
                </ul>
              </div>
              <Link
                to="/signup"
                className="flex w-full items-center justify-center rounded-lg border border-border/60 py-2.5 text-sm font-bold text-foreground transition-all hover:-translate-y-0.5 hover:bg-muted"
              >
                Get started free
              </Link>
            </div>
          </article>

          {/* Team (Featured) */}
          <article className="group relative z-10 flex flex-col overflow-hidden rounded-lg border border-primary/40 bg-card shadow-[0_20px_60px_rgba(2,86,255,0.14)] before:pointer-events-none before:absolute before:inset-0 before:rounded-lg before:bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.14),transparent_55%)] md:scale-[1.02]">
            <div className="h-1 w-full bg-gradient-to-r from-primary/80 via-primary/40 to-transparent" />
            <div className="absolute right-4 top-5 z-10">
              <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary px-2.5 py-1 text-sm font-extrabold uppercase tracking-wider text-primary-foreground shadow-md shadow-primary/20">
                <Crown className="size-3" />
                Most popular
              </span>
            </div>
            <div className="relative flex flex-1 flex-col justify-between p-8">
              <div>
                <h3 className="mb-1 text-lg font-bold text-primary">Team</h3>
                <p className="mb-6 text-sm text-muted-foreground">
                  per member / mo · {isAnnual ? "billed annually" : "billed monthly"}
                </p>
                <div className="mb-4 flex items-baseline text-foreground">
                  <span className="text-4xl font-extrabold">${isAnnual ? "8" : "10"}</span>
                  <span className="ml-1 text-sm text-muted-foreground">/seat/mo</span>
                </div>
                <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
                  Full sprints, chat, docs, noticeboard, reports, and video meetings.
                </p>
                <ul className="mb-8 space-y-3">
                  <FeatureItem included>Up to 50 team members</FeatureItem>
                  <FeatureItem included>10 GB storage</FeatureItem>
                  <FeatureItem included highlight>Sprints with completion</FeatureItem>
                  <FeatureItem included>Chat, docs & noticeboard</FeatureItem>
                  <FeatureItem included>Meetings · 500 min/mo · up to 3 scheduled</FeatureItem>
                </ul>
              </div>
              <PlanCheckoutButton
                plan="team"
                interval={isAnnual ? "annual" : "monthly"}
                label="Upgrade to Team"
                variant="primary"
                className="!h-auto rounded-lg py-2.5 text-sm font-bold shadow-md shadow-primary/15 transition-all hover:-translate-y-0.5"
              />
            </div>
          </article>

          {/* Business */}
          <article className="group relative flex flex-col overflow-hidden rounded-lg border border-border/40 bg-card/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-violet-500/30 hover:shadow-[0_20px_50px_rgba(15,23,42,0.1)]">
            <div className="h-1 w-full bg-gradient-to-r from-violet-500/60 via-violet-500/20 to-transparent" />
            <div className="flex flex-1 flex-col justify-between p-8">
              <div>
                <h3 className="mb-1 text-lg font-bold text-foreground">Business</h3>
                <p className="mb-6 text-sm text-muted-foreground">
                  per member / mo · {isAnnual ? "billed annually" : "billed monthly"}
                </p>
                <div className="mb-4 flex items-baseline text-foreground">
                  <span className="text-4xl font-extrabold">${isAnnual ? "16" : "20"}</span>
                  <span className="ml-1 text-sm text-muted-foreground">/seat/mo</span>
                </div>
                <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
                  Leave management, meeting recording, and more video capacity.
                </p>
                <ul className="mb-8 space-y-3">
                  <FeatureItem included>Up to 200 team members</FeatureItem>
                  <FeatureItem included>50 GB storage</FeatureItem>
                  <FeatureItem included highlight>Leave management</FeatureItem>
                  <FeatureItem included>Meeting recording</FeatureItem>
                  <FeatureItem included>Meetings · 2,000 min/mo · up to 10 scheduled</FeatureItem>
                </ul>
              </div>
              <PlanCheckoutButton
                plan="business"
                interval={isAnnual ? "annual" : "monthly"}
                label="Upgrade to Business"
                variant="outline"
                className="!h-auto rounded-lg border border-border/60 py-2.5 text-sm font-bold text-foreground transition-all hover:-translate-y-0.5 hover:!bg-muted !bg-transparent"
              />
            </div>
          </article>

          {/* Enterprise */}
          <article className="group relative flex flex-col overflow-hidden rounded-lg border border-border/40 bg-card/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_50px_rgba(15,23,42,0.1)]">
            <div className="h-1 w-full bg-gradient-to-r from-muted-foreground/20 to-transparent" />
            <div className="flex flex-1 flex-col justify-between p-8">
              <div>
                <h3 className="mb-1 text-lg font-bold text-foreground">Enterprise</h3>
                <p className="mb-6 text-sm text-muted-foreground">Custom pricing for large organizations</p>
                <div className="mb-4 flex items-baseline text-foreground">
                  <span className="text-4xl font-extrabold">Custom</span>
                </div>
                <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
                  Higher limits, dedicated support, and annual invoicing.
                </p>
                <ul className="mb-8 space-y-3">
                  <FeatureItem included>500+ team members</FeatureItem>
                  <FeatureItem included>100 GB+ storage</FeatureItem>
                  <FeatureItem included>Meetings · 10,000 min/mo · up to 50 scheduled</FeatureItem>
                  <FeatureItem included>Annual invoice billing</FeatureItem>
                  <FeatureItem included>Dedicated support</FeatureItem>
                </ul>
              </div>
              <a
                href={`mailto:${BRAND_EMAIL.sales}`}
                className="flex w-full items-center justify-center rounded-lg border border-border/60 py-2.5 text-sm font-bold text-foreground transition-all hover:-translate-y-0.5 hover:bg-muted"
              >
                Talk to sales
              </a>
            </div>
          </article>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 text-sm font-semibold text-muted-foreground md:gap-8">
          <div className="flex items-center gap-2 rounded-lg border border-border/30 bg-card/40 px-3 py-1.5 backdrop-blur-sm">
            <CreditCard className="size-4 text-muted-foreground" /> No credit card to start
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-border/30 bg-card/40 px-3 py-1.5 backdrop-blur-sm">
            <RotateCcw className="size-4 text-muted-foreground" /> Cancel anytime
          </div>
        </div>
      </div>
    </section>
  );
};

export default PricingCards;
