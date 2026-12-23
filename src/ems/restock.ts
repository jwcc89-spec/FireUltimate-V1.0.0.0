/** Restock reminder (plan 15.5). Same rules as server/modules/emsRestock.mjs, which builds the text the crew gets. */
import type { EmsListItem, EmsPayload } from "../api/ems";
import { MEDICATIONS_GROUP, PROCEDURES_GROUP, asText, rowsOf } from "./emsForm";

export interface RestockEntry {
  name: string;
  qty: number;
}

const YES = "9923003";

/** The item's saved restock list (`details.restock`), skipping anything malformed. */
export function restockOf(item: Pick<EmsListItem, "details"> | undefined): RestockEntry[] {
  const raw = item?.details.restock;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => (entry && typeof entry === "object" ? (entry as Record<string, unknown>) : {}))
    .map((entry) => ({ name: typeof entry.name === "string" ? entry.name.trim() : "", qty: Math.trunc(Number(entry.qty)) }))
    .filter((entry) => entry.name && Number.isFinite(entry.qty) && entry.qty > 0);
}

const GROUPS = [
  ["medications", MEDICATIONS_GROUP, "custom.medicationName", "eMedications.02", "eMedications.13"],
  ["procedures", PROCEDURES_GROUP, "custom.procedureName", "eProcedures.02", "eProcedures.15"],
] as const;

/** Adds up restock items for everything this crew charted (not given before this unit's care or by another unit). */
export function restockList(payload: EmsPayload, lists: Partial<Record<string, EmsListItem[]>>): RestockEntry[] {
  const totals = new Map<string, RestockEntry>();
  for (const [listKey, groupKey, nameKey, priorKey, otherUnitKey] of GROUPS) {
    const byLabel = new Map((lists[listKey] ?? []).map((item) => [item.label.trim().toLowerCase(), item]));
    for (const row of rowsOf(payload, groupKey)) {
      if (asText(row[priorKey]) === YES || asText(row[otherUnitKey]) === YES) continue;
      for (const entry of restockOf(byLabel.get(asText(row[nameKey]).trim().toLowerCase()))) {
        const key = entry.name.toLowerCase();
        const before = totals.get(key);
        totals.set(key, { name: before?.name ?? entry.name, qty: (before?.qty ?? 0) + entry.qty });
      }
    }
  }
  return [...totals.values()];
}
