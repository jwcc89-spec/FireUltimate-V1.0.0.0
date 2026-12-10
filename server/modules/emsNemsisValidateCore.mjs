/**
 * The validation engine (runs inside a child process; call validateNemsisXml from emsNemsisValidate.mjs).
 * Validates NEMSIS 3.5.1 XML on the server (no Java, no network calls):
 *   1. XSD check (xmllint-wasm) against the official schemas in docs/ems/nemsis-3.5.1/xsd/
 *   2. National Schematron (compiled to server/nemsis/schematron/*.sef.json, run with saxon-js)
 *   3. Illinois Schematron (EMS data only)
 * If the XSD check fails the Schematron steps are skipped (they need valid structure).
 *
 * Result: { valid, issues: [{ level, source, element, message, location }], skipped, counts }
 *   level: "error" | "warning" | "info"; source: "xsd" | "national" | "illinois" | "pretest"
 * `valid` is true when there are no errors (warnings and info do not block).
 */
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { validateXML } from "xmllint-wasm";

const require = createRequire(import.meta.url);
const SaxonJS = require("saxon-js");

const XSD_DIR = new URL("../../docs/ems/nemsis-3.5.1/xsd/", import.meta.url);
const SEF_DIR = new URL("../nemsis/schematron/", import.meta.url);

const DATASETS = {
  EMS: { xsd: "EMSDataSet_v3.xsd", national: "nemsis-ems", illinois: "illinois-ems", pretest: "pretest-ems" },
  DEM: { xsd: "DEMDataSet_v3.xsd", national: "nemsis-dem", illinois: null, pretest: "pretest-dem" },
  State: { xsd: "StateDataSet_v3.xsd", national: "nemsis-state", illinois: null, pretest: null },
};

const MAX_XML_CHARS = 5_000_000;

let xsdFiles = null;
function loadXsds() {
  if (!xsdFiles) {
    xsdFiles = readdirSync(XSD_DIR)
      .filter((name) => name.endsWith(".xsd"))
      .map((name) => ({ fileName: name, contents: readFileSync(new URL(name, XSD_DIR), "utf8") }));
  }
  return xsdFiles;
}

/** Stylesheets are loaded from file on each check: this code runs in a short-lived child process (see emsNemsisValidate.mjs). */
const sefPath = (name) => new URL(`${name}.sef.json`, SEF_DIR).pathname;

/** Plain-language version of the most common xmllint messages. */
export function plainXsdMessage(message) {
  const text = message.replace(/\s+/g, " ").trim();
  if (/This element is not expected/i.test(text)) {
    const expected = /Expected is (?:one of )?\( ?(.+?) ?\)\./.exec(text)?.[1]?.replace(/\{[^}]*\}/g, "");
    return `This element is in the wrong place or is not allowed here.${expected ? ` The file expected: ${expected}.` : ""}`;
  }
  if (/Missing child element/i.test(text)) {
    const expected = /Expected is (?:one of )?\( ?(.+?) ?\)\./.exec(text)?.[1]?.replace(/\{[^}]*\}/g, "");
    return `A required element is missing.${expected ? ` Needed: ${expected}.` : ""}`;
  }
  if (/is not a valid value of the atomic type/i.test(text)) return `The value is not allowed for this element. ${text.replace(/^.*?:\s*/, "")}`;
  if (/not facet-valid/i.test(text)) return `The value does not fit the rules for this element. ${text.replace(/^.*?:\s*/, "")}`;
  if (/Character content other than whitespace is not allowed/i.test(text)) return "This element holds a group of other elements, so it cannot have its own text value.";
  return text;
}

function xsdIssues(result) {
  return result.errors.map((error) => {
    const raw = error.message ?? error.rawMessage ?? "";
    const element = /Element '(?:\{[^}]*\})?([^']+)'/.exec(raw)?.[1] ?? "";
    const detail = raw.replace(/^.*?Schemas validity error\s*:\s*/, "").replace(/^Element '[^']*':\s*/, "");
    return {
      level: "error",
      source: "xsd",
      element,
      message: plainXsdMessage(detail),
      location: error.loc?.lineNumber ? `line ${error.loc.lineNumber}` : "",
    };
  });
}

