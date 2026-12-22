import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { cleanDem } from "./emsDem.mjs";
import { buildDemXml } from "./emsDemXml.mjs";
import { demFromXml } from "./emsDemTestUtil.mjs";
import { validateNemsisXmlInProcess } from "./emsNemsisValidateCore.mjs";

const DEM_1 = readFileSync(new URL("../../docs/ems/nemsis-pretesting/xml/full/2026-DEM-1_v351.xml", import.meta.url), "utf8");

function demOneSettings() {
  const dem = demFromXml(DEM_1);
  // 1701037 is a test-only custom value for dFacility.01 (declared in dCustomConfiguration); the plain list has no such code.
  for (const group of dem.dFacility.g["dFacilityGroup"]) if (group.v["dFacility.01"] === "1701037") group.v["dFacility.01"] = "1701009";
  return {
    agencyStateId: "11261",
    agencyNumber: "351-11261",
    agencyName: "East Coast Ambulance Service",
    agencyState: "DE",
    dem: cleanDem(dem),
  };
}

test("the DEM-1 test case, entered on the Demographics screens, exports as a DEM file that passes the XSD and national rules", async () => {
  const { xml, problems } = buildDemXml(demOneSettings(), { now: new Date("2026-12-10T19:00:00Z") });
  assert.deepEqual(problems, []);
  assert.match(xml, /<DemographicReport timeStamp="2026-12-10T13:00:00-06:00">/);
  const result = await validateNemsisXmlInProcess(xml, { dataset: "DEM" });
  const errors = result.issues.filter((issue) => issue.level === "error");
  assert.deepEqual(errors.map((issue) => `${issue.source} ${issue.element} ${issue.message}`), []);
});

test("the DEM file writes Fire Ultimate HQ, Fire Ultimate, and the package version", () => {
  const { xml } = buildDemXml(demOneSettings());
  assert.match(xml, /<dRecord\.01>Fire Ultimate HQ<\/dRecord\.01>/);
  assert.match(xml, /<dRecord\.02>Fire Ultimate<\/dRecord\.02>/);
  assert.match(xml, /<dRecord\.03>2\.1\.2<\/dRecord\.03>/);
});

test("the Agency tab values win, group UUIDs stay the same, and an unknown city is reported", () => {
  const settings = demOneSettings();
  settings.agencyName = "Renamed Agency";
  settings.dem.dContact.g["dContact.ContactInfoGroup"][0].v["dContact.06"] = "Nowheresville";
  const first = buildDemXml(settings);
  const second = buildDemXml(settings);
  assert.match(first.xml, /<dAgency\.03>Renamed Agency<\/dAgency\.03>/);
  assert.match(first.xml, /<dContact\.ContactInfoGroup UUID="da588d6c-03ed-4819-a390-526432741964">/);
  assert.equal(first.problems.length, 1);
  assert.equal(first.problems[0].element, "dContact.06");
  assert.equal(first.xml.replace(/timeStamp="[^"]*"/, ""), second.xml.replace(/timeStamp="[^"]*"/, ""));
});
