import { useEffect, useState } from "react";
import { Check, Menu, PersonStanding, Plus, Search, Trash2, X, Zap } from "lucide-react";
import type { EmsPayload, EmsRow } from "../../api/ems";
import { ASSESSMENT_GROUP, asText, fieldOptions, optionLabel, rowsOf } from "../../ems/emsForm";
import {
  EXAM_AREAS,
  areaState,
  newAssessment,
  normalCode,
  ongoingAssessment,
  quickAxPatch,
  entryIsFilled,
  regionEntries,
  regionIsNormal,
  setRegionEntries,
  type ExamAreaDef,
  type ExamEntry,
  type ExamRegionDef,
} from "../../ems/emsExam";
import { clockOf, stampOf } from "../../ems/emsClinical";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import { AnatomicalDialog } from "./EmsAnatomical";
import { EmsField, type EmsFieldContext } from "./EmsFields";
import { newRowId, nowStamp, rowContext } from "./emsRows";

const COMMENT_KEY = "custom.assessmentComments";

/** Lines shown on the assessment list for one area (ESO-style summary). */
function areaSummaryLines(row: EmsPayload, area: ExamAreaDef): { label: string; text: string; done: boolean }[] {
  const state = areaState(row, area);
  if (state === "notAssessed") {
    // One line per body part when the area has parts; otherwise just "Not Assessed" (do not repeat the area name — that bled into the status).
    if (area.regions.length === 1 && area.regions[0].presets?.length) {
      return area.regions[0].presets.map((preset) => ({ label: preset.label, text: "Not Assessed", done: false }));
    }
    if (area.regions.length > 1) return area.regions.map((region) => ({ label: region.label, text: "Not Assessed", done: false }));
    return [{ label: "", text: "Not Assessed", done: false }];
  }
  if (state === "normal") {
    if (area.regions.length === 1 && !area.regions[0].group) {
      return [{ label: area.label, text: area.normalLabel, done: true }];
    }
    return area.regions.map((region) => {
      const entries = regionEntries(row, region).filter(entryIsFilled);
      if (!entries.length) return { label: region.label, text: "Not Assessed", done: false };
      if (regionIsNormal(row, region) && entries.length === 1 && !entries[0].location) {
        return { label: region.label, text: area.normalLabel === "Normal Baseline" ? "Normal Baseline" : "No Abnormalities", done: true };
      }
      return {
        label: region.label,
        text: entries
          .map((entry) => {
            const place = entry.location && region.locationKey ? optionLabel(region.locationKey, entry.location) : "";
            const findings = entry.findings.map((code) => optionLabel(region.key, code)).join(", ");
            return place ? `${place}: ${findings || "No Abnormalities"}` : findings || "No Abnormalities";
          })
          .join("; "),
        done: true,
      };
    });
  }
  const lines: { label: string; text: string; done: boolean }[] = [];
  for (const region of area.regions) {
    const entries = regionEntries(row, region).filter(entryIsFilled);
    if (!entries.length) {
      lines.push({ label: region.label, text: "Not Assessed", done: false });
      continue;
    }
    for (const entry of entries) {
      const place = entry.location && region.locationKey ? optionLabel(region.locationKey, entry.location) : region.label;
      const findings = entry.findings.map((code) => optionLabel(region.key, code)).join(", ") || "No findings picked";
      const normal = normalCode(region.key);
      const isNormal = Boolean(normal) && entry.findings.length === 1 && entry.findings[0] === normal;
      lines.push({ label: place || region.label, text: isNormal ? "No Abnormalities" : findings, done: true });
    }
  }
  return lines;
}