const ROLE_LEVEL = { ERROR: "error", WARNING: "warning", INFO: "info" };

/** Reads the failed rules out of the SVRL report Schematron produces. */
export function svrlIssues(svrl, source) {
  const issues = [];
  const pattern = /<svrl:(failed-assert|successful-report)\b([^>]*)>([\s\S]*?)<\/svrl:\1>/g;
  for (const match of svrl.matchAll(pattern)) {
    const attrs = match[2];
    const role = /role="\[?([A-Za-z]+)\]?"/.exec(attrs)?.[1]?.toUpperCase() ?? "ERROR";
    const location = /location="([^"]*)"/.exec(attrs)?.[1] ?? "";
    const message = /<svrl:text>([\s\S]*?)<\/svrl:text>/.exec(match[3])?.[1] ?? "";
    const names = [...location.matchAll(/\/\*:([A-Za-z0-9.]+)\[namespace-uri\(\)=/g)].map((m) => m[1]);
    const text = message.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
    issues.push({
      level: ROLE_LEVEL[role] ?? "error",
      source,
      element: names.at(-1) ?? "",
      message: role === "FATAL" ? `Fatal (IDPH rejects the whole file): ${text}` : text,
      location: names.filter((name) => name !== "EMSDataSet" && name !== "DEMDataSet" && name !== "StateDataSet").join(" > "),
    });
  }
  return issues;
}

function runSchematron(name, xml, source) {
  try {
    const output = SaxonJS.transform({ stylesheetFileName: sefPath(name), sourceText: xml, destination: "serialized" }, "sync");
    return { issues: svrlIssues(output.principalResult, source) };
  } catch (error) {
    return { engineError: String(error?.message ?? error).split("\n")[0], code: error?.code ?? "" };
  }
}

/**
 * @param {string} xml
 * @param {{ dataset?: "EMS"|"DEM"|"State", illinois?: boolean, pretest?: boolean }} options
 */
export async function validateNemsisXmlInProcess(xml, options = {}) {
  const dataset = DATASETS[options.dataset ?? "EMS"];
  if (!dataset) throw new Error(`Unknown NEMSIS dataset "${options.dataset}".`);
  if (typeof xml !== "string" || xml.length === 0) throw new Error("There is no XML to check.");
  if (xml.length > MAX_XML_CHARS) throw new Error("The XML file is too large to check here.");

  const issues = [];
  const skipped = [];
  const files = loadXsds();
  const main = files.find((file) => file.fileName === dataset.xsd);
  const xsd = await validateXML({
    xml: [{ fileName: "report.xml", contents: xml }],
    schema: [main.contents],
    preload: files.filter((file) => file !== main),
  });
  issues.push(...xsdIssues(xsd));

  if (xsd.valid) {
    const steps = [{ name: dataset.national, source: "national" }];
    if (options.illinois !== false && dataset.illinois) steps.push({ name: dataset.illinois, source: "illinois" });
    if (options.pretest && dataset.pretest) steps.push({ name: dataset.pretest, source: "pretest" });
    for (const step of steps) {
      const result = runSchematron(step.name, xml, step.source);
      if (result.issues) {
        issues.push(...result.issues);
      } else if (step.source === "illinois") {
        // Known: the public Illinois 3.5.0 rules raise an error on some 3.5.1 files (a rule calls matches() on a repeating element).
        issues.push({
          level: "warning",
          source: "illinois",
          element: "",
          message: `The Illinois rule check could not finish on this file (${result.code || "engine error"}). This is a problem in the published Illinois rules, not necessarily in your report.`,
          location: "",
        });
        skipped.push("illinois");
      } else {
        issues.push({ level: "error", source: step.source, element: "", message: `The rule check could not run: ${result.engineError}`, location: "" });
      }
    }
  } else {
    skipped.push("national", "illinois");
  }

  const counts = { error: 0, warning: 0, info: 0 };
  for (const issue of issues) counts[issue.level] += 1;
  return { valid: counts.error === 0, issues, skipped, counts };
}
