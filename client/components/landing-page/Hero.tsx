import {
  ArrowRight,
  CheckCircle,
  PlayCircle,
  Users,
  LayoutDashboard,
  MessageSquare,
  Calendar,
  TrendingUp,
  Sparkles,
  Gift,
} from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";

const STATS = [
  {
    icon: LayoutDashboard,
    value: "12",
    suffix: "tools",
    label: "In one workspace",
    iconClass: "bg-primary/10 text-primary border-primary/15",
    accent: "from-primary/50 to-transparent",
  },
  {
    icon: Gift,
    value: "5",
    suffix: "seats",
    label: "Free on Starter",
    iconClass: "bg-emerald-500/10 text-emerald-600 border-emerald-500/15",
    accent: "from-emerald-500/40 to-transparent",
  },
  {
    icon: Sparkles,
    value: "30",
    suffix: "days",
    label: "Business trial",
    iconClass: "bg-violet-500/10 text-violet-600 border-violet-500/15",
    accent: "from-violet-500/40 to-transparent",
  },
];

const Hero = () => {
  const { user } = useAuth();

  return (
    <section className="relative overflow-hidden bg-background pt-24 pb-12 md:pt-28 md:pb-16">
      <div className="pointer-events-none absolute -left-40 top-0 size-[520px] rounded-lg bg-primary/10 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 size-[400px] rounded-lg bg-violet-500/5 blur-[100px]" />

      <div className="relative z-10 mx-auto grid w-full max-w-9xl items-center gap-10 px-6 lg:px-8 lg:grid-cols-2 lg:gap-14">
        <div className="text-left">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-bold uppercase tracking-widest text-primary">
            <span className="size-1.5 text-sm animate-pulse rounded-full bg-primary" />
            Kornest — the team workspace
          </div>

          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight text-foreground md:text-5xl lg:text-6xl xl:text-7xl">
            Your team&apos;s
            <span className="block text-primary">workspace, unified.</span>
          </h1>

          <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground md:text-lg">
            Sprints, docs, meetings, HR policies, and real-time chat — one high-stability canvas built for teams that ship fast.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              to={user ? "/dashboard" : "/signup"}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-7 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary/95 hover:shadow-primary/30"
            >
              {user ? "Dashboard" : "Start for free"}
              <ArrowRight className="size-4" />
            </Link>
            <Link
              to="/product"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-border/60 bg-card px-7 text-sm font-bold text-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:bg-muted/50"
            >
              <PlayCircle className="size-5 text-primary" />
              Watch demo
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap gap-2">
            {["Free Starter tier", "No credit card", "Video meetings built-in"].map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1.5 rounded-full border border-border/40 bg-card/60 px-3 py-1 text-sm font-semibold text-muted-foreground backdrop-blur-sm"
              >
                <CheckCircle className="size-3.5 text-emerald-500" />
                {item}
              </span>
            ))}
          </div>

          <div className="relative mt-10">
            <div className="pointer-events-none absolute -inset-px rounded-lg bg-gradient-to-r from-primary/20 via-border/30 to-violet-500/20 opacity-60" />
            <div className="relative overflow-hidden rounded-lg border border-border/50 bg-card/70 shadow-[0_8px_40px_rgba(15,23,42,0.06)] backdrop-blur-md">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,hsl(var(--primary)/0.08),transparent_60%)]" />
              <div className="relative grid grid-cols-3 divide-x divide-border/40">
                {STATS.map(({ icon: Icon, value, suffix, label, iconClass, accent }) => (
                  <div
                    key={label}
                    className="group relative px-4 py-5 transition-colors hover:bg-muted/30 sm:px-5 sm:py-6"
                  >
                    <div
                      className={cn(
                        "pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r opacity-0 transition-opacity group-hover:opacity-100",
                        accent
                      )}
                    />
                    <div
                      className={cn(
                        "mb-3 flex size-8 items-center justify-center rounded-lg border",
                        iconClass
                      )}
                    >
                      <Icon className="size-4" />
                    </div>
                    <p className="flex items-baseline gap-1">
                      <span className="font-extrabold tracking-tight text-foreground text-xl lg:text-3xl">
                        {value}
                      </span>
                      <span className="text-sm font-semibold text-muted-foreground">{suffix}</span>
                    </p>
                    <p className="mt-1 text-sm font-medium text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="relative">
          <div className="absolute -inset-3 rounded-lg bg-gradient-to-br from-primary/15 via-transparent to-violet-500/10 blur-xl" />
          <div className="relative overflow-hidden rounded-lg border border-border/40 bg-card/80 p-1.5 shadow-[0_24px_80px_rgba(15,23,42,0.12)] backdrop-blur-sm transition-all duration-500 hover:shadow-[0_32px_90px_rgba(15,23,42,0.16)]">
            <div className="overflow-hidden rounded-lg border border-border/40 bg-card">
              <div className="flex items-center justify-between border-b border-border/30 bg-muted/40 px-4 py-3">
                <div className="flex gap-1.5">
                  <div className="size-3 rounded-full bg-rose-500/40" />
                  <div className="size-3 rounded-full bg-amber-500/40" />
                  <div className="size-3 rounded-full bg-emerald-500/40" />
                </div>
                <div className="rounded border border-border/20 bg-muted/80 px-3 py-0.5 font-mono text-sm font-medium text-muted-foreground">
                  Kornest Workspace
                </div>
                <div className="size-6" />
              </div>
              <img
                src="/dashboard-preview.png"
                alt="Kornest Dashboard Workspace"
                className="block w-full object-cover opacity-95 transition-opacity duration-300 hover:opacity-100"
              />
            </div>
          </div>

          <div className="pointer-events-none absolute inset-0 z-20 hidden md:block">
            <div className="absolute left-5 top-16 rounded-lg border border-border/40 bg-card/95 px-3 py-2.5 shadow-lg backdrop-blur-sm">
              <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Live sync</p>
              <p className="flex items-center gap-1.5 text-sm font-bold text-emerald-600">
                <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                All modules connected
              </p>
            </div>

            <div className="absolute right-5 top-16 rounded-lg border border-border/40 bg-card/95 px-3 py-2.5 shadow-lg backdrop-blur-sm">
              <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Active sprint</p>
              <p className="flex items-center gap-1.5 text-sm font-bold text-primary">
                <TrendingUp className="size-3.5" />
                Sprint 14 · 72% done
              </p>
            </div>

            <div className="absolute bottom-5 left-5 rounded-lg border border-border/40 bg-card/95 px-3 py-2.5 shadow-lg backdrop-blur-sm">
              <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Inbox</p>
              <p className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                <MessageSquare className="size-3.5 text-violet-500" />
                12 unread messages
              </p>
            </div>

            <div className="absolute bottom-5 right-5 rounded-lg border border-border/40 bg-card/95 px-3 py-2.5 shadow-lg backdrop-blur-sm">
              <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Today</p>
              <p className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                <Calendar className="size-3.5 text-amber-500" />
                3 meetings scheduled
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
