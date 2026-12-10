/**
 * Agency demographics (NEMSIS DEMDataSet, Step 4.1) stored inside the department's EMS settings
 * (EmsAgencySettings.detailsJson.dem, no migration; Prisma schema untouched).
 *
 * Shape, one object per DEM section (dAgency, dContact, dConfiguration, dLocation, dVehicle, dPersonnel, dDevice, dFacility):
 *   { v: { "<element id>": "value" | ["value", ...], "<element id>@<attribute>": same shape },
 *     g: { "<group name>": [ { id: "<uuid>", v: {...}, g: {...} }, ... ] } }
 * The structure comes from server/nemsis/demStructure.generated.json (built from the official XSDs), so only
 * real DEM elements are kept. A person's DEM row is agency data entered here; nothing is stored in a secret field.
 */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PublicError } from "../http/publicError.mjs";

const STRUCTURE = JSON.parse(readFileSync(new URL("../nemsis/demStructure.generated.json", import.meta.url), "utf8"));
const SECTIONS = STRUCTURE.sections.filter((section) => section.id !== "dRecord");
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_VALUE_LENGTH = 2000;
const MAX_REPEATS = 1000;
const MAX_INSTANCES = 500;
const MAX_JSON_LENGTH = 600_000;

export const DEM_SECTION_IDS = SECTIONS.map((section) => section.id);

const isPlainObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const repeats = (node) => node.max === "unbounded" || node.max > 1;
const clean = (value) => (typeof value === "string" ? value.trim().slice(0, MAX_VALUE_LENGTH) : typeof value === "number" && Number.isFinite(value) ? String(value) : "");

/** One value, or a list for repeating elements. Empty values are dropped (lists keep their blank slots so attributes stay lined up). */
function cleanValue(raw, many) {
  if (many) {
    const list = (Array.isArray(raw) ? raw : raw === undefined || raw === "" ? [] : [raw]).slice(0, MAX_REPEATS).map(clean);
    return list.some(Boolean) ? list : undefined;
  }
  const value = clean(Array.isArray(raw) ? raw[0] : raw);
  return value || undefined;
}

function cleanInstance(raw, nodes) {
  const source = isPlainObject(raw) ? raw : {};
  const rawValues = isPlainObject(source.v) ? source.v : {};
  const rawGroups = isPlainObject(source.g) ? source.g : {};
  const values = {};
  const groups = {};
  for (const node of nodes) {
    if (node.k) {
      const list = (Array.isArray(rawGroups[node.n]) ? rawGroups[node.n] : []).slice(0, repeats(node) ? MAX_INSTANCES : 1);
      const cleaned = list.map((entry) => {
        const instance = cleanInstance(entry, node.k);
        if (node.g) instance.id = isPlainObject(entry) && typeof entry.id === "string" && UUID_PATTERN.test(entry.id) ? entry.id.toLowerCase() : randomUUID();
        return instance;
      });
      if (cleaned.length) groups[node.n] = cleaned;
      continue;
    }
    const value = cleanValue(rawValues[node.n], repeats(node));
    if (value !== undefined) values[node.n] = value;
    for (const attribute of node.a ?? []) {
      const key = `${node.n}@${attribute.n}`;
      const attributeValue = cleanValue(rawValues[key], repeats(node));
      if (attributeValue !== undefined) values[key] = attributeValue;
    }
  }
  return { v: values, g: groups };
}

/** The settings `dem` object cleaned against the DEM structure. Unknown sections and elements are dropped. */
export function cleanDem(raw) {
  const source = isPlainObject(raw) ? raw : {};
  const dem = {};
  for (const section of SECTIONS) {
    if (!isPlainObject(source[section.id])) continue;
    const instance = cleanInstance(source[section.id], section.k);
    if (Object.keys(instance.v).length || Object.keys(instance.g).length) dem[section.id] = instance;
  }
  if (JSON.stringify(dem).length > MAX_JSON_LENGTH) throw new PublicError("The agency demographics are too large to save.");
  return dem;
}
