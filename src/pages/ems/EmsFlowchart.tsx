import { useEffect, useMemo, useState } from "react";
import { Activity, Check, ChevronDown, HeartPulse, Menu, MoreHorizontal, Pill, Search, Syringe, Wind, X, Bandage } from "lucide-react";
import type { EmsListItem, EmsPayload, EmsRow } from "../../api/ems";
import {
  ADVANCED_AIRWAY_CODES,
  MEDICATIONS_GROUP,
  PROCEDURES_GROUP,
  VASCULAR_ACCESS_CODES,
  VITALS_GROUP,
  asList,
  asText,
  fieldOptions,
  optionLabel,
  rowsOf,
  type EmsFieldDef,
} from "../../ems/emsForm";
import { byTime, clockOf, timelineOf } from "../../ems/emsClinical";
import { DOSE_CONFIRM_KEY, defaultDoseValues, doseOf, doseOutOfRange, formatDose, unitShort } from "../../ems/medDose";
import { EmsField, type EmsFieldContext } from "./EmsFields";
import { EmsDrawer } from "./EmsPanels";
import { VitalsEditor } from "./EmsVitalsEditor";
import { newRowId, nowStamp, removeRow, rowContext } from "./emsRows";

export type TreatmentKind = "medications" | "procedures";

/** True when the "another unit" answer is Yes: our crew did not give it, so who and what role are not required. */
const byAnotherUnit = (key: string) => (row: EmsPayload) => asText(row[key]) === "9923003";

const MEDICATION_FIELDS: EmsFieldDef[] = [
  { key: "custom.medicationName", label: "Medication", kind: "text" },
  { key: "eMedications.01", label: "Time Given" },
  { key: "eMedications.02", label: "Given Prior to This Unit's Care (PTA)" },
  { key: "eMedications.05", label: "Dose", kind: "number", half: true },
  { key: "eMedications.06", label: "Dose Units", half: true },
  { key: "eMedications.04", label: "Route" },
  { key: "eMedications.07", label: "Response" },
  { key: "eMedications.08", label: "Complications", kind: "multi" },
  { key: "eMedications.09", label: "Given By", kind: "crew", notRequiredWhen: byAnotherUnit("eMedications.13") },
  { key: "eMedications.10", label: "Role / Type of Person Giving It", notRequiredWhen: byAnotherUnit("eMedications.13") },
  { key: "eMedications.13", label: "Given by Another Unit" },
  { key: "eMedications.11", label: "Authorization" },
  { key: "eMedications.12", label: "Authorizing Physician", applies: (row) => asText(row["eMedications.11"]) === "9918001" },
];

const PROCEDURE_FIELDS: EmsFieldDef[] = [
  { key: "custom.procedureName", label: "Procedure", kind: "text" },
  { key: "eProcedures.01", label: "Time Performed" },
  { key: "eProcedures.02", label: "Performed Prior to This Unit's Care (PTA)" },
  { key: "eProcedures.05", label: "Attempts", kind: "number", half: true },
  { key: "eProcedures.04", label: "Equipment Size", half: true },
  { key: "eProcedures.06", label: "Successful" },
  { key: "eProcedures.13", label: "Vascular Access Location", applies: (row) => VASCULAR_ACCESS_CODES.includes(asText(row["eProcedures.03"])) },
  { key: "eProcedures.14", label: "Airway Placement Technique", kind: "multi", applies: (row) => ADVANCED_AIRWAY_CODES.includes(asText(row["eProcedures.03"])) },
  { key: "eProcedures.08", label: "Response" },
  { key: "eProcedures.07", label: "Complications", kind: "multi" },
  { key: "eProcedures.09", label: "Performed By", kind: "crew", notRequiredWhen: byAnotherUnit("eProcedures.15") },
  { key: "eProcedures.10", label: "Role / Type of Person Performing It", notRequiredWhen: byAnotherUnit("eProcedures.15") },
  { key: "eProcedures.15", label: "Performed by Another Unit" },
  { key: "eProcedures.11", label: "Authorization" },
];

const groupKeyOf = (kind: TreatmentKind) => (kind === "medications" ? MEDICATIONS_GROUP : PROCEDURES_GROUP);
const nameKeyOf = (kind: TreatmentKind) => (kind === "medications" ? "custom.medicationName" : "custom.procedureName");

