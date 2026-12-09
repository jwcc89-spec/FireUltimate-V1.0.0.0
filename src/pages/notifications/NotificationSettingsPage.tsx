import { useEffect, useState } from "react";
import {
  getNotificationPreferences,
  saveNotificationPreference,
  type NotificationPreferenceRow,
} from "../../api/notifications";

/** Settings > Notifications: each person picks how they hear about the alerts that apply to them. */
export function NotificationSettingsPage() {
  const [rows, setRows] = useState<NotificationPreferenceRow[] | null>(null);
  const [error, setError] = useState("");
  const [savingKey, setSavingKey] = useState("");

  useEffect(() => {
    let active = true;
    getNotificationPreferences()
      .then((payload) => active && setRows(payload.items))
      .catch((caught) => active && setError(caught instanceof Error ? caught.message : "Could not load your settings."));
    return () => {
      active = false;
    };
  }, []);

  const change = async (row: NotificationPreferenceRow, patch: { inApp?: boolean; email?: boolean; sms?: boolean }) => {
    const next = { ...row, ...patch };
    setSavingKey(row.eventKey);
    setError("");
    try {
      await saveNotificationPreference({ eventKey: row.eventKey, inApp: next.inApp, email: next.email, sms: next.sms });
      setRows((previous) => previous?.map((entry) => (entry.eventKey === row.eventKey ? next : entry)) ?? previous);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save.");
    } finally {
      setSavingKey("");
    }
  };

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Notifications</h1>
          <p>Choose how you hear about the alerts your department turned on for you.</p>
        </div>
      </header>
      <section className="panel-grid">
        <article className="panel">
          <p className="field-hint">
            Notifications are not a replacement for dispatch paging. Text messages are saved as your choice now and start once texting launches (you will confirm your phone first).
          </p>
          {error ? <p className="field-error">{error}</p> : null}
          {rows === null && !error ? <p className="field-hint">Loading...</p> : null}
          {rows?.length === 0 ? (
            <p className="field-hint">No alerts are turned on for you yet. An admin can turn them on for your group.</p>
          ) : null}
          {rows && rows.length > 0 ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Alert</th>
                    <th>In-app</th>
                    <th>Email</th>
                    <th>Text</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.eventKey}>
                      <td>
                        <strong>{row.label}</strong>
                        <br />
                        <small className="field-hint">{row.description}</small>
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`${row.label} in-app`}
                          checked={row.inApp}
                          disabled={savingKey === row.eventKey}
                          onChange={(event) => change(row, { inApp: event.target.checked })}
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`${row.label} email`}
                          checked={row.email}
                          disabled={savingKey === row.eventKey}
                          onChange={(event) => change(row, { email: event.target.checked })}
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`${row.label} text`}
                          checked={row.sms}
                          disabled={savingKey === row.eventKey}
                          onChange={(event) => change(row, { sms: event.target.checked })}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </article>
      </section>
    </section>
  );
}
