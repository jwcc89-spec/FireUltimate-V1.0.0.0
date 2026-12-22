import assert from "node:assert/strict";
import test from "node:test";
import type { EmsPayload, EmsRow } from "../api/ems";
import {
  effectiveRequiredVitals,
  isInfantPatient,
  homeMedsComplete,
  missingRequired,
  otherSymptomsComplete,
  missingSignatures,
  missingVitalFields,
  signatureNameSeed,
  splitCrewName,
  requiredVitalFields,
  timelineOf,
  timeWarnings,
} from "./emsClinical";

const signed = (preset: string): EmsRow => ({
  id: preset,
  "custom.signaturePreset": preset,
  "eOther.15": "4515031",
  "eOther.18": "data:image/png;base64,AAAA",
  "eOther.20": "Smith",
  "eOther.21": "Pat",
});

test("signatures: both providers are always needed", () => {
  assert.deepEqual(missingSignatures({}), ["Primary Provider signature", "Secondary Provider signature"]);
  const payload: EmsPayload = { "eOther.SignatureGroup": [signed("Primary Provider"), signed("Secondary Provider")] };
  assert.deepEqual(missingSignatures(payload), []);
});

test("signatures: a witness stands in for the second provider on a refusal", () => {
  const payload: EmsPayload = {
    "eDisposition.27": "4227001",
    "eDisposition.30": "4230009",
    "eOther.SignatureGroup": [signed("Primary Provider"), signed("Witness"), signed("Refusal (Patient)")],
  };
  assert.deepEqual(missingSignatures(payload), []);
});

test("signatures: patient contact and transport add the patient and receiving staff", () => {
  const payload: EmsPayload = {
    "eDisposition.27": "4227001",
    "eDisposition.30": "4230001",
    "eOther.SignatureGroup": [signed("Primary Provider"), signed("Secondary Provider")],
  };
  assert.deepEqual(missingSignatures(payload), ["Patient, Patient Representative or Refusal signature", "Receiving Facility Staff signature"]);
});

test("signature names: primary caregiver and pilot fill from crew roles", () => {
  assert.deepEqual(splitCrewName("Jane Q Public"), { first: "Jane", last: "Q Public" });
  const payload: EmsPayload = {
    "ePatient.02": "Patient",
    "ePatient.03": "Pat",
    "eCrew.CrewGroup": [
      { id: "c1", "eCrew.01": "Alex Pilot", "eCrew.03": ["2403001"] },
      { id: "c2", "eCrew.01": "Blair Caregiver", "eCrew.03": ["2403011", "2403013"] },
    ],
  };
  assert.deepEqual(signatureNameSeed(payload, "Primary Provider"), { first: "Blair", last: "Caregiver" });
  assert.deepEqual(signatureNameSeed(payload, "Secondary Provider"), { first: "Alex", last: "Pilot" });
  assert.deepEqual(signatureNameSeed(payload, "Patient"), { first: "Pat", last: "Patient" });
});

test("current medications are required when patient contact is made", () => {
  const contact: EmsPayload = { "eDisposition.27": "4227001" };
  const listed = missingRequired(contact).map((item) => item.label);
  assert.ok(listed.includes("Current Medications (list a medication with RxNorm, or None Reported)"));
  assert.equal(homeMedsComplete(contact), false);
  assert.equal(
    homeMedsComplete({
      ...contact,
      "eHistory.CurrentMedsGroup": [{ id: "m1", "eHistory.12": "8801015", "custom.medicationName": "None Reported" }],
    }),
    true,
  );
  assert.equal(
    homeMedsComplete({
      ...contact,
      "eHistory.CurrentMedsGroup": [{ id: "m1", "eHistory.12": "313002", "custom.medicationName": "Aspirin" }],
    }),
    true,
  );
  const noContact = missingRequired({ "eDisposition.27": "4227005" }).map((item) => item.label);
  assert.equal(noContact.includes("Current Medications (list a medication with RxNorm, or None Reported)"), false);
});

test("assessed-absent symptoms count as Other Associated Symptoms", () => {
  assert.equal(otherSymptomsComplete({}), false);
  assert.equal(otherSymptomsComplete({ "custom.symptomsNotPresent": ["R07.9"] }), true);
  const missing = missingRequired({ "custom.symptomsNotPresent": ["R07.9"] }).map((item) => item.label);
  assert.equal(missing.includes("Other Associated Symptoms"), false);
});

test("admin-only billing fields do not count as missing when skipped for Lock", () => {
  const payload: EmsPayload = {};
  const listed = missingRequired(payload).map((item) => item.label);
  assert.ok(listed.includes("Primary Method of Payment"));
  assert.ok(listed.includes("CMS Service Level"));
  const skipped = missingRequired(payload, { skip: new Set(["ePayment.01", "ePayment.50"]) }).map((item) => item.label);
  assert.equal(skipped.includes("Primary Method of Payment"), false);
  assert.equal(skipped.includes("CMS Service Level"), false);
});

