import { ArrowRight, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

function FeaturesModulesIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 280"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-auto w-full max-w-[220px]", className)}
      aria-hidden
    >
      <rect x="28" y="24" width="76" height="76" rx="14" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1.5" />
      <rect x="116" y="24" width="76" height="76" rx="14" fill="hsl(var(--primary) / 0.1)" stroke="hsl(var(--primary) / 0.35)" strokeWidth="1.5" />
      <rect x="28" y="112" width="76" height="76" rx="14" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1.5" />
      <rect x="116" y="112" width="76" height="76" rx="14" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1.5" />

      <rect x="44" y="44" width="28" height="36" rx="4" fill="hsl(var(--muted))" stroke="hsl(var(--border))" strokeWidth="1" />
      <rect x="48" y="48" width="20" height="4" rx="2" fill="hsl(var(--muted-foreground) / 0.35)" />
      <rect x="48" y="56" width="16" height="3" rx="1.5" fill="hsl(var(--muted-foreground) / 0.25)" />
      <rect x="48" y="63" width="18" height="3" rx="1.5" fill="hsl(var(--muted-foreground) / 0.25)" />

      <rect x="132" y="48" width="44" height="28" rx="6" fill="hsl(var(--primary) / 0.15)" stroke="hsl(var(--primary) / 0.4)" strokeWidth="1" />
      <rect x="138" y="56" width="14" height="10" rx="3" fill="hsl(var(--primary) / 0.25)" />
      <rect x="156" y="56" width="14" height="10" rx="3" fill="hsl(var(--muted))" stroke="hsl(var(--border))" strokeWidth="1" />

      <rect x="40" y="132" width="20" height="20" rx="4" fill="hsl(var(--muted))" stroke="hsl(var(--border))" strokeWidth="1" />
      <rect x="64" y="132" width="20" height="20" rx="4" fill="hsl(var(--muted))" stroke="hsl(var(--border))" strokeWidth="1" />
      <rect x="40" y="156" width="20" height="20" rx="4" fill="hsl(var(--primary) / 0.12)" stroke="hsl(var(--primary) / 0.35)" strokeWidth="1" />
      <rect x="64" y="156" width="20" height="20" rx="4" fill="hsl(var(--muted))" stroke="hsl(var(--border))" strokeWidth="1" />

      <circle cx="154" cy="150" r="18" fill="hsl(var(--muted))" stroke="hsl(var(--border))" strokeWidth="1.5" />
      <path
        d="M148 150 L152 154 L160 144"
        stroke="hsl(var(--primary))"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <rect x="36" y="208" width="148" height="48" rx="12" fill="hsl(var(--muted) / 0.55)" stroke="hsl(var(--border))" strokeWidth="1" />
      <rect x="48" y="224" width="24" height="16" rx="3" fill="hsl(var(--primary) / 0.5)" />
      <rect x="78" y="228" width="20" height="12" rx="3" fill="hsl(var(--primary) / 0.25)" />
      <rect x="104" y="232" width="16" height="8" rx="2" fill="hsl(var(--muted-foreground) / 0.3)" />
      <rect x="126" y="234" width="12" height="6" rx="2" fill="hsl(var(--muted-foreground) / 0.2)" />
      <path d="M48 248 L164 248" stroke="hsl(var(--border))" strokeWidth="1" strokeDasharray="3 3" />
    </svg>
  );
}

function FeaturesUnlockIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 280"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-auto w-full max-w-[220px]", className)}
      aria-hidden
    >
      <rect x="48" y="32" width="124" height="156" rx="14" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1.5" />
      <rect x="48" y="32" width="124" height="32" rx="14" fill="hsl(var(--muted))" />
      <rect x="48" y="52" width="124" height="12" fill="hsl(var(--muted))" />

      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <rect
            x="60"
            y={76 + i * 24}
            width="100"
            height="16"
            rx="4"
            fill={i <= 2 ? "hsl(var(--primary) / 0.12)" : "hsl(var(--muted) / 0.5)"}
            stroke={i <= 2 ? "hsl(var(--primary) / 0.35)" : "hsl(var(--border))"}
            strokeWidth="1"
          />
          <circle
            cx="68"
            cy={84 + i * 24}
            r="4"
            fill={i <= 2 ? "hsl(var(--primary))" : "hsl(var(--muted-foreground) / 0.3)"}
          />
          <rect
            x="78"
            y={80 + i * 24}
            width={48 - i * 6}
            height="4"
            rx="2"
            fill="hsl(var(--muted-foreground) / 0.35)"
          />
        </g>
      ))}

      <rect x="36" y="204" width="148" height="52" rx="12" fill="hsl(var(--primary) / 0.08)" stroke="hsl(var(--primary) / 0.25)" strokeWidth="1.5" />
      <path
        d="M56 228 L72 244 L104 212"
        stroke="hsl(var(--primary))"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="116" y="222" width="52" height="6" rx="3" fill="hsl(var(--primary) / 0.35)" />
      <rect x="116" y="234" width="36" height="6" rx="3" fill="hsl(var(--muted-foreground) / 0.25)" />

      <path
        d="M12 120 L24 120 M196 100 L208 100"
        stroke="hsl(var(--primary))"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.4"
      />
    </svg>
  );
}

const FeaturesCTA = () => {
  return (
    <section className="relative overflow-hidden bg-background py-12 md:py-16">
      <div className="pointer-events-none absolute -left-32 top-1/2 size-[480px] -translate-y-1/2 rounded-lg bg-primary/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-32 top-1/3 size-[400px] rounded-lg bg-primary/5 blur-[100px]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent" />

      <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
        <div className="relative mx-auto overflow-hidden rounded-lg border border-border/40 bg-card/90 shadow-xs backdrop-blur-md">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,hsl(var(--primary)/0.12),transparent_60%)]" />
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/0.12)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.12)_1px,transparent_1px)] bg-[size:40px_40px] opacity-50" />

          <div className="relative grid items-center gap-8 px-6 py-10 md:px-10 md:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)_minmax(0,1fr)] lg:gap-6 lg:px-8 lg:py-14 xl:gap-10 xl:px-12">
            <div className="hidden lg:flex lg:items-center lg:justify-end lg:pr-2 xl:pr-4">
              <FeaturesModulesIllustration className="opacity-90" />
            </div>

            <div className="mx-auto w-full max-w-2xl text-center">
              <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-bold uppercase tracking-widest text-primary">
                <Sparkles className="size-3.5" />
                Get started
              </div>

              <h2 className="text-3xl font-extrabold leading-[1.1] tracking-tight text-foreground md:text-4xl">
                Try every feature —
                <span className="mt-1 block bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
                  free to start
                </span>
              </h2>

              <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
                Create your workspace in minutes on the free Starter plan. New organizations get a 30-day Business trial with chat, video, docs, and leave included.
              </p>

              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link
                  to="/signup"
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-8 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/25 transition-all hover:-translate-y-0.5 hover:bg-primary/95 hover:shadow-primary/35 sm:w-auto sm:rounded-lg"
                >
                  Get Started Free
                  <ArrowRight className="size-4" />
                </Link>
                <Link
                  to="/pricing"
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-border/60 bg-card px-8 text-sm font-bold text-foreground transition-all hover:-translate-y-0.5 hover:bg-muted/50 sm:w-auto sm:rounded-lg"
                >
                  Compare plans
                </Link>
              </div>
            </div>

            <div className="hidden lg:flex lg:items-center lg:justify-start lg:pl-2 xl:pl-4">
              <FeaturesUnlockIllustration className="opacity-90" />
            </div>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-border/60 to-transparent" />
        </div>
      </div>
    </section>
  );
};

export default FeaturesCTA;
