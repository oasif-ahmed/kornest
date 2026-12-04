import {
  CalendarRange,
  BookOpen,
  HeartPulse,
  CalendarDays,
  Github,
  Globe,
  Code2,
  Calendar,
  Shield,
  Home,
  Clock,
  CalendarPlus,
} from "lucide-react";
import { NoticeChannelShared } from "@shared/api";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";

interface NoticeSchedulePanelProps {
  activeChannel: NoticeChannelShared | undefined;
  className?: string;
}

const ICON_BY_NAME: Record<string, React.ReactNode> = {
  BookOpen: <BookOpen className="size-4 text-violet-500" />,
  FileShield: <Shield className="size-4 text-primary" />,
  Shield: <Shield className="size-4 text-primary" />,
  Home: <Home className="size-4 text-emerald-500" />,
  HeartPulse: <HeartPulse className="size-4 text-rose-500" />,
  CalendarDays: <CalendarDays className="size-4 text-primary" />,
  Github: <Github className="size-4 text-foreground" />,
  Globe: <Globe className="size-4 text-primary" />,
  Clock: <Clock className="size-4 text-rose-500" />,
  Code2: <Code2 className="size-4 text-emerald-500" />,
  Calendar: <Calendar className="size-4 text-primary" />,
  CalendarPlus: <CalendarPlus className="size-4 text-primary" />,
  CalendarRange: <CalendarRange className="size-4 text-rose-500" />,
};

export default function NoticeSchedulePanel({ activeChannel, className }: NoticeSchedulePanelProps) {
  const navigate = useNavigate();
  const resources = (activeChannel?.quickResources ?? []).map((r) => ({
    label: r.label,
    url: r.url || "#",
    icon: ICON_BY_NAME[r.icon || ""] ?? <BookOpen className="size-4 text-muted-foreground" />,
  }));

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const monthLabel = now.toLocaleString(undefined, { month: "long", year: "numeric" });
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Monday=0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const calendarCells: Array<number | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  const today = now.getDate();
  const weekdays = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

  return (
    <aside className={cn("relative flex h-full w-80 shrink-0 flex-col overflow-y-auto border-l border-border/40 bg-card/50 backdrop-blur-md", className)}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-primary/40 via-violet-500/20 to-transparent" />

      <div className="border-b border-border/30 p-5">
        <div className="mb-3 flex size-9 items-center justify-center rounded-lg bg-primary/10">
          <Calendar className="size-4 text-primary" />
        </div>
        <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
          {activeChannel?.name || "Noticeboard"}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {activeChannel?.description || "Organization announcements and updates."}
        </p>
      </div>

      <div className="space-y-6 p-4">
        <div className="overflow-hidden rounded-lg border border-border/40 bg-card/70 shadow-sm backdrop-blur-sm">
          <div className="border-b border-border/30 bg-muted/20 px-4 py-3 text-center">
            <span className="text-sm font-extrabold text-foreground">{monthLabel}</span>
          </div>
          <div className="p-3">
            <div className="mb-2 grid grid-cols-7 gap-1 text-center text-sm font-bold text-muted-foreground">
              {weekdays.map((w) => (
                <div key={w}>{w}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-sm font-semibold">
              {calendarCells.map((date, idx) => {
                if (date === null) return <div key={idx} className="h-7" />;
                const isToday = date === today;
                return (
                  <div
                    key={idx}
                    className={cn(
                      "flex h-7 items-center justify-center rounded-lg",
                      isToday
                        ? "border border-primary/30 bg-primary/10 font-bold text-primary"
                        : "text-foreground"
                    )}
                  >
                    {date}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <p className="rounded-lg border border-dashed border-border/50 bg-muted/20 px-3 py-4 text-center text-xs text-muted-foreground">
          No scheduled HR events yet. Published notices appear in the feed.
        </p>

        {resources.length > 0 && (
          <div>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Quick Resources
            </h3>
            <div className="space-y-2">
              {resources.map((resource, idx) => (
                <a
                  key={idx}
                  href={resource.url}
                  onClick={(e) => {
                    if (resource.url.startsWith("/")) {
                      e.preventDefault();
                      navigate(resource.url);
                    }
                  }}
                  className="flex items-center gap-3 rounded-lg border border-border/40 bg-card/70 p-3 text-sm font-semibold text-foreground transition-all hover:border-primary/20 hover:bg-muted/30 hover:shadow-sm"
                >
                  {resource.icon}
                  <span className="truncate">{resource.label}</span>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
