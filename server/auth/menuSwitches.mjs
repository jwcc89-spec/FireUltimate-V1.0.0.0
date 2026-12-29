/**
 * Department menu switches (Shared foundations 4.2). Fire Ultimate HQ turns whole menus or single pages on or off
 * for a department; the list lives in Tenant.disabledMenusJson, which no department screen can write.
 *
 * Stored list: a menu or page path means "off"; "+path" means "on" (only needed for menus and pages marked defaultOff
 * in this file, which start off for every department until HQ turns them on). A page inherits its menu's setting.
 * Two pages must never share an accessKey: switching one off would hide the other.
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
      },
      {
        "path": "/incidents-mapping/dispatch-audio",
        "label": "Dispatch Audio",
        "accessKey": "dispatchAudio.view",
        "api": [],
        "defaultOff": true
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
      },
      {
        "path": "/reporting/neris-settings",
        "label": "NERIS Settings",
        "accessKey": "page.nerisSettings.view",
        "api": [],
        "defaultOff": true
      }
    ]
  },
  // --- Lane C additions ---
  {
    "path": "/analytics",
    "title": "Analytics",
    "defaultOff": true,
    "api": ["/api/analytics"],
    "submenus": [
      {
        "path": "/analytics/reports",
        "label": "Reports",
        "accessKey": "page.analyticsReports.view",
        "api": []
      },
      {
        "path": "/analytics/dashboards",
        "label": "Insight Boards",
        "accessKey": "page.analyticsDashboards.view",
        "api": []
      },
      {
        "path": "/analytics/builder",
        "label": "Report Builder",
        "accessKey": "page.analyticsBuilder.view",
        "api": []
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
      },
      // --- Lane A additions ---
      {
        "path": "/personnel/shift-board",
        "label": "Shift Board",
        "accessKey": "shiftBoard.view",
        "api": [],
        "defaultOff": true
      },
      {
        "path": "/personnel/time-off",
        "label": "Time Off",
        "accessKey": "timeOff.view",
        "api": [
          "/api/time-off"
        ],
        "defaultOff": true
      },
      {
        "path": "/personnel/ot-equalization",
        "label": "OT Equalization List",
        "accessKey": "otEqualization.view",
        "api": [
          "/api/ot-equalization"
        ],
        "defaultOff": true
      },
      {
        "path": "/personnel/job-board",
        "label": "Job Board",
        "accessKey": "jobBoard.view",
        "api": [
          "/api/job-board"
        ],
        "defaultOff": true
      },
      {
        "path": "/personnel/vacation-bid",
        "label": "Vacation Bid",
        "accessKey": "vacationBid.view",
        "api": [
          "/api/vacation-bid"
        ],
        "defaultOff": true
      },
      {
        "path": "/personnel/health-wellness",
        "label": "Health and Wellness",
        "accessKey": "healthWellness.view",
        "api": [],
        "defaultOff": true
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
        "api": ["/api/ppe"]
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
        "api": ["/api/supplies"]
      },
      {
        "path": "/e-checks/journal",
        "label": "Journal",
        "accessKey": "page.dailyLogs.view",
        "api": ["/api/journal"]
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
      },
      {
        "path": "/e-checks/ppe-checks",
        "label": "PPE Checks",
        "accessKey": "page.ppeChecks.view",
        "api": [
          "/api/ppe"
        ],
        "defaultOff": true
      },
      {
        "path": "/e-checks/kit-seals",
        "label": "Kit Seals",
        "accessKey": "page.kitSeals.view",
        "api": [],
        "defaultOff": true
      },
      {
        "path": "/e-checks/due-list",
        "label": "Due List",
        "accessKey": "page.dueList.view",
        "api": [
          "/api/journal"
        ],
        "defaultOff": true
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
      },
      {
        "path": "/file-center/department-lists",
        "label": "Department Lists",
        "accessKey": "page.departmentLists.view",
        "api": [],
        "defaultOff": true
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
  // --- Lane B additions ---
  {
    "path": "/command-360",
    "title": "Command 360",
    "accessKey": "command360.view",
    "defaultOff": true,
    "api": [],
    "submenus": []
  },
  {
    "path": "/payroll",
    "title": "Payroll",
    "defaultOff": true,
    "api": [],
    "submenus": [
      {
        "path": "/payroll/time-clock",
        "label": "Time Clock",
        "accessKey": "page.timeClock.view",
        "api": []
      },
      {
        "path": "/payroll/time-cards",
        "label": "Time Cards",
        "accessKey": "page.timeCards.view",
        "api": []
      }
    ]
  },
  {
    "path": "/phone-preview",
    "title": "Phone App (Preview)",
    "accessKey": "phonePreview.view",
    "defaultOff": true,
    "api": [],
    "submenus": []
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
const PAGE_BY_PATH = new Map(SWITCHABLE_MENUS.flatMap((menu) => menu.submenus.map((submenu) => [submenu.path, submenu])));
const PARENT_OF = new Map(SWITCHABLE_MENUS.flatMap((menu) => menu.submenus.map((submenu) => [submenu.path, menu.path])));
export const SWITCH_PATHS = new Set([...MENU_BY_PATH.keys(), ...PARENT_OF.keys()]);

/** API prefix -> the menu or page paths that own it. A route two pages share is blocked only when both are off. */
const API_OWNERS = (() => {
  const owners = new Map();
  const add = (prefix, path) => owners.set(prefix, [...(owners.get(prefix) ?? []), path]);
  for (const menu of SWITCHABLE_MENUS) {
    for (const prefix of menu.api) add(prefix, menu.path);
    for (const submenu of menu.submenus) for (const prefix of submenu.api) add(prefix, submenu.path);
  }
  return [...owners].sort((a, b) => b[0].length - a[0].length);
})();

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
    if (parent === "off") return true;
    if (PAGE_BY_PATH.get(path)?.defaultOff) return true;
    return parent !== "on" && Boolean(MENU_BY_PATH.get(parentPath)?.defaultOff);
  }
  return Boolean(MENU_BY_PATH.get(path)?.defaultOff);
}

