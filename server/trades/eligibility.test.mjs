import assert from "node:assert/strict";
import test from "node:test";
import {
  hoursTradeFieldError,
  tradeRequestBlockReason,
  tradeRequestBlockReasonFromStored,
} from "./eligibility.mjs";

test("hoursTradeFieldError accepts a normal hours trade and explains bad fields", () => {
  const good = { tradeDate: "2027-01-05", startTime: "08:00", endTime: "10:00", fullShift: false, paybackRequired: false, paybackDate: "" };
  assert.equal(hoursTradeFieldError(good), "");
  assert.equal(hoursTradeFieldError({ ...good, tradeDate: "01/05/2027" }), "Enter your assigned date.");
  assert.match(hoursTradeFieldError({ ...good, endTime: "25:00" }), /24-hour/);
  assert.match(hoursTradeFieldError({ ...good, endTime: "08:00" }), /must differ/);
  // Whole-shift trades store the same start and end time on purpose.
  assert.equal(hoursTradeFieldError({ ...good, endTime: "08:00", fullShift: true }), "");
  assert.match(hoursTradeFieldError({ ...good, paybackRequired: true }), /Payback is required/);
  assert.equal(hoursTradeFieldError({ ...good, paybackRequired: true, paybackDate: "2027-01-06" }), "");
});

const shiftEntries = [{ shiftType: "8a-8p", startTime: "08:00", shiftDuration: 12 }];
const qualificationOrder = ["Paramedic", "EMT"];
const apparatus = [
  {
    label: "Ambulance",
    minimumPersonnel: 2,
    personnelRequirements: ["Paramedic", "EMT"],
  },
];
const personnel = [
  { name: "Joshua Wichtner", qualifications: ["Paramedic"] },
  { name: "Landon LeDuke", qualifications: ["EMT"] },
  { name: "Lance Keller", qualifications: ["EMT"] },
];

function day(assignments, slotSegments = {}) {
  return {
    assignments: { "8a-8p::2026-11-05": assignments },
    slotSegments: { "8a-8p::2026-11-05": slotSegments },
  };
}

function check(extra) {
  return tradeRequestBlockReason({
    requesterName: "Joshua Wichtner",
    counterpartName: "Landon LeDuke",
    tradeDate: "2026-11-05",
    startTime: "08:00",
    endTime: "10:00",
    personnel,
    qualificationOrder,
    apparatus,
    additionalFields: [],
    shiftEntries,
    assignments: {},
    slotSegments: {},
    ...extra,
  });
}

test("a free qualified person can cover the seat", () => {
  const schedule = day({ Ambulance: ["", "Joshua Wichtner"] });
  assert.equal(check(schedule), "");
});

test("touching hours do not count as already working", () => {
  const schedule = day(
    { Ambulance: ["", "Joshua Wichtner"] },
    {
      Ambulance: [
        [
          {
            personnelName: "Landon LeDuke",
            assigneeType: "personnel",
            source: "manual",
            startMinutes: 10 * 60,
            endMinutes: 12 * 60,
          },
        ],
        [],
      ],
    },
  );
  assert.equal(check(schedule), "");
});

test("overlapping apparatus time blocks the request", () => {
  const schedule = day({ Ambulance: ["Landon LeDuke", "Joshua Wichtner"] });
  assert.equal(
    check(schedule),
    "Landon LeDuke already assigned to Ambulance. Remove or segment assignments so times do not overlap.",
  );
});

test("a split that misses the requested hours does not block", () => {
  const schedule = day(
    { Ambulance: ["", "Joshua Wichtner"] },
    {
      Engine: [
        [
          {
            personnelName: "Landon LeDuke",
            assigneeType: "personnel",
            source: "manual",
            startMinutes: 12 * 60,
            endMinutes: 20 * 60,
          },
        ],
      ],
    },
  );
  assert.equal(check(schedule), "");
});

test("Injury, Vacation, Sick, and Kelly Day block even when the person is otherwise free", () => {
  const labels = [
    ["support-injured", "Landon LeDuke is on Injury. Remove them from Injury before scheduling them on apparatus."],
    ["support-vacation", "Landon LeDuke is on Vacation. Remove them from Vacation before scheduling them on apparatus."],
    ["support-sick", "Landon LeDuke is on Sick. Remove them from Sick before scheduling them on apparatus."],
    ["support-kelly-day", "Landon LeDuke is on Kelly Day. Remove them from Kelly Day before scheduling them on apparatus."],
  ];
  for (const [unitId, message] of labels) {
    const schedule = day({
      Ambulance: ["", "Joshua Wichtner"],
      [unitId]: ["Landon LeDuke"],
    });
    assert.equal(check(schedule), message);
  }
});

test("Comp Time blocks a trade for either person on that date", () => {
  const comp = (name) => ({
    "support-kelly-day": [
      [
        {
          personnelName: name,
          assigneeType: "personnel",
          source: "comp_time",
          startMinutes: 8 * 60,
          endMinutes: 20 * 60,
        },
      ],
    ],
  });
  const schedule = day({ Ambulance: ["", "Joshua Wichtner"], "support-kelly-day": ["Landon LeDuke"] }, comp("Landon LeDuke"));
  assert.equal(check(schedule), "Landon LeDuke has Comp Time on 2026-11-05. A Comp Time day cannot be traded.");
  const requesterOnCt = day({ Ambulance: ["", "Joshua Wichtner"], "support-kelly-day": ["Joshua Wichtner"] }, comp("Joshua Wichtner"));
  assert.equal(check(requesterOnCt), "Joshua Wichtner has Comp Time on 2026-11-05. A Comp Time day cannot be traded.");
  assert.equal(check(day({ Ambulance: ["", "Joshua Wichtner"] }, comp("Lance Keller"))), "");
});

