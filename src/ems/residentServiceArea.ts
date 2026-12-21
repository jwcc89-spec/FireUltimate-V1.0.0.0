/** Resident Within EMS Service Area (ePayment.08) from the patient home ZIP and the admin ZIP list (Stage 13.12). */

export const RESIDENT_WITHIN_SERVICE_AREA = "2608001";
export const NOT_RESIDENT_WITHIN_SERVICE_AREA = "2608003";

/** First 5 digits of a US ZIP, or "" when the value is not a ZIP. */
export function normalizeZip5(value: unknown): string {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits.length >= 5 ? digits.slice(0, 5) : "";
}

/** Clean an admin list of resident ZIPs: 5-digit values only, unique, capped. */
export function cleanResidentZipCodes(raw: unknown, limit = 200): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of raw.slice(0, limit * 2)) {
    const zip = normalizeZip5(entry);
    if (!zip || seen.has(zip)) continue;
    seen.add(zip);
    out.push(zip);
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Returns the ePayment.08 code for a patient home ZIP, or undefined when the department has no ZIP list
 * (so the chart leaves the field alone).
 */
export function residentServiceAreaCode(patientHomeZip: unknown, residentZipCodes: unknown): string | undefined {
  const zips = cleanResidentZipCodes(residentZipCodes);
  if (zips.length === 0) return undefined;
  const home = normalizeZip5(patientHomeZip);
  if (!home) return NOT_RESIDENT_WITHIN_SERVICE_AREA;
  return zips.includes(home) ? RESIDENT_WITHIN_SERVICE_AREA : NOT_RESIDENT_WITHIN_SERVICE_AREA;
}

/** Merge ePayment.08 into a payload when the ZIP list can decide. Does not clear a value when the list is empty. */
export function applyResidentServiceArea<T extends Record<string, unknown>>(payload: T, residentZipCodes: unknown): T {
  const code = residentServiceAreaCode(payload["ePatient.09"], residentZipCodes);
  if (!code) return payload;
  if (payload["ePayment.08"] === code) return payload;
  return { ...payload, "ePayment.08": code };
}
