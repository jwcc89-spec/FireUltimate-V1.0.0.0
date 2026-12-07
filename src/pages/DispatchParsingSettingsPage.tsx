import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  cadEmailIngestNotice,
  getCadEmails,
  reprocessCadEmail,
  type CadEmailIngestRow,
} from "../api/cadEmails";
import {
  getDispatchPlainTextFromRawBody,
  tryDecodeRawBody,
} from "../cadDispatch/extractDispatchPlainText.ts";
import { DispatchParsingAllowedSendersPanel } from "./DispatchParsingAllowedSendersPanel.tsx";
import { DispatchParsingIncidentPanel } from "./DispatchParsingIncidentPanel.tsx";
import { DispatchParsingMessagePanel } from "./DispatchParsingMessagePanel.tsx";

export const DISPATCH_PARSING_ADMIN_MODULES = [
  {
    id: "allowed-senders",
    label: "Allowed Senders",
    hint: "Who may send dispatch mail",
    path: "/admin-functions/dispatch-parsing-settings/allowed-senders",
  },
  {
    id: "message-parsing",
    label: "Message Parsing",
    hint: "Text for the dashboard",
    path: "/admin-functions/dispatch-parsing-settings/message-parsing",
  },
  {
    id: "incident-parsing",
    label: "Incident Parsing",
    hint: "Fills the incident fields",
    path: "/admin-functions/dispatch-parsing-settings/incident-parsing",
  },
  {
    id: "raw-email",
    label: "Raw Email",
    hint: "Original messages",
    path: "/admin-functions/dispatch-parsing-settings/raw-email",
  },
] as const;

export type DispatchParsingModuleId = (typeof DISPATCH_PARSING_ADMIN_MODULES)[number]["id"];

function formatDate(iso: string): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      dateStyle: "short",
      timeStyle: "medium",
    });
  } catch {
    return iso;
  }
}

/** Same shape the Worker POSTs to `/api/cad/inbound-email` (before message/incident parsing). */
function buildCadInboundReplayJson(row: CadEmailIngestRow): string {
  const headers =
    row.headersJson && typeof row.headersJson === "object" && !Array.isArray(row.headersJson)
      ? (row.headersJson as Record<string, unknown>)
      : {};
  return JSON.stringify(
    {
      from: row.fromAddress,
      to: row.toAddress,
      raw: row.rawBody,
      headers,
    },
    null,
    2,
  );
}

