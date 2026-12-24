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

/** Defibrillation is one pick-list item for AED and manual shocks, so it never suggests ALS2 by itself (operator, 2026-12-23). */
export const DEFIBRILLATION_CODE = "426220008";
/** eResponse.23 answers that started as an emergency response (operator, 2026-12-23: decided by response mode). */
export const EMERGENT_RESPONSE_CODES = new Set(["2223001", "2223003", "2223007"]);
/** eCrew.02 levels that are ALS personnel: AEMT, EMT-Intermediate, Paramedic, Critical Care Paramedic. */
export const ALS_CREW_LEVELS = new Set(["9925001", "9925002", "9925007", "9925033"]);
/** eMedications.04 routes that are IV push, bolus or infusion: IO, IV, Portacath, IV Pump. */
export const ALS2_MED_ROUTES = new Set(["9927021", "9927023", "9927061", "9927069"]);
const TRANSPORTED = new Set(["4230001", "4230003"]);
const YES = "9923003";

export interface CmsSuggestion {
  /** ePayment.50 code, or "" when there is no transport. */
  code: string;
  level?: CmsLevel;
  reasons: string[];
  /** Things to check by hand (manual defibrillation). */
  notes: string[];
}

type Lists = Partial<Record<string, EmsListItem[]>>;
type ChartRow = Record<string, unknown>;

const textOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const rowsOf = (payload: Record<string, unknown>, key: string): ChartRow[] =>
  Array.isArray(payload[key]) ? (payload[key] as unknown[]).filter((row): row is ChartRow => Boolean(row) && typeof row === "object") : [];
const byCrew = (row: ChartRow, priorKey: string, otherKey: string) => textOf(row[priorKey]) !== YES && textOf(row[otherKey]) !== YES;

/**
 * Suggested CMS service level for ePayment.50 (plan 15.4). Billing staff can still pick another level.
 * ALS2: an ALS2 procedure, or 3+ IV/IO medication administrations (not dextrose or saline). ALS1: an ALS-only
 * procedure or medication, or an ALS crew member on the call (ALS assessment). Emergency comes from Response Mode.
 */
export function suggestCmsLevel(payload: Record<string, unknown>, lists: Lists): CmsSuggestion {
  if (!TRANSPORTED.has(textOf(payload["eDisposition.30"]))) {
    return { code: "", reasons: ["No patient transport on this chart, so there is no ground ambulance level to bill."], notes: [] };
  }
  const label = (listKey: string, name: string) => (lists[listKey] ?? []).find((item) => item.label.trim().toLowerCase() === name.trim().toLowerCase());
  const procedures = rowsOf(payload, "eProcedures.ProcedureGroup").filter((row) => byCrew(row, "eProcedures.02", "eProcedures.15"));
  const medications = rowsOf(payload, "eMedications.MedicationGroup").filter((row) => byCrew(row, "eMedications.02", "eMedications.13"));
  const procName = (row: ChartRow) => textOf(row["custom.procedureName"]) || "Procedure";
  const medName = (row: ChartRow) => textOf(row["custom.medicationName"]) || "Medication";
  const emergency = EMERGENT_RESPONSE_CODES.has(textOf(payload["eResponse.23"]));
  const notes: string[] = [];
  if (procedures.some((row) => textOf(row["eProcedures.03"]) === DEFIBRILLATION_CODE)) {
    notes.push("Defibrillation is charted. If it was a manual shock (not an AED), this is ALS2: pick ALS, Level 2 by hand.");
  }

  const als2Procedures = procedures.filter((row) => {
    const code = textOf(row["eProcedures.03"]);
    return code !== DEFIBRILLATION_CODE && ALS2_PROCEDURE_CODES.has(code);
  });
  const ivMeds = medications.filter(
    (row) => ALS2_MED_ROUTES.has(textOf(row["eMedications.04"])) && !ALS2_EXCLUDED_MED_CODES.has(textOf(row["eMedications.03"])),
  );
  const reasons: string[] = [];
  if (als2Procedures.length) reasons.push(`ALS2 procedure: ${[...new Set(als2Procedures.map(procName))].join(", ")}.`);
  if (ivMeds.length >= 3) reasons.push(`${ivMeds.length} IV/IO medication administrations: ${ivMeds.map(medName).join(", ")}.`);
  let code = "";
  if (reasons.length) code = "2650005";
  else {
    const alsItems = [
      ...procedures.filter((row) => {
        const item = label("procedures", procName(row));
        return item ? isAlsOnly(item) : false;
      }).map(procName),
      ...medications.filter((row) => {
        const item = label("medications", medName(row));
        return item ? isAlsOnly(item) : false;
      }).map(medName),
    ];
    if (alsItems.length) reasons.push(`ALS intervention: ${[...new Set(alsItems)].join(", ")}.`);
    const alsCrew = rowsOf(payload, "eCrew.CrewGroup").filter((row) => ALS_CREW_LEVELS.has(textOf(row["eCrew.02"])));
    if (!alsItems.length && alsCrew.length) reasons.push(`ALS assessment: ${textOf(alsCrew[0]["eCrew.01"]) || "an ALS crew member"} is on the crew.`);
    if (reasons.length) code = emergency ? "2650003" : "2650001";
    else {
      code = emergency ? "2650009" : "2650007";
      reasons.push("BLS care only: no ALS intervention and no ALS crew member on the chart.");
    }
  }
  if (code !== "2650005") reasons.push(emergency ? "Emergency response (Response Mode to Scene was emergent)." : "Not an emergency response (Response Mode to Scene was not emergent or is blank).");
  return { code, level: CMS_LEVELS.find((level) => level.code === code), reasons, notes };
}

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
