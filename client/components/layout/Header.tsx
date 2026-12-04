import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Moon,
  Sun,
  LogOut,
  Settings,
  Bell,
  Search,
  Check,
  MessageSquare,
  Calendar,
  ClipboardList,
  Users,
  Trash2,
  Megaphone,
  CalendarDays,
  PanelRightOpen,
} from "lucide-react";
import { Logo } from "@/components/shared/Logo";
import { cn } from "@/lib/utils";
import { useSidebar } from "@/contexts/SidebarContext";
import {
  isDarkModeActive,
  toggleTheme as toggleThemePreference,
} from "@/lib/theme";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import {
  formatNotificationTime,
  getNotificationIconType,
  useNotifications,
} from "@/hooks/useNotifications";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { AppNotification } from "@shared/notification";
import { format } from "date-fns";
const iconButtonClass =
  "relative size-9 rounded-lg text-muted-foreground transition-all duration-200 hover:bg-primary/10 hover:text-primary";

const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  projects: "Projects",
  tasks: "Board",
  backlog: "Backlog",
  chat: "Chat",
  meetings: "Meetings",
  room: "Room",
  teams: "Teams",
  settings: "Settings",
  reports: "Reports",
  docs: "Docs & Planning",
  noticeboard: "Noticeboard",
  leave: "Leave Management",
  apply: "Apply for leave",
  support: "Support Center",
};

const LEAVE_TAB_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  approvals: "Pending approvals",
  calendar: "Leave calendar",
  history: "Leave history",
  requests: "My requests",
  balance: "My balance",
  reports: "Monthly reports",
  policies: "Leave policies",
  export: "Export data",
};

const SETTINGS_TAB_LABELS: Record<string, string> = {
  profile: "Profile",
  billing: "Billing",
  security: "Security",
  notifications: "Notifications",
  appearance: "Appearance",
  privacy: "Privacy",
  integrations: "Integrations",
};

const SUPPORT_TAB_LABELS: Record<string, string> = {
  help: "Help",
  requests: "My requests",
  contact: "Contact support",
};

const DETAIL_SEGMENT_LABELS: Record<string, string> = {
  projects: "Project details",
  teams: "Team details",
  meetings: "Meeting room",
  docs: "Document",
};

type HeaderCrumb = { label: string; href?: string };

function isDynamicSegment(segment: string): boolean {
  return /^[0-9a-f-]{8,}$/i.test(segment) || /^\d+$/.test(segment);
}

function buildHeaderBreadcrumbs(pathname: string, searchParams: URLSearchParams): HeaderCrumb[] {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return [{ label: "Dashboard" }];

  const crumbs: HeaderCrumb[] = [];
  let path = "";

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    path += `/${segment}`;

    if (isDynamicSegment(segment)) {
      const parentPath = segments.slice(0, i).join("/");
      const parentSegment = segments[i - 1];
      crumbs.push({
        label: DETAIL_SEGMENT_LABELS[segments[i - 1]] ?? "Details",
        href: i < segments.length - 1 ? `/${parentPath}` : undefined,
      });
      continue;
    }

    const label = SEGMENT_LABELS[segment] ?? segment.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    crumbs.push({
      label,
      href: i < segments.length - 1 ? path : undefined,
    });
  }

  if (pathname.startsWith("/settings")) {
    const tab = searchParams.get("tab");
    if (tab && SETTINGS_TAB_LABELS[tab]) {
      if (crumbs.length === 1) {
        crumbs[0] = { label: crumbs[0].label, href: "/settings" };
      }
      crumbs.push({ label: SETTINGS_TAB_LABELS[tab] });
    }
  }

  if (pathname === "/leave") {
    const tab = searchParams.get("tab");
    if (tab && tab !== "dashboard" && LEAVE_TAB_LABELS[tab]) {
      if (crumbs.length === 1) {
        crumbs[0] = { label: crumbs[0].label, href: "/leave" };
      }
      crumbs.push({ label: LEAVE_TAB_LABELS[tab] });
    }
  }

  if (pathname === "/support") {
    const tab = searchParams.get("tab");
    if (tab && tab !== "help" && SUPPORT_TAB_LABELS[tab]) {
      if (crumbs.length === 1) {
        crumbs[0] = { label: crumbs[0].label, href: "/support" };
      }
      crumbs.push({ label: SUPPORT_TAB_LABELS[tab] });
    }
  }

  return crumbs;
}

function getNotificationIcon(kind: ReturnType<typeof getNotificationIconType>) {
  if (kind === "notice") return Megaphone;
  if (kind === "message") return MessageSquare;
  if (kind === "task") return ClipboardList;
  if (kind === "meeting" || kind === "leave") return Calendar;
  return Users;
}

