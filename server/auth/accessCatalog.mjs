/**
 * Access catalog for the department Access/Restrictions system.
 * Stage 2 keeps all existing permission keys unchanged so default behavior stays the same.
 */
export const ACCESS_CATALOG = [
  { key: "users.manage", label: "Manage accounts", section: "Accounts", kind: "action", minimumRole: "admin" },
  { key: "settings.department", label: "Change department settings", section: "Department Setup", kind: "page-edit", minimumRole: "admin" },
  { key: "groups.manage", label: "Manage groups and group permissions", section: "Department Setup", kind: "page-edit", minimumRole: "admin" },
  { key: "incidents.view", label: "View incidents", section: "Incidents", kind: "page-view", minimumRole: "user" },
  { key: "incidents.create", label: "Create or edit an incident by hand", section: "Incidents", kind: "page-edit", minimumRole: "admin" },
  { key: "incidents.delete", label: "Delete an incident", section: "Incidents", kind: "action", minimumRole: "admin" },
  { key: "reports.edit", label: "Edit NERIS report drafts", section: "NERIS Reporting", kind: "page-edit", minimumRole: "user" },
  { key: "neris.export", label: "Send a NERIS report", section: "NERIS Reporting", kind: "action", minimumRole: "admin" },
  { key: "neris.settings", label: "Change NERIS settings", section: "NERIS Reporting", kind: "page-edit", minimumRole: "admin" },
  { key: "neris.debug", label: "Use NERIS debug tools", section: "NERIS Reporting", kind: "feature", minimumRole: "superadmin" },
  { key: "billing.view", label: "View billing information", section: "Fire Recovery Billing", kind: "page-view", minimumRole: "admin" },
  { key: "billing.submit", label: "Send a NERIS report for billing", section: "Fire Recovery Billing", kind: "action", minimumRole: "admin", inherits: "billing.view" },
  { key: "billing.settings", label: "Change Fire Recovery settings", section: "Fire Recovery Billing", kind: "page-edit", minimumRole: "admin", inherits: "billing.view" },
  { key: "cad.rules", label: "Change CAD rules", section: "CAD", kind: "page-edit", minimumRole: "admin" },
  { key: "cad.emails.view", label: "View CAD emails", section: "CAD", kind: "page-view", minimumRole: "admin", inherits: "cad.rules" },
  { key: "schedule.edit", label: "Edit the schedule", section: "Scheduling", kind: "page-edit", minimumRole: "user" },
  { key: "maintenance.submit", label: "Submit maintenance requests", section: "Apparatus & Maintenance", kind: "action", minimumRole: "user" },
  { key: "maintenance.manage", label: "Manage maintenance records, types, vendors, parts and preventive maintenance", section: "Apparatus & Maintenance", kind: "page-edit", minimumRole: "admin", inherits: "maintenance.submit" },
  { key: "maps.manage", label: "Edit map markers and geofences", section: "Mapping", kind: "page-edit", minimumRole: "admin" },
  { key: "displays.manage", label: "Manage station displays and announcements", section: "Displays", kind: "page-edit", minimumRole: "admin" },
  { key: "inventory.complete", label: "Complete checklists", section: "Inventory", kind: "action", minimumRole: "user" },
  { key: "inventory.manage", label: "Build checklists and kits", section: "Inventory", kind: "page-edit", minimumRole: "admin", inherits: "inventory.complete" },
  { key: "policies.acknowledge", label: "Acknowledge policies and DTBs", section: "Policies", kind: "action", minimumRole: "user" },
  { key: "policies.manage", label: "Write, publish and assign policies", section: "Policies", kind: "page-edit", minimumRole: "admin", inherits: "policies.acknowledge" },
  { key: "prevention.manage", label: "Manage properties, pre-plans and inspections", section: "Fire Prevention", kind: "page-edit", minimumRole: "admin" },
  { key: "timesheets.submit", label: "Submit time entries", section: "Time & Pay", kind: "action", minimumRole: "user" },
  { key: "timesheets.approve", label: "Approve timesheets", section: "Time & Pay", kind: "action", minimumRole: "admin", inherits: "timesheets.submit" },
  { key: "pay.view", label: "View wages and pay totals", section: "Time & Pay", kind: "page-view", minimumRole: "admin" },
  { key: "ems.write", label: "View, create and edit EMS patient care reports", section: "EMS", kind: "page-edit", minimumRole: "user" },
  { key: "ems.review", label: "Review, lock, unlock and delete EMS reports", section: "EMS", kind: "action", minimumRole: "admin", inherits: "ems.write" },
  { key: "ems.manage", label: "Change EMS settings and pick lists", section: "EMS", kind: "page-edit", minimumRole: "admin", inherits: "ems.write" },
];

export const ACCESS_CATALOG_BY_KEY = new Map(ACCESS_CATALOG.map((item) => [item.key, item]));
export const ACCESS_KEYS = ACCESS_CATALOG.map((item) => item.key);
