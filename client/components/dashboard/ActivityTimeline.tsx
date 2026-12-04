import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { Activity } from "lucide-react";
import { DashboardPanel } from "./DashboardPanel";

interface Activity {
  id: string;
  user: {
    name: string;
    avatar?: string;
    initials: string;
  };
  action: string;
  target: string;
  time: string;
  icon?: React.ReactNode;
}

interface ActivityTimelineProps {
  activities: Activity[];
  className?: string;
}

export function ActivityTimeline({ activities, className }: ActivityTimelineProps) {
  return (
    <DashboardPanel accent="amber" padding="lg" className={cn("h-full", className)}>
      <div className="mb-5">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-600">
          <Activity className="size-4" />
          Live feed
        </div>
        <h3 className="text-xl font-extrabold tracking-tight text-foreground">Recent Activity</h3>
      </div>

      <div className="relative flex flex-col gap-6">
        {activities.length > 0 && (
          <div className="absolute bottom-2 left-5 top-2 w-0.5 bg-border/60" />
        )}

        {activities.map((activity) => (
          <div key={activity.id} className="relative flex items-start gap-4">
            <div className="relative z-10">
              <Avatar className="size-10 ring-2 ring-background transition-transform hover:scale-105">
                {activity.user.avatar && <AvatarImage src={activity.user.avatar} />}
                <AvatarFallback className="bg-primary/10 text-sm font-bold text-primary">
                  {activity.user.initials}
                </AvatarFallback>
              </Avatar>
              {activity.icon && (
                <div className="absolute -bottom-1 -right-1 rounded-lg border border-border/40 bg-card p-1 shadow-sm">
                  {activity.icon}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 pt-1">
              <p className="truncate text-sm leading-relaxed text-muted-foreground">
                <span className="font-bold text-foreground">{activity.user.name}</span>{" "}
                {activity.action}{" "}
                <span className="font-bold text-foreground">{activity.target}</span>
              </p>
              <p className="mt-1 text-sm font-semibold text-muted-foreground/70">{activity.time}</p>
            </div>
          </div>
        ))}
      </div>
    </DashboardPanel>
  );
}
