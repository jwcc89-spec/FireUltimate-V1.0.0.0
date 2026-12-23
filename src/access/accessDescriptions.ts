import type { GroupRecord } from "../api/groups";

/** Plain-language help text shown under each permission on the Access page. Keys match server/auth/accessCatalog.mjs. */
export const ACCESS_DESCRIPTIONS: Record<string, string> = {
  "users.manage": "Add, edit, and remove user accounts in Personnel Management, and see the account audit log.",
  "settings.department": "Save department settings (Setup/Configuration and other Admin Functions screens) and open this Access page.",
  "groups.manage": "Create, rename, and delete groups, and set what each group is allowed or denied.",
  "messages.send.group": "Pick whole groups as recipients in Messaging > Create Message. Anyone can still message individual people.",
  "notifications.manage": "Choose which groups get each alert, set quiet hours, and see the outgoing message list.",
  "incidents.view": "Open Incidents / Mapping and see incident lists and details.",
  "incidents.create": "Create a new incident by hand or edit an existing incident's details.",
  "incidents.delete": "Delete an incident permanently.",
  "reports.edit": "Fill in and save NERIS report drafts.",
  "neris.export": "Send a finished NERIS report to the national NERIS system.",
  "neris.settings": "Change NERIS Reporting and NERIS Configuration settings.",
  "neris.debug": "Use the NERIS debug and test tools.",
  "billing.view": "See Fire Recovery billing screens and statuses.",
  "billing.submit": "Send a NERIS report to Fire Recovery for billing.",
  "billing.settings": "Change Fire Recovery billing identifiers and rules.",
  "cad.rules": "Change Dispatch Parsing Settings and CAD automation rules.",
  "cad.emails.view": "Read the raw CAD dispatch emails the department receives.",
  "schedule.edit": "Change shift assignments on the personnel schedule.",
  "maintenance.submit": "Report a problem or submit a maintenance request for apparatus or equipment, and use parts on your own tickets.",
  "maintenance.manage":
    "Close and edit any apparatus Maintenance Logs record; manage types, vendors, and the Parts Log (add parts, edit, receive stock); set up preventive maintenance tasks and log them (Log Oil Change, PM Work Order, PM tasks on a ticket); edit apparatus inspection templates and link them to apparatus.",
  "equipment.manage":
    "Add, edit and delete Equipment List items (not Hose or SCBA), enter bulk test results, and close or delete their Equipment Maintenance records.",
  "hose.manage": "Add, edit and delete Hose, enter hose test results, and close or delete Hose maintenance records. Give this to the Hose committee.",
  "scba.manage":
    "Add, edit and delete SCBA packs and cylinders, enter flow and hydrostatic test results, and close or delete SCBA maintenance records. Give this to the SCBA committee.",
  "maps.manage": "Add and edit map markers and geofences.",
  "displays.manage": "Manage station TV display boards, announcements, and call takeover settings.",
  "inventory.complete": "Fill out and submit assigned checklists.",
  "inventory.manage": "Build checklist templates, assignments, and kits.",
  "controlled.sign": "Sign controlled-substance counts and events with a PIN.",
  "controlled.manage": "Manage the controlled-substance drug list, lots, events, and reports.",
  "supplies.manage": "Manage supply items, lots, par levels, and reorder alerts.",
  "ppe.manage": "Manage PPE items, events, retirement, and due alerts.",
  "policies.acknowledge": "Read and acknowledge assigned policies and DTBs.",
  "policies.manage": "Write, publish, and assign policies and DTBs.",
  "prevention.manage": "Add and edit properties, pre-plans, and fire prevention inspections.",
  "timesheets.submit": "Enter and submit time entries.",
  "timesheets.approve": "Approve or return submitted timesheets.",
  "pay.view": "See wages and pay totals.",
  "ems.write": "Open, create, and edit ePCRs.",
  "ems.review": "Review, unlock, edit locked, and delete ePCRs. Locked charts open for these people.",
  "ems.manage": "Change ePCR settings, pick lists, and the crew roster.",
  "ems.adminFields": "See and fill the ePCR fields marked admin only (for example billing), also after a chart is locked. Locked charts open for these people too.",
  "ems.qm": "Open Reporting > Quality Management to review locked ePCRs, add feedback and notes, and message the crew.",
  "ems.qm.clinical":
    "Open Reporting > Quality Management for Clinical reviews only. Everyone with Quality Management also has this. A User who holds only this (for example through a Clinical Review group) sees nothing else in the app.",
};

const PAGE_VIEW_DESCRIPTION =
  "Shows this page in the menu and lets the person open it. Saving on the page still needs that module's own permission.";

/** Help text for one permission; page View keys (page.<id>.view) share one sentence. */
export function accessDescription(key: string): string {
  if (ACCESS_DESCRIPTIONS[key]) return ACCESS_DESCRIPTIONS[key];
  return /^page\.[A-Za-z]+\.view$/.test(key) ? PAGE_VIEW_DESCRIPTION : "";
}

export const ROLE_LABELS: Record<string, string> = {
  user: "User",
  subadmin: "Subadmin",
  admin: "Admin",
  superadmin: "Superadmin",
};

export type Effect = "" | "allow" | "deny";

export function asEffect(value: string): Effect {
  return value === "allow" || value === "deny" ? value : "";
}

export function groupEffectFor(group: GroupRecord, permission: string): Effect {
  return asEffect(group.grants.find((grant) => grant.permission === permission)?.effect ?? "");
}

export const ACCESS_KIND_LABELS: Record<string, string> = {
  "page-view": "Page – View",
  "page-edit": "Page – Edit",
  action: "Action",
  feature: "Feature",
};
