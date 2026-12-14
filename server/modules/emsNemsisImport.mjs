/**
 * Reads a NEMSIS 3.5.1 EMS file (EMSDataSet) and turns its first PatientCareReport into the chart's stored fields.
 * The chart stores values under NEMSIS element names (for example "eResponse.14"), so this is the reverse of
 * buildNemsisXml in emsNemsisXml.mjs.
 *
 * Not imported on purpose: the record ID and software fields (eRecord.*), and the agency number and name
 * (eResponse.01, eResponse.02). The department's own EMS settings own those values.
 * Times in the file are converted to the department's local time (America/Chicago), which is how the chart stores them.
 */
import { readFileSync } from "node:fs";
import { parseXmlTree } from "./emsNemsisCompare.mjs";

const STRUCTURE = JSON.parse(readFileSync(new URL("../nemsis/emsStructure.generated.json", import.meta.url), "utf8"));
const TIME_ZONE = "America/Chicago";
const OFFSET_STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
/** Attributes the chart handles itself (nil/NV/PN codes, IDs, namespaces). Any other attribute is reported as not kept. */
const IGNORED_ATTRIBUTES = /^(xsi:|xmlns|UUID$|CorrelationID$|NV$|PN$)/;
const NOT_IMPORTED = new Set(["eRecord.01", "eRecord.02", "eRecord.03", "eRecord.04", "eResponse.01", "eResponse.02"]);

const LOCAL_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** "2025-10-26T08:14:43-04:00" -> "2025-10-26T07:14:43" (America/Chicago). Same instant, the chart's local time. */
export function toLocalChicago(stamp) {
  const instant = new Date(stamp);
  if (Number.isNaN(instant.getTime())) return stamp;
  const parts = Object.fromEntries(LOCAL_FORMAT.formatToParts(instant).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
}

function repeats(node) {
  return node.max === "unbounded" || Number(node.max) > 1;
}

function leafValue(element) {
  if (element.attrs["xsi:nil"] === "true") {
    // Not Value (NV) and Pertinent Negative (PN) codes are stored as the value, the same way the chart stores them.
    return element.attrs.NV || element.attrs.PN || null;
  }
  const raw = element.text.trim();
  if (!raw) return null;
  return OFFSET_STAMP.test(raw) ? toLocalChicago(raw) : raw;
}

/** Fills one level of the chart from the XML children of `element`, using the structure's children `nodes`. */
function fieldsFrom(element, nodes, path, skipped) {
  const known = new Set(nodes.map((node) => node.n));
  for (const child of element.children) {
    if (!known.has(child.name)) skipped.push({ element: [...path, child.name].join(" > "), reason: "This app does not keep this field yet." });
  }
  const out = {};
  for (const node of nodes) {
    const instances = element.children.filter((child) => child.name === node.n);
    if (instances.length === 0) continue;
    if (node.k) {
      if (repeats(node)) {
        const rows = instances.map((instance) => fieldsFrom(instance, node.k, [...path, node.n], skipped)).filter((row) => Object.keys(row).length > 0);
        if (rows.length > 0) out[node.n] = rows;
      } else {
        // A single group keeps its fields at the top level of the chart, as the exporter expects.
        Object.assign(out, fieldsFrom(instances[0], node.k, [...path, node.n], skipped));
      }
      continue;
    }
    for (const instance of instances) {
      for (const attr of Object.keys(instance.attrs)) {
        if (IGNORED_ATTRIBUTES.test(attr)) continue;
        skipped.push({ element: [...path, `${node.n}/@${attr}`].join(" > "), reason: "The chart does not keep this attribute yet, so it is not in the saved chart." });
      }
    }
    const values = instances.map(leafValue).filter((value) => value !== null && value !== "");
    if (values.length === 0) continue;
    out[node.n] = repeats(node) ? values : values[0];
  }
  return out;
}

/**
 * @param {string} xml the NEMSIS EMSDataSet file
 * @returns {{ payload: Record<string, unknown>, skipped: { element: string, reason: string }[] }}
 */
export function importNemsisEmsXml(xml) {
  const root = parseXmlTree(String(xml ?? ""));
  if (root.name !== "EMSDataSet") throw new Error(`The root element is ${root.name}, not EMSDataSet.`);
  const header = root.children.find((child) => child.name === "Header");
  const reports = (header?.children ?? []).filter((child) => child.name === "PatientCareReport");
  if (reports.length === 0) throw new Error("The file has no PatientCareReport.");

  const pcrNode = STRUCTURE.header.k.find((node) => node.n === "PatientCareReport");
  const skipped = [];
  if (reports.length > 1) {
    skipped.push({ element: "PatientCareReport", reason: `The file has ${reports.length} reports. Only the first one is imported.` });
  }
  const payload = fieldsFrom(reports[0], pcrNode.k, [], skipped);
  for (const key of NOT_IMPORTED) delete payload[key];
  const seen = new Set();
  const unique = skipped.filter((item) => {
    const id = `${item.element}|${item.reason}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  return { payload, skipped: unique };
}
