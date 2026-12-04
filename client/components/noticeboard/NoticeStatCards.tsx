import type { LucideIcon } from "lucide-react";
import { Megaphone, MessageSquare, AlertOctagon, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

interface NoticeStatCardsProps {
  stats: { total: number; unread: number; actionRequired: number; urgent: number } | undefined;
}

interface StatItem {
  label: string;
  value: string | number;
  icon: LucideIcon;
  color: "primary" | "violet" | "emerald" | "amber" | "rose";
  live?: boolean;
}

const colorStyles: Record<
  "primary" | "violet" | "emerald" | "amber" | "rose",
  { cardBg: string; iconBg: string; iconColor: string; valueColor: string }
> = {
  primary: {
    cardBg: "hover:border-primary/30",
    iconBg: "bg-primary/10 border-primary/20",
    iconColor: "text-primary",
    valueColor: "text-foreground",
  },
  violet: {
    cardBg: "hover:border-violet-500/30",
    iconBg: "bg-violet-500/10 border-violet-500/20",
    iconColor: "text-violet-600 dark:text-violet-400",
    valueColor: "text-foreground",
  },
  emerald: {
    cardBg: "hover:border-emerald-500/30",
    iconBg: "bg-emerald-500/10 border-emerald-500/20",
    iconColor: "text-emerald-600 dark:text-emerald-400",
    valueColor: "text-emerald-600 dark:text-emerald-400",
  },
  amber: {
    cardBg: "hover:border-amber-500/30",
    iconBg: "bg-amber-500/10 border-amber-500/20",
    iconColor: "text-amber-600 dark:text-amber-400",
    valueColor: "text-amber-600 dark:text-amber-400",
  },
  rose: {
    cardBg: "hover:border-rose-500/30",
    iconBg: "bg-rose-500/10 border-rose-500/20",
    iconColor: "text-rose-600 dark:text-rose-400",
    valueColor: "text-rose-600 dark:text-rose-400",
  },
};

function StatCardGrid({ items }: { items: StatItem[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        const style = colorStyles[item.color];

        return (
          <div
            key={item.label}
            className={cn(
              "relative flex items-center gap-3 overflow-hidden rounded-xl border border-border/40 bg-card/60 p-3.5 shadow-sm transition-all hover:shadow-md md:p-4",
              style.cardBg
            )}
          >
            <div
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-lg border",
                style.iconBg
              )}
            >
              <Icon className={cn("size-5", style.iconColor)} />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    "text-lg font-extrabold tracking-tight tabular-nums md:text-xl",
                    style.valueColor
                  )}
                >
                  {item.value}
                </span>
                {item.live && (
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
                  </span>
                )}
              </div>
              <p className="truncate text-xs font-semibold text-muted-foreground">{item.label}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Always show live stats for the current feed scope (org-wide or selected channel). */
export default function NoticeStatCards({ stats }: NoticeStatCardsProps) {
  const urgentCount = stats?.urgent || 0;

  return (
    <StatCardGrid
      items={[
        { label: "Total notices", value: stats?.total || 0, icon: Megaphone, color: "primary" },
        { label: "Unread", value: stats?.unread || 0, icon: MessageSquare, color: "violet" },
        {
          label: "Action required",
          value: stats?.actionRequired || 0,
          icon: AlertOctagon,
          color: "amber",
        },
        {
          label: "Urgent",
          value: urgentCount,
          icon: ShieldAlert,
          color: urgentCount > 0 ? "rose" : "primary",
          live: urgentCount > 0,
        },
      ]}
    />
  );
}
