#!/usr/bin/env node
/**
 * Builds server/nemsis/gnis-cities.generated.json: city / township name -> GNIS feature ID, per state.
 * NEMSIS city elements (eScene.17, ePatient.06, eDisposition.04) are GNIS codes; the chart stores the city name.
 *
 * Source: US Census Bureau 2023 Gazetteer files (public domain). ANSICODE is the GNIS feature ID.
 *   places (cities, villages, towns, CDPs) for the six states on the form, plus county subdivisions
 *   (townships) for Illinois. Re-run to refresh; the output is committed.
 *
 * Usage: node scripts/ems/build-gnis-cities.mjs
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const BASE = "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2023_Gazetteer";
const STATES = { IL: "17", IN: "18", IA: "19", MI: "26", MO: "29", WI: "55" };
const TOWNSHIP_STATES = new Set(["IL"]);
const SUFFIX = /\s+(city and borough|city|village|town|CDP|township|charter township|borough|municipality|plantation)$/i;
const RANK = { CDP: 2, township: 3, "charter township": 3 };

const tmp = mkdtempSync(path.join(tmpdir(), "gaz-"));
function download(name) {
  const zip = path.join(tmp, `${name}.zip`);
  execFileSync("curl", ["-fsSL", "-o", zip, `${BASE}/2023_Gaz_${name}_national.zip`]);
  execFileSync("unzip", ["-oq", zip, "-d", tmp]);
  return readFileSync(path.join(tmp, `2023_Gaz_${name}_national.txt`), "latin1");
}

/** state FIPS -> [ [baseName, gnisId, rank], ... ] */
const out = {};
for (const [abbreviation, fips] of Object.entries(STATES)) out[fips] = [];
try {
  for (const [file, onlyStates] of [["place", null], ["cousubs", TOWNSHIP_STATES]]) {
    const lines = download(file).split("\n");
    const header = lines[0].split("\t").map((cell) => cell.trim());
    const col = (name) => header.indexOf(name);
    for (const line of lines.slice(1)) {
      const cells = line.split("\t");
      const state = cells[col("USPS")];
      if (!STATES[state] || (onlyStates && !onlyStates.has(state))) continue;
      const fullName = cells[col("NAME")].trim();
      const gnis = Number(cells[col("ANSICODE")]);
      if (!gnis) continue;
      const suffix = SUFFIX.exec(fullName)?.[1] ?? "";
      const base = fullName.replace(SUFFIX, "").trim();
      out[STATES[state]].push([base, gnis, RANK[suffix] ?? RANK[suffix.toLowerCase()] ?? 1]);
    }
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
const file = path.join(root, "server/nemsis/gnis-cities.generated.json");
writeFileSync(file, JSON.stringify({ source: "US Census Bureau 2023 Gazetteer (ANSICODE = GNIS feature ID)", states: out }) + "\n");
console.log(Object.entries(out).map(([fips, rows]) => `${fips}: ${rows.length}`).join(", "));
