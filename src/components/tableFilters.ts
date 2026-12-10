/** Filter rules for ModuleTable's Filters panel. Dates are compared as local YYYY-MM-DD keys. */
import type { TableDateRange, TableFieldFilter } from "../api/tablePrefs";

export type TableFilterType = "text" | "select" | "date" | "none";

export const DATE_RANGE_OPTIONS: { id: TableDateRange; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "last7", label: "Last 7 Days" },
  { id: "last30", label: "Last 30 Days" },
  { id: "last90", label: "Last 90 Days" },
  { id: "thisYear", label: "This Year" },
  { id: "custom", label: "Custom" },
];

export function toDateKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Start and end dates for a preset, counted back from today (today included). */
export function rangeBounds(range: TableDateRange, today: Date): { from: string; to: string } {
  const to = toDateKey(today);
  const daysBack = (days: number) => {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - days);
    return toDateKey(start);
  };
  switch (range) {
    case "today":
      return { from: to, to };
    case "last7":
      return { from: daysBack(6), to };
    case "last30":
      return { from: daysBack(29), to };
    case "last90":
      return { from: daysBack(89), to };
    case "thisYear":
      return { from: `${today.getFullYear()}-01-01`, to };
    default:
      return { from: "", to: "" };
  }
}

/** A preset keeps rolling with today; Custom uses the saved dates. */
export function effectiveDates(filter: TableFieldFilter, today: Date): { from: string; to: string } {
  if (filter.range && filter.range !== "custom") return rangeBounds(filter.range, today);
  return { from: filter.from ?? "", to: filter.to ?? "" };
}

/** The local date of a cell value: "2026-12-10", "2026-12-10T14:05:00" or a UTC timestamp. */
export function dateKeyOf(value: string | number): string {
  const raw = String(value ?? "").trim();
  if (/(Z|[+-]\d{2}:?\d{2})$/.test(raw)) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) return toDateKey(parsed);
  }
  return raw.match(/^(\d{4}-\d{2}-\d{2})/)?.[1] ?? "";
}

export function isFilterActive(filter: TableFieldFilter | undefined, type: TableFilterType): boolean {
  if (!filter) return false;
  if (type === "date") return Boolean((filter.range && filter.range !== "custom") || filter.from || filter.to);
  return Boolean(filter.value?.trim());
}

export function matchesFieldFilter(
  cell: string | number,
  filter: TableFieldFilter,
  type: TableFilterType,
  today: Date,
): boolean {
  if (!isFilterActive(filter, type)) return true;
  if (type === "date") {
    const key = dateKeyOf(cell);
    if (!key) return false;
    const { from, to } = effectiveDates(filter, today);
    return (!from || key >= from) && (!to || key <= to);
  }
  const left = String(cell ?? "").trim().toLowerCase();
  const right = (filter.value ?? "").trim().toLowerCase();
  return type === "select" ? left === right : left.includes(right);
}
