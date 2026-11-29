import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Plus, Search, Trash2, X } from "lucide-react";
import type { EmsListItem, EmsRow } from "../../api/ems";
import {
  ADVANCED_AIRWAY_CODES,
  EXAM_NOT_ASSESSED,
  MEDICATIONS_GROUP,
  PROCEDURES_GROUP,
  VASCULAR_ACCESS_CODES,
  VITALS_GROUP,
  asList,
  asText,
  fieldOptions,
  rowsOf,
  type EmsFieldDef,
  type EmsGroup,
} from "../../ems/emsForm";
import {
  CPSS_ITEMS,
  RACE_ITEMS,
  byTime,
  cincinnatiResult,
  clockOf,
  draftNarrative,
  gcsTotal,
  isAbnormal,
  raceScore,
  timelineOf,
} from "../../ems/emsClinical";
import { NerisFlatMultiOptionSelect } from "../../NerisFlatSelects";
import { EmsField, type EmsFieldContext } from "./EmsFields";
import { addRow, nowStamp, removeRow, rowContext } from "./emsRows";

export function EmsDrawer({
  title,
  subtitle,
  onClose,
  onDelete,
  disabled,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  onDelete?: () => void;
  disabled: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="ems-drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="ems-drawer" role="dialog" aria-label={title}>
        <header className="ems-drawer-header">
          <div>
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <button type="button" className="ems-icon-button" aria-label="Close" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="ems-drawer-body">{children}</div>
        <footer className="ems-drawer-footer">
          {onDelete ? (
            <button
              type="button"
              className="secondary-button compact-button maintenance-icon-button"
              disabled={disabled}
              onClick={() => {
                if (window.confirm("Remove this entry?")) onDelete();
              }}
            >
              <Trash2 size={14} aria-hidden="true" /> Remove
            </button>
          ) : (
            <span />
          )}
          <button type="button" className="primary-button compact-button" onClick={onClose}>
            Done
          </button>
        </footer>
      </aside>
    </div>
  );
}

function DrawerSection({ title, fields, context, row }: { title: string; fields: EmsFieldDef[]; context: EmsFieldContext; row: EmsRow }) {
  return (
    <section className="ems-drawer-section">
      <h3>{title}</h3>
      <div className="ems-ehr-fields">
        {fields.map((field) => (
          <EmsField key={field.key} field={field} context={context} notApplicable={Boolean(field.applies && !field.applies(row))} />
        ))}
      </div>
    </section>
  );
}

const scored = (key: string) => fieldOptions({ key }).map((option) => (/^\d$/.test(option.value) ? { ...option, label: `${option.value} – ${option.label}` } : option));

const VITAL_SECTIONS: { title: string; fields: EmsFieldDef[] }[] = [
  { title: "Time", fields: [{ key: "eVitals.01", label: "Time Taken" }, { key: "eVitals.02", label: "Prior to This Unit's Care (PTA)" }] },
  {
    title: "Blood Pressure",
    fields: [
      { key: "eVitals.06", label: "Systolic", kind: "number", half: true },
      { key: "eVitals.07", label: "Diastolic", kind: "number", half: true },
      { key: "eVitals.08", label: "Method" },
    ],
  },
  {
    title: "Pulse",
    fields: [
      { key: "eVitals.10", label: "Heart Rate", kind: "number", half: true },
      { key: "eVitals.13", label: "Rhythm", half: true },
      { key: "eVitals.11", label: "Method" },
    ],
  },
  {
    title: "Respirations",
    fields: [
      { key: "eVitals.14", label: "Respiratory Rate", kind: "number", half: true },
      { key: "eVitals.12", label: "SpO2 (%)", kind: "number", half: true },
      { key: "eVitals.16", label: "EtCO2 (mmHg)", kind: "number", half: true },
      { key: "eVitals.15", label: "Respiratory Effort" },
    ],
  },
  {
    title: "Glucose & Temperature",
    fields: [
      { key: "eVitals.18", label: "Blood Glucose (mg/dL)", kind: "number", half: true },
      { key: "eVitals.24", label: "Temperature (°C)", kind: "number", half: true },
      { key: "eVitals.25", label: "Temperature Method" },
    ],
  },
  {
    title: "Glasgow Coma Scale",
    fields: [
      { key: "eVitals.19", label: "Eye", kind: "select", options: scored("eVitals.19") },
      { key: "eVitals.20", label: "Verbal", kind: "select", options: scored("eVitals.20") },
      { key: "eVitals.21", label: "Motor", kind: "select", options: scored("eVitals.21") },
      { key: "eVitals.23", label: "GCS Total (calculated)", kind: "readonly" },
      { key: "eVitals.22", label: "Qualifier", kind: "multi" },
    ],
  },
  { title: "Responsiveness", fields: [{ key: "eVitals.26", label: "AVPU" }] },
  { title: "ECG", fields: [{ key: "eVitals.03", label: "Cardiac Rhythm", kind: "multi" }, { key: "eVitals.04", label: "ECG Type" }] },
  {
    title: "Stroke Scale",
    fields: [
      { key: "eVitals.30", label: "Stroke Scale Type" },
      { key: "eVitals.29", label: "Result", half: true },
      { key: "eVitals.34", label: "Score", kind: "number", half: true },
    ],
  },
];

