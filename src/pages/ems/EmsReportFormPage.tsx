import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  deleteEmsReport,
  emsStatusTone,
  getEmsLists,
  getEmsReport,
  getEmsReportHistory,
  getEmsSettings,
  patientName,
  updateEmsReport,
  type EmsAgencySettings,
  type EmsChange,
  type EmsLists,
  type EmsPayload,
  type EmsReportDetail,
} from "../../api/ems";
import { asText, EMS_SECTIONS, fieldLabel, isStateRequired, summaryFromPayload, type EmsSection } from "../../ems/emsForm";
import { NEMSIS_ELEMENTS } from "../../ems/nemsisElements.generated";
import { useModuleLookups } from "../../moduleLookups";
import { useMyPermissions } from "../../useMyPermissions";
import { EditDialog } from "../maintenance/MaintenanceSetupTabs";
import { errorText, formatDateKey, formatTimestamp24 } from "../maintenance/maintenanceUtils";
import { CrewTable, EmsField, HomeMedsTable, type EmsFieldContext } from "./EmsFields";
import { EmsDemoBanner, IncidentPicker } from "./EmsReportsPage";

function hasValue(payload: EmsPayload, key: string): boolean {
  const value = payload[key];
  if (Array.isArray(value)) return value.length > 0;
  return asText(value).trim().length > 0;
}

/** Illinois-required fields on screen in a section, and how many have a value. */
function sectionProgress(section: EmsSection, payload: EmsPayload): { filled: number; total: number } {
  let filled = 0;
  let total = 0;
  for (const group of section.groups) {
    if (group.table === "crew") {
      total += 1;
      if (hasValue(payload, "eCrew.CrewGroup")) filled += 1;
    }
    for (const field of group.fields ?? []) {
      if (!isStateRequired(field.key) || (field.visible && !field.visible(payload))) continue;
      total += 1;
      if (hasValue(payload, field.key)) filled += 1;
    }
  }
  return { filled, total };
}

function historyLabel(fieldName: string): string {
  if (fieldName === "eCrew.CrewGroup") return "Crew";
  if (fieldName === "eHistory.CurrentMedsGroup") return "Current Medications";
  if (fieldName.startsWith("custom.")) return fieldName.replace("custom.", "");
  const element = NEMSIS_ELEMENTS[fieldName];
  return element ? fieldLabel({ key: fieldName }) : fieldName;
}

