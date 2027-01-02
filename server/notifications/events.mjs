/**
 * The alerts a department can turn on. Stage 7 wires the maintenance alerts; the rest are listed so admins can see what is coming.
 * `permission` is the access key a person must hold to receive the alert (so nobody is told about a page they cannot open).
 * `live` alerts are sent by the app today; the rest are listed in the plan for later stages.
 */
export const NOTIFICATION_EVENTS = [
  {
    key: "maintenance.created",
    section: "Maintenance",
    label: "New maintenance record",
    description: "Someone submits a new maintenance request or record.",
    permission: "page.maintenanceLogs.view",
    urgent: false,
    defaultOn: false,
    live: true,
  },
  {
    key: "maintenance.outOfService",
    section: "Maintenance",
    label: "Apparatus or equipment Out of Service",
    description: "A maintenance record takes apparatus or equipment out of service. Sent right away, even in quiet hours.",
    permission: "page.maintenanceLogs.view",
    urgent: true,
    defaultOn: false,
    live: true,
  },
  {
    key: "maintenance.completed",
    section: "Maintenance",
    label: "Maintenance completed",
    description: "A maintenance record is marked Completed. The person who created it is also told.",
    permission: "page.maintenanceLogs.view",
    urgent: false,
    defaultOn: true,
    live: true,
  },
  {
    key: "maintenance.assigned",
    section: "Maintenance",
    label: "Maintenance assigned to me",
    description: "A maintenance record is assigned to you. Only the assigned person is told.",
    permission: "page.maintenanceLogs.view",
    urgent: false,
    defaultOn: true,
    directOnly: true,
    live: true,
  },
];

const STAGE_9_LIVE = new Set([
  "maintenance.pmDue",
  "inspection.deficiency",
  "checklist.flagged",
  "incident.created",
  "trade.requested",
  "trade.decided",
  "trade.needsApproval",
  "policy.assigned",
  "message.new",
  "ems.qmInfoNeeded",
  "ems.restock",
  "controlled.discrepancy",
  "kit.sealProblem",
  "kit.expiring",
  "supply.belowMinimum",
  "supply.expiring",
  "ppe.due",
]);
const DIRECT_ONLY_ON = new Set(["trade.requested", "trade.decided", "policy.assigned", "message.new", "ems.qmInfoNeeded", "ems.restock"]);

const LATER = [
  ["maintenance.pmDue", "Maintenance", "Preventive maintenance due", "A PM is due within 7 days or overdue.", "page.maintenanceLogs.view", false],
  ["inspection.deficiency", "Inspections", "Apparatus inspection with deficiencies", "An apparatus inspection is submitted with failed items.", "page.apparatusInspections.view", false],
  ["checklist.flagged", "Checklists", "Flagged checklist", "A checklist submission is flagged (EMS, TRT committees).", "page.checklists.view", false],
  ["incident.created", "Incidents", "New incident or CAD dispatch", "A new incident or CAD dispatch arrives. Sent right away.", "incidents.view", true],
  ["trade.requested", "Trades", "Trade requested", "Someone asks you for a trade.", "page.trades.view", false],
  ["trade.decided", "Trades", "Trade decided", "A trade you requested is approved or denied.", "page.trades.view", false],
  ["trade.needsApproval", "Trades", "Trade needs approval", "A trade is waiting for an approver.", "page.trades.view", false],
  ["policy.assigned", "Policies", "Policy or DTB assigned to me", "A policy or DTB is assigned to you.", "policies.acknowledge", false],
  ["ems.qmInfoNeeded", "ePCR", "ePCR chart needs my fix (QM)", "Quality review sent a chart you locked back with feedback. Only the report number is sent, never patient details.", "ems.write", false],
  ["ems.restock", "ePCR", "Restock list from a chart", "A crew member sends the restock list from a chart you are on. Only supply names and counts are sent, never patient details.", "ems.write", false],
  ["controlled.discrepancy", "Controlled Substances", "Controlled-substance discrepancy", "A drug box count does not match what is on hand, or its seal tag changed with no logged event.", "controlled.manage", false],
  ["kit.sealProblem", "Kits", "Kit seal problem", "A rig check or reseal finds a kit's seal missing, broken, or not the seal last applied.", "page.kits.view", false],
  ["kit.expiring", "Kits", "Kit item expiring", "Something in a kit or drug box expires within the department's warning days, or has expired.", "page.kits.view", false],
  ["supply.belowMinimum", "Supplies", "Supply below minimum", "A supply item's on-hand quantity is below its minimum.", "supplies.view", false],
  ["supply.expiring", "Supplies", "Supply lot expiring", "A supply lot expires within the department's warning days, or has expired.", "supplies.view", false],
  ["ppe.due", "PPE", "PPE check due", "A member's gear is due for inspection, cleaning, or retirement.", "ppe.view", false],
  ["message.new", "Messaging", "New message", "A new message arrives in one of your conversations (group or person-to-person).", "page.viewMessages.view", false],
].map(([key, section, label, description, permission, urgent]) => ({
  key,
  section,
  label,
  description,
  permission,
  urgent,
  // Stage 9/10: these alerts are sent by the app. The "to me" alerts and new messages reach only the named people, so they start on.
  defaultOn: DIRECT_ONLY_ON.has(key),
  directOnly: DIRECT_ONLY_ON.has(key),
  live: STAGE_9_LIVE.has(key),
}));

NOTIFICATION_EVENTS.push(...LATER);

// --- Lane A additions ---
// The person and admins are named by the sender, so these start on; a rule can add more people or turn them off.
NOTIFICATION_EVENTS.push(
  ...[
    ["qualification.expiring", "Qualification expiring", "A qualification expires within 30 days. The person and admins are told."],
    ["qualification.expired", "Qualification expired", "A qualification has expired. Admins are told."],
  ].map(([key, label, description]) => ({
    key,
    section: "Scheduling",
    label,
    description,
    permission: "page.schedule.view",
    urgent: false,
    defaultOn: true,
    directOnly: false,
    live: true,
  })),
);

export const NOTIFICATION_EVENT_BY_KEY = new Map(NOTIFICATION_EVENTS.map((event) => [event.key, event]));

/** Turning an alert on for someone starts with every channel on; each person can switch channels off. Text is stored now and sent once texting launches (Stage 8). */
export const DEFAULT_CHANNELS = { inApp: true, email: true, sms: true };
