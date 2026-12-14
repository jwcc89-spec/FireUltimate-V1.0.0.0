/** Helpers for repeating row groups (vital sets, medications, procedures, signatures). */
import type { EmsPayload, EmsRow } from "../../api/ems";
import { rowsOf } from "../../ems/emsForm";
import type { EmsFieldContext } from "./EmsFields";

export const newRowId = () => Math.random().toString(36).slice(2, 10);

/** A field context for one row, so the usual field controls can edit it. `extra` adds derived values (GCS total). */
export function rowContext(
  context: EmsFieldContext,
  groupKey: string,
  rowId: string,
  derive?: (row: EmsRow) => Partial<EmsRow>,
): EmsFieldContext {
  const rows = rowsOf(context.payload, groupKey);
  const row = rows.find((entry) => entry.id === rowId) ?? ({ id: rowId } as EmsRow);
  return {
    ...context,
    root: context.root ?? context.payload,
    payload: row as EmsPayload,
    patch: (changes) => {
      const merged = { ...row, ...changes } as EmsRow;
      const next = derive ? ({ ...merged, ...derive(merged) } as EmsRow) : merged;
      context.patch({ [groupKey]: rows.map((entry) => (entry.id === rowId ? next : entry)) });
    },
  };
}

export function addRow(context: EmsFieldContext, groupKey: string, row: Omit<EmsRow, "id">): string {
  const id = newRowId();
  context.patch({ [groupKey]: [...rowsOf(context.payload, groupKey), { ...row, id } as EmsRow] });
  return id;
}

export function removeRow(context: EmsFieldContext, groupKey: string, rowId: string) {
  context.patch({ [groupKey]: rowsOf(context.payload, groupKey).filter((entry) => entry.id !== rowId) });
}

const pad = (value: number) => String(value).padStart(2, "0");
export function nowStamp(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}