function primaryCrewName(context: EmsFieldContext): string {
  const crew = rowsOf(context.payload, "eCrew.CrewGroup");
  const primary = crew.find((row) => asList(row["eCrew.03"]).includes("2403011")) ?? crew[0];
  return primary ? asText(primary["eCrew.01"]) : "";
}

/** The caregiver level code (eMedications.10 / eProcedures.10) matching a crew member's level on the Personnel list, or "". */
function caregiverLevelFor(context: EmsFieldContext, name: string, key: string): string {
  const member = rowsOf(context.payload, "eCrew.CrewGroup").find((row) => asText(row["eCrew.01"]) === name);
  const level = asText(member?.["eCrew.02"]);
  if (!level) return "";
  const label = optionLabel("eCrew.02", level);
  return fieldOptions({ key }).find((option) => option.label === label)?.value ?? "";
}

/** Adds one row per picked item (or one blank "Other" row), timed now and given by the primary caregiver. Returns the new ids. */
function addTreatments(context: EmsFieldContext, kind: TreatmentKind, items: (EmsListItem | null)[]): string[] {
  const isMed = kind === "medications";
  const by = primaryCrewName(context);
  const rows: EmsRow[] = items.map((item) => ({
    id: newRowId(),
    [isMed ? "eMedications.01" : "eProcedures.01"]: nowStamp(),
    [nameKeyOf(kind)]: item?.label ?? "",
    [isMed ? "eMedications.03" : "eProcedures.03"]: item?.code ?? "",
    [isMed ? "eMedications.02" : "eProcedures.02"]: "9923001",
    ...(by ? { [isMed ? "eMedications.09" : "eProcedures.09"]: by } : {}),
    ...(by && caregiverLevelFor(context, by, isMed ? "eMedications.10" : "eProcedures.10")
      ? { [isMed ? "eMedications.10" : "eProcedures.10"]: caregiverLevelFor(context, by, isMed ? "eMedications.10" : "eProcedures.10") }
      : {}),
    [isMed ? "eMedications.11" : "eProcedures.11"]: "9918005",
    ...(isMed && context.settings?.defaultDoses !== false ? defaultDoseValues(item) : {}),
  }) as EmsRow);
  context.patch({ [groupKeyOf(kind)]: [...rowsOf(context.payload, groupKeyOf(kind)), ...rows] });
  return rows.map((row) => row.id);
}

/** Side panel for one medication or procedure. */
export function TreatmentEditor({ context, kind, rowId, onClose }: { context: EmsFieldContext; kind: TreatmentKind; rowId: string; onClose: () => void }) {
  const groupKey = groupKeyOf(kind);
  const row = rowsOf(context.payload, groupKey).find((entry) => entry.id === rowId);
  if (!row) return null;
  const item = (context.lists[kind] ?? []).find((entry) => entry.label === asText(row[nameKeyOf(kind)]));
  const routes = item?.details.routes as Record<string, string> | undefined;
  const rowCtx = rowContext(context, groupKey, rowId);
  const fields = kind === "medications" ? MEDICATION_FIELDS : PROCEDURE_FIELDS;
  return (
    <EmsDrawer
      title={asText(row[nameKeyOf(kind)]) || (kind === "medications" ? "Medication" : "Procedure")}
      subtitle={routes ? `Region VII: ${Object.entries(routes).map(([level, route]) => `${level} ${route}`).join(" · ")}` : undefined}
      disabled={context.disabled}
      onClose={onClose}
      onDelete={() => {
        removeRow(context, groupKey, rowId);
        onClose();
      }}
    >
      {kind === "medications" && item ? <DoseCheck row={row} item={item} context={rowCtx} /> : null}
      <section className="ems-drawer-section">
        <div className="ems-ehr-fields">
          {fields.map((field) => (
            <EmsField key={field.key} field={field} context={rowCtx} notApplicable={Boolean(field.applies && !field.applies(row))} />
          ))}
        </div>
      </section>
    </EmsDrawer>
  );
}

