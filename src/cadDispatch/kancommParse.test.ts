import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  KANCOMM_FIXTURE_DUPLICATE,
  KANCOMM_FIXTURE_INTERSECTION,
  KANCOMM_FIXTURE_JAMMED,
  KANCOMM_FIXTURE_MENTAL_CASE,
  KANCOMM_FIXTURE_SPACED,
  KANCOMM_FIXTURE_SUBTYPE,
  KANCOMM_FIXTURE_WITH_NOTES,
} from "./kancommFixtures.ts";
import {
  kancommIncidentNumberFromCad,
  kancommIncidentTypeFromAlarm,
  parseKancommDispatch,
} from "./kancommParse.ts";

describe("kancommIncidentNumberFromCad", () => {
  it("maps YYYY-######## to yy-########", () => {
    assert.equal(kancommIncidentNumberFromCad("2026-00007418"), "26-00007418");
  });

  it("rejects bad shapes", () => {
    assert.equal(kancommIncidentNumberFromCad("26-00007418"), "");
    assert.equal(kancommIncidentNumberFromCad("2026-7418"), "");
  });
});

describe("kancommIncidentTypeFromAlarm", () => {
  it("treats FIRE as Fire", () => {
    assert.equal(kancommIncidentTypeFromAlarm("FIRE"), "FIRE");
  });
});

describe("parseKancommDispatch", () => {
  it("parses jammed and spaced bodies the same", () => {
    const jammed = parseKancommDispatch(KANCOMM_FIXTURE_JAMMED);
    const spaced = parseKancommDispatch(KANCOMM_FIXTURE_SPACED);
    const duplicate = parseKancommDispatch(KANCOMM_FIXTURE_DUPLICATE);
    assert.equal(jammed.ok, true);
    assert.equal(spaced.ok, true);
    assert.equal(duplicate.ok, true);
    if (!jammed.ok || !spaced.ok || !duplicate.ok) return;
    assert.equal(jammed.dispatchNumber, "2026-00007418");
    assert.equal(jammed.incidentNumber, "26-00007418");
    assert.equal(jammed.incidentType, "ALARM:FIRE");
    assert.equal(jammed.address, "1991 E MAPLE ST, Kankakee");
    assert.equal(jammed.occupancy, "EDISON SCHOOL");
    assert.equal(jammed.receivedAt, "2026-12-07 04:12:32");
    assert.equal(jammed.callSign, "KB211");
    assert.deepEqual(
      {
        dispatchNumber: spaced.dispatchNumber,
        incidentNumber: spaced.incidentNumber,
        incidentType: spaced.incidentType,
        address: spaced.address,
        occupancy: spaced.occupancy,
        receivedAt: spaced.receivedAt,
        callSign: spaced.callSign,
      },
      {
        dispatchNumber: jammed.dispatchNumber,
        incidentNumber: jammed.incidentNumber,
        incidentType: jammed.incidentType,
        address: jammed.address,
        occupancy: jammed.occupancy,
        receivedAt: jammed.receivedAt,
        callSign: jammed.callSign,
      },
    );
    assert.equal(duplicate.dispatchNumber, jammed.dispatchNumber);
  });

  it("rejects the wrong agency call sign", () => {
    const result = parseKancommDispatch(KANCOMM_FIXTURE_SPACED, { callSign: "OTHER1" });
    assert.equal(result.ok, false);
  });

  it("parses bodies with dispatcher notes between address and CAD bracket", () => {
    const parsed = parseKancommDispatch(KANCOMM_FIXTURE_WITH_NOTES);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.dispatchNumber, "2026-00007426");
    assert.equal(parsed.incidentNumber, "26-00007426");
    assert.equal(parsed.incidentType, "ALARM:FIRE");
    assert.equal(parsed.address, "901 N GREENWOOD AVE, Kankakee");
    assert.equal(parsed.occupancy, "SHERWIN WILLIAMS KANK");
    assert.equal(parsed.receivedAt, "2026-12-07 11:54:43");
    assert.equal(parsed.callSign, "KB211");
    assert.equal(
      parsed.notes,
      "11:55:14 mfollowell - zone 993 general\n11:55:44 mfollowell - kh: 8155074944\n11:55:53 mfollowell - no contact made",
    );
  });
});

describe("parseKancommDispatch alarm subtype", () => {
  for (const [label, text] of [
    ["without ALARM:", KANCOMM_FIXTURE_SUBTYPE],
    ["with ALARM:", `ALARM:${KANCOMM_FIXTURE_SUBTYPE}`],
  ] as const) {
    it(`parses FIRE:STRUCTURE ${label}`, () => {
      const r = parseKancommDispatch(text);
      assert.equal(r.ok, true);
      if (!r.ok) return;
      assert.equal(r.incidentNumber, "26-00007430");
      assert.equal(r.incidentType, label === "with ALARM:" ? "ALARM:FIRE:STRUCTURE" : "FIRE:STRUCTURE");
      assert.equal(r.address, "751 N 5TH AVE 6, Kankakee");
      assert.equal(r.occupancy, "6");
      assert.equal(r.receivedAt, "2026-12-07 21:42:53");
    });
  }
});

describe("kancommIncidentTypeFromAlarm subtype", () => {
  it("keeps the email code as-is (uppercased)", () => {
    assert.equal(kancommIncidentTypeFromAlarm("FIRE:VEHICLE"), "FIRE:VEHICLE");
    assert.equal(kancommIncidentTypeFromAlarm("ALARM:STILL"), "ALARM:STILL");
    assert.equal(kancommIncidentTypeFromAlarm("mental case"), "MENTAL CASE");
  });
});

describe("parseKancommDispatch multi-word code and multi-bracket line", () => {
  it("parses MENTAL CASE when KB211 is not the first bracket", () => {
    const r = parseKancommDispatch(KANCOMM_FIXTURE_MENTAL_CASE);
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.dispatchNumber, "2026-00007445");
    assert.equal(r.incidentNumber, "26-00007445");
    assert.equal(r.incidentType, "MENTAL CASE");
    assert.equal(r.address, "155 W MERTENS ST 224, Kankakee");
    assert.equal(r.occupancy, "224 KANKAKEE KOMMONS");
    assert.equal(r.receivedAt, "2026-12-08 19:03:14");
    assert.equal(r.callSign, "KB211");
  });
});

describe("parseKancommDispatch intersection address", () => {
  it("parses BATTERY with no house number", () => {
    const r = parseKancommDispatch(KANCOMM_FIXTURE_INTERSECTION);
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.dispatchNumber, "2026-00007444");
    assert.equal(r.incidentNumber, "26-00007444");
    assert.equal(r.incidentType, "BATTERY");
    assert.equal(r.address, "E COURT ST @ N WILDWOOD AVE, Kankakee");
    assert.equal(r.occupancy, "");
    assert.equal(r.receivedAt, "2026-12-08 18:07:51");
    assert.equal(r.callSign, "KB211");
  });
});
