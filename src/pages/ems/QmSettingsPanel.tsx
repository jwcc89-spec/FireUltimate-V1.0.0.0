import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  clinicalSummaryFieldsOf,
  getQmSettings,
  QM_SUMMARY_FIELD_KEYS,
  QM_SUMMARY_FIELD_LABELS,
  saveQmSettings,
  summaryFieldsForType,
  type QmReviewType,
  type QmSettings,
  type QmSummaryFieldKey,
} from "../../api/qm";
import { QM_CHART_FIELD_BY_KEY, QM_CHART_FIELDS } from "../../ems/qmSummaryFields";
import { NerisFlatMultiOptionSelect } from "../../NerisFlatSelects";
import { errorText } from "../maintenance/maintenanceUtils";

/** A review type plus the Summary page fields chosen for it (saved in the QM lists by type name). */
type EditableType = QmReviewType & { summaryFields: string[] };

const BUILT_IN = new Set<string>(QM_SUMMARY_FIELD_KEYS);
const CHART_FIELD_OPTIONS = QM_CHART_FIELDS.map((entry) => ({ value: entry.key, label: `${entry.section} › ${entry.label}` }));

const linesOf = (value: string) => [...new Set(value.split("\n").map((line) => line.trim()).filter(Boolean))];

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
  };
}

