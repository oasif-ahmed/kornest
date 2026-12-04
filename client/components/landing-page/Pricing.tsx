import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Building2, Check, Crown, Rocket, Sparkles, X, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { BRAND_EMAIL } from "@shared/brand";
import type { LucideIcon } from "lucide-react";

type PlanTier = "starter" | "team" | "business";

interface PlanFeature {
  text: string;
  included: boolean;
  bold?: boolean;
}

interface PlanConfig {
  tier: PlanTier;
  name: string;
  subtitle: string;
  icon: LucideIcon;
  price: (annual: boolean) => string;
  suffix: string;
  badge?: string;
  features: PlanFeature[];
  cta: string;
  highlighted?: boolean;
}

const PLANS: PlanConfig[] = [
  {
    tier: "starter",
    name: "Starter",
    subtitle: "Free forever for small teams getting started.",
    icon: Rocket,
    price: () => "$0",
    suffix: "/seat/mo",
    features: [
      { text: "5 Active Sprints / mo", included: true },
      { text: "100 MB Workspace storage", included: true },
      { text: "No Custom Fields", included: false },
    ],
    cta: "Get Started",
  },
  {
    tier: "team",
    name: "Team",
    subtitle: "Full collaboration stack for growing product teams.",
    icon: Zap,
    price: (annual) => `$${annual ? "8" : "10"}`,
    suffix: "/seat/mo",
    badge: "Most Popular",
    highlighted: true,
    features: [
      { text: "Unlimited Sprints & Backlogs", included: true, bold: true },
      { text: "500 Video mins/mo", included: true },
      { text: "10 GB Collaborative storage", included: true },
    ],
    cta: "Start 30-Day Trial",
  },
  {
    tier: "business",
    name: "Business",
    subtitle: "HR, compliance, and scale for larger orgs.",
    icon: Building2,
    price: (annual) => `$${annual ? "16" : "20"}`,
    suffix: "/seat/mo",
    features: [
      { text: "Everything in Team", included: true },
      { text: "2,000 Video mins/mo", included: true, bold: true },
      { text: "HR Leave approval pipelines", included: true },
    ],
    cta: "Choose Business",
  },
];

const TIER_STYLES: Record<
  PlanTier,
  { accent: string; icon: string; glow: string; ring: string }
> = {
  starter: {
    accent: "from-muted-foreground/20 to-transparent",
    icon: "bg-muted text-muted-foreground border-border/40",
    glow: "",
    ring: "hover:border-border/60",
  },
  team: {
    accent: "from-primary/80 via-primary/40 to-transparent",
    icon: "bg-primary text-primary-foreground border-primary/30 shadow-lg shadow-primary/25",
    glow: "before:absolute before:inset-0 before:rounded-lg before:bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.14),transparent_55%)] before:pointer-events-none",
    ring: "border-primary/40 shadow-[0_20px_60px_rgba(2,86,255,0.14)]",
  },
  business: {
    accent: "from-violet-500/60 via-violet-500/20 to-transparent",
    icon: "bg-violet-500/10 text-violet-600 border-violet-500/20",
    glow: "",
    ring: "hover:border-violet-500/30",
  },
};

function PlanCard({ plan, isAnnual }: { plan: PlanConfig; isAnnual: boolean }) {
  const styles = TIER_STYLES[plan.tier];
  const Icon = plan.icon;
  const price = plan.price(isAnnual);

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-lg border bg-card/90 backdrop-blur-sm transition-all duration-500",
        plan.highlighted
          ? cn("z-10 md:scale-[1.02]", styles.ring, styles.glow)
          : cn("border-border/40 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:-translate-y-1 hover:shadow-[0_20px_50px_rgba(15,23,42,0.1)]", styles.ring)
      )}
    >
      <div className={cn("h-1 w-full bg-gradient-to-r", styles.accent)} />

      {plan.badge && (
        <div className="absolute right-4 top-5 z-10">
          <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary px-2.5 py-1 text-sm font-extrabold uppercase tracking-wider text-primary-foreground shadow-md shadow-primary/20">
            <Crown className="size-3" />
            {plan.badge}
          </span>
        </div>
      )}

      <div className="relative flex flex-1 flex-col p-7 pt-8">
        <div className="mb-6 flex items-start gap-4">
          <div
            className={cn(
              "flex size-12 shrink-0 items-center justify-center rounded-lg border transition-transform duration-300 group-hover:scale-105",
              styles.icon
            )}
          >
            <Icon className="size-5" />
          </div>
          <div className={cn("min-w-0 pr-16", plan?.badge && "pt-3 lg:pt-0")}>
            <h3 className="text-xl font-extrabold tracking-tight text-foreground">{plan.name}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{plan.subtitle}</p>
          </div>
        </div>

        <div className="mb-6 rounded-lg border border-border/40 bg-muted/25 px-4 py-4">
          <div className="flex items-end gap-1">
            <span className="text-5xl font-extrabold tracking-tight text-foreground">{price}</span>
            {plan.suffix && (
              <span className="mb-1.5 text-sm font-semibold text-muted-foreground">{plan.suffix}</span>
            )}
          </div>
          {plan.tier !== "starter" && (
            <p className="mt-1 text-sm font-medium text-muted-foreground">
              Billed {isAnnual ? "annually" : "monthly"} · per seat
            </p>
          )}
        </div>

        <ul className="mb-8 flex-1 space-y-3">
          {plan.features.map((feature) => (
            <li
              key={feature.text}
              className={cn(
                "flex items-center gap-3 text-sm",
                feature.included
                  ? feature.bold
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground"
                  : "text-muted-foreground/35 line-through"
              )}
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-lg border",
                  feature.included
                    ? "border-emerald-500/20 bg-emerald-500/10"
                    : "border-border/40 bg-muted/50"
                )}
              >
                {feature.included ? (
                  <Check className="size-3.5 text-emerald-600" strokeWidth={2.5} />
                ) : (
                  <X className="size-3 text-muted-foreground/40" />
                )}
              </span>
              {feature.text}
            </li>
          ))}
        </ul>

        <Link
          to="/signup"
          className={cn(
            "inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg text-sm font-bold transition-all duration-300",
            plan.highlighted
              ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25 hover:-translate-y-0.5 hover:bg-primary/95 hover:shadow-primary/35"
              : "border border-border/60 bg-card text-foreground hover:-translate-y-0.5 hover:border-primary/30 hover:bg-muted/40"
          )}
        >
          {plan.cta}
          {plan.highlighted && <ArrowRight className="size-4" />}
        </Link>
      </div>
    </article>
  );
}

