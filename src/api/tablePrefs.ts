/** Each member's saved table view (column order, widths, hidden columns, filters). */
import { apiJson, send } from "./maintenance";

export type TableDateRange = "today" | "last7" | "last30" | "last90" | "thisYear" | "custom";

/** One field's filter. Text and dropdown fields use value; date fields use range, from and to (YYYY-MM-DD). */
export interface TableFieldFilter {
  value?: string;
  range?: TableDateRange;
  from?: string;
  to?: string;
}

export interface TablePrefs {
  order?: string[];
  widths?: Record<string, number>;
  /** true = the member chose to show the column, false = hidden. Columns not listed use the table's default. */
  visibility?: Record<string, boolean>;
  /** Keyed by column id. */
  fieldFilters?: Record<string, TableFieldFilter>;
}

const url = (tableId: string) => `/api/table-prefs/${encodeURIComponent(tableId)}`;

export const getTablePrefs = (tableId: string) => apiJson<{ prefs: TablePrefs | null }>(url(tableId));
export const saveTablePrefs = (tableId: string, prefs: TablePrefs) =>
  apiJson<{ prefs: TablePrefs }>(url(tableId), send("PUT", prefs));
export const resetTablePrefs = (tableId: string) => apiJson<{ prefs: null }>(url(tableId), send("DELETE"));
