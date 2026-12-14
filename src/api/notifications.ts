import { apiJson, send } from "./maintenance";

export interface NotificationItem {
  id: string;
  eventKey: string;
  title: string;
  body: string;
  linkPath: string;
  urgent: boolean;
  read: boolean;
  createdAt: string;
}

export interface NotificationList {
  unread: number;
  items: NotificationItem[];
}

export interface NotificationPreferenceRow {
  eventKey: string;
  label: string;
  description: string;
  urgent: boolean;
  inApp: boolean;
  email: boolean;
  sms: boolean;
}

export interface NotificationRuleRow {
  eventKey: string;
  section: string;
  live: boolean;
  label: string;
  description: string;
  urgent: boolean;
  directOnly: boolean;
  enabled: boolean;
  allowDuringQuietHours: boolean;
  groupIds: string[];
  userIds: string[];
}

export interface NotificationQuietHours {
  quietHoursOn: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  timeZone: string;
}

export interface NotificationRulesPayload {
  events: NotificationRuleRow[];
  groups: Array<{ id: string; name: string }>;
  people: Array<{ userId: string; username: string; fullName: string }>;
  settings: NotificationQuietHours;
  texts: { enabled: boolean; usedThisMonth: number; monthlyLimit: number };
}

export interface NotificationTextStatus {
  departmentEnabled: boolean;
  hasPhone: boolean;
  phoneConfirmed: boolean;
  optedOut: boolean;
}

export interface OutboxRow {
  id: string;
  channel: string;
  toAddress: string;
  subject: string;
  status: string;
  attempts: number;
  lastError: string;
  createdAt: string;
}

export const getNotifications = () => apiJson<NotificationList>("/api/notifications");
export const markNotificationsRead = (body: { ids?: string[]; all?: boolean }) =>
  apiJson<{ done: boolean }>("/api/notifications/read", send("POST", body));
export const getNotificationPreferences = () =>
  apiJson<{ items: NotificationPreferenceRow[]; text: NotificationTextStatus }>("/api/notifications/preferences");
export const saveNotificationPreference = (body: { eventKey: string; inApp: boolean; email: boolean; sms: boolean }) =>
  apiJson<unknown>("/api/notifications/preferences", send("PUT", body));
export const getNotificationRules = () => apiJson<NotificationRulesPayload>("/api/notifications/rules");
export const saveNotificationRule = (
  eventKey: string,
  body: { enabled: boolean; allowDuringQuietHours: boolean; groupIds: string[]; userIds: string[] },
) => apiJson<unknown>(`/api/notifications/rules/${encodeURIComponent(eventKey)}`, send("PUT", body));
export const saveNotificationQuietHours = (body: NotificationQuietHours) =>
  apiJson<unknown>("/api/notifications/settings", send("PUT", body));
export const getNotificationOutbox = () => apiJson<{ items: OutboxRow[] }>("/api/notifications/outbox");
