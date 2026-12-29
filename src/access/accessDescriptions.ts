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
  // --- Lane A additions ---
  "shiftBoard.view": "Open the Shift Board: who fills each seat today, open seats, and warnings.",
  "shiftBoard.manage": "Assign and move people on the Shift Board.",
  "timeOff.view": "Request time off, mark available days, and see your own requests.",
  "timeOff.manage": "Approve or deny time-off requests for the department.",
  "jobBoard.view": "See posted jobs and sign up for them.",
  "jobBoard.manage": "Post jobs on the Job Board and confirm who works them.",
  "otCallout.view": "Open an overtime offer and answer Yes or No.",
  "otCallout.manage": "Start overtime hiring, review the OT sheet, and publish it to the schedule.",
  "otEqualization.view": "See the OT Equalization list and its rules.",
  "otEqualization.manage": "Add hour adjustments and opening balances to the OT Equalization list. The rules themselves cannot be edited.",
  "vacationBid.view": "See the vacation bid and pick days on your turn.",
  "vacationBid.manage": "Start a vacation bid, review picks, and send it to the next person.",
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
  // --- Lane C additions ---
  "supplies.view": "See supply items, stock, reorder, and expiring lists.",
  "ppe.view": "See PPE items and which checks are due.",
  "journal.view": "Read the station journal and the due list.",
  "journal.manage": "Edit or remove journal entries.",
  "analytics.view": "Run saved reports and see Insight Boards.",
  "analytics.manage": "Build, save, and share reports and Insight Boards.",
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
  // --- Lane B additions ---
  "payrollPreview.view": "Use the Payroll preview (sample data).",
  "payrollPreview.manage": "Approve time cards in the Payroll preview (sample data).",
  "command360.view": "Open the Command 360 incident command board.",
  "command360.manage": "Change Command 360 templates.",
  "dispatchAudio.view": "Open Dispatch Audio and play clips.",
  "dispatchAudio.manage": "Manage dispatch audio channels and clips.",
  "healthWellness.view": "Open Health and Wellness.",
  "healthWellness.manage": "Manage exposure types and health and wellness records.",
  "phonePreview.view": "Open the phone app preview.",
  "phonePreview.manage": "Manage the phone app preview.",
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
