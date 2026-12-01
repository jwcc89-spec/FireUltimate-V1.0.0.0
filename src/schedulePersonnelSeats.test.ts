import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  personnelOnDate,
  placePersonnelBySeatRole,
  withPersonnelEffectiveDate,
  type PersonnelSeatRole,
} from "./scheduleDomain";

function person(
  name: string,
  seatRole: PersonnelSeatRole = "",
  apparatusAssignment = "Engine 4",
) {
  return {
    name,
    shift: "A Shift",
    station: "Station 4",
    apparatusAssignment,
    seatRole,
    assignmentHistory: [],
  };
}

describe("placePersonnelBySeatRole", () => {
  it("puts the officer in seat 1 even when entered after the driver", () => {
    const seats = placePersonnelBySeatRole(
      [person("Rick Campione", "driver"), person("Mark Swanson", "officer")],
      2,
    );
    assert.deepEqual(seats, ["Mark Swanson", "Rick Campione"]);
  });

  it("leaves the officer seat open instead of moving the driver up", () => {
    const seats = placePersonnelBySeatRole([person("Rick Campione", "driver")], 2);
    assert.deepEqual(seats, ["", "Rick Campione"]);
  });

  it("fills back step seats from seat 3 and people with no seat into open seats", () => {
    const seats = placePersonnelBySeatRole(
      [person("No Seat"), person("Back One", "backstep"), person("Officer", "officer")],
      4,
    );
    assert.deepEqual(seats, ["Officer", "No Seat", "Back One", ""]);
  });
});

describe("personnel effective date", () => {
  it("keeps the old apparatus before the effective date and the new one after", () => {
    const before = person("Rick Campione", "driver", "Engine 4");
    const edited = { ...before, apparatusAssignment: "Truck 1", seatRole: "backstep" as const };
    const saved = withPersonnelEffectiveDate(before, edited, "2026-12-10");
    assert.equal(personnelOnDate(saved, "2026-12-09").apparatusAssignment, "Engine 4");
    assert.equal(personnelOnDate(saved, "2026-12-09").seatRole, "driver");
    assert.equal(personnelOnDate(saved, "2026-12-10").apparatusAssignment, "Truck 1");
    assert.equal(personnelOnDate(saved, "2027-01-01").seatRole, "backstep");
  });

  it("a later change keeps every earlier period", () => {
    const first = withPersonnelEffectiveDate(
      person("Rick Campione", "driver", "Engine 4"),
      person("Rick Campione", "driver", "Truck 1"),
      "2026-12-10",
    );
    const second = withPersonnelEffectiveDate(
      first,
      { ...first, apparatusAssignment: "Medic 2" },
      "2026-12-20",
    );
    assert.equal(personnelOnDate(second, "2026-12-01").apparatusAssignment, "Engine 4");
    assert.equal(personnelOnDate(second, "2026-12-15").apparatusAssignment, "Truck 1");
    assert.equal(personnelOnDate(second, "2026-12-25").apparatusAssignment, "Medic 2");
  });

  it("does not add history when only qualifications change", () => {
    const before = person("Rick Campione", "driver");
    const saved = withPersonnelEffectiveDate(
      before,
      { ...before, qualifications: ["Lieutenant OOR"] } as typeof before,
      "2026-12-10",
    );
    assert.deepEqual(saved.assignmentHistory, []);
  });
});
