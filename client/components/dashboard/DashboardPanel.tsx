import { cn } from "@/lib/utils";
import { Panel } from "@/components/ui/panel";

interface DashboardPanelProps {
  children: React.ReactNode;
  className?: string;
  accent?: "primary" | "violet" | "emerald" | "amber" | "none";
  /** @deprecated Panel layer uses unified padding (`ui-panel-padding`). */
  padding?: "sm" | "md" | "lg";
}

export function DashboardPanel({
  children,
  className,
  accent = "primary",
}: DashboardPanelProps) {
  return (
    <Panel accent={accent} className={className}>
      <div
        className="pointer-events-none absolute -right-8 -top-8 size-32 rounded-lg bg-primary/[0.04] blur-2xl"
        aria-hidden
      />
      {children}
    </Panel>
  );
}
