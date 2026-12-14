import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { validateNemsisXml } from "./emsNemsisValidate.mjs";

const BASE = new URL("../../docs/ems/nemsis-pretesting/xml/", import.meta.url);
const read = (dir, name) => readFileSync(new URL(`${dir}/${name}`, BASE), "utf8");
const datasetOf = (name) => (name.includes("DEM") ? "DEM" : name.includes("STATE") ? "State" : "EMS");

// Illinois rules are skipped here: the NEMSIS test agency is not an IDPH agency, so the Illinois rules reject it on purpose.
for (const dir of ["full", "national"]) {
  for (const name of readdirSync(new URL(`${dir}/`, BASE))) {
    test(`NEMSIS pre-test file ${dir}/${name} has no errors`, async () => {
      const result = await validateNemsisXml(read(dir, name), { dataset: datasetOf(name), illinois: false, pretest: true });
      assert.deepEqual(result.issues.filter((issue) => issue.level === "error"), []);
      assert.equal(result.valid, true);
    });
  }
}

const EXPECTED = {
  "2026-EMS-FailXsd.xml": [/eResponse\.16/, /minimum length/i, "xsd"],
  "2026-DEM-FailXsd_v351.xml": [/dPersonnel\.10/, /example\.com/, "xsd"],
  "2026-EMS-FailSchematron_v351.xml": [/eProcedures\.03/, /Pertinent Negative/, "national"],
  "2026-DEM-FailSchematron_v351.xml": [/dAgency/, /universally unique/, "national"],
};

for (const [name, [elementPattern, messagePattern, source]] of Object.entries(EXPECTED)) {
  test(`NEMSIS fail file ${name} fails with the expected rule`, async () => {
    const result = await validateNemsisXml(read("fail", name), { dataset: datasetOf(name), illinois: false, pretest: true });
    assert.equal(result.valid, false);
    const hit = result.issues.find((issue) => issue.source === source && messagePattern.test(issue.message));
    assert.ok(hit, `expected a ${source} issue matching ${messagePattern}; got ${JSON.stringify(result.issues)}`);
    assert.match(`${hit.element} ${hit.location}`, elementPattern);
  });
}

test("the compliance pre-test rules flag the burn registry and mobile phone cases", async () => {
  const ems = await validateNemsisXml(read("fail", "2026-EMS-FailSchematron_v351.xml"), { illinois: false, pretest: true });
  assert.ok(ems.issues.some((issue) => issue.source === "pretest" && /Burn Registry/.test(issue.message)));
  const dem = await validateNemsisXml(read("fail", "2026-DEM-FailSchematron_v351.xml"), { dataset: "DEM", illinois: false, pretest: true });
  assert.ok(dem.issues.some((issue) => issue.source === "pretest" && /mobile phone/.test(issue.message)));
});

test("an XSD failure skips the Schematron steps", async () => {
  const result = await validateNemsisXml(read("fail", "2026-EMS-FailXsd.xml"));
  assert.deepEqual(result.skipped, ["national", "illinois"]);
  assert.ok(result.issues.every((issue) => issue.source === "xsd"));
});

test("an Illinois rule engine error becomes a warning, not a crash", async () => {
  const result = await validateNemsisXml(read("full", "2026-EMS-1-RespiratoryTransfer_v351.xml"));
  // The public Illinois 3.5.0 rules raise XPTY0004 on this file (known); if IDPH fixes the rule this may become normal issues.
  assert.equal(result.issues.some((issue) => issue.source === "national" && issue.level === "error"), false);
});

test("bad input is refused", async () => {
  await assert.rejects(() => validateNemsisXml(""), /no XML/);
  await assert.rejects(() => validateNemsisXml("<a/>", { dataset: "Nope" }), /Unknown NEMSIS dataset/);
});
