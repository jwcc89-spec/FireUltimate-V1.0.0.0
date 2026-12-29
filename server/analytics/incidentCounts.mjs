/**
 * Analytics count engine (Analytics 1.1, server part): how many calls, of what type, ALS or BLS, and how long they took.
 *
 * loadCalls reads one department's calls and reduces each to plain facts; summarizeCalls adds them up;
 * incidentCounts does both. Every query filters on tenantId. The facts hold no address, patient or crew details.
 *
 * Definitions (sprint Day 1 approval 14, December 29, 2026):
 * - Received: Incident.receivedAt, else the NERIS call created time, else the chart's call received time. A call
 *   with none of these cannot be placed on a date, so date and hour filters leave it out and count it as undated.
 * - Type: the NERIS primary incident type, else the CAD type.
 * - EMS or fire: a NERIS type under MEDICAL is EMS and any other NERIS type is fire. With no NERIS type, a call with
 *   a patient chart is EMS; otherwise it is unclassified, never guessed from CAD wording.
 * - ALS or BLS: the highest level of care on the call's charts (eDisposition.32). Critical Care counts as ALS.
 * - Call time: received to the last unit clear. Units canceled en route do not count. With no unit clear times it
 *   falls back to the NERIS incident clear time, then the latest chart back-in-service time.
 *
 * All times are the department's wall clock, as CAD and the forms store them.
 */
import { PublicError } from "../http/publicError.mjs";
import { text } from "../modules/moduleHelpers.mjs";

export const SERVICES = ["all", "ems", "fire"];
export const NO_TYPE = "No type entered";

const ALS_LEVELS = new Set(["4232003", "4232005", "4232009"]);
const BLS_LEVELS = new Set(["4232001"]);
const DAY_SECONDS = 24 * 60 * 60;
const DAY_MINUTES = 24 * 60;
const ID_CHUNK = 1000;
const MAX_FILTER_VALUES = 200;

