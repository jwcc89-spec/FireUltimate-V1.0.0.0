import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardCheck,
  FileStack,
  GraduationCap,
  LayoutDashboard,
  MapPinned,
  MessageSquare,
  Package,
  Settings2,
  ShieldAlert,
  Siren,
  Smartphone,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { isAdminOrHigher, isSuperadmin } from "./roleHierarchy";

export type UserRole = "superadmin" | "admin" | "subadmin" | "user";

export type MainMenuId =
  | "dashboard"
  | "incidentsMapping"
  | "reporting"
  | "personnel"
  | "assets"
  | "eChecks"
  | "maintenance"
  | "calendar"
  | "fileCenter"
  | "firePrevention"
  | "policies"
  | "training"
  | "adminFunctions"
  | "messaging"
  | "analytics"
  | "command360"
  | "payroll"
  | "phonePreview";

export type Tone = "positive" | "warning" | "critical" | "neutral";

export type IncidentStatId =
  | "openCalls"
  | "averageTurnout"
  | "averageTravel"
  | "awaitingClosure";

export type IncidentCallFieldId =
  | "incidentType"
  | "priority"
  | "address"
  | "assignedUnits"
  | "status"
  | "lastUpdated";

export interface DashboardStat {
  label: string;
  value: string;
  detail: string;
  tone: Tone;
}

export interface IncidentQueueStat extends DashboardStat {
  id: IncidentStatId;
}

export interface AlertItem {
  title: string;
  detail: string;
  time: string;
  tone: Tone;
}

export interface NavSubmenu {
  label: string;
  path: `/${string}`;
  summary: string;
  isBuilt: boolean;
  adminOnly?: boolean;
  /** Fire Ultimate HQ pages; never shown to Admin and below, whatever the grants say. */
  superadminOnly?: boolean;
  /** Page View key from server/auth/accessCatalog.mjs: who sees this page in the menu and can open it. */
  accessKey?: string;
  /** The module key that allows saving on this page; shown next to View in Edit Access mode. */
  editKey?: string;
  /** Off for every department until Fire Ultimate HQ turns it on (defaultOff in server/auth/menuSwitches.mjs). */
  startsOff?: boolean;
}

export interface MainMenu {
  id: MainMenuId;
  title: string;
  path: `/${string}`;
  icon: LucideIcon;
  summary: string;
  adminOnly?: boolean;
  /** Page View key for a menu that is itself a page (it has no submenus). */
  accessKey?: string;
  /** Off for every department until Fire Ultimate HQ turns it on; its pages follow. */
  startsOff?: boolean;
  submenus: NavSubmenu[];
}

export interface DisplayCardOption extends NavSubmenu {
  parentMenuId: MainMenuId;
  parentMenuTitle: string;
}

export interface IncidentCallSummary {
  callNumber: string;
  incident_internal_id?: string;
  dispatch_internal_id?: string;
  incidentNumber?: string;
  dispatchNumber?: string;
  deletedAt?: string;
  deletedBy?: string;
  deletedReason?: string;
  incidentType: string;
  priority: string;
  address: string;
  /** Place / occupancy name (for example EDISON SCHOOL). */
  occupancy?: string;
  stillDistrict: string;
  assignedUnits: string;
  reportedBy?: string;
  callbackNumber?: string;
  dispatchNotes?: string | DispatchNote[];
  currentState: string;
  lastUpdated: string;
  receivedAt: string;
  dispatchInfo: string;
  initialDispatchCode?: string;
  /** NERIS report status from server (Draft, In Review, Exported). */
  nerisReportStatus?: string;
  /** NERIS report primary incident type (not the incident-create type). */
  nerisPrimaryIncidentType?: string;
}

/** Display incident # (internal id, or incident number, or call id). */
export function getIncidentDisplayNumber(call: IncidentCallSummary): string {
  return (
    String(call.incident_internal_id || call.incidentNumber || call.dispatchNumber || call.callNumber).trim() ||
    call.callNumber
  );
}

export interface DispatchNote {
  time: string;
  text: string;
}

export interface RespondingApparatus {
  unit: string;
  unitType: string;
  status: string;
  crew: string;
  eta: string;
}

export interface IncidentCallDetail extends IncidentCallSummary {
  incidentType: string;
  priority: string;
  address: string;
  mapReference: string;
  reportedBy: string;
  callbackNumber: string;
  apparatus: RespondingApparatus[];
  dispatchNotes: DispatchNote[];
}

export interface IncidentCallFieldOption {
  id: IncidentCallFieldId;
  label: string;
  description: string;
}

export interface IncidentDisplaySettings {
  hiddenStatIds: IncidentStatId[];
  callFieldOrder: IncidentCallFieldId[];
  callFieldWidths?: Partial<Record<IncidentCallFieldId, number>>;
}

export interface DispatchParsingPreviewRow {
  receivedAt: string;
  callNumber: string;
  rawMessage: string;
  parsedSummary: string;
}

export const DEFAULT_DISPATCH_WORKFLOW_STATES = [
  "Dispatched",
  "Enroute",
  "On scene",
  "Transport",
  "Cleared",
] as const;

export const DEFAULT_INCIDENT_CALL_FIELD_ORDER: IncidentCallFieldId[] = [
  "incidentType",
  "priority",
  "address",
  "assignedUnits",
  "status",
  "lastUpdated",
];

export const PLATFORM_ADMIN_PATH = "/admin-functions/superadmin";

