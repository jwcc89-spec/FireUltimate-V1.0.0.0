/**
 * Department menu switches (Shared foundations 4.2). Fire Ultimate HQ turns whole menus or single pages on or off
 * for a department; the list lives in Tenant.disabledMenusJson, which no department screen can write.
 *
 * Stored list: a menu or page path means "off"; "+path" means "on" (only needed for modules marked defaultOff in
 * this file, which start off for every department until HQ turns them on). A page inherits its menu's setting.
 * Not switchable: Dashboard, Admin Functions, Training, sign-in, table preferences, department context, notifications bell.
 * src/appData.ts holds the display copy of this list; menuSwitches.test.mjs fails when the two drift apart.
 */

export const SWITCHABLE_MENUS = [
  {
    "path": "/incidents-mapping",
    "title": "Incidents / Mapping",
    "api": [],
    "submenus": [
      {
        "path": "/incidents-mapping/incidents",
        "label": "Incidents",
        "accessKey": "incidents.view",
        "api": [
          "/api/incidents"
        ]
      },
      {
        "path": "/incidents-mapping/map-view",
        "label": "Map View",
        "accessKey": "page.mapView.view",
        "api": [
          "/api/maps/district",
          "/api/geofences"
        ]
      },
      {
        "path": "/incidents-mapping/map-markers",
        "label": "Map Markers",
        "accessKey": "page.mapMarkers.view",
        "api": [
          "/api/maps/markers",
          "/api/maps/marker-types"
        ]
      }
    ]
  },
  {
    "path": "/reporting",
    "title": "Reporting",
    "api": [],
    "submenus": [
      {
        "path": "/reporting/neris",
        "label": "NERIS",
        "accessKey": "page.neris.view",
        "api": [
          "/api/neris"
        ]
      },
      {
        "path": "/reporting/ems",
        "label": "ePCR",
        "accessKey": "page.ems.view",
        "api": [
          "/api/ems"
        ]
      },
      {
        "path": "/reporting/qm",
        "label": "Quality Management",
        "accessKey": "ems.qm.clinical",
        "api": [
          "/api/ems/qm"
        ]
      }
    ]
  },
  {
    "path": "/personnel",
    "title": "Personnel",
    "api": [],
    "submenus": [
      {
        "path": "/personnel/schedule",
        "label": "Schedule",
        "accessKey": "page.schedule.view",
        "api": [
          "/api/schedule-assignments",
          "/api/qualification-overrides"
        ]
      },
      {
        "path": "/personnel/certifications",
        "label": "Certifications",
        "accessKey": "page.certifications.view",
        "api": []
      },
      {
        "path": "/personnel/trades",
        "label": "Trades",
        "accessKey": "page.trades.view",
        "api": [
          "/api/trades"
        ]
      },
      {
        "path": "/personnel/notifications",
        "label": "Notifications",
        "accessKey": "page.myNotifications.view",
        "api": []
      }
    ]
  },
  {
    "path": "/assets",
    "title": "Assets",
    "api": [],
    "submenus": [
      {
        "path": "/assets/apparatus",
        "label": "Apparatus",
        "accessKey": "page.assetsApparatus.view",
        "api": []
      },
      {
        "path": "/assets/stations",
        "label": "Stations",
        "accessKey": "page.assetsStations.view",
        "api": []
      },
      {
        "path": "/assets/equipment",
        "label": "Equipment",
        "accessKey": "page.equipmentList.view",
        "api": [
          "/api/equipment"
        ]
      },
      {
        "path": "/assets/kits",
        "label": "Kits",
        "accessKey": "page.kits.view",
        "api": [
          "/api/checklists/kits"
        ]
      },
      {
        "path": "/assets/ppe",
        "label": "PPE",
        "accessKey": "page.ppe.view",
        "api": []
      },
      {
        "path": "/assets/hose",
        "label": "Hose",
        "accessKey": "page.hose.view",
        "api": []
      },
      {
        "path": "/assets/scba",
        "label": "SCBA",
        "accessKey": "page.scba.view",
        "api": []
      }
    ]
  },
  {
    "path": "/e-checks",
    "title": "E-Checks",
    "api": [],
    "submenus": [
      {
        "path": "/e-checks/supplies",
        "label": "Supplies",
        "accessKey": "page.medicalSupplies.view",
        "api": []
      },
      {
        "path": "/e-checks/journal",
        "label": "Journal",
        "accessKey": "page.dailyLogs.view",
        "api": []
      },
      {
        "path": "/e-checks/checklists",
        "label": "Checklists",
        "accessKey": "page.checklists.view",
        "api": [
          "/api/checklists"
        ]
      },
      {
        "path": "/e-checks/daily-rig-checks",
        "label": "Daily Rig Checks",
        "accessKey": "page.dailyRigChecks.view",
        "api": []
      },
      {
        "path": "/e-checks/apparatus-inspections",
        "label": "Apparatus Inspections",
        "accessKey": "page.apparatusInspections.view",
        "api": [
          "/api/inspections"
        ]
      },
      {
        "path": "/e-checks/fuel-logs",
        "label": "Fuel Logs",
        "accessKey": "page.fuelLogs.view",
        "api": []
      },
      {
        "path": "/e-checks/mileage-logs",
        "label": "Mileage Logs",
        "accessKey": "page.mileageLogs.view",
        "api": []
      },
      {
        "path": "/e-checks/controlled-substances",
        "label": "Controlled Substances",
        "accessKey": "page.controlledSubstances.view",
        "api": [
          "/api/controlled"
        ]
      }
    ]
  },
  {
    "path": "/maintenance",
    "title": "Maintenance",
    "api": [
      "/api/maintenance"
    ],
    "submenus": [
      {
        "path": "/maintenance/logs",
        "label": "Maintenance Logs",
        "accessKey": "page.maintenanceLogs.view",
        "api": []
      },
      {
        "path": "/maintenance/equipment",
        "label": "Equipment Maintenance",
        "accessKey": "page.equipmentMaintenance.view",
        "api": []
      }
    ]
  },
  {
    "path": "/calendar",
    "title": "Calendar",
    "api": [],
    "submenus": [
      {
        "path": "/calendar/events",
        "label": "Events",
        "accessKey": "page.events.view",
        "api": []
      },
      {
        "path": "/calendar/meetings",
        "label": "Meetings",
        "accessKey": "page.meetings.view",
        "api": []
      }
    ]
  },
  {
    "path": "/file-center",
    "title": "File Center",
    "api": [],
    "submenus": [
      {
        "path": "/file-center/e-forms",
        "label": "E-Forms",
        "accessKey": "page.eForms.view",
        "api": []
      },
      {
        "path": "/file-center/water-logs",
        "label": "Water Logs",
        "accessKey": "page.waterLogs.view",
        "api": []
      },
      {
        "path": "/file-center/vendors",
        "label": "Vendors",
        "accessKey": "page.vendors.view",
        "api": []
      },
      {
        "path": "/file-center/resources",
        "label": "Resources",
        "accessKey": "page.resources.view",
        "api": []
      }
    ]
  },
  {
    "path": "/fire-prevention",
    "title": "Fire Prevention",
    "api": [],
    "submenus": [
      {
        "path": "/fire-prevention/properties",
        "label": "Properties",
        "accessKey": "page.properties.view",
        "api": [
          "/api/prevention/properties",
          "/api/prevention/contacts"
        ]
      },
      {
        "path": "/fire-prevention/pre-plans",
        "label": "Pre-Plans",
        "accessKey": "page.prePlans.view",
        "api": [
          "/api/prevention/preplans"
        ]
      },
      {
        "path": "/fire-prevention/inspections",
        "label": "Inspections",
        "accessKey": "page.preventionInspections.view",
        "api": [
          "/api/prevention/inspections",
          "/api/prevention/inspection-templates",
          "/api/prevention/inspection-options"
        ]
      },
      {
        "path": "/fire-prevention/smoke-alarms",
        "label": "Smoke Alarms",
        "accessKey": "page.smokeAlarms.view",
        "api": []
      },
      {
        "path": "/fire-prevention/permits",
        "label": "Permits",
        "accessKey": "page.permits.view",
        "api": []
      },
      {
        "path": "/fire-prevention/fire-investigations",
        "label": "Fire Investigations",
        "accessKey": "page.fireInvestigations.view",
        "api": []
      }
    ]
  },
  {
    "path": "/policies",
    "title": "Policies",
    "api": [
      "/api/policies"
    ],
    "submenus": [
      {
        "path": "/policies/manual",
        "label": "Manual",
        "accessKey": "page.policyManual.view",
        "api": []
      },
      {
        "path": "/policies/dtbs",
        "label": "DTB's",
        "accessKey": "page.dtbs.view",
        "api": []
      },
      {
        "path": "/policies/builder",
        "label": "Policy Builder",
        "accessKey": "page.policyBuilder.view",
        "api": []
      }
    ]
  },
  {
    "path": "/messaging",
    "title": "Messaging",
    "api": [
      "/api/messages"
    ],
    "submenus": [
      {
        "path": "/messaging/view-messages",
        "label": "View Messages",
        "accessKey": "page.viewMessages.view",
        "api": []
      },
      {
        "path": "/messaging/create-message",
        "label": "Create Message",
        "accessKey": "page.createMessage.view",
        "api": []
      }
    ]
  }
];

