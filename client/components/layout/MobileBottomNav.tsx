import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Briefcase,
  FileText,
  LayoutGrid,
  Lock,
  MoreHorizontal,
  Video,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  appNavItems,
  isNavItemActive,
  mobileBottomPrimaryHrefs,
  mobileMoreNavGroups,
  navTourId,
} from "@/lib/appNavigation";
import { useNavVisibility } from "@/lib/navVisibility";
import { ROUTE_MODULE } from "@/lib/planFeatures";
import { usePlanFeatures } from "@/hooks/usePlanFeatures";
import { useChatUnreadCount } from "@/hooks/useChatUnreadCount";
import { UpgradeModal } from "@/components/billing/UpgradeModal";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

const sideNavLeft = [
  { label: "Projects", href: "/projects", icon: Briefcase },
  { label: "Meetings", href: "/meetings", icon: Video },
] as const;

const centerNav = {
  label: "Task Board",
  href: "/tasks",
  icon: LayoutGrid,
} as const;

const sideNavRight = [
  { label: "Docs & Planning", href: "/docs", icon: FileText },
] as const;

const primaryHrefSet = new Set<string>(mobileBottomPrimaryHrefs);

const bottomNavItemClass =
  "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 py-2 text-[10px] font-semibold leading-tight transition-colors";

function BottomNavIcon({
  icon: Icon,
  isActive,
  badge,
}: {
  icon: React.ComponentType<{ className?: string }>;
  isActive: boolean;
  badge?: number;
}) {
  return (
    <span
      className={cn(
        "relative flex size-8 items-center justify-center rounded-lg transition-colors",
        isActive ? "bg-primary/15 text-primary" : "text-muted-foreground"
      )}
    >
      <Icon className="size-[18px]" />
      {badge !== undefined && (
        <span className="absolute -right-0.5 -top-0.5 flex size-4 min-w-4 items-center justify-center rounded-full bg-primary px-0.5 text-[8px] font-extrabold text-primary-foreground">
          {badge > 9 ? "9+" : badge}
        </span>
      )}
    </span>
  );
}

function BottomNavLink({
  href,
  label,
  icon,
  isActive,
  onClick,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: boolean;
  onClick?: () => void;
}) {
  return (
    <Link
      to={href}
      onClick={onClick}
      className={cn(
        bottomNavItemClass,
        isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
      )}
      aria-current={isActive ? "page" : undefined}
    >
      <BottomNavIcon icon={icon} isActive={isActive} />
      <span className="max-w-full truncate">{label}</span>
    </Link>
  );
}

function BottomNavButton({
  label,
  icon,
  isActive,
  onClick,
  badge,
  ariaLabel,
  ariaExpanded,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: boolean;
  onClick: () => void;
  badge?: number;
  ariaLabel?: string;
  ariaExpanded?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        bottomNavItemClass,
        isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
      )}
      aria-label={ariaLabel ?? label}
      aria-expanded={ariaExpanded}
    >
      <BottomNavIcon icon={icon} isActive={isActive} badge={badge} />
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
}

function BottomNavCenterLink({
  href,
  label,
  icon: Icon,
  isActive,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: boolean;
}) {
  return (
    <Link
      to={href}
      className={cn(
        "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 pb-2 pt-0",
        isActive ? "text-primary" : "text-muted-foreground"
      )}
      aria-current={isActive ? "page" : undefined}
    >
      <span
        className={cn(
          "-mt-5 flex size-12 items-center justify-center rounded-2xl shadow-[0_4px_16px_rgba(2,86,255,0.35)] transition-all",
          isActive
            ? "bg-primary text-primary-foreground ring-4 ring-primary/25"
            : "bg-primary text-primary-foreground hover:brightness-110"
        )}
      >
        <Icon className="size-5" />
      </span>
      <span className="max-w-full truncate text-[10px] font-bold leading-tight">{label}</span>
    </Link>
  );
}

