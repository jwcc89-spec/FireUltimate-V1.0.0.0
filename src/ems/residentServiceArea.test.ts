import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  NOT_RESIDENT_WITHIN_SERVICE_AREA,
  RESIDENT_WITHIN_SERVICE_AREA,
  applyResidentServiceArea,
  cleanResidentZipCodes,
  normalizeZip5,
  residentServiceAreaCode,
} from "./residentServiceArea";

describe("residentServiceArea", () => {
  it("normalizes ZIP+4 and junk to five digits", () => {
    assert.equal(normalizeZip5("60901-1234"), "60901");
    assert.equal(normalizeZip5(" 60901 "), "60901");
    assert.equal(normalizeZip5("abc"), "");
  });

  it("cleans and dedupes the admin ZIP list", () => {
    assert.deepEqual(cleanResidentZipCodes(["60901", "60901-9999", "bad", "60902", 60901]), ["60901", "60902"]);
  });

  it("leaves ePayment.08 alone when there is no ZIP list", () => {
    assert.equal(residentServiceAreaCode("60901", []), undefined);
    assert.deepEqual(applyResidentServiceArea({ "ePatient.09": "60901", "ePayment.08": "2608003" }, []), {
      "ePatient.09": "60901",
      "ePayment.08": "2608003",
    });
  });

  it("marks resident and not-resident from the patient home ZIP", () => {
    assert.equal(residentServiceAreaCode("60901", ["60901", "60914"]), RESIDENT_WITHIN_SERVICE_AREA);
    assert.equal(residentServiceAreaCode("60914-0001", ["60901", "60914"]), RESIDENT_WITHIN_SERVICE_AREA);
    assert.equal(residentServiceAreaCode("60601", ["60901"]), NOT_RESIDENT_WITHIN_SERVICE_AREA);
    assert.equal(residentServiceAreaCode("", ["60901"]), NOT_RESIDENT_WITHIN_SERVICE_AREA);
  });

  it("writes ePayment.08 onto the payload", () => {
    assert.deepEqual(applyResidentServiceArea({ "ePatient.09": "60901" }, ["60901"]), {
      "ePatient.09": "60901",
      "ePayment.08": RESIDENT_WITHIN_SERVICE_AREA,
    });
  });
});
