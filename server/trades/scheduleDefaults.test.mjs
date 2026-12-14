import assert from "node:assert/strict";
import test from "node:test";
import { applyAcceptedTrade, applyKellyTrade } from "./applySchedule.mjs";
import {
  apparatusUnits,
  defaultDay,
  defaultSeats,
  materializeDay,
  placeBySeatRole,
  shiftOccursOnDate,
} from "./scheduleDefaults.mjs";
import { placePersonnelBySeatRole } from "../../src/scheduleDomain.ts";
import { shiftOccursOnDate as clientShiftOccursOnDate } from "../../src/scheduleUtils.ts";

const shiftEntry = {
  shiftType: "A Shift",
  startTime: "07:00",
  shiftDuration: 24,
  recurrence: "Every 3 Days",
  rotationStartsOn: "2026-11-30",
};

const payload = {
  personnelQualifications: ["Captain", "Lieutenant", "Engineer", "FF"],
  schedulerPersonnelRecords: [
    { name: "Brian Porter", shift: "A Shift", apparatusAssignment: "E1", seatRole: "officer", qualifications: ["Captain"] },
    { name: "Chris Wulff", shift: "A Shift", apparatusAssignment: "E1", seatRole: "driver", qualifications: ["Engineer"] },
    { name: "Jeremy Wichtner", shift: "A Shift", apparatusAssignment: "E1", seatRole: "backstep", qualifications: ["Captain"] },
    { name: "Sam Other", shift: "B Shift", apparatusAssignment: "E1", qualifications: ["FF"] },
  ],
  schedulerApparatusRecords: [
    { apparatus: "E1", minimumPersonnel: 3, maximumPersonnel: 3, personnelRequirements: ["Captain", "Engineer", "FF"] },
  ],
  shiftInformationEntries: [shiftEntry],
  additionalFields: [{ id: "support-kelly-day", fieldName: "Kelly Day" }],
  kellyShiftSettings: [
    { shiftType: "A Shift", enabled: true, repeatsEveryValue: 5, repeatsEveryUnit: "Shifts", slotsPerShift: 1, startsOn: "2026-12-30" },
  ],
  kellyAssignments: [
    { id: "k1", shiftType: "A Shift", rotationIndex: 0, slotIndex: 0, personnel: "Chris Wulff", startDate: "2026-12-30", endDate: "" },
    { id: "k2", shiftType: "A Shift", rotationIndex: 3, slotIndex: 0, personnel: "Jeremy Wichtner", startDate: "2026-12-30", endDate: "" },
  ],
};

test("server seat placement matches the schedule page", () => {
  const people = [
    { name: "A", seatRole: "backstep" },
    { name: "B", seatRole: "" },
    { name: "C", seatRole: "officer" },
    { name: "D", seatRole: "driver" },
    { name: "E", seatRole: "officer" },
  ];
  for (const count of [1, 2, 3, 4, 6]) {
    assert.deepEqual(placeBySeatRole(people, count), placePersonnelBySeatRole(people, count));
  }
  for (let offset = 0; offset < 40; offset += 1) {
    const day = new Date(2026, 10, 20 + offset);
    assert.equal(shiftOccursOnDate(shiftEntry, day, "A Shift"), clientShiftOccursOnDate(shiftEntry, day, "A Shift"));
  }
});

test("an unsaved day comes from Personnel with Kelly Day people off their seats", () => {
  assert.deepEqual(defaultDay(payload, "A Shift", "2026-12-03").E1, ["Brian Porter", "Chris Wulff", "Jeremy Wichtner"]);
  const kellyDay = defaultDay(payload, "A Shift", "2026-12-30");
  assert.deepEqual(kellyDay.E1, ["Brian Porter", "", "Jeremy Wichtner"]);
  assert.deepEqual(kellyDay["support-kelly-day"], ["Chris Wulff"]);
  assert.deepEqual(apparatusUnits(payload), [{ unitId: "E1", slotCount: 3 }]);
});

test("a saved unit is kept and missing units come from Personnel", () => {
  const parts = materializeDay(
    payload,
    { assignments: { E1: ["Brian Porter", "", ""] }, overtimeSplit: {}, slotSegments: {} },
    "A Shift",
    "2026-12-03",
  );
  assert.deepEqual(parts.assignments.E1, ["Brian Porter", "", ""]);
  assert.deepEqual(parts.assignments["support-kelly-day"], []);
});

test("a whole-shift trade on an unsaved day puts the other person in the leaving person's seat", () => {
  const rows = [
    { shiftType: "A Shift", dateKey: "2026-12-03", assignmentsJson: materializeDay(payload, undefined, "A Shift", "2026-12-03") },
  ];
  const result = applyAcceptedTrade({
    payload,
    rows,
    trade: {
      id: "trade-full",
      requesterName: "Brian Porter",
      counterpartName: "Sam Other",
      tradeDate: "2026-12-03",
      startTime: "07:00",
      endTime: "07:00",
      paybackRequired: false,
      paybackDate: "",
    },
  });
  assert.equal(result.ok, true);
  assert.deepEqual(
    result.rows[0].assignmentsJson.assignments.E1,
    ["Jeremy Wichtner", "Chris Wulff", "Sam Other"],
    "Sam cannot hold the Captain seat, so the crew is re-seated",
  );

  const payback = applyAcceptedTrade({
    payload: {
      ...payload,
      schedulerPersonnelRecords: [
        ...payload.schedulerPersonnelRecords,
        { name: "Pat Captain", shift: "B Shift", apparatusAssignment: "E2", qualifications: ["Captain"] },
      ],
    },
    rows,
    trade: {
      id: "trade-full-2",
      requesterName: "Brian Porter",
      counterpartName: "Pat Captain",
      tradeDate: "2026-12-03",
      startTime: "07:00",
      endTime: "07:00",
      paybackRequired: false,
      paybackDate: "",
    },
  });
  assert.equal(payback.ok, true);
  const saved = payback.rows[0].assignmentsJson;
  assert.deepEqual(saved.assignments.E1, ["Pat Captain", "Chris Wulff", "Jeremy Wichtner"]);
  assert.deepEqual(saved.slotSegments.E1[0], []);
});

