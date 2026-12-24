/**
 * Default EMS pick lists, copied into each department the first time it opens EMS reporting.
 *
 * Medications: Region VII Standing Medical Orders (revised 12/01/2024), Appendix C "Drug Index: Medication List
 * per BLS / ILS / ALS". Codes are RxNorm ingredient RXCUIs (what NEMSIS eMedications.03 expects), checked
 * against https://rxnav.nlm.nih.gov on 2026-11-28. `routes` is what Appendix C allows at each level.
 *
 * Procedures: Region VII skills by level. Codes are SNOMED CT (what NEMSIS eProcedures.03 expects), checked
 * against tx.fhir.org on 2026-11-28. `details.group` is the tile group on the Flowchart tab.
 *
 * Destinations: hospitals Kankakee units transport to. IDPH destination codes are added in the certification stage.
 */

export const EMS_LIST_KEYS = ["medications", "procedures", "destinations"];

/** NEMSIS eMedications.06 dose units used by the defaults. */
export const DOSE_UNITS = {
  g: "3706001",
  mcg: "3706015",
  mEq: "3706019",
  mg: "3706021",
  mL: "3706025",
  gtts: "3706033",
  lpm: "3706035",
};
const DOSE_UNIT_CODES = new Set([...Object.values(DOSE_UNITS), "3706005", "3706009", "3706013", "3706029", "3706037"]);

const doseNumber = (value) => {
  if (value === undefined || value === null || value === "") return "";
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && number <= 100000 ? String(number) : "";
};

/**
 * Default dose for a medication pick-list item (`details.dose`): amount and NEMSIS unit filled on the chart, the
 * allowed low/high range for a single dose, and a protocol note. An empty object means "no default" and is kept, so a
 * cleared dose is not filled again from the Region VII draft.
 */