const deriveVitals = (row: EmsRow): Partial<EmsRow> => ({ "eVitals.23": gcsTotal(row) });

function PainScale({ context }: { context: EmsFieldContext }) {
  const value = asText(context.payload["eVitals.27"]);
  return (
    <section className="ems-drawer-section">
      <h3>Pain</h3>
      <div className="ems-pain-row" role="group" aria-label="Pain score 0 to 10">
        {Array.from({ length: 11 }, (_, score) => (
          <button
            key={score}
            type="button"
            className={`ems-pain-button pain-${score}${value === String(score) ? " selected" : ""}`}
            disabled={context.disabled}
            onClick={() => context.patch({ "eVitals.27": value === String(score) ? "" : String(score) })}
          >
            {score}
          </button>
        ))}
      </div>
      <div className="ems-ehr-fields">
        <EmsField field={{ key: "eVitals.28", label: "Pain Scale Type" }} context={context} />
      </div>
    </section>
  );
}

const VITAL_COLUMNS: { key: string; label: string }[] = [
  { key: "bp", label: "BP" },
  { key: "eVitals.10", label: "HR" },
  { key: "eVitals.14", label: "RR" },
  { key: "eVitals.12", label: "SpO2" },
  { key: "eVitals.16", label: "EtCO2" },
  { key: "eVitals.18", label: "BGL" },
  { key: "eVitals.24", label: "Temp" },
  { key: "eVitals.23", label: "GCS" },
  { key: "eVitals.26", label: "AVPU" },
  { key: "eVitals.27", label: "Pain" },
];

function vitalCell(row: EmsRow, key: string): { text: string; abnormal: boolean } {
  if (key === "bp") {
    const sbp = asText(row["eVitals.06"]);
    const dbp = asText(row["eVitals.07"]);
    return { text: sbp ? `${sbp}/${dbp || "P"}` : "", abnormal: isAbnormal("eVitals.06", sbp) || isAbnormal("eVitals.07", dbp) };
  }
  if (key === "eVitals.26") {
    const code = asText(row[key]);
    return { text: { "3326001": "A", "3326003": "V", "3326005": "P", "3326007": "U" }[code] ?? "", abnormal: Boolean(code) && code !== "3326001" };
  }
  return { text: asText(row[key]), abnormal: isAbnormal(key, row[key]) };
}