/** EMS Settings > Quality Management: review types, their statuses, who reviews them, and the feedback / rating lists. Saves on its own. */
export function QmSettingsPanel() {
  const [settings, setSettings] = useState<(Omit<QmSettings, "reviewTypes"> & { reviewTypes: EditableType[] }) | null>(null);
  const [categories, setCategories] = useState("");
  const [ratings, setRatings] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const take = (next: QmSettings) => {
    setSettings({ ...next, reviewTypes: next.reviewTypes.map((type) => ({ ...type, summaryFields: summaryFieldsForType(next, type.name) })) });
    setCategories(next.feedbackCategories.join("\n"));
    setRatings(next.ratings.join("\n"));
    setDirty(false);
  };

  useEffect(() => {
    void getQmSettings()
      .then(take)
      .catch((loadError) => setError(errorText(loadError, "Could not load QM settings.")));
  }, []);

  if (!settings) return error ? <p className="field-error">{error}</p> : <p className="field-hint">Loading…</p>;

  const groups = settings.groups ?? [];
  const setTypes = (reviewTypes: EditableType[]) => {
    setSettings({ ...settings, reviewTypes });
    setDirty(true);
    setMessage("");
  };
  const setType = (index: number, changes: Partial<EditableType>) =>
    setTypes(settings.reviewTypes.map((type, at) => (at === index ? { ...type, ...changes } : type)));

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
        feedbackCategories: linesOf(categories),
        ratings: linesOf(ratings),
        clinicalSummaryFields: clinicalSummaryFieldsOf(settings),
        summaryFieldsByType: Object.fromEntries(
          settings.reviewTypes.filter((type) => type.name.trim()).map((type) => [type.name.trim().toLowerCase(), type.summaryFields]),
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
      <p className="field-hint">
        Every review starts as <strong>In Progress</strong>. A status marked <em>Sends to crew</em> sends the review&apos;s feedback to the crew, reopens the
        chart for them as Info Needed, and alerts them. When they lock it again the review goes back to In Progress.
      </p>
      {settings.reviewTypes.map((type, index) => (
        <fieldset key={type.id || `new-${index}`} className="qm-type-card">
          <legend>{type.name || "New review type"}</legend>
          <div className="qm-type-row">
            <label>
              Name
              <input value={type.name} maxLength={60} onChange={(event) => setType(index, { name: event.target.value })} />
            </label>
            <label className="ems-edit-check">
              <input type="checkbox" checked={type.enabled} onChange={(event) => setType(index, { enabled: event.target.checked })} /> In use
            </label>
            <label className="ems-edit-check">
              <input type="checkbox" checked={type.autoCreateOnLock} onChange={(event) => setType(index, { autoCreateOnLock: event.target.checked })} /> Start
              automatically when a chart is locked
            </label>
            <button
              type="button"
              className="secondary-button compact-button maintenance-icon-button"
              disabled={settings.reviewTypes.length <= 1}
              onClick={() => {
                if (window.confirm(`Remove the ${type.name || "new"} review type? Reviews already started keep their history.`)) {
                  setTypes(settings.reviewTypes.filter((_, at) => at !== index));
                }
              }}
            >
              <Trash2 size={14} aria-hidden="true" /> Remove
            </button>
          </div>
          <div className="qm-type-statuses">
            <span className="ems-edit-label">Statuses (after In Progress)</span>
            {type.statuses.map((status, statusIndex) => (
              <div key={statusIndex} className="qm-status-row">
                <input
                  value={status.name}
                  maxLength={60}
                  aria-label="Status name"
                  onChange={(event) =>
                    setType(index, { statuses: type.statuses.map((entry, at) => (at === statusIndex ? { ...entry, name: event.target.value } : entry)) })
                  }
                />
                <label className="ems-edit-check">
                  <input
                    type="checkbox"
                    checked={status.needsFeedback}
                    onChange={(event) =>
                      setType(index, {
                        statuses: type.statuses.map((entry, at) => (at === statusIndex ? { ...entry, needsFeedback: event.target.checked } : entry)),
                      })
                    }
                  />
                  Sends to crew
                </label>
                <button
                  type="button"
                  className="link-button"
                  aria-label={`Remove status ${status.name}`}
                  onClick={() => setType(index, { statuses: type.statuses.filter((_, at) => at !== statusIndex) })}
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              className="secondary-button compact-button maintenance-icon-button"
              onClick={() => setType(index, { statuses: [...type.statuses, { name: "", needsFeedback: false }] })}
            >
              <Plus size={14} aria-hidden="true" /> Add status
            </button>
          </div>
          <div className="qm-type-summary">
            <span className="ems-edit-label">Summary page fields</span>
            <p className="field-hint">
              Tap what reviewers see on this type&apos;s Summary tab. Turning off <strong>Lead provider</strong> also hides crew names and signatures on
              this type&apos;s PCR. The patient&apos;s name is never shown on the Summary.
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
          </div>
          <div className="qm-type-groups">
            <span className="ems-edit-label">Reviewed by (leave all unchecked for everyone with EMS Quality Management)</span>
            {groups.length === 0 ? <p className="field-hint">No groups yet. Add them under Admin &gt; Groups.</p> : null}
            {groups.map((group) => {
              const on = type.reviewerGroupIds.includes(group.id);
              return (
                <label key={group.id} className="ems-edit-check">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      setType(index, { reviewerGroupIds: on ? type.reviewerGroupIds.filter((id) => id !== group.id) : [...type.reviewerGroupIds, group.id] })
                    }
                  />
                  {group.name}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
      <button type="button" className="secondary-button compact-button maintenance-icon-button" onClick={() => setTypes([...settings.reviewTypes, newType(settings.reviewTypes.length)])}>
        <Plus size={14} aria-hidden="true" /> Add review type
      </button>
      <div className="qm-lists">
        <label>
          Feedback categories (one per line)
          <textarea rows={6} value={categories} onChange={(event) => (setCategories(event.target.value), setDirty(true), setMessage(""))} />
        </label>
        <label>
          Ratings (one per line)
          <textarea rows={6} value={ratings} onChange={(event) => (setRatings(event.target.value), setDirty(true), setMessage(""))} />
        </label>
      </div>
      {error ? <p className="field-error">{error}</p> : null}
      <div className="header-actions">
        {message ? <span className="field-hint">{message}</span> : null}
        <button type="button" className="primary-button compact-button" disabled={saving || !dirty} onClick={() => void save()}>
          {saving ? "Saving…" : "Save QM Settings"}
        </button>
      </div>
    </div>
  );
}
