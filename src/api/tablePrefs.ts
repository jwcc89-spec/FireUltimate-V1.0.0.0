/** Each member's saved table view (column order, widths, hidden columns, filters). */
import { apiJson, send } from "./maintenance";

export type TableFilterOperator = "contains" | "equals" | "notEquals" | "startsWith" | "isEmpty" | "notEmpty";

export interface TableFilter {
  id: string;
  columnId: string;
  operator: TableFilterOperator;
  value: string;
}

export interface TablePrefs {
  order?: string[];
  widths?: Record<string, number>;
  /** true = the member chose to show the column, false = hidden. Columns not listed use the table's default. */
  visibility?: Record<string, boolean>;
  filters?: TableFilter[];
}

const url = (tableId: string) => `/api/table-prefs/${encodeURIComponent(tableId)}`;

export const getTablePrefs = (tableId: string) => apiJson<{ prefs: TablePrefs | null }>(url(tableId));
export const saveTablePrefs = (tableId: string, prefs: TablePrefs) =>
  apiJson<{ prefs: TablePrefs }>(url(tableId), send("PUT", prefs));
export const resetTablePrefs = (tableId: string) => apiJson<{ prefs: null }>(url(tableId), send("DELETE"));
