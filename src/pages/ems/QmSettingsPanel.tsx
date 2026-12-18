import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  clinicalSummaryFieldsOf,
  getQmSettings,
  QM_SUMMARY_FIELD_KEYS,
  QM_SUMMARY_FIELD_LABELS,
  saveQmSettings,
  type QmReviewType,
  type QmSettings,
  type QmSummaryFieldKey,
} from "../../api/qm";
import { errorText } from "../maintenance/maintenanceUtils";

const linesOf = (value: string) => [...new Set(value.split("\n").map((line) => line.trim()).filter(Boolean))];

function newType(sortOrder: number): QmReviewType {
  return { id: "", name: "", statuses: [{ name: "Review Complete", needsFeedback: false }], autoCreateOnLock: false, reviewerGroupIds: [], sortOrder, enabled: true };
}

/** EMS Settings > Quality Management: review types, their statuses, who reviews them, and the feedback / rating lists. Saves on its own. */
export function QmSettingsPanel() {
  const [settings, setSettings] = useState<QmSettings | null>(null);
  const [categories, setCategories] = useState("");
  const [ratings, setRatings] = useState("");
  const [clinicalFields, setClinicalFields] = useState<QmSummaryFieldKey[]>([]);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const take = (next: QmSettings) => {
    setSettings(next);
    setCategories(next.feedbackCategories.join("\n"));
    setRatings(next.ratings.join("\n"));
    setClinicalFields(clinicalSummaryFieldsOf(next));
    setDirty(false);
  };

  useEffect(() => {
    void getQmSettings()
      .then(take)
      .catch((loadError) => setError(errorText(loadError, "Could not load QM settings.")));
  }, []);

  if (!settings) return error ? <p className="field-error">{error}</p> : <p className="field-hint">Loading…</p>;

  const groups = settings.groups ?? [];
  const setTypes = (reviewTypes: QmReviewType[]) => {
    setSettings({ ...settings, reviewTypes });
    setDirty(true);
    setMessage("");
  };
  const setType = (index: number, changes: Partial<QmReviewType>) =>
    setTypes(settings.reviewTypes.map((type, at) => (at === index ? { ...type, ...changes } : type)));

  const toggleClinicalField = (key: QmSummaryFieldKey, on: boolean) => {
    setClinicalFields((current) => (on ? [...current.filter((entry) => entry !== key), key] : current.filter((entry) => entry !== key)));
    setDirty(true);
    setMessage("");
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const next = await saveQmSettings({
        reviewTypes: settings.reviewTypes.map((type, index) => ({ ...type, sortOrder: index })),
        feedbackCategories: linesOf(categories),
        ratings: linesOf(ratings),
        clinicalSummaryFields: clinicalFields.length ? clinicalFields : clinicalSummaryFieldsOf(null),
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
      <fieldset className="qm-type-card">
        <legend>Clinical Summary rows</legend>
        <p className="field-hint">
          Tick what a Clinical review shows on the Summary tab. Lead provider stays off unless you turn it on — when it is off, the Clinical PCR also hides crew and provider names and the signature page. Documentation and Billing keep the full list.
        </p>
        <div className="ems-hidden-group">
          {QM_SUMMARY_FIELD_KEYS.map((key) => (
            <label key={key} className="ems-edit-check">
              <input type="checkbox" checked={clinicalFields.includes(key)} onChange={(event) => toggleClinicalField(key, event.target.checked)} />
              {QM_SUMMARY_FIELD_LABELS[key]}
            </label>
          ))}
        </div>
      </fieldset>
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
