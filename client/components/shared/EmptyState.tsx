import { Link } from "react-router-dom";
import { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type EmptyStateAction =
  | {
      label: string;
      onClick: () => void;
      variant?: "default" | "outline";
    }
  | {
      label: string;
      to: string;
      variant?: "default" | "outline";
    };

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actions?: EmptyStateAction[];
  className?: string;
  minHeight?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actions = [],
  className,
  minHeight = "min-h-[16rem]",
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "relative flex flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed border-border/50 bg-muted/10 px-6 py-12 text-center",
        minHeight,
        className
      )}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,hsl(var(--primary)/0.06),transparent_60%)]" />
      <div className="relative mb-4 flex size-16 items-center justify-center rounded-lg border border-border/40 bg-card/80">
        <Icon size={28} className="text-muted-foreground" />
      </div>
      <p className="relative text-sm font-bold text-foreground">{title}</p>
      <p className="relative mt-1.5 max-w-md text-sm text-muted-foreground">{description}</p>
      {actions.length > 0 && (
        <div className="relative mt-6 flex flex-wrap items-center justify-center gap-2">
          {actions.map((action) => {
            const variant = action.variant ?? "default";
            if ("to" in action) {
              return (
                <Button key={action.label} variant={variant} asChild>
                  <Link to={action.to}>{action.label}</Link>
                </Button>
              );
            }
            return (
              <Button key={action.label} variant={variant} onClick={action.onClick}>
                {action.label}
              </Button>
            );
          })}
        </div>
      )}
    </div>
  );
}
