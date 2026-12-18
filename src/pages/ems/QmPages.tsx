import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ExternalLink, Minus, Plus } from "lucide-react";
import { emsStatusTone, getEmsSettings, type EmsAgencySettings } from "../../api/ems";
import {
  addQmFeedback,
  addQmNote,
  addQmReview,
  addQmReviewerMessage,
  clinicalSummaryFieldsOf,
  getQmPeople,
  getQmReview,
  getQmReviews,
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
import { errorText, formatDateKey, formatTimestamp24 } from "../maintenance/maintenanceUtils";
import { EmsPrintView } from "./EmsPrintView";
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

function summaryValue(summary: QmReviewDetail["summary"], key: QmSummaryFieldKey): string {
  if (key === "serviceDate") return formatDateKey(summary.serviceDate);
  if (key === "age") return [summary.age, summary.ageUnits].filter(Boolean).join(" ");
  if (key === "secondaryImpressions") return summary.secondaryImpressions.join(", ");
  return summary[key] ?? "";
}

/** Reporting > Quality Management: one row per locked chart, with a status column for each review type. */
export function QmListPage() {
  const navigate = useNavigate();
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
        label: "EHR #",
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
        placeholder="Search EHR, incident, unit, crew, status"
        aria-label="Search reviews"
        onChange={(event) => setSearch(event.target.value)}
      />
      <button type="button" className={`secondary-button compact-button ${mine ? "department-toggle-active" : ""}`} onClick={() => setMine(true)}>
        My Reviews
      </button>
      <button type="button" className={`secondary-button compact-button ${mine ? "" : "department-toggle-active"}`} onClick={() => setMine(false)}>
        All
      </button>
      <div className="qm-toolbar-select">
        <NerisFlatSingleOptionSelect
          inputId="qm-filter-type"
          value={typeId}
          options={types.map((type) => ({ value: type.id, label: type.name }))}
          onChange={setTypeId}
          placeholder="All types"
          searchPlaceholder="Search types..."
          allowClear
          usePortal
        />
      </div>
      <div className="qm-toolbar-select">
        <NerisFlatSingleOptionSelect
          inputId="qm-filter-status"
          value={status}
          options={statusOptions.map((entry) => ({ value: entry, label: entry }))}
          onChange={setStatus}
          placeholder="All statuses"
          searchPlaceholder="Search statuses..."
          allowClear
          usePortal
        />
      </div>
    </>
  );

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1 className="page-title-keep">Quality Management</h1>
          <p>One row per locked chart. Each review type has its own status column. Not every type is required on every call.</p>
        </div>
      </header>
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
  const [people, setPeople] = useState<{ userId: string; name: string }[]>([]);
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
  const summaryKeys = clinical ? clinicalSummaryFieldsOf({ clinicalSummaryFields: detail.clinicalSummaryFields }) : (Object.keys(QM_SUMMARY_FIELD_LABELS) as QmSummaryFieldKey[]);
  const summaryRows: [string, string][] = summaryKeys.map((key) => [QM_SUMMARY_FIELD_LABELS[key], summaryValue(summary, key)]);
  /** Same as the Lead provider checkbox: when off, Clinical PCR also hides crew/provider names. */
  const hideCrewOnPcr = clinical && !summaryKeys.includes("leadProvider");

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

  return (
    <section className="page-section qm-review">
      <header className="page-header">
        <div>
          <button type="button" className="link-button" onClick={() => navigate("/reporting/qm")}>
            <ChevronLeft size={14} aria-hidden="true" /> Quality Management
          </button>
          <h1 className="page-title-keep">
            Review {review.reviewNumber}: {review.reviewTypeName}
          </h1>
          <p>
            EHR {report.reportNumber} · chart{" "}
            <span className={`tone tone-${emsStatusTone(report.status)}`}>{report.status}</span>
          </p>
        </div>
        <div className="header-actions qm-review-actions">
          {detail.otherReviews.length > 1 ? (
            <div className="qm-header-field">
              <label htmlFor="qm-switch-review">Reviews on this chart</label>
              <NerisFlatSingleOptionSelect
                inputId="qm-switch-review"
                value={review.id}
                options={detail.otherReviews.map((entry) => ({ value: entry.id, label: `${entry.reviewTypeName} — ${entry.status}` }))}
                onChange={(next) => {
                  if (next && next !== review.id) navigate(`/reporting/qm/${encodeURIComponent(next)}`);
                }}
                searchPlaceholder="Search reviews..."
                usePortal
              />
            </div>
          ) : null}
          {detail.addableTypes.length > 0 ? (
            <div className="qm-header-field">
              <label htmlFor="qm-add-review">Add review</label>
              <NerisFlatSingleOptionSelect
                inputId="qm-add-review"
                value=""
                disabled={busy}
                options={detail.addableTypes.map((type) => ({ value: type.id, label: type.name }))}
                onChange={(nextTypeId) => {
                  if (!nextTypeId) return;
                  setBusy(true);
                  void addQmReview(report.id, nextTypeId)
                    .then((created) => navigate(`/reporting/qm/${encodeURIComponent(created.id)}`))
                    .catch((addError) => setError(errorText(addError, "Could not add the review.")))
                    .finally(() => setBusy(false));
                }}
                placeholder="Pick a type"
                searchPlaceholder="Search types..."
                usePortal
              />
            </div>
          ) : null}
          <div className="qm-header-field">
            <label htmlFor="qm-review-status">
              Status <StatusBadge status={review.status} />
            </label>
            <NerisFlatSingleOptionSelect
              inputId="qm-review-status"
              value={review.status}
              disabled={busy}
              options={detail.statuses.map((status) => ({
                value: status.name,
                label: status.needsFeedback ? `${status.name} (sends to crew)` : status.name,
              }))}
              onChange={(next) => {
                if (next) changeStatus(next);
              }}
              searchPlaceholder="Search statuses..."
              usePortal
            />
          </div>
        </div>
      </header>
      {error ? (
        <div className="ems-ehr-alert" role="alert">
          <span>{error}</span>
          <button type="button" className="secondary-button compact-button" onClick={() => setError("")}>
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="qm-review-body">
        <div className="qm-review-main panel">
          <nav className="qm-tabs" aria-label="Review tabs">
            {(
              [
                ["summary", "Summary"],
                ["pcr", "PCR"],
                ["messages", `Messages (${detail.messages.length})`],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" className={`secondary-button compact-button ${tab === id ? "department-toggle-active" : ""}`} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </nav>
          {tab === "summary" ? (
            <dl className="qm-summary">
              {summaryRows.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value || "—"}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {tab === "pcr" ? (
            <>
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
                <a className="secondary-button compact-button maintenance-icon-button" href={`/reporting/ems/${encodeURIComponent(report.id)}`} target="_blank" rel="noreferrer">
                  <ExternalLink size={14} aria-hidden="true" /> Open chart in a new tab
                </a>
              </div>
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
            </>
          ) : null}
          {tab === "messages" ? (
            <>
              <p className="field-hint">The crew sees these messages on their chart. Internal notes (right) stay with reviewers.</p>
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

        <aside className="qm-review-side">
          <article className="panel">
            <h2>Reviewer</h2>
            <p>{review.reviewerName || "Unassigned"}</p>
            <div className="header-actions">
              {!mineNow ? (
                <button type="button" className="primary-button compact-button" disabled={busy} onClick={() => void run(() => updateQmReview(review.id, { reviewerUserId: "me" }))}>
                  Claim
                </button>
              ) : null}
              {review.reviewerUserId && (mineNow || detail.canAssign) ? (
                <button type="button" className="secondary-button compact-button" disabled={busy} onClick={() => void run(() => updateQmReview(review.id, { reviewerUserId: "" }))}>
                  Unassign
                </button>
              ) : null}
            </div>
            {detail.canAssign ? (
              <div className="qm-header-field">
                <label htmlFor="qm-assign">Assign to</label>
                <NerisFlatSingleOptionSelect
                  inputId="qm-assign"
                  value={review.reviewerUserId}
                  disabled={busy}
                  options={people.map((person) => ({ value: person.userId, label: person.name }))}
                  onChange={(next) => void run(() => updateQmReview(review.id, { reviewerUserId: next }))}
                  placeholder="Unassigned"
                  searchPlaceholder="Search people..."
                  allowClear
                  usePortal
                />
              </div>
            ) : null}
            <div className="qm-header-field">
              <label htmlFor="qm-rating">Rating</label>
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
          </article>

          <article className="panel">
            <h2>Feedback for the crew</h2>
            <QmFeedbackList feedback={detail.feedback} empty="No feedback yet." />
            <div className="qm-header-field">
              <label htmlFor="qm-feedback-category">Category</label>
              <NerisFlatSingleOptionSelect
                inputId="qm-feedback-category"
                value={category}
                options={detail.feedbackCategories.map((entry) => ({ value: entry, label: entry }))}
                onChange={setCategory}
                placeholder="Pick a category"
                searchPlaceholder="Search categories..."
                allowClear
                usePortal
              />
            </div>
            <textarea rows={3} value={feedbackText} placeholder="What needs fixing or what went well" onChange={(event) => setFeedbackText(event.target.value)} />
            <button
              type="button"
              className="secondary-button compact-button"
              disabled={busy || !feedbackText.trim()}
              onClick={() =>
                void run(async () => {
                  await addQmFeedback(review.id, category, feedbackText.trim());
                  setFeedbackText("");
                })
              }
            >
              Add Feedback
            </button>
            <p className="field-hint">Feedback goes to the crew when you pick a status marked &quot;sends to crew&quot;.</p>
          </article>

          <article className="panel">
            <h2>Internal notes</h2>
            {detail.notes.length === 0 ? <p className="field-hint">Reviewers only. The crew never sees notes.</p> : null}
            <ul className="qm-feedback-list">
              {detail.notes.map((note) => (
                <li key={note.id}>
                  <p>{note.text}</p>
                  <small>
                    {note.createdBy} · {formatTimestamp24(note.createdAt)}
                  </small>
                </li>
              ))}
            </ul>
            <textarea rows={2} value={noteText} placeholder="Note for other reviewers" onChange={(event) => setNoteText(event.target.value)} />
            <button
              type="button"
              className="secondary-button compact-button"
              disabled={busy || !noteText.trim()}
              onClick={() =>
                void run(async () => {
                  await addQmNote(review.id, noteText.trim());
                  setNoteText("");
                })
              }
            >
              Add Note
            </button>
          </article>
        </aside>
      </div>
    </section>
  );
}
