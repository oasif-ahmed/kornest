import * as React from "react";
import { cn } from "@/lib/utils";
import { UI_PANEL, UI_PANEL_PADDING } from "@/lib/ui-layers";

type PanelAccent = "primary" | "violet" | "emerald" | "amber" | "none";

const accentGradients: Record<Exclude<PanelAccent, "none">, string> = {
  primary: "from-primary/50 via-primary/15 to-transparent",
  violet: "from-violet-500/50 via-violet-500/15 to-transparent",
  emerald: "from-emerald-500/50 via-emerald-500/15 to-transparent",
  amber: "from-amber-500/50 via-amber-500/15 to-transparent",
};

export interface PanelProps extends React.HTMLAttributes<HTMLDivElement> {
  accent?: PanelAccent;
  padded?: boolean;
}

const Panel = React.forwardRef<HTMLDivElement, PanelProps>(
  ({ className, accent = "none", padded = true, children, ...props }, ref) => (
    <div ref={ref} className={cn(UI_PANEL, padded && UI_PANEL_PADDING, className)} {...props}>
      {accent !== "none" && (
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r",
            accentGradients[accent]
          )}
          aria-hidden
        />
      )}
      <div className="relative z-10">{children}</div>
    </div>
  )
);
Panel.displayName = "Panel";

export { Panel };