function getNotificationIconClass(kind: ReturnType<typeof getNotificationIconType>) {
  if (kind === "notice" || kind === "message") return "bg-primary/10 text-primary";
  if (kind === "task") return "bg-emerald-500/10 text-emerald-600";
  if (kind === "leave") return "bg-violet-500/10 text-violet-600";
  if (kind === "meeting") return "bg-muted text-foreground";
  return "bg-amber-500/10 text-amber-600";
}

/** Notifications, theme toggle, and profile dropdown — shared with MeetingRoom lobby header. */
export function HeaderUserActions({
  onOpenSearch,
  className,
}: {
  onOpenSearch?: () => void;
  className?: string;
}) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { profile, initials, displayName } = useProfile();
  const [isDark, setIsDark] = useState(false);
  const {
    notifications,
    unreadCount,
    isOpen: isNotificationsOpen,
    setIsOpen: setIsNotificationsOpen,
    markAllRead,
    dismiss,
    dismissAll,
    handleNotificationClick,
    isLoading: notificationsLoading,
  } = useNotifications();

  useEffect(() => {
    setIsDark(isDarkModeActive());

    const observer = new MutationObserver(() => {
      setIsDark(isDarkModeActive());
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, []);

  const toggleTheme = () => {
    toggleThemePreference();
    setIsDark(isDarkModeActive());
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className={cn("flex shrink-0 items-center gap-1 sm:gap-1.5", className)}>
      <Popover open={isNotificationsOpen} onOpenChange={setIsNotificationsOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" className={iconButtonClass}>
            <Bell className="size-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-[9px] font-extrabold text-primary-foreground shadow-sm shadow-primary/30">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-[min(20rem,calc(100vw-2rem))] overflow-hidden border-border/60 p-0 shadow-[0_12px_40px_rgba(15,23,42,0.12)] sm:w-80"
        >
          <div className="flex items-center justify-between border-b border-border/40 bg-muted/30 px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-foreground">Notifications</h3>
              {unreadCount > 0 && (
                <p className="text-[10px] font-medium text-muted-foreground">{unreadCount} unread</p>
              )}
            </div>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-sm font-semibold text-primary hover:bg-primary/10 hover:text-primary"
                onClick={() => markAllRead()}
              >
                <Check className="mr-1 size-3.5" />
                Mark all read
              </Button>
            )}
          </div>
          <ScrollArea className="h-[300px]">
            {notificationsLoading && notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
                <p className="text-sm font-medium">Loading notifications...</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
                <div className="mb-3 flex size-12 items-center justify-center rounded-lg bg-muted/60">
                  <Bell className="size-5 opacity-50" />
                </div>
                <p className="text-sm font-medium">No notifications</p>
                <p className="mt-1 text-sm">You're all caught up</p>
              </div>
            ) : (
              <div className="divide-y divide-border/40">
                {notifications.map((notification: AppNotification) => {
                  const iconKind = getNotificationIconType(notification.type);
                  const Icon = getNotificationIcon(iconKind);

                  return (
                    <div
                      key={notification.id}
                      className={cn(
                        "group flex cursor-pointer gap-3 px-4 py-3 transition-colors hover:bg-muted/50",
                        !notification.read && "bg-primary/5"
                      )}
                      onClick={() => handleNotificationClick(notification, navigate)}
                    >
                      <div
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-lg",
                          getNotificationIconClass(iconKind)
                        )}
                      >
                        <Icon className="size-3.5" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "text-sm",
                            !notification.read
                              ? "font-bold text-foreground"
                              : "font-medium text-muted-foreground"
                          )}
                        >
                          {notification.title}
                        </p>
                        <p className="truncate text-sm text-muted-foreground">{notification.body}</p>
                        <p className="mt-1 text-[10px] font-medium text-muted-foreground/70">
                          {formatNotificationTime(notification.createdAt)}
                        </p>
                      </div>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation();
                          dismiss(notification.id);
                        }}
                      >
                        <Trash2 className="size-3" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollArea>
          <div className="border-t border-border/40 bg-muted/20 p-2">
            <Button
              variant="ghost"
              className="w-full text-sm font-semibold text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              onClick={() => dismissAll()}
            >
              Clear all notifications
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      {onOpenSearch && (
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenSearch}
          title="Search"
          className={`${iconButtonClass} lg:hidden`}
        >
          <Search className="size-[18px]" />
        </Button>
      )}

      <Button
        variant="ghost"
        size="icon"
        onClick={toggleTheme}
        title="Toggle theme"
        className={iconButtonClass}
      >
        {isDark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="relative ml-1 size-10 rounded-lg p-0 hover:bg-primary/10"
          >
            <Avatar key={profile.avatarUrl} className="size-9 ring-2 ring-primary/20 ring-offset-2 ring-offset-card">
              {profile.avatarUrl && <AvatarImage src={profile.avatarUrl} alt="Profile" />}
              <AvatarFallback className="bg-primary text-sm font-bold text-primary-foreground">
                {initials}
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56 border-border/60 shadow-[0_12px_40px_rgba(15,23,42,0.12)]">
          <DropdownMenuLabel className="flex flex-col gap-1 p-3">
            <p className="font-bold text-foreground">{displayName}</p>
            <p className="text-sm text-muted-foreground">{profile.email}</p>
            {user?.organizationName && (
              <span className="mt-1 inline-flex w-fit items-center rounded-full border border-border/40 bg-muted/50 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                {user.organizationName}
              </span>
            )}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => navigate("/settings")}
            className="cursor-pointer font-medium focus:bg-primary/10 focus:text-primary"
          >
            <Settings className="mr-2 size-4" />
            Settings
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={handleLogout}
            className="cursor-pointer font-medium text-destructive focus:bg-destructive/10 focus:text-destructive"
          >
            <LogOut className="mr-2 size-4" />
            Logout
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function Header({ onOpenSearch }: { onOpenSearch?: () => void }) {
  const { user } = useAuth();
  const { profile } = useProfile();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const { setMobileOpen } = useSidebar();
  const [now, setNow] = useState(() => new Date());
  const searchShortcut =
    typeof navigator !== "undefined" && /Mac/i.test(navigator.platform) ? "⌘K" : "Ctrl+K";
  const breadcrumbs = useMemo(
    () => buildHeaderBreadcrumbs(pathname, searchParams),
    [pathname, searchParams]
  );

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  function getGreeting() {
    const hour = now.getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  }

  const formatLocalTime = () => {
    try {
      return new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
        timeZone: profile.timezone || undefined,
      }).format(now);
    } catch {
      return now.toLocaleTimeString();
    }
  };

  const firstName = user?.firstName || "there";

  const tabletDrawerButtonClass =
    "size-9 shrink-0 border border-border/60 bg-background text-muted-foreground shadow-sm hover:border-primary/30 hover:bg-muted hover:text-foreground";

  return (
    <header className="relative border-b border-border/40 bg-card/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] backdrop-blur-md">
      <div className="flex min-w-0 items-start gap-2 px-4 py-3 sm:gap-3 md:items-center md:px-6 md:py-3.5">
        <div className="mt-1 flex shrink-0 items-center gap-2 lg:hidden">
          <div className="md:hidden">
            <Logo size="sm" href="/dashboard" />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(tabletDrawerButtonClass, "hidden md:inline-flex lg:hidden")}
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            title="Open navigation menu"
          >
            <PanelRightOpen className="size-4" />
          </Button>
        </div>

        <div className="hidden min-w-0 flex-1 md:block lg:max-w-[38%] xl:max-w-[42%]">
          <h1 className="truncate text-base font-extrabold tracking-tight text-foreground sm:text-lg md:text-xl lg:text-3xl">
            {getGreeting()}, <span className="text-primary">{firstName}</span>
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground sm:mt-1 sm:gap-2 sm:text-sm">
            <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-border/40 bg-muted/50 px-2 py-0.5 font-semibold text-primary sm:gap-1.5 sm:px-2.5">
              <CalendarDays className="size-3 shrink-0 sm:size-3.5" />
              <span className="truncate font-semibold text-muted-foreground">
                <span className="hidden min-[480px]:inline">{format(now, "EEEE, MMM d")}</span>
                <span className="min-[480px]:hidden">{format(now, "MMM d")}</span>
              </span>
              <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-primary" />
              <span className="shrink-0 tabular-nums font-semibold text-muted-foreground">
                {formatLocalTime()}
              </span>
            </span>
          </div>
        </div>

        <div className="hidden flex-1 lg:block" aria-hidden />

        <div className="z-10 ml-auto shrink-0 md:ml-0 lg:flex lg:min-w-0 lg:flex-1 lg:justify-end">
          <HeaderUserActions onOpenSearch={onOpenSearch} />
        </div>
      </div>

      {onOpenSearch && (
        <div className="hidden border-t border-border/20 px-4 pb-3 pt-2 lg:pointer-events-none lg:absolute lg:inset-x-0 lg:top-1/2 lg:z-20 lg:block lg:-translate-y-1/2 lg:border-t-0 lg:px-6 lg:pb-0 lg:pt-0">
          <div className="pointer-events-auto mx-auto w-full max-w-xl lg:max-w-md xl:max-w-xl">
            <button
              type="button"
              onClick={onOpenSearch}
              className="relative w-full text-left"
              aria-label="Open global search"
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <span className="flex h-10 w-full items-center rounded-lg border border-border/60 bg-muted/40 pl-10 pr-16 text-sm text-muted-foreground transition-all hover:border-primary/30 hover:bg-muted/60 focus-visible:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20">
                Search tasks, docs, people…
              </span>
              <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-border/60 bg-background px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground min-[480px]:inline">
                {searchShortcut}
              </kbd>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
