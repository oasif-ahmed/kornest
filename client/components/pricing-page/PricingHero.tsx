import { cn } from "@/lib/utils";
import { BadgeCheck, CreditCard, Shield, Sparkles } from "lucide-react";

interface PricingHeroProps {
  isAnnual: boolean;
  setIsAnnual: (isAnnual: boolean) => void;
}

const TRUST_ITEMS = [
  { icon: BadgeCheck, label: "30-day Business trial" },
  { icon: Shield, label: "No hidden fees" },
  { icon: CreditCard, label: "Cancel anytime" },
];

const PricingHero = ({ isAnnual, setIsAnnual }: PricingHeroProps) => {
  return (
    <section className="relative overflow-hidden bg-background pt-24 pb-12 md:pt-28 md:pb-16">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
      <div className="pointer-events-none absolute left-0 top-0 h-full w-1/2 bg-gradient-to-br from-primary/6 via-transparent to-transparent" />

      <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
        <div className="overflow-hidden rounded-lg border border-border/40 bg-card/60 shadow-xs backdrop-blur-sm">
          <div className="grid md:grid-cols-2 md:items-stretch">
            <div className="flex flex-col border-b border-border/40 p-8 md:border-b-0 md:border-r md:p-10 lg:p-12">
              <div className="w-fit mb-5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-bold uppercase tracking-widest text-primary">
                <Sparkles className="size-3.5" />
                Transparent pricing
              </div>

              <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-foreground md:text-4xl lg:text-5xl">
                Plans that scale
                <span className="block text-primary">with your team.</span>
              </h1>

              <p className="mt-4 max-w-lg text-base leading-relaxed text-muted-foreground">
                Start free on Starter, or explore everything during a 30-day Business trial when you sign up. Upgrade when you need chat, docs, video meetings, and HR tools — billed per seat.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                {TRUST_ITEMS.map(({ icon: Icon, label }) => (
                  <div
                    key={label}
                    className="flex items-center gap-2 rounded-lg border border-border/40 bg-muted/30 px-3 py-2"
                  >
                    <Icon className="size-4 shrink-0 text-primary" />
                    <span className="text-sm font-semibold text-foreground">{label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-start bg-muted/20 p-4 md:p-10 lg:p-12">
              <p className="mb-5 text-sm font-bold uppercase tracking-wider text-muted-foreground">
                Billing cycle
              </p>

              <div className="rounded-lg border border-border/40 bg-card p-1.5">
                <button
                  type="button"
                  onClick={() => setIsAnnual(false)}
                  className={cn(
                    "w-full rounded-lg px-4 py-3 text-left text-sm font-bold transition-all",
                    !isAnnual
                      ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  )}
                >
                  Monthly billing
                  <span className="mt-0.5 block text-sm font-medium opacity-80">Pay month to month</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsAnnual(true)}
                  className={cn(
                    "mt-1.5 w-full rounded-lg px-4 py-3 text-left text-sm font-bold transition-all",
                    isAnnual
                      ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  )}
                >
                  <span className="flex items-center gap-2">
                    Annual billing
                    <span className="rounded-full bg-white px-2 py-0.5 text-sm tracking-wide text-primary">
                      Save 20%
                    </span>
                  </span>
                  <span className="mt-0.5 block text-sm font-medium opacity-80">Best value for growing teams</span>
                </button>
              </div>

              <p className="mt-4 max-w-lg text-base leading-relaxed text-muted-foreground">
               Choose the plan that fits your team's needs. Prices update below based on your selection.
              </p>

              <p className="mt-5 text-center text-sm font-medium text-muted-foreground">
                Prices update below based on your selection
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default PricingHero;
