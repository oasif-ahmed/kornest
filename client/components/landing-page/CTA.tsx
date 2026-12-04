import { ArrowRight, CheckCircle, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";

const TRUST_POINTS = [
  "Free Starter tier",
  "No credit card required",
  "30-day Business trial",
  "Cancel anytime",
];

function CtaWorkspaceIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 280"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-auto w-full max-w-[220px]", className)}
      aria-hidden
    >
      <rect
        x="24"
        y="20"
        width="172"
        height="240"
        rx="16"
        stroke="hsl(var(--border))"
        strokeWidth="1.5"
        fill="hsl(var(--card))"
      />
      <rect
        x="24"
        y="20"
        width="172"
        height="36"
        rx="16"
        fill="hsl(var(--muted))"
      />
      <rect x="24" y="44" width="172" height="12" fill="hsl(var(--muted))" />
      <circle cx="44" cy="38" r="4" fill="hsl(var(--muted-foreground) / 0.35)" />
      <circle cx="58" cy="38" r="4" fill="hsl(var(--muted-foreground) / 0.25)" />
      <circle cx="72" cy="38" r="4" fill="hsl(var(--muted-foreground) / 0.25)" />
      <rect
        x="88"
        y="32"
        width="64"
        height="12"
        rx="6"
        fill="hsl(var(--background))"
        stroke="hsl(var(--border))"
        strokeWidth="1"
      />

      <rect x="36" y="68" width="44" height="168" rx="10" fill="hsl(var(--muted) / 0.55)" />
      <rect x="88" y="68" width="44" height="168" rx="10" fill="hsl(var(--muted) / 0.55)" />
      <rect x="140" y="68" width="44" height="168" rx="10" fill="hsl(var(--primary) / 0.08)" stroke="hsl(var(--primary) / 0.25)" strokeWidth="1" />

      <rect x="42" y="80" width="32" height="28" rx="6" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1" />
      <rect x="42" y="116" width="32" height="36" rx="6" fill="hsl(var(--primary) / 0.12)" stroke="hsl(var(--primary) / 0.35)" strokeWidth="1.25" />
      <rect x="42" y="160" width="32" height="28" rx="6" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1" />

      <rect x="94" y="80" width="32" height="40" rx="6" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1" />
      <rect x="94" y="128" width="32" height="28" rx="6" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1" />
      <rect x="94" y="164" width="32" height="32" rx="6" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1" />

      <rect x="146" y="80" width="32" height="28" rx="6" fill="hsl(var(--card))" stroke="hsl(var(--primary) / 0.3)" strokeWidth="1" />
      <rect x="146" y="116" width="32" height="28" rx="6" fill="hsl(var(--primary) / 0.18)" stroke="hsl(var(--primary) / 0.45)" strokeWidth="1.25" />
      <rect x="146" y="152" width="32" height="40" rx="6" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1" />

      <path
        d="M8 140 L20 140"
        stroke="hsl(var(--primary))"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.5"
      />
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

function CtaTeamIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 280"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-auto w-full max-w-[220px]", className)}
      aria-hidden
    >
      <circle cx="110" cy="118" r="34" fill="hsl(var(--primary) / 0.12)" stroke="hsl(var(--primary) / 0.4)" strokeWidth="1.5" />
      <circle cx="110" cy="118" r="14" fill="hsl(var(--primary))" />

      <circle cx="110" cy="34" r="16" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1.5" />
      <circle cx="110" cy="34" r="6" fill="hsl(var(--muted-foreground) / 0.45)" />

      <circle cx="186" cy="78" r="16" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1.5" />
      <circle cx="186" cy="78" r="6" fill="hsl(var(--muted-foreground) / 0.45)" />

      <circle cx="186" cy="186" r="16" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1.5" />
      <circle cx="186" cy="186" r="6" fill="hsl(var(--muted-foreground) / 0.45)" />

      <circle cx="34" cy="186" r="16" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1.5" />
      <circle cx="34" cy="186" r="6" fill="hsl(var(--muted-foreground) / 0.45)" />

      <circle cx="34" cy="78" r="16" fill="hsl(var(--card))" stroke="hsl(var(--primary) / 0.35)" strokeWidth="1.5" />
      <circle cx="34" cy="78" r="6" fill="hsl(var(--primary) / 0.7)" />

      <path
        d="M110 50 L110 84 M174 88 L142 102 M174 176 L142 136 M110 152 L110 136 M46 176 L78 136 M46 88 L78 102"
        stroke="hsl(var(--border))"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M78 102 L142 102"
        stroke="hsl(var(--primary) / 0.35)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="4 4"
      />

      <rect x="52" y="228" width="116" height="36" rx="10" fill="hsl(var(--muted) / 0.6)" stroke="hsl(var(--border))" strokeWidth="1" />
      <rect x="64" y="240" width="36" height="6" rx="3" fill="hsl(var(--muted-foreground) / 0.35)" />
      <rect x="64" y="252" width="72" height="6" rx="3" fill="hsl(var(--primary) / 0.35)" />
      <circle cx="152" cy="246" r="10" fill="hsl(var(--primary) / 0.15)" stroke="hsl(var(--primary) / 0.4)" strokeWidth="1" />
      <path
        d="M148 246 L151 249 L156 242"
        stroke="hsl(var(--primary))"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const CTA = () => {
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = (
      e.currentTarget.elements.namedItem("email") as HTMLInputElement | null
    )?.value?.trim();
    navigate(email ? `/signup?email=${encodeURIComponent(email)}` : "/signup");
  };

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
              <CtaWorkspaceIllustration className="opacity-90" />
            </div>

            <div className="mx-auto w-full max-w-2xl text-center">
              <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-bold uppercase tracking-widest text-primary">
                <Sparkles className="size-3.5" />
                Ready when you are
              </div>

              <h2 className="text-3xl font-extrabold leading-[1.1] tracking-tight text-foreground md:text-4xl">
                Ship faster with one
                <span className="mt-1 block bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
                  workspace for your whole team
                </span>
              </h2>

              <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
                Spin up projects, sprints, chat, and meetings in minutes. Start free — upgrade only when your team grows.
              </p>

              <form
                className="mx-auto mt-8 w-full max-w-xl"
                onSubmit={handleSubmit}
              >
                <div className="flex flex-col gap-2 rounded-lg border border-border/50 bg-muted/30 p-2 shadow-inner sm:flex-row sm:items-center sm:rounded-lg sm:p-1.5">
                  <label htmlFor="cta-email" className="sr-only">
                    Work email
                  </label>
                  <input
                    id="cta-email"
                    name="email"
                    type="email"
                    placeholder="you@company.com"
                    className="min-h-12 flex-1 rounded-lg border-0 bg-card px-5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary sm:rounded-lg sm:bg-transparent sm:px-6"
                  />
                  <button
                    type="submit"
                    className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/25 transition-all hover:-translate-y-0.5 hover:bg-primary/95 hover:shadow-primary/35 sm:rounded-lg sm:px-8"
                  >
                    Get Started Free
                    <ArrowRight className="size-4" />
                  </button>
                </div>
                <p className="mt-4 text-sm text-muted-foreground">
                  By signing up you agree to our terms and privacy policy.
                </p>
              </form>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-2 md:gap-3">
                {TRUST_POINTS.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/40 bg-card/80 px-3 py-1.5 text-sm font-semibold text-muted-foreground backdrop-blur-sm"
                  >
                    <CheckCircle className="size-3.5 shrink-0 text-primary" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="hidden lg:flex lg:items-center lg:justify-start lg:pl-2 xl:pl-4">
              <CtaTeamIllustration className="opacity-90" />
            </div>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-border/60 to-transparent" />
        </div>
      </div>
    </section>
  );
};

export default CTA;