function RawEmailExpandedBody({
  row,
  onReprocessed,
}: {
  row: CadEmailIngestRow;
  onReprocessed: (next: CadEmailIngestRow, status: string, message: string) => void;
}) {
  const [copyHint, setCopyHint] = useState<string | null>(null);
  const [reprocessBusy, setReprocessBusy] = useState(false);
  const [reprocessError, setReprocessError] = useState<string | null>(null);

  const flash = useCallback((msg: string) => {
    setCopyHint(msg);
    window.setTimeout(() => setCopyHint(null), 2800);
  }, []);

  const copyText = useCallback(
    async (text: string, okMsg: string) => {
      try {
        await navigator.clipboard.writeText(text);
        flash(okMsg);
      } catch {
        flash("Copy failed — select text manually or try another browser.");
      }
    },
    [flash],
  );

  const handleReprocess = useCallback(async () => {
    setReprocessBusy(true);
    setReprocessError(null);
    try {
      const result = await reprocessCadEmail(row.id);
      onReprocessed(result.row, result.status, result.message);
      flash(
        result.status === "failed"
          ? "Reprocessed. The notice below still shows a problem."
          : result.message
            ? `Reprocessed. ${result.message}`
            : "Reprocessed with the current parsing rules.",
      );
    } catch (err) {
      setReprocessError(err instanceof Error ? err.message : "Reprocess failed.");
    } finally {
      setReprocessBusy(false);
    }
  }, [flash, onReprocessed, row.id]);

  const decoded = tryDecodeRawBody(row.rawBody ?? "");
  const plainText =
    decoded !== null ? getDispatchPlainTextFromRawBody(row.rawBody ?? "") : "";

  return (
    <>
      <div className="cad-email-meta">
        <div>
          <strong>From:</strong> {row.fromAddress || "—"}
        </div>
        <div>
          <strong>To:</strong> {row.toAddress || "—"}
        </div>
        <div>
          <strong>Received:</strong> {formatDate(row.createdAt)}
        </div>
      </div>

      <div className="cad-email-worker-precopy">
        <p className="panel-description cad-email-precopy-lead">
          <strong>Before any parsing:</strong> the Worker sent <code>from</code>, <code>to</code>,{" "}
          <code>headers</code>, and <code>raw</code> (base64 of the full message). What ICOMM actually sent is
          represented by the <strong>decoded email</strong> below — same bytes, before Message/Incident rules run.
        </p>
        <div className="cad-email-copy-actions">
          <button
            type="button"
            className="secondary-button"
            disabled={decoded === null}
            onClick={() => decoded !== null && void copyText(decoded, "Decoded full email (MIME) copied.")}
          >
            Copy decoded email (full MIME)
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => void copyText(buildCadInboundReplayJson(row), "JSON payload copied — use for curl/API replay.")}
          >
            Copy JSON payload (replay POST)
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => void copyText(row.rawBody || "", "Raw base64 copied.")}
          >
            Copy raw (base64)
          </button>
          <button
            type="button"
            className="primary-button"
            disabled={reprocessBusy}
            onClick={() => void handleReprocess()}
          >
            {reprocessBusy ? "Reprocessing…" : "Reprocess with current rules"}
          </button>
        </div>
        {copyHint ? (
          <p className="cad-dispatch-save-ok" role="status">
            {copyHint}
          </p>
        ) : null}
        {reprocessError ? <p className="field-error">{reprocessError}</p> : null}
      </div>

      {decoded !== null ? (
        <>
          {plainText ? (
            <>
              <label className="cad-email-raw-label">Dispatch content (for parsing)</label>
              <pre className="cad-email-raw-body cad-email-dispatch-content">{plainText}</pre>
            </>
          ) : null}
          <details className="cad-email-raw-details">
            <summary>{plainText ? "Show full MIME source" : "Show decoded MIME body"}</summary>
            <pre className="cad-email-raw-body cad-email-decoded">{decoded}</pre>
          </details>
          <details className="cad-email-raw-details">
            <summary>Show raw base64</summary>
            <pre className="cad-email-raw-body">{row.rawBody || "(empty)"}</pre>
          </details>
        </>
      ) : (
        <>
          <label className="cad-email-raw-label">Raw body (stored)</label>
          <pre className="cad-email-raw-body">{row.rawBody || "(empty)"}</pre>
        </>
      )}
    </>
  );
}

