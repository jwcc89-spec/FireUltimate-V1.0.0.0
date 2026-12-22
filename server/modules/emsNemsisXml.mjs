/**
 * NEMSIS 3.5.1 EMSDataSet XML for one EMS report.
 *
 * The writer walks server/nemsis/emsStructure.generated.json (built from the official XSDs by
 * scripts/ems/build-nemsis-structure.mjs), so element order and group nesting always follow the XSD.
 * Report fields are stored flat by element ID (rows for repeating groups); the XSD decides where each goes.
 *
 * Rules (Stage 2):
 * - Required elements with no value are written as Not Recorded (xsi:nil + NV="7701003").
 * - A stored Not Value code (77xxxxx) or pertinent negative code (88xxxxx) is written as the NV / PN attribute.
 * - eSituation.10, eMedications.03 and eProcedures.03 keep a value when they have a PN (national rules 6–8).
 *   A lone "Symptom Not Present" on eSituation.10 becomes Not Applicable. Assessed-absent symptoms live in
 *   custom.symptomsNotPresent and export as eSituation.10 with PN="8801031" plus the ICD-10 code.
 * - History Medications marked Unable to Obtain export eHistory.12 as Unable to Complete (PN 8801023).
 * - Optional groups with no values are left out. App-only keys (custom.*) are never written.
 * - Local times (2026-11-28T14:05) get the department's UTC offset for that date.
 * - City names (eScene.17, ePatient.06, eDisposition.04) become GNIS codes using server/nemsis/gnis-cities.generated.json.
 *   A city that cannot be matched is left out (Not Recorded when the element is required) and reported by cityProblems().
 * - PatientCareReport/@UUID is a stable UUID derived from the tenant and report ID (no schema change needed).
 * - Illinois departments (Step 3.3, see emsIllinois.mjs): eResponse.13 is the unit's IDPH vehicle number, and the file
 *   carries the "Illinois EMS System Number" custom element (configuration in the Header, result in each record).
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { illinoisCustomConfigurationLines, illinoisCustomResults, isIllinois, vehicleNumberFor } from "./emsIllinois.mjs";

const STRUCTURE = JSON.parse(readFileSync(new URL("../nemsis/emsStructure.generated.json", import.meta.url), "utf8"));
const GNIS = JSON.parse(readFileSync(new URL("../nemsis/gnis-cities.generated.json", import.meta.url), "utf8")).states;
const PACKAGE = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
const SCHEMA_VERSION = STRUCTURE.version;
export const STATE_FIPS = {
  AL: "01", AK: "02", AZ: "04", AR: "05", CA: "06", CO: "08", CT: "09", DE: "10", DC: "11", FL: "12",
  GA: "13", HI: "15", ID: "16", IL: "17", IN: "18", IA: "19", KS: "20", KY: "21", LA: "22", ME: "23",
  MD: "24", MA: "25", MI: "26", MN: "27", MS: "28", MO: "29", MT: "30", NE: "31", NV: "32", NH: "33",
  NJ: "34", NM: "35", NY: "36", NC: "37", ND: "38", OH: "39", OK: "40", OR: "41", PA: "42", RI: "44",
  SC: "45", SD: "46", TN: "47", TX: "48", UT: "49", VT: "50", VA: "51", WA: "53", WV: "54", WI: "55",
  WY: "56", AS: "60", GU: "66", MP: "69", PR: "72", VI: "78",
};
const LOCAL_STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;
const TIME_ZONE = "America/Chicago";
const NOT_RECORDED = "7701003";
const NOT_APPLICABLE = "7701001";
const NV_CODE = /^77\d{5}$/;
const PN_CODE = /^88\d{5}$/;
/** These PNs sit beside a real code; writing xsi:nil fails national Schematron. */
const PN_WITH_VALUE = new Set(["eSituation.10", "eMedications.03", "eProcedures.03"]);
const SYMPTOM_NOT_PRESENT = "8801031";
const UNABLE_TO_COMPLETE = "8801023";
const HOME_MEDS_UTO = "homeMeds";

export const SOFTWARE = { creator: "Fire Ultimate HQ", name: "Fire Ultimate", version: PACKAGE.version };

