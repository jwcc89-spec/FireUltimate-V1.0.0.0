/**
 * What each module's settings gear opens. A link shows only when the person holds its permission
 * and may open its page, so the gear never offers a screen that would say "Access denied".
 * Permissions are the keys the server already checks; add a description in accessDescriptions.ts
 * when a new key is used here.
 */
export interface ModuleSettingsLink {
  label: string;
  /** Page address; `?tab=` opens that tab on pages that use useTabParam. */
  path: string;
  permission: string;
}

export interface ModuleSettings {
  id: string;
  title: string;
  /** Module pages that show this gear in the top bar (the page and every address under it). */
  pages: string[];
  links: ModuleSettingsLink[];
}

function maintenanceLinks(base: string): ModuleSettingsLink[] {
  return [
    { label: "Types", path: `${base}?tab=types`, permission: "maintenance.manage" },
    { label: "Vendors", path: `${base}?tab=vendors`, permission: "maintenance.manage" },
    { label: "Preventive Maintenance", path: `${base}?tab=schedules`, permission: "maintenance.manage" },
    { label: "Parts Log", path: `${base}?tab=parts`, permission: "maintenance.manage" },
  ];
}

export const MODULE_SETTINGS: ModuleSettings[] = [
  {
    id: "incidents",
    title: "Incidents",
    pages: ["/incidents-mapping/incidents"],
    links: [
      { label: "Incidents Setup", path: "/admin-functions/department-details/incidents-setup", permission: "settings.department" },
      { label: "Dispatch Parsing Settings", path: "/admin-functions/dispatch-parsing-settings", permission: "cad.rules" },
    ],
  },
  {
    id: "maps",
    title: "Mapping",
    pages: ["/incidents-mapping/map-view", "/incidents-mapping/map-markers"],
    links: [
      { label: "Map Markers", path: "/incidents-mapping/map-markers", permission: "maps.manage" },
      { label: "Hydrants", path: "/admin-functions/hydrants", permission: "maps.manage" },
    ],
  },
  {
    id: "neris",
    title: "NERIS",
    pages: ["/reporting/neris"],
    links: [
      { label: "NERIS Required Fields and Narrative Builder", path: "/admin-functions/reporting", permission: "neris.settings" },
      { label: "NERIS Configuration", path: "/admin-functions/department-details/neris-configuration", permission: "neris.settings" },
      { label: "Fire Recovery", path: "/admin-functions/department-details/fire-recovery", permission: "billing.settings" },
    ],
  },
  {
    id: "ems",
    title: "ePCR",
    pages: ["/reporting/ems", "/reporting/qm"],
    links: [{ label: "ePCR Settings", path: "/reporting/ems/settings", permission: "ems.manage" }],
  },
  {
    id: "schedule",
    title: "Schedule and Trades",
    pages: ["/personnel/schedule", "/personnel/trades"],
    links: [{ label: "Schedule Settings", path: "/admin-functions/scheduler-settings", permission: "settings.department" }],
  },
  {
    id: "maintenance",
    title: "Apparatus Maintenance",
    pages: ["/maintenance/logs"],
    links: maintenanceLinks("/maintenance/logs"),
  },
  {
    id: "equipmentMaintenance",
    title: "Equipment Maintenance",
    pages: ["/maintenance/equipment"],
    links: maintenanceLinks("/maintenance/equipment"),
  },
  {
    id: "checklists",
    title: "Checklists",
    pages: ["/e-checks/checklists"],
    links: [
      { label: "Templates", path: "/e-checks/checklists?tab=templates", permission: "inventory.manage" },
      { label: "Assignments", path: "/e-checks/checklists?tab=assignments", permission: "inventory.manage" },
    ],
  },
  {
    id: "kits",
    title: "Kits",
    pages: ["/assets/kits"],
    links: [{ label: "Kits", path: "/assets/kits", permission: "inventory.manage" }],
  },
  {
    id: "prevention",
    title: "Fire Prevention Inspections",
    pages: ["/fire-prevention/inspections"],
    links: [
      { label: "Inspection Templates", path: "/fire-prevention/inspections?tab=templates", permission: "prevention.manage" },
      { label: "Inspection Settings", path: "/fire-prevention/inspections?tab=settings", permission: "prevention.manage" },
    ],
  },
  {
    id: "policies",
    title: "Policies",
    pages: ["/policies"],
    links: [
      { label: "Chapters", path: "/policies/builder?tab=chapters", permission: "policies.manage" },
      { label: "Templates", path: "/policies/builder?tab=templates", permission: "policies.manage" },
      { label: "Random Rules", path: "/policies/builder?tab=rules", permission: "policies.manage" },
    ],
  },
  {
    id: "messaging",
    title: "Messaging",
    pages: ["/messaging"],
    links: [
      { label: "Manage Groups", path: "/admin-functions/manage-groups", permission: "groups.manage" },
      { label: "Notifications", path: "/admin-functions/notifications", permission: "notifications.manage" },
    ],
  },
];

function underPage(pathname: string, page: string): boolean {
  return pathname === page || pathname.startsWith(`${page}/`);
}

/** The settings for the module page at this address, if it has a gear. */
export function moduleSettingsForPath(pathname: string): ModuleSettings | undefined {
  let best: { entry: ModuleSettings; length: number } | undefined;
  for (const entry of MODULE_SETTINGS) {
    for (const page of entry.pages) {
      if (underPage(pathname, page) && (!best || page.length > best.length)) best = { entry, length: page.length };
    }
  }
  return best?.entry;
}

/** Every module with a gear whose pages sit under a sidebar menu (for example /assets). */
export function moduleSettingsForMenu(menuPath: string): ModuleSettings[] {
  return MODULE_SETTINGS.filter((entry) => entry.pages.some((page) => underPage(page, menuPath)));
}
