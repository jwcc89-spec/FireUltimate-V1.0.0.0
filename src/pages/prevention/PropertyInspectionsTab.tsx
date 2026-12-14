import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { getFireInspections, statusTone, type InspectionSummary } from "../../api/fireInspections";
import { errorText } from "../maintenance/maintenanceUtils";
import { inspectionHref, scheduledText } from "./preventionUtils";
import { ScheduleInspectionDialog } from "./ScheduleInspectionDialog";

/** The property's inspections, newest first, with Schedule Inspection prefilled to this property. */
export function PropertyInspectionsTab({ propertyId, canManage }: { propertyId: string; canManage: boolean }) {
  const navigate = useNavigate();
  const [rows, setRows] = useState<InspectionSummary[] | null>(null);
  const [error, setError] = useState("");
  const [scheduling, setScheduling] = useState(false);

  const load = useCallback(
    () =>
      getFireInspections(propertyId)
        .then((next) => {
          setRows(next);
          setError("");
        })
        .catch((failure) => setError(errorText(failure, "Could not load inspections."))),
    [propertyId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="property-preplans">
      {canManage ? (
        <div className="header-actions">
          <button type="button" className="primary-button compact-button maintenance-icon-button" onClick={() => setScheduling(true)}>
            <Plus size={14} aria-hidden="true" /> Schedule Inspection
          </button>
        </div>
      ) : null}
      {error ? <p className="field-error">{error}</p> : null}
      {rows === null ? (
        <p className="field-hint">Loading...</p>
      ) : rows.length === 0 ? (
        <p className="field-hint">No inspections yet.</p>
      ) : (
        <ul className="property-preplan-list">
          {rows.map((row) => (
            <li key={row.id}>
              <button type="button" className="edit-display-link" onClick={() => navigate(inspectionHref(row.id))}>
                {row.inspectionNumber} · {row.inspectionType}
              </button>
              <span className={`tone ${statusTone(row.status)}`}>{row.status}</span>
              {row.isReinspection ? <span className="tone tone-warning">REINSPECTION</span> : null}
              <span className="field-hint">
                {scheduledText(row)}
                {row.leadInspector ? ` · ${row.leadInspector}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
      {scheduling ? (
        <ScheduleInspectionDialog
          existing={null}
          propertyId={propertyId}
          onCancel={() => setScheduling(false)}
          onSaved={() => {
            setScheduling(false);
            void load();
          }}
        />
      ) : null}
    </div>
  );
}
