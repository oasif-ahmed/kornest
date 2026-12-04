import {
  MessageSquare,
  Video,
  Settings,
  Users,
  LayoutDashboard,
  Sparkles,
  List,
  LayoutGrid,
  BarChart3,
  FileText,
  Briefcase,
  Megaphone,
  Calendar,
  LifeBuoy,
} from "lucide-react";

export interface AppNavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

export const appNavItems: AppNavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: <LayoutDashboard /> },
  { label: "Projects", href: "/projects", icon: <Briefcase /> },
  { label: "Backlog", href: "/backlog", icon: <List /> },
  { label: "Task Board", href: "/tasks", icon: <LayoutGrid /> },
  { label: "Chat", href: "/chat", icon: <MessageSquare /> },
  { label: "Meetings", href: "/meetings", icon: <Video /> },
  { label: "Room", href: "/room", icon: <Sparkles /> },
  { label: "Teams", href: "/teams", icon: <Users /> },
  { label: "Reports", href: "/reports", icon: <BarChart3 /> },
  { label: "Docs & Planning", href: "/docs", icon: <FileText /> },
  { label: "Noticeboard", href: "/noticeboard", icon: <Megaphone /> },
  { label: "Leave Management", href: "/leave", icon: <Calendar /> },
  { label: "Support Center", href: "/support", icon: <LifeBuoy /> },
  { label: "Settings", href: "/settings", icon: <Settings /> },
];

export const appNavGroups: { label: string; hrefs: string[]; tourId?: string }[] = [
  { label: "Workspace", hrefs: ["/dashboard", "/projects"] },
  {
    label: "Planning",
    hrefs: ["/backlog", "/tasks", "/reports", "/docs"],
    tourId: "sidebar-planning",
  },
  {
    label: "Collaboration",
    hrefs: ["/chat", "/meetings", "/room", "/teams", "/noticeboard"],
  },
  { label: "Organization", hrefs: ["/leave"] },
  { label: "System", hrefs: ["/support", "/settings"] },
];

/** Groups for the mobile bottom nav "More" sheet (excludes bottom-bar primary routes). */
export const mobileMoreNavGroups: { label: string; hrefs: string[]; tourId?: string }[] = [
  { label: "Workspace", hrefs: ["/dashboard"] },
  { label: "Planning", hrefs: ["/backlog", "/reports"], tourId: "sidebar-planning" },
  {
    label: "Collaboration",
    hrefs: ["/chat", "/room", "/teams", "/noticeboard"],
  },
  { label: "Organization", hrefs: ["/leave"] },
  { label: "System", hrefs: ["/support", "/settings"] },
];

export const mobileBottomPrimaryHrefs = [
  "/projects",
  "/meetings",
  "/tasks",
  "/docs",
] as const;

export function navTourId(href: string): string | undefined {
  const map: Record<string, string> = {
    "/backlog": "nav-backlog",
    "/tasks": "nav-tasks",
    "/chat": "nav-chat",
    "/room": "nav-room",
    "/meetings": "nav-meetings",
    "/teams": "nav-teams",
    "/noticeboard": "nav-noticeboard",
    "/leave": "nav-leave",
    "/support": "nav-support",
    "/settings": "nav-settings",
  };
  return map[href];
}

export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/teams") {
    return pathname === "/teams" || pathname.startsWith("/teams/");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
