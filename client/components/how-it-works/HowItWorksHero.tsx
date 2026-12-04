import { ArrowRight, Rocket, Settings2, UserPlus, Workflow } from "lucide-react";
import { Link } from "react-router-dom";

const STEPS = [
  {
    step: "01",
    icon: Rocket,
    title: "Create your workspace",
    description: "Sign up with your work email. Your company workspace is ready in minutes, with a 30-day Business trial included.",
  },
  {
    step: "02",
    icon: UserPlus,
    title: "Invite your team",
    description: "Add colleagues by email, set admin or member access, and organize people into teams.",
  },
  {
    step: "03",
    icon: Settings2,
    title: "Plan your first sprint",
    description: "Build a backlog, start a sprint, and track work on the Scrum board.",
  },
  {
    step: "04",
    icon: Workflow,
    title: "Work in one place",
    description: "Chat, join video calls, write docs, and share updates — without leaving Kornest.",
  },
];

const HowItWorksHero = () => {
  return (
    <section className="relative overflow-hidden bg-background pt-24 pb-12 md:pt-28 md:pb-16">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,hsl(var(--primary)/0.12),transparent)]" />

      <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border/40 bg-card/80 px-3 py-1 text-sm font-bold uppercase tracking-widest text-muted-foreground backdrop-blur-sm">
            <Workflow className="size-3.5 text-primary" />
            How it works
          </div>

          <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-foreground md:text-5xl lg:text-6xl">
            From signup to shipping
            <span className="block bg-gradient-to-r from-primary to-blue-400 bg-clip-text text-transparent">
              in four simple steps
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
            No complicated setup or juggling multiple apps. Create your workspace, invite your team, plan work, and collaborate — all in Kornest.
          </p>
        </div>

        <div className="relative mt-10 md:mt-12">
          <div className="pointer-events-none absolute left-[12.5%] right-[12.5%] top-10 hidden h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent md:block" />

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ step, icon: Icon, title, description }) => (
              <div
                key={step}
                className="group relative rounded-lg border border-border/40 bg-card/80 p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/25 hover:shadow-[0_16px_40px_rgba(15,23,42,0.08)]"
              >
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm font-extrabold tracking-[0.2em] text-primary">{step}</span>
                  <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform group-hover:scale-105">
                    <Icon className="size-4" />
                  </div>
                </div>
                <h3 className="text-base font-bold text-foreground">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            to="/signup"
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-8 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary/95 sm:w-auto"
          >
            Start for free
            <ArrowRight className="size-4" />
          </Link>
          <Link
            to="/pricing"
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-border/60 bg-card px-8 text-sm font-bold text-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:bg-muted/50 sm:w-auto"
          >
            View pricing
          </Link>
        </div>
      </div>
    </section>
  );
};

export default HowItWorksHero;