const MENU_BY_PATH = new Map(SWITCHABLE_MENUS.map((menu) => [menu.path, menu]));
const PARENT_OF = new Map(SWITCHABLE_MENUS.flatMap((menu) => menu.submenus.map((submenu) => [submenu.path, menu.path])));
export const SWITCH_PATHS = new Set([...MENU_BY_PATH.keys(), ...PARENT_OF.keys()]);

/** API prefix -> the menu or page path that owns it. */
const API_OWNERS = SWITCHABLE_MENUS.flatMap((menu) => [
  ...menu.api.map((prefix) => [prefix, menu.path]),
  ...menu.submenus.flatMap((submenu) => submenu.api.map((prefix) => [prefix, submenu.path])),
]).sort((a, b) => b[0].length - a[0].length);

/** Keeps only known paths (with an optional leading +). Anything else is dropped. */
export function normalizeDisabledMenus(value) {
  const list = Array.isArray(value) ? value : [];
  const seen = new Set();
  for (const entry of list) {
    const text = String(entry ?? "").trim();
    const path = text.startsWith("+") ? text.slice(1) : text;
    if (SWITCH_PATHS.has(path)) seen.add(text);
  }
  return [...seen];
}

function explicitState(list, path) {
  if (list.includes(path)) return "off";
  if (list.includes(`+${path}`)) return "on";
  return null;
}