export const MAIN_MENUS: MainMenu[] = [
  {
    id: "dashboard",
    title: "Dashboard",
    path: "/dashboard",
    icon: LayoutDashboard,
    summary:
      "Real-time station awareness with readiness, alerts, and quick access.",
    submenus: [],
  },
  {
    id: "incidentsMapping",
    title: "Incidents / Mapping",
    path: "/incidents-mapping",
    icon: MapPinned,
    summary:
      "Manage active incidents and mapping overlays for response operations.",
    submenus: [
      {
        label: "Incidents",
        path: "/incidents-mapping/incidents",
        accessKey: "incidents.view",
        editKey: "incidents.create",
        summary:
          "Call queue with clickable call records opening incident detail screens.",
        isBuilt: true,
      },
      {
        label: "Map View",
        path: "/incidents-mapping/map-view",
        accessKey: "page.mapView.view",
        editKey: "maps.manage",
        summary: "Live operational map for incidents and unit positioning.",
        isBuilt: true,
      },
      {
        label: "Map Markers",
        path: "/incidents-mapping/map-markers",
        accessKey: "page.mapMarkers.view",
        editKey: "maps.manage",
        summary:
          "Overlay marker management for zones, hazards, and response layers.",
        isBuilt: true,
      },
      {
        label: "Dispatch Audio",
        path: "/incidents-mapping/dispatch-audio",
        accessKey: "dispatchAudio.view",
        editKey: "dispatchAudio.manage",
        summary: "Recorded dispatch audio by call.",
        isBuilt: false,
        startsOff: true,
      },
    ],
  },
  {
    id: "reporting",
    title: "Reporting",
    path: "/reporting",
    icon: BarChart3,
    summary: "Agency reporting flows and export-ready compliance data.",
    submenus: [
      {
        label: "NERIS",
        path: "/reporting/neris",
        accessKey: "page.neris.view",
        editKey: "reports.edit",
        summary: "Incident reporting aligned to NERIS data structure.",
        isBuilt: true,
      },
      {
        label: "ePCR",
        path: "/reporting/ems",
        accessKey: "page.ems.view",
        editKey: "ems.write",
        summary: "Electronic patient care reports (ePCRs).",
        isBuilt: true,
      },
      {
        label: "Quality Management",
        path: "/reporting/qm",
        accessKey: "ems.qm.clinical",
        summary: "Review locked ePCRs, give the crew feedback and send charts back for fixes.",
        adminOnly: true,
        isBuilt: true,
      },
      {
        label: "NERIS Settings",
        path: "/reporting/neris-settings",
        accessKey: "page.nerisSettings.view",
        editKey: "neris.settings",
        summary: "Every NERIS setting in one place.",
        isBuilt: false,
        adminOnly: true,
        startsOff: true,
      },
    ],
  },
  // --- Lane C additions ---
  {
    id: "analytics",
    title: "Analytics",
    path: "/analytics",
    icon: ChartNoAxesCombined,
    summary: "Reports, Insight Boards, and the report builder.",
    startsOff: true,
    submenus: [
      {
        label: "Reports",
        path: "/analytics/reports",
        accessKey: "page.analyticsReports.view",
        editKey: "analytics.manage",
        summary: "Run and save reports.",
        isBuilt: false,
      },
      {
        label: "Insight Boards",
        path: "/analytics/dashboards",
        accessKey: "page.analyticsDashboards.view",
        editKey: "analytics.manage",
        summary: "Boards of saved reports by topic.",
        isBuilt: false,
      },
      {
        label: "Report Builder",
        path: "/analytics/builder",
        accessKey: "page.analyticsBuilder.view",
        editKey: "analytics.manage",
        summary: "Build a report and pivot table without code.",
        isBuilt: false,
      },
    ],
  },
  {
    id: "personnel",
    title: "Personnel",
    path: "/personnel",
    icon: Users,
    summary: "Scheduling and certification visibility for all personnel.",
    submenus: [
      {
        label: "Schedule",
        path: "/personnel/schedule",
        accessKey: "page.schedule.view",
        editKey: "schedule.edit",
        summary: "Shift scheduling, swaps, and staffing assignment workflows.",
        isBuilt: true,
      },
      {
        label: "Certifications",
        path: "/personnel/certifications",
        accessKey: "page.certifications.view",
        summary: "Personnel certification status and expiration tracking.",
        isBuilt: false,
      },
      {
        label: "Trades",
        path: "/personnel/trades",
        accessKey: "page.trades.view",
        summary: "Shift trade request, response, and captain approval workflow.",
        isBuilt: true,
      },
      {
        label: "Notifications",
        path: "/personnel/notifications",
        accessKey: "page.myNotifications.view",
        summary: "Your alerts — the same list as the top-bar bell.",
        isBuilt: true,
      },
      // --- Lane A additions ---
      {
        label: "Shift Board",
        path: "/personnel/shift-board",
        accessKey: "shiftBoard.view",
        editKey: "shiftBoard.manage",
        summary: "Who fills each seat today, open seats, and warnings.",
        isBuilt: false,
        startsOff: true,
      },
      {
        label: "Time Off",
        path: "/personnel/time-off",
        accessKey: "timeOff.view",
        editKey: "timeOff.manage",
        summary: "Time-off requests and available days.",
        isBuilt: false,
        startsOff: true,
      },
      {
        label: "OT Equalization List",
        path: "/personnel/ot-equalization",
        accessKey: "otEqualization.view",
        editKey: "otEqualization.manage",
        summary: "Overtime hours by member and the hiring rules.",
        isBuilt: false,
        startsOff: true,
      },
      {
        label: "Job Board",
        path: "/personnel/job-board",
        accessKey: "jobBoard.view",
        editKey: "jobBoard.manage",
        summary: "Open jobs and sign-ups.",
        isBuilt: false,
        startsOff: true,
      },
      {
        label: "Vacation Bid",
        path: "/personnel/vacation-bid",
        accessKey: "vacationBid.view",
        editKey: "vacationBid.manage",
        summary: "Yearly vacation bidding by seniority.",
        isBuilt: false,
        startsOff: true,
      },
      {
        label: "Health and Wellness",
        path: "/personnel/health-wellness",
        accessKey: "healthWellness.view",
        editKey: "healthWellness.manage",
        summary: "Exposures and wellness records.",
        isBuilt: false,
        startsOff: true,
      },
    ],
  },
  {
    id: "assets",
    title: "Assets",
    path: "/assets",
    icon: Package,
    summary: "Department apparatus, stations, equipment, kits, PPE, hose, and SCBA.",
    submenus: [
      {
        label: "Apparatus",
        path: "/assets/apparatus",
        accessKey: "page.assetsApparatus.view",
        summary: "Unit list and current fleet status from Department Details.",
        isBuilt: true,
      },
      {
        label: "Stations",
        path: "/assets/stations",
        accessKey: "page.assetsStations.view",
        summary: "Station list from Department Details.",
        isBuilt: true,
      },
      {
        label: "Equipment",
        path: "/assets/equipment",
        accessKey: "page.equipmentList.view",
        editKey: "equipment.manage",
        summary: "Equipment inventory by unit and station.",
        isBuilt: true,
      },
      {
        label: "Kits",
        path: "/assets/kits",
        accessKey: "page.kits.view",
        editKey: "inventory.manage",
        summary: "Drug boxes, jump bags, and other kits that hold contents.",
        isBuilt: true,
      },
      {
        label: "PPE",
        path: "/assets/ppe",
        accessKey: "page.ppe.view",
        editKey: "ppe.manage",
        summary: "Gear items assigned to each member.",
        isBuilt: false,
      },
      {
        label: "Hose",
        path: "/assets/hose",
        accessKey: "page.hose.view",
        editKey: "hose.manage",
        summary: "Hose sections and the apparatus each is linked to.",
        isBuilt: true,
      },
      {
        label: "SCBA",
        path: "/assets/scba",
        accessKey: "page.scba.view",
        editKey: "scba.manage",
        summary: "SCBA packs and cylinders and the apparatus each is linked to.",
        isBuilt: true,
      },
    ],
  },
  {
    id: "eChecks",
    title: "E-Checks",
    path: "/e-checks",
    icon: ClipboardCheck,
    summary: "Checks, logs, and inspections for department assets.",
    submenus: [
      {
        label: "Supplies",
        path: "/e-checks/supplies",
        accessKey: "page.medicalSupplies.view",
        editKey: "supplies.manage",
        summary: "Station, cleaning, and supply checks.",
        isBuilt: false,
      },
      {
        label: "Journal",
        path: "/e-checks/journal",
        accessKey: "page.dailyLogs.view",
        summary: "Daily station log and activity feed.",
        isBuilt: false,
      },
      {
        label: "Checklists",
        path: "/e-checks/checklists",
        accessKey: "page.checklists.view",
        editKey: "inventory.manage",
        summary: "Checklist templates and operational checklist instances.",
        isBuilt: true,
      },
      {
        label: "Daily Rig Checks",
        path: "/e-checks/daily-rig-checks",
        accessKey: "page.dailyRigChecks.view",
        editKey: "maintenance.submit",
        summary: "Daily apparatus rig checks, separate from apparatus inspections.",
        isBuilt: true,
      },
      {
        label: "Apparatus Inspections",
        path: "/e-checks/apparatus-inspections",
        accessKey: "page.apparatusInspections.view",
        editKey: "maintenance.submit",
        summary: "Apparatus inspections with deficiencies sent to maintenance.",
        isBuilt: true,
      },
      {
        label: "Fuel Logs",
        path: "/e-checks/fuel-logs",
        accessKey: "page.fuelLogs.view",
        summary: "Fuel usage and accountability logs.",
        isBuilt: false,
      },
      {
        label: "Mileage Logs",
        path: "/e-checks/mileage-logs",
        accessKey: "page.mileageLogs.view",
        summary: "Mileage monitoring and utilization reporting.",
        isBuilt: false,
      },
      {
        label: "Controlled Substances",
        path: "/e-checks/controlled-substances",
        accessKey: "page.controlledSubstances.view",
        editKey: "controlled.manage",
        summary: "Drug-box counts, events, and two-person sign-off.",
        isBuilt: true,
      },
      {
        label: "PPE Checks",
        path: "/e-checks/ppe-checks",
        accessKey: "page.ppeChecks.view",
        editKey: "ppe.manage",
        summary: "PPE inspections and cleanings that are due.",
        isBuilt: false,
        startsOff: true,
      },
      {
        label: "Kit Seals",
        path: "/e-checks/kit-seals",
        accessKey: "page.kitSeals.view",
        editKey: "inventory.manage",
        summary: "Open and reseal sealed kits.",
        isBuilt: false,
        startsOff: true,
      },
      {
        label: "Due List",
        path: "/e-checks/due-list",
        accessKey: "page.dueList.view",
        summary: "Everything due today at each station.",
        isBuilt: false,
        startsOff: true,
      },
    ],
  },
  {
    id: "maintenance",
    title: "Maintenance",
    path: "/maintenance",
    icon: Wrench,
    summary: "Repair history for apparatus and equipment.",
    submenus: [
      {
        label: "Maintenance Logs",
        path: "/maintenance/logs",
        accessKey: "page.maintenanceLogs.view",
        editKey: "maintenance.manage",
        summary: "Maintenance records and service history tracking.",
        isBuilt: true,
      },
      {
        label: "Equipment Maintenance",
        path: "/maintenance/equipment",
        accessKey: "page.equipmentMaintenance.view",
        editKey: "maintenance.manage",
        summary: "Maintenance records, schedules, and compliance for equipment.",
        isBuilt: true,
      },
    ],
  },
  {
    id: "calendar",
    title: "Calendar",
    path: "/calendar",
    icon: CalendarDays,
    summary: "Unified event and meeting scheduling workspace.",
    submenus: [
      {
        label: "Events",
        path: "/calendar/events",
        accessKey: "page.events.view",
        summary: "Department events and community activity planning.",
        isBuilt: false,
      },
      {
        label: "Meetings",
        path: "/calendar/meetings",
        accessKey: "page.meetings.view",
        summary: "Meeting schedule, agendas, and minutes tracking.",
        isBuilt: false,
      },
    ],
  },
  {
    id: "fileCenter",
    title: "File Center",
    path: "/file-center",
    icon: FileStack,
    summary: "Centralized operational files, forms, and resource documents.",
    submenus: [
      {
        label: "E-Forms",
        path: "/file-center/e-forms",
        accessKey: "page.eForms.view",
        summary: "Digital operational forms and completion records.",
        isBuilt: false,
      },
      {
        label: "Water Logs",
        path: "/file-center/water-logs",
        accessKey: "page.waterLogs.view",
        summary: "Water usage and refill documentation.",
        isBuilt: false,
      },
      {
        label: "Vendors",
        path: "/file-center/vendors",
        accessKey: "page.vendors.view",
        summary: "Vendor directory and service references.",
        isBuilt: false,
      },
      {
        label: "Resources",
        path: "/file-center/resources",
        accessKey: "page.resources.view",
        summary: "Training and operational resources repository.",
        isBuilt: false,
      },
      {
        label: "Department Lists",
        path: "/file-center/department-lists",
        accessKey: "page.departmentLists.view",
        summary: "Department Seniority and OT Hiring Records.",
        isBuilt: false,
        startsOff: true,
      },
    ],
  },
  {
    id: "firePrevention",
    title: "Fire Prevention",
    path: "/fire-prevention",
    icon: ShieldAlert,
    summary: "Inspection, permitting, and prevention program management.",
    submenus: [
      {
        label: "Properties",
        path: "/fire-prevention/properties",
        accessKey: "page.properties.view",
        editKey: "prevention.manage",
        summary: "Property profiles and hazard details.",
        isBuilt: true,
      },
      {
        label: "Pre-Plans",
        path: "/fire-prevention/pre-plans",
        accessKey: "page.prePlans.view",
        editKey: "prevention.manage",
        summary: "Pre-plan creation, updates, and mapping references.",
        isBuilt: true,
      },
      {
        label: "Inspections",
        path: "/fire-prevention/inspections",
        accessKey: "page.preventionInspections.view",
        editKey: "prevention.manage",
        summary: "Inspection scheduling and completion workflows.",
        isBuilt: true,
      },
      {
        label: "Smoke Alarms",
        path: "/fire-prevention/smoke-alarms",
        accessKey: "page.smokeAlarms.view",
        summary: "Smoke alarm requests and installation tracking.",
        isBuilt: false,
      },
      {
        label: "Permits",
        path: "/fire-prevention/permits",
        accessKey: "page.permits.view",
        summary: "Permit requests, reviews, and approvals.",
        isBuilt: false,
      },
      {
        label: "Fire Investigations",
        path: "/fire-prevention/fire-investigations",
        accessKey: "page.fireInvestigations.view",
        summary: "Investigation case tracking and outcomes.",
        isBuilt: false,
      },
    ],
  },
  // --- Lane B additions ---
  {
    id: "command360",
    title: "Command 360",
    path: "/command-360",
    icon: Siren,
    summary: "Incident command board with units, timers, and benchmarks.",
    accessKey: "command360.view",
    startsOff: true,
    submenus: [],
  },
  {
    id: "payroll",
    title: "Payroll",
    path: "/payroll",
    icon: Wallet,
    summary: "Time clock and time cards.",
    startsOff: true,
    submenus: [
      {
        label: "Time Clock",
        path: "/payroll/time-clock",
        accessKey: "page.timeClock.view",
        editKey: "payrollPreview.manage",
        summary: "Clock in and out.",
        isBuilt: false,
      },
      {
        label: "Time Cards",
        path: "/payroll/time-cards",
        accessKey: "page.timeCards.view",
        editKey: "payrollPreview.manage",
        summary: "Review and approve time cards.",
        isBuilt: false,
      },
    ],
  },
  {
    id: "phonePreview",
    title: "Phone App (Preview)",
    path: "/phone-preview",
    icon: Smartphone,
    summary: "Preview of the phone app.",
    accessKey: "phonePreview.view",
    startsOff: true,
    submenus: [],
  },
  {
    id: "policies",
    title: "Policies",
    path: "/policies",
    icon: BookOpen,
    summary: "Department policy manual, Daily Training Bulletins, and policy authoring.",
    submenus: [
      {
        label: "Manual",
        path: "/policies/manual",
        accessKey: "page.policyManual.view",
        editKey: "policies.manage",
        summary: "Published department policies by category and chapter.",
        isBuilt: true,
      },
      {
        label: "DTB's",
        path: "/policies/dtbs",
        accessKey: "page.dtbs.view",
        editKey: "policies.manage",
        summary: "Daily Training Bulletins assigned to you for review and acknowledgment.",
        isBuilt: true,
      },
      {
        label: "Policy Builder",
        path: "/policies/builder",
        accessKey: "page.policyBuilder.view",
        editKey: "policies.manage",
        summary: "Write, publish, and assign policies and DTBs.",
        isBuilt: true,
        adminOnly: true,
      },
    ],
  },
  {
    id: "training",
    title: "Training",
    path: "/training",
    icon: GraduationCap,
    summary: "Training coordination and readiness lifecycle management.",
    submenus: [],
  },
  {
    id: "adminFunctions",
    title: "Admin Functions",
    path: "/admin-functions",
    icon: Settings2,
    summary: "Administrative configuration and account management tools.",
    adminOnly: true,
    submenus: [
      {
        label: "Setup/Configuration",
        path: "/admin-functions/department-details",
        accessKey: "page.setup.view",
        editKey: "settings.department",
        summary:
          "Department profile, contacts, resources, NERIS export options, and Fire Recovery billing identifiers.",
        isBuilt: true,
        adminOnly: true,
      },
      {
        label: "Personnel Management",
        path: "/admin-functions/personnel-management",
        accessKey: "page.personnelManagement.view",
        editKey: "users.manage",
        summary: "Manage accounts, permissions, and personnel settings.",
        isBuilt: true,
        adminOnly: true,
      },
      {
        label: "Schedule Settings",
        path: "/admin-functions/scheduler-settings",
        accessKey: "page.scheduleSettings.view",
        editKey: "settings.department",
        summary:
          "Configure scheduler shift rules, apparatus settings, additional fields, and qualifications.",
        isBuilt: true,
        adminOnly: true,
      },
      {
        label: "NERIS Reporting",
        path: "/admin-functions/reporting",
        accessKey: "page.nerisReporting.view",
        editKey: "neris.settings",
        summary: "NERIS required fields and narrative builder.",
        isBuilt: true,
        adminOnly: true,
      },
      {
        label: "Hydrants",
        path: "/admin-functions/hydrants",
        accessKey: "page.hydrants.view",
        editKey: "maps.manage",
        summary:
          "Mass upload hydrants with CSV and edit hydrant positions on the map.",
        isBuilt: true,
        adminOnly: true,
      },
      {
        label: "Customization",
        path: "/admin-functions/customization",
        accessKey: "page.customization.view",
        editKey: "settings.department",
        summary:
          "Upload logo, choose colors, and define dispatch workflow states.",
        isBuilt: true,
        adminOnly: true,
      },
      {
        label: "Dispatch Parsing Settings",
        path: "/admin-functions/dispatch-parsing-settings",
        accessKey: "page.dispatchParsing.view",
        editKey: "cad.rules",
        summary:
          "View incoming CAD dispatch emails and configure parsing (future).",
        isBuilt: true,
        adminOnly: true,
      },
      {
        label: "Overtime Hiring",
        path: "/admin-functions/overtime-hiring",
        accessKey: "page.overtimeHiring.view",
        summary: "Overtime posting and selection workflows.",
        isBuilt: false,
        adminOnly: true,
      },
      {
        label: "Point Tracker",
        path: "/admin-functions/point-tracker",
        accessKey: "page.pointTracker.view",
        summary: "Policy-based point tracking and visibility.",
        isBuilt: false,
        adminOnly: true,
      },
      {
        label: "Groups",
        path: "/admin-functions/manage-groups",
        accessKey: "page.manageGroups.view",
        editKey: "groups.manage",
        summary: "Group setup and permission templates.",
        isBuilt: true,
        adminOnly: true,
      },
      {
        label: "Notifications",
        path: "/admin-functions/notifications",
        accessKey: "page.notificationRules.view",
        editKey: "notifications.manage",
        summary: "Turn alerts on for groups and set quiet hours.",
        isBuilt: true,
        adminOnly: true,
      },
      {
        label: "Expiration Tracker",
        path: "/admin-functions/expiration-tracker",
        accessKey: "page.expirationTracker.view",
        summary: "Track and alert on expiring records.",
        isBuilt: false,
        adminOnly: true,
      },
      {
        label: "Reports",
        path: "/admin-functions/reports",
        accessKey: "page.adminReports.view",
        summary: "Administrative reports and exports.",
        isBuilt: false,
        adminOnly: true,
      },
      {
        label: "Audit Logs",
        path: "/admin-functions/audit-logs",
        accessKey: "page.auditLogs.view",
        summary: "Incident and system audit log views.",
        isBuilt: true,
        adminOnly: true,
      },
      {
        label: "Displays",
        path: "/admin-functions/displays",
        accessKey: "page.displaysAdmin.view",
        editKey: "displays.manage",
        summary: "Station TV display boards, announcements, and emergency call takeover.",
        isBuilt: true,
        adminOnly: true,
      },
      {
        label: "SuperAdmin",
        path: PLATFORM_ADMIN_PATH,
        accessKey: "page.superAdmin.view",
        summary: "Fire Ultimate HQ tools: every department on the platform.",
        isBuilt: true,
        adminOnly: true,
        superadminOnly: true,
      },
    ],
  },
  {
    id: "messaging",
    title: "Messaging",
    path: "/messaging",
    icon: MessageSquare,
    summary: "Internal communications and broadcast messaging workspace.",
    submenus: [
      {
        label: "View Messages",
        path: "/messaging/view-messages",
        accessKey: "page.viewMessages.view",
        summary: "Read and reply to conversations with your groups and other members.",
        isBuilt: true,
      },
      {
        label: "Create Message",
        path: "/messaging/create-message",
        accessKey: "page.createMessage.view",
        summary: "Compose and send messages to members or groups.",
        isBuilt: true,
      },
    ],
  },
];

