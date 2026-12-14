import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { importNemsisEmsXml, toLocalChicago } from "./emsNemsisImport.mjs";
import { buildNemsisXml } from "./emsNemsisXml.mjs";
import { compareNemsisXml } from "./emsNemsisCompare.mjs";
import { importAllowedFor } from "./ems.mjs";

const EMS1 = readFileSync(new URL("../../docs/ems/nemsis-pretesting/xml/full/2026-EMS-1-RespiratoryTransfer_v351.xml", import.meta.url), "utf8");

// Illinois department settings (the test department is ciems: agency 6773, system 0746).
const SETTINGS = {
  agencyState: "IL",
  agencyNumber: "6773",
  agencyName: "Crescent-Iroquois EMS",
  agencyStateId: "0746",
  reportNumberDigits: 4,
  reportYearFormat: "yy",
};

test("toLocalChicago converts an offset time to the same moment in America/Chicago", () => {
  // 08:14:43 at -04:00 is 07:14:43 in Chicago during daylight time (-05:00).
  assert.equal(toLocalChicago("2025-10-26T08:14:43-04:00"), "2025-10-26T07:14:43");
});

test("importNemsisEmsXml reads EMS-1 into chart fields keyed by NEMSIS element", () => {
  const { payload } = importNemsisEmsXml(EMS1);
  assert.equal(payload["eResponse.14"], "M-12");
  assert.equal(payload["eResponse.16"], "ECA Dover Station");
  assert.equal(payload["eTimes.02"], "2025-10-26T07:14:43");
  assert.equal(payload["eDispatch.02"], "7701001", "Not Value codes are stored as the value");
  assert.ok(Array.isArray(payload["eCrew.CrewGroup"]), "repeating groups become rows");
  assert.equal(payload["eCrew.CrewGroup"][0]["eCrew.01"], "E23560");
});

test("importNemsisEmsXml does not import agency identity or record IDs", () => {
  const { payload } = importNemsisEmsXml(EMS1);
  for (const key of ["eRecord.01", "eRecord.02", "eRecord.03", "eRecord.04", "eResponse.01", "eResponse.02"]) {
    assert.equal(key in payload, false, `${key} must come from the department, not the file`);
  }
});

test("importNemsisEmsXml reports attributes the chart does not keep", () => {
  const { skipped } = importNemsisEmsXml(EMS1);
  assert.ok(skipped.some((item) => item.element.includes("eMedications.03/@CodeType")), "medication CodeType is reported");
});

test("EMS-1 round trip: only agency identity, the Illinois custom block, and unkept attributes differ", () => {
  const { payload } = importNemsisEmsXml(EMS1);
  const output = buildNemsisXml({ id: "rt-1", reportNumber: "RT-1" }, payload, SETTINGS);
  const result = compareNemsisXml(EMS1, output);
  const allowed = [
    /DemographicGroup/,
    /eResponse\.AgencyGroup/,
    /eResponse\.0[12]/,
    /eCustomConfiguration/,
    /eCustomResults/,
    /\/@CodeType$|\/@PhoneNumberType$|\/@EmailAddressType$|\/@ETCO2Type$|\/@nemsisElement$/,
  ];
  const unexpected = [...result.missing, ...result.mismatch, ...result.extra].filter(
    (diff) => !allowed.some((pattern) => pattern.test(diff.path)),
  );
  assert.deepEqual(unexpected, [], "every other EMS-1 value must round trip exactly");
  assert.equal(result.extra.length, 0);
});

test("importAllowedFor needs a listed test department and a SuperAdmin", () => {
  const previous = process.env.EMS_TEST_IMPORT_SLUGS;
  try {
    process.env.EMS_TEST_IMPORT_SLUGS = "ciems";
    assert.equal(importAllowedFor("ciems", "superadmin"), true);
    assert.equal(importAllowedFor("ciems", "admin"), false, "admins cannot import");
    assert.equal(importAllowedFor("cifpdil", "superadmin"), false, "other departments are not listed");
    delete process.env.EMS_TEST_IMPORT_SLUGS;
    assert.equal(importAllowedFor("ciems", "superadmin"), false, "off unless the server lists a test department");
  } finally {
    if (previous === undefined) delete process.env.EMS_TEST_IMPORT_SLUGS;
    else process.env.EMS_TEST_IMPORT_SLUGS = previous;
  }
});