export function MobileBottomNav() {
  const location = useLocation();
  const { isNavRouteVisible } = useNavVisibility();
  const { hasModule, isLoading: planLoading } = usePlanFeatures();
  const { unreadCount: chatUnreadCount } = useChatUnreadCount();
  const [moreOpen, setMoreOpen] = useState(false);
  const [upgradeModule, setUpgradeModule] = useState<string | null>(null);

  const visibleNavItems = useMemo(
    () => appNavItems.filter((item) => isNavRouteVisible(item.href)),
    [isNavRouteVisible]
  );

  const visibleSideNavLeft = useMemo(
    () =>
      sideNavLeft.filter((item) =>
        visibleNavItems.some((nav) => nav.href === item.href)
      ),
    [visibleNavItems]
  );

  const showCenterNav = visibleNavItems.some((nav) => nav.href === centerNav.href);

  const visibleSideNavRight = useMemo(
    () =>
      sideNavRight.filter((item) =>
        visibleNavItems.some((nav) => nav.href === item.href)
      ),
    [visibleNavItems]
  );

  const moreNavItems = useMemo(
    () => visibleNavItems.filter((item) => !primaryHrefSet.has(item.href)),
    [visibleNavItems]
  );

  const groupedMoreNav = useMemo(() => {
    const grouped = mobileMoreNavGroups
      .map((group) => ({
        ...group,
        items: group.hrefs
          .map((href) => moreNavItems.find((item) => item.href === href))
          .filter((item): item is (typeof moreNavItems)[number] => !!item),
      }))
      .filter((group) => group.items.length > 0);

    const coveredHrefs = new Set(
      grouped.flatMap((group) => group.items.map((item) => item.href))
    );
    const uncategorized = moreNavItems.filter((item) => !coveredHrefs.has(item.href));

    if (uncategorized.length > 0) {
      grouped.push({ label: "Other", hrefs: [], items: uncategorized });
    }

    return grouped;
  }, [moreNavItems]);

  const isMoreActive = useMemo(
    () =>
      moreNavItems.some((item) => isNavItemActive(location.pathname, item.href)),
    [location.pathname, moreNavItems]
  );

  const moreBadge =
    chatUnreadCount > 0 && moreNavItems.some((item) => item.href === "/chat")
      ? chatUnreadCount
      : undefined;

  const renderMoreItem = (item: (typeof moreNavItems)[number]) => {
    const isActive = isNavItemActive(location.pathname, item.href);
    const module = ROUTE_MODULE[item.href] ?? null;
    const locked =
      item.href !== "/teams" &&
      !planLoading &&
      module !== null &&
      !hasModule(module);
    const badge =
      item.href === "/chat" && chatUnreadCount > 0 ? chatUnreadCount : undefined;

    const rowClass = cn(
      "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors",
      locked
        ? "text-muted-foreground/70"
        : isActive
          ? "border border-primary/20 bg-primary/10 text-primary"
          : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
    );

    const content = (
      <>
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-lg [&>svg]:size-4",
            isActive && !locked
              ? "bg-primary/15 text-primary"
              : "bg-muted/60 text-muted-foreground"
          )}
        >
          {item.icon}
        </span>
        <span className="truncate">{item.label}</span>
        {badge !== undefined && (
          <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full border border-primary/20 bg-primary/10 px-1.5 text-[9px] font-extrabold text-primary">
            {badge > 99 ? "99+" : badge}
          </span>
        )}
        {locked && <Lock className="ml-auto size-3.5 text-muted-foreground/60" />}
      </>
    );

    if (locked) {
      return (
        <button
          key={item.href}
          type="button"
          className={rowClass}
          onClick={() => setUpgradeModule(module)}
          data-tour={navTourId(item.href)}
        >
          {content}
        </button>
      );
    }

    return (
      <Link
        key={item.href}
        to={item.href}
        className={rowClass}
        onClick={() => setMoreOpen(false)}
        data-tour={navTourId(item.href)}
      >
        {content}
      </Link>
    );
  };

  const hasNavItems =
    visibleSideNavLeft.length > 0 ||
    showCenterNav ||
    visibleSideNavRight.length > 0 ||
    moreNavItems.length > 0;

  if (!hasNavItems) {
    return null;
  }

  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border/40 bg-card/95 pt-1 shadow-[0_-4px_24px_rgba(15,23,42,0.06)] backdrop-blur-md md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        aria-label="Mobile navigation"
      >
        <div className="flex items-end justify-around px-1">
          {visibleSideNavLeft.map((item) => (
            <BottomNavLink
              key={item.href}
              href={item.href}
              label={item.label}
              icon={item.icon}
              isActive={isNavItemActive(location.pathname, item.href)}
            />
          ))}

          {showCenterNav && (
            <BottomNavCenterLink
              href={centerNav.href}
              label={centerNav.label}
              icon={centerNav.icon}
              isActive={isNavItemActive(location.pathname, centerNav.href)}
            />
          )}

          {visibleSideNavRight.map((item) => (
            <BottomNavLink
              key={item.href}
              href={item.href}
              label={item.label}
              icon={item.icon}
              isActive={isNavItemActive(location.pathname, item.href)}
            />
          ))}

          {moreNavItems.length > 0 && (
            <BottomNavButton
              label="More"
              icon={MoreHorizontal}
              isActive={isMoreActive || moreOpen}
              onClick={() => setMoreOpen(true)}
              badge={moreBadge}
              ariaLabel="More navigation"
              ariaExpanded={moreOpen}
            />
          )}
        </div>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent
          side="bottom"
          className="flex max-h-[min(85vh,640px)] flex-col rounded-t-2xl border-border/40 p-0 md:hidden"
        >
          <SheetHeader className="shrink-0 border-b border-border/40 px-4 py-4 text-left">
            <SheetTitle className="text-base font-bold">More</SheetTitle>
          </SheetHeader>
          <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="flex flex-col gap-5 px-3 py-4">
              {groupedMoreNav.map((group) => (
                <div key={group.label}>
                  <h4 className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground/70">
                    {group.label}
                  </h4>
                  <div className="flex flex-col gap-0.5">
                    {group.items.map(renderMoreItem)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <UpgradeModal
        open={upgradeModule !== null}
        onOpenChange={(open) => !open && setUpgradeModule(null)}
        module={upgradeModule ?? undefined}
      />
    </>
  );
}