const ENTERPRISE_FEATURES = [
  "Unlimited seats & scaling",
  "Custom SAML / SSO Setup",
  "Dedicated Account Manager",
];

const Pricing = () => {
  const [isAnnual, setIsAnnual] = useState(false);

  return (
    <section id="pricing" className="relative overflow-hidden bg-muted/20 py-12 md:py-16">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/25 to-transparent" />
      <div className="pointer-events-none absolute left-1/2 top-0 size-[600px] -translate-x-1/2 rounded-lg bg-primary/5 blur-[120px]" />

      <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
        <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-bold uppercase tracking-widest text-primary">
              <Sparkles className="size-3.5" />
              Pricing tiers
            </div>
            <h2 className="text-3xl font-extrabold tracking-tight text-foreground md:text-5xl">
              Scale with your organization
            </h2>
            <p className="mt-3 text-base leading-relaxed text-muted-foreground">
              Flexible per-seat plans for fast-shipping software, design, and product engineering teams.
            </p>
          </div>

          <div className="inline-flex justify-center shrink-0 rounded-lg border border-border/40 bg-card/80 p-1 shadow-sm backdrop-blur-sm">
            <button
              type="button"
              onClick={() => setIsAnnual(false)}
              className={cn(
                "rounded-lg px-5 py-2.5 text-sm font-bold transition-all",
                !isAnnual
                  ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setIsAnnual(true)}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-5 py-2.5 text-sm font-bold transition-all",
                isAnnual
                  ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Annual
              <span className={isAnnual ? "rounded-full bg-white px-1.5 py-0.5 text-sm tracking-wide text-primary" : "rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-sm font-extrabold uppercase text-emerald-600"}>
                -20%
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-3 md:gap-5 lg:gap-6">
          {PLANS.map((plan) => (
            <PlanCard key={plan.tier} plan={plan} isAnnual={isAnnual} />
          ))}
        </div>

        <div className="relative mt-8 overflow-hidden rounded-lg border border-border/40 bg-gradient-to-br from-card via-card to-primary/5 shadow-xs">
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/0.15)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.15)_1px,transparent_1px)] bg-[size:32px_32px] opacity-60" />
          <div className="relative flex flex-col gap-6 p-7 md:flex-row md:items-center md:justify-between md:p-8">
            <div className="flex flex-col items-start gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
                <Crown className="size-5" />
              </div>
              <div>
                <h3 className="text-xl font-extrabold text-foreground">Enterprise</h3>
                <p className="mt-1 max-w-lg text-sm text-muted-foreground">
                  Custom integration, dedicated support, and security controls for large organizations.
                </p>
              </div>
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
                  {ENTERPRISE_FEATURES.map((feature) => (
                    <li key={feature} className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                      <Check className="size-3.5 text-emerald-500" strokeWidth={2.5} />
                      {feature}
                    </li>
                  ))}
                </ul>
            </div>
            <div className="flex shrink-0 flex-col items-start gap-3 md:items-end">
              <div className="text-right">
                <p className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Custom pricing</p>
                <p className="text-4xl font-extrabold tracking-tight text-foreground">Let&apos;s talk</p>
              </div>
              <a
                href={`mailto:${BRAND_EMAIL.sales}`}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-6 text-sm font-bold text-primary transition-all hover:-translate-y-0.5 hover:bg-primary hover:text-primary-foreground"
              >
                Contact Sales
                <ArrowRight className="size-4" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Pricing;
