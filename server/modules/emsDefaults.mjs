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

const med = (label, code, routes) => ({
  listKey: "medications",
  label,
  code,
  levels: Object.keys(routes).join(","),
  details: { routes },
});

const proc = (label, code, levels, group) => ({ listKey: "procedures", label, code, levels, details: { group } });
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
  med("Adenosine (Adenocard)", "296", { ALS: "IV/IO" }),
  med("Albuterol (Ventolin) / Ipratropium (Atrovent)", "435", { BLS: "NEB", ILS: "NEB", ALS: "NEB" }),
  med("Amiodarone", "703", { ILS: "IV/IO", ALS: "IV/IO" }),
  med("Aspirin", "1191", { BLS: "PO (chewable)", ILS: "PO", ALS: "PO" }),
  med("Atropine", "1223", { ILS: "IV/IO", ALS: "IV/IO" }),
  med("Calcium Gluconate", "1908", { ALS: "IV/IO" }),
  med("Dextrose (D50 / D25 / D10)", "4850", { ILS: "IV/IO", ALS: "IV/IO" }),
  med("Diphenhydramine (Benadryl)", "3498", { ILS: "IV/IM", ALS: "IV/IM" }),
  med("Epinephrine 1:1,000 (1 mg/mL)", "3992", { BLS: "IM", ILS: "IM/NEB", ALS: "IM/NEB" }),
  med("Epinephrine 1:10,000 (1 mg/10 mL)", "3992", { ILS: "IV/IO", ALS: "IV/IO" }),
  med("Epi-Pen (Adult and Junior)", "3992", { BLS: "IM", ILS: "IM", ALS: "IM" }),
  med("Fentanyl", "4337", { ALS: "IV/IO/IM/IN" }),
  med("Furosemide (Lasix)", "4603", { ALS: "IV" }),
  med("Glucagon", "4832", { BLS: "IN", ILS: "IM/IN", ALS: "IM/IN" }),
  med("Oral Glucose", "4850", { BLS: "PO", ILS: "PO", ALS: "PO" }),
  med("Ketamine", "6130", { ALS: "IV/IO/IM/IN" }),
  med("Magnesium Sulfate", "6585", { ALS: "IVPB" }),
  med("Methylprednisolone (Solu-Medrol)", "6902", { ALS: "IV" }),
  med("Midazolam (Versed)", "6960", { ALS: "IV/IO/IM/IN" }),
  med("Morphine", "7052", { ALS: "IV/IO/IM" }),
  med("Naloxone (Narcan)", "7242", { BLS: "IN", ILS: "IV/IO/IM/IN", ALS: "IV/IO/IM/IN" }),
  med("Nitroglycerin", "4917", { ILS: "SL", ALS: "SL" }),
  med("Nitrous Oxide", "7486", { ALS: "INH" }),
  med("Sodium Bicarbonate 8.4%", "36676", { ALS: "IV/IO" }),
  med("Tetracaine", "10391", { ILS: "Eye drop", ALS: "Eye drop" }),
  med("Tranexamic Acid (TXA)", "10691", { ALS: "IVPB" }),
  med("Ondansetron (Zofran)", "26225", { BLS: "ODT", ILS: "ODT/IV", ALS: "ODT/IV" }),
  med("0.9% Sodium Chloride (Normal Saline)", "9863", { ILS: "IV/IO", ALS: "IV/IO" }),
  med("Oxygen", "7806", { BLS: "INH", ILS: "INH", ALS: "INH" }),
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
