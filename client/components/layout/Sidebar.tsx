import { Link, useLocation } from "react-router-dom";
import { Logo } from "@/components/shared/Logo";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { Lock, CreditCard } from "lucide-react";
import {
  appNavGroups,
  appNavItems,
  isNavItemActive,
  navTourId,
  type AppNavItem,
} from "@/lib/appNavigation";
import { useNavVisibility } from "@/lib/navVisibility";
import { ROUTE_MODULE } from "@/lib/planFeatures";
import { usePlanFeatures } from "@/hooks/usePlanFeatures";
import { useChatUnreadCount } from "@/hooks/useChatUnreadCount";
import { UpgradeModal } from "@/components/billing/UpgradeModal";
import { useSidebar } from "@/contexts/SidebarContext";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useEffect, useMemo, useState } from "react";

interface SidebarProps {
  className?: string;
}

type SidebarVariant = "full" | "icon";

type NavItem = AppNavItem;

const navItems = appNavItems;
const navGroups = appNavGroups;

const sidebarShellClass =
  "flex h-screen flex-col border-r border-sidebar-border bg-sidebar/95 backdrop-blur-md shadow-[1px_0_12px_rgba(15,23,42,0.04)]";

function NavLinkContent({
  icon,
  label,
  isActive,
  locked,
  badge,
  badgeVariant,
  variant = "full",
}: {
  icon: React.ReactNode;
  label: string;
  isActive: boolean;
  locked?: boolean;
  badge?: number;
  badgeVariant?: "warning" | "default";
  variant?: SidebarVariant;
}) {
  const iconWrapper = (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-lg transition-all duration-200 [&>svg]:size-4",
        variant === "icon" ? "size-9" : "size-8",
        isActive
          ? "bg-primary/15 text-primary"
          : "bg-muted/60 text-muted-foreground group-hover:bg-muted group-hover:text-foreground"
      )}
    >
      {icon}
      {variant === "icon" && badge !== undefined && (
        <span
          className={cn(
            "absolute -right-0.5 -top-0.5 flex size-4 min-w-4 items-center justify-center rounded-full px-0.5 text-[8px] font-extrabold leading-none",
            badgeVariant === "warning"
              ? "bg-amber-500 text-white"
              : "bg-primary text-primary-foreground"
          )}
        >
          {badge > 9 ? "9+" : badge}
        </span>
      )}
      {variant === "icon" && locked && (
        <Lock className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-card text-muted-foreground/70" />
      )}
    </span>
  );

  if (variant === "icon") {
    return iconWrapper;
  }

  return (
    <>
      {iconWrapper}
      <span className="truncate">{label}</span>
      {badge !== undefined && (
        <span
          className={cn(
            "ml-auto flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[9px] font-extrabold",
            badgeVariant === "warning"
              ? "bg-amber-500 text-white"
              : "border border-primary/20 bg-primary/10 text-primary"
          )}
        >
          {badge > 99 ? "99+" : badge}
        </span>
      )}
      {locked && <Lock className="ml-auto size-3.5 text-muted-foreground/60" />}
      {isActive && !locked && badge === undefined && (
        <span className="ml-auto size-1.5 rounded-full bg-primary shadow-[0_0_6px_hsl(var(--primary)/0.6)]" />
      )}
    </>
  );
}

function navItemClass(isActive: boolean, locked?: boolean, variant: SidebarVariant = "full") {
  return cn(
    "group relative flex w-full items-center rounded-lg text-sm font-semibold transition-all duration-200",
    variant === "icon"
      ? "justify-center px-2 py-2"
      : "gap-3 px-3 py-2.5",
    locked
      ? "cursor-pointer text-muted-foreground/70 opacity-75 hover:bg-muted/50 hover:opacity-100"
      : isActive && variant !== "icon"
        ? "border border-primary/20 bg-primary/10 text-primary shadow-sm"
        : "border border-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground"
  );
}

