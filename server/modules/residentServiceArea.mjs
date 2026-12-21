/** Resident Within EMS Service Area (ePayment.08) from the patient home ZIP and the admin ZIP list (Stage 13.12). */

export const RESIDENT_WITHIN_SERVICE_AREA = "2608001";
export const NOT_RESIDENT_WITHIN_SERVICE_AREA = "2608003";

export function normalizeZip5(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits.length >= 5 ? digits.slice(0, 5) : "";
}

export function cleanResidentZipCodes(raw, limit = 200) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const entry of raw.slice(0, limit * 2)) {
    const zip = normalizeZip5(entry);
    if (!zip || seen.has(zip)) continue;
    seen.add(zip);
    out.push(zip);
    if (out.length >= limit) break;
  }
  return out;
}

export function residentServiceAreaCode(patientHomeZip, residentZipCodes) {
  const zips = cleanResidentZipCodes(residentZipCodes);
  if (zips.length === 0) return undefined;
  const home = normalizeZip5(patientHomeZip);
  if (!home) return NOT_RESIDENT_WITHIN_SERVICE_AREA;
  return zips.includes(home) ? RESIDENT_WITHIN_SERVICE_AREA : NOT_RESIDENT_WITHIN_SERVICE_AREA;
}

export function applyResidentServiceArea(payload, residentZipCodes) {
  if (!payload || typeof payload !== "object") return payload;
  const code = residentServiceAreaCode(payload["ePatient.09"], residentZipCodes);
  if (!code) return payload;
  if (payload["ePayment.08"] === code) return payload;
  return { ...payload, "ePayment.08": code };
}
