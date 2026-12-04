import { ArrowRight, CheckCircle, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

const PERKS = [
  "Free Starter plan — no credit card",
  "30-day Business trial for new workspaces",
  "Up to 5 members on Starter, more on paid plans",
];

function GettingStartedStepsIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 280"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-auto w-full max-w-[220px]", className)}
      aria-hidden
    >
      <rect x="72" y="28" width="76" height="224" rx="14" fill="hsl(var(--muted) / 0.35)" stroke="hsl(var(--border))" strokeWidth="1" />

      {[0, 1, 2].map((step) => {
        const y = 52 + step * 72;
        const active = step === 0;
        return (
          <g key={step}>
            <circle
              cx="110"
              cy={y}
              r="18"
              fill={active ? "hsl(var(--primary) / 0.15)" : "hsl(var(--card))"}
              stroke={active ? "hsl(var(--primary) / 0.45)" : "hsl(var(--border))"}
              strokeWidth="1.5"
            />
            <text
              x="110"
              y={y + 5}
              textAnchor="middle"
              fill={active ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))"}
              fontSize="14"
              fontWeight="700"
              fontFamily="system-ui, sans-serif"
            >
              {step + 1}
            </text>
            <rect
              x="88"
              y={y + 28}
              width="44"
              height="6"
              rx="3"
              fill="hsl(var(--muted-foreground) / 0.3)"
            />
            <rect
              x="88"
              y={y + 40}
              width="32"
              height="6"
              rx="3"
              fill="hsl(var(--muted-foreground) / 0.2)"
            />
            {step < 2 && (
              <path
                d={`M110 ${y + 18} L110 ${y + 54}`}
                stroke={step === 0 ? "hsl(var(--primary) / 0.4)" : "hsl(var(--border))"}
                strokeWidth="1.5"
                strokeDasharray={step === 0 ? "0" : "4 4"}
              />
            )}
          </g>
        );
      })}

      <path
        d="M8 140 L20 140"
        stroke="hsl(var(--primary))"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.35"
      />
    </svg>
  );
}

function GettingStartedInviteIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 280"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-auto w-full max-w-[220px]", className)}
      aria-hidden
    >
      <rect x="36" y="40" width="148" height="100" rx="14" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1.5" />
      <rect x="36" y="40" width="148" height="28" rx="14" fill="hsl(var(--muted))" />
      <rect x="36" y="56" width="148" height="12" fill="hsl(var(--muted))" />
      <rect x="52" y="48" width="48" height="8" rx="4" fill="hsl(var(--muted-foreground) / 0.3)" />

      <rect x="52" y="84" width="116" height="40" rx="8" fill="hsl(var(--muted) / 0.5)" stroke="hsl(var(--border))" strokeWidth="1" strokeDasharray="4 4" />
      <path
        d="M110 96 L110 112 M102 104 L110 112 L118 104"
        stroke="hsl(var(--primary))"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="72" y="118" width="76" height="6" rx="3" fill="hsl(var(--muted-foreground) / 0.25)" />

      <circle cx="62" cy="178" r="16" fill="hsl(var(--card))" stroke="hsl(var(--primary) / 0.4)" strokeWidth="1.5" />
      <circle cx="62" cy="178" r="6" fill="hsl(var(--primary) / 0.7)" />
      <circle cx="110" cy="178" r="16" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1.5" />
      <circle cx="110" cy="178" r="6" fill="hsl(var(--muted-foreground) / 0.45)" />
      <circle cx="158" cy="178" r="16" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1.5" />
      <circle cx="158" cy="178" r="6" fill="hsl(var(--muted-foreground) / 0.45)" />

      <circle cx="182" cy="162" r="12" fill="hsl(var(--primary) / 0.12)" stroke="hsl(var(--primary) / 0.4)" strokeWidth="1.5" />
      <path d="M182 156 L182 168 M176 162 L188 162" stroke="hsl(var(--primary))" strokeWidth="2" strokeLinecap="round" />

      <rect x="44" y="212" width="132" height="44" rx="10" fill="hsl(var(--primary) / 0.08)" stroke="hsl(var(--primary) / 0.25)" strokeWidth="1" />
      <rect x="56" y="226" width="64" height="6" rx="3" fill="hsl(var(--primary) / 0.35)" />
      <rect x="56" y="238" width="44" height="6" rx="3" fill="hsl(var(--muted-foreground) / 0.25)" />
      <circle cx="156" cy="234" r="10" fill="hsl(var(--primary))" />
      <path
        d="M200 120 L212 120"
        stroke="hsl(var(--primary))"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.35"
      />
    </svg>
  );
}

const GettingStartedCTA = () => {
  return (
    <section className="relative overflow-hidden bg-muted/20 py-12 md:py-16">
      <div className="pointer-events-none absolute -left-32 top-1/2 size-[480px] -translate-y-1/2 rounded-lg bg-primary/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-32 top-1/3 size-[400px] rounded-lg bg-primary/5 blur-[100px]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent" />

      <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
        <div className="relative mx-auto overflow-hidden rounded-lg border border-border/40 bg-card/90 shadow-xs backdrop-blur-md">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,hsl(var(--primary)/0.12),transparent_60%)]" />
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/0.12)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.12)_1px,transparent_1px)] bg-[size:40px_40px] opacity-50" />

          <div className="relative grid items-center gap-8 px-6 py-10 md:px-10 md:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)_minmax(0,1fr)] lg:gap-6 lg:px-8 lg:py-14 xl:gap-10 xl:px-12">
            <div className="hidden lg:flex lg:items-center lg:justify-end lg:pr-2 xl:pr-4">
              <GettingStartedStepsIllustration className="opacity-90" />
            </div>

            <div className="mx-auto w-full max-w-2xl text-center">
              <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-bold uppercase tracking-widest text-primary">
                <Sparkles className="size-3.5" />
                Ready to start
              </div>

              <h2 className="text-3xl font-extrabold leading-[1.1] tracking-tight text-foreground md:text-4xl">
                Create your
                <span className="mt-1 block bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
                  workspace today
                </span>
              </h2>

              <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
                Sign up in minutes and invite your team. Start with tasks and sprints for free, or explore everything during your 30-day Business trial.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-2 md:gap-3">
                {PERKS.map((perk) => (
                  <span
                    key={perk}
                    className="inline-flex items-start lg:items-center justify-center gap-1.5 rounded-full border border-border/40 bg-card/80 px-3 py-1.5 text-sm font-semibold text-muted-foreground backdrop-blur-sm"
                  >
                    <CheckCircle className="size-3.5 shrink-0 text-primary mt-0.5 lg:mt-0" />
                    {perk}
                  </span>
                ))}
              </div>

              <Link
                to="/signup"
                className="mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-8 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/25 transition-all hover:-translate-y-0.5 hover:bg-primary/95 hover:shadow-primary/35 sm:rounded-lg"
              >
                Get Started Free
                <ArrowRight className="size-4" />
              </Link>
            </div>

            <div className="hidden lg:flex lg:items-center lg:justify-start lg:pl-2 xl:pl-4">
              <GettingStartedInviteIllustration className="opacity-90" />
            </div>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-border/60 to-transparent" />
        </div>
      </div>
    </section>
  );
};

export default GettingStartedCTA;
