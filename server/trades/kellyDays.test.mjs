import assert from "node:assert/strict";
import test from "node:test";
import {
  kellyRotationIndexForDate as serverRotationIndex,
  kellySlotsForDate as serverKellySlotsForDate,
} from "./kellyDays.mjs";
import { isKellyDayForPerson } from "./scheduleDefaults.mjs";
import {
  applyKellyTradesToKellyList,
  kellyDaysAfterTrades,
  kellyDaysForPerson,
  kellyRotationIndexForDate as clientRotationIndex,
  kellyRotationRowDates,
  kellyRotationRowLabels,
  kellySlotsForDate,
  kellyTradeSwapsForDate,
  setKellySlotPerson,
  tradeNamesForDate,
} from "../../src/kellyDays.ts";

const everyThird = { shiftType: "C Shift", startTime: "07:00", recurrence: "Every 3 Days", rotationStartsOn: "2027-01-02" };
const weekdays = {
  shiftType: "Days",
  startTime: "07:00",
  recurrence: "Custom",
  recurrenceCustomMode: "weekdays",
  recurrenceWeekdays: [1, 2, 3, 4, 5],
};
const cShift = {
  shiftType: "C Shift",
  enabled: true,
  repeatsEveryValue: 14,
  repeatsEveryUnit: "Shifts",
  slotsPerShift: 2,
  startsOn: "2027-01-02",
};

test("server and client agree on the rotation day", () => {
  const settings = [
    cShift,
    { ...cShift, repeatsEveryValue: 10, repeatsEveryUnit: "Days" },
    { ...cShift, repeatsEveryValue: 3, startsOn: "2027-01-05" },
  ];
  for (const shiftEntry of [everyThird, weekdays]) {
    for (const setting of settings) {
      for (let offset = 0; offset < 120; offset += 1) {
        const day = new Date(2027, 0, 1 + offset);
        assert.equal(
          serverRotationIndex(setting, shiftEntry, day),
          clientRotationIndex(setting, shiftEntry, day),
          `${setting.repeatsEveryValue} ${setting.repeatsEveryUnit} ${shiftEntry.shiftType} ${day.toDateString()}`,
        );
      }
    }
  }
});

test("rotation rows follow the shift and start over after 14 shifts", () => {
  assert.equal(clientRotationIndex(cShift, everyThird, new Date(2027, 0, 2)), 0);
  assert.equal(clientRotationIndex(cShift, everyThird, new Date(2027, 0, 5)), 1);
  assert.equal(clientRotationIndex(cShift, everyThird, new Date(2027, 0, 3)), null);
  assert.equal(clientRotationIndex(cShift, everyThird, new Date(2027, 1, 13)), 0, "42 days later is row 1 again");
  assert.equal(clientRotationIndex(cShift, everyThird, new Date(2026, 11, 30)), null, "before Starts On");
  assert.equal(clientRotationIndex({ ...cShift, enabled: false }, everyThird, new Date(2027, 0, 2)), null);
});

test("row labels match the Excel layout", () => {
  const labels = kellyRotationRowLabels(kellyRotationRowDates(cShift, everyThird));
  assert.deepEqual(labels.slice(0, 3), ["1 SAT A", "2 TUE A", "3 FRI A"]);
  assert.equal(labels[7], "8 SAT B");
  assert.equal(labels[13], "14 WED B");
});

test("assignments with start and end dates decide who is on Kelly", () => {
  const assignments = [
    { id: "a", shiftType: "C Shift", rotationIndex: 0, slotIndex: 0, personnel: "Allen", startDate: "2027-01-02", endDate: "2027-02-12" },
    { id: "b", shiftType: "C Shift", rotationIndex: 0, slotIndex: 0, personnel: "Ritter", startDate: "2027-02-13", endDate: "" },
    { id: "c", shiftType: "C Shift", rotationIndex: 0, slotIndex: 1, personnel: "Heid", startDate: "2027-01-02", endDate: "" },
  ];
  assert.deepEqual(kellySlotsForDate([cShift], assignments, "C Shift", everyThird, "2027-01-02"), {
    rotationIndex: 0,
    slots: ["Allen", "Heid"],
  });
  assert.deepEqual(kellySlotsForDate([cShift], assignments, "C Shift", everyThird, "2027-02-13")?.slots, ["Ritter", "Heid"]);
  assert.equal(kellySlotsForDate([cShift], assignments, "C Shift", everyThird, "2027-01-03"), null);
  const payload = { kellyShiftSettings: [cShift], kellyAssignments: assignments };
  assert.deepEqual(serverKellySlotsForDate(payload, "C Shift", everyThird, "2027-02-13")?.slots, ["Ritter", "Heid"]);
  assert.deepEqual(
    kellyDaysForPerson([cShift], assignments, "Allen", "C Shift", everyThird, new Date(2027, 0, 1), 90),
    ["2027-01-02"],
  );
});

test("after a Kelly day trade each person's Kelly days swap", () => {
  const trades = [
    { kind: "kelly", requesterName: "Jeremy Wichtner", counterpartName: "Chris Wulff", tradeDate: "2027-01-08", paybackDate: "2026-12-30" },
  ];
  assert.deepEqual(kellyDaysAfterTrades(["2027-01-08", "2027-02-19"], "Jeremy Wichtner", trades), ["2026-12-30", "2027-02-19"]);
  assert.deepEqual(kellyDaysAfterTrades(["2026-12-30"], "Chris Wulff", trades), ["2027-01-08"]);
  assert.deepEqual(kellyDaysAfterTrades(["2027-01-11"], "Sam Jones", trades), ["2027-01-11"]);
  const hours = [{ kind: "hours", requesterName: "Jeremy Wichtner", counterpartName: "Chris Wulff", tradeDate: "2027-01-08", paybackDate: "" }];
  assert.deepEqual(kellyDaysAfterTrades(["2027-01-08"], "Jeremy Wichtner", hours), ["2027-01-08"]);
});

