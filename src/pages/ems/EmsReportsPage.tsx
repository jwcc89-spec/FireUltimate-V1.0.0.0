import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Settings } from "lucide-react";
import {
  createEmsReport,
  emsStatusTone,
  getEmsReports,
  getEmsSettings,
  patientName,
  saveEmsSettings,
  type EmsAgencySettings,
  type EmsReportSummary,
} from "../../api/ems";
import { getIncidentList } from "../../api/incidents";
import type { IncidentCallSummary } from "../../appData";
import { ModuleTable, type ModuleTableColumn } from "../../components/ModuleTable";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import { fullNameForUsername, useModuleLookups } from "../../moduleLookups";
import { EditDialog } from "../maintenance/MaintenanceSetupTabs";
import { errorText, formatDateKey } from "../maintenance/maintenanceUtils";
import { useMyPermissions } from "../../useMyPermissions";

type ListFilter = "mine" | "Draft" | "In Review" | "Locked" | "all";

const FILTERS: { id: ListFilter; label: string }[] = [
  { id: "mine", label: "My Open" },
  { id: "Draft", label: "Draft" },
  { id: "In Review", label: "In Review" },
  { id: "Locked", label: "Locked" },
  { id: "all", label: "All" },
];

export function EmsDemoBanner() {
  return (
    <div className="ems-demo-banner" role="note">
      Demo: do not enter real patient information. Use made-up patients only.
    </div>
  );
}

function incidentOptionLabel(incident: IncidentCallSummary): string {
  const number = incident.incidentNumber || incident.callNumber;
  const when = incident.receivedAt ? incident.receivedAt.slice(0, 16) : "";
  return [number, incident.incidentType, incident.address, when].filter(Boolean).join(" — ");
}

/** Pick an incident to link (optional). Newest calls first. */
export function IncidentPicker({
  inputId,
  value,
  onChange,
}: {
  inputId: string;
  value: string;
  onChange: (incidentId: string) => void;
}) {
  const [incidents, setIncidents] = useState<IncidentCallSummary[] | null>(null);
  useEffect(() => {
    let active = true;
    void getIncidentList()
      .then((rows) => {
        if (active) setIncidents(rows);
      })
      .catch(() => {
        if (active) setIncidents([]);
      });
    return () => {
      active = false;
    };
  }, []);
  const options = (incidents ?? [])
    .slice()
    .sort((a, b) => (b.receivedAt || "").localeCompare(a.receivedAt || ""))
    .map((incident) => ({ value: incident.callNumber, label: incidentOptionLabel(incident) }));
  return (
    <NerisFlatSingleOptionSelect
      inputId={inputId}
      value={value}
      options={options}
      usePortal
      allowClear
      placeholder={incidents === null ? "Loading..." : "Search incident number or address"}
      onChange={onChange}
    />
  );
}

