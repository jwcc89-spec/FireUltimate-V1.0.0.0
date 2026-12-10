#!/usr/bin/env node
/**
 * Compile NEMSIS / Illinois Schematron (.sch) into Saxon-JS stylesheet files (.sef.json).
 *
 * Why: NEMSIS Schematron uses XSLT 2.0, the server has no Java, so we compile once
 * (dev machine) and commit the .sef.json; the server only runs the compiled files.
 *
 * Pipeline per rule file (ISO Schematron, tools/schematron/):
 *   .sch -> iso_dsdl_include -> iso_abstract_expand -> iso_svrl_for_xslt2 -> validator .xsl
 *   validator .xsl -> xslt3 -export -> .sef.json
 *
 * Usage:  node scripts/ems/compile-schematron.mjs
 * Output: server/nemsis/schematron/<name>.sef.json
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const xslt3 = path.join(root, "node_modules/xslt3/xslt3.js");
const iso = path.join(root, "tools/schematron");
const outDir = path.join(root, "server/nemsis/schematron");

/** name -> source .sch */
const SOURCES = {
  "nemsis-ems": "docs/ems/nemsis-3.5.1/schematron/rules/EMSDataSet.sch",
  "nemsis-dem": "docs/ems/nemsis-3.5.1/schematron/rules/DEMDataSet.sch",
  // NEMSIS TAC compliance pre-testing rules (2026). Used by Stage 6 testing, not by IDPH.
  "pretest-ems": "docs/ems/nemsis-pretesting/schematron/EMSDataSet.sch",
  "pretest-dem": "docs/ems/nemsis-pretesting/schematron/DEMDataSet.sch",
  "nemsis-state": "docs/ems/nemsis-3.5.1/schematron/rules/StateDataSet.sch",
  // Newest public Illinois file is 3.5.0; this copy follows the IDPH 3.5.1 rules list (see docs/ems/illinois/rules-3.5.1-vs-3.5.0.md).
  "illinois-ems": "docs/ems/illinois/IL_v3.5.1_FireUltimate.sch",
};

function run(args) {
  const r = spawnSync(process.execPath, ["--stack-size=3900", xslt3, ...args], { encoding: "utf8" });
  if (r.status !== 0) {
    throw new Error(`xslt3 ${args.join(" ")} failed:\n${r.stdout}\n${r.stderr}`);
  }
}

mkdirSync(outDir, { recursive: true });
const tmp = mkdtempSync(path.join(tmpdir(), "sch-"));
try {
  for (const [name, rel] of Object.entries(SOURCES)) {
    const src = path.join(root, rel);
    const step1 = path.join(tmp, `${name}.1.sch`);
    const step2 = path.join(tmp, `${name}.2.sch`);
    const validator = path.join(tmp, `${name}.xsl`);
    const sef = path.join(outDir, `${name}.sef.json`);
    run([`-xsl:${path.join(iso, "iso_dsdl_include.xsl")}`, `-s:${src}`, `-o:${step1}`]);
    run([`-xsl:${path.join(iso, "iso_abstract_expand.xsl")}`, `-s:${step1}`, `-o:${step2}`]);
    run([
      `-xsl:${path.join(iso, "iso_svrl_for_xslt2.xsl")}`,
      `-s:${step2}`,
      `-o:${validator}`,
      "allow-foreign=true",
    ]);
    run([`-xsl:${validator}`, `-export:${sef}`, "-t", "-nogo"]);
    console.log(`${name}: ${(statSync(sef).size / 1024).toFixed(0)} KB -> ${path.relative(root, sef)}`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
