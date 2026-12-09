import { useCallback, useEffect, useState } from "react";
import {
  getNotificationOutbox,
  getNotificationRules,
  saveNotificationQuietHours,
  saveNotificationRule,
  type NotificationQuietHours,
  type NotificationRuleRow,
  type NotificationRulesPayload,
  type OutboxRow,
} from "../../api/notifications";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

function toggle(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((entry) => entry !== id) : [...list, id];
}

/** Admin Functions > Notifications: which groups get each alert, quiet hours, and the outgoing message list. */
export function NotificationRulesPage() {
  const [data, setData] = useState<NotificationRulesPayload | null>(null);
  const [quiet, setQuiet] = useState<NotificationQuietHours | null>(null);
  const [outbox, setOutbox] = useState<OutboxRow[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [savingKey, setSavingKey] = useState("");

  const load = useCallback(async () => {
    try {
      const [rules, mail] = await Promise.all([getNotificationRules(), getNotificationOutbox()]);
      setData(rules);
      setQuiet(rules.settings);
      setOutbox(mail.items);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load notifications.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getNotificationRules(), getNotificationOutbox()])
      .then(([rules, mail]) => {
        if (!active) return;
        setData(rules);
        setQuiet(rules.settings);
        setOutbox(mail.items);
      })
      .catch((caught) => active && setError(caught instanceof Error ? caught.message : "Could not load notifications."));
    return () => {
      active = false;
    };
  }, []);

  const saveRule = async (rule: NotificationRuleRow) => {
    setSavingKey(rule.eventKey);
    setError("");
    setMessage("");
    try {
      await saveNotificationRule(rule.eventKey, {
        enabled: rule.enabled,
        allowDuringQuietHours: rule.allowDuringQuietHours,
        groupIds: rule.groupIds,
        userIds: rule.userIds,
      });
      setData((previous) =>
        previous ? { ...previous, events: previous.events.map((entry) => (entry.eventKey === rule.eventKey ? rule : entry)) } : previous,
      );
      setMessage(`Saved "${rule.label}".`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save.");
    } finally {
      setSavingKey("");
    }
  };

  const saveQuiet = async () => {
    if (!quiet) return;
    if (!HHMM.test(quiet.quietHoursStart) || !HHMM.test(quiet.quietHoursEnd)) {
      setError("Enter quiet hours as 24-hour times, like 22:00 and 06:00.");
      return;
    }
    setError("");
    setMessage("");
    try {
      await saveNotificationQuietHours(quiet);
      setMessage("Quiet hours saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save quiet hours.");
    }
  };

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Notifications</h1>
          <p>Turn alerts on for groups. Each member then picks In-app and Email in Settings &gt; Notifications.</p>
        </div>
      </header>
      {error ? <p className="field-error">{error}</p> : null}
      {message ? <p className="field-hint">{message}</p> : null}
      {!data ? (
        <p className="field-hint">Loading...</p>
      ) : (
        <>
          <section className="panel-grid">
            {data.events.map((rule) => (
              <article className="panel" key={rule.eventKey}>
                <div className="panel-header">
                  <h3>{rule.label}</h3>
                </div>
                <p className="field-hint">{rule.description}</p>
                <div className="settings-form">
                  <label>
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(event) => void saveRule({ ...rule, enabled: event.target.checked })}
                      disabled={savingKey === rule.eventKey}
                    />{" "}
                    Turn this alert on
                  </label>
                  {rule.directOnly ? null : (
                    <>
                      <strong>Groups that get it</strong>
                      {data.groups.length === 0 ? <p className="field-hint">No groups yet. Add one in Manage Groups.</p> : null}
                      {data.groups.map((group) => (
                        <label key={group.id}>
                          <input
                            type="checkbox"
                            checked={rule.groupIds.includes(group.id)}
                            disabled={savingKey === rule.eventKey}
                            onChange={() => void saveRule({ ...rule, groupIds: toggle(rule.groupIds, group.id) })}
                          />{" "}
                          {group.name}
                        </label>
                      ))}
                      <strong>People who also get it</strong>
                      {data.people.map((person) => (
                        <label key={person.userId}>
                          <input
                            type="checkbox"
                            checked={rule.userIds.includes(person.userId)}
                            disabled={savingKey === rule.eventKey}
                            onChange={() => void saveRule({ ...rule, userIds: toggle(rule.userIds, person.userId) })}
                          />{" "}
                          {person.username}
                        </label>
                      ))}
                    </>
                  )}
                  {rule.urgent ? (
                    <p className="field-hint">Urgent alerts always go out right away.</p>
                  ) : (
                    <label>
                      <input
                        type="checkbox"
                        checked={rule.allowDuringQuietHours}
                        disabled={savingKey === rule.eventKey}
                        onChange={(event) => void saveRule({ ...rule, allowDuringQuietHours: event.target.checked })}
                      />{" "}
                      Send email even during quiet hours
                    </label>
                  )}
                </div>
              </article>
            ))}
          </section>

          {quiet ? (
            <section className="panel-grid">
              <article className="panel">
                <div className="panel-header">
                  <h3>Quiet hours</h3>
                </div>
                <p className="field-hint">During quiet hours, email waits until the end time. The bell still updates. Times are 24-hour.</p>
                <div className="settings-form">
                  <label>
                    <input
                      type="checkbox"
                      checked={quiet.quietHoursOn}
                      onChange={(event) => setQuiet({ ...quiet, quietHoursOn: event.target.checked })}
                    />{" "}
                    Use quiet hours
                  </label>
                  <label>
                    Start (HH:MM)
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={5}
                      placeholder="22:00"
                      value={quiet.quietHoursStart}
                      onChange={(event) => setQuiet({ ...quiet, quietHoursStart: event.target.value })}
                    />
                  </label>
                  <label>
                    End (HH:MM)
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={5}
                      placeholder="06:00"
                      value={quiet.quietHoursEnd}
                      onChange={(event) => setQuiet({ ...quiet, quietHoursEnd: event.target.value })}
                    />
                  </label>
                  <label>
                    Time zone
                    <input
                      type="text"
                      value={quiet.timeZone}
                      onChange={(event) => setQuiet({ ...quiet, timeZone: event.target.value })}
                    />
                  </label>
                  <button type="button" className="primary-button" onClick={() => void saveQuiet()}>
                    Save quiet hours
                  </button>
                </div>
              </article>
            </section>
          ) : null}

          {data ? (
            <section className="panel-grid">
              <article className="panel">
                <h3>Text messages</h3>
                {data.texts.enabled ? (
                  <p>
                    Texts this month: <strong>{data.texts.usedThisMonth} / {data.texts.monthlyLimit}</strong>
                  </p>
                ) : (
                  <p className="field-hint">Text messaging is not turned on for your department yet. Contact Fire Ultimate to set it up.</p>
                )}
                <p className="field-hint">At the limit, texts pause until next month and admins get one warning. Email and bell alerts keep working.</p>
              </article>
            </section>
          ) : null}

          <section className="panel-grid">
            <article className="panel">
              <div className="panel-header">
                <h3>Recent outgoing email and text</h3>
                <button type="button" className="secondary-button compact-button" onClick={() => void load()}>
                  Refresh
                </button>
              </div>
              <p className="field-hint">Status "logged" means the server is in log mode and recorded the email without sending it.</p>
              {outbox.length === 0 ? (
                <p className="field-hint">Nothing yet.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Type</th>
                        <th>To</th>
                        <th>Subject</th>
                        <th>Status</th>
                        <th>Tries</th>
                      </tr>
                    </thead>
                    <tbody>
                      {outbox.map((row) => (
                        <tr key={row.id}>
                          <td>{row.channel === "sms" ? "Text" : "Email"}</td>
                          <td>{row.toAddress}</td>
                          <td>{row.subject}</td>
                          <td>{row.status}{row.lastError ? ` (${row.lastError})` : ""}</td>
                          <td>{row.attempts}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          </section>
        </>
      )}
    </section>
  );
}