function EmsSettingsDialog({ onClose }: { onClose: () => void }) {
  const [settings, setSettings] = useState<EmsAgencySettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const year = String(new Date().getFullYear()).slice(-2);

  useEffect(() => {
    void getEmsSettings()
      .then(setSettings)
      .catch((loadError) => setError(errorText(loadError, "Could not load EMS settings.")));
  }, []);

  const set = (changes: Partial<EmsAgencySettings>) => setSettings((previous) => (previous ? { ...previous, ...changes } : previous));

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    setError("");
    try {
      await saveEmsSettings(settings);
      onClose();
    } catch (saveError) {
      setError(errorText(saveError, "Could not save EMS settings."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <EditDialog title="EMS Settings" error={error} saving={saving} onSave={() => void save()} onCancel={onClose}>
      {settings ? (
        <>
          <label className="property-form-wide">
            Agency Name (printed on charts)
            <input type="text" value={settings.agencyName} maxLength={200} onChange={(event) => set({ agencyName: event.target.value })} />
          </label>
          <label>
            IDPH Agency ID
            <input type="text" value={settings.agencyStateId} maxLength={50} onChange={(event) => set({ agencyStateId: event.target.value })} />
          </label>
          <label>
            Agency Number
            <input type="text" value={settings.agencyNumber} maxLength={50} onChange={(event) => set({ agencyNumber: event.target.value })} />
          </label>
          <label className="property-form-wide">
            Report Number Format
            <select value={settings.reportNumberDigits} onChange={(event) => set({ reportNumberDigits: Number(event.target.value) })}>
              {[3, 4, 5, 6, 7].map((digits) => (
                <option key={digits} value={digits}>
                  {year}-{"1".padStart(digits, "0")} ({digits} digits after the year)
                </option>
              ))}
            </select>
          </label>
          <p className="field-hint property-form-wide">
            Applies to new EHRs. Existing numbers don't change; a reviewer can change one on the EHR's Review tab.
          </p>
        </>
      ) : (
        <p className="field-hint property-form-wide">Loading...</p>
      )}
    </EditDialog>
  );
}

function NewEhrDialog({ onCancel, onCreated }: { onCancel: () => void; onCreated: (id: string) => void }) {
  const [incidentId, setIncidentId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  return (
    <EditDialog
      title="New EHR"
      error={error}
      saving={saving}
      onSave={() => {
        setSaving(true);
        setError("");
        void createEmsReport(incidentId ? { incidentId } : {})
          .then((report) => onCreated(report.id))
          .catch((createError) => {
            setError(errorText(createError, "Could not create the EHR."));
            setSaving(false);
          });
      }}
      onCancel={onCancel}
    >
      <label className="property-form-wide">
        Incident (optional)
        <IncidentPicker inputId="new-ehr-incident" value={incidentId} onChange={setIncidentId} />
      </label>
      <p className="field-hint property-form-wide">
        Linking an incident copies its number, address and call time into the EHR. You can link one later too.
      </p>
    </EditDialog>
  );
}

/** Reporting > EMS: every EHR (patient care report) in the department. */
export function EmsReportsPage() {
  const navigate = useNavigate();
  const lookups = useModuleLookups();
  const [rows, setRows] = useState<EmsReportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ListFilter>("mine");
  const [creating, setCreating] = useState(false);
  const [editingSettings, setEditingSettings] = useState(false);
  const grants = useMyPermissions();
  const [viewer, setViewer] = useState("");

  useEffect(() => {
    let active = true;
    void getEmsReports()
      .then((next) => {
        if (active) setRows(next);
      })
      .catch((loadError) => {
        if (active) setError(errorText(loadError, "Could not load EHRs."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    void fetch("/api/auth/session")
      .then(async (response) => (response.ok ? response.json() : null))
      .then((json: { user?: { name?: string } } | null) => {
        if (active) setViewer(String(json?.user?.name ?? "").trim());
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const viewerNames = useMemo(() => {
    const names = new Set<string>();
    if (viewer) {
      names.add(viewer.toLowerCase());
      names.add(fullNameForUsername(lookups, viewer).toLowerCase());
    }
    return names;
  }, [viewer, lookups]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === "mine") {
        if (row.status === "Locked") return false;
        const mine = [row.createdBy, row.primaryProviderName].some((name) => viewerNames.has(name.toLowerCase()));
        if (!mine) return false;
      } else if (filter !== "all" && row.status !== filter) {
        return false;
      }
      if (!term) return true;
      return [row.reportNumber, row.incidentNumber, row.unit, patientName(row), row.chiefComplaint, row.primaryProviderName].some(
        (value) => value.toLowerCase().includes(term),
      );
    });
  }, [rows, search, filter, viewerNames]);

  const columns: ModuleTableColumn<EmsReportSummary>[] = [
    { id: "number", label: "Report #", width: 110, value: (row) => row.reportNumber, render: (row) => <strong>{row.reportNumber}</strong> },
    {
      id: "date",
      label: "Date",
      width: 110,
      value: (row) => row.serviceDate || row.createdAt,
      render: (row) => formatDateKey(row.serviceDate) || "—",
    },
    { id: "incident", label: "Incident #", width: 120, value: (row) => row.incidentNumber, render: (row) => row.incidentNumber || "—" },
    { id: "unit", label: "Unit", width: 90, value: (row) => row.unit, render: (row) => row.unit || "—" },
    { id: "patient", label: "Patient", width: 180, value: (row) => patientName(row), render: (row) => patientName(row) || "—" },
    {
      id: "complaint",
      label: "Chief Complaint",
      width: 180,
      value: (row) => row.chiefComplaint,
      render: (row) => row.chiefComplaint || "—",
    },
    {
      id: "disposition",
      label: "Disposition",
      width: 200,
      value: (row) => row.dispositionLabel,
      render: (row) => row.dispositionLabel || "—",
    },
    {
      id: "provider",
      label: "Provider",
      width: 160,
      value: (row) => row.primaryProviderName,
      render: (row) => row.primaryProviderName || "—",
    },
    {
      id: "status",
      label: "Status",
      width: 110,
      value: (row) => row.status,
      render: (row) => <span className={`tone tone-${emsStatusTone(row.status)}`}>{row.status}</span>,
    },
  ];

  const toolbar = (
    <>
      <input
        type="search"
        className="maintenance-search"
        value={search}
        placeholder="Search report, incident, unit, patient"
        aria-label="Search EHRs"
        onChange={(event) => setSearch(event.target.value)}
      />
      {FILTERS.map((entry) => (
        <button
          key={entry.id}
          type="button"
          className={`secondary-button compact-button ${filter === entry.id ? "department-toggle-active" : ""}`}
          onClick={() => setFilter(entry.id)}
        >
          {entry.label}
        </button>
      ))}
    </>
  );

  const emptyText =
    rows.length === 0
      ? "No EHRs yet. Click New EHR, or Start EHR on an incident."
      : filter === "mine"
        ? "None of your open EHRs match. Try All."
        : "No EHRs match this search.";

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1 className="page-title-keep">EMS Reports (EHR)</h1>
          <p>Patient care reports. Each EHR can be linked to an incident.</p>
        </div>
        <div className="header-actions">
          {grants?.["ems.manage"] === true ? (
            <button type="button" className="secondary-button compact-button maintenance-icon-button" onClick={() => setEditingSettings(true)}>
              <Settings size={14} aria-hidden="true" /> EMS Settings
            </button>
          ) : null}
          <button type="button" className="primary-button compact-button maintenance-icon-button" onClick={() => setCreating(true)}>
            <Plus size={14} aria-hidden="true" /> New EHR
          </button>
        </div>
      </header>
      <EmsDemoBanner />
      {error ? <p className="field-error">{error}</p> : null}
      {editingSettings ? <EmsSettingsDialog onClose={() => setEditingSettings(false)} /> : null}
      {creating ? (
        <NewEhrDialog onCancel={() => setCreating(false)} onCreated={(id) => navigate(`/reporting/ems/${encodeURIComponent(id)}`)} />
      ) : null}
      <article className="panel">
        {loading ? (
          <p className="field-hint">Loading...</p>
        ) : (
          <ModuleTable
            tableId="ems-reports"
            toolbarStart={toolbar}
            columns={columns}
            rows={filtered}
            rowKey={(row) => row.id}
            onRowClick={(row) => navigate(`/reporting/ems/${encodeURIComponent(row.id)}`)}
            emptyText={emptyText}
            defaultSort={{ id: "number", direction: "desc" }}
          />
        )}
      </article>
    </section>
  );
}