/** Range check and the Confirm dose box for a medication that started with the pick list's default dose (15.3). */
function DoseCheck({ row, item, context }: { row: EmsRow; item: EmsListItem; context: EmsFieldContext }) {
  const dose = doseOf(item);
  const amount = asText(row["eMedications.05"]);
  const unit = asText(row["eMedications.06"]);
  const confirm = asText(row[DOSE_CONFIRM_KEY]);
  const outOfRange = doseOutOfRange(amount, unit, dose);
  if (!dose.min && !dose.max && !confirm && !dose.note) return null;
  return (
    <section className="ems-drawer-section ems-dose-check">
      {dose.min || dose.max ? <p className="field-hint">Department range: {formatDose({ ...dose, amount: undefined }).replace(/^No default \((.*)\)$/, "$1")}</p> : null}
      {dose.note ? <p className="field-hint">Protocol: {dose.note}</p> : null}
      {outOfRange ? (
        <p className="ems-dose-out" role="alert">
          {amount} {unitShort(unit)} is outside the range for {item.label}. Check the dose.
        </p>
      ) : null}
      {confirm ? (
        <label className="ems-dose-confirm">
          <input
            type="checkbox"
            checked={confirm === "yes"}
            disabled={context.disabled}
            onChange={(event) => context.patch({ [DOSE_CONFIRM_KEY]: event.target.checked ? "yes" : "pending" })}
          />
          Confirm dose (filled from the department default; the chart cannot be locked until this is checked)
        </label>
      ) : null}
    </section>
  );
}

type Editing = { kind: "vitals" | TreatmentKind; rowId: string } | null;

const fullClock = (stamp: string) => (/T\d{2}:\d{2}/.test(stamp) ? stamp.slice(11, 19).padEnd(8, ":00").slice(0, 8) : "--:--:--");

