import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { KeyRound, RefreshCw, Send } from "lucide-react";
import {
  checkEmsStateLogin,
  getEmsSubmissions,
  retryEmsSubmission,
  sendEmsDem,
  type EmsSubmissionConfig,
  type EmsSubmissionRow,
  type EmsSubmissionSetting,
} from "../../api/ems";
import { errorText, formatDateKey, formatTimestamp24 } from "../maintenance/maintenanceUtils";

const MODE_TEXT: Record<EmsSubmissionConfig["mode"], string> = {
  off: "Off — nothing is sent and the login check is off.",
  check: "Login check only — the Check login button works; no chart or demographics file is sent.",
  live: "Live — locked charts on or after the start date are sent to the state.",
};

const STATUS_TONE: Record<string, string> = {
  Accepted: "tone-positive",
  "Accepted with warnings": "tone-warning",
  Rejected: "tone-critical",
  Failed: "tone-critical",
};

/** EMS Settings > State Submission (8.2, 8.3): server status, department switch, login check, DEM send and history. */
export function SubmissionSettingsPanel({ setting, onSave }: { setting?: EmsSubmissionSetting; onSave: (next: EmsSubmissionSetting) => Promise<void> }) {
  const [config, setConfig] = useState<EmsSubmissionConfig | null>(null);
  const [rows, setRows] = useState<EmsSubmissionRow[]>([]);
  const [enabled, setEnabled] = useState(setting?.enabled ?? false);
  const [startDate, setStartDate] = useState(setting?.startDate ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await getEmsSubmissions();
      setConfig(data.config);
      setRows(data.rows);
    } catch (loadError) {
      setError(errorText(loadError, "Could not load the state submissions."));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (work: () => Promise<string>) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      setMessage(await work());
      await load();
    } catch (runError) {
      setError(errorText(runError, "That did not work."));
    } finally {
      setBusy(false);
    }
  };

  const saveSwitch = () =>
    run(async () => {
      if (enabled && !startDate) throw new Error("Pick the first lock date to send before turning sending on.");
      if (enabled && !window.confirm(`Send every chart locked on or after ${formatDateKey(startDate)} to IDPH? Illinois has no test service: these go to the live state database.`)) {
        return "Not changed.";
      }
      await onSave({ enabled, startDate });
      return enabled ? "Sending is on." : "Sending is off.";
    });

  const ready = config?.mode === "live" && config.hasLogin;

  return (
    <div className="ems-settings-panel">
      <h3>Send charts to IDPH</h3>
      <p className="field-hint">
        Locked charts go to the Illinois state repository (NEMSIS 3.5.1 web service). Illinois has no test service, so only real charts locked on or after the start
        date are sent. Failed sends are retried, and an hourly catch-up sends any locked chart that was missed.
      </p>
      {config ? (
        <dl className="ems-submission-config">
          <dt>Server</dt>
          <dd>{MODE_TEXT[config.mode]}</dd>
          <dt>State service</dt>
          <dd>{config.endpointHost || "Not set on the server."}</dd>
          <dt>State login</dt>
          <dd>{config.hasLogin ? `${config.username} (organization ${config.organization})` : "No login for this department on the server."}</dd>
        </dl>
      ) : null}
      <div className="ems-submission-switch">
        <label className="checkbox-label">
          <input type="checkbox" checked={enabled} disabled={busy} onChange={(event) => setEnabled(event.target.checked)} />
          Send locked charts to IDPH
        </label>
        <label>
          First lock date to send
          <input type="date" value={startDate} disabled={busy} onChange={(event) => setStartDate(event.target.value)} />
        </label>
        <button type="button" className="primary-button" disabled={busy} onClick={() => void saveSwitch()}>
          Save
        </button>
      </div>
      {enabled && config && !ready ? <p className="field-hint">The switch is saved, but nothing is sent until the server is in live mode with a login.</p> : null}
      <div className="header-actions">
        <button
          type="button"
          className="secondary-button"
          disabled={busy || !config || config.mode === "off" || !config.hasLogin}
          onClick={() =>
            void run(async () => {
              const result = await checkEmsStateLogin();
              return result.message;
            })
          }
        >
          <KeyRound size={14} aria-hidden="true" /> Check login (sends no chart)
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={busy || !ready || !setting?.enabled}
          onClick={() =>
            void run(async () => {
              if (!window.confirm("Send this department's demographics file (DEM) to IDPH now?")) return "Not sent.";
              const row = await sendEmsDem();
              return `Demographics: ${row.status}. ${row.responseSummary}`;
            })
          }
        >
          <Send size={14} aria-hidden="true" /> Send demographics (DEM)
        </button>
        <button type="button" className="secondary-button" disabled={busy} onClick={() => void run(async () => "Refreshed.")}>
          <RefreshCw size={14} aria-hidden="true" /> Refresh
        </button>
      </div>
      {message ? <p className="field-hint">{message}</p> : null}
      {error ? <p className="field-error">{error}</p> : null}

      <h3>Submission history</h3>
      {rows.length === 0 ? (
        <p className="field-hint">Nothing sent yet.</p>
      ) : (
        <table className="ems-settings-table">
          <thead>
            <tr>
              <th>Queued</th>
              <th>File</th>
              <th>Status</th>
              <th>Tries</th>
              <th>Last try</th>
              <th>State answer</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{formatTimestamp24(row.createdAt)}</td>
                <td>
                  {row.dataset === "DEM" ? "Demographics" : row.reportId ? <Link to={`/reporting/ems/${encodeURIComponent(row.reportId)}`}>ePCR {row.reportNumber}</Link> : `ePCR ${row.reportNumber}`}
                </td>
                <td>
                  <span className={`tone ${STATUS_TONE[row.status] ?? "tone-neutral"}`}>{row.status}</span>
                </td>
                <td>{row.attempts}</td>
                <td>{row.lastAttemptAt ? formatTimestamp24(row.lastAttemptAt) : "—"}</td>
                <td>
                  {row.responseCode ? `${row.responseCode}: ` : ""}
                  {row.responseSummary || "—"}
                </td>
                <td>
                  {row.status === "Failed" || row.status === "Rejected" ? (
                    <button type="button" className="link-button" disabled={busy || !ready} onClick={() => void run(async () => (await retryEmsSubmission(row.id), "Queued again."))}>
                      Retry
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
