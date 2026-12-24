import { useEffect, useState } from "react";
import { ArrowRight, ClipboardCheck, LayoutList, ListChecks, MessageCircle, PencilLine, Plus, Star, Trash2, Users, X } from "lucide-react";
import {
  clinicalSummaryFieldsOf,
  editRuleForType,
  getQmSettings,
  qmStatusTone,
  QM_SUMMARY_FIELD_KEYS,
  QM_SUMMARY_FIELD_LABELS,
  saveQmSettings,
  summaryFieldsForType,
  type QmEditRule,
  type QmReviewType,
  type QmSettings,
  type QmSummaryFieldKey,
} from "../../api/qm";
import { QM_CHART_FIELD_BY_KEY, QM_CHART_FIELDS } from "../../ems/qmSummaryFields";
import { NerisFlatMultiOptionSelect } from "../../NerisFlatSelects";
import { errorText } from "../maintenance/maintenanceUtils";

/** A review type plus the Summary page fields chosen for it (saved in the QM lists by type name). */
type EditableType = QmReviewType & { summaryFields: string[]; editRule: QmEditRule };

const BUILT_IN = new Set<string>(QM_SUMMARY_FIELD_KEYS);
const CHART_FIELD_OPTIONS = QM_CHART_FIELDS.map((entry) => ({ value: entry.key, label: `${entry.section} › ${entry.label}` }));
/** "ePayment.*" picks every field in that NEMSIS section, including fields added later. */
const EDIT_SECTION_OPTIONS = [...new Set(QM_CHART_FIELDS.map((entry) => entry.key.split(".")[0]).filter((prefix) => /^e[A-Z]/.test(prefix)))]
  .sort()
  .map((prefix) => ({ value: `${prefix}.*`, label: `All ${prefix} fields (${prefix}.*)` }));
const EDIT_FIELD_OPTIONS = [...EDIT_SECTION_OPTIONS, ...CHART_FIELD_OPTIONS];
const EDIT_MODE_LABELS: Record<QmEditRule["mode"], string> = { all: "Every field", list: "Only these fields", none: "Nothing (send it back to the crew)" };
const ACCENTS = ["#6366f1", "#0ea5e9", "#22c55e", "#f59e0b", "#ec4899", "#14b8a6"];
/** Documentation and Clinical names stay fixed (Stage 13.10). */
function isLockedReviewTypeName(name: string): boolean {
  const value = name.trim().toLowerCase();
  return value === "documentation" || value === "clinical";
}

function newType(sortOrder: number): EditableType {
  return {
    id: "",
    name: "",
    statuses: [{ name: "Review Complete", needsFeedback: false }],
    autoCreateOnLock: false,
    reviewerGroupIds: [],
    sortOrder,
    enabled: true,
    summaryFields: [...QM_SUMMARY_FIELD_KEYS],
    editRule: { mode: "none", fields: [] },
  };
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} className={`qm-switch${on ? " on" : ""}`} onClick={() => onChange(!on)}>
      <span className="qm-switch-track">
        <span className="qm-switch-thumb" />
      </span>
      <span>{label}</span>
    </button>
  );
}

/** Pills with a remove button and an input that adds on Enter. */
function ChipEditor({ values, onChange, placeholder }: { values: string[]; onChange: (next: string[]) => void; placeholder: string }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const value = draft.trim();
    if (value && !values.some((entry) => entry.toLowerCase() === value.toLowerCase())) onChange([...values, value]);
    setDraft("");
  };
  return (
    <div className="qm-chip-editor">
      <div className="qm-chip-editor-list">
        {values.length === 0 ? <span className="field-hint">None yet.</span> : null}
        {values.map((value) => (
          <span key={value} className="qm-chip-pill">
            {value}
            <button type="button" aria-label={`Remove ${value}`} onClick={() => onChange(values.filter((entry) => entry !== value))}>
              <X size={12} aria-hidden="true" />
            </button>
          </span>
        ))}
      </div>
      <div className="qm-chip-editor-add">
        <input
          value={draft}
          maxLength={80}
          placeholder={placeholder}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="secondary-button compact-button" disabled={!draft.trim()} onClick={add}>
          <Plus size={14} aria-hidden="true" /> Add
        </button>
      </div>
    </div>
  );
}

