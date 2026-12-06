import assert from "node:assert/strict";
import test from "node:test";
import { isKellyDayForPerson, isKellyRotationDay as serverIsKellyRotationDay } from "./kellyDays.mjs";
import {
  applyKellyTradesToKellyList,
  isKellyRotationDay as clientIsKellyRotationDay,
  kellyDaysForPerson,
  kellyTradeSwapsForDate,
  tradeNamesForDate,
} from "../../src/kellyDays.ts";

const everyThird = { shiftType: "A", startTime: "07:00", recurrence: "Every 3 Days" };
const weekdays = {
  shiftType: "Days",
  startTime: "07:00",
  recurrence: "Custom",
  recurrenceCustomMode: "weekdays",
  recurrenceWeekdays: [1, 2, 3, 4, 5],
};

test("server and client agree on Kelly days", () => {
  const rotations = [
    { personnel: "Jeremy Wichtner", repeatsEveryValue: 7, repeatsEveryUnit: "Shifts", startsOn: "2026-01-04" },
    { personnel: "Dave Ritter", repeatsEveryValue: 10, repeatsEveryUnit: "Days", startsOn: "2026-01-02" },
    { personnel: "Sam Jones", repeatsEveryValue: 3, repeatsEveryUnit: "Shifts", startsOn: "2026-01-05" },
  ];
  for (const shiftEntry of [everyThird, weekdays]) {
    for (const rotation of rotations) {
      for (let offset = 0; offset < 120; offset += 1) {
        const day = new Date(2026, 0, 1 + offset);
        assert.equal(
          serverIsKellyRotationDay(rotation, shiftEntry, day),
          clientIsKellyRotationDay(rotation, shiftEntry, day),
          `${rotation.personnel} ${shiftEntry.shiftType} ${day.toDateString()}`,
        );
      }
    }
  }
});

test("Kelly days every 7 shifts on an every-3-days shift fall 21 days apart", () => {
  const rotations = [
    { personnel: "Jeremy Wichtner", repeatsEveryValue: 7, repeatsEveryUnit: "Shifts", startsOn: "2026-01-04" },
  ];
  const days = kellyDaysForPerson(rotations, "Jeremy Wichtner", everyThird, new Date(2026, 0, 1), 60);
  assert.deepEqual(days, ["2026-01-04", "2026-01-25", "2026-02-15"]);
  const payload = { kellyRotations: rotations, shiftInformationEntries: [everyThird] };
  assert.equal(isKellyDayForPerson(payload, "Jeremy Wichtner", "A", "2026-01-25"), true);
  assert.equal(isKellyDayForPerson(payload, "Jeremy Wichtner", "A", "2026-01-26"), false);
  assert.equal(isKellyDayForPerson(payload, "Dave Ritter", "A", "2026-01-25"), false);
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
