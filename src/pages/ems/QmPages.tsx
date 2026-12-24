import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ChevronDown, ChevronLeft, ExternalLink, FileText, Info, MessageCircle, MessagesSquare, Minus, Plus, Send, StickyNote } from "lucide-react";
import { displayValue } from "../../ems/emsClinical";
import { optionLabel } from "../../ems/emsForm";
import { QM_CHART_FIELD_BY_KEY } from "../../ems/qmSummaryFields";
import { emsStatusTone, getEmsSettings, type EmsAgencySettings } from "../../api/ems";
import {
  addQmFeedback,
  addQmNote,
  addQmReview,
  addQmReviewerMessage,
  clinicalSummaryFieldsOf,
  getQmPeople,
  type QmPerson,
  getQmReview,
  getQmReviews,
  isScoredReviewType,
  qmStatusTone,
  QM_SUMMARY_FIELD_LABELS,
  type QmReviewDetail,
  type QmReviewRow,
  type QmReviewType,
  type QmSummaryFieldKey,
  updateQmReview,
} from "../../api/qm";
import { ModuleTable, type ModuleTableColumn } from "../../components/ModuleTable";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import { useClinicalQmOnly } from "../../useMyPermissions";
import { errorText, formatDateKey, formatTimestamp24 } from "../maintenance/maintenanceUtils";
import { EmsPrintView } from "./EmsPrintView";
import { QmStars } from "./QmStars";
import { QmFeedbackList, QmMessageThread } from "./EmsQmPanels";

const START_STATUS = "In Progress";
const NOT_STARTED = "Not started";

/** One locked chart on the QM list, with a status cell for each review type. */
interface QmCallRow {
  reportId: string;
  reportNumber: string;
  reportStatus: string;
  incidentNumber: string;
  serviceDate: string;
  unit: string;
  lockedBy: string;
  lockedAt: string;
  /** Reviewer for the type selected in the toolbar (or the first unfinished type when All). */
  reviewerName: string;
  reviewsByType: Record<string, QmReviewRow>;
  /** Review opened when the row is clicked. */
  openReviewId: string;
  sortKey: number;
}

function isFinished(status: string): boolean {
  const value = status.trim().toLowerCase();
  return value !== "" && value !== START_STATUS.toLowerCase() && value !== "info needed";
}

function openReviewForCall(reviews: QmReviewRow[], typeId: string): QmReviewRow | null {
  if (typeId) return reviews.find((review) => review.reviewTypeId === typeId) ?? null;
  const unfinished = reviews.find((review) => !isFinished(review.status));
  return unfinished ?? reviews[0] ?? null;
}

function buildCallRows(reviews: QmReviewRow[], typeId: string, status: string): QmCallRow[] {
  const byReport = new Map<string, QmReviewRow[]>();
  for (const review of reviews) {
    const list = byReport.get(review.reportId) ?? [];
    list.push(review);
    byReport.set(review.reportId, list);
  }
  const rows: QmCallRow[] = [];
  for (const [reportId, group] of byReport) {
    const byType: Record<string, QmReviewRow> = {};
    for (const review of group) byType[review.reviewTypeId] = review;
    if (typeId && status && byType[typeId]?.status !== status) continue;
    if (!typeId && status && !group.some((review) => review.status === status)) continue;
    const open = openReviewForCall(group, typeId);
    const focus = typeId ? byType[typeId] : open;
    const first = group[0];
    rows.push({
      reportId,
      reportNumber: first.reportNumber,
      reportStatus: first.reportStatus,
      incidentNumber: first.incidentNumber,
      serviceDate: first.serviceDate,
      unit: first.unit,
      lockedBy: first.lockedBy,
      lockedAt: first.lockedAt || first.createdAt,
      reviewerName: focus?.reviewerName || "",
      reviewsByType: byType,
      openReviewId: open?.id ?? "",
      sortKey: Math.max(...group.map((review) => review.reviewNumber)),
    });
  }
  return rows.sort((a, b) => b.sortKey - a.sortKey);
}

function StatusBadge({ status }: { status: string }) {
  return <span className={`tone tone-${qmStatusTone(status)}`}>{status}</span>;
}

interface BarOption {
  value: string;
  label: string;
  tone?: string;
}

