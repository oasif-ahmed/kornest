/** Maps app routes to subscription module keys (null = always available). */
export const ROUTE_MODULE: Record<string, string | null> = {
  "/dashboard": "dashboard",
  "/projects": null,
  "/backlog": "backlog",
  "/tasks": "tasks",
  "/chat": "chat",
  "/meetings": "rooms",
  "/room": "rooms",
  "/teams": null, // always available; invites gated by seats/status
  "/reports": "reports",
  "/docs": "docs",
  "/noticeboard": "noticeboard",
  "/leave": "leave",
  "/leave/apply": "leave",
  "/support": null,
  "/settings": null,
};

export const MODULE_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  tasks: "Tasks",
  backlog: "Backlog",
  sprints: "Sprints",
  chat: "Chat",
  rooms: "Meetings",
  teams: "Teams",
  reports: "Reports",
  docs: "Docs & Planning",
  noticeboard: "Noticeboard",
  leave: "Leave Management",
};

export function getModuleForPath(pathname: string): string | null {
  if (ROUTE_MODULE[pathname] !== undefined) {
    return ROUTE_MODULE[pathname];
  }
  for (const [route, module] of Object.entries(ROUTE_MODULE)) {
    if (route !== "/" && pathname.startsWith(`${route}/`)) {
      return module;
    }
  }
  return null;
}

export function getModuleLabel(module: string): string {
  return MODULE_LABELS[module] ?? module;
}
