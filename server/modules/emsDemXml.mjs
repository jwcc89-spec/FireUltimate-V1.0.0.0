/**
 * NEMSIS 3.5.1 DEMDataSet XML for the department's agency demographics (Step 4.2).
 *
 * Source: EmsAgencySettings (agency name/IDs from the Agency tab) plus settings.dem (EMS Settings > Demographics, see emsDem.mjs).
 * The writer walks server/nemsis/demStructure.generated.json (built from the official XSDs), so element order and
 * group nesting follow the XSD.
 *
 * Rules (same spirit as emsNemsisXml.mjs):
 * - dAgency.01 / .02 / .03 always come from the Agency tab; dAgency.04 is the state FIPS code when it was left blank.
 * - Group UUIDs are the stored ones (generated once when the demographics were saved), so they stay the same on every export.
 * - A stored Not Value code (77xxxxx) is written as xsi:nil + NV when the element allows it.
 * - Required elements that can be nil and have no value are written as Not Recorded; other missing required data is left
 *   out and reported by the XSD / Schematron check.
 * - City names (CityGnisCode elements) become GNIS codes; a city that cannot be matched is left out and reported.
 * - dRecord carries the software identity. No custom elements are written (TAC-only test requirements are not needed here).
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { escapeXml, gnisForCity, SOFTWARE, STATE_FIPS, withOffset } from "./emsNemsisXml.mjs";

const STRUCTURE = JSON.parse(readFileSync(new URL("../nemsis/demStructure.generated.json", import.meta.url), "utf8"));
const NV_CODE = /^77\d{5}$/;
const NOT_RECORDED = "7701003";
/** City element -> the state element beside it in the same group. */
const CITY_STATE = { "dContact.06": "dContact.07", "dLocation.07": "dLocation.08", "dPersonnel.05": "dPersonnel.06", "dFacility.08": "dFacility.09" };

const repeats = (node) => node.max === "unbounded" || node.max > 1;
const asList = (raw) => (Array.isArray(raw) ? raw : raw === undefined || raw === "" ? [] : [raw]).map((entry) => String(entry ?? "").trim());

function localStamp(now) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return withOffset(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`);
}

/** A stable UUID for an empty group the XSD insists on (nothing entered yet), so the file shows what is missing, not a UUID error. */
function placeholderUuid(name) {
  const hash = createHash("sha1").update(`fireultimate-dem-placeholder:${name}`).digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function needsNotValue(node) {
  return Boolean(node.nil) && (node.min >= 1 || node.u === "Required" || node.u === "Mandatory");
}

function leafLines(node, instance, indent, context) {
  const values = asList(instance.v[node.n]);
  const lines = [];
  const wanted = repeats(node) ? values : values.slice(0, 1);
  wanted.forEach((value, index) => {
    if (!value) return;
    const attributes = (node.a ?? [])
      .map((attribute) => {
        const list = asList(instance.v[`${node.n}@${attribute.n}`]);
        const attributeValue = repeats(node) ? list[index] : list[0];
        return attributeValue ? ` ${attribute.n}="${escapeXml(attributeValue)}"` : "";
      })
      .join("");
    if (NV_CODE.test(value)) {
      if (node.nil && node.nv?.includes(value)) lines.push(`${indent}<${node.n} xsi:nil="true" NV="${value}"/>`);
      return;
    }
    let text = value;
    if (node.t === "CityGnisCode") {
      const stateKey = CITY_STATE[node.n];
      const stateFips = (stateKey && asList(instance.v[stateKey])[0]) || context.stateFips;
      text = gnisForCity(value, stateFips);
      if (!text) {
        context.problems.push({ element: node.n, message: `The city "${value}" was not found in the GNIS city list, so it is left out of the file. Check the spelling and the state.` });
        return;
      }
    }
    lines.push(`${indent}<${node.n}${attributes}>${escapeXml(text)}</${node.n}>`);
  });
  if (lines.length) return { lines, hasValue: true };
  if (needsNotValue(node)) {
    const attribute = node.nv?.includes(NOT_RECORDED) ? ` NV="${NOT_RECORDED}"` : "";
    return { lines: [`${indent}<${node.n} xsi:nil="true"${attribute}/>`], hasValue: false };
  }
  return { lines: [], hasValue: false };
}

function nodeLines(node, instance, indent, context) {
  if (!node.k) return [leafLines(node, instance, indent, context)];
  const entries = instance.g?.[node.n] ?? [];
  const usable = entries.length ? entries : node.min >= 1 ? [{ v: {}, g: {} }] : [];
  const results = [];
  for (const entry of usable) {
    const children = node.k.flatMap((child) => nodeLines(child, entry, `${indent}  `, context));
    const hasValue = children.some((child) => child.hasValue);
    const lines = children.flatMap((child) => child.lines);
    if ((!hasValue || lines.length === 0) && node.min === 0) continue;
    const uuid = node.g ? ` UUID="${escapeXml(entry.id || placeholderUuid(node.n))}"` : "";
    results.push({ lines: [`${indent}<${node.n}${uuid}>`, ...lines, `${indent}</${node.n}>`], hasValue });
  }
  return results;
}

/**
 * The DEM XML for a department. Returns { xml, problems } where problems lists what the writer had to leave out.
 * `now` is only for tests.
 */
export function buildDemXml(settings, { now = new Date() } = {}) {
  const state = String(settings?.agencyState ?? "").trim().toUpperCase();
  const stateFips = STATE_FIPS[state] ?? (/^\d{2}$/.test(state) ? state : "17");
  const dem = settings?.dem && typeof settings.dem === "object" ? settings.dem : {};
  const context = { stateFips, problems: [] };
  const sections = [];
  for (const section of STRUCTURE.sections) {
    const instance = { v: { ...(dem[section.id]?.v ?? {}) }, g: dem[section.id]?.g ?? {} };
    if (section.id === "dRecord") {
      instance.g = { "dRecord.SoftwareApplicationGroup": [{ v: { "dRecord.01": SOFTWARE.creator, "dRecord.02": SOFTWARE.name, "dRecord.03": SOFTWARE.version }, g: {} }] };
    }
    if (section.id === "dAgency") {
      if (settings?.agencyStateId) instance.v["dAgency.01"] = settings.agencyStateId;
      if (settings?.agencyNumber) instance.v["dAgency.02"] = settings.agencyNumber;
      if (settings?.agencyName) instance.v["dAgency.03"] = settings.agencyName;
      if (!instance.v["dAgency.04"]) instance.v["dAgency.04"] = stateFips;
    }
    const children = section.k.flatMap((child) => nodeLines(child, instance, "      ", context));
    const lines = children.flatMap((child) => child.lines);
    if (lines.length === 0 && !section.required) continue;
    sections.push(`    <${section.id}>`, ...lines, `    </${section.id}>`);
  }
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<DEMDataSet xmlns="http://www.nemsis.org" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.nemsis.org https://nemsis.org/media/nemsis_v3/${STRUCTURE.version}/XSDs/NEMSIS_XSDs/DEMDataSet_v3.xsd">`,
    `  <DemographicReport timeStamp="${localStamp(now)}">`,
    ...sections,
    "  </DemographicReport>",
    "</DEMDataSet>",
    "",
  ].join("\n");
  return { xml, problems: context.problems };
}