export const DASHBOARD_STATS: DashboardStat[] = [
  {
    label: "Active Calls",
    value: "14",
    detail: "2 are Priority 1",
    tone: "warning",
  },
  {
    label: "Units Available",
    value: "27 / 30",
    detail: "3 in maintenance",
    tone: "neutral",
  },
  {
    label: "Pending Reports",
    value: "8",
    detail: "4 need supervisor sign-off",
    tone: "warning",
  },
  {
    label: "Unread Messages",
    value: "19",
    detail: "5 urgent notifications",
    tone: "critical",
  },
];

export const DASHBOARD_ALERTS: AlertItem[] = [
  {
    title: "Priority 1 escalation",
    detail: "Call D-260218-082 moved to second alarm assignment.",
    time: "4m ago",
    tone: "critical",
  },
  {
    title: "Dispatch workflow lag",
    detail: "Two incidents are missing final cleared-state update.",
    time: "11m ago",
    tone: "warning",
  },
  {
    title: "Map overlay sync complete",
    detail: "Map marker metadata synced successfully.",
    time: "19m ago",
    tone: "positive",
  },
  {
    title: "Shift roster imported",
    detail: "Personnel schedule refreshed from roster source.",
    time: "31m ago",
    tone: "positive",
  },
];

export const DASHBOARD_PRIORITY_LINKS: Array<{
  label: string;
  path: string;
  description: string;
}> = [
  {
    label: "Open Incidents",
    path: "/incidents-mapping/incidents",
    description: "Go to the incident call queue and open call details.",
  },
  {
    label: "Map Markers",
    path: "/incidents-mapping/map-markers",
    description: "View and manage map marker overlay configuration.",
  },
  {
    label: "Hydrants Admin",
    path: "/admin-functions/hydrants",
    description: "Mass upload hydrants and edit placements on map.",
  },
  {
    label: "Customization",
    path: "/admin-functions/customization",
    description: "Define logo, colors, and workflow states.",
  },
];

