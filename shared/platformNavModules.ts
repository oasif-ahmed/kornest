/** Customer nav routes that platform admin can hide (production only). */
export interface PlatformNavModule {
  id: string;
  name: string;
  /** Always visible — not shown in admin toggles */
  locked?: boolean;
}

export const PLATFORM_NAV_MODULES: PlatformNavModule[] = [
  { id: "/dashboard", name: "Dashboard", locked: true },
  { id: "/projects", name: "Projects" },
  { id: "/backlog", name: "Backlog" },
  { id: "/tasks", name: "Board" },
  { id: "/chat", name: "Chat" },
  { id: "/meetings", name: "Meetings" },
  { id: "/room", name: "Room" },
  { id: "/teams", name: "Teams", locked: true },
  { id: "/reports", name: "Reports" },
  { id: "/docs", name: "Docs & Planning" },
  { id: "/noticeboard", name: "Noticeboard" },
  { id: "/leave", name: "Leave Management" },
  { id: "/support", name: "Support Center", locked: true },
  { id: "/settings", name: "Settings", locked: true },
];

export const PLATFORM_TOGGLEABLE_NAV_ROUTES = PLATFORM_NAV_MODULES.filter(
  (m) => !m.locked
).map((m) => m.id);

/** Child paths inherit parent hide (e.g. /leave/apply when /leave is hidden). */
export function isRouteHiddenByList(href: string, hiddenRoutes: string[]): boolean {
  if (PLATFORM_NAV_MODULES.some((m) => m.id === href && m.locked)) return false;
  if (hiddenRoutes.includes(href)) return true;
  for (const hidden of hiddenRoutes) {
    if (hidden !== "/" && href.startsWith(`${hidden}/`)) return true;
  }
  return false;
}

/** True for routes platform admin can toggle (including child paths). */
export function isToggleableNavRoute(href: string): boolean {
  return PLATFORM_TOGGLEABLE_NAV_ROUTES.some(
    (route) => route === href || (route !== "/" && href.startsWith(`${route}/`))
  );
}
