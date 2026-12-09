import { useEffect, useState } from "react";
import {
  getNotificationPreferences,
  saveNotificationPreference,
  type NotificationPreferenceRow,
  type NotificationTextStatus,
} from "../../api/notifications";

/** Settings > Notifications: each person picks how they hear about the alerts that apply to them. */
export function NotificationSettingsPage() {
  const [rows, setRows] = useState<NotificationPreferenceRow[] | null>(null);
  const [text, setText] = useState<NotificationTextStatus | null>(null);
  const [error, setError] = useState("");
  const [savingKey, setSavingKey] = useState("");

  useEffect(() => {
    let active = true;
    getNotificationPreferences()
      .then((payload) => {
        if (!active) return;
        setRows(payload.items);
        setText(payload.text);
      })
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

  const textReady = Boolean(text?.departmentEnabled && text.phoneConfirmed && !text.optedOut);
  const textHint = !text
    ? ""
    : !text.departmentEnabled
      ? "Text alerts are not turned on for your department yet."
      : text.optedOut
        ? "You replied STOP to our texts, so text alerts are off. Confirm your phone again on your profile to turn them back on."
        : !text.phoneConfirmed
          ? "To get text alerts, save your mobile phone and confirm it with a code under Settings > Profile."
          : "Text alerts go to the mobile phone you confirmed on your profile. Standard message rates may apply.";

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
            Notifications are not a replacement for dispatch paging. {textHint}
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
                          checked={row.sms && textReady}
                          disabled={!textReady || savingKey === row.eventKey}
                          title={textReady ? "" : textHint}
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