export const INCIDENT_QUEUE_STATS: IncidentQueueStat[] = [
  {
    id: "openCalls",
    label: "Open Calls",
    value: "14",
    detail: "5 currently in active response",
    tone: "warning",
  },
  {
    id: "averageTurnout",
    label: "Average Turnout",
    value: "01:42",
    detail: "Improved by 9 seconds",
    tone: "positive",
  },
  {
    id: "averageTravel",
    label: "Average Travel",
    value: "05:08",
    detail: "Within operational target",
    tone: "positive",
  },
  {
    id: "awaitingClosure",
    label: "Calls Awaiting Closure",
    value: "3",
    detail: "Pending final state and notes",
    tone: "critical",
  },
];

export const INCIDENT_CALL_FIELD_OPTIONS: IncidentCallFieldOption[] = [
  {
    id: "incidentType",
    label: "Initial Dispatch Code",
    description: "CAD initial dispatch code from the email (for example FIRE:STRUCTURE or MENTAL CASE).",
  },
  {
    id: "priority",
    label: "Priority",
    description: "Priority level assigned by dispatch.",
  },
  {
    id: "address",
    label: "Address",
    description: "Incident location/address.",
  },
  {
    id: "assignedUnits",
    label: "Assigned Units",
    description: "Units currently assigned to this call.",
  },
  {
    id: "status",
    label: "Status",
    description: "Current workflow state for the incident.",
  },
  {
    id: "lastUpdated",
    label: "Last Updated",
    description: "Most recent update timestamp for this call.",
  },
];

