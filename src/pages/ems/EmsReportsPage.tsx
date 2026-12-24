import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, TriangleAlert, Upload } from "lucide-react";
import {
  createEmsReport,
  emsStatusTone,
  getEmsReports,
  getEmsSettings,
  importEmsNemsisXml,
  patientName,
  type EmsReportSummary,
} from "../../api/ems";
import { getIncidentList } from "../../api/incidents";
import { getNeedsFix } from "../../api/qm";
import { QmScoreCard } from "./QmScoreCard";
import type { IncidentCallSummary } from "../../appData";
import { ModuleTable, type ModuleTableColumn } from "../../components/ModuleTable";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import { fullNameForUsername, useModuleLookups } from "../../moduleLookups";
import { EditDialog } from "../maintenance/MaintenanceSetupTabs";
import { errorText, formatDateKey } from "../maintenance/maintenanceUtils";

type ListFilter = "mine" | "Draft" | "In Review" | "Info Needed" | "Locked" | "all";

const FILTERS: { id: ListFilter; label: string }[] = [
  { id: "mine", label: "My Open" },
  { id: "Draft", label: "Draft" },
  { id: "In Review", label: "In Review" },
  { id: "Info Needed", label: "Info Needed" },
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

function NewEhrDialog({ onCancel, onCreated }: { onCancel: () => void; onCreated: (id: string) => void }) {
  const [incidentId, setIncidentId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  return (
    <EditDialog
      title="New ePCR"
      error={error}
      saving={saving}
      onSave={() => {
        setSaving(true);
        setError("");
        void createEmsReport(incidentId ? { incidentId } : {})
          .then((report) => onCreated(report.id))
          .catch((createError) => {
            setError(errorText(createError, "Could not create the ePCR."));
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
        Linking an incident copies its number, address and call time into the ePCR. You can link one later too.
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
  const [viewer, setViewer] = useState("");
  const [importAllowed, setImportAllowed] = useState(false);
  const [importing, setImporting] = useState(false);
  const [needsFix, setNeedsFix] = useState<EmsReportSummary[]>([]);
  const importInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void getEmsSettings()
      .then((settings) => {
        if (active) setImportAllowed(Boolean(settings.nemsisImportAllowed));
      })
      .catch(() => undefined);
    void getNeedsFix()
      .then((next) => {
        if (active) setNeedsFix(next);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const importFile = async (file: File) => {
    setImporting(true);
    setError("");
    try {
      const report = await importEmsNemsisXml(await file.text());
      if (report.importSkipped.length > 0) {
        window.alert(
          `Imported ${report.reportNumber}. These parts of the file were not kept:\n\n${report.importSkipped
            .map((item) => `• ${item.element}: ${item.reason}`)
            .join("\n")}`,
        );
      }
      navigate(`/reporting/ems/${encodeURIComponent(report.id)}`);
    } catch (importError) {
      setError(errorText(importError, "Could not import the NEMSIS file."));
    } finally {
      setImporting(false);
      if (importInput.current) importInput.current.value = "";
    }
  };

  useEffect(() => {
    let active = true;
    void getEmsReports()
      .then((next) => {
        if (active) setRows(next);
      })
      .catch((loadError) => {
        if (active) setError(errorText(loadError, "Could not load ePCRs."));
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
      return [row.reportNumber, row.incidentNumber, row.address, row.unit, patientName(row), row.chiefComplaint, row.primaryProviderName].some(
        (value) => value.toLowerCase().includes(term),
      );
    });
  }, [rows, search, filter, viewerNames]);

  const columns: ModuleTableColumn<EmsReportSummary>[] = [
    // Its own department counter, so it starts hidden. Turn it on in Configure Table.
    {
      id: "number",
      label: "Report #",
      width: 110,
      defaultHidden: true,
      value: (row) => row.reportNumber,
      render: (row) => <strong>{row.reportNumber}</strong>,
    },
    {
      id: "date",
      label: "Date",
      width: 110,
      filterType: "date",
      value: (row) => row.serviceDate || row.createdAt,
      render: (row) => formatDateKey(row.serviceDate) || "—",
    },
    { id: "incident", label: "Incident #", width: 120, value: (row) => row.incidentNumber, render: (row) => row.incidentNumber || "—" },
    { id: "address", label: "Address", width: 200, value: (row) => row.address, render: (row) => row.address || "—" },
    { id: "unit", label: "Unit", width: 90, filterType: "select", value: (row) => row.unit, render: (row) => row.unit || "—" },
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
      filterType: "select",
      value: (row) => row.dispositionLabel,
      render: (row) => row.dispositionLabel || "—",
    },
    {
      id: "provider",
      label: "Provider",
      width: 160,
      filterType: "select",
      value: (row) => row.primaryProviderName,
      render: (row) => row.primaryProviderName || "—",
    },
    {
      id: "status",
      label: "Status",
      width: 110,
      filterType: "select",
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
        placeholder="Search report, incident, address, unit, patient"
        aria-label="Search ePCRs"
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
      ? "No ePCRs yet. Click New ePCR, or Start ePCR on an incident."
      : filter === "mine"
        ? "None of your open ePCRs match. Try All."
        : "No ePCRs match this search.";

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1 className="page-title-keep">ePCR</h1>
          <p>Patient care reports. Each ePCR can be linked to an incident.</p>
        </div>
        <div className="header-actions">
          {importAllowed ? (
            <>
              <button
                type="button"
                className="secondary-button compact-button maintenance-icon-button"
                disabled={importing}
                onClick={() => importInput.current?.click()}
              >
                <Upload size={14} aria-hidden="true" /> {importing ? "Importing…" : "Import NEMSIS XML"}
              </button>
              <input
                ref={importInput}
                type="file"
                accept=".xml,text/xml,application/xml"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void importFile(file);
                }}
              />
            </>
          ) : null}
          <button type="button" className="primary-button compact-button maintenance-icon-button" onClick={() => setCreating(true)}>
            <Plus size={14} aria-hidden="true" /> New ePCR
          </button>
        </div>
      </header>
      <EmsDemoBanner />
      {error ? <p className="field-error">{error}</p> : null}
      {needsFix.length > 0 ? (
        <article className="panel ems-needs-fix">
          <h2>
            <TriangleAlert size={16} aria-hidden="true" /> Needs my fix ({needsFix.length})
          </h2>
          <p className="field-hint">Quality Management sent these charts back. Open one, fix what QM listed, and Lock it again.</p>
          <ul>
            {needsFix.map((row) => (
              <li key={row.id}>
                <button type="button" className="link-button" onClick={() => navigate(`/reporting/ems/${encodeURIComponent(row.id)}`)}>
                  ePCR {row.reportNumber}
                  {row.incidentNumber ? ` · Incident ${row.incidentNumber}` : ""}
                  {row.serviceDate ? ` · ${formatDateKey(row.serviceDate)}` : ""}
                  {row.unit ? ` · ${row.unit}` : ""}
                </button>
              </li>
            ))}
          </ul>
        </article>
      ) : null}
      <details className="panel ems-my-scores">
        <summary>My ePCR scores</summary>
        <QmScoreCard />
      </details>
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
