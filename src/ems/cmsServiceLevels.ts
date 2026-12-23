/**
 * Medicare ground ambulance service levels (42 CFR 414.605, as amended 2024-12-09), for plan step 15.4.
 * Draft for the operator or a biller to confirm before the chart suggests a level.
 */
import type { EmsListItem } from "../api/ems";

export interface CmsLevel {
  /** ePayment.50 code. */
  code: string;
  name: string;
  hcpcs: string;
  rule: string;
}

export const CMS_LEVELS: CmsLevel[] = [
  {
    code: "2650007",
    name: "BLS",
    hcpcs: "A0428",
    rule: "Transport with BLS care only (no ALS assessment or ALS intervention), not an emergency response.",
  },
  {
    code: "2650009",
    name: "BLS, Emergency",
    hcpcs: "A0429",
    rule: "BLS transport after an emergency response: the unit responded immediately to a 911 call (or the local equivalent).",
  },
  {
    code: "2650001",
    name: "ALS, Level 1",
    hcpcs: "A0426",
    rule: "Transport with an ALS assessment by ALS personnel or at least one ALS intervention, not an emergency response.",
  },
  {
    code: "2650003",
    name: "ALS, Level 1 Emergency",
    hcpcs: "A0427",
    rule: "ALS1 after an emergency response. An ALS assessment counts only when the dispatch information called for an ALS crew.",
  },
  {
    code: "2650005",
    name: "ALS, Level 2",
    hcpcs: "A0433",
    rule:
      "Transport plus either (a) at least three IV push/bolus or continuous-infusion medication administrations, not counting crystalloid, hypotonic, isotonic or hypertonic solutions (dextrose, normal saline, Ringer's lactate), or (b) at least one ALS2 procedure (list below).",
  },
  {
    code: "2650015",
    name: "Specialty Care Transport",
    hcpcs: "A0434",
    rule: "Interfacility transport of a critically ill or injured patient needing care beyond paramedic scope (nurse, respiratory, critical care paramedic).",
  },
  {
    code: "2650013",
    name: "Paramedic Intercept",
    hcpcs: "A0432",
    rule: "Paramedic services from an agency that does not do the transport, only where 42 CFR 410.40(d) allows (rare; mainly rural New York).",
  },
];

export const ALS2_PROCEDURES = [
  "Manual defibrillation or cardioversion (an AED shock does not count)",
  "Endotracheal intubation",
  "Central venous line",
  "Cardiac pacing",
  "Chest decompression",
  "Surgical airway",
  "Intraosseous (IO) line",
  "Prehospital blood transfusion (whole blood, packed red cells, plasma, or a combination) — added 2024",
];

/** SNOMED codes in the Region VII procedure list that are ALS2 procedures. */
export const ALS2_PROCEDURE_CODES = new Set([
  "426220008", // Defibrillation (manual only)
  "180325003", // Synchronized cardioversion
  "112798008", // Endotracheal intubation
  "233181000", // Transcutaneous pacing
  "1290622004", // Needle decompression
  "398142004", // Needle cricothyrotomy
  "430824005", // IO access
]);

/** RxNorm codes for solutions that never count toward the three ALS2 medications. */
export const ALS2_EXCLUDED_MED_CODES = new Set(["4850", "9863"]);

const IV_ROUTE = /\b(IV|IO|IVPB)\b/;

/** Not allowed at EMR or BLS, so charting it is an ALS intervention (ALS1 at least). */
export function isAlsOnly(item: Pick<EmsListItem, "levels">): boolean {
  return item.levels.length > 0 && !item.levels.includes("BLS") && !item.levels.includes("EMR");
}

/** Medication that counts toward the three ALS2 administrations when given IV/IO. */
export function countsTowardAls2(item: Pick<EmsListItem, "code" | "details">): boolean {
  if (ALS2_EXCLUDED_MED_CODES.has(item.code)) return false;
  const routes = item.details.routes;
  if (!routes || typeof routes !== "object") return false;
  return Object.values(routes as Record<string, unknown>).some((route) => typeof route === "string" && IV_ROUTE.test(route));
}
