/**
 * Draft NEMSIS 3.5.1 EMSDataSet XML for one EMS report. Not validated against the XSD or the Illinois
 * schematron yet: nested groups inside sections (blood pressure, GCS, patient name...) are written flat, and
 * empty required elements are left out instead of carrying Not Values. App-only keys (custom.*) are skipped.
 */

const SECTION_ORDER = [
  "eRecord",
  "eResponse",
  "eDispatch",
  "eCrew",
  "eTimes",
  "ePatient",
  "ePayment",
  "eScene",
  "eSituation",
  "eInjury",
  "eArrest",
  "eHistory",
  "eNarrative",
  "eVitals",
  "eLabs",
  "eExam",
  "eProtocols",
  "eMedications",
  "eProcedures",
  "eAirway",
  "eDevice",
  "eDisposition",
  "eOutcome",
  "eOther",
];

const STATE_FIPS = { IL: "17", IN: "18", WI: "55", IA: "19", MO: "29" };
const LOCAL_STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;
const TIME_ZONE = "America/Chicago";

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

function valueText(key, value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (key === "eOther.18") return text.replace(/^data:[^,]*,/, "");
  return LOCAL_STAMP.test(text) ? withOffset(text) : text;
}

function elementLines(key, value, indent) {
  const values = Array.isArray(value) ? value : [value];
  return values
    .map((entry) => valueText(key, entry))
    .filter(Boolean)
    .map((entry) => `${indent}<${key}>${escapeXml(entry)}</${key}>`);
}

function isElementKey(key) {
  return /^e[A-Z][A-Za-z]+\.\d{2}$/.test(key);
}

function sectionLines(section, payload, indent) {
  const lines = [];
  const keys = Object.keys(payload)
    .filter((key) => key.startsWith(`${section}.`))
    .sort();
  for (const key of keys) {
    const value = payload[key];
    if (isElementKey(key)) {
      lines.push(...elementLines(key, value, `${indent}  `));
    } else if (key.endsWith("Group") && Array.isArray(value)) {
      for (const row of value) {
        if (!row || typeof row !== "object") continue;
        const inner = Object.keys(row)
          .filter((rowKey) => isElementKey(rowKey) && rowKey.startsWith(`${section}.`))
          .sort()
          .flatMap((rowKey) => elementLines(rowKey, row[rowKey], `${indent}    `));
        if (inner.length) lines.push(`${indent}  <${key}>`, ...inner, `${indent}  </${key}>`);
      }
    }
  }
  return lines.length ? [`${indent}<${section}>`, ...lines, `${indent}</${section}>`] : [];
}

/** The XML text for one report. `settings` is the department's EMS settings (agency IDs). */
export function buildNemsisXml(report, payload, settings) {
  const data = {
    "eRecord.01": report.reportNumber,
    "eRecord.02": "FireUltimate",
    "eRecord.03": "FireUltimate EMS",
    "eRecord.04": "1.0",
    ...payload,
  };
  const state = String(settings?.agencyState ?? "").toUpperCase();
  const agency = [
    ...elementLines("dAgency.01", settings?.agencyStateId ?? "", "      "),
    ...elementLines("dAgency.02", settings?.agencyNumber ?? "", "      "),
    ...elementLines("dAgency.04", STATE_FIPS[state] ?? state, "      "),
  ];
  const body = SECTION_ORDER.flatMap((section) => sectionLines(section, data, "      "));
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<!-- Draft export: not yet validated against the NEMSIS 3.5.1 XSD or Illinois rules. -->",
    '<EMSDataSet xmlns="http://www.nemsis.org" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.nemsis.org https://nemsis.org/media/nemsis_v3/3.5.1.250403CP1/XSDs/NEMSIS_XSDs/EMSDataSet_v3.xsd">',
    "  <Header>",
    "    <DemographicGroup>",
    ...agency,
    "    </DemographicGroup>",
    `    <PatientCareReport UUID="${escapeXml(report.id)}">`,
    ...body,
    "    </PatientCareReport>",
    "  </Header>",
    "</EMSDataSet>",
    "",
  ].join("\n");
}