/** Side drawer: search + multi-select toggles (ESO Findings panel, not a dropdown). */
function FindingsDrawer({
  title,
  options,
  selected,
  onChange,
  onClose,
}: {
  title: string;
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (next: string[]) => void;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState("");
  const [draft, setDraft] = useState(selected);
  const shown = options.filter((option) => option.label.toLowerCase().includes(filter.trim().toLowerCase()));
  const toggle = (value: string) => setDraft((current) => (current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value]));

  return (
    <aside className="ems-findings-drawer" role="dialog" aria-label={title}>
      <header className="ems-findings-drawer-head">
        <h3>{title}</h3>
        <button
          type="button"
          className="ems-ok-button"
          onClick={() => {
            onChange(draft);
            onClose();
          }}
        >
          <Check size={16} aria-hidden="true" /> OK
        </button>
      </header>
      <label className="ems-tile-search ems-findings-search">
        <Search size={14} aria-hidden="true" />
        <input type="search" placeholder="Search" value={filter} autoFocus onChange={(event) => setFilter(event.target.value)} />
      </label>
      <button type="button" className="ems-findings-clear" disabled={draft.length === 0} onClick={() => setDraft([])}>
        Clear Selection
      </button>
      <ul className="ems-findings-list">
        {shown.map((option) => {
          const on = draft.includes(option.value);
          return (
            <li key={option.value}>
              <button type="button" className={`ems-findings-option${on ? " selected" : ""}`} onClick={() => toggle(option.value)}>
                <span className="ems-findings-toggle" aria-hidden="true">
                  {on ? <Check size={14} /> : <X size={14} />}
                </span>
                <span>{option.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

/** One region inside the area editor: Normal / Not Assessed always visible; Findings opens the side drawer. */
function RegionBlock({
  region,
  context,
  normalLabel,
}: {
  region: ExamRegionDef;
  context: EmsFieldContext;
  normalLabel: ExamAreaDef["normalLabel"];
}) {
  const { payload, disabled, patch } = context;
  const entries = regionEntries(payload, region);
  const normal = normalCode(region.key);
  const findingOptions = fieldOptions({ key: region.key }).filter((option) => option.value !== normal);
  const known = new Set(findingOptions.map((option) => option.value));
  const [drawer, setDrawer] = useState<{ entryId: string; seed?: ExamEntry } | null>(null);
  const write = (next: ExamEntry[]) => patch(setRegionEntries(region, next));
  const filled = entries.filter(entryIsFilled);
  const isNotAssessed = filled.length === 0;
  const isNormal = regionIsNormal(payload, region);
  const perrl = fieldOptions({ key: region.key }).find((option) => option.label === "PERRL")?.value;
  const normalButton = normal && normal === perrl ? "PERRL" : normalLabel;

  const setNormal = () => {
    if (!normal) return;
    if (!region.group) {
      write(isNormal ? [] : [{ id: region.id, location: "", findings: [normal] }]);
      return;
    }
    const locations = region.normalLocations?.length ? region.normalLocations : (region.presets ?? []).map((preset) => preset.code);
    write(isNormal ? [] : locations.map((location) => ({ id: newRowId(), location, findings: [normal] })));
  };

  const openEntry = drawer?.seed ?? (drawer ? entries.find((entry) => entry.id === drawer.entryId) : null);

  if (!region.group) {
    const findings = entries[0]?.findings.filter((code) => known.has(code)) ?? [];
    return (
      <div className={`ems-ax-region${isNotAssessed ? " not-assessed" : ""}`}>
        <div className="ems-ax-region-head">
          <strong>{region.label}</strong>
          <div className="neris-single-choice-row">
            {normal ? (
              <button type="button" className={`neris-single-choice-button${isNormal ? " selected" : ""}`} disabled={disabled} onClick={setNormal}>
                {normalButton}
              </button>
            ) : null}
            <button type="button" className={`neris-single-choice-button${isNotAssessed ? " selected" : ""}`} disabled={disabled} onClick={() => write([])}>
              Not Assessed
            </button>
          </div>
        </div>
        <button type="button" className="ems-ax-findings-field" disabled={disabled} onClick={() => setDrawer({ entryId: region.id })}>
          <span className="ems-ax-findings-label">Findings</span>
          <span className="ems-ax-findings-value">
            {isNotAssessed ? "Not Assessed" : isNormal ? normalButton : findings.map((code) => optionLabel(region.key, code)).join(", ") || "Pick findings"}
          </span>
          <Menu size={16} aria-hidden="true" />
        </button>
        {drawer ? (
          <FindingsDrawer
            key={drawer.entryId}
            title="Findings"
            options={findingOptions}
            selected={findings}
            onClose={() => setDrawer(null)}
            onChange={(next) => write(next.length ? [{ id: region.id, location: "", findings: next }] : [])}
          />
        ) : null}
      </div>
    );
  }

  const toggleLocation = (code: string) => {
    const present = entries.find((entry) => entry.location === code);
    write(present ? entries.filter((entry) => entry !== present) : [...entries, { id: newRowId(), location: code, findings: [] }]);
  };

  return (
    <div className={`ems-ax-region${isNotAssessed ? " not-assessed" : ""}`}>
      <div className="ems-ax-region-head">
        <strong>{region.label}</strong>
        <div className="neris-single-choice-row">
          {normal ? (
            <button type="button" className={`neris-single-choice-button${isNormal ? " selected" : ""}`} disabled={disabled} onClick={setNormal}>
              {normalButton}
            </button>
          ) : null}
          <button type="button" className={`neris-single-choice-button${isNotAssessed ? " selected" : ""}`} disabled={disabled} onClick={() => write([])}>
            Not Assessed
          </button>
        </div>
      </div>
      {region.presets ? (
        <div className="neris-single-choice-row ems-ax-presets" role="group" aria-label={`${region.label} locations`}>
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
      {entries.map((entry, index) => {
        const findings = entry.findings.filter((code) => known.has(code));
        const place = entry.location && region.locationKey ? optionLabel(region.locationKey, entry.location) : `Location ${index + 1}`;
        const locationOptions = region.locationKey ? fieldOptions({ key: region.locationKey }) : [];
        return (
          <div key={entry.id} className="ems-ax-entry">
            <div className="ems-ax-entry-head">
              {region.presets ? (
                <span>{place}</span>
              ) : (
                <NerisFlatSingleOptionSelect
                  inputId={`ems-exam-loc-${region.id}-${entry.id}`}
                  value={entry.location}
                  options={locationOptions}
                  usePortal
                  allowClear
                  disabled={disabled}
                  placeholder="Pick location"
                  onChange={(next) => write(entries.map((other) => (other.id === entry.id ? { ...other, location: next } : other)))}
                />
              )}
              <button
                type="button"
                className="secondary-button compact-button ems-row-remove"
                aria-label={`Remove ${place}`}
                disabled={disabled}
                onClick={() => write(entries.filter((other) => other.id !== entry.id))}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
            <button type="button" className="ems-ax-findings-field" disabled={disabled} onClick={() => setDrawer({ entryId: entry.id })}>
              <span className="ems-ax-findings-label">Findings</span>
              <span className="ems-ax-findings-value">{findings.length ? findings.map((code) => optionLabel(region.key, code)).join(", ") : "Pick findings"}</span>
              <Menu size={16} aria-hidden="true" />
            </button>
          </div>
        );
      })}
      {isNotAssessed && region.presets ? (
        <button
          type="button"
          className="ems-ax-findings-field"
          disabled={disabled}
          onClick={() => {
            const id = newRowId();
            const location = region.normalLocations?.[0] ?? region.presets?.[0]?.code ?? "";
            setDrawer({ entryId: id, seed: { id, location, findings: [] } });
          }}
        >
          <span className="ems-ax-findings-label">Findings</span>
          <span className="ems-ax-findings-value">Not Assessed — tap to pick</span>
          <Menu size={16} aria-hidden="true" />
        </button>
      ) : null}
      {!region.presets ? (
        <button
          type="button"
          className="secondary-button compact-button maintenance-icon-button"
          disabled={disabled}
          onClick={() => write([...entries, { id: newRowId(), location: "", findings: [] }])}
        >
          <Plus size={14} aria-hidden="true" /> Add Location
        </button>
      ) : null}
      {drawer && openEntry ? (
        <FindingsDrawer
          key={drawer.entryId}
          title="Findings"
          options={findingOptions}
          selected={openEntry.findings.filter((code) => known.has(code))}
          onClose={() => setDrawer(null)}
          onChange={(next) => {
            if (drawer.seed) write([{ ...drawer.seed, findings: next }]);
            else write(entries.map((entry) => (entry.id === drawer.entryId ? { ...entry, findings: next } : entry)));
          }}
        />
      ) : null}
    </div>
  );
}

/** Full-screen area editor: left area list, center regions with Normal still visible, findings side drawer. */
function AreaEditor({ context, areaId, onClose }: { context: EmsFieldContext; areaId: string; onClose: () => void }) {
  const [current, setCurrent] = useState(areaId);
  const area = EXAM_AREAS.find((entry) => entry.id === current) ?? EXAM_AREAS[0];
  const stamp = stampOf(context.payload["eExam.03"]) || clockOf(context.payload["eExam.03"]) || "Assessment";
  const comments = asText(context.payload[COMMENT_KEY]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="ems-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="ems-ax-editor" role="dialog" aria-label={`Assessment ${stamp}`}>
        <nav className="ems-ax-nav" aria-label="Assessment areas">
          {EXAM_AREAS.map((entry) => {
            const state = areaState(context.payload, entry);
            return (
              <button
                key={entry.id}
                type="button"
                className={`ems-ax-nav-item${entry.id === area.id ? " active" : ""}${state === "normal" ? " done" : ""}${state === "findings" ? " findings" : ""}`}
                onClick={() => setCurrent(entry.id)}
              >
                {entry.label}
              </button>
            );
          })}
        </nav>
        <div className="ems-ax-main">
          <header className="ems-ax-main-head">
            <h2>Assessment — {stamp}</h2>
            <button type="button" className="ems-ok-button" onClick={onClose}>
              <Check size={16} aria-hidden="true" /> OK
            </button>
          </header>
          <div className="ems-ax-main-body">
            <h3 className="ems-ax-area-title">{area.label}</h3>
            {area.regions.map((region) => (
              <RegionBlock key={region.id} region={region} context={context} normalLabel={area.normalLabel} />
            ))}
            <label className="ems-ax-comments">
              <span>Comments</span>
              <textarea
                rows={4}
                placeholder="Type here..."
                disabled={context.disabled}
                value={comments}
                onChange={(event) => context.patch({ [COMMENT_KEY]: event.target.value })}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Quick Ax pop-up: nine cards (kept — operator likes this). */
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

/** Assessments tab: ESO-style list (areas as links), area popup, findings side drawer, Quick Ax. */
export function AssessmentsPanel({ context }: { context: EmsFieldContext }) {
  const { payload, disabled, patch } = context;
  const rows = rowsOf(payload, ASSESSMENT_GROUP);
  const [quickId, setQuickId] = useState<string | null>(null);
  const [anatomyId, setAnatomyId] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ rowId: string; areaId: string } | null>(null);

  const add = (row: EmsRow) => patch({ [ASSESSMENT_GROUP]: [...rows, row] });
  const remove = (row: EmsRow) => {
    if (!window.confirm("Delete this assessment?")) return;
    patch({ [ASSESSMENT_GROUP]: rows.filter((entry) => entry.id !== row.id) });
  };

  const editorRow = rows.find((row) => row.id === editor?.rowId);
  const quickRow = rows.find((row) => row.id === quickId);
  const anatomyRow = rows.find((row) => row.id === anatomyId);

  return (
    <div className="ems-panel ems-assessments">
      {rows.length === 0 ? (
        <p className="field-hint">No assessments yet. Tap Add Assessment, then Quick Ax for a normal exam or open an area to pick findings.</p>
      ) : null}
      {rows.map((row, index) => {
        const clock = stampOf(row["eExam.03"]) || clockOf(row["eExam.03"]) || `Assessment ${index + 1}`;
        return (
          <div key={row.id} className="ems-ax-card">
            <div className="ems-ax-card-head">
              <strong>{clock}</strong>
              <div className="ems-assessment-actions">
                <button type="button" className="secondary-button compact-button maintenance-icon-button" disabled={disabled} onClick={() => remove(row)}>
                  <Trash2 size={14} aria-hidden="true" /> Delete Ax
                </button>
                <button type="button" className="secondary-button compact-button maintenance-icon-button" disabled={disabled} onClick={() => setQuickId(row.id)}>
                  <Zap size={14} aria-hidden="true" /> Quick Ax
                </button>
                <button type="button" className="secondary-button compact-button maintenance-icon-button" disabled={disabled} onClick={() => setAnatomyId(row.id)}>
                  <PersonStanding size={14} aria-hidden="true" /> Anatomical
                </button>
              </div>
            </div>
            <div className="ems-ehr-fields ems-ax-time">
              <EmsField field={{ key: "eExam.03", label: "Time of Assessment" }} context={rowContext(context, ASSESSMENT_GROUP, row.id)} />
            </div>
            <div className="ems-ax-summary">
              {EXAM_AREAS.map((area) => {
                const lines = areaSummaryLines(row, area);
                return (
                  <button
                    key={area.id}
                    type="button"
                    className="ems-ax-summary-area"
                    onClick={() => setEditor({ rowId: row.id, areaId: area.id })}
                  >
                    <span className="ems-ax-summary-link">{area.label}</span>
                    <ul>
                      {lines.map((line, lineIndex) => (
                        <li key={`${area.id}-${lineIndex}`} className={line.done ? "done" : "empty"}>
                          <span className="ems-ax-check-slot" aria-hidden="true">
                            {line.done ? <Check size={14} className="ems-ax-check" /> : null}
                          </span>
                          {line.label ? <span className="ems-ax-summary-label">{line.label}</span> : <span className="ems-ax-summary-label" />}
                          <span className="ems-ax-summary-text">{line.text}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>
            {asText(row[COMMENT_KEY]) ? <p className="ems-ax-card-comments">{asText(row[COMMENT_KEY])}</p> : null}
          </div>
        );
      })}
      <div className="ems-assessment-bar">
        <strong>
          Total {rows.length} Assessment{rows.length === 1 ? "" : "s"}
        </strong>
        <button type="button" className="primary-button compact-button maintenance-icon-button" disabled={disabled} onClick={() => add(newAssessment(nowStamp()))}>
          <Plus size={14} aria-hidden="true" /> Add Assessment
        </button>
        <button
          type="button"
          className="primary-button compact-button maintenance-icon-button"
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
            setEditor({ rowId: quickRow.id, areaId: area.id });
            setQuickId(null);
          }}
        />
      ) : null}
      {anatomyRow ? <AnatomicalDialog context={rowContext(context, ASSESSMENT_GROUP, anatomyRow.id)} onClose={() => setAnatomyId(null)} /> : null}
      {editor && editorRow ? (
        <AreaEditor context={rowContext(context, ASSESSMENT_GROUP, editor.rowId)} areaId={editor.areaId} onClose={() => setEditor(null)} />
      ) : null}
    </div>
  );
}