test("the server checks Kelly day ownership after trades", () => {
  const shiftEntry = { shiftType: "A Shift", startTime: "07:00", recurrence: "Every 3 Days", rotationStartsOn: "2026-11-30" };
  const payload = {
    shiftInformationEntries: [shiftEntry],
    schedulerPersonnelRecords: [
      { name: "Chris Wulff", shift: "A Shift" },
      { name: "Jeremy Wichtner", shift: "A Shift" },
      { name: "Dave Ritter", shift: "A Shift" },
    ],
    kellyShiftSettings: [{ ...cShift, shiftType: "A Shift", repeatsEveryValue: 5, slotsPerShift: 1, startsOn: "2026-12-30" }],
    kellyAssignments: [
      { id: "1", shiftType: "A Shift", rotationIndex: 0, slotIndex: 0, personnel: "Chris Wulff", startDate: "2026-12-30", endDate: "" },
      { id: "2", shiftType: "A Shift", rotationIndex: 3, slotIndex: 0, personnel: "Jeremy Wichtner", startDate: "2026-12-30", endDate: "" },
    ],
  };
  assert.equal(isKellyDayForPerson(payload, "Jeremy Wichtner", "A Shift", "2027-01-08"), true);
  const trades = [{ requesterName: "Jeremy Wichtner", counterpartName: "Chris Wulff", tradeDate: "2027-01-08", paybackDate: "2026-12-30" }];
  assert.equal(isKellyDayForPerson(payload, "Jeremy Wichtner", "A Shift", "2027-01-08", trades), false);
  assert.equal(isKellyDayForPerson(payload, "Jeremy Wichtner", "A Shift", "2026-12-30", trades), true);
  assert.equal(isKellyDayForPerson(payload, "Chris Wulff", "A Shift", "2027-01-08", trades), true);
  const retrade = [
    ...trades,
    { requesterName: "Jeremy Wichtner", counterpartName: "Dave Ritter", tradeDate: "2026-12-30", paybackDate: "2027-01-14" },
  ];
  assert.equal(isKellyDayForPerson(payload, "Dave Ritter", "A Shift", "2026-12-30", retrade), true);
  assert.equal(isKellyDayForPerson(payload, "Jeremy Wichtner", "A Shift", "2026-12-30", retrade), false);
});

test("changing a slot ends the person before and keeps history", () => {
  const start = [
    { id: "a", shiftType: "C Shift", rotationIndex: 2, slotIndex: 0, personnel: "Allen", startDate: "2027-01-02", endDate: "" },
  ];
  const changed = setKellySlotPerson(start, "C Shift", 2, 0, "Jorge", "2027-08-12", "b");
  assert.deepEqual(changed, [
    { ...start[0], endDate: "2027-08-11" },
    { id: "b", shiftType: "C Shift", rotationIndex: 2, slotIndex: 0, personnel: "Jorge", startDate: "2027-08-12", endDate: "" },
  ]);
  const corrected = setKellySlotPerson(changed, "C Shift", 2, 0, "Smith", "2027-08-12", "c");
  assert.deepEqual(
    corrected.map((entry) => entry.personnel),
    ["Allen", "Smith"],
    "an assignment that has not started is replaced",
  );
  assert.equal(setKellySlotPerson(start, "C Shift", 2, 0, "allen", "2027-03-01", "x"), start);
  const cleared = setKellySlotPerson(start, "C Shift", 2, 0, "", "2027-03-01", "x");
  assert.deepEqual(cleared, [{ ...start[0], endDate: "2027-02-28" }]);
  const beforePlanned = setKellySlotPerson(changed, "C Shift", 2, 0, "Lane", "2027-05-01", "d");
  assert.equal(beforePlanned.find((entry) => entry.id === "d")?.endDate, "2027-08-11");
});

test("a Kelly day trade swaps who is off on both days", () => {
  const trades = [
    {
      kind: "kelly",
      requesterName: "Jeremy Wichtner",
      counterpartName: "Dave Ritter",
      tradeDate: "2026-01-04",
      paybackRequired: true,
      paybackDate: "2026-01-10",
    },
  ];
  const first = applyKellyTradesToKellyList(["Jeremy Wichtner"], kellyTradeSwapsForDate(trades, "2026-01-04"));
  assert.deepEqual(first.names, ["Dave Ritter"]);
  assert.deepEqual(first.applied, [{ working: "Jeremy Wichtner", off: "Dave Ritter" }]);
  const second = applyKellyTradesToKellyList(["Dave Ritter"], kellyTradeSwapsForDate(trades, "2026-01-10"));
  assert.deepEqual(second.names, ["Jeremy Wichtner"]);
  const stale = applyKellyTradesToKellyList(["Sam Jones"], kellyTradeSwapsForDate(trades, "2026-01-04"));
  assert.deepEqual(stale.names, ["Sam Jones"]);
  assert.deepEqual(stale.applied, []);
  assert.deepEqual([...tradeNamesForDate(trades, "2026-01-10")].sort(), ["Dave Ritter", "Jeremy Wichtner"]);
  assert.equal(tradeNamesForDate(trades, "2026-01-05").size, 0);
});

test("hours trades without payback only mark the trade date", () => {
  const trades = [
    {
      kind: "hours",
      requesterName: "A Person",
      counterpartName: "B Person",
      tradeDate: "2026-02-01",
      paybackRequired: false,
      paybackDate: "2026-02-04",
    },
  ];
  assert.equal(tradeNamesForDate(trades, "2026-02-01").size, 2);
  assert.equal(tradeNamesForDate(trades, "2026-02-04").size, 0);
});