test("signatures: a row with no status does not count", () => {
  const unsigned: EmsRow = { id: "x", "custom.signaturePreset": "Primary Provider" };
  assert.ok(missingSignatures({ "eOther.SignatureGroup": [unsigned] }).includes("Primary Provider signature"));
});

test("required vitals: each set lists its empty fields, and UTO boxes are skipped", () => {
  const payload: EmsPayload = {
    "eVitals.VitalGroup": [
      {
        id: "v1",
        "eVitals.01": "2026-12-14T13:05:00",
        "eVitals.06": "120",
        "eVitals.07": "80",
        "eVitals.08": "3308007",
        "eVitals.10": "80",
        "eVitals.13": "3313003",
        "custom.pulseStrength": "Strong",
        "eVitals.11": "3311011",
        "custom.utoVitals": ["pain"],
      },
    ],
  };
  const vitals = missingRequired(payload, { requiredVitals: ["bp", "pulse", "resp", "pain"] }).filter((item) => item.groupId === "vitalSets");
  assert.equal(vitals.length, 1);
  assert.match(vitals[0].label, /^Vitals 13:05: Respiration \(/);
  assert.doesNotMatch(vitals[0].label, /Pain|Blood Pressure|Pulse/);
});

test("effectiveRequiredVitals adds ECG when the required-when rule matches", () => {
  const always = ["bp", "pulse"];
  const when = { ecg: { key: "eSituation.11", values: ["Chest Pain"] } };
  assert.deepEqual(
    effectiveRequiredVitals(always, when, (key) => (key === "eSituation.11" ? ["Chest Pain"] : [])).sort(),
    ["bp", "ecg", "pulse"],
  );
  assert.deepEqual(
    effectiveRequiredVitals(always, when, () => []).sort(),
    ["bp", "pulse"],
  );
});

test("required vitals: Palpated BP skips Diastolic; infant needs APGAR", () => {
  const palpated: EmsRow = { id: "v1", "eVitals.08": "3308009" };
  assert.deepEqual(
    requiredVitalFields("bp", palpated).map((field) => field.label),
    ["Systolic", "Method"],
  );
  const cuff: EmsRow = { id: "v1", "eVitals.08": "3308007" };
  assert.ok(requiredVitalFields("bp", cuff).some((field) => field.key === "eVitals.07"));
  const infant = { "ePatient.15": "6", "ePatient.16": "2516007" };
  assert.equal(isInfantPatient(infant), true);
  assert.ok(missingVitalFields({ id: "v1" }, "scoring", infant).includes("APGAR"));
  assert.ok(missingVitalFields({ id: "v1" }, "scoring", infant).includes("Pediatric Trauma"));
});

test("time warnings: a time before the one ahead of it is flagged", () => {
  const warnings = timeWarnings({
    "eTimes.03": "2026-12-14T13:00:00",
    "eTimes.05": "2026-12-14T13:02:00",
    "eTimes.06": "2026-12-14T12:59:00",
    "eTimes.07": "2026-12-14T13:10:00",
  });
  assert.deepEqual(
    warnings.map((warning) => warning.key),
    ["eTimes.06"],
  );
  assert.match(warnings[0].message, /On Scene \(12:59 on 12\/14\) is before En Route \(13:02 on 12\/14\)/);
});

test("timeline: PTA vitals show just before At Patient with a PTA clock label", () => {
  const events = timelineOf({
    "eTimes.06": "2026-12-14T13:00:00",
    "eTimes.07": "2026-12-14T13:10:00",
    "eVitals.VitalGroup": [{ id: "v1", "eVitals.02": "9923003", "eVitals.06": "120", "eVitals.10": "80" }],
  });
  const kinds = events.map((event) => `${event.clockLabel ?? event.time.slice(11, 16)}:${event.kind}`);
  assert.deepEqual(kinds, ["13:00:Time", "PTA:Vitals", "13:10:Time"]);
  assert.match(events[1].text, /^PTA ·/);
});

test("time warnings: in-order times and blanks give no warning; Last Known Well after onset does", () => {
  assert.deepEqual(timeWarnings({ "eTimes.03": "2026-12-14T13:00:00", "eTimes.09": "2026-12-14T13:30:00" }), []);
  const warnings = timeWarnings({ "eSituation.01": "2026-12-14T12:00:00", "eSituation.18": "2026-12-14T12:30:00" });
  assert.deepEqual(
    warnings.map((warning) => warning.key),
    ["eSituation.18"],
  );
});
