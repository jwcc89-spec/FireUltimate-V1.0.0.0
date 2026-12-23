import { useEffect, useState } from "react";
import { getAllEmsLists, type EmsLists } from "../../api/ems";
import { ALS2_PROCEDURE_CODES, ALS2_PROCEDURES, CMS_LEVELS, countsTowardAls2, isAlsOnly } from "../../ems/cmsServiceLevels";
import { errorText } from "../maintenance/maintenanceUtils";

/** ePCR Settings > Billing: the Medicare service level rules the chart will use to suggest ePayment.50 (plan 15.4). */
export function BillingSettingsPanel() {
  const [lists, setLists] = useState<EmsLists | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void getAllEmsLists()
      .then(setLists)
      .catch((loadError) => setError(errorText(loadError, "Could not load the pick lists.")));
  }, []);

  const procedures = (lists?.procedures ?? []).filter((item) => item.enabled);
  const medications = (lists?.medications ?? []).filter((item) => item.enabled);
  const als2Procedures = procedures.filter((item) => ALS2_PROCEDURE_CODES.has(item.code));
  const alsProcedures = procedures.filter((item) => isAlsOnly(item) && !ALS2_PROCEDURE_CODES.has(item.code));
  const als2Medications = medications.filter(countsTowardAls2);
  const alsMedications = medications.filter((item) => isAlsOnly(item) && !countsTowardAls2(item));
  const names = (items: { label: string }[]) => (items.length ? items.map((item) => item.label).join(", ") : "None on this department's list.");

  return (
    <div className="ems-settings-panel">
      <h3>CMS Service Level (ePayment.50)</h3>
      <p className="field-hint">
        <strong>Draft — not in use yet.</strong> These are the Medicare ground ambulance levels from 42 CFR 414.605 (amended December 9, 2024). After
        your biller or EMS|MC confirms them, the chart will suggest a level with its reason, and an admin can accept or change it. A level an admin
        already set is never overwritten.
      </p>
      <table className="ems-settings-table">
        <thead>
          <tr>
            <th>Level</th>
            <th>HCPCS</th>
            <th>When it applies</th>
          </tr>
        </thead>
        <tbody>
          {CMS_LEVELS.map((level) => (
            <tr key={level.code}>
              <td>{level.name}</td>
              <td>{level.hcpcs}</td>
              <td>{level.rule}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>ALS2 procedures (any one is enough)</h3>
      <ul>
        {ALS2_PROCEDURES.map((entry) => (
          <li key={entry}>{entry}</li>
        ))}
      </ul>

      <h3>How this department's pick lists would count</h3>
      {error ? <p className="field-error">{error}</p> : null}
      {!lists && !error ? <p className="field-hint">Loading…</p> : null}
      {lists ? (
        <table className="ems-settings-table">
          <tbody>
            <tr>
              <th>ALS2 procedures</th>
              <td>{names(als2Procedures)}</td>
            </tr>
            <tr>
              <th>Medications that count toward the three ALS2 doses (when given IV/IO)</th>
              <td>{names(als2Medications)}</td>
            </tr>
            <tr>
              <th>Other ALS interventions (ALS1): items not allowed at EMR or BLS</th>
              <td>{names([...alsProcedures, ...alsMedications])}</td>
            </tr>
          </tbody>
        </table>
      ) : null}
      <p className="field-hint">
        Levels come from each item&apos;s &quot;Levels allowed&quot; and routes on the Pick Lists tab. Normal saline and dextrose never count toward
        ALS2. Treat-and-release (no transport) has no Medicare ground level.
      </p>
    </div>
  );
}
