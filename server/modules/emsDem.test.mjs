import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { cleanDem, DEM_SECTION_IDS } from "./emsDem.mjs";
import { demFromXml } from "./emsDemTestUtil.mjs";

const DEM_1 = readFileSync(new URL("../../docs/ems/nemsis-pretesting/xml/full/2026-DEM-1_v351.xml", import.meta.url), "utf8");

function countValues(instance) {
  let total = 0;
  for (const value of Object.values(instance.v)) total += Array.isArray(value) ? value.filter(Boolean).length : 1;
  for (const entries of Object.values(instance.g)) for (const entry of entries) total += countValues(entry);
  return total;
}

test("every element of the official DEM-1 test case can be stored (nothing is dropped by the cleaner)", () => {
  const dem = demFromXml(DEM_1);
  const before = Object.values(dem).reduce((sum, instance) => sum + countValues(instance), 0);
  assert.ok(before > 300, `expected many DEM-1 values, found ${before}`);
  const cleaned = cleanDem(dem);
  const after = Object.values(cleaned).reduce((sum, instance) => sum + countValues(instance), 0);
  assert.equal(after, before);
  assert.deepEqual(Object.keys(cleaned).sort(), DEM_SECTION_IDS.filter((id) => dem[id]).sort());
  // Every group entry keeps the UUID from the file.
  assert.equal(cleaned.dContact.g["dContact.ContactInfoGroup"][0].id, "da588d6c-03ed-4819-a390-526432741964");
});

test("cleanDem ignores junk and oversized input", () => {
  assert.deepEqual(cleanDem(null), {});
  assert.deepEqual(cleanDem({ dAgency: "nope", dFake: { v: { a: "b" } } }), {});
  const long = "x".repeat(5000);
  const cleaned = cleanDem({ dAgency: { v: { "dAgency.03": long } } });
  assert.equal(cleaned.dAgency.v["dAgency.03"].length, 2000);
});