test("Chief on Call does not block a trade", () => {
  const schedule = day({
    Ambulance: ["", "Joshua Wichtner"],
    "support-chief-on-call": ["Landon LeDuke"],
  });
  assert.equal(check(schedule), "");
});

test("a lower qualification cannot take a higher seat", () => {
  const schedule = day({ Ambulance: ["Joshua Wichtner", ""] });
  assert.equal(
    check(schedule),
    "Cannot assign Landon LeDuke: does not meet required qualification for that segmented slot.",
  );
});

test("a paramedic in the lower seat can move up so an EMT can cover the trade", () => {
  const schedule = day({ Ambulance: ["Joshua Wichtner", "Lance Keller"] });
  assert.equal(
    check({
      ...schedule,
      counterpartName: "Kenny Baier",
      personnel: [
        { name: "Joshua Wichtner", qualifications: ["Paramedic"] },
        { name: "Lance Keller", qualifications: ["Paramedic"] },
        { name: "Kenny Baier", qualifications: ["EMT"] },
      ],
    }),
    "",
  );
});

test("an EMT cannot take the paramedic seat when the lower seat is also an EMT", () => {
  const schedule = day({ Ambulance: ["Joshua Wichtner", "Lance Keller"] });
  assert.equal(
    check({
      ...schedule,
      counterpartName: "Kenny Baier",
      personnel: [
        { name: "Joshua Wichtner", qualifications: ["Paramedic"] },
        { name: "Lance Keller", qualifications: ["EMT"] },
        { name: "Kenny Baier", qualifications: ["EMT"] },
      ],
    }),
    "Cannot assign Kenny Baier: does not meet required qualification for that segmented slot.",
  );
});

test("the person moving up must cover the whole traded time", () => {
  const schedule = day(
    { Ambulance: ["Joshua Wichtner", ""] },
    {
      Ambulance: [
        [],
        [
          {
            personnelName: "Lance Keller",
            assigneeType: "personnel",
            source: "manual",
            startMinutes: 8 * 60,
            endMinutes: 9 * 60,
          },
        ],
      ],
    },
  );
  const crew = {
    ...schedule,
    counterpartName: "Kenny Baier",
    personnel: [
      { name: "Joshua Wichtner", qualifications: ["Paramedic"] },
      { name: "Lance Keller", qualifications: ["Paramedic"] },
      { name: "Kenny Baier", qualifications: ["EMT"] },
    ],
  };
  assert.equal(
    check(crew),
    "Cannot assign Kenny Baier: does not meet required qualification for that segmented slot.",
  );
  schedule.slotSegments["8a-8p::2026-11-05"].Ambulance[1][0].endMinutes = 10 * 60;
  assert.equal(check(crew), "");
});

test("a higher qualification can take a lower seat", () => {
  const schedule = day({ Ambulance: ["", "Joshua Wichtner"] });
  assert.equal(
    check({
      ...schedule,
      personnel: [
        { name: "Joshua Wichtner", qualifications: ["EMT"] },
        { name: "Landon LeDuke", qualifications: ["Paramedic"] },
      ],
    }),
    "",
  );
});

test("a seat with no requirement does not check qualifications", () => {
  const schedule = day({ Ambulance: ["Joshua Wichtner"] });
  assert.equal(
    check({
      ...schedule,
      apparatus: [{ label: "Ambulance", minimumPersonnel: 1, personnelRequirements: [""] }],
      personnel: [
        { name: "Joshua Wichtner", qualifications: [] },
        { name: "Landon LeDuke", qualifications: [] },
      ],
    }),
    "",
  );
});

test("no scheduled seat still blocks leave and overlap, and allows a free person", () => {
  assert.equal(check({}), "");
  assert.equal(
    check({ assignments: { "8a-8p::2026-11-05": { "support-injured": ["Landon LeDuke"] } } }),
    "Landon LeDuke is on Injury. Remove them from Injury before scheduling them on apparatus.",
  );
});

test("stored department payload and schedule rows use the same rules", () => {
  const reason = tradeRequestBlockReasonFromStored({
    requesterName: "Joshua Wichtner",
    counterpartName: "Landon LeDuke",
    tradeDate: "2026-11-05",
    startTime: "08:00",
    endTime: "10:00",
    payload: {
      personnelQualifications: qualificationOrder,
      schedulerPersonnelRecords: personnel,
      schedulerApparatusRecords: [
        { apparatus: "Ambulance", minimumPersonnel: 2, maximumPersonnel: 2, personnelRequirements: ["Paramedic", "EMT"] },
      ],
      shiftInformationEntries: shiftEntries,
      additionalFields: [{ id: "support-injured", fieldName: "Injury" }],
    },
    rows: [
      {
        shiftType: "8a-8p",
        dateKey: "2026-11-05",
        assignmentsJson: {
          assignments: { Ambulance: ["", "Joshua Wichtner"], "support-injured": ["Landon LeDuke"] },
          slotSegments: {},
        },
      },
    ],
  });
  assert.equal(
    reason,
    "Landon LeDuke is on Injury. Remove them from Injury before scheduling them on apparatus.",
  );
});
