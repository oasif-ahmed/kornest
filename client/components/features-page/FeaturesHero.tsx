import {
  ArrowRight,
  BarChart3,
  Briefcase,
  FileText,
  LayoutGrid,
  Megaphone,
  MessageSquare,
  Video,
} from "lucide-react";
import { Link } from "react-router-dom";
import { PLATFORM_NAV_MODULES } from "@shared/platformNavModules";
import type { LucideIcon } from "lucide-react";

const MODULE_ICONS: Record<string, LucideIcon> = {
  Projects: Briefcase,
  Backlog: LayoutGrid,
  "Scrum Board": LayoutGrid,
  Chat: MessageSquare,
  Meetings: Video,
  Room: Video,
  Docs: FileText,
  Reports: BarChart3,
};

const HIGHLIGHT_MODULES = PLATFORM_NAV_MODULES.filter(
  (m) => !m.locked && m.name !== "Org Admin" && m.name !== "All Tasks" && m.id !== "/room"
).slice(0, 8);

const TOGGLEABLE_COUNT = PLATFORM_NAV_MODULES.filter((m) => !m.locked).length;

const FeaturesHero = () => {
  return (
    <section className="relative overflow-hidden bg-background pt-24 pb-12 md:pt-28 md:pb-16">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/0.25)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.25)_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_80%_60%_at_70%_40%,black,transparent)]" />
      <div className="pointer-events-none absolute -right-32 top-20 size-[480px] rounded-lg bg-primary/8 blur-[100px]" />

      <div className="relative z-10 mx-auto grid w-full max-w-9xl items-center gap-10 px-6 lg:grid-cols-2 lg:gap-14 lg:px-8">
        <div className="text-left">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-bold uppercase tracking-widest text-primary">
            <Megaphone className="size-3.5" />
            Feature overview
          </div>

          <h1 className="text-4xl font-extrabold leading-[1.06] tracking-tight text-foreground md:text-5xl lg:text-6xl">
            One workspace.
            <span className="mt-1 block text-primary">Every tool included.</span>
          </h1>

          <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground md:text-lg">
            Plan sprints, chat with your team, host video calls, write docs, post company updates, and manage leave — all inside Kornest.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              to="/signup"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-7 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary/95 hover:shadow-primary/30"
            >
              Start for free
              <ArrowRight className="size-4" />
            </Link>
            <Link
              to="/how-it-works"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-border/60 bg-card px-7 text-sm font-bold text-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:bg-muted/50"
            >
              See how it works
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap gap-2">
            {["Free Starter plan", "No credit card", "30-day Business trial"].map((item) => (
              <span
                key={item}
                className="rounded-lg border border-border/40 bg-card/60 px-3 py-1 text-sm font-semibold text-muted-foreground backdrop-blur-sm"
              >
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="relative">
          <div className="rounded-lg border border-border/40 bg-card/70 p-5 shadow-[0_20px_60px_rgba(15,23,42,0.08)] backdrop-blur-sm">
            <p className="mb-4 text-sm font-bold uppercase tracking-[0.15em] text-muted-foreground">
              Tools in your workspace
            </p>
            <div className="grid grid-cols-2 gap-3">
              {HIGHLIGHT_MODULES.map(({ name }) => {
                const Icon = MODULE_ICONS[name] ?? Briefcase;
                return (
                  <div
                    key={name}
                    className="group flex flex-col lg:flex-row items-center gap-3 rounded-lg border border-border/40 bg-card/80 p-3.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-md"
                  >
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary transition-transform group-hover:scale-105">
                      <Icon className="size-4" />
                    </div>
                    <span className="text-sm font-bold text-foreground">{name}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="absolute -bottom-4 -left-4 hidden rounded-lg border border-border/40 bg-card/90 px-4 py-3 shadow-lg backdrop-blur-sm md:block">
            <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Built-in tools</p>
            <p className="text-2xl font-extrabold text-primary">{TOGGLEABLE_COUNT}</p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FeaturesHero;
