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
  /** CAD initial dispatch code, shown exactly as in the email (FIRE:STRUCTURE, MENTAL CASE, …). */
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
 * Preferred first line: dispatch code then a house-number street with a city comma.
 * Example: MENTAL CASE 155 W MERTENS ST 224, Kankakee …
 */
const ALARM_LINE_WITH_NUMBER_RE =
  /^([A-Za-z][A-Za-z0-9_ :./-]*?)\s+(\d+\b.*,.+)$/i;

/**
 * Intersection / no house number: single code token (BATTERY, ALARM:FIRE, FIRE:STRUCTURE)
 * then a letter-starting street that still has a city comma.
 * Example: BATTERY E COURT ST @ N WILDWOOD AVE, Kankakee
 */
const ALARM_LINE_INTERSECTION_RE =
  /^([A-Za-z][A-Za-z0-9_.:/-]*)\s+([A-Za-z].*,.+)$/i;

/** Date + time at the start of the CAD bracket line. */
const BRACKET_LINE_PREFIX_RE =
  /^(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}:\d{2}:\d{2})\s*/;

/** One [CAD-number call-sign] unit; a line may list several agencies. */
const BRACKET_UNIT_RE = /\[\s*([0-9-]+)\s+([A-Za-z0-9]+)\s*\]/g;

/** Initial dispatch code exactly as in the email (uppercased; spaces kept). */
export function kancommIncidentTypeFromAlarm(alarmCode: string): string {
  return String(alarmCode || "")
    .replace(/\s*:\s*/g, ":")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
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

type BracketPick = {
  datePart: string;
  timePart: string;
  dispatchNumber: string;
  callSign: string;
};

/** Prefer the [CAD callSign] for this department when several agencies share one line. */
function pickBracketFromLine(line: string, requiredSign: string): BracketPick | null {
  const prefix = line.match(BRACKET_LINE_PREFIX_RE);
  if (!prefix) return null;
  const datePart = prefix[1].trim();
  const timePart = prefix[2].trim();
  const rest = line.slice(prefix[0].length);
  let first: BracketPick | null = null;
  BRACKET_UNIT_RE.lastIndex = 0;
  let unitMatch: RegExpExecArray | null;
  while ((unitMatch = BRACKET_UNIT_RE.exec(rest)) !== null) {
    const entry: BracketPick = {
      datePart,
      timePart,
      dispatchNumber: unitMatch[1].trim(),
      callSign: unitMatch[2].trim().toUpperCase(),
    };
    if (!first) first = entry;
    if (entry.callSign === requiredSign) return entry;
  }
  return first;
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
    const withNumber = lines[i].match(ALARM_LINE_WITH_NUMBER_RE);
    const alarmMatch = withNumber ?? lines[i].match(ALARM_LINE_INTERSECTION_RE);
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
  let picked: BracketPick | null = null;
  for (let i = alarmLineIndex; i < lines.length; i += 1) {
    const preferred = pickBracketFromLine(lines[i], requiredSign);
    if (!preferred) continue;
    if (preferred.callSign === requiredSign) {
      bracketLineIndex = i;
      picked = preferred;
      break;
    }
    if (!picked) {
      bracketLineIndex = i;
      picked = preferred;
    }
  }
  if (bracketLineIndex < 0 || !picked) {
    return {
      ok: false,
      error: "This email is not a recognized KANCOMM Automatic R&R body.",
    };
  }

  const { datePart, timePart, dispatchNumber, callSign } = picked;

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
    alarmCode: kancommIncidentTypeFromAlarm(alarmCode),
    incidentType: kancommIncidentTypeFromAlarm(alarmCode),
    address,
    occupancy,
    receivedAt,
    notes,
  };
}

export const KANCOMM_DEFAULT_CALL_SIGN = DEFAULT_CALL_SIGN;
