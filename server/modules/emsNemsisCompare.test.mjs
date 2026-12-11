import test from "node:test";
import assert from "node:assert/strict";
import { compareNemsisXml } from "./emsNemsisCompare.mjs";

const SAMPLE_EMS = `<?xml version="1.0" encoding="UTF-8"?>
<EMSDataSet xmlns="http://www.nemsis.org" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <Header>
    <DemographicGroup>
      <dAgency.01>11261</dAgency.01>
    </DemographicGroup>
    <PatientCareReport UUID="11111111-1111-4111-8111-111111111111">
      <eRecord>
        <eRecord.01>EXPECTED-ID</eRecord.01>
        <eRecord.SoftwareApplicationGroup>
          <eRecord.02>NEMSIS TAC</eRecord.02>
          <eRecord.03>Compliance Testing</eRecord.03>
          <eRecord.04>3.5.1</eRecord.04>
        </eRecord.SoftwareApplicationGroup>
      </eRecord>
      <eResponse>
        <eResponse.03>351-25844</eResponse.03>
        <eResponse.14>M-12</eResponse.14>
      </eResponse>
      <eDispatch>
        <eDispatch.01>2301071</eDispatch.01>
        <eDispatch.02 xsi:nil="true" NV="7701001"/>
      </eDispatch>
    </PatientCareReport>
  </Header>
</EMSDataSet>`;

test("compareNemsisXml ignores UUID, eRecord software/report IDs, and schemaLocation", () => {
  const actual = SAMPLE_EMS
    .replace("11111111-1111-4111-8111-111111111111", "99999999-9999-4999-8999-999999999999")
    .replace("EXPECTED-ID", "OUR-REPORT-999")
    .replace("NEMSIS TAC", "Fire Ultimate HQ")
    .replace("Compliance Testing", "FireUltimate")
    .replace("3.5.1", "1.0.0");

  const result = compareNemsisXml(SAMPLE_EMS, actual);
  assert.equal(result.match, true);
  assert.equal(result.missing.length, 0);
  assert.equal(result.mismatch.length, 0);
  assert.equal(result.extra.length, 0);
});

test("compareNemsisXml reports missing, extra, and mismatched values and attributes", () => {
  const actual = SAMPLE_EMS
    .replace("<eResponse.14>M-12</eResponse.14>", "<eResponse.14>M-99</eResponse.14><eResponse.16>Extra Station</eResponse.16>")
    .replace('NV="7701001"', 'NV="7701003"')
    .replace("<eResponse.03>351-25844</eResponse.03>", "");

  const result = compareNemsisXml(SAMPLE_EMS, actual);
  assert.equal(result.match, false);
  assert.equal(result.missing.length, 1);
  assert.match(result.missing[0].path, /eResponse\.03$/);
  assert.equal(result.extra.length, 1);
  assert.match(result.extra[0].path, /eResponse\.16$/);
  assert.equal(result.mismatch.length, 2);
});

test("compareNemsisXml ignores [Your ...] placeholders in expected XML", () => {
  const expected = `<DEMDataSet><DemographicReport timeStamp="2025-01-01T00:00:00Z"><dAgency><dAgency.03>[Your Agency Name]</dAgency.03></dAgency></DemographicReport></DEMDataSet>`;
  const actual = `<DEMDataSet><DemographicReport timeStamp="2026-12-11T12:00:00Z"><dAgency><dAgency.03>East Coast Ambulance Service</dAgency.03></dAgency></DemographicReport></DEMDataSet>`;
  const result = compareNemsisXml(expected, actual);
  assert.equal(result.match, true);
});
