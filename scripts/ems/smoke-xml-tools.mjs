#!/usr/bin/env node
/**
 * Smoke test for the NEMSIS XML tools (Stage 0.3). Not the validator (that is Stage 1.1).
 * Checks that xmllint-wasm (XSD) and saxon-js (compiled Schematron) load and run on the
 * public NEMSIS pre-test files (made-up data only).
 *
 * Usage: node scripts/ems/smoke-xml-tools.mjs
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { validateXML } from "xmllint-wasm";

const require = createRequire(import.meta.url);
const SaxonJS = require("saxon-js");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const xsdDir = path.join(root, "docs/ems/nemsis-3.5.1/xsd");
const pretest = path.join(root, "docs/ems/nemsis-pretesting/xml");
const sefDir = path.join(root, "server/nemsis/schematron");

const xsdFiles = readdirSync(xsdDir).filter((f) => f.endsWith(".xsd"));
const preload = xsdFiles.map((f) => ({
  fileName: f,
  contents: readFileSync(path.join(xsdDir, f), "utf8"),
}));

async function xsd(file, mainXsd) {
  const xml = readFileSync(file, "utf8");
  const main = preload.find((p) => p.fileName === mainXsd);
  const r = await validateXML({
    xml: [{ fileName: path.basename(file), contents: xml }],
    schema: [main.contents],
    preload: preload.filter((p) => p.fileName !== mainXsd),
  });
  return r;
}

function schematron(file, sefName) {
  const out = SaxonJS.transform(
    {
      stylesheetFileName: path.join(sefDir, `${sefName}.sef.json`),
      sourceText: readFileSync(file, "utf8"),
      destination: "serialized",
    },
    "sync",
  );
  const svrl = out.principalResult;
  const failed = (svrl.match(/<svrl:failed-assert/g) || []).length;
  const reports = (svrl.match(/<svrl:successful-report/g) || []).length;
  return { failed, reports };
}

let bad = 0;
function check(label, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? "  " + detail : ""}`);
  if (!ok) bad += 1;
}

const emsFull = path.join(pretest, "full/2026-EMS-1-RespiratoryTransfer_v351.xml");
const demFull = path.join(pretest, "full/2026-DEM-1_v351.xml");
const emsFailXsd = path.join(pretest, "fail/2026-EMS-FailXsd.xml");
const emsFailSch = path.join(pretest, "fail/2026-EMS-FailSchematron_v351.xml");

let r = await xsd(emsFull, "EMSDataSet_v3.xsd");
check("XSD: EMS full case is valid", r.valid, r.valid ? "" : r.errors[0]?.message);
r = await xsd(demFull, "DEMDataSet_v3.xsd");
check("XSD: DEM full case is valid", r.valid, r.valid ? "" : r.errors[0]?.message);
r = await xsd(emsFailXsd, "EMSDataSet_v3.xsd");
check("XSD: EMS FailXsd file is rejected", !r.valid, `${r.errors.length} error(s)`);

let s = schematron(emsFull, "nemsis-ems");
check("Schematron (national): EMS full case, no failures", s.failed === 0, `failed=${s.failed}`);
s = schematron(emsFailSch, "nemsis-ems");
check("Schematron (national): EMS FailSchematron file is rejected", s.failed > 0, `failed=${s.failed}`);
// Illinois 3.5.0 rules on a 3.5.1 file: informational only. Known finding (Stage 0.3): one IL rule
// calls matches() on an element that can repeat, so Saxon raises XPTY0004 on some files.
// Stage 1.1 must catch this per file and report it instead of crashing.
try {
  s = schematron(emsFull, "illinois-ems");
  console.log(`INFO  Schematron (Illinois 3.5.0 on a 3.5.1 file): failed=${s.failed} reports=${s.reports}`);
} catch (e) {
  console.log(`INFO  Schematron (Illinois): engine ran but a rule raised ${e.code}: ${String(e.message).slice(0, 140)}`);
}

console.log(bad === 0 ? "\nAll smoke checks passed." : `\n${bad} smoke check(s) failed.`);
process.exit(bad === 0 ? 0 : 1);
