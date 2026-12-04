import { CreditCard, Wifi } from "lucide-react";
import { cn } from "@/lib/utils";

interface MrrCreditCardProps {
  value: string;
  className?: string;
}

export function MrrCreditCard({ value, className }: MrrCreditCardProps) {
  const isUnavailable = value === "—" || value === "";

  return (
    <article
      className={cn(
        "group relative flex h-full min-h-[168px] w-full min-w-0 flex-col overflow-hidden rounded-xl p-5 shadow-lg transition-all duration-300",
        "bg-gradient-to-br from-primary via-primary to-highlight text-primary-foreground",
        "ring-1 ring-primary/30 hover:shadow-xl hover:shadow-primary/25",
        className
      )}
    >
      {/* Gloss + depth layers — token-based only */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-primary-foreground/10 via-transparent to-transparent"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -right-10 -top-16 size-44 rounded-full bg-primary-foreground/10 blur-3xl transition-opacity duration-300 group-hover:opacity-80"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-16 -left-10 size-40 rounded-full bg-foreground/10 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-primary-foreground/40 to-transparent"
        aria-hidden
      />

      <div className="relative flex flex-1 flex-col justify-between gap-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary-foreground/70 dark:text-foreground/70">
              Stripe · Recurring
            </p>
            <p className="mt-1 text-sm font-semibold tracking-wide text-primary-foreground/90 dark:text-foreground/90">
              Est. MRR
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary-foreground/15 ring-1 ring-primary-foreground/25 backdrop-blur-sm">
              <Wifi className="size-4 rotate-90 text-primary-foreground/90 dark:text-foreground/90" aria-hidden />
            </span>
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary-foreground/15 ring-1 ring-primary-foreground/25 backdrop-blur-sm">
              <CreditCard className="size-4 text-primary-foreground dark:text-foreground" aria-hidden />
            </span>
          </div>
        </div>

        {/* EMV chip + faux card number row */}
        <div className="flex items-center gap-3">
          <div
            className="relative h-8 w-11 shrink-0 overflow-hidden rounded-[0.35rem] bg-gradient-to-br from-warning via-warning to-warning/70 shadow-[inset_0_1px_0_hsl(var(--primary-foreground)/0.35),0_1px_2px_hsl(var(--foreground)/0.25)] ring-1 ring-warning-foreground/20"
            aria-hidden
          >
            {/* Contact pad grid — classic EMV chip look */}
            <div className="absolute inset-[3px] grid grid-cols-3 grid-rows-3 gap-px rounded-[0.2rem] bg-warning-foreground/25">
              <div className="rounded-[1px] bg-gradient-to-br from-warning/90 to-warning/60" />
              <div className="rounded-[1px] bg-gradient-to-br from-warning/80 to-warning/50" />
              <div className="rounded-[1px] bg-gradient-to-br from-warning/90 to-warning/60" />
              <div className="rounded-[1px] bg-gradient-to-br from-warning/70 to-warning/45" />
              <div className="rounded-[1px] bg-gradient-to-br from-warning/95 to-warning/55" />
              <div className="rounded-[1px] bg-gradient-to-br from-warning/70 to-warning/45" />
              <div className="rounded-[1px] bg-gradient-to-br from-warning/90 to-warning/60" />
              <div className="rounded-[1px] bg-gradient-to-br from-warning/80 to-warning/50" />
              <div className="rounded-[1px] bg-gradient-to-br from-warning/90 to-warning/60" />
            </div>
            {/* Center contact bar */}
            <div className="absolute left-1/2 top-[3px] bottom-[3px] w-px -translate-x-1/2 bg-warning-foreground/30" />
            <div className="absolute top-1/2 left-[3px] right-[3px] h-px -translate-y-1/2 bg-warning-foreground/30" />
          </div>
          <div className="flex items-center gap-1.5 font-mono text-xs tracking-[0.28em] text-primary-foreground/55 dark:text-foreground/55">
            <span>••••</span>
            <span>••••</span>
            <span>••••</span>
            <span className="text-primary-foreground/80 dark:text-foreground/80">MRR</span>
          </div>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary-foreground/60 dark:text-foreground/60">
              Monthly revenue
            </p>
            <p className="mt-1 truncate text-3xl font-bold tracking-tight tabular-nums text-primary-foreground sm:text-[2rem] sm:leading-none dark:text-foreground">
              {value}
            </p>
          </div>
          <span
            className={cn(
              "shrink-0 rounded-full px-2.5 py-1 text-sm font-bold uppercase tracking-wider ring-1 backdrop-blur-sm",
              isUnavailable
                ? "bg-foreground/20 text-primary-foreground/80 ring-primary-foreground/20 dark:text-foreground/80"
                : "bg-primary-foreground/20 text-primary-foreground ring-primary-foreground/30 dark:text-foreground"
            )}
          >
            {isUnavailable ? "Offline" : "Live"}
          </span>
        </div>
      </div>
    </article>
  );
}
