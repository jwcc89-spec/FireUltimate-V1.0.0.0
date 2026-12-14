import { useEffect, useState, type ReactNode } from "react";
import { Plus, Trash2, X } from "lucide-react";
import type { EmsRow } from "../../api/ems";
import {
  EXAM_NOT_ASSESSED,
  VITALS_GROUP,
  asList,
  asText,
  fieldOptions,
  rowsOf,
  type EmsGroup,
} from "../../ems/emsForm";
import {
  CPSS_ITEMS,
  RACE_ITEMS,
  VITAL_CATEGORY_LABELS,
  byTime,
  cincinnatiResult,
  clockOf,
  draftNarrative,
  isAbnormal,
  raceScore,
  strokeText,
  utoVitals,
  vitalCategoryFilled,
  type VitalCategory,
} from "../../ems/emsClinical";

const CATEGORY_COUNT = Object.keys(VITAL_CATEGORY_LABELS).length;
import { NerisFlatMultiOptionSelect, NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import { EmsField, type EmsFieldContext } from "./EmsFields";
import { addRow, nowStamp, removeRow } from "./emsRows";
import { VitalsEditor } from "./EmsVitalsEditor";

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
  { key: "stroke", label: "Stroke" },
];

/** Which vital box each column belongs to, so a box marked Unable to Obtain shows UTO. */
const COLUMN_CATEGORY: Record<string, VitalCategory> = {
  bp: "bp",
  "eVitals.10": "pulse",
  "eVitals.14": "resp",
  "eVitals.12": "spo2",
  "eVitals.16": "spo2",
  "eVitals.18": "temp",
  "eVitals.24": "temp",
  "eVitals.23": "scoring",
  "eVitals.27": "pain",
  stroke: "stroke",
};

function vitalCell(row: EmsRow, key: string): { text: string; abnormal: boolean } {
  const category = COLUMN_CATEGORY[key];
  if (category && utoVitals(row).includes(category) && !vitalCategoryFilled(row, category)) return { text: "UTO", abnormal: false };
  if (key === "stroke") {
    const text = strokeText(row);
    return { text, abnormal: asText(row["eVitals.29"]) === "3329005" };
  }
  if (key === "bp") {
    const sbp = asText(row["eVitals.06"]);
    const dbp = asText(row["eVitals.07"]);
    return { text: sbp ? `${sbp}/${dbp || "P"}` : "", abnormal: isAbnormal("eVitals.06", sbp) || isAbnormal("eVitals.07", dbp) };
  }
  if (key === "eVitals.24") {
    const f = asText(row["custom.tempF"]);
    return { text: f ? `${f}°F` : asText(row[key]) ? `${asText(row[key])}°C` : "", abnormal: isAbnormal(key, row[key]) };
  }
  if (key === "eVitals.18" && asText(row["custom.glucoseFlag"])) return { text: asText(row["custom.glucoseFlag"]), abnormal: true };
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
                  {utoVitals(row).length === CATEGORY_COUNT ? (
                    <td colSpan={VITAL_COLUMNS.length} className="ems-uto-cell">
                      Unable to obtain
                    </td>
                  ) : null}
                  {utoVitals(row).length === CATEGORY_COUNT ? null : VITAL_COLUMNS.map((column) => {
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
      {open ? (
        <VitalsEditor
          context={context}
          rowId={open.id}
          total={rows.length}
          onClose={() => setOpenId("")}
          onDelete={() => {
            removeRow(context, VITALS_GROUP, open.id);
            setOpenId("");
          }}
        />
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

const REPERFUSION_KEY = "custom.strokeReperfusion";

/** Reperfusion Checklist (eVitals.31) answered next to the stroke scale; it goes into the vital signs row with the result. */
function ReperfusionPick({ context }: { context: EmsFieldContext }) {
  const options = fieldOptions({ key: "eVitals.31" });
  return (
    <div className="ems-scale-item">
      <label className="ems-field-label" htmlFor="ems-reperfusion">
        Reperfusion Checklist
      </label>
      <NerisFlatSingleOptionSelect
        inputId="ems-reperfusion"
        value={asText(context.payload[REPERFUSION_KEY])}
        options={options}
        usePortal
        allowClear
        disabled={context.disabled}
        placeholder="Select the checklist result"
        onChange={(next) => context.patch({ [REPERFUSION_KEY]: next })}
      />
      <small className="field-hint">Saved with the stroke vital signs when you click Record in Vitals.</small>
    </div>
  );
}

function recordStrokeVitals(context: EmsFieldContext, type: string, result: string, score: string) {
  const reperfusion = asText(context.payload[REPERFUSION_KEY]);
  addRow(context, VITALS_GROUP, {
    ...(reperfusion ? { "eVitals.31": reperfusion } : {}),
    "eVitals.01": nowStamp(),
    "eVitals.02": "9923001",
    "eVitals.30": type,
    "eVitals.29": result,
    ...(score ? { "eVitals.34": score } : {}),
  });
}

/** `embedded`: shown inside a vital set (Vitals > Stroke Scale), which takes the result itself, so no Record button. */
export function CincinnatiPanel({ context, embedded = false }: { context: EmsFieldContext; embedded?: boolean }) {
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
      <ReperfusionPick context={context} />
      <div className={`ems-scale-result${result === "Positive" ? " positive" : ""}`}>
        <span>Result</span>
        <strong>{result || "Score all three items"}</strong>
        {embedded ? null : (
          <button
            type="button"
            className="secondary-button compact-button"
            disabled={disabled || !result}
            onClick={() => recordStrokeVitals(context, "3330001", result === "Positive" ? "3329005" : "3329001", "")}
          >
            Record in Vitals
          </button>
        )}
      </div>
    </div>
  );
}

export function RacePanel({ context, embedded = false }: { context: EmsFieldContext; embedded?: boolean }) {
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
      <ReperfusionPick context={context} />
      <div className={`ems-scale-result${score !== null && score >= 5 ? " positive" : ""}`}>
        <span>RACE Score</span>
        <strong>{score === null ? "Score all five items" : `${score} / 9${score >= 5 ? " – Suspect large vessel occlusion" : ""}`}</strong>
        {embedded ? null : (
          <button
            type="button"
            className="secondary-button compact-button"
            disabled={disabled || score === null}
            onClick={() => recordStrokeVitals(context, "3330021", score !== null && score >= 5 ? "3329005" : "3329001", String(score ?? ""))}
          >
            Record in Vitals
          </button>
        )}
      </div>
    </div>
  );
}