/** Running list of everything done on the call, oldest first. Vitals, medications and procedures open to edit. */
export function TimelinePanel({ context }: { context: EmsFieldContext }) {
  const [editing, setEditing] = useState<Editing>(null);
  const events = timelineOf(context.payload);
  const treatments = rowsOf(context.payload, MEDICATIONS_GROUP).length + rowsOf(context.payload, PROCEDURES_GROUP).length;
  const vitals = rowsOf(context.payload, VITALS_GROUP);
  const kindOf = { Vitals: "vitals", Medication: "medications", Procedure: "procedures" } as const;

  return (
    <div className="ems-panel">
      {events.length === 0 ? (
        <p className="field-hint">Times, vitals, medications and procedures appear here in order. Use the buttons along the bottom to add treatments.</p>
      ) : (
        <ol className="ems-treatment-list">
          {events.map((event, index) => {
            const editKind = event.kind === "Time" || event.kind === "Assessment" ? null : kindOf[event.kind];
            const open = () => editKind && event.rowId && setEditing({ kind: editKind, rowId: event.rowId });
            return (
              <li key={`${event.kind}-${event.rowId ?? index}`} className={`kind-${event.kind.toLowerCase()}`}>
                <span className="ems-treatment-time">{event.clockLabel ?? fullClock(event.time)}</span>
                <span className="ems-treatment-kind">{event.kind}</span>
                <span className="ems-treatment-text" title={event.text}>
                  {event.text}
                </span>
                {editKind && event.rowId ? (
                  <button type="button" className="ems-icon-button" aria-label={`Edit ${event.text}`} onClick={open}>
                    <Menu size={16} aria-hidden="true" />
                  </button>
                ) : (
                  <span />
                )}
              </li>
            );
          })}
        </ol>
      )}
      <p className="ems-treatment-total">TOTAL: {treatments} TREATMENT{treatments === 1 ? "" : "S"}</p>
      {editing?.kind === "vitals" ? (
        <VitalsEditor
          context={context}
          rowId={editing.rowId}
          total={vitals.length}
          onClose={() => setEditing(null)}
          onDelete={() => {
            removeRow(context, VITALS_GROUP, editing.rowId);
            setEditing(null);
          }}
        />
      ) : null}
      {editing && editing.kind !== "vitals" ? <TreatmentEditor context={context} kind={editing.kind} rowId={editing.rowId} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

const BAR: { id: string; label: string; icon: typeof Wind; kind: TreatmentKind; groups?: string[] }[] = [
  { id: "airway", label: "Airway", icon: Wind, kind: "procedures", groups: ["Airway"] },
  { id: "cardiac", label: "Defib / Cardio", icon: HeartPulse, kind: "procedures", groups: ["Cardiac"] },
  { id: "iv", label: "IV Therapy", icon: Syringe, kind: "procedures", groups: ["Vascular"] },
  { id: "medication", label: "Medication", icon: Pill, kind: "medications" },
  { id: "trauma", label: "Trauma", icon: Bandage, kind: "procedures", groups: ["Trauma"] },
  { id: "other", label: "Other", icon: MoreHorizontal, kind: "procedures", groups: ["Assessment", "Other"] },
];

function TilePicker({
  title,
  items,
  onCancel,
  onPick,
}: {
  title: string;
  items: EmsListItem[];
  onCancel: () => void;
  onPick: (picked: (EmsListItem | null)[]) => void;
}) {
  const [filter, setFilter] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [other, setOther] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  const shown = items.filter((item) => item.label.toLowerCase().includes(filter.trim().toLowerCase()));
  const toggle = (id: string) => setPicked((current) => (current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]));
  const count = picked.length + (other ? 1 : 0);
  return (
    <div className="ems-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
      <div className="ems-picker-modal" role="dialog" aria-label={title}>
        <header className="ems-picker-header">
          <h2>{title}</h2>
          <label className="ems-tile-search">
            <Search size={14} aria-hidden="true" />
            <input type="text" placeholder="Search" value={filter} autoFocus onChange={(event) => setFilter(event.target.value)} />
          </label>
          <button type="button" className="ems-icon-button" aria-label="Cancel" onClick={onCancel}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="ems-picker-grid">
          {shown.map((item) => (
            <button key={item.id} type="button" className={`ems-picker-tile${picked.includes(item.id) ? " selected" : ""}`} onClick={() => toggle(item.id)}>
              <span>{item.label}</span>
              {item.levels.length ? <small>{item.levels.join(" · ")}</small> : null}
              {picked.includes(item.id) ? <Check size={16} className="ems-picker-check" aria-hidden="true" /> : null}
            </button>
          ))}
          <button type="button" className={`ems-picker-tile other${other ? " selected" : ""}`} onClick={() => setOther((value) => !value)}>
            <span>Other…</span>
            <small>Not on the list</small>
            {other ? <Check size={16} className="ems-picker-check" aria-hidden="true" /> : null}
          </button>
        </div>
        <footer className="ems-picker-footer">
          <span className="field-hint">{count ? `${count} selected` : "Tap one or more, then OK."}</span>
          <button
            type="button"
            className="ems-ok-button"
            disabled={count === 0}
            onClick={() => onPick([...items.filter((item) => picked.includes(item.id)), ...(other ? [null] : [])])}
          >
            <Check size={16} aria-hidden="true" /> OK
          </button>
        </footer>
      </div>
    </div>
  );
}

/** ESO-style category buttons pinned to the bottom of the Flowchart tab. */
export function FlowchartBar({ context }: { context: EmsFieldContext }) {
  const [category, setCategory] = useState("");
  const [editing, setEditing] = useState<{ kind: TreatmentKind; rowId: string } | null>(null);
  const current = BAR.find((entry) => entry.id === category);
  const items = useMemo(() => {
    if (!current) return [];
    const list = context.lists[current.kind] ?? [];
    return current.groups ? list.filter((item) => current.groups?.includes(String(item.details.group ?? "Other"))) : list;
  }, [context.lists, current]);

  return (
    <>
      <nav className="ems-flow-bar" aria-label="Add a treatment">
        {BAR.map((entry) => {
          const Icon = entry.icon;
          return (
            <button key={entry.id} type="button" disabled={context.disabled} onClick={() => setCategory(entry.id)}>
              <Icon size={24} aria-hidden="true" />
              <span>{entry.label}</span>
            </button>
          );
        })}
        <span className="ems-flow-bar-hint">
          <Activity size={14} aria-hidden="true" /> Vitals are on the Vitals tab
        </span>
      </nav>
      {current ? (
        <TilePicker
          title={current.label}
          items={items}
          onCancel={() => setCategory("")}
          onPick={(picked) => {
            const ids = addTreatments(context, current.kind, picked);
            setCategory("");
            if (ids.length === 1) setEditing({ kind: current.kind, rowId: ids[0] });
          }}
        />
      ) : null}
      {editing ? <TreatmentEditor context={context} kind={editing.kind} rowId={editing.rowId} onClose={() => setEditing(null)} /> : null}
    </>
  );
}

function TileGrid({ items, counts, disabled, onPick }: { items: EmsListItem[]; counts: Map<string, number>; disabled: boolean; onPick: (item: EmsListItem | null) => void }) {
  return (
    <div className="ems-tile-grid">
      {items.map((item) => (
        <button key={item.id} type="button" className="ems-tile" disabled={disabled} onClick={() => onPick(item)}>
          <span className="ems-tile-label">{item.label}</span>
          <span className="ems-tile-levels">{item.levels.join(" · ")}</span>
          {counts.get(item.label) ? <span className="ems-tile-count">{counts.get(item.label)}</span> : null}
        </button>
      ))}
      <button type="button" className="ems-tile ems-tile-other" disabled={disabled} onClick={() => onPick(null)}>
        <span className="ems-tile-label">Other…</span>
        <span className="ems-tile-levels">Not on the list</span>
      </button>
    </div>
  );
}

function FlowchartPanel({ context, kind }: { context: EmsFieldContext; kind: TreatmentKind }) {
  const [openId, setOpenId] = useState("");
  const [filter, setFilter] = useState("");
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set());
  const toggleGroup = (name: string) =>
    setOpenGroups((current) => {
      const next = new Set(current);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  const isMed = kind === "medications";
  const nameKey = nameKeyOf(kind);
  const timeKey = isMed ? "eMedications.01" : "eProcedures.01";
  const items = useMemo(() => context.lists[kind] ?? [], [context.lists, kind]);
  const rows = rowsOf(context.payload, groupKeyOf(kind)).sort(byTime(timeKey));
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(asText(row[nameKey]), (counts.get(asText(row[nameKey])) ?? 0) + 1);
  const shown = items.filter((item) => item.label.toLowerCase().includes(filter.trim().toLowerCase()));
  const medOutOfRange = (row: EmsRow) => {
    const item = items.find((entry) => entry.label === asText(row[nameKey]));
    return item ? doseOutOfRange(asText(row["eMedications.05"]), asText(row["eMedications.06"]), doseOf(item)) : false;
  };
  const groups = isMed
    ? [["", shown] as const]
    : [...new Set(shown.map((item) => String(item.details.group ?? "Other")))].map((name) => [name, shown.filter((item) => String(item.details.group ?? "Other") === name)] as const);

  return (
    <div className="ems-panel">
      <div className="ems-panel-toolbar">
        <label className="ems-tile-search">
          <Search size={14} aria-hidden="true" />
          <input type="text" placeholder={`Search ${isMed ? "medications" : "procedures"}`} value={filter} onChange={(event) => setFilter(event.target.value)} />
        </label>
      </div>
      {groups.map(([name, list]) => {
        const folded = Boolean(name) && !filter.trim() && !openGroups.has(name);
        return (
          <div key={name || "all"} className="ems-tile-group">
            {name ? (
              <button type="button" className="ems-tile-group-toggle" aria-expanded={!folded} onClick={() => toggleGroup(name)}>
                <ChevronDown size={14} className={folded ? "folded" : ""} aria-hidden="true" />
                {name} <small>({list.length})</small>
              </button>
            ) : null}
            {folded ? null : (
              <TileGrid items={[...list]} counts={counts} disabled={context.disabled} onPick={(item) => setOpenId(addTreatments(context, kind, [item])[0])} />
            )}
          </div>
        );
      })}
      {rows.length > 0 ? (
        <ul className="ems-given-list">
          {rows.map((row) => (
            <li key={row.id}>
              <button type="button" onClick={() => setOpenId(row.id)}>
                <strong>{clockOf(row[timeKey]) || "--:--"}</strong>
                <span>{asText(row[nameKey]) || "Unnamed"}</span>
                <small className={isMed && medOutOfRange(row) ? "ems-dose-out" : undefined}>
                  {isMed
                    ? [
                        `${asText(row["eMedications.05"])} ${unitShort(asText(row["eMedications.06"]))}`.trim(),
                        asText(row[DOSE_CONFIRM_KEY]) === "pending" ? "confirm dose" : "",
                        asText(row["eMedications.09"]),
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : [asText(row["eProcedures.06"]) === "9923003" ? "Successful" : asText(row["eProcedures.06"]) === "9923001" ? "Unsuccessful" : "", asText(row["eProcedures.09"])]
                        .filter(Boolean)
                        .join(" · ")}
                </small>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {openId ? <TreatmentEditor context={context} kind={kind} rowId={openId} onClose={() => setOpenId("")} /> : null}
    </div>
  );
}

export function MedicationsPanel({ context }: { context: EmsFieldContext }) {
  return <FlowchartPanel context={context} kind="medications" />;
}

export function ProceduresPanel({ context }: { context: EmsFieldContext }) {
  return <FlowchartPanel context={context} kind="procedures" />;
}
