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
  /** Dispatcher note lines between the address and the CAD bracket line. */
  notes: string;
} | {
  ok: false;
  error: string;
};

const DEFAULT_CALL_SIGN = "KB211";

/**
 * "ALARM:FIRE 1991 E MAPLE ST, ..." or "ALARM:FIRE:STRUCTURE 751 N 5TH AVE 6, ..."
 * (ALARM: prefix optional; code may have :SUBTYPE parts; address starts with a digit).
 */
const ALARM_LINE_RE =
  /^(?:ALARM\s*:\s*)?([A-Za-z][A-Za-z0-9_-]*(?::[A-Za-z0-9_ -]+?)*)\s+(\d.*,.*)$/i;

const BRACKET_LINE_RE =
  /(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}:\d{2}:\d{2})\s*\[\s*([0-9-]+)\s+([A-Za-z0-9]+)\s*\]/i;

/** Map ALARM:FIRE → Fire; other codes stay title-cased from the token after ALARM:. */
export function kancommIncidentTypeFromAlarm(alarmCode: string): string {
  const parts = String(alarmCode || "")
    .split(":")
    .map((part) => part.trim().toUpperCase())
    .filter(Boolean);
  if (parts.length === 0) return "";
  // FIRE:STRUCTURE -> STRUCTURE:FIRE so the specific kind comes first and nothing is dropped.
  if (parts.length > 1) return parts.reverse().join(":");
  const code = parts[0];
  return code === "FIRE" ? "Fire" : code.charAt(0) + code.slice(1).toLowerCase();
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

function isDateOnlyMarkerLine(line: string): boolean {
  return /^\*{0,}\s*\d{1,2}\/\d{1,2}\/\d{4}\s*\*{0,}$/.test(line.trim());
}

/**
 * Parse KANCOMM R&R plain text (after HTML → text extraction).
 * Accepts short two-line bodies and longer bodies with dispatcher notes
 * between the address line and the CAD bracket line.
 */
export function parseKancommDispatch(
  plainText: string,
  options: KancommParseOptions = {},
): KancommParseResult {
  const requiredSign = String(options.callSign || DEFAULT_CALL_SIGN).trim().toUpperCase();
  const plain = normalizeKancommPlain(plainText);
  if (!plain) return { ok: false, error: "The email had no dispatch text." };

  const lines = plain.split("\n").map((line) => line.trim()).filter((line) => line.length > 0);
  let alarmLineIndex = -1;
  let alarmCode = "";
  let addressBlock = "";
  for (let i = 0; i < lines.length; i += 1) {
    const alarmMatch = lines[i].match(ALARM_LINE_RE);
    if (!alarmMatch) continue;
    alarmLineIndex = i;
    alarmCode = alarmMatch[1].trim();
    addressBlock = alarmMatch[2].trim();
    break;
  }
  if (alarmLineIndex < 0 || !addressBlock) {
    return {
      ok: false,
      error: "This email is not a recognized KANCOMM Automatic R&R body.",
    };
  }

  let bracketLineIndex = -1;
  let datePart = "";
  let timePart = "";
  let dispatchNumber = "";
  let callSign = "";
  for (let i = alarmLineIndex; i < lines.length; i += 1) {
    const bracketMatch = lines[i].match(BRACKET_LINE_RE);
    if (!bracketMatch) continue;
    const sign = bracketMatch[4].trim().toUpperCase();
    if (sign !== requiredSign) continue;
    bracketLineIndex = i;
    datePart = bracketMatch[1].trim();
    timePart = bracketMatch[2].trim();
    dispatchNumber = bracketMatch[3].trim();
    callSign = sign;
    break;
  }
  if (bracketLineIndex < 0) {
    // Fall back: any agency bracket on/after the alarm line (then reject if sign mismatches).
    for (let i = alarmLineIndex; i < lines.length; i += 1) {
      const bracketMatch = lines[i].match(BRACKET_LINE_RE);
      if (!bracketMatch) continue;
      bracketLineIndex = i;
      datePart = bracketMatch[1].trim();
      timePart = bracketMatch[2].trim();
      dispatchNumber = bracketMatch[3].trim();
      callSign = bracketMatch[4].trim().toUpperCase();
      break;
    }
  }
  if (bracketLineIndex < 0) {
    return {
      ok: false,
      error: "This email is not a recognized KANCOMM Automatic R&R body.",
    };
  }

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

  const noteLines = lines
    .slice(alarmLineIndex + 1, bracketLineIndex)
    .filter((line) => !isDateOnlyMarkerLine(line));
  const notes = noteLines.join("\n");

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
    notes,
  };
}

export const KANCOMM_DEFAULT_CALL_SIGN = DEFAULT_CALL_SIGN;