/** EMS Settings > Quality Management: review types, their statuses, who reviews them, and the feedback / rating lists. Saves on its own. */
export function QmSettingsPanel() {
  const [settings, setSettings] = useState<(Omit<QmSettings, "reviewTypes"> & { reviewTypes: EditableType[] }) | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [ratings, setRatings] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const take = (next: QmSettings) => {
    setSettings({ ...next, reviewTypes: next.reviewTypes.map((type) => ({ ...type, summaryFields: summaryFieldsForType(next, type.name), editRule: editRuleForType(next, type.name) })),
    });
    setCategories(next.feedbackCategories);
    setRatings(next.ratings);
    setDirty(false);
  };

  useEffect(() => {
    void getQmSettings()
      .then(take)
      .catch((loadError) => setError(errorText(loadError, "Could not load QM settings.")));
  }, []);

  if (!settings) return error ? <p className="field-error">{error}</p> : <p className="field-hint">Loading…</p>;

  const groups = settings.groups ?? [];
  const touched = () => {
    setDirty(true);
    setMessage("");
  };
  const setTypes = (reviewTypes: EditableType[]) => {
    setSettings({ ...settings, reviewTypes });
    touched();
  };
  const setType = (index: number, changes: Partial<EditableType>) =>
    setTypes(settings.reviewTypes.map((type, at) => (at === index ? { ...type, ...changes } : type)));
  const setStatus = (index: number, statusIndex: number, changes: Partial<EditableType["statuses"][number]>) => {
    const type = settings.reviewTypes[index];
    setType(index, { statuses: type.statuses.map((entry, at) => (at === statusIndex ? { ...entry, ...changes } : entry)) });
  };

  const toggleBuiltIn = (index: number, key: QmSummaryFieldKey) => {
    const current = settings.reviewTypes[index].summaryFields;
    setType(index, { summaryFields: current.includes(key) ? current.filter((entry) => entry !== key) : [...current, key] });
  };
  const setChartFields = (index: number, joined: string) => {
    const picked = joined.split(",").map((entry) => entry.trim()).filter((entry) => QM_CHART_FIELD_BY_KEY.has(entry));
    const builtIns = settings.reviewTypes[index].summaryFields.filter((entry) => BUILT_IN.has(entry));
    setType(index, { summaryFields: [...builtIns, ...picked] });
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const next = await saveQmSettings({
        reviewTypes: settings.reviewTypes.map((type, index) => ({ ...type, sortOrder: index })),
        feedbackCategories: categories,
        ratings,
        clinicalSummaryFields: clinicalSummaryFieldsOf(settings),
        summaryFieldsByType: Object.fromEntries(
          settings.reviewTypes.filter((type) => type.name.trim()).map((type) => [type.name.trim().toLowerCase(), type.summaryFields]),
        ),
        editFieldsByType: Object.fromEntries(
          settings.reviewTypes.filter((type) => type.name.trim()).map((type) => [type.name.trim().toLowerCase(), type.editRule]),
        ),
      });
      take({ ...next, groups });
      setMessage("Saved.");
    } catch (saveError) {
      setError(errorText(saveError, "Could not save QM settings."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ems-settings-panel qm-settings">
      <div className="qm-set-intro">
        <span className="qm-set-intro-icon">
          <ClipboardCheck size={20} aria-hidden="true" />
        </span>
        <div>
          <strong>How reviews move</strong>
          <div className="qm-set-flow">
            <span className="tone tone-warning">In Progress</span>
            <ArrowRight size={14} aria-hidden="true" />
            <span className="tone tone-neutral">your statuses</span>
            <ArrowRight size={14} aria-hidden="true" />
            <span className="tone tone-critical">Sends to crew = Info Needed</span>
          </div>
          <p className="field-hint">
            A status that sends to crew delivers the feedback, reopens the chart for them and alerts them. When they lock it again the review returns to In
            Progress.
          </p>
        </div>
      </div>

      <h3 className="qm-set-heading">Review types</h3>
      {settings.reviewTypes.map((type, index) => (
        <article
          key={type.id || `new-${index}`}
          className={`qm-set-card${type.enabled ? "" : " off"}`}
          style={{ borderTopColor: ACCENTS[index % ACCENTS.length] }}
        >
          <header className="qm-set-card-head">
            {isLockedReviewTypeName(type.name) ? (
              <span className="qm-set-name locked" title="This review type name cannot be changed">
                {type.name}
              </span>
            ) : (
              <input
                className="qm-set-name"
                value={type.name}
                maxLength={60}
                placeholder="Review type name"
                aria-label="Review type name"
                onChange={(event) => setType(index, { name: event.target.value })}
              />
            )}
            <Switch on={type.enabled} label="In use" onChange={(next) => setType(index, { enabled: next })} />
            {type.name.trim().toLowerCase() === "clinical" ? (
              <span className="field-hint qm-set-locked-hint">Starts after Documentation is finished</span>
            ) : (
              <Switch on={type.autoCreateOnLock} label="Start when a chart is locked" onChange={(next) => setType(index, { autoCreateOnLock: next })} />
            )}
            <button
              type="button"
              className="qm-icon-button danger"
              aria-label={`Remove ${type.name || "this"} review type`}
              title={isLockedReviewTypeName(type.name) ? "Documentation and Clinical cannot be removed" : "Remove review type"}
              disabled={settings.reviewTypes.length <= 1 || isLockedReviewTypeName(type.name)}
              onClick={() => {
                if (isLockedReviewTypeName(type.name)) return;
                if (window.confirm(`Remove the ${type.name || "new"} review type? Reviews already started keep their history.`)) {
                  setTypes(settings.reviewTypes.filter((_, at) => at !== index));
                }
              }}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </header>

          <section className="qm-set-section">
            <h4>
              <ListChecks size={16} aria-hidden="true" /> Statuses
            </h4>
            <ul className="qm-status-list">
              <li className="fixed">
                <span className="qm-dot qm-dot-warning" aria-hidden="true" />
                <span className="qm-status-fixed">In Progress</span>
                <span className="field-hint">Every review starts here</span>
              </li>
              {type.statuses.map((status, statusIndex) => (
                <li key={statusIndex} className={status.needsFeedback ? "sends" : ""}>
                  <span className={`qm-dot qm-dot-${status.needsFeedback ? "critical" : qmStatusTone(status.name)}`} aria-hidden="true" />
                  <input
                    value={status.name}
                    maxLength={60}
                    placeholder="Status name"
                    aria-label="Status name"
                    onChange={(event) => setStatus(index, statusIndex, { name: event.target.value })}
                  />
                  <Switch on={status.needsFeedback} label="Sends to crew" onChange={(next) => setStatus(index, statusIndex, { needsFeedback: next })} />
                  <button
                    type="button"
                    className="qm-icon-button"
                    aria-label={`Remove status ${status.name}`}
                    onClick={() => setType(index, { statuses: type.statuses.filter((_, at) => at !== statusIndex) })}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="qm-add-link"
              onClick={() => setType(index, { statuses: [...type.statuses, { name: "", needsFeedback: false }] })}
            >
              <Plus size={14} aria-hidden="true" /> Add status
            </button>
          </section>

          <section className="qm-set-section">
            <h4>
              <Users size={16} aria-hidden="true" /> Reviewed by
            </h4>
            <p className="field-hint">Pick groups to limit who sees this type. None picked means everyone with ePCR Quality Management.</p>
            {groups.length === 0 ? <p className="field-hint">No groups yet. Add them under Admin &gt; Groups.</p> : null}
            <div className="qm-chips">
              {groups.map((group) => {
                const on = type.reviewerGroupIds.includes(group.id);
                return (
                  <button
                    key={group.id}
                    type="button"
                    className={on ? "active" : ""}
                    aria-pressed={on}
                    onClick={() =>
                      setType(index, { reviewerGroupIds: on ? type.reviewerGroupIds.filter((id) => id !== group.id) : [...type.reviewerGroupIds, group.id] })
                    }
                  >
                    {group.name}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="qm-set-section">
            <h4>
              <LayoutList size={16} aria-hidden="true" /> Summary page fields
            </h4>
            <p className="field-hint">
              Tap what reviewers see on this type&apos;s Summary tab. Turning off <strong>Lead provider</strong> also hides crew names and signatures on this
              type&apos;s PCR. The patient&apos;s name is never shown on the Summary.
            </p>
            <div className="qm-chips">
              {QM_SUMMARY_FIELD_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  className={type.summaryFields.includes(key) ? "active" : ""}
                  aria-pressed={type.summaryFields.includes(key)}
                  onClick={() => toggleBuiltIn(index, key)}
                >
                  {QM_SUMMARY_FIELD_LABELS[key]}
                </button>
              ))}
            </div>
            <label className="qm-type-summary-more" htmlFor={`qm-summary-more-${index}`}>
              More fields from the chart
            </label>
            <NerisFlatMultiOptionSelect
              inputId={`qm-summary-more-${index}`}
              value={type.summaryFields.filter((entry) => !BUILT_IN.has(entry)).join(",")}
              options={CHART_FIELD_OPTIONS}
              onChange={(joined) => setChartFields(index, joined)}
              placeholder="Add any field from the chart"
              searchPlaceholder="Search chart fields..."
              usePortal
            />
          </section>

          <section className="qm-set-section">
            <h4>
              <PencilLine size={16} aria-hidden="true" /> Reviewer can fix on a locked chart
            </h4>
            <p className="field-hint">
              While a chart has this review, its reviewers can change these fields without unlocking it. Every change is saved in the chart&apos;s Change history with
              the old and new value.
            </p>
            <div className="qm-chips">
              {(Object.keys(EDIT_MODE_LABELS) as QmEditRule["mode"][]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={type.editRule.mode === mode ? "active" : ""}
                  aria-pressed={type.editRule.mode === mode}
                  onClick={() => setType(index, { editRule: { mode, fields: mode === "list" ? type.editRule.fields : [] } })}
                >
                  {EDIT_MODE_LABELS[mode]}
                </button>
              ))}
            </div>
            {type.editRule.mode === "list" ? (
              <NerisFlatMultiOptionSelect
                inputId={`qm-edit-fields-${index}`}
                value={type.editRule.fields.join(",")}
                options={EDIT_FIELD_OPTIONS}
                onChange={(joined) => setType(index, { editRule: { mode: "list", fields: joined.split(",").map((entry) => entry.trim()).filter(Boolean) } })}
                placeholder="Pick fields or whole sections"
                searchPlaceholder="Search chart fields..."
                usePortal
              />
            ) : null}
          </section>
        </article>
      ))}
      <button type="button" className="qm-add-type" onClick={() => setTypes([...settings.reviewTypes, newType(settings.reviewTypes.length)])}>
        <Plus size={16} aria-hidden="true" /> Add review type
      </button>

      <h3 className="qm-set-heading">Lists</h3>
      <div className="qm-set-lists">
        <article className="qm-set-card" style={{ borderTopColor: "#6366f1" }}>
          <h4>
            <MessageCircle size={16} aria-hidden="true" /> Feedback categories
          </h4>
          <p className="field-hint">Reviewers tap one of these when they add feedback.</p>
          <ChipEditor
            values={categories}
            placeholder="New category"
            onChange={(next) => {
              setCategories(next);
              touched();
            }}
          />
        </article>
        <article className="qm-set-card" style={{ borderTopColor: "#f59e0b" }}>
          <h4>
            <Star size={16} aria-hidden="true" /> Ratings
          </h4>
          <p className="field-hint">The rating a reviewer gives the whole chart.</p>
          <ChipEditor
            values={ratings}
            placeholder="New rating"
            onChange={(next) => {
              setRatings(next);
              touched();
            }}
          />
        </article>
      </div>

      <div className={`qm-save-bar${dirty ? " dirty" : ""}`}>
        {error ? <span className="field-error">{error}</span> : <span className="field-hint">{dirty ? "You have unsaved changes." : message || "All changes saved."}</span>}
        <button type="button" className="primary-button compact-button" disabled={saving || !dirty} onClick={() => void save()}>
          {saving ? "Saving…" : "Save QM Settings"}
        </button>
      </div>
    </div>
  );
}