export const INCIDENT_CALL_DETAILS: IncidentCallDetail[] = [
  {
    callNumber: "D-260218-101",
    incidentType: "Medical Emergency",
    priority: "Priority 2",
    address: "412 River St, River City, ST",
    stillDistrict: "Still District 2",
    assignedUnits: "Engine 2, Medic 4",
    currentState: "Enroute",
    lastUpdated: "2m ago",
    receivedAt: "09:11:02",
    dispatchInfo:
      "Medical Emergency | Priority 2 | 412 River St, River City, ST | Engine 2, Medic 4",
    mapReference: "Grid B4",
    reportedBy: "Dispatch Center",
    callbackNumber: "(555) 0144",
    apparatus: [
      {
        unit: "Engine 2",
        unitType: "Engine",
        status: "Enroute",
        crew: "4",
        eta: "03:20",
      },
      {
        unit: "Medic 4",
        unitType: "Medic",
        status: "Enroute",
        crew: "2",
        eta: "03:10",
      },
    ],
    dispatchNotes: [
      {
        time: "09:11:02",
        text: "Patient experiencing chest pain and shortness of breath.",
      },
      {
        time: "09:12:20",
        text: "Caller reports patient is conscious and seated in front room.",
      },
      {
        time: "09:13:47",
        text: "Engine 2 enroute with 4 personnel.",
      },
    ],
  },
  {
    callNumber: "D-260218-099",
    incidentType: "Automatic Alarm",
    priority: "Priority 3",
    address: "95 Oak Ave, River City, ST",
    stillDistrict: "Still District 1",
    assignedUnits: "Engine 1, Ladder 6",
    currentState: "On scene",
    lastUpdated: "5m ago",
    receivedAt: "08:56:47",
    dispatchInfo:
      "Automatic Alarm | Priority 3 | 95 Oak Ave, River City, ST | Engine 1, Ladder 6",
    mapReference: "Grid C2",
    reportedBy: "Dispatch Center",
    callbackNumber: "(555) 0170",
    apparatus: [
      {
        unit: "Engine 1",
        unitType: "Engine",
        status: "On scene",
        crew: "4",
        eta: "Arrived",
      },
      {
        unit: "Ladder 6",
        unitType: "Truck",
        status: "On scene",
        crew: "3",
        eta: "Arrived",
      },
    ],
    dispatchNotes: [
      {
        time: "08:56:47",
        text: "Commercial fire alarm activation at side entrance panel.",
      },
      {
        time: "09:00:11",
        text: "Ladder 6 on scene conducting size-up.",
      },
      {
        time: "09:04:55",
        text: "Alarm company reports potential false activation but unconfirmed.",
      },
    ],
  },
  {
    callNumber: "D-260218-094",
    incidentType: "Motor Vehicle Collision",
    priority: "Priority 2",
    address: "Hwy 62 MM 17, River County, ST",
    stillDistrict: "Still District 4",
    assignedUnits: "Rescue 3, Medic 2",
    currentState: "Transport",
    lastUpdated: "8m ago",
    receivedAt: "08:31:19",
    dispatchInfo:
      "Motor Vehicle Collision | Priority 2 | Hwy 62 MM 17, River County, ST | Rescue 3, Medic 2",
    mapReference: "Grid E1",
    reportedBy: "State Dispatch",
    callbackNumber: "(555) 0126",
    apparatus: [
      {
        unit: "Rescue 3",
        unitType: "Rescue",
        status: "Transport",
        crew: "3",
        eta: "12:00 to hospital",
      },
      {
        unit: "Medic 2",
        unitType: "Medic",
        status: "Transport",
        crew: "2",
        eta: "11:40 to hospital",
      },
    ],
    dispatchNotes: [
      {
        time: "08:31:19",
        text: "Two-vehicle MVC reported in median with possible entrapment.",
      },
      {
        time: "08:36:44",
        text: "One patient extricated and transferred to Medic 2.",
      },
      {
        time: "08:43:08",
        text: "Traffic control requested from law enforcement.",
      },
    ],
  },
  {
    callNumber: "D-260218-089",
    incidentType: "Lift Assist",
    priority: "Priority 4",
    address: "311 Aspen Ct, River City, ST",
    stillDistrict: "Still District 3",
    assignedUnits: "Engine 5",
    currentState: "Cleared",
    lastUpdated: "18m ago",
    receivedAt: "08:02:14",
    dispatchInfo: "Lift Assist | Priority 4 | 311 Aspen Ct, River City, ST | Engine 5",
    mapReference: "Grid A5",
    reportedBy: "Dispatch Center",
    callbackNumber: "(555) 0182",
    apparatus: [
      {
        unit: "Engine 5",
        unitType: "Engine",
        status: "Cleared",
        crew: "3",
        eta: "Returned",
      },
    ],
    dispatchNotes: [
      {
        time: "08:02:14",
        text: "Resident requested non-injury lift assist.",
      },
      {
        time: "08:10:28",
        text: "Patient assisted and no additional care requested.",
      },
      {
        time: "08:14:53",
        text: "Engine 5 cleared and returning to service.",
      },
    ],
  },
  {
    callNumber: "D-260218-082",
    incidentType: "Structure Fire",
    priority: "Priority 1",
    address: "16 Harbor Ln, River City, ST",
    stillDistrict: "Still District 5",
    assignedUnits: "Engine 1, Engine 7, Ladder 6, Medic 4",
    currentState: "On scene",
    lastUpdated: "1m ago",
    receivedAt: "07:41:31",
    dispatchInfo:
      "Structure Fire | Priority 1 | 16 Harbor Ln, River City, ST | Engine 1, Engine 7, Ladder 6, Medic 4",
    mapReference: "Grid D3",
    reportedBy: "Dispatch Center",
    callbackNumber: "(555) 0102",
    apparatus: [
      {
        unit: "Engine 1",
        unitType: "Engine",
        status: "On scene",
        crew: "4",
        eta: "Arrived",
      },
      {
        unit: "Engine 7",
        unitType: "Engine",
        status: "On scene",
        crew: "4",
        eta: "Arrived",
      },
      {
        unit: "Ladder 6",
        unitType: "Truck",
        status: "On scene",
        crew: "3",
        eta: "Arrived",
      },
      {
        unit: "Medic 4",
        unitType: "Medic",
        status: "On standby",
        crew: "2",
        eta: "Arrived",
      },
    ],
    dispatchNotes: [
      {
        time: "07:41:31",
        text: "Multiple callers reporting visible flames from roof line.",
      },
      {
        time: "07:46:12",
        text: "Upgraded to second alarm assignment, defensive strategy.",
      },
      {
        time: "07:52:40",
        text: "Utility company notified for emergency shutoff.",
      },
      {
        time: "07:59:06",
        text: "Primary search complete, no occupants located.",
      },
    ],
  },
];