function SidebarContent({
  variant = "full",
  className,
  onNavigate,
}: {
  variant?: SidebarVariant;
  className?: string;
  onNavigate?: () => void;
}) {
  const { user } = useAuth();
  const location = useLocation();
  const { isNavRouteVisible, isLoading: navSettingsLoading } = useNavVisibility();
  const { hasModule, isLoading: planLoading } = usePlanFeatures();
  const [upgradeModule, setUpgradeModule] = useState<string | null>(null);
  const { unreadCount: chatUnreadCount } = useChatUnreadCount();

  const visibleNavItems = useMemo(
    () => navItems.filter((item) => isNavRouteVisible(item.href)),
    [isNavRouteVisible, navSettingsLoading]
  );

  const groupedNav = useMemo(
    () =>
      navGroups
        .map((group) => ({
          ...group,
          items: group.hrefs
            .map((href) => visibleNavItems.find((item) => item.href === href))
            .filter((item): item is NavItem => !!item),
        }))
        .filter((group) => group.items.length > 0),
    [visibleNavItems]
  );

  const wrapWithTooltip = (key: string, node: React.ReactElement, label: string) => {
    if (variant !== "icon") return node;

    return (
      <Tooltip key={key}>
        <TooltipTrigger asChild>{node}</TooltipTrigger>
        <TooltipContent side="right" className="font-medium">
          {label}
        </TooltipContent>
      </Tooltip>
    );
  };

  const renderMainNavItem = (item: NavItem) => {
    const isActive = isNavItemActive(location.pathname, item.href);
    const module = ROUTE_MODULE[item.href] ?? null;
    const locked =
      item.href !== "/teams" &&
      !planLoading &&
      module !== null &&
      !hasModule(module);
    const linkClass = navItemClass(isActive, locked, variant);
    const badge =
      item.href === "/chat" && chatUnreadCount > 0 ? chatUnreadCount : undefined;

    if (locked) {
      return wrapWithTooltip(
        item.href,
        <button
          type="button"
          onClick={() => setUpgradeModule(module)}
          className={linkClass}
          data-tour={navTourId(item.href)}
          id={navTourId(item.href) ? `tour-${navTourId(item.href)}` : undefined}
        >
          <NavLinkContent
            icon={item.icon}
            label={item.label}
            isActive={false}
            locked
            variant={variant}
          />
        </button>,
        item.label
      );
    }

    return wrapWithTooltip(
      item.href,
      <Link
        to={item.href}
        className={linkClass}
        data-tour={navTourId(item.href)}
        id={navTourId(item.href) ? `tour-${navTourId(item.href)}` : undefined}
        onClick={onNavigate}
      >
        <NavLinkContent
          icon={item.icon}
          label={item.label}
          isActive={isActive}
          badge={badge}
          variant={variant}
        />
      </Link>,
      item.label
    );
  };

  return (
    <div className={cn("flex h-full flex-col", className)}>
      <div
        className={cn(
          "border-b border-sidebar-border",
          variant === "icon" ? "flex justify-center p-3" : "p-5"
        )}
      >
        <div className="flex items-center justify-center">
          <Logo
            size={variant === "icon" ? "sm" : "md"}
            href="/dashboard"
            iconOnly={variant === "icon"}
            className="transition-opacity group-hover:opacity-90"
          />
        </div>

        {variant === "full" && user?.organizationName && (
          <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-border/40 bg-muted/40 px-3 py-2.5 transition-colors hover:border-border/60">
            <div className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border/40 bg-card text-[11px] font-bold text-primary shadow-sm">
              {user.organizationName[0].toUpperCase()}
            </div>
            <div className="flex min-w-0 flex-col">
              <span className="mb-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Organization
              </span>
              <span
                className="truncate text-[13px] font-bold leading-none text-foreground"
                title={user.organizationName}
              >
                {user.organizationName}
              </span>
            </div>
          </div>
        )}
      </div>

      <nav
        className={cn(
          "scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent flex-1 overflow-y-auto py-4 pb-6",
          variant === "icon" ? "px-2" : "px-3"
        )}
      >
        <div className={cn("flex flex-col", variant === "icon" ? "gap-3" : "gap-6")}>
          {groupedNav.map((group, groupIndex) => (
            <div
              key={group.label}
              {...(group.tourId ? { "data-tour": group.tourId } : {})}
              className={cn(variant === "icon" && groupIndex > 0 && "border-t border-sidebar-border/60 pt-3")}
            >
              {variant === "full" && (
                <h4 className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground/70">
                  {group.label}
                </h4>
              )}
              <div className={cn("flex flex-col", variant === "icon" ? "gap-1" : "gap-0.5")}>
                {group.items.map(renderMainNavItem)}
              </div>
            </div>
          ))}
        </div>
      </nav>

      <div className={cn("border-t border-sidebar-border", variant === "icon" ? "p-2" : "p-4")}>
        {variant === "full" ? (
          <Link
            to="/settings?tab=billing"
            className="group block rounded-lg border border-primary/20 bg-gradient-to-br from-primary/5 to-transparent p-4 transition-all duration-300 hover:border-primary/35 hover:shadow-[0_8px_24px_rgba(2,86,255,0.08)]"
            onClick={onNavigate}
          >
            <div className="flex items-start gap-3">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform group-hover:scale-105">
                <CreditCard className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground">Plan & usage</p>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  View plan, storage & upgrade
                </p>
              </div>
            </div>
          </Link>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                to="/settings?tab=billing"
                className="flex size-10 items-center justify-center rounded-lg border border-primary/20 bg-primary/5 text-primary transition-colors hover:bg-primary/10"
                onClick={onNavigate}
              >
                <CreditCard className="size-4" />
              </Link>
            </TooltipTrigger>
            <TooltipContent side="right">Plan & usage</TooltipContent>
          </Tooltip>
        )}
      </div>

      <UpgradeModal
        open={upgradeModule !== null}
        onOpenChange={(open) => !open && setUpgradeModule(null)}
        module={upgradeModule ?? undefined}
      />
    </div>
  );
}

export function Sidebar({ className }: SidebarProps) {
  const { mobileOpen, setMobileOpen, sidebarExpanded } = useSidebar();
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, setMobileOpen]);

  return (
    <TooltipProvider delayDuration={0}>
      {/* Tablet — fixed icon rail; full nav opens in drawer */}
      <aside
        className={cn(
          sidebarShellClass,
          "hidden w-[4.25rem] overflow-hidden md:flex lg:hidden",
          className
        )}
      >
        <SidebarContent variant="icon" />
      </aside>

      {/* Desktop — collapsible sidebar */}
      <aside
        className={cn(
          sidebarShellClass,
          "hidden overflow-hidden transition-[width] duration-300 ease-in-out lg:flex",
          sidebarExpanded ? "w-64" : "w-[4.25rem]",
          className
        )}
      >
        <SidebarContent variant={sidebarExpanded ? "full" : "icon"} />
      </aside>

      {/* Mobile + tablet — navigation drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="w-64 max-w-[85vw] border-sidebar-border bg-sidebar p-0 sm:max-w-none [&>button]:right-3 [&>button]:top-3"
        >
          <SidebarContent variant="full" onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>
    </TooltipProvider>
  );
}
