import { useCallback, useEffect, useState } from "react";

import { Settings, Shirt } from "lucide-react";
import {
  createPpeItem,
  createPpeType,
  deletePpeItem,
  getPpe,
  updatePpeItem,
  updatePpeType,
  type PpeItem,
  type PpeOverview,
  type PpeType,
} from "../../api/ppe";
import { ModuleTable, type ModuleTableColumn } from "../../components/ModuleTable";
import { useTabParam } from "../../useTabParam";
import { useMyPermissions } from "../../useMyPermissions";
import { EditDialog } from "../maintenance/MaintenanceSetupTabs";
import { errorText, formatDateKey, formatTimestamp24 } from "../maintenance/maintenanceUtils";
import { useDialogSave } from "../maintenance/useDialogSave";
import "./ppe.css";

type Tab = "list" | "settings";

const EMPTY_ITEM = {
  userId: "",
  ppeTypeId: "",
  manufacturer: "",
  model: "",
  serial: "",
  size: "",
  manufactureDate: "",
  inServiceDate: "",
  status: "in_service",
};

/** Assets > PPE: the gear list. Checks are done in E-Checks. */
export function PpePage() {
  const grants = useMyPermissions();
  const canManage = grants?.["ppe.manage"] === true;
  const [tab, setTab] = useState<Tab>("list");
  useTabParam(canManage ? (["list", "settings"] as const) : (["list"] as const), setTab);
  const [data, setData] = useState<PpeOverview | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState<(typeof EMPTY_ITEM & { id?: string }) | null>(null);
  const [history, setHistory] = useState<PpeItem | null>(null);
  const dialog = useDialogSave();

  const load = useCallback(() => {
    getPpe()
      .then((next) => {
        setData(next);
        setError("");
      })
      .catch((loadError) => setError(errorText(loadError, "Could not load PPE.")));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveItem = () =>
    dialog.run(async () => {
      if (!draft) return;
      if (draft.id) await updatePpeItem(draft.id, draft);
      else await createPpeItem(draft);
      setDraft(null);
      setMessage("Gear saved.");
      load();
    }, "Could not save the gear.");

  const columns: ModuleTableColumn<PpeItem>[] = [
    { id: "member", label: "Member", width: 180, value: (row) => row.userName, render: (row) => <strong>{row.userName}</strong> },
    { id: "type", label: "Type", width: 120, value: (row) => row.typeName, render: (row) => row.typeName },
    { id: "serial", label: "Serial", width: 120, value: (row) => row.serial, render: (row) => row.serial || "—" },
    { id: "made", label: "Manufactured", width: 120, value: (row) => row.manufactureDate, render: (row) => (row.manufactureDate ? formatDateKey(row.manufactureDate) : "—") },
    { id: "retire", label: "Retirement", width: 120, value: (row) => row.retirementDate, render: (row) => (row.retirementDate ? formatDateKey(row.retirementDate) : "—") },
    { id: "status", label: "Status", width: 120, value: (row) => row.status, render: (row) => row.status.replaceAll("_", " ") },
    {
      id: "actions",
      label: "",
      width: 220,
      value: () => "",
      render: (row) => (
        <span className="ppe-actions">
          <button type="button" className="secondary-button compact-button" onClick={() => setHistory(row)}>
            History
          </button>
          {canManage ? (
            <button type="button" className="secondary-button compact-button" onClick={() => setDraft({ ...EMPTY_ITEM, ...row })}>
              Edit
            </button>
          ) : null}
        </span>
      ),
    },
  ];

  return (
    <section className="page-section ppe-page">
      <header className="page-header">
        <div>
          <h1>PPE</h1>
          <p>Gear assigned to each member. Retirement is the manufacture date plus the type’s years. Inspections and cleaning are recorded in E-Checks &gt; PPE Checks.</p>
        </div>
        {canManage && tab === "list" ? (
          <div className="header-actions">
            <button type="button" className="primary-button" onClick={() => setDraft({ ...EMPTY_ITEM, ppeTypeId: data?.types.find((type) => type.name === "Coat")?.id ?? data?.types[0]?.id ?? "" })}>
              Add gear
            </button>
          </div>
        ) : null}
      </header>
      <nav className="department-editor-toolbar-actions maintenance-tabs" aria-label="PPE sections">
        <button type="button" className={tab === "list" ? "is-active" : ""} onClick={() => setTab("list")}>
          <Shirt size={14} aria-hidden="true" /> List
        </button>
        {canManage ? (
          <button type="button" className={tab === "settings" ? "is-active" : ""} onClick={() => setTab("settings")}>
            <Settings size={14} aria-hidden="true" /> Settings
          </button>
        ) : null}
      </nav>
      {message ? <p className="tone tone-positive">{message}</p> : null}
      {error ? <p className="field-error">{error}</p> : null}
      {!data && !error ? <p className="field-hint">Loading...</p> : null}
      {data && tab === "list" ? (
        <ModuleTable tableId="ppe-list" columns={columns} rows={data.items} rowKey={(row) => row.id} emptyText="No gear assigned yet." defaultSort={{ id: "member", direction: "asc" }} />
      ) : null}
      {data && tab === "settings" && canManage ? <TypeSettings key={data.types.map((type) => type.id).join(",")} types={data.types} onSaved={() => { setMessage("PPE types saved."); load(); }} /> : null}

      {draft && data ? (
        <EditDialog
          title={draft.id ? "Edit gear" : "Add gear"}
          error={dialog.error}
          saving={dialog.saving}
          onSave={() => void saveItem()}
          onCancel={() => setDraft(null)}
          onDelete={
            draft.id
              ? () =>
                  dialog.run(async () => {
                    await deletePpeItem(draft.id!);
                    setDraft(null);
                    setMessage("Gear deleted.");
                    load();
                  }, "Could not delete the gear.")
              : undefined
          }
        >
          <label>
            Member
            <select value={draft.userId} onChange={(event) => setDraft({ ...draft, userId: event.target.value })}>
              <option value="">Pick a member</option>
              {data.members.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {member.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Type
            <select value={draft.ppeTypeId} onChange={(event) => setDraft({ ...draft, ppeTypeId: event.target.value })}>
              <option value="">Pick a type</option>
              {data.types.filter((type) => type.active).map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Manufacturer
            <input value={draft.manufacturer} onChange={(event) => setDraft({ ...draft, manufacturer: event.target.value })} />
          </label>
          <label>
            Model
            <input value={draft.model} onChange={(event) => setDraft({ ...draft, model: event.target.value })} />
          </label>
          <label>
            Serial
            <input value={draft.serial} onChange={(event) => setDraft({ ...draft, serial: event.target.value })} />
          </label>
          <label>
            Size
            <input value={draft.size} onChange={(event) => setDraft({ ...draft, size: event.target.value })} />
          </label>
          <label>
            Manufacture date
            <input type="date" value={draft.manufactureDate} onChange={(event) => setDraft({ ...draft, manufactureDate: event.target.value })} />
          </label>
          <label>
            In-service date
            <input type="date" value={draft.inServiceDate} onChange={(event) => setDraft({ ...draft, inServiceDate: event.target.value })} />
          </label>
          <label>
            Status
            <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
              <option value="in_service">In service</option>
              <option value="out_of_service">Out of service</option>
              <option value="retired">Retired</option>
            </select>
          </label>
        </EditDialog>
      ) : null}

      {history ? (
        <EditDialog title={`${history.typeName} history`} error="" saving={false} onSave={() => setHistory(null)} onCancel={() => setHistory(null)} readOnly>
          {history.events.length === 0 ? <p className="field-hint">No checks recorded yet.</p> : null}
          {history.events.map((event) => (
            <p key={event.id}>
              {formatTimestamp24(event.occurredAt)} · {event.kind.replaceAll("_", " ")}
              {event.note ? ` · ${event.note}` : ""}
            </p>
          ))}
        </EditDialog>
      ) : null}
    </section>
  );
}

function TypeSettings({ types, onSaved }: { types: PpeType[]; onSaved: () => void }) {
  const [rows, setRows] = useState(types);
  const [error, setError] = useState("");
  const save = async (row: PpeType) => {
    try {
      await updatePpeType(row.id, row);
      setError("");
      onSaved();
    } catch (saveError) {
      setError(errorText(saveError, "Could not save the type."));
    }
  };
  const add = async () => {
    try {
      await createPpeType({ name: "New type", routineInspectionMonths: 6, advancedInspectionMonths: 12, advancedCleaningMonths: 12, retirementYears: 10 });
      setError("");
      onSaved();
    } catch (saveError) {
      setError(errorText(saveError, "Could not add the type."));
    }
  };
  return (
    <article className="panel">
      {error ? <p className="field-error">{error}</p> : null}
      <p className="field-hint">Defaults are 6, 12 and 12 months, and retire at 10 years. Change them per type.</p>
      <button type="button" className="secondary-button" onClick={() => void add()}>
        Add type
      </button>
      {rows.map((row) => (
        <div key={row.id} className="ppe-type-row">
          <label>
            Name
            <input value={row.name} onChange={(event) => setRows(rows.map((entry) => (entry.id === row.id ? { ...entry, name: event.target.value } : entry)))} />
          </label>
          <label>
            Routine months
            <input type="number" min={1} value={row.routineInspectionMonths} onChange={(event) => setRows(rows.map((entry) => (entry.id === row.id ? { ...entry, routineInspectionMonths: Number(event.target.value) || 1 } : entry)))} />
          </label>
          <label>
            Advanced months
            <input type="number" min={1} value={row.advancedInspectionMonths} onChange={(event) => setRows(rows.map((entry) => (entry.id === row.id ? { ...entry, advancedInspectionMonths: Number(event.target.value) || 1 } : entry)))} />
          </label>
          <label>
            Cleaning months
            <input type="number" min={1} value={row.advancedCleaningMonths} onChange={(event) => setRows(rows.map((entry) => (entry.id === row.id ? { ...entry, advancedCleaningMonths: Number(event.target.value) || 1 } : entry)))} />
          </label>
          <label>
            Retirement years
            <input type="number" min={1} value={row.retirementYears} onChange={(event) => setRows(rows.map((entry) => (entry.id === row.id ? { ...entry, retirementYears: Number(event.target.value) || 1 } : entry)))} />
          </label>
          <button type="button" className="primary-button" onClick={() => void save(row)}>
            Save
          </button>
        </div>
      ))}
    </article>
  );
}
