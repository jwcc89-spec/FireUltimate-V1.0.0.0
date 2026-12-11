export const VIEW_MESSAGES_PATH = "/messaging/view-messages";
export const CREATE_MESSAGE_PATH = "/messaging/create-message";
export const MESSAGES_REFRESH_MS = 30_000;

const pad = (value: number) => String(value).padStart(2, "0");

/** 24-hour time; today shows only the time, other days add MM/DD (and the year when it differs). */
export function messageTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (date.toDateString() === now.toDateString()) return time;
  const day = `${pad(date.getMonth() + 1)}/${pad(date.getDate())}`;
  return date.getFullYear() === now.getFullYear() ? `${day} ${time}` : `${day}/${date.getFullYear()} ${time}`;
}
