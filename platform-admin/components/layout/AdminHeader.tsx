import { useCallback } from "react";
import { Moon, Shield, Sun } from "lucide-react";
import { Button } from "@ui/button";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";
import { cn } from "@/lib/utils";
import { BRAND_CONSOLE_NAME } from "@shared/brand";

interface AdminHeaderProps {
  title: string;
}

export function AdminHeader({ title }: AdminHeaderProps) {
  const { user } = usePlatformAuth();

  const toggleTheme = useCallback(() => {
    const isDark = document.documentElement.classList.contains("dark");
    if (isDark) {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    } else {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    }
  }, []);

  const userInitial = user?.email?.[0]?.toUpperCase() ?? "A";

  return (
    <header className="relative shrink-0 border-b border-border/40 bg-card/80 px-6 py-4 backdrop-blur-md shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:px-8">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/25 to-transparent"
        aria-hidden
      />

      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex items-center gap-3 sm:gap-4">
          <div className="hidden size-10 shrink-0 items-center justify-center rounded-lg border border-primary/15 bg-primary/10 text-primary sm:flex">
            <Shield className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              {BRAND_CONSOLE_NAME}
            </p>
            <h1 className="truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {title}
            </h1>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {user ? (
            <>
              <div className="hidden items-center gap-2.5 rounded-lg border border-border/50 bg-muted/40 px-3 py-2 md:flex">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border/40 bg-card text-xs font-bold text-primary shadow-sm">
                  {userInitial}
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Signed in as
                  </p>
                  <p className="max-w-[12rem] truncate text-sm font-semibold text-foreground">
                    {user.email}
                  </p>
                </div>
              </div>
              <div className="flex max-w-[9rem] items-center gap-2 rounded-lg border border-border/50 bg-muted/40 px-2.5 py-1.5 md:hidden">
                <div className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border/40 bg-card text-[10px] font-bold text-primary">
                  {userInitial}
                </div>
                <p className="truncate text-xs font-medium text-foreground">{user.email}</p>
              </div>
            </>
          ) : null}

          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            className={cn(
              "relative size-9 rounded-lg border border-border/50 bg-background/80 text-muted-foreground",
              "hover:border-primary/20 hover:bg-primary/5 hover:text-foreground"
            )}
            aria-label="Toggle theme"
          >
            <Sun className="size-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute size-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          </Button>
        </div>
      </div>
    </header>
  );
}
