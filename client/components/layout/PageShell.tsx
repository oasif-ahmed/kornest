import { cn } from "@/lib/utils";
import { UI_SHELL_BG, UI_SHELL_INNER, UI_SHELL_PAGE } from "@/lib/ui-layers";

interface PageShellProps {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  withBackground?: boolean;
}

export function PageShell({
  children,
  className,
  innerClassName,
  withBackground = true,
}: PageShellProps) {
  return (
    <div className={cn(UI_SHELL_PAGE, className)}>
      {withBackground && <div className={UI_SHELL_BG} aria-hidden />}
      <div className={cn(UI_SHELL_INNER, innerClassName)}>{children}</div>
    </div>
  );
}
