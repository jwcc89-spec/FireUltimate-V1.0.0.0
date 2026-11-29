import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { createEmsReport, emsStatusTone, getEmsReports, patientName, type EmsReportSummary } from "../../api/ems";
import { errorText } from "../maintenance/maintenanceUtils";

/** EHRs linked to one incident, with Start EHR. Hidden for users without EMS access. */
export function IncidentEhrPanel({ incidentId }: { incidentId: string }) {
  const navigate = useNavigate();
  const [reports, setReports] = useState<EmsReportSummary[] | null>(null);
  const [allowed, setAllowed] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void getEmsReports({ incidentId })
      .then((rows) => {
        if (active) setReports(rows);
      })
      .catch(() => {
        if (active) setAllowed(false);
      });
    return () => {
      active = false;
    };
  }, [incidentId]);

  if (!allowed) return null;

  const start = () => {
    setStarting(true);
    setError("");
    void createEmsReport({ incidentId })
      .then((report) => navigate(`/reporting/ems/${encodeURIComponent(report.id)}`))
      .catch((startError) => {
        setError(errorText(startError, "Could not start the EHR."));
        setStarting(false);
      });
  };

  return (
    <article className="panel ems-incident-panel">
      <div className="ems-incident-panel-header">
        <h2>EMS Reports (EHR)</h2>
        <button type="button" className="primary-button compact-button maintenance-icon-button" disabled={starting} onClick={start}>
          <Plus size={14} aria-hidden="true" /> {starting ? "Starting..." : "Start EHR"}
        </button>
      </div>
      {error ? <p className="field-error">{error}</p> : null}
      {reports === null ? (
        <p className="field-hint">Loading...</p>
      ) : reports.length === 0 ? (
        <p className="field-hint">No EHR for this incident yet. Start one for each patient.</p>
      ) : (
        <ul className="ems-incident-list">
          {reports.map((report) => (
            <li key={report.id}>
              <button type="button" className="link-button" onClick={() => navigate(`/reporting/ems/${encodeURIComponent(report.id)}`)}>
                EHR {report.reportNumber}
              </button>
              <span>{patientName(report) || "Patient not entered"}</span>
              <span>{report.unit || "—"}</span>
              <span className={`tone tone-${emsStatusTone(report.status)}`}>{report.status}</span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
