#!/usr/bin/env node
/**
 * Stage 6.1 — NEMSIS 3.5.1 pre-test rehearsal & comparison script.
 *
 * Compares exported XML files from staging against the official NEMSIS TAC pre-test
 * expected files in docs/ems/nemsis-pretesting/xml/full/ (ignoring auto-generated UUIDs,
 * timestamps, software identity elements, and [Your ...] placeholders) and validates them
 * against XSD + National + Pretest Schematron. Also verifies that all official fail files
 * fail validation.
 *
 * Usage:
 *   # Self-check: verify all 6 official full pass files pass and all 4 fail files fail
 *   npm run ems:compare-pretest -- --self-check
 *
 *   # Compare one exported file against a TAC case (DEM-1, EMS-1..EMS-5)
 *   npm run ems:compare-pretest -- --case DEM-1 --file /path/to/exported-dem.xml
 *   npm run ems:compare-pretest -- --case EMS-1 --file /path/to/exported-ems1.xml
 *
 *   # Compare a folder of exported XMLs (filenames containing DEM-1, EMS-1..EMS-5)
 *   npm run ems:compare-pretest -- --dir /path/to/exported-folder
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compareNemsisXml } from "../../server/modules/emsNemsisCompare.mjs";
import { validateNemsisXmlInProcess } from "../../server/modules/emsNemsisValidateCore.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const FULL_DIR = path.join(root, "docs/ems/nemsis-pretesting/xml/full");
const FAIL_DIR = path.join(root, "docs/ems/nemsis-pretesting/xml/fail");

const CASES = {
  "DEM-1": { dataset: "DEM", file: "2026-DEM-1_v351.xml" },
  "EMS-1": { dataset: "EMS", file: "2026-EMS-1-RespiratoryTransfer_v351.xml" },
  "EMS-2": { dataset: "EMS", file: "2026-EMS-2-Drowning_v351.xml" },
  "EMS-3": { dataset: "EMS", file: "2026-EMS-3-Fire_v351.xml" },
  "EMS-4": { dataset: "EMS", file: "2026-EMS-4-CanceledStandby_v351.xml" },
  "EMS-5": { dataset: "EMS", file: "2026-EMS-5-Evacuation_v351.xml" },
};

const FAIL_FILES = [
  { file: "2026-DEM-FailXsd_v351.xml", dataset: "DEM", expectedSource: "xsd" },
  { file: "2026-DEM-FailSchematron_v351.xml", dataset: "DEM", expectedSource: "national" },
  { file: "2026-EMS-FailXsd.xml", dataset: "EMS", expectedSource: "xsd" },
  { file: "2026-EMS-FailSchematron_v351.xml", dataset: "EMS", expectedSource: "national" },
];

function parseArgv() {
  const out = {};
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg?.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = args[i + 1];
    if (next && !next.startsWith("--")) {
      out[key] = next;
      i++;
    } else {
      out[key] = "true";
    }
  }
  return out;
}

function printDiffList(label, items, max = 20) {
  if (items.length === 0) return;
  console.log(`  ${label} (${items.length}):`);
  for (const item of items.slice(0, max)) {
    if ("expected" in item && "actual" in item) {
      console.log(`    - ${item.path}: expected=${JSON.stringify(item.expected)} actual=${JSON.stringify(item.actual)}`);
    } else if ("expected" in item) {
      console.log(`    - ${item.path}: expected=${JSON.stringify(item.expected)}`);
    } else {
      console.log(`    - ${item.path}: actual=${JSON.stringify(item.actual)}`);
    }
  }
  if (items.length > max) {
    console.log(`    ... and ${items.length - max} more`);
  }
}

async function runFailChecks() {
  console.log("\n=== Official Fail Files (must fail validation) ===");
  let failures = 0;
  for (const item of FAIL_FILES) {
    const fullPath = path.join(FAIL_DIR, item.file);
    const xml = readFileSync(fullPath, "utf8");
    const result = await validateNemsisXmlInProcess(xml, {
      dataset: item.dataset,
      illinois: false,
      pretest: true,
    });
    const ok = !result.valid;
    console.log(`${ok ? "PASS" : "FAIL"}  ${item.file} (${item.dataset}) -> valid=${result.valid}, errors=${result.counts.error}`);
    if (!ok) failures++;
  }
  return failures;
}

async function runCaseComparison(caseId, actualFilePath, { ignoreExtra = false } = {}) {
  const spec = CASES[caseId];
  if (!spec) {
    throw new Error(`Unknown case "${caseId}". Valid cases: ${Object.keys(CASES).join(", ")}`);
  }
  const expectedPath = path.join(FULL_DIR, spec.file);
  const expectedXml = readFileSync(expectedPath, "utf8");
  const actualXml = readFileSync(actualFilePath, "utf8");

  const validation = await validateNemsisXmlInProcess(actualXml, {
    dataset: spec.dataset,
    illinois: false,
    pretest: true,
  });
  const diff = compareNemsisXml(expectedXml, actualXml);
  const diffOk = diff.missing.length === 0 && diff.mismatch.length === 0 && (ignoreExtra || diff.extra.length === 0);
  const ok = validation.valid && diffOk;

  console.log(
    `${ok ? "PASS" : "FAIL"}  ${caseId} (${path.basename(actualFilePath)}) -> valid=${validation.valid} (errors=${validation.counts.error}, warnings=${validation.counts.warning}), missing=${diff.missing.length}, mismatch=${diff.mismatch.length}, extra=${diff.extra.length}`,
  );
  if (!validation.valid) {
    for (const issue of validation.issues.filter((i) => i.level === "error").slice(0, 10)) {
      console.log(`  [validation ${issue.source}] ${issue.element || issue.location}: ${issue.message}`);
    }
  }
  printDiffList("Missing", diff.missing);
  printDiffList("Mismatch", diff.mismatch);
  if (!ignoreExtra) printDiffList("Extra", diff.extra);

  return ok ? 0 : 1;
}

async function main() {
  const args = parseArgv();
  const ignoreExtra = args["ignore-extra"] === "true";

  if (args["self-check"] === "true") {
    console.log("=== Official Full Pass Files (self-check) ===");
    let failures = 0;
    for (const [caseId, spec] of Object.entries(CASES)) {
      failures += await runCaseComparison(caseId, path.join(FULL_DIR, spec.file), { ignoreExtra });
    }
    failures += await runFailChecks();
    console.log(failures === 0 ? "\nSelf-check passed." : `\nSelf-check failed (${failures} failure(s)).`);
    process.exit(failures === 0 ? 0 : 1);
  }

  if (args.case && args.file) {
    const caseId = args.case.toUpperCase();
    if (!existsSync(args.file)) {
      console.error(`File not found: ${args.file}`);
      process.exit(1);
    }
    const failures = await runCaseComparison(caseId, args.file, { ignoreExtra });
    process.exit(failures === 0 ? 0 : 1);
  }

  if (args.dir) {
    if (!existsSync(args.dir)) {
      console.error(`Directory not found: ${args.dir}`);
      process.exit(1);
    }
    const files = readdirSync(args.dir).filter((f) => f.toLowerCase().endsWith(".xml"));
    let failures = 0;
    let matched = 0;
    console.log(`=== Comparing exported files in ${args.dir} ===`);
    for (const caseId of Object.keys(CASES)) {
      const hit = files.find((f) => f.toUpperCase().includes(caseId));
      if (!hit) {
        console.log(`SKIP  ${caseId} (no matching *${caseId}*.xml file found)`);
        continue;
      }
      matched++;
      failures += await runCaseComparison(caseId, path.join(args.dir, hit), { ignoreExtra });
    }
    failures += await runFailChecks();
    if (matched === 0) {
      console.error("\nNo matching DEM-1 or EMS-1..EMS-5 XML files found in directory.");
      process.exit(1);
    }
    console.log(failures === 0 ? "\nAll matched cases and fail checks passed." : `\nCompleted with ${failures} failure(s).`);
    process.exit(failures === 0 ? 0 : 1);
  }

  console.log("Usage:");
  console.log("  npm run ems:compare-pretest -- --self-check");
  console.log("  npm run ems:compare-pretest -- --case DEM-1 --file /path/to/dem.xml");
  console.log("  npm run ems:compare-pretest -- --dir /path/to/exported-folder");
  process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