export const INCIDENT_CALLS: IncidentCallSummary[] = INCIDENT_CALL_DETAILS.map(
  (call) => ({
    callNumber: call.callNumber,
    incidentType: call.incidentType,
    priority: call.priority,
    address: call.address,
    stillDistrict: call.stillDistrict,
    assignedUnits: call.assignedUnits,
    currentState: call.currentState,
    lastUpdated: call.lastUpdated,
    receivedAt: call.receivedAt,
    dispatchInfo: call.dispatchInfo,
  }),
);

export const HYDRANT_ADMIN_TABLE_ROWS: Array<{
  hydrantId: string;
  status: string;
  zone: string;
  lastInspection: string;
  flowRate: string;
}> = [
  {
    hydrantId: "H-112",
    status: "Out of Service",
    zone: "Harbor District",
    lastInspection: "2026-02-10",
    flowRate: "N/A",
  },
  {
    hydrantId: "H-047",
    status: "In Service",
    zone: "Oak District",
    lastInspection: "2026-01-18",
    flowRate: "1280 gpm",
  },
  {
    hydrantId: "H-203",
    status: "Needs Inspection",
    zone: "River Corridor",
    lastInspection: "2025-11-07",
    flowRate: "1120 gpm",
  },
];

export const DISPATCH_PARSING_PREVIEW: DispatchParsingPreviewRow[] = [
  {
    receivedAt: "09:11:02",
    callNumber: "D-260218-101",
    rawMessage:
      "CAD|CALL=D-260218-101|TYPE=MEDICAL|PRIORITY=2|ADDR=412 River St|UNITS=E2,M4",
    parsedSummary:
      "Medical Emergency | Priority 2 | 412 River St | Engine 2, Medic 4",
  },
  {
    receivedAt: "08:56:47",
    callNumber: "D-260218-099",
    rawMessage:
      "CAD|CALL=D-260218-099|TYPE=ALARM|PRIORITY=3|ADDR=95 Oak Ave|UNITS=E1,L6",
    parsedSummary:
      "Automatic Alarm | Priority 3 | 95 Oak Ave | Engine 1, Ladder 6",
  },
  {
    receivedAt: "07:41:31",
    callNumber: "D-260218-082",
    rawMessage:
      "CAD|CALL=D-260218-082|TYPE=STRUCT FIRE|PRIORITY=1|ADDR=16 Harbor Ln|UNITS=E1,E7,L6,M4",
    parsedSummary:
      "Structure Fire | Priority 1 | 16 Harbor Ln | Engine 1, Engine 7, Ladder 6, Medic 4",
  },
];

