/**
 * The alerts a department can turn on. Stage 7 wires the maintenance alerts.
 * `permission` is the access key a person must hold to receive the alert (so nobody is told about a page they cannot open).
 * `live` alerts are sent by the app today; the rest are listed in the plan for later stages.
 */
export const NOTIFICATION_EVENTS = [
  {
    key: "maintenance.created",
    label: "New maintenance record",
    description: "Someone submits a new maintenance request or record.",
    permission: "page.maintenanceLogs.view",
    urgent: false,
    defaultOn: false,
    live: true,
  },
  {
    key: "maintenance.outOfService",
    label: "Apparatus or equipment Out of Service",
    description: "A maintenance record takes apparatus or equipment out of service. Sent right away, even in quiet hours.",
    permission: "page.maintenanceLogs.view",
    urgent: true,
    defaultOn: false,
    live: true,
  },
  {
    key: "maintenance.completed",
    label: "Maintenance completed",
    description: "A maintenance record is marked Completed. The person who created it is also told.",
    permission: "page.maintenanceLogs.view",
    urgent: false,
    defaultOn: true,
    live: true,
  },
  {
    key: "maintenance.assigned",
    label: "Maintenance assigned to me",
    description: "A maintenance record is assigned to you. Only the assigned person is told.",
    permission: "page.maintenanceLogs.view",
    urgent: false,
    defaultOn: true,
    directOnly: true,
    live: true,
  },
];

export const NOTIFICATION_EVENT_BY_KEY = new Map(NOTIFICATION_EVENTS.map((event) => [event.key, event]));

export const DEFAULT_CHANNELS = { inApp: true, email: true, sms: false };
