import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Building2,
  ExternalLink,
  LogOut,
  CreditCard,
  Clock,
  Users,
  UserRound,
  Settings,
  History,
  LifeBuoy,
} from "lucide-react";
import { Button } from "@ui/button";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";
import { cn } from "@/lib/utils";

const navGroups = [
  {
    label: "Overview",
    items: [{ to: "/", label: "Overview", icon: LayoutDashboard }],
  },
  {
    label: "Management",
    items: [
      { to: "/orgs", label: "Organizations", icon: Building2 },
      { to: "/activity", label: "Activity Log", icon: History },
      { to: "/billing", label: "Billing", icon: CreditCard },
      { to: "/trials", label: "Trials", icon: Clock },
      { to: "/support", label: "Support", icon: LifeBuoy },
    ],
  },
  {
    label: "System",
    items: [
      { to: "/users", label: "Platform Users", icon: Users },
      { to: "/profile", label: "Profile", icon: UserRound },
      { to: "/settings", label: "Settings", icon: Settings },
    ],
  },
];
function SectionRail({ label, isFirst }: { label: string; isFirst?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 px-1",
        isFirst ? "pb-3 pt-0.5" : "border-t border-sidebar-border/45 pb-3 pt-5"
      )}
    >
      <span className="shrink-0 text-sm font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/40">
        {label}
      </span>
      <span
        className="h-px min-w-0 flex-1 bg-gradient-to-r from-sidebar-border/80 to-transparent"
        aria-hidden
      />
    </div>
  );
}

function NavIconShell({
  active,
  children,
}: {
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg transition-all duration-200 ring-1 ring-sidebar-border/50",
        active
          ? "bg-sidebar-primary/15 text-foreground ring-sidebar-primary/25 shadow-sm"
          : "bg-sidebar-accent/55 text-sidebar-foreground/70 group-hover/nav:bg-sidebar-accent group-hover/nav:text-sidebar-accent-foreground"
      )}
    >
      {children}
    </span>
  );
}

export function AdminSidebar() {
  const { logout } = usePlatformAuth();
  const location = useLocation();

  const isActive = (to: string) =>
    to === "/" ? location.pathname === "/" : location.pathname.startsWith(to);

  return (
    <aside className="flex h-screen w-[260px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      {/* Brand masthead */}
      <div className="shrink-0 border-b border-sidebar-border/50 bg-sidebar px-3.5 py-4">
        <div className="relative overflow-hidden rounded-xl border border-sidebar-border/60 bg-gradient-to-br from-sidebar-accent/40 via-card/40 to-sidebar/20 p-3 shadow-sm">
          <div
            className="pointer-events-none absolute -right-6 -top-8 size-24 rounded-full bg-sidebar-primary/10 blur-2xl"
            aria-hidden
          />
          <div className="relative">
            <img
              src="/branding/kornest-logo-light.svg"
              alt="Kornest"
              className="h-8 w-auto max-w-full object-contain object-left dark:hidden"
            />
            <img
              src="/branding/kornest-logo-dark.svg"
              alt=""
              aria-hidden
              className="hidden h-8 w-auto max-w-full object-contain object-left dark:block"
            />
            <p className="mt-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-sidebar-foreground/45">
              Console
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent flex-1 overflow-y-auto px-3 pb-4 pt-2">
        {navGroups.map((group, index) => (
          <div key={group.label}>
            <SectionRail label={group.label} isFirst={index === 0} />
            <div className="flex flex-col gap-1 px-0.5">
              {group.items.map((item) => {
                const active = isActive(item.to);
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={cn(
                      "group/nav relative flex w-full items-center gap-2.5 overflow-hidden rounded-lg px-2 py-2 text-left text-[13px] leading-6 transition-all duration-200 ease-out",
                      "outline-none ring-sidebar-ring focus-visible:ring-2",
                      active
                        ? "bg-gradient-to-r from-sidebar-primary/14 via-sidebar-accent/50 to-sidebar-accent/20 font-medium text-foreground shadow-sm ring-1 ring-sidebar-primary/20"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent/45 hover:text-sidebar-accent-foreground"
                    )}
                  >
                    {active ? (
                      <span
                        className="absolute bottom-2 left-0 top-2 w-0.5 rounded-full bg-sidebar-primary-foreground/90"
                        aria-hidden
                      />
                    ) : null}
                    <NavIconShell active={active}>
                      <Icon className="size-4" />
                    </NavIconShell>
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="shrink-0 border-t border-sidebar-border/50 bg-sidebar px-3.5 py-4">
        <div className="flex flex-col gap-2">
          <a
            href={import.meta.env.VITE_CUSTOMER_APP_URL || "http://localhost:8000"}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "group/nav relative flex w-full items-center gap-2.5 overflow-hidden rounded-lg px-2 py-2 text-left text-[13px] leading-6 transition-all duration-200 ease-out",
              "text-sidebar-foreground/70 hover:bg-sidebar-accent/45 hover:text-sidebar-accent-foreground"
            )}
          >
            <NavIconShell>
              <ExternalLink className="size-4" />
            </NavIconShell>
            <span className="min-w-0 flex-1 truncate">Back to app</span>
          </a>

          <Button
            variant="ghost"
            className="group/nav h-auto w-full justify-start gap-2.5 rounded-lg px-2 py-2 text-[13px] font-medium text-sidebar-foreground/70 hover:bg-destructive/10 hover:text-destructive"
            onClick={logout}
          >
            <NavIconShell>
              <LogOut className="size-4" />
            </NavIconShell>
            <span className="min-w-0 flex-1 truncate text-left">Logout</span>
          </Button>
        </div>
      </div>
    </aside>
  );
}
