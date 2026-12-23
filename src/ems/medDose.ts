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
