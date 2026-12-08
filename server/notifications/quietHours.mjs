/** Quiet hours use 24-hour HH:MM in the department time zone. */
const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isHhmm(value) {
  return HHMM.test(String(value ?? ""));
}

function minutesOf(value) {
  const match = HHMM.exec(String(value ?? ""));
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function zoneMinutes(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

/** When must a non-urgent message wait until? Returns null when it can go now. */
export function quietHoursResumeAt(settings, now = new Date()) {
  if (!settings?.quietHoursOn) return null;
  const start = minutesOf(settings.quietHoursStart);
  const end = minutesOf(settings.quietHoursEnd);
  if (start === null || end === null || start === end) return null;
  let current;
  try {
    current = zoneMinutes(now, settings.timeZone || "America/Chicago");
  } catch {
    return null;
  }
  const inside = start < end ? current >= start && current < end : current >= start || current < end;
  if (!inside) return null;
  const wait = (end - current + 1440) % 1440 || 1440;
  return new Date(now.getTime() + wait * 60_000);
}
