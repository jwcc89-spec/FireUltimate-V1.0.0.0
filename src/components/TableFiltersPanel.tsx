import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { TableDateRange, TableFieldFilter } from "../api/tablePrefs";
import { DATE_RANGE_OPTIONS, rangeBounds, toDateKey, type TableFilterType } from "./tableFilters";

export interface FilterField {
  id: string;
  label: string;
  type: Exclude<TableFilterType, "none">;
  /** Dropdown choices for select fields. */
  options: string[];
}

interface TableFiltersPanelProps {
  fields: FilterField[];
  value: Record<string, TableFieldFilter>;
  onApply: (next: Record<string, TableFieldFilter>) => void;
  onCancel: () => void;
}

function DateInput({ label, value, onChange }: { label: string; value: string; onChange: (next: string) => void }) {
  return (
    <label className="table-filter-field">
      <span>{label}</span>
      <div className="table-filter-date-row">
        <div className="table-filter-clearable">
          <input type="date" value={value} onChange={(event) => onChange(event.target.value)} />
          {value ? (
            <button type="button" className="table-filter-clear" aria-label={`Clear ${label}`} onClick={() => onChange("")}>
              <X size={13} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <button type="button" className="secondary-button compact-button" onClick={() => onChange(toDateKey(new Date()))}>
          Today
        </button>
      </div>
    </label>
  );
}

/** Right-side Filters panel: a date-range section for each date field, then every other field. Changes apply on Apply. */
export function TableFiltersPanel({ fields, value, onApply, onCancel }: TableFiltersPanelProps) {
  const [draft, setDraft] = useState<Record<string, TableFieldFilter>>(value);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onCancel]);

  const setField = (id: string, next: TableFieldFilter) => setDraft((previous) => ({ ...previous, [id]: next }));
  const clearFields = (ids: string[]) =>
    setDraft((previous) => Object.fromEntries(Object.entries(previous).filter(([id]) => !ids.includes(id))));

  const dateFields = fields.filter((field) => field.type === "date");
  const otherFields = fields.filter((field) => field.type !== "date");

  const changeRange = (id: string, range: string) => {
    if (!range) {
      clearFields([id]);
      return;
    }
    const nextRange = range as TableDateRange;
    const bounds = nextRange === "custom" ? { from: draft[id]?.from ?? "", to: draft[id]?.to ?? "" } : rangeBounds(nextRange, new Date());
    setField(id, { range: nextRange, ...bounds });
  };
  const changeDate = (id: string, key: "from" | "to", next: string) =>
    setField(id, { ...draft[id], range: "custom", [key]: next });

  return createPortal(
    <div className="table-filter-drawer-backdrop" onClick={onCancel}>
      <aside
        className="table-filter-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Filters"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="table-filter-drawer-header">
          <h2>Filters</h2>
          <div className="table-filter-drawer-actions">
            <button type="button" className="secondary-button compact-button" onClick={onCancel}>
              Cancel
            </button>
            <button type="button" className="primary-button compact-button" onClick={() => onApply(draft)}>
              Apply
            </button>
          </div>
        </header>
        <div className="table-filter-drawer-body">
          {dateFields.map((field) => {
            const current = draft[field.id] ?? {};
            return (
              <section key={field.id} className="table-filter-section">
                <div className="table-filter-section-header">
                  <h3>{field.label}</h3>
                  <button type="button" className="link-button" onClick={() => clearFields([field.id])}>
                    Clear all
                  </button>
                </div>
                <label className="table-filter-field">
                  <span>Date range interval</span>
                  <select className="fu-select" value={current.range ?? ""} onChange={(event) => changeRange(field.id, event.target.value)}>
                    <option value="">Any date</option>
                    {DATE_RANGE_OPTIONS.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <DateInput label="Start date" value={current.from ?? ""} onChange={(next) => changeDate(field.id, "from", next)} />
                <DateInput label="End date" value={current.to ?? ""} onChange={(next) => changeDate(field.id, "to", next)} />
              </section>
            );
          })}
          {otherFields.length > 0 ? (
            <section className="table-filter-section">
              <div className="table-filter-section-header">
                <h3>Details</h3>
                <button type="button" className="link-button" onClick={() => clearFields(otherFields.map((field) => field.id))}>
                  Clear all
                </button>
              </div>
              {otherFields.map((field) => {
                const current = draft[field.id]?.value ?? "";
                return (
                  <label key={field.id} className="table-filter-field">
                    <span>{field.label}</span>
                    {field.type === "select" ? (
                      <select className="fu-select" value={current} onChange={(event) => setField(field.id, { value: event.target.value })}>
                        <option value="" />
                        {(field.options.includes(current) || !current ? field.options : [current, ...field.options]).map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        className="table-filter-value"
                        value={current}
                        onChange={(event) => setField(field.id, { value: event.target.value })}
                      />
                    )}
                  </label>
                );
              })}
            </section>
          ) : null}
        </div>
      </aside>
    </div>,
    document.body,
  );
}