/** One EHR, laid out like the NERIS report: section list on the left, the section's fields on the right. */
export function EmsReportFormPage({ reportId }: { reportId: string }) {
  const navigate = useNavigate();
  const lookups = useModuleLookups();
  const grants = useMyPermissions();
  const [report, setReport] = useState<EmsReportDetail | null>(null);
  const [payload, setPayload] = useState<EmsPayload>({});
  const [dirty, setDirty] = useState(false);
  const [lists, setLists] = useState<EmsLists>({});
  const [settings, setSettings] = useState<EmsAgencySettings | null>(null);
  const [history, setHistory] = useState<EmsChange[]>([]);
  const [sectionId, setSectionId] = useState(EMS_SECTIONS[0].id);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [linking, setLinking] = useState(false);

  const loadHistory = useCallback(() => {
    void getEmsReportHistory(reportId)
      .then(setHistory)
      .catch(() => setHistory([]));
  }, [reportId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void getEmsReport(reportId)
      .then((detail) => {
        if (!active) return;
        setReport(detail);
        setPayload(detail.payload ?? {});
        setDirty(false);
      })
      .catch((loadError) => {
        if (active) setError(errorText(loadError, "Could not load this EHR."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    void getEmsLists()
      .then((next) => {
        if (active) setLists(next);
      })
      .catch(() => undefined);
    void getEmsSettings()
      .then((next) => {
        if (active) setSettings(next);
      })
      .catch(() => undefined);
    loadHistory();
    return () => {
      active = false;
    };
  }, [reportId, loadHistory]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const locked = report?.status === "Locked";
  const canEdit = Boolean(report) && !locked && grants?.["ems.write"] !== false;
  const canDelete = grants?.["ems.review"] === true;

  const patch = useCallback((changes: EmsPayload) => {
    setPayload((previous) => ({ ...previous, ...changes }));
    setDirty(true);
    setMessage("");
  }, []);

  const context: EmsFieldContext = { payload, disabled: !canEdit, lookups, lists, settings, patch };
  const sectionIndex = EMS_SECTIONS.findIndex((section) => section.id === sectionId);
  const section = EMS_SECTIONS[sectionIndex] ?? EMS_SECTIONS[0];
  const progress = useMemo(
    () => Object.fromEntries(EMS_SECTIONS.map((entry) => [entry.id, sectionProgress(entry, payload)])),
    [payload],
  );

  const save = async (): Promise<boolean> => {
    if (!report) return false;
    setSaving(true);
    setError("");
    try {
      const saved = await updateEmsReport(report.id, {
        payload,
        summary: summaryFromPayload(payload),
        expectedUpdatedAt: report.updatedAt,
      });
      setReport(saved);
      setPayload(saved.payload ?? {});
      setDirty(false);
      setMessage(`Saved ${formatTimestamp24(saved.updatedAt)}`);
      loadHistory();
      return true;
    } catch (saveError) {
      setError(errorText(saveError, "Could not save this EHR."));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const goToSection = (index: number) => {
    const next = EMS_SECTIONS[index];
    if (!next) return;
    setSectionId(next.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const leave = () => {
    if (dirty && !window.confirm("You have unsaved changes. Leave without saving?")) return;
    navigate("/reporting/ems");
  };

  const linkIncident = async (incidentId: string) => {
    if (!report) return;
    if (dirty && !(await save())) return;
    try {
      const saved = await updateEmsReport(report.id, { incidentId });
      setReport(saved);
      setPayload(saved.payload ?? {});
      setLinking(false);
      setMessage(incidentId ? "Incident linked." : "Incident link removed.");
      loadHistory();
    } catch (linkError) {
      setError(errorText(linkError, "Could not link the incident."));
    }
  };

  const remove = async () => {
    if (!report || !window.confirm(`Delete EHR ${report.reportNumber}? It will be hidden from the list.`)) return;
    try {
      await deleteEmsReport(report.id);
      navigate("/reporting/ems");
    } catch (deleteError) {
      setError(errorText(deleteError, "Could not delete this EHR."));
    }
  };

  if (loading) {
    return (
      <section className="page-section">
        <p className="field-hint">Loading EHR...</p>
      </section>
    );
  }

  if (!report) {
    return (
      <section className="page-section">
        <header className="page-header">
          <div>
            <h1 className="page-title-keep">EHR not found</h1>
            <p>{error || "This EHR does not exist or was deleted."}</p>
          </div>
          <div className="header-actions">
            <button type="button" className="secondary-button compact-button" onClick={() => navigate("/reporting/ems")}>
              Back to EMS Reports
            </button>
          </div>
        </header>
      </section>
    );
  }

  const name = patientName({ patientFirstName: asText(payload["ePatient.03"]), patientLastName: asText(payload["ePatient.02"]) });
  const unit = asText(payload["eResponse.13"]);
  const incidentNumber = asText(payload["eResponse.03"]);

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <div className="neris-report-title-row">
            <h1 className="page-title-keep">EHR {report.reportNumber}</h1>
            <span className={`neris-status-pill tone tone-${emsStatusTone(report.status)}`}>{report.status}</span>
            {dirty ? <span className="tone tone-warning">Unsaved changes</span> : null}
          </div>
          <p>
            <strong>{name || "Patient not entered"}</strong>
            {unit ? ` — ${unit}` : ""}
            {incidentNumber ? ` — Incident ${incidentNumber}` : ""}
          </p>
          <div className="neris-incident-meta">
            <span>
              Service date <strong>{formatDateKey(report.serviceDate) || "Not set"}</strong>
            </span>
            <span>
              Last saved <strong>{formatTimestamp24(report.updatedAt)}</strong> by <strong>{report.updatedBy || report.createdBy}</strong>
            </span>
          </div>
          {message ? <p className="save-message neris-header-feedback">{message}</p> : null}
          {error ? <p className="auth-error neris-header-feedback">{error}</p> : null}
        </div>
        <div className="header-actions">
          {report.incidentId ? (
            <button
              type="button"
              className="secondary-button compact-button"
              onClick={() => navigate(`/incidents-mapping/incidents/${encodeURIComponent(report.incidentId)}`)}
            >
              Open Incident
            </button>
          ) : null}
          {canEdit ? (
            <button type="button" className="secondary-button compact-button" onClick={() => setLinking(true)}>
              {report.incidentId ? "Change Incident" : "Link to Incident"}
            </button>
          ) : null}
          {canDelete ? (
            <button type="button" className="secondary-button compact-button" onClick={() => void remove()}>
              Delete
            </button>
          ) : null}
          <button type="button" className="secondary-button compact-button" onClick={leave}>
            Back to EMS Reports
          </button>
        </div>
      </header>
      <EmsDemoBanner />
      {locked ? (
        <div className="neris-lock-banner" role="status">
          This EHR is locked. A reviewer must unlock it before it can be changed.
        </div>
      ) : null}
      {linking ? (
        <LinkIncidentDialog current={report.incidentId} onCancel={() => setLinking(false)} onPick={(id) => void linkIncident(id)} />
      ) : null}

      <section className="neris-report-layout">
        <aside className="panel neris-sidebar">
          <div className="neris-sidebar-header">
            <h2>EHR</h2>
            <p>Report sections</p>
          </div>
          <nav className="neris-section-nav" aria-label="EHR section navigation">
            {EMS_SECTIONS.map((entry) => {
              const counts = progress[entry.id];
              return (
                <button
                  key={entry.id}
                  type="button"
                  className={entry.id === section.id ? "active" : ""}
                  onClick={() => setSectionId(entry.id)}
                >
                  <span>{entry.label}</span>
                  {entry.buildStep ? (
                    <span className="ems-nav-hint">Coming</span>
                  ) : counts && counts.total > 0 ? (
                    <span className={`ems-nav-hint${counts.filled === counts.total ? " ems-nav-done" : ""}`}>
                      {counts.filled}/{counts.total}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
          <details className="ems-history">
            <summary>Change history</summary>
            {history.length === 0 ? (
              <p className="field-hint">No changes yet.</p>
            ) : (
              <ul>
                {history.map((entry) => (
                  <li key={entry.id}>
                    <strong>{formatTimestamp24(entry.createdAt)}</strong> {entry.actorUsername}:{" "}
                    {entry.fieldNames.slice(0, 8).map(historyLabel).join(", ")}
                    {entry.fieldNames.length > 8 ? ` and ${entry.fieldNames.length - 8} more` : ""}
                  </li>
                ))}
              </ul>
            )}
          </details>
        </aside>

        <article className="panel neris-form-panel">
          <div className="panel-header">
            <h2>{section.label}</h2>
          </div>
          <p className="panel-description">{section.helper} Fields marked * are collected by Illinois (IDPH).</p>
          {section.buildStep ? (
            <div className="neris-section-placeholder">
              <strong>This section is built in plan step {section.buildStep}.</strong>
              <ul className="ems-upcoming">
                {(section.upcoming ?? []).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="settings-form neris-field-grid">
              {section.groups.map((group) => (
                <div key={group.id} className="field-span-two ems-group">
                  <h3 className="ems-group-heading">{group.label}</h3>
                  <div className="settings-form neris-field-grid">
                    {group.table === "crew" ? <CrewTable context={context} /> : null}
                    {group.table === "homeMeds" ? <HomeMedsTable context={context} /> : null}
                    {(group.fields ?? [])
                      .filter((field) => !field.visible || field.visible(payload))
                      .map((field) => (
                        <EmsField key={field.key} field={field} context={context} />
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="neris-form-actions">
            <button
              type="button"
              className="secondary-button compact-button"
              disabled={sectionIndex <= 0}
              onClick={() => goToSection(sectionIndex - 1)}
            >
              Previous
            </button>
            <button type="button" className="secondary-button compact-button" disabled={!canEdit || saving} onClick={() => void save()}>
              {saving ? "Saving..." : "Save"}
            </button>
            <button
              type="button"
              className="primary-button compact-button"
              disabled={sectionIndex >= EMS_SECTIONS.length - 1}
              onClick={() => goToSection(sectionIndex + 1)}
            >
              Next
            </button>
          </div>
        </article>
      </section>
    </section>
  );
}

function LinkIncidentDialog({ current, onCancel, onPick }: { current: string; onCancel: () => void; onPick: (incidentId: string) => void }) {
  const [incidentId, setIncidentId] = useState(current);
  return (
    <EditDialog title="Link to Incident" error="" saving={false} onSave={() => onPick(incidentId)} onCancel={onCancel}>
      <label className="property-form-wide">
        Incident
        <IncidentPicker inputId="ems-link-incident" value={incidentId} onChange={setIncidentId} />
      </label>
      <p className="field-hint property-form-wide">
        Linking only connects the two records. Fields already typed in the EHR are not changed. Clear the box and save to unlink.
      </p>
    </EditDialog>
  );
}