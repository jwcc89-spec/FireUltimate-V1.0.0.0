import assert from "node:assert/strict";
import test from "node:test";
import type { EmsPayload, EmsRow } from "../api/ems";
import { missingRequired, missingSignatures, timeWarnings } from "./emsClinical";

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

test("signatures: a row with no status does not count", () => {
  const unsigned: EmsRow = { id: "x", "custom.signaturePreset": "Primary Provider" };
  assert.ok(missingSignatures({ "eOther.SignatureGroup": [unsigned] }).includes("Primary Provider signature"));
});

test("required vitals: each set lists its empty boxes, and UTO boxes are skipped", () => {
  const payload: EmsPayload = {
    "eVitals.VitalGroup": [{ id: "v1", "eVitals.01": "2026-12-14T13:05:00", "eVitals.06": "120", "eVitals.10": "80", "custom.utoVitals": ["pain"] }],
  };
  const vitals = missingRequired(payload, { requiredVitals: ["bp", "pulse", "resp", "pain"] }).filter((item) => item.groupId === "vitalSets");
  assert.equal(vitals.length, 1);
  assert.match(vitals[0].label, /^Vitals 13:05: Resp/);
  assert.doesNotMatch(vitals[0].label, /Pain|Blood Pressure|Pulse/);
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

test("time warnings: in-order times and blanks give no warning; Last Known Well after onset does", () => {
  assert.deepEqual(timeWarnings({ "eTimes.03": "2026-12-14T13:00:00", "eTimes.09": "2026-12-14T13:30:00" }), []);
  const warnings = timeWarnings({ "eSituation.01": "2026-12-14T12:00:00", "eSituation.18": "2026-12-14T12:30:00" });
  assert.deepEqual(
    warnings.map((warning) => warning.key),
    ["eSituation.18"],
  );
});
