import { useCallback, useEffect, useState } from "react";
import { getPpeDue, recordPpeEvent, type PpeItem } from "../../api/ppe";
import { ModuleTable, type ModuleTableColumn } from "../../components/ModuleTable";
import { errorText, formatDateKey } from "../maintenance/maintenanceUtils";
import "./ppe.css";

/** E-Checks > PPE Checks: everything due, recorded here. */
export function PpeChecksPage() {
  const [rows, setRows] = useState<PpeItem[] | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(() => {
    getPpeDue()
      .then((next) => {
        setRows(next);
        setError("");
      })
      .catch((loadError) => setError(errorText(loadError, "Could not load PPE checks.")));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const record = async (item: PpeItem, kind: string, failed = false) => {
    setBusyId(item.id);
    try {
      await recordPpeEvent({ itemId: item.id, kind, failed, note: failed ? "Failed PPE check" : "" });
      if (failed) {
        await fetch("/api/maintenance/records", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            assetKind: "equipment",
            description: `PPE failed: ${item.typeName} for ${item.userName}${item.serial ? ` (${item.serial})` : ""}`,
            status: "Open",
            priority: "Medium",
          }),
        }).catch(() => null);
      }
      setMessage(failed ? "Failed check saved. A Maintenance work order was opened if you can create one." : "Check saved.");
      setError("");
      load();
    } catch (saveError) {
      setError(errorText(saveError, "Could not save the check."));
    } finally {
      setBusyId("");
    }
  };

  const columns: ModuleTableColumn<PpeItem>[] = [
    { id: "member", label: "Member", width: 160, value: (row) => row.userName, render: (row) => <strong>{row.userName}</strong> },
    { id: "station", label: "Station", width: 120, value: (row) => row.station, render: (row) => row.station || "—" },
    { id: "type", label: "Type", width: 110, value: (row) => row.typeName, render: (row) => row.typeName },
    { id: "routine", label: "Routine due", width: 120, value: (row) => row.routineDue, render: (row) => (row.routineDue ? formatDateKey(row.routineDue) : "—") },
    { id: "advanced", label: "Advanced due", width: 120, value: (row) => row.advancedDue, render: (row) => (row.advancedDue ? formatDateKey(row.advancedDue) : "—") },
    { id: "clean", label: "Cleaning due", width: 120, value: (row) => row.cleaningDue, render: (row) => (row.cleaningDue ? formatDateKey(row.cleaningDue) : "—") },
    { id: "retire", label: "Retirement", width: 120, value: (row) => row.retirementDate, render: (row) => (row.retirementDate ? formatDateKey(row.retirementDate) : "—") },
    {
      id: "actions",
      label: "",
      width: 320,
      value: () => "",
      render: (row) => (
        <span className="ppe-actions">
          <button type="button" className="secondary-button compact-button" disabled={busyId === row.id} onClick={() => void record(row, "routine_inspection")}>
            Routine
          </button>
          <button type="button" className="secondary-button compact-button" disabled={busyId === row.id} onClick={() => void record(row, "advanced_inspection")}>
            Advanced
          </button>
          <button type="button" className="secondary-button compact-button" disabled={busyId === row.id} onClick={() => void record(row, "advanced_cleaning")}>
            Cleaning
          </button>
          <button type="button" className="secondary-button compact-button" disabled={busyId === row.id} onClick={() => void record(row, "routine_inspection", true)}>
            Fail
          </button>
        </span>
      ),
    },
  ];

  return (
    <section className="page-section ppe-page">
      <header className="page-header">
        <div>
          <h1>PPE Checks</h1>
          <p>Gear due for inspection or cleaning, by member and station. A failed item can open a Maintenance work order.</p>
        </div>
      </header>
      {message ? <p className="tone tone-positive">{message}</p> : null}
      {error ? <p className="field-error">{error}</p> : null}
      {!rows && !error ? <p className="field-hint">Loading...</p> : null}
      {rows ? (
        <ModuleTable tableId="ppe-due" columns={columns} rows={rows} rowKey={(row) => row.id} emptyText="No PPE checks are due." defaultSort={{ id: "member", direction: "asc" }} />
      ) : null}
    </section>
  );
}