export function VitalsPanel({ context }: { context: EmsFieldContext }) {
  const [openId, setOpenId] = useState("");
  const rows = rowsOf(context.payload, VITALS_GROUP).sort(byTime("eVitals.01"));
  const open = rows.find((row) => row.id === openId);
  const add = () => setOpenId(addRow(context, VITALS_GROUP, { "eVitals.01": nowStamp(), "eVitals.02": "9923001" }));
  const rowCtx = open ? rowContext(context, VITALS_GROUP, open.id, deriveVitals) : null;

  return (
    <div className="ems-panel">
      <div className="ems-panel-toolbar">
        <span className="field-hint">{rows.length ? `${rows.length} set${rows.length === 1 ? "" : "s"} recorded. Click a row to edit.` : "No vitals yet."}</span>
        <button type="button" className="primary-button compact-button maintenance-icon-button" disabled={context.disabled} onClick={add}>
          <Plus size={14} aria-hidden="true" /> Add Vitals
        </button>
      </div>
      {rows.length > 0 ? (
        <div className="ems-table-scroll">
          <table className="ems-vitals-table">
            <thead>
              <tr>
                <th>Time</th>
                {VITAL_COLUMNS.map((column) => (
                  <th key={column.key}>{column.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} onClick={() => setOpenId(row.id)} tabIndex={0} onKeyDown={(event) => event.key === "Enter" && setOpenId(row.id)}>
                  <td>
                    {clockOf(row["eVitals.01"]) || "--:--"}
                    {asText(row["eVitals.02"]) === "9923003" ? <span className="ems-pta">PTA</span> : null}
                  </td>
                  {VITAL_COLUMNS.map((column) => {
                    const cell = vitalCell(row, column.key);
                    return (
                      <td key={column.key} className={cell.abnormal ? "abnormal" : undefined}>
                        {cell.text || "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {open && rowCtx ? (
        <EmsDrawer
          title="Vital Signs"
          subtitle={clockOf(open["eVitals.01"]) ? `Taken ${clockOf(open["eVitals.01"])}` : undefined}
          disabled={context.disabled}
          onClose={() => setOpenId("")}
          onDelete={() => {
            removeRow(context, VITALS_GROUP, open.id);
            setOpenId("");
          }}
        >
          {VITAL_SECTIONS.slice(0, 7).map((section) => (
            <DrawerSection key={section.title} title={section.title} fields={section.fields} context={rowCtx} row={open} />
          ))}
          <PainScale context={rowCtx} />
          {VITAL_SECTIONS.slice(7).map((section) => (
            <DrawerSection key={section.title} title={section.title} fields={section.fields} context={rowCtx} row={open} />
          ))}
        </EmsDrawer>
      ) : null}
    </div>
  );
}

const TREND_ROWS: { key: string; label: string }[] = [
  { key: "eVitals.06", label: "Systolic BP" },
  { key: "eVitals.07", label: "Diastolic BP" },
  { key: "eVitals.10", label: "Heart Rate" },
  { key: "eVitals.14", label: "Resp. Rate" },
  { key: "eVitals.12", label: "SpO2" },
  { key: "eVitals.16", label: "EtCO2" },
  { key: "eVitals.18", label: "Glucose" },
  { key: "eVitals.24", label: "Temp" },
  { key: "eVitals.23", label: "GCS" },
  { key: "eVitals.27", label: "Pain" },
];

export function VitalsTrend({ context }: { context: EmsFieldContext }) {
  const rows = rowsOf(context.payload, VITALS_GROUP).sort(byTime("eVitals.01"));
  if (rows.length < 2) return <p className="field-hint">Add two or more vital sets to see the trend.</p>;
  return (
    <div className="ems-table-scroll">
      <table className="ems-vitals-table ems-trend-table">
        <thead>
          <tr>
            <th />
            {rows.map((row) => (
              <th key={row.id}>{clockOf(row["eVitals.01"]) || "--:--"}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {TREND_ROWS.map((trend) => {
            const values = rows.map((row) => Number(asText(row[trend.key])));
            return (
              <tr key={trend.key}>
                <th>{trend.label}</th>
                {rows.map((row, index) => {
                  const text = asText(row[trend.key]);
                  const previous = index > 0 ? values[index - 1] : NaN;
                  const arrow = text && Number.isFinite(previous) && asText(rows[index - 1][trend.key]) ? (values[index] > previous ? "▲" : values[index] < previous ? "▼" : "") : "";
                  return (
                    <td key={row.id} className={isAbnormal(trend.key, text) ? "abnormal" : undefined}>
                      {text || "—"} {arrow ? <small className="ems-trend-arrow">{arrow}</small> : null}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const MEDICATION_FIELDS: EmsFieldDef[] = [
  { key: "custom.medicationName", label: "Medication", kind: "text" },
  { key: "eMedications.01", label: "Time Given" },
  { key: "eMedications.02", label: "Given Prior to This Unit's Care (PTA)" },
  { key: "eMedications.05", label: "Dose", kind: "number", half: true },
  { key: "eMedications.06", label: "Dose Units", half: true },
  { key: "eMedications.04", label: "Route" },
  { key: "eMedications.07", label: "Response" },
  { key: "eMedications.08", label: "Complications", kind: "multi" },
  { key: "eMedications.09", label: "Given By", kind: "crew" },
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
  { key: "eProcedures.09", label: "Performed By", kind: "crew" },
  { key: "eProcedures.11", label: "Authorization" },
];

function primaryCrewName(context: EmsFieldContext): string {
  const crew = rowsOf(context.payload, "eCrew.CrewGroup");
  const primary = crew.find((row) => asList(row["eCrew.03"]).includes("2403011")) ?? crew[0];
  return primary ? asText(primary["eCrew.01"]) : "";
}

function TileGrid({
  items,
  counts,
  disabled,
  onPick,
}: {
  items: EmsListItem[];
  counts: Map<string, number>;
  disabled: boolean;
  onPick: (item: EmsListItem | null) => void;
}) {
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

function FlowchartPanel({
  context,
  kind,
}: {
  context: EmsFieldContext;
  kind: "medications" | "procedures";
}) {
  const [openId, setOpenId] = useState("");
  const [filter, setFilter] = useState("");
  const isMed = kind === "medications";
  const groupKey = isMed ? MEDICATIONS_GROUP : PROCEDURES_GROUP;
  const nameKey = isMed ? "custom.medicationName" : "custom.procedureName";
  const timeKey = isMed ? "eMedications.01" : "eProcedures.01";
  const codeKey = isMed ? "eMedications.03" : "eProcedures.03";
  const items = useMemo(() => context.lists[kind] ?? [], [context.lists, kind]);
  const rows = rowsOf(context.payload, groupKey).sort(byTime(timeKey));
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(asText(row[nameKey]), (counts.get(asText(row[nameKey])) ?? 0) + 1);
  const shown = items.filter((item) => item.label.toLowerCase().includes(filter.trim().toLowerCase()));
  const groups = isMed ? [["", shown] as const] : [...new Set(shown.map((item) => String(item.details.group ?? "Other")))].map((name) => [name, shown.filter((item) => String(item.details.group ?? "Other") === name)] as const);
  const open = rows.find((row) => row.id === openId);
  const openItem = open ? items.find((item) => item.label === asText(open[nameKey])) : undefined;

  const pick = (item: EmsListItem | null) => {
    const by = primaryCrewName(context);
    const base: Omit<EmsRow, "id"> = {
      [timeKey]: nowStamp(),
      [nameKey]: item?.label ?? "",
      [codeKey]: item?.code ?? "",
      [isMed ? "eMedications.02" : "eProcedures.02"]: "9923001",
      ...(by ? { [isMed ? "eMedications.09" : "eProcedures.09"]: by } : {}),
      ...(isMed ? { "eMedications.11": "9918005" } : { "eProcedures.11": "9918005" }),
    };
    setOpenId(addRow(context, groupKey, base));
  };

  const rowCtx = open ? rowContext(context, groupKey, open.id) : null;
  const routes = openItem?.details.routes as Record<string, string> | undefined;

  return (
    <div className="ems-panel">
      <div className="ems-panel-toolbar">
        <label className="ems-tile-search">
          <Search size={14} aria-hidden="true" />
          <input type="text" placeholder={`Search ${isMed ? "medications" : "procedures"}`} value={filter} onChange={(event) => setFilter(event.target.value)} />
        </label>
      </div>
      {groups.map(([name, list]) => (
        <div key={name || "all"} className="ems-tile-group">
          {name ? <h4>{name}</h4> : null}
          <TileGrid items={[...list]} counts={counts} disabled={context.disabled} onPick={pick} />
        </div>
      ))}
      {rows.length > 0 ? (
        <ul className="ems-given-list">
          {rows.map((row) => (
            <li key={row.id}>
              <button type="button" onClick={() => setOpenId(row.id)}>
                <strong>{clockOf(row[timeKey]) || "--:--"}</strong>
                <span>{asText(row[nameKey]) || "Unnamed"}</span>
                <small>
                  {isMed
                    ? [asText(row["eMedications.05"]), asText(row["eMedications.09"])].filter(Boolean).join(" · ")
                    : [asText(row["eProcedures.06"]) === "9923003" ? "Successful" : asText(row["eProcedures.06"]) === "9923001" ? "Unsuccessful" : "", asText(row["eProcedures.09"])]
                        .filter(Boolean)
                        .join(" · ")}
                </small>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {open && rowCtx ? (
        <EmsDrawer
          title={asText(open[nameKey]) || (isMed ? "Medication" : "Procedure")}
          subtitle={routes ? `Region VII: ${Object.entries(routes).map(([level, route]) => `${level} ${route}`).join(" · ")}` : undefined}
          disabled={context.disabled}
          onClose={() => setOpenId("")}
          onDelete={() => {
            removeRow(context, groupKey, open.id);
            setOpenId("");
          }}
        >
          <DrawerSection title="Details" fields={isMed ? MEDICATION_FIELDS : PROCEDURE_FIELDS} context={rowCtx} row={open} />
        </EmsDrawer>
      ) : null}
    </div>
  );
}

export function MedicationsPanel({ context }: { context: EmsFieldContext }) {
  return <FlowchartPanel context={context} kind="medications" />;
}

export function ProceduresPanel({ context }: { context: EmsFieldContext }) {
  return <FlowchartPanel context={context} kind="procedures" />;
}

export function TimelinePanel({ context }: { context: EmsFieldContext }) {
  const events = timelineOf(context.payload);
  if (events.length === 0) return <p className="field-hint">Times, vitals, medications and procedures appear here in order.</p>;
  return (
    <ol className="ems-timeline">
      {events.map((event, index) => (
        <li key={`${event.kind}-${index}`} className={`kind-${event.kind.toLowerCase()}`}>
          <span className="ems-timeline-time">{clockOf(event.time) || "--:--"}</span>
          <span className="ems-timeline-kind">{event.kind}</span>
          <span>{event.text}</span>
        </li>
      ))}
    </ol>
  );
}

export function ExamRegion({ group, context }: { group: EmsGroup; context: EmsFieldContext }) {
  const exam = group.exam;
  if (!exam) return null;
  const { payload, disabled, patch } = context;
  const options = exam.options ?? fieldOptions({ key: exam.key });
  const normal = options.find((option) => option.label === "Normal" || option.label.startsWith("Normal Baseline"));
  const selected = asList(payload[exam.key]);
  const notAssessedList = asList(payload[EXAM_NOT_ASSESSED]);
  const notAssessed = notAssessedList.includes(exam.key);
  const isNormal = Boolean(normal) && selected.length === 1 && selected[0] === normal?.value;
  const findings = options.filter((option) => option.value !== normal?.value);
  const known = new Set(findings.map((option) => option.value));
  const inputId = `ems-exam-${group.id}`;

  const setNotAssessed = (on: boolean) =>
    patch({
      [EXAM_NOT_ASSESSED]: on ? [...notAssessedList.filter((key) => key !== exam.key), exam.key] : notAssessedList.filter((key) => key !== exam.key),
      ...(on ? { [exam.key]: [] } : {}),
    });

  return (
    <div className="ems-exam-region">
      <div className="neris-single-choice-row" role="group" aria-label={`${group.label} quick answers`}>
        {normal ? (
          <button
            type="button"
            className={`neris-single-choice-button${isNormal ? " selected" : ""}`}
            disabled={disabled}
            onClick={() => patch({ [exam.key]: isNormal ? [] : [normal.value], [EXAM_NOT_ASSESSED]: notAssessedList.filter((key) => key !== exam.key) })}
          >
            Normal
          </button>
        ) : null}
        <button
          type="button"
          className={`neris-single-choice-button${notAssessed ? " selected" : ""}`}
          disabled={disabled}
          onClick={() => setNotAssessed(!notAssessed)}
        >
          Not Assessed
        </button>
      </div>
      {notAssessed ? (
        <div className="ems-field ems-field-na">
          <span className="ems-field-label">Findings</span>
          <div className="ems-na-line">Not Assessed</div>
        </div>
      ) : (
        <div className="ems-ehr-fields">
          {exam.locationKey ? <EmsField field={{ key: exam.locationKey, label: "Location" }} context={context} /> : null}
          <div className="ems-field">
            <label className="ems-field-label" htmlFor={inputId}>
              Findings
            </label>
            <NerisFlatMultiOptionSelect
              inputId={inputId}
              value={selected.filter((code) => known.has(code)).join(",")}
              options={findings}
              usePortal
              disabled={disabled}
              placeholder={isNormal ? "Normal (pick findings to change)" : "Pick findings"}
              searchPlaceholder="Search..."
              onChange={(next) => patch({ [exam.key]: next.split(",").filter((code) => known.has(code)) })}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function NarrativePanel({ context }: { context: EmsFieldContext }) {
  const { payload, disabled, patch } = context;
  const text = asText(payload["eNarrative.01"]);
  const write = () => {
    if (text.trim() && !window.confirm("Replace the current narrative with a new draft built from the chart?")) return;
    patch({ "eNarrative.01": draftNarrative(payload) });
  };
  return (
    <div className="ems-panel">
      <div className="ems-panel-toolbar">
        <span className="field-hint">Write Draft fills in dispatch, complaint, history, assessment, treatment and disposition from what you charted. Read and edit it before submitting.</span>
        <button type="button" className="secondary-button compact-button" disabled={disabled} onClick={write}>
          Write Draft
        </button>
      </div>
      <textarea
        id="ems-eNarrative-01"
        className="ems-narrative-text"
        rows={18}
        maxLength={50000}
        value={text}
        disabled={disabled}
        placeholder="Describe the call: what you found, what you did, and how the patient responded."
        onChange={(event) => patch({ "eNarrative.01": event.target.value })}
      />
      <small className="field-hint">{text.length.toLocaleString()} / 50,000 characters</small>
    </div>
  );
}

function recordStrokeVitals(context: EmsFieldContext, type: string, result: string, score: string) {
  addRow(context, VITALS_GROUP, {
    "eVitals.01": nowStamp(),
    "eVitals.02": "9923001",
    "eVitals.30": type,
    "eVitals.29": result,
    ...(score ? { "eVitals.34": score } : {}),
  });
}

export function CincinnatiPanel({ context }: { context: EmsFieldContext }) {
  const { payload, disabled, patch } = context;
  const result = cincinnatiResult(payload);
  return (
    <div className="ems-panel">
      {CPSS_ITEMS.map((item) => {
        const value = asText(payload[item.key]);
        return (
          <div key={item.key} className="ems-scale-item">
            <span className="ems-field-label">{item.label}</span>
            <div className="neris-single-choice-row">
              {(["normal", "abnormal"] as const).map((choice) => (
                <button
                  key={choice}
                  type="button"
                  className={`neris-single-choice-button${value === choice ? " selected" : ""}`}
                  disabled={disabled}
                  onClick={() => patch({ [item.key]: value === choice ? "" : choice })}
                >
                  {choice === "normal" ? "Normal" : "Abnormal"}
                  <small>{choice === "normal" ? item.normal : item.abnormal}</small>
                </button>
              ))}
            </div>
          </div>
        );
      })}
      <div className={`ems-scale-result${result === "Positive" ? " positive" : ""}`}>
        <span>Result</span>
        <strong>{result || "Score all three items"}</strong>
        <button
          type="button"
          className="secondary-button compact-button"
          disabled={disabled || !result}
          onClick={() => recordStrokeVitals(context, "3330001", result === "Positive" ? "3329005" : "3329001", "")}
        >
          Record in Vitals
        </button>
      </div>
    </div>
  );
}

export function RacePanel({ context }: { context: EmsFieldContext }) {
  const { payload, disabled, patch } = context;
  const score = raceScore(payload);
  return (
    <div className="ems-panel">
      {RACE_ITEMS.map((item) => {
        const value = asText(payload[item.key]);
        return (
          <div key={item.key} className="ems-scale-item">
            <span className="ems-field-label">{item.label}</span>
            <div className="neris-single-choice-row">
              {item.options.map((option) => (
                <button
                  key={option.score}
                  type="button"
                  className={`neris-single-choice-button${value === String(option.score) ? " selected" : ""}`}
                  disabled={disabled}
                  onClick={() => patch({ [item.key]: value === String(option.score) ? "" : String(option.score) })}
                >
                  {option.score} – {option.label}
                </button>
              ))}
            </div>
          </div>
        );
      })}
      <div className={`ems-scale-result${score !== null && score >= 5 ? " positive" : ""}`}>
        <span>RACE Score</span>
        <strong>{score === null ? "Score all five items" : `${score} / 9${score >= 5 ? " – Suspect large vessel occlusion" : ""}`}</strong>
        <button
          type="button"
          className="secondary-button compact-button"
          disabled={disabled || score === null}
          onClick={() => recordStrokeVitals(context, "3330021", score !== null && score >= 5 ? "3329005" : "3329001", String(score ?? ""))}
        >
          Record in Vitals
        </button>
      </div>
    </div>
  );
}