/** True when the request belongs to a switched-off menu or page. Only /api paths are ever blocked. */
export function isRequestBlockedByMenuSwitch(disabledList, requestPath) {
  const route = String(requestPath ?? "").split("?")[0];
  if (!route.startsWith("/api/")) return false;
  for (const [prefix, owners] of API_OWNERS) {
    if (route === prefix || route.startsWith(`${prefix}/`)) return owners.every((owner) => isMenuOff(disabledList, owner));
  }
  return false;
}

/** Page View grants forced to false for switched-off pages, so the sidebar, cards, and page routes drop them. */
export function applyMenuSwitchesToGrants(grants, disabledList) {
  const list = normalizeDisabledMenus(disabledList);
  const next = { ...grants };
  for (const menu of SWITCHABLE_MENUS) {
    if (menu.accessKey && isMenuOff(list, menu.path)) next[menu.accessKey] = false;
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
 * Menus and pages marked defaultOff store "+path" when switched on and nothing when left off.
 */
export function disabledListFromChecks(checks) {
  const out = [];
  for (const menu of SWITCHABLE_MENUS) {
    // A choice the screen did not send keeps the starting state, so an older open screen never turns a new page on.
    const isOn = (path, startsOff) => (startsOff ? checks[path] === true : checks[path] !== false);
    const subs = menu.submenus.map((submenu) => ({
      path: submenu.path,
      on: isOn(submenu.path, menu.defaultOff || submenu.defaultOff),
    }));
    const menuOn = subs.length === 0 ? isOn(menu.path, menu.defaultOff) : subs.some((entry) => entry.on);
    if (!menuOn) {
      if (!menu.defaultOff) out.push(menu.path);
      continue;
    }
    if (menu.defaultOff) out.push(`+${menu.path}`);
    for (const entry of subs) {
      if (PAGE_BY_PATH.get(entry.path)?.defaultOff) {
        if (entry.on) out.push(`+${entry.path}`);
      } else if (!entry.on) {
        out.push(entry.path);
      }
    }
  }
  return normalizeDisabledMenus(out);
}
