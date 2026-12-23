import type { EmsListItem } from "../api/ems";
import { fieldOptions } from "./emsForm";

/** A medication pick-list item's default dose (`details.dose`), as saved by the server. Numbers are strings. */
export interface MedDose {
  amount?: string;
  unit?: string;
  min?: string;
  max?: string;
  note?: string;
}

export const DOSE_UNIT_KEY = "eMedications.06";

export function doseOf(item: Pick<EmsListItem, "details">): MedDose {
  const raw = item.details.dose;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const pick = (key: keyof MedDose) => {
    const value = (raw as Record<string, unknown>)[key];
    return typeof value === "string" && value ? { [key]: value } : {};
  };
  return { ...pick("amount"), ...pick("unit"), ...pick("min"), ...pick("max"), ...pick("note") };
}

/** "mg" from "Milligrams (mg)". */
export function unitShort(code: string | undefined): string {
  if (!code) return "";
  const label = fieldOptions({ key: DOSE_UNIT_KEY }).find((option) => option.value === code)?.label ?? "";
  return /\(([^)]+)\)\s*$/.exec(label)?.[1] ?? label;
}

/** "2.5 mg (range 2.5–5 mg)", or "—" when there is no default and no range. */
export function formatDose(dose: MedDose): string {
  const unit = unitShort(dose.unit);
  const amount = dose.amount ? `${dose.amount} ${unit}`.trim() : "";
  const range = dose.min || dose.max ? `range ${dose.min || "0"}–${dose.max || "?"} ${unit}`.trim() : "";
  if (amount && range) return `${amount} (${range})`;
  return amount || (range ? `No default (${range})` : "—");
}

/** On a medication row: "pending" after the chart filled the default dose, "yes" once the crew confirmed it. */
export const DOSE_CONFIRM_KEY = "custom.doseConfirm";

/** Values a new medication row starts with when the department fills default doses. */
export function defaultDoseValues(item: Pick<EmsListItem, "details"> | null | undefined): Record<string, string> {
  if (!item) return {};
  const dose = doseOf(item);
  if (dose.amount && dose.unit) return { "eMedications.05": dose.amount, "eMedications.06": dose.unit, [DOSE_CONFIRM_KEY]: "pending" };
  return dose.unit ? { "eMedications.06": dose.unit } : {};
}

/** True when the charted dose is outside the item's range (same unit only; a different unit is not compared). */
export function doseOutOfRange(amount: string, unit: string, dose: MedDose): boolean {
  const value = Number(amount);
  if (!amount.trim() || !Number.isFinite(value)) return false;
  if (dose.unit && unit && unit !== dose.unit) return false;
  if (dose.min && value < Number(dose.min)) return true;
  return Boolean(dose.max && value > Number(dose.max));
}