test("a Kelly day trade puts the person back in their own seat and the other on Kelly Day", () => {
  const rows = ["2026-12-30", "2027-01-08"].map((dateKey) => ({
    shiftType: "A Shift",
    dateKey,
    assignmentsJson: materializeDay(payload, undefined, "A Shift", dateKey),
  }));
  assert.deepEqual(rows[1].assignmentsJson.assignments.E1, ["Brian Porter", "Chris Wulff", ""]);
  const result = applyKellyTrade({
    rows,
    trade: {
      shiftType: "A Shift",
      requesterName: "Jeremy Wichtner",
      counterpartName: "Chris Wulff",
      tradeDate: "2027-01-08",
      paybackDate: "2026-12-30",
    },
    homeSeat: (name, dateKey) => {
      const seats = defaultSeats(payload, "A Shift", dateKey);
      const slotIndex = seats.E1.indexOf(name);
      return slotIndex >= 0 ? { unitId: "E1", slotIndex, slotCount: 3 } : null;
    },
  });
  assert.equal(result.ok, true);
  const dec30 = result.rows.find((row) => row.dateKey === "2026-12-30").assignmentsJson.assignments;
  const jan8 = result.rows.find((row) => row.dateKey === "2027-01-08").assignmentsJson.assignments;
  assert.deepEqual(dec30.E1, ["Brian Porter", "Chris Wulff", ""]);
  assert.deepEqual(dec30["support-kelly-day"], ["Jeremy Wichtner"]);
  assert.deepEqual(jan8.E1, ["Brian Porter", "", "Jeremy Wichtner"]);
  assert.deepEqual(jan8["support-kelly-day"], ["Chris Wulff"]);
  assert.equal(result.scheduleChange.rows.length, 2);

  const kellyTrades = [
    { requesterName: "Jeremy Wichtner", counterpartName: "Chris Wulff", tradeDate: "2027-01-08", paybackDate: "2026-12-30" },
  ];
  const again = materializeDay(
    payload,
    result.rows.find((row) => row.dateKey === "2026-12-30").assignmentsJson,
    "A Shift",
    "2026-12-30",
    kellyTrades,
  );
  assert.deepEqual(again.assignments.E1, ["Brian Porter", "Chris Wulff", ""]);
  assert.deepEqual(again.assignments["support-kelly-day"], ["Jeremy Wichtner"]);
});

test("a Kelly day trade does not put someone in a seat they are not qualified for", () => {
  const people = [
    ...payload.schedulerPersonnelRecords,
    { name: "Collyn Puddicombe", shift: "A Shift", apparatusAssignment: "E1", qualifications: ["FF"] },
  ];
  const wrap = (assignments) => ({ assignments, overtimeSplit: {}, slotSegments: {} });
  const result = applyKellyTrade({
    payload: { ...payload, schedulerPersonnelRecords: people },
    rows: [
      {
        shiftType: "A Shift",
        dateKey: "2026-12-03",
        assignmentsJson: wrap({ E1: ["Brian Porter", "Chris Wulff", "Jeremy Wichtner"], "support-kelly-day": ["Collyn Puddicombe"] }),
      },
      {
        shiftType: "A Shift",
        dateKey: "2026-12-06",
        assignmentsJson: wrap({ E1: ["", "Chris Wulff", "Collyn Puddicombe"], "support-kelly-day": ["Brian Porter"] }),
      },
    ],
    trade: {
      shiftType: "A Shift",
      requesterName: "Collyn Puddicombe",
      counterpartName: "Brian Porter",
      tradeDate: "2026-12-03",
      paybackDate: "2026-12-06",
    },
    homeSeat: (name) =>
      name === "Brian Porter" ? { unitId: "E1", slotIndex: 0, slotCount: 3 } : { unitId: "E1", slotIndex: 2, slotCount: 3 },
  });
  assert.equal(result.ok, true);
  const dec3 = result.rows.find((row) => row.dateKey === "2026-12-03").assignmentsJson.assignments;
  const dec6 = result.rows.find((row) => row.dateKey === "2026-12-06").assignmentsJson.assignments;
  assert.deepEqual(dec3.E1, ["", "Chris Wulff", "Jeremy Wichtner"]);
  assert.deepEqual(dec3["support-kelly-day"], ["Brian Porter"]);
  assert.deepEqual(result.unplaced, [{ name: "Collyn Puddicombe", dateKey: "2026-12-03" }]);
  assert.deepEqual(dec6.E1, ["Brian Porter", "Chris Wulff", ""]);
});