export function cleanDose(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const amount = doseNumber(raw.amount);
  const unit = DOSE_UNIT_CODES.has(String(raw.unit ?? "")) ? String(raw.unit) : "";
  let min = doseNumber(raw.min);
  let max = doseNumber(raw.max);
  if (min && max && Number(min) > Number(max)) [min, max] = [max, min];
  const note = String(raw.note ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
  return {
    ...(amount ? { amount } : {}),
    ...(unit ? { unit } : {}),
    ...(min ? { min } : {}),
    ...(max ? { max } : {}),
    ...(note ? { note } : {}),
  };
}

export const MAX_RESTOCK_ITEMS = 20;

/**
 * Supplies to restock after charting a medication or procedure once (`details.restock`, plan 15.5): [{ name, qty }].
 * An empty list means "nothing to restock" and is kept, so a cleared list is not filled again from the draft.
 */
export function cleanRestock(raw) {
  if (!Array.isArray(raw)) return [];
  const merged = new Map();
  for (const entry of raw.slice(0, MAX_RESTOCK_ITEMS * 2)) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const name = String(entry.name ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
    const qty = Math.trunc(Number(entry.qty));
    if (!name || !Number.isFinite(qty) || qty < 1) continue;
    const key = name.toLowerCase();
    const before = merged.get(key);
    merged.set(key, { name: before?.name ?? name, qty: Math.min(99, (before?.qty ?? 0) + qty) });
  }
  return [...merged.values()].slice(0, MAX_RESTOCK_ITEMS);
}

const dose = (amount, unit, min, max, note) => ({ amount, unit: DOSE_UNITS[unit], min, max, note });

const med = (label, code, routes, defaultDose) => ({
  listKey: "medications",
  label,
  code,
  levels: Object.keys(routes).join(","),
  details: { routes, dose: defaultDose ? cleanDose(defaultDose) : {}, restock: [{ name: label, qty: 1 }] },
});

/** Draft restock items per procedure (operator-approved examples, 2026-12-23). Admins edit them in Pick Lists. */
const PROCEDURE_RESTOCK = {
  "12 Lead ECG": [["ECG Electrodes", 10]],
  CPR: [["Defib Pads", 1], ["Bag-Valve Mask", 1], ["OPA", 1]],
  Defibrillation: [["Defib Pads", 1]],
  "Synchronized Cardioversion": [["Defib Pads", 1]],
  "Transcutaneous Pacing": [["Defib Pads", 1]],
  Oxygen: [["Non-Rebreather Mask", 1]],
  "Capnography (EtCO2)": [["EtCO2 Cannula / Adapter", 1]],
  Suction: [["Suction Catheter", 1], ["Suction Canister Liner", 1]],
  OPA: [["OPA", 1]],
  NPA: [["NPA", 1]],
  "BVM Ventilation": [["Bag-Valve Mask", 1]],
  "Supraglottic Airway (i-gel / King)": [["Supraglottic Airway (i-gel / King)", 1], ["Tube Holder", 1], ["EtCO2 Adapter", 1]],
  "Endotracheal Intubation": [["Endotracheal Tube", 1], ["Stylet", 1], ["Tube Holder", 1], ["EtCO2 Adapter", 1]],
  CPAP: [["CPAP Circuit / Mask", 1]],
  "Nebulizer Treatment": [["Nebulizer Kit", 1]],
  "Needle Cricothyrotomy": [["Cricothyrotomy Kit", 1]],
  "Needle Decompression": [["Decompression Needle", 1]],
  "IV Access": [["IV Catheter", 1], ["IV Start Kit", 1], ["Saline Lock / Extension Set", 1], ["Saline Flush", 1]],
  "IO Access": [["IO Needle", 1], ["IO Stabilizer", 1], ["Extension Set", 1], ["Saline Flush", 1]],
  "Blood Glucose Check": [["Glucose Test Strip", 1], ["Lancet", 1]],
  "Cervical Collar": [["Cervical Collar", 1]],
  Splint: [["Splint", 1]],
  "Traction Splint": [["Traction Splint", 1]],
  Tourniquet: [["Tourniquet", 1]],
  "Wound Packing": [["Hemostatic Gauze", 1]],
  "Wound Care / Bandaging": [["Gauze / Dressings", 1]],
  "Childbirth / Delivery": [["OB Kit", 1]],
};

const proc = (label, code, levels, group) => ({
  listKey: "procedures",
  label,
  code,
  levels,
  details: { group, restock: (PROCEDURE_RESTOCK[label] ?? []).map(([name, qty]) => ({ name, qty })) },
});
const ALL = "BLS,ILS,ALS";

const PROCEDURES = [
  proc("Cardiac Monitor", "23852006", ALL, "Cardiac"),
  proc("12 Lead ECG", "268400002", ALL, "Cardiac"),
  proc("CPR", "89666000", ALL, "Cardiac"),
  proc("Defibrillation", "426220008", ALL, "Cardiac"),
  proc("Synchronized Cardioversion", "180325003", "ALS", "Cardiac"),
  proc("Transcutaneous Pacing", "233181000", "ALS", "Cardiac"),
  proc("Vagal Maneuver", "1396273006", "ILS,ALS", "Cardiac"),
  proc("Oxygen", "57485005", ALL, "Airway"),
  proc("Pulse Oximetry", "252465000", ALL, "Airway"),
  proc("Capnography (EtCO2)", "284029005", ALL, "Airway"),
  proc("Suction", "230040009", ALL, "Airway"),
  proc("OPA", "7443007", ALL, "Airway"),
  proc("NPA", "182692007", ALL, "Airway"),
  proc("BVM Ventilation", "425696007", ALL, "Airway"),
  proc("Supraglottic Airway (i-gel / King)", "424979004", ALL, "Airway"),
  proc("Endotracheal Intubation", "112798008", "ALS", "Airway"),
  proc("CPAP", "47545007", ALL, "Airway"),
  proc("Nebulizer Treatment", "56251003", ALL, "Airway"),
  proc("Needle Cricothyrotomy", "398142004", "ALS", "Airway"),
  proc("Needle Decompression", "1290622004", "ALS", "Airway"),
  proc("IV Access", "392231009", "ILS,ALS", "Vascular"),
  proc("IO Access", "430824005", "ILS,ALS", "Vascular"),
  proc("Blood Glucose Check", "33747003", ALL, "Assessment"),
  proc("Spinal Motion Restriction", "398041008", ALL, "Trauma"),
  proc("Cervical Collar", "49689007", ALL, "Trauma"),
  proc("Splint", "79321009", ALL, "Trauma"),
  proc("Traction Splint", "179208004", ALL, "Trauma"),
  proc("Tourniquet", "20655006", ALL, "Trauma"),
  proc("Wound Packing", "241019003", ALL, "Trauma"),
  proc("Direct Pressure", "735346000", ALL, "Trauma"),
  proc("Wound Care / Bandaging", "225358003", ALL, "Trauma"),
  proc("Eye Irrigation", "49999004", ALL, "Other"),
  proc("Active Cooling", "105382002", ALL, "Other"),
  proc("Childbirth / Delivery", "177184002", ALL, "Other"),
  proc("Physical Restraint", "386423001", ALL, "Other"),
];

export const DEFAULT_EMS_LIST_ITEMS = [
  ...PROCEDURES,
  med("Adenosine (Adenocard)", "296", { ALS: "IV/IO" }, dose("6", "mg", "0.1", "12", "Adult 6 mg rapid, then 12 mg. Peds 0.1 mg/kg (max 6 mg first, 12 mg second).")),
  med("Albuterol (Ventolin) / Ipratropium (Atrovent)", "435", { BLS: "NEB", ILS: "NEB", ALS: "NEB" }, dose("2.5", "mg", "2.5", "5", "Albuterol 2.5 mg with ipratropium 0.5 mg, may repeat x1. Crush or suspension trauma with high potassium: albuterol 5 mg.")),
  med("Amiodarone", "703", { ILS: "IV/IO", ALS: "IV/IO" }, dose("300", "mg", "5", "300", "Arrest 300 mg, second dose 150 mg. Peds 5 mg/kg, max single dose 300 mg.")),
  med("Aspirin", "1191", { BLS: "PO (chewable)", ILS: "PO", ALS: "PO" }, dose("324", "mg", "81", "324", "81 mg chewable x4 (324 mg total).")),
  med("Atropine", "1223", { ILS: "IV/IO", ALS: "IV/IO" }, dose("1", "mg", "0.1", "2", "Bradycardia 1 mg every 3-5 min, max 3 mg. Organophosphate 2 mg. Peds 0.02 mg/kg (min 0.1 mg, max 1 mg).")),
  med("Calcium Gluconate", "1908", { ALS: "IV/IO" }, dose("1", "g", "1", "1", "1 g slow IV/IO, then 20 mL NS flush.")),
  med("Dextrose (D50 / D25 / D10)", "4850", { ILS: "IV/IO", ALS: "IV/IO" }, dose("25", "g", "0.5", "25", "Adult D50 50 mL (25 g). Peds per the dextrose chart; max initial 25 g.")),
  med("Diphenhydramine (Benadryl)", "3498", { ILS: "IV/IM", ALS: "IV/IM" }, dose("50", "mg", "1", "50", "Adult 50 mg IV slowly or IM. Peds 1 mg/kg, max 50 mg.")),
  med("Epinephrine 1:1,000 (1 mg/mL)", "3992", { BLS: "IM", ILS: "IM/NEB", ALS: "IM/NEB" }, dose("0.3", "mg", "0.01", "1", "IM 0.3 mg, may repeat x1 in 5 min. Peds 0.01 mg/kg, max 0.3 mg. Neb 1 mg in 2 mL NS per Medical Control.")),
  med("Epinephrine 1:10,000 (1 mg/10 mL)", "3992", { ILS: "IV/IO", ALS: "IV/IO" }, dose("1", "mg", "0.005", "1", "Arrest 1 mg every 3-5 min. Peds 0.01 mg/kg. Push-dose epi 0.5 mL of 100 mcg/10 mL (0.005 mg).")),
  med("Epi-Pen (Adult and Junior)", "3992", { BLS: "IM", ILS: "IM", ALS: "IM" }, dose("0.3", "mg", "0.15", "0.3", "Adult pen 0.3 mg; Junior pen 0.15 mg.")),
  med("Fentanyl", "4337", { ALS: "IV/IO/IM/IN" }, dose("50", "mcg", "1", "100", "Pain 50 mcg every 5 min, max total 200 mcg. Peds 1 mcg/kg, max single 50 mcg. Post-intubation 1 mcg/kg, max 100 mcg.")),
  med("Furosemide (Lasix)", "4603", { ALS: "IV" }, dose("40", "mg", "20", "40", "20-40 mg IV.")),
  med("Glucagon", "4832", { BLS: "IN", ILS: "IM/IN", ALS: "IM/IN" }, dose("1", "mg", "0.05", "1", "1 mg IM/IN. Peds 0.03 mg/kg, max 1 mg.")),
  med("Oral Glucose", "4850", { BLS: "PO", ILS: "PO", ALS: "PO" }, dose("15", "g", "1", "15", "Protocol says small amounts; no amount given. 15 g is one standard tube. Confirm.")),
  med("Ketamine", "6130", { ALS: "IV/IO/IM/IN" }, dose("", "mg", "1", "300", "2 mg/kg IV/IO/IM/IN, may repeat x1. Weight-based, so no fixed default.")),
  med("Magnesium Sulfate", "6585", { ALS: "IVPB" }, dose("2", "g", "0.5", "4", "Asthma 2 g IVPB over 20 min. Eclampsia 4 g IVPB over 20 min.")),
  med("Methylprednisolone (Solu-Medrol)", "6902", { ALS: "IV" }, dose("125", "mg", "5", "125", "Adult 125 mg IV. Peds 2 mg/kg.")),
  med("Midazolam (Versed)", "6960", { ALS: "IV/IO/IM/IN" }, dose("2.5", "mg", "0.1", "5", "Sedation 2.5 mg; seizure 5 mg (may repeat x1); max total 10 mg. Peds 0.05-0.2 mg/kg, max 6 mg.")),
  med("Morphine", "7052", { ALS: "IV/IO/IM" }, dose("2", "mg", "0.1", "5", "2 mg or 5 mg increments every 5 min, max total 10 mg. Peds 0.1 mg/kg.")),
  med("Naloxone (Narcan)", "7242", { BLS: "IN", ILS: "IV/IO/IM/IN", ALS: "IV/IO/IM/IN" }, dose("2", "mg", "0.1", "2", "2 mg, repeat every 5 min up to 6 mg. Peds 0.1 mg/kg, max single 2 mg.")),
  med("Nitroglycerin", "4917", { ILS: "SL", ALS: "SL" }, dose("0.4", "mg", "0.4", "0.4", "0.4 mg SL every 5 min, up to 3 doses.")),
  med("Nitrous Oxide", "7486", { ALS: "INH" }, dose("", "", "", "", "50/50 mix, self-administered by inhalation. No dose.")),
  med("Sodium Bicarbonate 8.4%", "36676", { ALS: "IV/IO" }, dose("50", "mEq", "1", "50", "50 mEq IV/IO, then 20 mL NS flush.")),
  med("Tetracaine", "10391", { ILS: "Eye drop", ALS: "Eye drop" }, dose("2", "gtts", "1", "2", "0.5%, 1-2 drops per eye, may repeat.")),
  med("Tranexamic Acid (TXA)", "10691", { ALS: "IVPB" }, dose("1", "g", "1", "1", "1 g in 100 mL IVPB over 10 min, within 3 hours of injury.")),
  med("Ondansetron (Zofran)", "26225", { BLS: "ODT", ILS: "ODT/IV", ALS: "ODT/IV" }, dose("4", "mg", "4", "4", "4 mg ODT/IV x1 (age 4 and up).")),
  med("0.9% Sodium Chloride (Normal Saline)", "9863", { ILS: "IV/IO", ALS: "IV/IO" }, dose("200", "mL", "5", "1000", "Boluses of 200 mL up to 1000 mL. Flushes 5-20 mL. Peds 20 mL/kg.")),
  med("Oxygen", "7806", { BLS: "INH", ILS: "INH", ALS: "INH" }, dose("", "lpm", "0.5", "15", "2-6 L/min; 15 L by NRB if severe. Set by flow, so no fixed default.")),
  {
    listKey: "destinations",
    label: "Riverside Medical Center",
    code: "0480",
    levels: "",
    details: { address: "350 N Wall St", city: "Kankakee", state: "17", zip: "60901", county: "17091", type: "4221003" },
  },
  {
    listKey: "destinations",
    label: "Ascension Saint Mary - Kankakee",
    code: "0482",
    levels: "",
    details: { address: "500 W Court St", city: "Kankakee", state: "17", zip: "60901", county: "17091", type: "4221003" },
  },
];