/** True when this menu or page is off for the department. Unknown paths are never off. */
export function isMenuOff(disabledList, path) {
  if (!SWITCH_PATHS.has(path)) return false;
  const list = normalizeDisabledMenus(disabledList);
  const own = explicitState(list, path);
  if (own) return own === "off";
  const parentPath = PARENT_OF.get(path);
  if (parentPath) {
    const parent = explicitState(list, parentPath);
    if (parent) return parent === "off";
    return Boolean(MENU_BY_PATH.get(parentPath)?.defaultOff);
  }
  return Boolean(MENU_BY_PATH.get(path)?.defaultOff);
}

/** True when the request belongs to a switched-off menu or page. Only /api paths are ever blocked. */
export function isRequestBlockedByMenuSwitch(disabledList, requestPath) {
  const route = String(requestPath ?? "").split("?")[0];
  if (!route.startsWith("/api/")) return false;
  for (const [prefix, owner] of API_OWNERS) {
    if (route === prefix || route.startsWith(`${prefix}/`)) return isMenuOff(disabledList, owner);
  }
  return false;
}

/** Page View grants forced to false for switched-off pages, so the sidebar, cards, and page routes drop them. */
export function applyMenuSwitchesToGrants(grants, disabledList) {
  const list = normalizeDisabledMenus(disabledList);
  if (list.length === 0 && !SWITCHABLE_MENUS.some((menu) => menu.defaultOff)) return grants;
  const next = { ...grants };
  for (const menu of SWITCHABLE_MENUS) {
    for (const submenu of menu.submenus) {
      if (submenu.accessKey && isMenuOff(list, submenu.path)) next[submenu.accessKey] = false;
    }
  }
  return next;
}

/** What the HQ screen shows: every menu and page with its current on/off state. */
export function menuSwitchView(disabledList) {
  return SWITCHABLE_MENUS.map((menu) => ({
    path: menu.path,
    title: menu.title,
    enabled: !isMenuOff(disabledList, menu.path),
    submenus: menu.submenus.map((submenu) => ({
      path: submenu.path,
      label: submenu.label,
      enabled: !isMenuOff(disabledList, submenu.path),
    })),
  }));
}

/**
 * Turns the HQ checkboxes into the stored list. Every menu or page the screen sends is "on" or "off".
 * A menu with no page on is stored as the menu itself; otherwise each off page is stored by itself.
 * Modules marked defaultOff store "+path" when switched on.
 */
export function disabledListFromChecks(checks) {
  const out = [];
  for (const menu of SWITCHABLE_MENUS) {
    const subs = menu.submenus.map((submenu) => ({ path: submenu.path, on: checks[submenu.path] !== false }));
    const menuOn = subs.length === 0 ? checks[menu.path] !== false : subs.some((entry) => entry.on);
    if (!menuOn) {
      out.push(menu.path);
      continue;
    }
    if (menu.defaultOff) out.push(`+${menu.path}`);
    for (const entry of subs) if (!entry.on) out.push(entry.path);
  }
  return normalizeDisabledMenus(out);
}
