/**
 * Restock reminder (plan 15.5): adds up the restock items of every medication and procedure this crew charted.
 * Rows given before this unit's care or by another unit are left out. Same rules as src/ems/restock.ts.
 * Only supply names and counts leave the chart, never patient details.
 */
import { cleanRestock } from "./emsDefaults.mjs";

const YES = "9923003";
const GROUPS = [
  ["medications", "eMedications.MedicationGroup", "custom.medicationName", "eMedications.02", "eMedications.13"],
  ["procedures", "eProcedures.ProcedureGroup", "custom.procedureName", "eProcedures.02", "eProcedures.15"],
];

const textOf = (value) => (typeof value === "string" ? value.trim() : "");

/** `items`: pick-list rows ({ listKey, label, details }). Returns [{ name, qty }] in first-used order. */
export function restockList(payload, items) {
  const byLabel = new Map(items.map((item) => [`${item.listKey}|${textOf(item.label).toLowerCase()}`, item]));
  const totals = new Map();
  for (const [listKey, groupKey, nameKey, priorKey, otherUnitKey] of GROUPS) {
    const rows = Array.isArray(payload?.[groupKey]) ? payload[groupKey] : [];
    for (const row of rows) {
      if (!row || textOf(row[priorKey]) === YES || textOf(row[otherUnitKey]) === YES) continue;
      const item = byLabel.get(`${listKey}|${textOf(row[nameKey]).toLowerCase()}`);
      for (const entry of cleanRestock(item?.details?.restock)) {
        const key = entry.name.toLowerCase();
        const before = totals.get(key);
        totals.set(key, { name: before?.name ?? entry.name, qty: (before?.qty ?? 0) + entry.qty });
      }
    }
  }
  return [...totals.values()];
}

/** Text body: "2 IV Catheter, 1 Saline Flush". */
export function restockLines(list) {
  return list.map((entry) => `${entry.qty} ${entry.name}`).join(", ");
}