/** ESO-style filter: small caps label over the current value, opens a short menu. */
function QmBarMenu({
  label,
  value,
  options,
  onSelect,
  tone,
  disabled = false,
  dark = false,
}: {
  label: string;
  value: string;
  options: BarOption[];
  onSelect: (value: string) => void;
  tone?: string;
  disabled?: boolean;
  dark?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const current = options.find((option) => option.value === value);
  return (
    <div className={`qm-bar-menu${dark ? " dark" : ""}`} ref={ref}>
      <button type="button" className="qm-bar-trigger" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="qm-bar-label">{label}</span>
        <span className="qm-bar-value">
          {tone ? <span className={`qm-dot qm-dot-${tone}`} aria-hidden="true" /> : null}
          {current?.label ?? value}
          <ChevronDown size={16} aria-hidden="true" className={open ? "open" : ""} />
        </span>
      </button>
      {open ? (
        <ul className="qm-bar-list" role="listbox">
          {options.map((option) => (
            <li key={option.value}>
              <button
                type="button"
                role="option"
                aria-selected={option.value === value}
                className={option.value === value ? "selected" : ""}
                onClick={() => {
                  setOpen(false);
                  onSelect(option.value);
                }}
              >
                {option.tone ? <span className={`qm-dot qm-dot-${option.tone}`} aria-hidden="true" /> : null}
                <span>{option.label}</span>
                {option.value === value ? <Check size={14} aria-hidden="true" /> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

const SUMMARY_CODE_KEYS: Partial<Record<QmSummaryFieldKey, string>> = {
  gender: "ePatient.13",
  sex: "ePatient.25",
  dispatchComplaint: "eDispatch.01",
  primaryImpression: "eSituation.11",
  unitDisposition: "eDisposition.27",
  transportDisposition: "eDisposition.30",
};

/** Wording for a code, using the chart field's own pick list first (ICD-10 impressions live there), then the NEMSIS dictionary. */
function codeLabel(key: string, code: string): string {
  if (!code) return "";
  const chart = QM_CHART_FIELD_BY_KEY.get(key);
  if (chart) {
    const text = displayValue(chart.field, code);
    if (text && text !== code) return text;
  }
  return optionLabel(key, code) || code;
}

function summaryValue(summary: QmReviewDetail["summary"], key: QmSummaryFieldKey): string {
  if (key === "serviceDate") return formatDateKey(summary.serviceDate);
  if (key === "age") return [summary.age, codeLabel("ePatient.16", summary.ageUnits)].filter(Boolean).join(" ");
  if (key === "secondaryImpressions") return summary.secondaryImpressions.map((code) => codeLabel("eSituation.12", code)).join("; ");
  const codeKey = SUMMARY_CODE_KEYS[key];
  const raw = summary[key] ?? "";
  return codeKey ? codeLabel(codeKey, raw) : raw;
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="qm-sum-item">
      <span className="qm-sum-label">{label}</span>
      <span className="qm-sum-value">{value || "—"}</span>
    </div>
  );
}

function SummarySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="qm-sum-section">
      <h2>
        <span>{title}</span>
      </h2>
      <div className="qm-sum-grid">{children}</div>
    </section>
  );
}

function initialsOf(name: string): string {
  const parts = name.replace(/,/g, " ").split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? "?").toUpperCase() + (parts[1]?.[0] ?? "").toUpperCase();
}

/** Reporting > Quality Management: one row per locked chart, with a status column for each review type. */
export function QmListPage() {
  const navigate = useNavigate();
  const clinicalOnly = useClinicalQmOnly();
  const [rows, setRows] = useState<QmReviewRow[]>([]);
  const [types, setTypes] = useState<QmReviewType[]>([]);
  const [mine, setMine] = useState(false);
  const [typeId, setTypeId] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!clinicalOnly || types.length === 0) return;
    const clinical = types.find((type) => type.name.trim().toLowerCase() === "clinical");
    if (clinical && typeId !== clinical.id) setTypeId(clinical.id);
  }, [clinicalOnly, types, typeId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void getQmReviews({ mine, typeId, status })
      .then((next) => {
        if (!active) return;
        setRows(next.reviews);
        setTypes(next.reviewTypes);
        setError("");
      })
      .catch((loadError) => {
        if (active) setError(errorText(loadError, "Could not load reviews."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mine, typeId, status]);

  const statusOptions = useMemo(() => {
    const pool = typeId ? types.filter((type) => type.id === typeId) : types;
    return [...new Set([START_STATUS, ...pool.flatMap((type) => type.statuses.map((entry) => entry.name))])];
  }, [types, typeId]);

  const calls = useMemo(() => buildCallRows(rows, typeId, status), [rows, typeId, status]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return calls;
    return calls.filter((row) =>
      [row.reportNumber, row.incidentNumber, row.unit, row.lockedBy, row.reviewerName, ...Object.values(row.reviewsByType).map((review) => review.status)].some(
        (value) => value.toLowerCase().includes(term),
      ),
    );
  }, [calls, search]);

  const openCall = async (row: QmCallRow) => {
    if (row.openReviewId) {
      navigate(`/reporting/qm/${encodeURIComponent(row.openReviewId)}`);
      return;
    }
    // Selected type was never started: create it, then open.
    if (!typeId) {
      setError("This chart has no reviews yet.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const created = await addQmReview(row.reportId, typeId);
      navigate(`/reporting/qm/${encodeURIComponent(created.id)}`);
    } catch (openError) {
      setError(errorText(openError, "Could not start that review type."));
    } finally {
      setBusy(false);
    }
  };

  const columns: ModuleTableColumn<QmCallRow>[] = useMemo(() => {
    const base: ModuleTableColumn<QmCallRow>[] = [
      {
        id: "date",
        label: "Incident date",
        width: 110,
        filterType: "date",
        value: (row) => row.serviceDate,
        render: (row) => formatDateKey(row.serviceDate) || "—",
      },
      {
        id: "incident",
        label: "Incident #",
        width: 120,
        value: (row) => row.incidentNumber,
        render: (row) => row.incidentNumber || "—",
      },
      {
        id: "assigned",
        label: "Assigned date",
        width: 140,
        filterType: "date",
        value: (row) => row.lockedAt.slice(0, 10),
        render: (row) => formatTimestamp24(row.lockedAt) || "—",
      },
      {
        id: "chart",
        label: "ePCR #",
        width: 110,
        value: (row) => row.reportNumber,
        render: (row) => row.reportNumber,
      },
      {
        id: "chartStatus",
        label: "Chart",
        width: 110,
        filterType: "select",
        value: (row) => row.reportStatus,
        render: (row) => <span className={`tone tone-${emsStatusTone(row.reportStatus)}`}>{row.reportStatus || "—"}</span>,
      },
      {
        id: "unit",
        label: "Unit",
        width: 90,
        filterType: "select",
        value: (row) => row.unit,
        render: (row) => row.unit || "—",
      },
      {
        id: "reviewer",
        label: "Reviewer",
        width: 160,
        filterType: "select",
        value: (row) => row.reviewerName,
        render: (row) => row.reviewerName || "Unassigned",
      },
    ];
    const typeColumns: ModuleTableColumn<QmCallRow>[] = types.map((type) => ({
      id: `type-${type.id}`,
      label: type.name,
      width: 140,
      filterType: "select",
      value: (row) => row.reviewsByType[type.id]?.status || NOT_STARTED,
      render: (row) => {
        const review = row.reviewsByType[type.id];
        return <StatusBadge status={review?.status || NOT_STARTED} />;
      },
    }));
    return [...base, ...typeColumns];
  }, [types]);

  const toolbar = (
    <>
      <input
        type="search"
        className="maintenance-search"
        value={search}
        placeholder="Search ePCR, incident, unit, crew, status"
        aria-label="Search reviews"
        onChange={(event) => setSearch(event.target.value)}
      />
    </>
  );

  return (
    <section className="page-section qm-page">
      <div className="qm-filterbar">
        <QmBarMenu
          label="Reviews"
          value={mine ? "mine" : "all"}
          options={[
            { value: "all", label: "All Reviews" },
            { value: "mine", label: "My Reviews" },
          ]}
          onSelect={(next) => setMine(next === "mine")}
        />
        {clinicalOnly ? (
          <div className="qm-bar-locked" aria-label="Type filter locked to Clinical Reviews">
            <span className="qm-bar-label">Type</span>
            <span className="qm-bar-value">Clinical Reviews</span>
          </div>
        ) : (
          <QmBarMenu
            label="Type"
            value={typeId}
            options={[{ value: "", label: "All Types" }, ...types.map((type) => ({ value: type.id, label: `${type.name} Reviews` }))]}
            onSelect={setTypeId}
          />
        )}
        <QmBarMenu
          label="Status"
          value={status}
          tone={status ? qmStatusTone(status) : undefined}
          options={[{ value: "", label: "Show All" }, ...statusOptions.map((entry) => ({ value: entry, label: entry, tone: qmStatusTone(entry) }))]}
          onSelect={setStatus}
        />
      </div>
      {error ? <p className="field-error">{error}</p> : null}
      <article className="panel">
        {loading && filtered.length === 0 ? (
          <p className="field-hint">Loading...</p>
        ) : (
          <ModuleTable
            tableId="ems-qm-calls"
            toolbarStart={toolbar}
            columns={columns}
            rows={filtered}
            rowKey={(row) => row.reportId}
            onRowClick={(row) => {
              if (!busy) void openCall(row);
            }}
            emptyText={mine ? "No reviews assigned to you. Try All." : "No reviews yet. Reviews start when a chart is locked."}
            defaultSort={{ id: "date", direction: "desc" }}
          />
        )}
      </article>
    </section>
  );
}

type ReviewTab = "summary" | "pcr" | "messages";

const ZOOMS = [0.75, 0.9, 1, 1.15, 1.3];

/** One QM review: the chart summary and PCR on the left, the reviewer's work on the right. */
export function QmReviewPage({ reviewId }: { reviewId: string }) {
  const navigate = useNavigate();
  const [detail, setDetail] = useState<QmReviewDetail | null>(null);
  const [settings, setSettings] = useState<EmsAgencySettings | null>(null);
  const [people, setPeople] = useState<QmPerson[]>([]);
  const [tab, setTab] = useState<ReviewTab>("summary");
  const [zoom, setZoom] = useState(2);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState("");
  const [feedbackText, setFeedbackText] = useState("");
  const [noteText, setNoteText] = useState("");

  const load = useCallback(async () => {
    try {
      const next = await getQmReview(reviewId);
      setDetail(next);
      setError("");
    } catch (loadError) {
      setError(errorText(loadError, "Could not load this review."));
    } finally {
      setLoading(false);
    }
  }, [reviewId]);

  useEffect(() => {
    let active = true;
    void getQmReview(reviewId)
      .then((next) => {
        if (active) setDetail(next);
      })
      .catch((loadError) => {
        if (active) setError(errorText(loadError, "Could not load this review."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reviewId]);

  useEffect(() => {
    void getEmsSettings()
      .then(setSettings)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!detail?.canAssign) return;
    void getQmPeople()
      .then(setPeople)
      .catch(() => setPeople([]));
  }, [detail?.canAssign]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      await load();
    } catch (actionError) {
      setError(errorText(actionError, "Could not save."));
    } finally {
      setBusy(false);
    }
  };

  if (loading && !detail) return <section className="page-section"><p className="field-hint">Loading review...</p></section>;
  if (!detail) {
    return (
      <section className="page-section">
        <h1>Can&apos;t open this review</h1>
        <p className="field-error">{error || "This review does not exist."}</p>
        <button type="button" className="secondary-button compact-button" onClick={() => navigate("/reporting/qm")}>
          Back to Quality Management
        </button>
      </section>
    );
  }

  const { review, summary, report } = detail;
  const mineNow = review.reviewerUserId !== "" && review.reviewerUserId === detail.viewerUserId;
  const clinical = review.reviewTypeName.trim().toLowerCase() === "clinical";
  const summaryKeys: string[] =
    detail.summaryFields ??
    (clinical ? clinicalSummaryFieldsOf({ clinicalSummaryFields: detail.clinicalSummaryFields }) : (Object.keys(QM_SUMMARY_FIELD_LABELS) as QmSummaryFieldKey[]));
  const show = (key: QmSummaryFieldKey) => summaryKeys.includes(key);
  const chartSections: { title: string; items: { key: string; label: string; value: string }[] }[] = [];
  for (const key of summaryKeys) {
    const chart = QM_CHART_FIELD_BY_KEY.get(key);
    if (!chart) continue;
    const item = { key, label: chart.label, value: displayValue(chart.field, report.payload[key]) };
    const section = chartSections.find((entry) => entry.title === chart.section);
    if (section) section.items.push(item);
    else chartSections.push({ title: chart.section, items: [item] });
  }
  const incidentKeys: QmSummaryFieldKey[] = ["serviceDate", "unit", "incidentNumber", "leadProvider", "lockedBy"];
  const clinicalKeys: QmSummaryFieldKey[] = [
    "dispatchComplaint",
    "unitDisposition",
    "cadCallType",
    "transportDisposition",
    "chiefComplaint",
    "dispositionLabel",
    "primaryImpression",
    "secondaryImpressions",
  ];
  const summaryItem = (key: QmSummaryFieldKey) =>
    show(key) ? <SummaryItem key={key} label={QM_SUMMARY_FIELD_LABELS[key]} value={summaryValue(summary, key)} /> : null;
  const patientParts = [
    show("age") && summary.age ? `${summary.age} ${codeLabel("ePatient.16", summary.ageUnits).toLowerCase() || "years"} old` : "",
    show("gender") && summary.gender ? `Gender: ${summaryValue(summary, "gender")}` : "",
    show("sex") && summary.sex ? `Sex: ${summaryValue(summary, "sex")}` : "",
  ].filter(Boolean);
  const showPatient = show("age") || show("gender") || show("sex");
  const typeLabel = `${review.reviewTypeName} Review`;
  const reviewOptions: BarOption[] = [
    ...detail.otherReviews.map((entry) => ({ value: entry.id, label: `${entry.reviewTypeName} — ${entry.status}`, tone: qmStatusTone(entry.status) })),
    ...detail.addableTypes.map((type) => ({ value: `add:${type.id}`, label: `+ Add ${type.name} review` })),
  ];
  const onReviewMenu = (next: string) => {
    if (next.startsWith("add:")) {
      setBusy(true);
      void addQmReview(report.id, next.slice(4))
        .then((created) => navigate(`/reporting/qm/${encodeURIComponent(created.id)}`))
        .catch((addError) => setError(errorText(addError, "Could not add the review.")))
        .finally(() => setBusy(false));
      return;
    }
    if (next && next !== review.id) navigate(`/reporting/qm/${encodeURIComponent(next)}`);
  };
  /** Same as the Lead provider checkbox: when off, the PCR also hides crew/provider names and signatures. */
  const hideCrewOnPcr = !summaryKeys.includes("leadProvider");

  const changeStatus = (next: string) => {
    if (next === review.status) return;
    const entry = detail.statuses.find((status) => status.name === next);
    if (entry?.needsFeedback) {
      if (detail.feedback.length === 0) {
        setError(`Add at least one feedback item before setting ${next}.`);
        return;
      }
      if (!window.confirm(`${next} sends your feedback to the crew, reopens chart ${report.reportNumber} for them, and alerts them. Continue?`)) return;
    }
    void run(() => updateQmReview(review.id, { status: next }));
  };

  const tabs: { id: ReviewTab; label: string; icon: ReactNode }[] = [
    { id: "summary", label: "Summary", icon: <Info size={18} aria-hidden="true" /> },
    { id: "pcr", label: "PCR", icon: <FileText size={18} aria-hidden="true" /> },
    { id: "messages", label: detail.messages.length ? `Messages (${detail.messages.length})` : "Messages", icon: <MessagesSquare size={18} aria-hidden="true" /> },
  ];

  return (
    <section className="page-section qm-review">
      <div className="qm-topbar">
        <button type="button" className="qm-topbar-back" aria-label="Back to Quality Management" onClick={() => navigate("/reporting/qm")}>
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <QmBarMenu dark label={typeLabel} value={review.id} options={reviewOptions} onSelect={onReviewMenu} disabled={busy} />
        <div className="qm-bar-static">
          <span className="qm-bar-label">Incident</span>
          <span className="qm-bar-value">{summary.incidentNumber || "—"}</span>
        </div>
        <div className="qm-bar-static">
          <span className="qm-bar-label">ePCR</span>
          <span className="qm-bar-value">
            {report.reportNumber} <span className={`tone tone-${emsStatusTone(report.status)}`}>{report.status}</span>
          </span>
        </div>
        <QmBarMenu
          dark
          label="Review Status"
          value={review.status}
          tone={qmStatusTone(review.status)}
          disabled={busy}
          options={detail.statuses.map((status) => ({
            value: status.name,
            label: status.needsFeedback ? `${status.name} (sends to crew)` : status.name,
            tone: qmStatusTone(status.name),
          }))}
          onSelect={changeStatus}
        />
        <div className="qm-topbar-spacer" />
        {!mineNow ? (
          <button type="button" className="primary-button compact-button" disabled={busy} onClick={() => void run(() => updateQmReview(review.id, { reviewerUserId: "me" }))}>
            Claim review
          </button>
        ) : null}
      </div>
      {error ? (
        <div className="ems-ehr-alert" role="alert">
          <span>{error}</span>
          <button type="button" className="secondary-button compact-button" onClick={() => setError("")}>
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="qm-review-body">
        <div className="qm-review-main">
          <div className="qm-tabbar">
            <nav aria-label="Review tabs">
              {tabs.map((entry) => (
                <button key={entry.id} type="button" className={tab === entry.id ? "active" : ""} onClick={() => setTab(entry.id)}>
                  {entry.icon}
                  <span>{entry.label}</span>
                </button>
              ))}
            </nav>
            {tab === "pcr" ? (
              <div className="qm-pcr-tools">
                <button type="button" className="secondary-button compact-button" disabled={zoom <= 0} aria-label="Zoom out" onClick={() => setZoom(zoom - 1)}>
                  <Minus size={14} aria-hidden="true" />
                </button>
                <span>{Math.round(ZOOMS[zoom] * 100)}%</span>
                <button
                  type="button"
                  className="secondary-button compact-button"
                  disabled={zoom >= ZOOMS.length - 1}
                  aria-label="Zoom in"
                  onClick={() => setZoom(zoom + 1)}
                >
                  <Plus size={14} aria-hidden="true" />
                </button>
                {detail.viewerClinicalOnly ? null : (
                  <a className="secondary-button compact-button maintenance-icon-button" href={`/reporting/ems/${encodeURIComponent(report.id)}`} target="_blank" rel="noreferrer">
                    <ExternalLink size={14} aria-hidden="true" /> Open chart
                  </a>
                )}
              </div>
            ) : null}
          </div>
          <div className="qm-review-content">
            {tab === "summary" ? (
              <div className="qm-summary-view">
                <SummarySection title="Review">
                  <div className="qm-sum-item">
                    <span className="qm-sum-label">Reviewer</span>
                    <span className="qm-sum-value qm-reviewer">
                      {review.reviewerName ? <span className="qm-avatar">{initialsOf(review.reviewerName)}</span> : null}
                      {review.reviewerName || "Unassigned"}
                      {review.reviewerUserId && (mineNow || detail.canAssign) ? (
                        <button type="button" className="link-button" disabled={busy} onClick={() => void run(() => updateQmReview(review.id, { reviewerUserId: "" }))}>
                          Unassign
                        </button>
                      ) : null}
                    </span>
                    {detail.canAssign ? (
                      <div className="qm-sum-control">
                        <NerisFlatSingleOptionSelect
                          inputId="qm-assign"
                          value={review.reviewerUserId}
                          disabled={busy}
                          options={people.filter((person) => clinical || !person.clinicalOnly).map((person) => ({ value: person.userId, label: person.name }))}
                          onChange={(next) => void run(() => updateQmReview(review.id, { reviewerUserId: next }))}
                          placeholder="Assign to..."
                          searchPlaceholder="Search people..."
                          allowClear
                          usePortal
                        />
                      </div>
                    ) : null}
                  </div>
                  <div className="qm-sum-item">
                    <span className="qm-sum-label">Rating</span>
                    <div className="qm-sum-control">
                      <NerisFlatSingleOptionSelect
                        inputId="qm-rating"
                        value={review.rating}
                        disabled={busy}
                        options={detail.ratings.map((rating) => ({ value: rating, label: rating }))}
                        onChange={(next) => void run(() => updateQmReview(review.id, { rating: next }))}
                        placeholder="No rating"
                        searchPlaceholder="Search ratings..."
                        allowClear
                        usePortal
                      />
                    </div>
                  </div>
                  {isScoredReviewType(review.reviewTypeName) ? (
                    <div className="qm-sum-item">
                      <span className="qm-sum-label">Score</span>
                      <div className="qm-sum-control">
                        <QmStars score={review.score} disabled={busy} onChange={(next) => void run(() => updateQmReview(review.id, { score: next }))} />
                      </div>
                    </div>
                  ) : null}
                </SummarySection>
                {incidentKeys.some(show) || showPatient ? (
                  <SummarySection title="Incident">
                    {summaryItem("serviceDate")}
                    {summaryItem("unit")}
                    {summaryItem("incidentNumber")}
                    {showPatient ? <SummaryItem label="Patient" value={patientParts.join(", ")} /> : null}
                    {summaryItem("leadProvider")}
                    {summaryItem("lockedBy")}
                  </SummarySection>
                ) : null}
                {clinicalKeys.some(show) ? <SummarySection title="Clinical">{clinicalKeys.map(summaryItem)}</SummarySection> : null}
                {chartSections.map((section) => (
                  <SummarySection key={section.title} title={section.title}>
                    {section.items.map((item) => (
                      <SummaryItem key={item.key} label={item.label} value={item.value} />
                    ))}
                  </SummarySection>
                ))}
              </div>
            ) : null}
            {tab === "pcr" ? (
              <div className="qm-pcr-frame">
                <div style={{ zoom: ZOOMS[zoom] }}>
                  <EmsPrintView
                    report={report}
                    payload={report.payload}
                    settings={settings}
                    printedAt={new Date().toISOString()}
                    hiddenKeys={new Set()}
                    inline
                    hideCrewIdentity={hideCrewOnPcr}
                  />
                </div>
              </div>
            ) : null}
            {tab === "messages" ? (
              <>
                <p className="field-hint">The crew sees these messages on their chart. Internal notes stay with reviewers.</p>
                <QmMessageThread
                  messages={detail.messages}
                  onSend={async (text) => {
                    await addQmReviewerMessage(review.id, text);
                    await load();
                  }}
                />
              </>
            ) : null}
          </div>
        </div>

        <aside className="qm-review-side">
          <article className="qm-side-card feedback">
            <header>
              <span className="qm-side-icon">
                <MessageCircle size={16} aria-hidden="true" />
              </span>
              <h2>Feedback</h2>
              <span className="qm-side-count">{detail.feedback.length}</span>
            </header>
            <QmFeedbackList feedback={detail.feedback} empty="No feedback yet. Add a shout-out or something to fix." />
            <div className="qm-composer">
              {detail.feedbackCategories.length ? (
                <div className="qm-chips" role="group" aria-label="Feedback category">
                  {detail.feedbackCategories.map((entry) => (
                    <button key={entry} type="button" className={category === entry ? "active" : ""} onClick={() => setCategory(category === entry ? "" : entry)}>
                      {entry}
                    </button>
                  ))}
                </div>
              ) : null}
              <textarea rows={3} value={feedbackText} placeholder="What needs fixing or what went well?" onChange={(event) => setFeedbackText(event.target.value)} />
              <button
                type="button"
                className="primary-button compact-button qm-composer-send"
                disabled={busy || !feedbackText.trim()}
                onClick={() =>
                  void run(async () => {
                    await addQmFeedback(review.id, category, feedbackText.trim());
                    setFeedbackText("");
                  })
                }
              >
                <Send size={14} aria-hidden="true" /> Add feedback
              </button>
              <p className="field-hint">The crew gets it when you pick a status marked &quot;sends to crew&quot;.</p>
            </div>
          </article>

          <article className="qm-side-card notes">
            <header>
              <span className="qm-side-icon">
                <StickyNote size={16} aria-hidden="true" />
              </span>
              <h2>Internal notes</h2>
              <span className="qm-side-count">{detail.notes.length}</span>
            </header>
            {detail.notes.length === 0 ? <p className="field-hint">Reviewers only. The crew never sees notes.</p> : null}
            <ul className="qm-note-list">
              {detail.notes.map((note) => (
                <li key={note.id}>
                  <p>{note.text}</p>
                  <small>
                    <span className="qm-avatar small">{initialsOf(note.createdBy)}</span>
                    {note.createdBy} · {formatTimestamp24(note.createdAt)}
                  </small>
                </li>
              ))}
            </ul>
            <div className="qm-composer">
              <textarea rows={2} value={noteText} placeholder="Note for other reviewers" onChange={(event) => setNoteText(event.target.value)} />
              <button
                type="button"
                className="secondary-button compact-button qm-composer-send"
                disabled={busy || !noteText.trim()}
                onClick={() =>
                  void run(async () => {
                    await addQmNote(review.id, noteText.trim());
                    setNoteText("");
                  })
                }
              >
                <Plus size={14} aria-hidden="true" /> Add note
              </button>
            </div>
          </article>
        </aside>
      </div>
    </section>
  );
}
