import { useState } from "react";
import { ChevronDown, ChevronRight, Plus, Trash2, X, Zap } from "lucide-react";
import type { EmsRow } from "../../api/ems";
import { ASSESSMENT_GROUP, fieldOptions, rowsOf } from "../../ems/emsForm";
import {
  EXAM_AREAS,
  areaState,
  newAssessment,
  normalCode,
  ongoingAssessment,
  quickAxPatch,
  regionEntries,
  regionText,
  setRegionEntries,
  type ExamAreaDef,
  type ExamEntry,
  type ExamRegionDef,
} from "../../ems/emsExam";
import { clockOf } from "../../ems/emsClinical";
import { NerisFlatMultiOptionSelect, NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import { EmsField, type EmsFieldContext } from "./EmsFields";
import { newRowId, nowStamp, rowContext } from "./emsRows";

/** Findings and location pickers for one row of an assessment (Skin, or Lung Sounds with Left/Right/Bilateral). */
function RegionEditor({ region, context, idPrefix }: { region: ExamRegionDef; context: EmsFieldContext; idPrefix: string }) {
  const { payload, disabled, patch } = context;
  const entries = regionEntries(payload, region);
  const normal = normalCode(region.key);
  const findingOptions = fieldOptions({ key: region.key }).filter((option) => option.value !== normal);
  const known = new Set(findingOptions.map((option) => option.value));
  const locationOptions = region.locationKey ? fieldOptions({ key: region.locationKey }) : [];
  const write = (next: ExamEntry[]) => patch(setRegionEntries(region, next));

  if (!region.group) {
    const entry = entries[0];
    const isNormal = Boolean(normal) && entry?.findings.length === 1 && entry.findings[0] === normal;
    return (
      <div className="ems-exam-editor">
        <div className="neris-single-choice-row" role="group" aria-label={`${region.label} quick answers`}>
          {normal ? (
            <button
              type="button"
              className={`neris-single-choice-button${isNormal ? " selected" : ""}`}
              disabled={disabled}
              onClick={() => write(isNormal ? [] : [{ id: region.id, location: "", findings: [normal] }])}
            >
              Normal
            </button>
          ) : null}
          <button
            type="button"
            className={`neris-single-choice-button${entries.length === 0 ? " selected" : ""}`}
            disabled={disabled}
            onClick={() => write([])}
          >
            Not Assessed
          </button>
        </div>
        <NerisFlatMultiOptionSelect
          inputId={`${idPrefix}-findings`}
          value={(entry?.findings ?? []).filter((code) => known.has(code)).join(",")}
          options={findingOptions}
          usePortal
          disabled={disabled}
          placeholder={isNormal ? "Normal (pick findings to change)" : "Pick findings"}
          searchPlaceholder="Search..."
          onChange={(next) => {
            const findings = next.split(",").filter((code) => known.has(code));
            write(findings.length ? [{ id: region.id, location: "", findings }] : []);
          }}
        />
      </div>
    );
  }

  const toggleLocation = (code: string) => {
    const present = entries.find((entry) => entry.location === code);
    write(present ? entries.filter((entry) => entry !== present) : [...entries, { id: newRowId(), location: code, findings: [] }]);
  };
  const change = (id: string, changes: Partial<ExamEntry>) => write(entries.map((entry) => (entry.id === id ? { ...entry, ...changes } : entry)));

  return (
    <div className="ems-exam-editor">
      {region.presets ? (
        <div className="neris-single-choice-row" role="group" aria-label={`${region.label} locations`}>
          {region.presets.map((preset) => (
            <button
              key={preset.code}
              type="button"
              className={`neris-single-choice-button${entries.some((entry) => entry.location === preset.code) ? " selected" : ""}`}
              disabled={disabled}
              onClick={() => toggleLocation(preset.code)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      ) : null}
      {entries.length === 0 ? <p className="field-hint">Not Assessed. {region.presets ? "Tap a location above or add one." : "Add a location to chart findings."}</p> : null}
      {entries.map((entry, index) => {
        const isNormal = Boolean(normal) && entry.findings.length === 1 && entry.findings[0] === normal;
        return (
          <div key={entry.id} className="ems-exam-entry">
            <div className="ems-exam-entry-head">
              <NerisFlatSingleOptionSelect
                inputId={`${idPrefix}-loc-${index}`}
                value={entry.location}
                options={locationOptions}
                usePortal
                allowClear
                disabled={disabled}
                placeholder="Location"
                onChange={(next) => change(entry.id, { location: next })}
              />
              {normal ? (
                <button
                  type="button"
                  className={`neris-single-choice-button${isNormal ? " selected" : ""}`}
                  disabled={disabled}
                  onClick={() => change(entry.id, { findings: isNormal ? [] : [normal] })}
                >
                  Normal
                </button>
              ) : null}
              <button
                type="button"
                className="secondary-button compact-button ems-row-remove"
                aria-label={`Remove ${region.label} location ${index + 1}`}
                disabled={disabled}
                onClick={() => write(entries.filter((other) => other.id !== entry.id))}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
            <NerisFlatMultiOptionSelect
              inputId={`${idPrefix}-find-${index}`}
              value={entry.findings.filter((code) => known.has(code)).join(",")}
              options={findingOptions}
              usePortal
              disabled={disabled}
              placeholder={isNormal ? "Normal (pick findings to change)" : "Pick findings"}
              searchPlaceholder="Search..."
              onChange={(next) => change(entry.id, { findings: next.split(",").filter((code) => known.has(code)) })}
            />
          </div>
        );
      })}
      <button
        type="button"
        className="secondary-button compact-button maintenance-icon-button"
        disabled={disabled}
        onClick={() => write([...entries, { id: newRowId(), location: "", findings: [] }])}
      >
        <Plus size={14} aria-hidden="true" /> Add Location
      </button>
    </div>
  );
}

/** The Quick Ax pop-up: nine cards, each with the area's normal answer or Not Assessed, and Assess >> for the detail rows. */
function QuickAxDialog({
  context,
  onAssess,
  onClose,
}: {
  context: EmsFieldContext;
  onAssess: (area: ExamAreaDef) => void;
  onClose: () => void;
}) {
  const { payload, disabled, patch } = context;
  return (
    <div className="ems-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="ems-quickax-modal" role="dialog" aria-label="Quick Ax">
        <header className="ems-picker-header">
          <h2>Quick Ax</h2>
          <button type="button" className="ems-icon-button" aria-label="Close Quick Ax" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <p className="field-hint ems-quickax-note">
          Normal Baseline and No Abnormalities fill that area with the NEMSIS normal answer. No Abnormalities means every listed problem for the area was checked and not found.
        </p>
        <div className="ems-quickax-grid">
          {EXAM_AREAS.map((area) => {
            const state = areaState(payload, area);
            return (
              <div key={area.id} className={`ems-quickax-card state-${state}`}>
                <strong>{area.label}</strong>
                <div className="neris-single-choice-row">
                  <button
                    type="button"
                    className={`neris-single-choice-button${state === "normal" ? " selected" : ""}`}
                    disabled={disabled}
                    onClick={() => patch(quickAxPatch(area, state === "normal" ? "notAssessed" : "normal"))}
                  >
                    {area.normalLabel}
                  </button>
                  <button
                    type="button"
                    className={`neris-single-choice-button${state === "notAssessed" ? " selected" : ""}`}
                    disabled={disabled}
                    onClick={() => patch(quickAxPatch(area, "notAssessed"))}
                  >
                    Not Assessed
                  </button>
                </div>
                {state === "findings" ? <small className="ems-quickax-findings">Findings charted</small> : null}
                <button type="button" className="ems-quickax-assess" onClick={() => onAssess(area)}>
                  Assess &gt;&gt;
                </button>
              </div>
            );
          })}
        </div>
        <footer className="ems-picker-footer">
          <span />
          <button type="button" className="ems-ok-button" onClick={onClose}>
            OK
          </button>
        </footer>
      </div>
    </div>
  );
}

/** Assessments tab: any number of timed assessments, Quick Ax, Add Assessment and Add Ongoing Assessment (ESO style). */
export function AssessmentsPanel({ context }: { context: EmsFieldContext }) {
  const { payload, disabled, patch } = context;
  const rows = rowsOf(payload, ASSESSMENT_GROUP);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [open, setOpen] = useState<string[]>([]);
  const [quickId, setQuickId] = useState<string | null>(null);

  const add = (row: EmsRow) => {
    patch({ [ASSESSMENT_GROUP]: [...rows, row] });
    setCollapsed(rows.map((entry) => entry.id));
  };
  const remove = (row: EmsRow) => {
    if (!window.confirm("Delete this assessment?")) return;
    patch({ [ASSESSMENT_GROUP]: rows.filter((entry) => entry.id !== row.id) });
  };
  const toggleRegion = (key: string) => setOpen((current) => (current.includes(key) ? current.filter((entry) => entry !== key) : [...current, key]));
  const quickRow = rows.find((row) => row.id === quickId);

  return (
    <div className="ems-panel ems-assessments">
      {rows.length === 0 ? <p className="field-hint">No assessments yet. Tap Add Assessment, then Quick Ax for a normal exam or open a row to pick findings.</p> : null}
      {rows.map((row, index) => {
        const rowCtx = rowContext(context, ASSESSMENT_GROUP, row.id);
        const isCollapsed = collapsed.includes(row.id);
        const clock = clockOf(row["eExam.03"]);
        return (
          <div key={row.id} className="ems-rowcard ems-assessment-card">
            <div className="ems-rowcard-head">
              <button
                type="button"
                className="ems-assessment-toggle"
                aria-expanded={!isCollapsed}
                onClick={() => setCollapsed((current) => (isCollapsed ? current.filter((id) => id !== row.id) : [...current, row.id]))}
              >
                {isCollapsed ? <ChevronRight size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
                <span>
                  Assessment {index + 1}
                  {clock ? ` · ${clock}` : ""}
                </span>
              </button>
              <div className="ems-assessment-actions">
                <button type="button" className="secondary-button compact-button maintenance-icon-button" disabled={disabled} onClick={() => setQuickId(row.id)}>
                  <Zap size={14} aria-hidden="true" /> Quick Ax
                </button>
                <button type="button" className="secondary-button compact-button maintenance-icon-button" disabled={disabled} onClick={() => remove(row)}>
                  <Trash2 size={14} aria-hidden="true" /> Delete Ax
                </button>
              </div>
            </div>
            {isCollapsed ? null : (
              <div className="ems-rowcard-body">
                <div className="ems-ehr-fields">
                  <EmsField field={{ key: "eExam.03", label: "Time of Assessment" }} context={rowCtx} />
                </div>
                {EXAM_AREAS.map((area) => (
                  <div key={area.id} className="ems-exam-area">
                    <p className="ems-rowgroup-child-title">{area.label}</p>
                    {area.regions.map((region) => {
                      const key = `${row.id}:${region.id}`;
                      const isOpen = open.includes(key);
                      const text = regionText(rowCtx.payload, region);
                      return (
                        <div key={region.id} className={`ems-exam-row${isOpen ? " open" : ""}${text === "Not Assessed" ? " unassessed" : ""}`}>
                          <button type="button" className="ems-exam-row-head" aria-expanded={isOpen} onClick={() => toggleRegion(key)}>
                            <span className="ems-exam-row-label">{region.label}</span>
                            <span className="ems-exam-row-text">{text}</span>
                            {isOpen ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
                          </button>
                          {isOpen ? <RegionEditor region={region} context={rowCtx} idPrefix={`ems-exam-${row.id}-${region.id}`} /> : null}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
      <div className="ems-assessment-bar">
        <strong>
          Total {rows.length} Assessment{rows.length === 1 ? "" : "s"}
        </strong>
        <button type="button" className="secondary-button compact-button maintenance-icon-button" disabled={disabled} onClick={() => add(newAssessment(nowStamp()))}>
          <Plus size={14} aria-hidden="true" /> Add Assessment
        </button>
        <button
          type="button"
          className="secondary-button compact-button maintenance-icon-button"
          disabled={disabled || rows.length === 0}
          title="Starts from the last assessment's findings"
          onClick={() => add(ongoingAssessment(rows[rows.length - 1], nowStamp()))}
        >
          <Plus size={14} aria-hidden="true" /> Add Ongoing Assessment
        </button>
      </div>
      {quickRow ? (
        <QuickAxDialog
          context={rowContext(context, ASSESSMENT_GROUP, quickRow.id)}
          onClose={() => setQuickId(null)}
          onAssess={(area) => {
            setCollapsed((current) => current.filter((id) => id !== quickRow.id));
            setOpen((current) => [...new Set([...current, ...area.regions.map((region) => `${quickRow.id}:${region.id}`)])]);
            setQuickId(null);
          }}
        />
      ) : null}
    </div>
  );
}
