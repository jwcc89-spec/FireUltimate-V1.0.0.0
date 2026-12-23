import assert from "node:assert/strict";
import test from "node:test";
import { equipmentGroup, itemsByApparatus, linkedApparatusId, locationOptions, matchesTypeFilter } from "./assetLinks";

const lookups = {
  apparatus: [
    { unitId: "E10", label: "E10 - Engine 10" },
    { unitId: "E2", label: "E2" },
  ],
  stations: ["Station 1", "E2"],
};

test("location options list apparatus first, then stations, and keep an unknown saved name", () => {
  assert.deepEqual(locationOptions(lookups, "Old Unit"), [
    { value: "E2", label: "E2 (Apparatus)" },
    { value: "E10", label: "E10 - Engine 10 (Apparatus)" },
    { value: "Station 1", label: "Station 1 (Station)" },
    { value: "Old Unit", label: "Old Unit" },
  ]);
});

test("only an apparatus location counts as a link", () => {
  assert.equal(linkedApparatusId(" E10 ", lookups), "E10");
  assert.equal(linkedApparatusId("Station 1", lookups), "");
  assert.equal(linkedApparatusId("", lookups), "");
});

test("items are grouped by linked apparatus and sorted by name", () => {
  const grouped = itemsByApparatus(
    [
      { id: "1", name: "SCBA 12", locationRef: "E2" },
      { id: "2", name: "Jump Bag", locationRef: "E2" },
      { id: "3", name: "Spare", locationRef: "Station 1" },
    ],
    lookups,
  );
  assert.deepEqual([...grouped.keys()], ["E2"]);
  assert.deepEqual(grouped.get("E2")?.map((item) => item.name), ["Jump Bag", "SCBA 12"]);
});

test("type filter matches hose and SCBA ignoring case", () => {
  assert.equal(matchesTypeFilter("Supply Hose", "Hose"), true);
  assert.equal(matchesTypeFilter("scba cylinder", "SCBA"), true);
  assert.equal(matchesTypeFilter("Ladder", "Hose"), false);
  assert.equal(matchesTypeFilter("SCBA Hose", "Hose"), false);
  assert.equal(matchesTypeFilter("SCBA Hose", "SCBA"), true);
  assert.equal(equipmentGroup("Roof Ladder"), "Equipment");
});
