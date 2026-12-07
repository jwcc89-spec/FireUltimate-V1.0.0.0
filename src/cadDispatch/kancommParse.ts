/**
 * KANCOMM (Kankakee County) Automatic R&R Notification parser.
 * Keeps ICOMM / Crescent semicolon parsing untouched — call only when profile is kancomm.
 */

export type KancommParseOptions = {
  /** Agency call sign that must appear after the CAD number, e.g. KB211. */
  callSign?: string;
};

export type KancommParseResult = {
  ok: true;
  dispatchNumber: string;
  incidentNumber: string;
  callSign: string;
  incidentType: string;
  address: string;
  occupancy: string;
  /** 24-hour local wall time as YYYY-MM-DD HH:MM:SS */
  receivedAt: string;
  alarmCode: string;
} | {
  ok: false;
  error: string;
};

const DEFAULT_CALL_SIGN = "KB211";

/** Map ALARM:FIRE → Fire; other codes stay title-cased from the token after ALARM:. */
export function kancommIncidentTypeFromAlarm(alarmCode: string): string {
  const code = String(alarmCode || "").trim().toUpperCase();
  if (code === "FIRE") return "Fire";
  if (!code) return "";
  return code.charAt(0) + code.slice(1).toLowerCase();
}

/** 2026-00007418 → 26-00007418 (yy + 8-digit sequence). */
export function kancommIncidentNumberFromCad(cadNumber: string): string {
  const match = String(cadNumber || "").trim().match(/^(\d{4})-(\d{8})$/);
  if (!match) return "";
  return `${match[1].slice(-2)}-${match[2]}`;
}

function splitCityAndOccupancy(afterComma: string): { city: string; occupancy: string } {
  const raw = String(afterComma || "").replace(/\s+/g, " ").trim();
  if (!raw) return { city: "", occupancy: "" };

  // Jammed first: KankakeeEDISON SCHOOL → city title-case then UPPER occupancy
  const jammed = raw.match(/^([A-Z][a-z]+)([A-Z0-9].*)$/);
  if (jammed) {
    return { city: jammed[1].trim(), occupancy: jammed[2].trim() };
  }

  const spaced = raw.match(/^([A-Za-z][A-Za-z .'-]*?)\s{1,}(.+)$/);
  if (spaced) {
    return { city: spaced[1].trim(), occupancy: spaced[2].trim() };
  }

  return { city: raw, occupancy: "" };
}

function normalizeKancommPlain(text: string): string {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\u00a0/g, " ")
    .trim();
}

function parseReceivedAt(datePart: string, timePart: string): string {
  const dateMatch = datePart.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const timeMatch = timePart.match(/^(\d{1,2}):(\d{2}):(\d{2})$/);
  if (!dateMatch || !timeMatch) return "";
  const month = dateMatch[1].padStart(2, "0");
  const day = dateMatch[2].padStart(2, "0");
  const year = dateMatch[3];
  const hour = timeMatch[1].padStart(2, "0");
  const minute = timeMatch[2];
  const second = timeMatch[3];
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
}

/**
 * Parse KANCOMM R&R plain text (after HTML → text extraction).
 * Accepts jammed and spaced city/occupancy and bracket variants.
 */
export function parseKancommDispatch(
  plainText: string,
  options: KancommParseOptions = {},
): KancommParseResult {
  const requiredSign = String(options.callSign || DEFAULT_CALL_SIGN).trim().toUpperCase();
  const plain = normalizeKancommPlain(plainText);
  if (!plain) return { ok: false, error: "The email had no dispatch text." };

  const lineMatch = plain.match(
    /ALARM:([A-Za-z0-9_-]+)\s+(.+?)\s+(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}:\d{2}:\d{2})\s*\[\s*([0-9-]+)\s+([A-Za-z0-9]+)\s*\]/i,
  );
  if (!lineMatch) {
    return {
      ok: false,
      error: "This email is not a recognized KANCOMM Automatic R&R body.",
    };
  }

  const alarmCode = lineMatch[1].trim();
  const addressBlock = lineMatch[2].trim();
  const datePart = lineMatch[3].trim();
  const timePart = lineMatch[4].trim();
  const dispatchNumber = lineMatch[5].trim();
  const callSign = lineMatch[6].trim().toUpperCase();

  if (callSign !== requiredSign) {
    return {
      ok: false,
      error: `Call sign ${callSign} does not match this department (${requiredSign}).`,
    };
  }

  const incidentNumber = kancommIncidentNumberFromCad(dispatchNumber);
  if (!incidentNumber) {
    return {
      ok: false,
      error: "The CAD number was not in YYYY-######## form.",
    };
  }

  const commaAt = addressBlock.lastIndexOf(",");
  if (commaAt < 0) {
    return { ok: false, error: "The address line is missing a city/occupancy comma." };
  }
  const street = addressBlock.slice(0, commaAt).trim();
  const { city, occupancy } = splitCityAndOccupancy(addressBlock.slice(commaAt + 1));
  const address = city ? `${street}, ${city}` : street;
  const receivedAt = parseReceivedAt(datePart, timePart);
  if (!receivedAt) {
    return { ok: false, error: "The call date/time could not be read." };
  }

  return {
    ok: true,
    dispatchNumber,
    incidentNumber,
    callSign,
    alarmCode: alarmCode.toUpperCase(),
    incidentType: kancommIncidentTypeFromAlarm(alarmCode),
    address,
    occupancy,
    receivedAt,
  };
}

export const KANCOMM_DEFAULT_CALL_SIGN = DEFAULT_CALL_SIGN;