export const SUBMENU_PLACEHOLDER_NOTES: string[] = [
  "Route wiring is complete and ready for full module implementation.",
  "Data model, create/edit flows, and permissions can be layered next.",
  "Table filtering, exports, and audit history can be added per module.",
  "API integration points are prepared for future backend connectivity.",
];

function normalizePath(pathname: string): string {
  if (pathname === "/") {
    return pathname;
  }
  return pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

const MENUS_BY_PATH = [...MAIN_MENUS].sort(
  (left, right) => right.path.length - left.path.length,
);

const DISPLAY_CARDS: DisplayCardOption[] = MAIN_MENUS.flatMap((menu) =>
  menu.submenus.map((submenu) => ({
    ...submenu,
    parentMenuId: menu.id,
    parentMenuTitle: menu.title,
  })),
);

export const ALL_SUBMENU_PATHS = DISPLAY_CARDS.map((submenu) => submenu.path);

/** The signed-in person's grants from GET /api/permissions; null or missing keys fall back to role rules. */
export type AccessGrants = Record<string, boolean> | null | undefined;

export function canOpenSubmenu(
  submenu: NavSubmenu,
  parentMenu: MainMenu | undefined,
  role: UserRole,
  grants?: AccessGrants,
): boolean {
  if (submenu.superadminOnly && !isSuperadmin(role)) return false;
  if (grants && submenu.accessKey && submenu.accessKey in grants) {
    return grants[submenu.accessKey] === true;
  }
  // A page that starts off stays hidden until the server says it is on.
  if (submenu.startsOff || parentMenu?.startsOff) return false;
  if (isAdminOrHigher(role)) return true;
  return !submenu.adminOnly && !parentMenu?.adminOnly;
}

/** Same rule for a menu that is itself a page (no submenus), such as Command 360. */
function canOpenMenuPage(menu: MainMenu, role: UserRole, grants?: AccessGrants): boolean {
  if (grants && menu.accessKey && menu.accessKey in grants) return grants[menu.accessKey] === true;
  if (menu.startsOff) return false;
  return !menu.adminOnly || isAdminOrHigher(role);
}

/** Menus with only the pages this person may open. A menu whose pages are all hidden is left out. */
export function getVisibleMenus(role: UserRole, grants?: AccessGrants): MainMenu[] {
  const menus: MainMenu[] = [];
  for (const menu of MAIN_MENUS) {
    if (menu.submenus.length === 0) {
      if (canOpenMenuPage(menu, role, grants)) menus.push(menu);
      continue;
    }
    const submenus = menu.submenus.filter((submenu) => canOpenSubmenu(submenu, menu, role, grants));
    if (submenus.length === 0) continue;
    if (submenus.length === menu.submenus.length && (!menu.adminOnly || isAdminOrHigher(role))) {
      menus.push(menu);
      continue;
    }
    // An admin-only overview page stays admin-only, so the header opens the first allowed page instead.
    const headerPath = menu.adminOnly && !isAdminOrHigher(role) ? submenus[0].path : menu.path;
    menus.push({ ...menu, path: headerPath, submenus });
  }
  return menus;
}

export function getMainMenuById(menuId: MainMenuId): MainMenu | undefined {
  return MAIN_MENUS.find((menu) => menu.id === menuId);
}

export function getMainMenuByPath(pathname: string): MainMenu | undefined {
  const normalizedPath = normalizePath(pathname);
  return MENUS_BY_PATH.find(
    (menu) =>
      normalizedPath === menu.path ||
      normalizedPath.startsWith(`${menu.path}/`),
  );
}

export function getSubmenuByPath(pathname: string): NavSubmenu | undefined {
  const normalizedPath = normalizePath(pathname);
  return DISPLAY_CARDS.find((submenu) => submenu.path === normalizedPath);
}

export function getSubmenuForPath(pathname: string): NavSubmenu | undefined {
  const normalizedPath = normalizePath(pathname);
  const exact = getSubmenuByPath(normalizedPath);
  if (exact) {
    return exact;
  }
  return DISPLAY_CARDS.find((submenu) =>
    normalizedPath.startsWith(`${submenu.path}/`),
  );
}

export function getDisplayCardOptions(role: UserRole, grants?: AccessGrants): DisplayCardOption[] {
  return DISPLAY_CARDS.filter((card) =>
    canOpenSubmenu(card, getMainMenuById(card.parentMenuId), role, grants),
  );
}

/**
 * Whether this person may open a path: its page's View key, or the role rules for paths outside the menus.
 * A superadmin may open a page that starts off by typing its address, even while its menu is hidden.
 */
export function canOpenPath(pathname: string, role: UserRole, grants?: AccessGrants): boolean {
  const normalizedPath = normalizePath(pathname);
  const submenu = DISPLAY_CARDS.filter(
    (card) => normalizedPath === card.path || normalizedPath.startsWith(`${card.path}/`),
  ).sort((left, right) => right.path.length - left.path.length)[0];
  const parentMenu = getMainMenuByPath(normalizedPath);
  if (isSuperadmin(role) && (submenu?.startsOff || parentMenu?.startsOff)) return true;
  if (submenu) {
    return canOpenSubmenu(submenu, getMainMenuById(submenu.parentMenuId), role, grants);
  }
  if (parentMenu?.accessKey) return canOpenMenuPage(parentMenu, role, grants);
  // A menu's overview page opens only while at least one of its pages is open to this person.
  const menu = MAIN_MENUS.find((entry) => entry.path === normalizedPath && entry.submenus.length > 0);
  if (menu && grants) return menu.submenus.some((entry) => canOpenSubmenu(entry, menu, role, grants));
  return !isPathAdminOnly(normalizedPath) || isAdminOrHigher(role);
}

export function isPathAdminOnly(pathname: string): boolean {
  const normalizedPath = normalizePath(pathname);
  const matchedMenu = getMainMenuByPath(normalizedPath);
  if (matchedMenu?.adminOnly) {
    return true;
  }

  const submenu = DISPLAY_CARDS.find(
    (card) =>
      normalizedPath === card.path || normalizedPath.startsWith(`${card.path}/`),
  );
  if (!submenu) {
    return false;
  }

  if (submenu.adminOnly) {
    return true;
  }

  const parentMenu = getMainMenuById(submenu.parentMenuId);
  return Boolean(parentMenu?.adminOnly);
}

export function getIncidentCallDetail(
  callNumber: string,
): IncidentCallDetail | undefined {
  return INCIDENT_CALL_DETAILS.find((call) => call.callNumber === callNumber);
}

export function getDefaultPathForRole(): string {
  return "/dashboard";
}