function objectOf(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function records(value) {
  return Array.isArray(value) ? value.filter((entry) => entry && typeof entry === "object" && !Array.isArray(entry)) : [];
}

function keyOf(value) {
  return String(value ?? "").trim().toLowerCase();
}

/** "MEDICAL||INJURY" and "medical: injury" are the same type. */
function typeKey(value) {
  return keyOf(value).replace(/\s*(\|\||:)\s*/g, ": ").replace(/\s+/g, " ");
}

/** A wall-clock date and time as { date, minute, seconds }, or null when it has no readable date. */
function readStamp(raw) {
  const match = String(raw ?? "").trim().match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return null;
  const [year, month, day, hour, minute, second] = match.slice(1).map((part) => Number(part ?? 0));
  const at = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (at.getUTCMonth() !== month - 1 || at.getUTCDate() !== day || hour > 23 || minute > 59 || second > 59) return null;
  return { date: `${match[1]}-${match[2]}-${match[3]}`, minute: hour * 60 + minute, seconds: at.getTime() / 1000 };
}

/** A clear time in seconds. A time with no date belongs to the call's day, or the next one when it is past midnight. */
function clearSeconds(raw, received) {
  const stamp = readStamp(raw);
  if (stamp) return stamp.seconds;
  if (!received || !/^\d{2}:\d{2}(:\d{2})?$/.test(String(raw ?? "").trim())) return null;
  const sameDay = readStamp(`${received.date}T${String(raw).trim()}`);
  if (!sameDay) return null;
  return sameDay.seconds < received.seconds ? sameDay.seconds + DAY_SECONDS : sameDay.seconds;
}

function latest(values) {
  const known = values.filter((value) => value !== null);
  return known.length > 0 ? Math.max(...known) : null;
}

function readDate(raw, label) {
  const value = text(raw, 20);
  if (!value) return "";
  if (!readStamp(`${value}T00:00`)) throw new PublicError(`${label} must be a date.`);
  return value;
}

function readClock(raw, label, fallback) {
  const value = text(raw, 10);
  if (!value) return fallback;
  const match = value.match(/^([01]\d|2[0-3]):?([0-5]\d)$/);
  if (!match) throw new PublicError(`${label} must be a 24-hour time, for example 07:00.`);
  return Number(match[1]) * 60 + Number(match[2]);
}

function readList(raw, label) {
  if (raw === undefined || raw === null || raw === "") return [];
  const list = Array.isArray(raw) ? raw : [raw];
  if (list.length > MAX_FILTER_VALUES) throw new PublicError(`Pick up to ${MAX_FILTER_VALUES} for ${label}.`);
  return [...new Set(list.map((entry) => text(entry, 300)).filter(Boolean))];
}

/**
 * Checks the filters a report sends. All are optional.
 * from, to: first and last day, both included. hourFrom, hourTo: 24-hour clock, from included and to left out;
 * 19:00 to 07:00 runs over midnight. incidentTypes: a full type or a group such as MEDICAL. service: all, ems, fire.
 * stations, districts, apparatus: a call matches when any one of the picked values fits.
 */
export function readFilters(raw) {
  const source = objectOf(raw);
  const from = readDate(source.from, "From");
  const to = readDate(source.to, "To");
  if (from && to && to < from) throw new PublicError("The To date must be on or after the From date.");
  const service = text(source.service, 20) || "all";
  if (!SERVICES.includes(service)) throw new PublicError("Pick EMS, fire, or all calls.");
  return {
    from,
    to,
    hourFrom: readClock(source.hourFrom, "The start hour", 0),
    hourTo: readClock(source.hourTo, "The end hour", DAY_MINUTES),
    incidentTypes: readList(source.incidentTypes, "incident types"),
    service,
    stations: readList(source.stations, "stations"),
    districts: readList(source.districts, "districts"),
    apparatus: readList(source.apparatus, "apparatus"),
  };
}

function inDateRange(received, filters) {
  return (!filters.from || received.date >= filters.from) && (!filters.to || received.date <= filters.to);
}

function inHours(received, { hourFrom, hourTo }) {
  if (hourFrom === hourTo) return true;
  if (hourFrom < hourTo) return received.minute >= hourFrom && received.minute < hourTo;
  return received.minute >= hourFrom || received.minute < hourTo;
}

function usesTime(filters) {
  return Boolean(filters.from || filters.to) || (filters.hourFrom !== filters.hourTo && (filters.hourFrom !== 0 || filters.hourTo !== DAY_MINUTES));
}

/** Unit names from Department Details: any name for a unit gives its unit ID, and its station when one is set. */
function apparatusLookup(payload) {
  const master = records(payload.masterApparatusRecords);
  const idByName = new Map();
  for (const record of master.length > 0 ? master : records(payload.apparatusRecords)) {
    const unitId = text(record.unitId, 120) || text(record.commonName, 120);
    for (const name of [record.unitId, record.commonName]) if (keyOf(name)) idByName.set(keyOf(name), unitId);
  }
  const unitIdOf = (name) => idByName.get(keyOf(name)) ?? text(name, 120);
  const stationByUnit = new Map();
  for (const record of records(payload.schedulerApparatusRecords)) {
    const station = text(record.station, 120);
    if (station && keyOf(record.apparatus)) stationByUnit.set(keyOf(unitIdOf(record.apparatus)), station);
  }
  return { unitIdOf, stationOf: (unitId) => stationByUnit.get(keyOf(unitId)) ?? "" };
}

function distinct(values) {
  const byKey = new Map();
  for (const value of values) if (keyOf(value) && !byKey.has(keyOf(value))) byKey.set(keyOf(value), value);
  return [...byKey.values()];
}

function resourceUnits(formValues) {
  try {
    return records(JSON.parse(String(formValues.resource_units_json || "[]")));
  } catch {
    return [];
  }
}

function levelOf(charts) {
  if (charts.length === 0) return "noChart";
  const levels = charts.flatMap((chart) => chart["eDisposition.32"] ?? []).map(String);
  if (levels.some((level) => ALS_LEVELS.has(level))) return "als";
  if (levels.some((level) => BLS_LEVELS.has(level))) return "bls";
  return "other";
}

function serviceOf(nerisType, charts) {
  if (nerisType) return /^medical(:|$)/.test(typeKey(nerisType)) ? "ems" : "fire";
  return charts.length > 0 ? "ems" : "unclassified";
}

function factsFor(incident, formValues, reports, lookup) {
  const charts = reports.map((report) => objectOf(report.payload));
  const units = resourceUnits(formValues);
  const received =
    readStamp(incident.receivedAt) ??
    readStamp(formValues.incident_time_call_create) ??
    charts.map((chart) => readStamp(chart["eTimes.01"])).find(Boolean) ??
    null;
  const unitClear = latest(units.filter((unit) => unit.isCanceledEnroute !== true).map((unit) => clearSeconds(unit.clearTime, received)));
  const cleared =
    unitClear ??
    clearSeconds(formValues.incident_time_unit_clear, received) ??
    clearSeconds(formValues.incident_time_clear, received) ??
    clearSeconds(formValues.time_incident_clear, received) ??
    latest(charts.map((chart) => clearSeconds(chart["eTimes.13"], received)));
  const apparatus = distinct(
    [...String(incident.assignedUnits ?? "").split(/[,;/\r\n]+/), ...units.map((unit) => unit.unitId), ...reports.map((report) => report.unit)]
      .filter((name) => keyOf(name))
      .map(lookup.unitIdOf),
  );
  const nerisType = text(formValues.primary_incident_type, 300);
  return {
    id: incident.id,
    incidentNumber: text(incident.incidentNumber, 100),
    received,
    type: nerisType || text(incident.incidentType, 300) || NO_TYPE,
    service: serviceOf(nerisType, charts),
    level: levelOf(charts),
    district: text(incident.stillDistrict, 200),
    apparatus,
    stations: distinct(apparatus.map(lookup.stationOf)),
    // A clear time before the call came in is a typing mistake, not a length.
    callSeconds: received && cleared !== null && cleared >= received.seconds ? cleared - received.seconds : null,
  };
}

function anyMatch(picked, values) {
  if (picked.length === 0) return true;
  const have = new Set(values.map(keyOf));
  return picked.some((value) => have.has(keyOf(value)));
}

function typeMatches(picked, type) {
  if (picked.length === 0) return true;
  const key = typeKey(type);
  return picked.some((value) => key === typeKey(value) || key.startsWith(`${typeKey(value)}: `));
}

async function findInChunks(ids, find) {
  const rows = [];
  for (let start = 0; start < ids.length; start += ID_CHUNK) rows.push(...(await find(ids.slice(start, start + ID_CHUNK))));
  return rows;
}

/** One department's calls that fit the filters, as facts, plus how many were left out for having no readable date. */
export async function loadCalls(prisma, tenantId, rawFilters = {}) {
  if (!tenantId) throw new Error("loadCalls needs a tenantId.");
  const filters = readFilters(rawFilters);
  const timed = usesTime(filters);
  const [allIncidents, details] = await Promise.all([
    prisma.incident.findMany({
      where: { tenantId, deletedAt: null },
      select: { id: true, incidentNumber: true, incidentType: true, stillDistrict: true, assignedUnits: true, receivedAt: true },
    }),
    prisma.departmentDetails.findUnique({ where: { tenantId }, select: { payloadJson: true } }),
  ]);
  // Calls clearly outside the dates are dropped before their reports are read.
  const incidents = allIncidents.filter((incident) => {
    const received = readStamp(incident.receivedAt);
    return !timed || !received || (inDateRange(received, filters) && inHours(received, filters));
  });

  // A NERIS draft is saved under the incident id; older ones are under the incident number.
  const draftKeys = [...new Set(incidents.flatMap((incident) => [incident.id, text(incident.incidentNumber, 200)]).filter(Boolean))];
  const [drafts, reports] = await Promise.all([
    findInChunks(draftKeys, (keys) =>
      prisma.nerisDraft.findMany({ where: { tenantId, callNumber: { in: keys } }, select: { callNumber: true, payload: true } }),
    ),
    findInChunks(
      incidents.map((incident) => incident.id),
      (ids) =>
        prisma.emsReport.findMany({
          where: { tenantId, deletedAt: null, incidentId: { in: ids } },
          select: { incidentId: true, unit: true, payload: true },
        }),
    ),
  ]);
  const formByCall = new Map(
    drafts.filter((draft) => objectOf(draft.payload).reportRemoved !== true).map((draft) => [draft.callNumber, objectOf(objectOf(draft.payload).formValues)]),
  );
  const reportsByCall = new Map();
  for (const report of reports) reportsByCall.set(report.incidentId, [...(reportsByCall.get(report.incidentId) ?? []), report]);
  const lookup = apparatusLookup(objectOf(details?.payloadJson));

  const calls = [];
  let undated = 0;
  for (const incident of incidents) {
    const formValues = formByCall.get(incident.id) ?? formByCall.get(text(incident.incidentNumber, 200)) ?? {};
    const call = factsFor(incident, formValues, reportsByCall.get(incident.id) ?? [], lookup);
    if (filters.service !== "all" && call.service !== filters.service) continue;
    if (!typeMatches(filters.incidentTypes, call.type)) continue;
    if (!anyMatch(filters.districts, [call.district])) continue;
    if (!anyMatch(filters.stations, call.stations)) continue;
    if (!anyMatch(filters.apparatus.map(lookup.unitIdOf), call.apparatus)) continue;
    if (timed && !call.received) {
      undated += 1;
      continue;
    }
    if (timed && !(inDateRange(call.received, filters) && inHours(call.received, filters))) continue;
    calls.push(call);
  }
  return { calls, undated };
}

/** Adds up call facts. byService and careLevels each add up to total; averageCallMinutes is null when no call has both times. */
export function summarizeCalls(calls) {
  const byService = { ems: 0, fire: 0, unclassified: 0 };
  const careLevels = { als: 0, bls: 0, other: 0, noChart: 0 };
  const byType = new Map();
  let timedCalls = 0;
  let seconds = 0;
  for (const call of calls) {
    byService[call.service] += 1;
    careLevels[call.level] += 1;
    const key = typeKey(call.type);
    const entry = byType.get(key) ?? { type: call.type, count: 0 };
    entry.count += 1;
    byType.set(key, entry);
    if (call.callSeconds !== null) {
      timedCalls += 1;
      seconds += call.callSeconds;
    }
  }
  return {
    total: calls.length,
    byType: [...byType.values()].sort((a, b) => b.count - a.count || a.type.localeCompare(b.type)),
    byService,
    careLevels,
    averageCallMinutes: timedCalls > 0 ? Math.round(seconds / timedCalls / 6) / 10 : null,
    timedCalls,
    untimedCalls: calls.length - timedCalls,
  };
}

/** The numbers for one report. undated: calls that fit every other filter but have no readable received time. */
export async function incidentCounts(prisma, tenantId, filters = {}) {
  const { calls, undated } = await loadCalls(prisma, tenantId, filters);
  return { ...summarizeCalls(calls), undated };
}