export function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** "2026-11-28T14:05" (department local time) to "2026-11-28T14:05:00-06:00". */
export function withOffset(stamp, timeZone = TIME_ZONE) {
  const full = stamp.length === 16 ? `${stamp}:00` : stamp;
  const [datePart, timePart] = full.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute, second] = timePart.split(":").map(Number);
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(guess)
    .find((part) => part.type === "timeZoneName")?.value;
  const match = /GMT([+-]\d{2}):?(\d{2})?/.exec(name ?? "");
  const offset = match ? `${match[1]}:${match[2] ?? "00"}` : "+00:00";
  return `${full}${offset}`;
}

/** A stable RFC 4122 (version 5 style) UUID from the tenant and report ID. */
export function reportUuid(report) {
  const hash = createHash("sha1").update(`fireultimate-ems:${report.tenantId ?? ""}:${report.id}`).digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** City element -> the state element beside it. */
const CITY_FIELDS = { "eScene.17": "eScene.18", "ePatient.06": "ePatient.08", "eDisposition.04": "eDisposition.05" };

function normalizeCity(name) {
  return String(name)
    .toLowerCase()
    .replace(/^(city|village|town|township) of\s+/, "")
    .replace(/\s+(city|village|town|township|twp)\.?$/, "")
    .replace(/^(saint|st\.?)\s+/, "st ")
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const cityIndex = new Map();
function citiesFor(stateFips) {
  if (!cityIndex.has(stateFips)) {
    const map = new Map();
    for (const [name, gnis, rank] of GNIS[stateFips] ?? []) {
      const key = normalizeCity(name);
      const current = map.get(key);
      if (!current || rank < current.rank) map.set(key, { gnis, rank });
    }
    cityIndex.set(stateFips, map);
  }
  return cityIndex.get(stateFips);
}

/** GNIS code for a city name in a state (FIPS), or "" when it cannot be matched. Numbers pass through. */
export function gnisForCity(name, stateFips) {
  const text = String(name ?? "").trim();
  if (!text) return "";
  if (/^\d+$/.test(text)) return text;
  return String(citiesFor(stateFips).get(normalizeCity(text))?.gnis ?? "");
}

function stateFipsOf(settings) {
  const state = String(settings?.agencyState ?? "").toUpperCase();
  return STATE_FIPS[state] ?? "17";
}

/** Replaces city names with GNIS codes (or "" when unmatched). Returns the new payload and the cities it could not match. */
export function resolveCities(payload, settings) {
  const next = { ...payload };
  const unmatched = [];
  for (const [cityKey, stateKey] of Object.entries(CITY_FIELDS)) {
    const value = String(payload[cityKey] ?? "").trim();
    if (!value || /^\d+$/.test(value) || /^77\d{5}$/.test(value)) continue;
    const stateFips = String(payload[stateKey] ?? "") || stateFipsOf(settings);
    const code = gnisForCity(value, stateFips);
    if (code) next[cityKey] = code;
    else {
      next[cityKey] = "";
      unmatched.push({ key: cityKey, value });
    }
  }
  return { payload: next, unmatched };
}

/** Messages for the Validate button: city names the export could not turn into GNIS codes. */
export function cityProblems(payload, settings) {
  return resolveCities(payload, settings).unmatched.map(({ key, value }) => ({
    level: "warning",
    source: "app",
    element: key,
    message: `The city "${value}" was not found in the GNIS city list, so it is left out of the file. Check the spelling and the state.`,
    location: "",
  }));
}

/** Elements that hold a file as base64: the chart keeps a data URL, the file wants the base64 part only. */
const BINARY_ELEMENTS = new Set(["eOther.18", "eOther.11", "eDevice.05", "eLabs.08"]);

function textOf(key, value) {
  if (value === null || value === undefined || value === false) return "";
  const text = String(value).trim();
  if (!text) return "";
  if (BINARY_ELEMENTS.has(key)) return text.replace(/^data:[^,]*,/, "");
  return LOCAL_STAMP.test(text) ? withOffset(text) : text;
}

function listOf(value) {
  if (Array.isArray(value)) return value.map((entry) => textOf("", entry)).filter(Boolean);
  const text = textOf("", value);
  return text ? [text] : [];
}

/** Unable to Obtain on History → Medications: Illinois still needs eHistory.12 as a value or PN. */
function applyHomeMedsUto(payload) {
  if (!listOf(payload?.["custom.unableToObtain"]).includes(HOME_MEDS_UTO)) return payload;
  const rows = Array.isArray(payload["eHistory.CurrentMedsGroup"]) ? payload["eHistory.CurrentMedsGroup"] : [];
  const filled = rows.some((row) => textOf("eHistory.12", row?.["eHistory.12"]));
  if (filled) return payload;
  return { ...payload, "eHistory.CurrentMedsGroup": [{ id: "uto", "eHistory.12": UNABLE_TO_COMPLETE }] };
}

function isRepeating(node) {
  return node.max === "unbounded" || node.max > 1;
}

function needsNotValue(node) {
  return Boolean(node.nil) && (node.min >= 1 || node.u === "Required" || node.u === "Mandatory");
}

/** Other Associated Symptoms: present ICD codes, assessed-absent ICD codes with PN, or a Not Value. */
function situation10Lines(node, scope, indent) {
  const present = [];
  const notValues = [];
  let loneNotPresent = false;
  for (const entry of listOf(scope[node.n])) {
    if (NV_CODE.test(entry)) notValues.push(entry);
    else if (entry === SYMPTOM_NOT_PRESENT || PN_CODE.test(entry)) loneNotPresent = true;
    else present.push(entry);
  }
  const absent = listOf(scope["custom.symptomsNotPresent"]).filter((entry) => !NV_CODE.test(entry) && !PN_CODE.test(entry));
  const lines = [];
  for (const code of present) lines.push(`${indent}<${node.n}>${escapeXml(code)}</${node.n}>`);
  for (const code of absent) lines.push(`${indent}<${node.n} PN="${SYMPTOM_NOT_PRESENT}">${escapeXml(code)}</${node.n}>`);
  if (lines.length > 0) return { lines, hasValue: true };
  if (notValues.length > 0) {
    return { lines: [`${indent}<${node.n} xsi:nil="true" NV="${notValues[0]}"/>`], hasValue: true };
  }
  if (loneNotPresent) {
    // Old charts stored Symptom Not Present as if it were a symptom code. PN needs an ICD-10 value, so send Not Applicable.
    return { lines: [`${indent}<${node.n} xsi:nil="true" NV="${NOT_APPLICABLE}"/>`], hasValue: true };
  }
  if (needsNotValue(node)) {
    const attribute = node.nv ? ` NV="${NOT_RECORDED}"` : "";
    return { lines: [`${indent}<${node.n} xsi:nil="true"${attribute}/>`], hasValue: false };
  }
  return { lines: [], hasValue: false };
}

/** Lines for one leaf element. `hasValue` is true when real data (not a Not Value filler) was written. */
function leafLines(node, scope, indent) {
  if (node.n === "eSituation.10") return situation10Lines(node, scope, indent);
  const raw = scope[node.n];
  const entries = (Array.isArray(raw) ? raw : [raw]).map((entry) => textOf(node.n, entry)).filter(Boolean);
  const wanted = isRepeating(node) ? entries : entries.slice(0, 1);
  const lines = [];
  for (const entry of wanted) {
    if (node.pn && PN_CODE.test(entry)) {
      if (PN_WITH_VALUE.has(node.n)) {
        // A lone PN cannot be written as nil on these elements; fall through to Not Recorded when nothing else is stored.
        continue;
      }
      // A pertinent negative replaces the value, so it only fits elements that can be nil.
      if (node.nil) lines.push(`${indent}<${node.n} xsi:nil="true" PN="${entry}"/>`);
    } else if (node.nv && node.nil && NV_CODE.test(entry)) {
      lines.push(`${indent}<${node.n} xsi:nil="true" NV="${entry}"/>`);
    } else {
      lines.push(`${indent}<${node.n}>${escapeXml(entry)}</${node.n}>`);
    }
  }
  if (lines.length > 0) return { lines, hasValue: true };
  if (needsNotValue(node)) {
    const attribute = node.nv ? ` NV="${NOT_RECORDED}"` : "";
    return { lines: [`${indent}<${node.n} xsi:nil="true"${attribute}/>`], hasValue: false };
  }
  return { lines: [], hasValue: false };
}

function groupInstances(node, scope) {
  const stored = scope[node.n];
  if (Array.isArray(stored)) {
    const rows = stored.filter((row) => row && typeof row === "object" && !Array.isArray(row));
    if (rows.length > 0) return rows;
    return node.min >= 1 ? [{}] : [];
  }
  return [scope];
}

function nodeLines(node, scope, indent) {
  if (!node.k) return [leafLines(node, scope, indent)];
  const results = [];
  for (const instance of groupInstances(node, scope)) {
    const children = node.k.flatMap((child) => nodeLines(child, instance, `${indent}  `));
    const lines = children.flatMap((child) => child.lines);
    const hasValue = children.some((child) => child.hasValue);
    if (!hasValue && node.min === 0) continue;
    if (lines.length === 0 && node.min === 0) continue;
    results.push({ lines: [`${indent}<${node.n}>`, ...lines, `${indent}</${node.n}>`], hasValue });
  }
  return results.length > 0 ? results : [{ lines: [], hasValue: false }];
}

function structureNode(path) {
  let node = STRUCTURE.header;
  for (const name of path) node = node.k.find((child) => child.n === name);
  return node;
}

/**
 * Illinois requires eDisposition.02 when Type of Destination is a hospital.
 * Charts often keep an old hospital name after Settings gains the IDPH code — copy the code from the
 * department destination list (match on name) so Validate / Lock / XML download stay in sync with Settings.
 */
export function applyDestinationCodes(payload, destinations = []) {
  const name = String(payload?.["eDisposition.01"] ?? "").trim().toLowerCase();
  if (!name) return payload;
  const current = String(payload?.["eDisposition.02"] ?? "").trim().replace(/^'+/, "");
  if (current) return payload;
  const match = (Array.isArray(destinations) ? destinations : []).find(
    (item) => String(item?.label ?? "").trim().toLowerCase() === name && String(item?.code ?? "").trim(),
  );
  if (!match) return payload;
  const code = String(match.code).trim().replace(/^'+/, "");
  return code ? { ...payload, "eDisposition.02": code } : payload;
}

/** The XML text for one report. `settings` is the department's EMS settings (agency IDs). */
export function buildNemsisXml(report, payload, settings) {
  const state = String(settings?.agencyState ?? "").toUpperCase();
  const agencyNumber = settings?.agencyNumber ?? "";
  const withCodes = applyDestinationCodes(payload, settings?.destinations);
  const withMeds = applyHomeMedsUto(withCodes);
  const chart = resolveCities(withMeds, settings).payload;
  const data = {
    ...chart,
    "eRecord.01": report.reportNumber,
    "eRecord.02": SOFTWARE.creator,
    "eRecord.03": SOFTWARE.name,
    "eRecord.04": SOFTWARE.version,
    "eResponse.01": agencyNumber,
    "eResponse.02": settings?.agencyName || chart["eResponse.02"] || "",
    "eResponse.13": vehicleNumberFor(payload["eResponse.13"], settings),
  };
  const illinois = isIllinois(settings);
  if (illinois) data["eCustomResults.ResultsGroup"] = illinoisCustomResults(settings);
  const demographic = {
    "dAgency.01": settings?.agencyStateId ?? "",
    "dAgency.02": agencyNumber,
    "dAgency.04": STATE_FIPS[state] ?? state,
  };
  const demographicNode = structureNode(["DemographicGroup"]);
  const pcrNode = structureNode(["PatientCareReport"]);
  const demographicLines = demographicNode.k.flatMap((child) => nodeLines(child, demographic, "      ")).flatMap((r) => r.lines);
  const sectionLines = pcrNode.k.flatMap((child) => nodeLines(child, data, "      ")).flatMap((r) => r.lines);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<EMSDataSet xmlns="http://www.nemsis.org" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.nemsis.org https://nemsis.org/media/nemsis_v3/${SCHEMA_VERSION}/XSDs/NEMSIS_XSDs/EMSDataSet_v3.xsd">`,
    "  <Header>",
    "    <DemographicGroup>",
    ...demographicLines,
    "    </DemographicGroup>",
    ...(illinois ? illinoisCustomConfigurationLines("    ") : []),
    `    <PatientCareReport UUID="${reportUuid(report)}">`,
    ...sectionLines,
    "    </PatientCareReport>",
    "  </Header>",
    "</EMSDataSet>",
    "",
  ].join("\n");
}