function DispatchParsingRawEmailPanel() {
  const [emails, setEmails] = useState<CadEmailIngestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getCadEmails(100, 0)
      .then((list) => {
        if (!cancelled) setEmails(list);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load emails.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <header className="page-header dispatch-parsing-module-header">
        <div>
          <h1>Raw Email</h1>
          <p>
            View incoming CAD dispatch emails sent to your department address (e.g.
            cifpdil@cad.fireultimate.app). Expand a row to copy the <strong>decoded email as received</strong> (before
            parsing) or the <strong>JSON payload</strong> to replay a test POST. Dispatch content and MIME details are
            below; parsing rules are under Message Parsing and Incident Parsing.
          </p>
        </div>
      </header>

      <section className="panel-grid">
        <article className="panel">
          <div className="panel-header">
            <h2>Incoming emails</h2>
          </div>
          {error ? (
            <p className="field-error">{error}</p>
          ) : loading ? (
            <p>Loading…</p>
          ) : emails.length === 0 ? (
            <p className="panel-description">
              No CAD emails have been received yet. Once you give your CAD address
              (e.g. <strong>cifpdil@cad.fireultimate.app</strong>) to dispatch and
              they send test emails, they will appear here.
            </p>
          ) : (
            <div className="cad-email-list">
              {emails.map((row) => {
                const notice = cadEmailIngestNotice(row.headersJson);
                return (
                <div
                  key={row.id}
                  className="cad-email-item"
                  data-expanded={expandedId === row.id || undefined}
                >
                  <button
                    type="button"
                    className="cad-email-summary"
                    onClick={() =>
                      setExpandedId((id) => (id === row.id ? null : row.id))
                    }
                    aria-expanded={expandedId === row.id}
                  >
                    <span className="cad-email-from">{row.fromAddress || "—"}</span>
                    <span className="cad-email-to">{row.toAddress || "—"}</span>
                    <span className="cad-email-date">
                      {formatDate(row.createdAt)}
                    </span>
                  </button>
                  {notice?.message ? (
                    <p className={notice.status === "failed" ? "field-error cad-email-notice" : "cad-email-notice"}>
                      <strong>Saved result from when this email was processed: </strong>
                      {notice.message}
                    </p>
                  ) : null}
                  {expandedId === row.id ? (
                    <div className="cad-email-body-panel">
                      <RawEmailExpandedBody
                        row={row}
                        onReprocessed={(next) => {
                          setEmails((current) => current.map((item) => (item.id === next.id ? next : item)));
                        }}
                      />
                    </div>
                  ) : null}
                </div>
                );
              })}
            </div>
          )}
        </article>
      </section>
    </>
  );
}

function normalizePath(pathname: string): string {
  if (pathname === "/") return pathname;
  return pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

/**
 * Dispatch Parsing Settings: sidebar plus one module at a time.
 * Routed paths: …/allowed-senders, …/raw-email, …/message-parsing, …/incident-parsing.
 */
export function DispatchParsingAdminPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const path = normalizePath(location.pathname);

  const activeModuleId: DispatchParsingModuleId =
    path === "/admin-functions/dispatch-parsing-settings/allowed-senders"
      ? "allowed-senders"
      : path === "/admin-functions/dispatch-parsing-settings/message-parsing"
        ? "message-parsing"
        : path === "/admin-functions/dispatch-parsing-settings/incident-parsing"
          ? "incident-parsing"
          : "raw-email";

  return (
    <section className="page-section reporting-admin-root">
      <section className="neris-report-layout reporting-admin-layout">
        <aside className="panel neris-sidebar reporting-admin-sidebar">
          <div className="neris-sidebar-header">
            <h2>Dispatch Parsing</h2>
            <p>Message Parsing is the dashboard text. Incident Parsing fills a new incident.</p>
          </div>
          <nav className="neris-section-nav" aria-label="Dispatch parsing module navigation">
            {DISPATCH_PARSING_ADMIN_MODULES.map((mod) => (
              <button
                key={mod.id}
                type="button"
                className={mod.id === activeModuleId ? "active" : ""}
                onClick={() => navigate(mod.path)}
              >
                <span className="dispatch-parsing-nav-label">{mod.label}</span>
                <span className="dispatch-parsing-nav-hint">{mod.hint}</span>
              </button>
            ))}
          </nav>
        </aside>
        <article className="panel neris-form-panel reporting-admin-content">
          {activeModuleId === "allowed-senders" ? <DispatchParsingAllowedSendersPanel /> : null}
          {activeModuleId === "raw-email" ? <DispatchParsingRawEmailPanel /> : null}
          {activeModuleId === "message-parsing" ? <DispatchParsingMessagePanel /> : null}
          {activeModuleId === "incident-parsing" ? <DispatchParsingIncidentPanel /> : null}
        </article>
      </section>
    </section>
  );
}
