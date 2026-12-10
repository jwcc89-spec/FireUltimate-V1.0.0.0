import { Plus, Trash2 } from "lucide-react";
import type { EmsRow } from "../../api/ems";
import { asList, asText, fieldOptions, isStateRequired, optionLabel, rowsOf, type EmsFieldDef, type EmsRowGroup } from "../../ems/emsForm";
import { EmsField, type EmsFieldContext } from "./EmsFields";
import { newRowId, rowContext } from "./emsRows";

/** Name shown on a card: the title field's value (with its code list label), else "Item 1". */
function cardTitle(def: EmsRowGroup, row: EmsRow, index: number): string {
  const key = def.titleKey;
  const raw = key ? asText(row[key]) || asList(row[key]).join(", ") : "";
  const text = key && raw ? raw.split(", ").map((code) => (fieldOptions({ key }).length ? optionLabel(key, code) : code)).join(", ") : "";
  return `${def.itemLabel} ${index + 1}${text ? `: ${text}` : ""}`;
}

/**
 * A repeating NEMSIS group as cards: Add, edit the fields, Remove. Nested groups (a lab result row holding imaging rows) show inside
 * the card. `context` is the report (or, for a nested group, the parent row), so every EmsField works the same way it does elsewhere.
 */
export function RowGroupEditor({ def, context }: { def: EmsRowGroup; context: EmsFieldContext }) {
  const { disabled, patch } = context;
  const rows = rowsOf(context.payload, def.key);
  const hidden = new Set(context.settings?.hiddenFields ?? []);
  const shown = (fields: EmsFieldDef[]) => fields.filter((field) => !hidden.has(field.key) || isStateRequired(field.key));
  const write = (next: EmsRow[]) => patch({ [def.key]: next });

  return (
    <div className="ems-rowgroup">
      {rows.length === 0 ? <p className="field-hint">No {def.itemLabel.toLowerCase()} entries yet.</p> : null}
      {rows.map((row, index) => {
        const rowCtx = rowContext(context, def.key, row.id);
        return (
          <div key={row.id} className="ems-rowcard">
            <div className="ems-rowcard-head">
              <span>{cardTitle(def, row, index)}</span>
              <button
                type="button"
                className="secondary-button compact-button ems-row-remove"
                aria-label={`Remove ${def.itemLabel.toLowerCase()} ${index + 1}`}
                disabled={disabled}
                onClick={() => write(rows.filter((entry) => entry.id !== row.id))}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
            <div className="ems-rowcard-body">
              <div className="ems-ehr-fields">
                {shown(def.fields).map((field) => (
                  <EmsField key={field.key} field={field} context={rowCtx} notApplicable={Boolean(field.applies && !field.applies(row))} />
                ))}
              </div>
              {(def.children ?? []).map((child) => (
                <div key={child.key}>
                  <p className="ems-rowgroup-child-title">{child.itemLabel}s</p>
                  <RowGroupEditor def={child} context={rowCtx} />
                </div>
              ))}
            </div>
          </div>
        );
      })}
      <button
        type="button"
        className="secondary-button compact-button maintenance-icon-button"
        disabled={disabled}
        onClick={() => write([...rows, { id: newRowId() } as EmsRow])}
      >
        <Plus size={14} aria-hidden="true" /> Add {def.itemLabel}
      </button>
    </div>
  );
}
