/**
 * Builds src/ems/nemsisElements.generated.ts from the official NEMSIS 3.5.1 data dictionary.
 *
 * Usage (from the repo root): node scripts/ems/build-nemsis-elements.mjs
 *
 * Elements come from docs/ems/illinois-351-elements.json plus EXTRA_ELEMENTS (fields the EHR form shows
 * that Illinois does not collect). Re-run it when Illinois or NEMSIS publish a new list, then commit the output.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const VERSION = "3.5.1";
const BASE = `https://nemsis.org/media/nemsis_v3/release-${VERSION}/DataDictionary/PDFHTML/EMSDEMSTATE/sections/elements`;

const EXTRA_ELEMENTS = [
  "eTimes.02",
  "eTimes.08",
  "eTimes.10",
  "eScene.16",
  "eScene.20",
  "eCrew.02",
  "eCrew.03",
  "ePatient.04",
  "ePatient.10",
  "ePatient.18",
  "eHistory.13",
  "eHistory.14",
  "eHistory.15",
  "eHistory.18",
  "eDisposition.03",
  "eDisposition.04",
  ...range("eExam", 2, 20),
  "eVitals.11",
  "eVitals.13",
  "eVitals.15",
  "eVitals.24",
  "eVitals.25",
  "eVitals.28",
  "eSituation.05",
  "eSituation.06",
  "eInjury.02",
  "eInjury.08",
  "eArrest.05",
  "eArrest.06",
  "eArrest.08",
  "eArrest.10",
  "eArrest.13",
  "eArrest.15",
  "eArrest.19",
  "eMedications.09",
  "eMedications.12",
  "eProcedures.04",
  "eProcedures.09",
  "eProcedures.12",
  "eProcedures.13",
  ...range("eAirway", 1, 11),
  ...range("ePayment", 2, 60),
  ...range("eOther", 1, 22),
];

function range(group, from, to) {
  return Array.from({ length: to - from + 1 }, (_, index) => `${group}.${String(from + index).padStart(2, "0")}`);
}

function attr(source, name) {
  return source.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? "";
}

function tag(xml, name) {
  return decode(xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1] ?? "").trim();
}

function decode(value) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function enumerations(block) {
  return [...block.matchAll(/<facet name="enumeration" value="([^"]*)" annotation="([^"]*)"\/>/g)].map((match) => ({
    value: match[1],
    label: decode(match[2]),
  }));
}

function facet(block, name) {
  const value = block.match(new RegExp(`<facet name="${name}" value="([^"]*)"`))?.[1];
  return value === undefined ? undefined : decode(value);
}

function parseElement(id, xml) {
  const head = xml.match(/<element [^>]*>/)?.[0] ?? "";
  const restrictions = xml.match(/<restrictions>([\s\S]*?)<\/restrictions>/)?.[1] ?? "";
  const attributes = xml.match(/<attributes>([\s\S]*?)<\/attributes>/)?.[1] ?? "";
  const nv = attributes.match(/<NV>([\s\S]*?)<\/NV>/)?.[1] ?? "";
  const pn = attributes.match(/<PN>([\s\S]*?)<\/PN>/)?.[1] ?? "";
  const element = {
    id,
    name: tag(xml, "name"),
    definition: tag(xml, "definition"),
    usage: tag(xml, "usage"),
    national: tag(xml, "national") === "Yes",
    repeats: attr(head, "maxOccurs") === "M",
    nillable: attr(head, "isNillable") === "Yes",
    dataType: attr(head, "dataTypeName"),
  };
  const options = enumerations(restrictions);
  if (options.length) element.options = options;
  const notValues = enumerations(nv);
  if (notValues.length) element.notValues = notValues;
  const pertinentNegatives = enumerations(pn);
  if (pertinentNegatives.length) element.pertinentNegatives = pertinentNegatives;
  for (const name of ["pattern", "minInclusive", "maxInclusive", "minLength", "maxLength"]) {
    const value = facet(restrictions, name);
    if (value !== undefined) element[name] = value;
  }
  return element;
}

async function fetchElement(id) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const response = await fetch(`${BASE}/${id}.xml`);
    if (response.ok) return response.text();
    // The dictionary site answers 403 (not 404) for an element number that is not in this version.
    if (response.status === 404 || response.status === 403) return null;
    await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
  }
  throw new Error(`Could not download ${id}`);
}

async function main() {
  const illinois = JSON.parse(await readFile(path.join(ROOT, "docs/ems/illinois-351-elements.json"), "utf8"));
  const illinoisUsage = new Map(illinois.elements.map((row) => [row.id, row.usage]));
  const ids = [...new Set([...illinois.elements.map((row) => row.id), ...EXTRA_ELEMENTS])].filter(
    (id) => !id.startsWith("eCustom"),
  );

  const elements = {};
  const missing = [];
  for (const id of ids) {
    const xml = await fetchElement(id);
    if (!xml) {
      missing.push(id);
      continue;
    }
    const element = parseElement(id, xml);
    const stateUsage = illinoisUsage.get(id);
    element.illinois = illinoisUsage.has(id);
    if (stateUsage) element.illinoisUsage = stateUsage;
    elements[id] = element;
  }

  const output = `// Generated by scripts/ems/build-nemsis-elements.mjs from the NEMSIS ${VERSION} data dictionary. Do not edit by hand.

export type NemsisOption = { value: string; label: string };

export type NemsisUsage = "Mandatory" | "Required" | "Recommended" | "Optional";

export interface NemsisElement {
  id: string;
  name: string;
  definition: string;
  usage: NemsisUsage;
  national: boolean;
  repeats: boolean;
  nillable: boolean;
  dataType: string;
  illinois: boolean;
  illinoisUsage?: NemsisUsage;
  options?: NemsisOption[];
  notValues?: NemsisOption[];
  pertinentNegatives?: NemsisOption[];
  pattern?: string;
  minInclusive?: string;
  maxInclusive?: string;
  minLength?: string;
  maxLength?: string;
}

export const NEMSIS_VERSION = "${VERSION}";

export const NEMSIS_ELEMENTS: Record<string, NemsisElement> = ${JSON.stringify(elements, null, 2)};
`;
  await writeFile(path.join(ROOT, "src/ems/nemsisElements.generated.ts"), output);
  console.log(`Wrote ${Object.keys(elements).length} elements.`);
  if (missing.length) console.log(`Not in the ${VERSION} dictionary: ${missing.join(", ")}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
