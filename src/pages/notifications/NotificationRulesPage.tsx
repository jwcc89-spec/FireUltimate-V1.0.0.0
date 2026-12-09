import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Search, Users } from "lucide-react";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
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
import { NotificationRuleDrawer } from "./NotificationRuleDrawer";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const QUIET_SECTION = "Quiet hours";
const OUTBOX_SECTION = "Outgoing email and text";
const ENABLE_OPTIONS = [
  { value: "disabled", label: "Disabled" },
  { value: "enabled", label: "Enabled" },
];

function sectionId(section: string): string {
  return `notify-section-${section.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

function matchesSearch(rule: NotificationRuleRow, term: string): boolean {
  if (!term) return true;
  const haystack = [rule.label, rule.section, rule.description].join(" ").toLowerCase();
  return term
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

/** Admin Functions > Notifications: same layout as Access/Restrictions, with alerts grouped by area on the left. */
export function NotificationRulesPage() {
  const [data, setData] = useState<NotificationRulesPayload | null>(null);
  const [quiet, setQuiet] = useState<NotificationQuietHours | null>(null);
  const [outbox, setOutbox] = useState<OutboxRow[]>([]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [drawerKey, setDrawerKey] = useState("");
  const [drawerError, setDrawerError] = useState("");
  const [savingKey, setSavingKey] = useState("");
  const [search, setSearch] = useState("");
  const [openSections, setOpenSections] = useState<Set<string>>(() => new Set());
  const cardsRef = useRef<HTMLDivElement | null>(null);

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

  const term = search.trim().toLowerCase();
  const sections = useMemo(() => {
    const map = new Map<string, NotificationRuleRow[]>();
    for (const rule of data?.events ?? []) {
      const bucket = map.get(rule.section) ?? [];
      bucket.push(rule);
      map.set(rule.section, bucket);
    }
    return [...map.entries()].map(([name, rules]) => ({
      name,
      rules,
      visible: rules.filter((rule) => matchesSearch(rule, term)),
    }));
  }, [data, term]);
  const visibleSections = sections.filter((section) => section.visible.length > 0);

  if (!data || !quiet) {
    return error ? <p className="auth-error">{error}</p> : <p className="field-hint">Loading notifications...</p>;
  }

  const toggleSection = (name: string) =>
    setOpenSections((previous) => {
      const next = new Set(previous);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  const jumpToSection = (name: string) => {
    setOpenSections((previous) => new Set(previous).add(name));
    window.requestAnimationFrame(() => {
      cardsRef.current?.querySelector(`#${sectionId(name)}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const saveRule = async (rule: NotificationRuleRow) => {
    setSavingKey(rule.eventKey);
    setError("");
    setDrawerError("");
    setSaved("");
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
      setSaved("Saved.");
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Could not save.";
      setError(message);
      setDrawerError(message);
    } finally {
      setSavingKey("");
    }
  };

  const saveQuiet = async () => {
    if (!HHMM.test(quiet.quietHoursStart) || !HHMM.test(quiet.quietHoursEnd)) {
      setError("Enter quiet hours as 24-hour times, like 22:00 and 06:00.");
      return;
    }
    setError("");
    setSaved("");
    try {
      await saveNotificationQuietHours(quiet);
      setSaved("Quiet hours saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save quiet hours.");
    }
  };

  const refreshOutbox = () =>
    getNotificationOutbox()
      .then((mail) => setOutbox(mail.items))
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Could not load the outgoing email list."));

  const drawerRule = data.events.find((rule) => rule.eventKey === drawerKey) ?? null;
  const groupCount = (rule: NotificationRuleRow) => rule.groupIds.length + rule.userIds.length;
  const extraOpen = (name: string) => term === "" && openSections.has(name);
  const showExtras = term === "";

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Notifications</h1>
          <p>Choose which groups and people get each alert, and set quiet hours.</p>
        </div>
      </header>
    <div className="access-settings">
      <p className="field-hint">
        Turn each alert on or off, then use <strong>Groups / People</strong> to choose who gets it. When an alert is
        enabled for someone, they start with In-app, Email and Text on and can change that in Settings &gt;
        Notifications. Alerts marked Coming soon appear here but are not sent yet.
      </p>
      {error ? <p className="auth-error">{error}</p> : null}
      {saved ? <p className="save-message">{saved}</p> : null}

      <div className="access-layout">
        <nav className="access-nav" aria-label="Notification sections">
          <label className="access-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              value={search}
              placeholder="Search alerts"
              aria-label="Search alerts"
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <ul>
            {sections.map((section) => {
              const count = section.visible.length;
              return (
                <li key={section.name}>
                  <button
                    type="button"
                    className={`access-nav-item${openSections.has(section.name) ? " active" : ""}`}
                    disabled={count === 0}
                    onClick={() => jumpToSection(section.name)}
                  >
                    <span>{section.name}</span>
                    <span className="access-nav-count">{term ? `${count}/${section.rules.length}` : count}</span>
                  </button>
                </li>
              );
            })}
            {showExtras
              ? [QUIET_SECTION, OUTBOX_SECTION].map((name) => (
                  <li key={name}>
                    <button
                      type="button"
                      className={`access-nav-item${openSections.has(name) ? " active" : ""}`}
                      onClick={() => jumpToSection(name)}
                    >
                      <span>{name}</span>
                    </button>
                  </li>
                ))
              : null}
          </ul>
        </nav>

        <div className="access-cards" ref={cardsRef}>
          {visibleSections.length === 0 ? <p className="field-hint">No alerts match "{search}".</p> : null}
          {visibleSections.map((section) => {
            const open = term !== "" || openSections.has(section.name);
            return (
              <section key={section.name} id={sectionId(section.name)} className="access-section-card">
                <button
                  type="button"
                  className="access-section-header"
                  aria-expanded={open}
                  onClick={() => toggleSection(section.name)}
                >
                  {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
                  <span>{section.name}</span>
                  <span className="access-nav-count">{section.visible.length}</span>
                </button>
                {open ? (
                  <div className="access-section-rows">
                    {section.visible.map((rule) => (
                      <div key={rule.eventKey} className="access-row">
                        <div className="access-row-text">
                          <div className="access-row-title">
                            <strong>{rule.label}</strong>
                            {rule.urgent ? <span className="access-kind-chip">Urgent</span> : null}
                            {rule.live ? null : <span className="access-kind-chip">Coming soon</span>}
                          </div>
                          <span className="field-hint">{rule.description}</span>
                        </div>
                        <div className="access-row-controls">
                          <NerisFlatSingleOptionSelect
                            inputId={`notify-row-${rule.eventKey}`}
                            value={rule.enabled ? "enabled" : "disabled"}
                            options={ENABLE_OPTIONS}
                            usePortal
                            disabled={!rule.live || savingKey === rule.eventKey}
                            onChange={(next) => {
                              if (next) void saveRule({ ...rule, enabled: next === "enabled" });
                            }}
                          />
                          <button
                            type="button"
                            className="rl-box-button access-grants-link"
                            disabled={!rule.live}
                            onClick={() => {
                              setDrawerError("");
                              setDrawerKey(rule.eventKey);
                            }}
                          >
                            <Users size={14} aria-hidden="true" /> Groups / People ({groupCount(rule)})
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </section>
            );
          })}

          {showExtras ? (
            <>
              <section id={sectionId(QUIET_SECTION)} className="access-section-card">
                <button
                  type="button"
                  className="access-section-header"
                  aria-expanded={extraOpen(QUIET_SECTION)}
                  onClick={() => toggleSection(QUIET_SECTION)}
                >
                  {extraOpen(QUIET_SECTION) ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
                  <span>{QUIET_SECTION}</span>
                </button>
                {extraOpen(QUIET_SECTION) ? (
                  <div className="access-section-rows">
                    <p className="field-hint">
                      During quiet hours, email waits until the end time. The bell still updates. Urgent alerts always go
                      out right away. Times are 24-hour.
                    </p>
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
                  </div>
                ) : null}
              </section>

              <section id={sectionId(OUTBOX_SECTION)} className="access-section-card">
                <button
                  type="button"
                  className="access-section-header"
                  aria-expanded={extraOpen(OUTBOX_SECTION)}
                  onClick={() => toggleSection(OUTBOX_SECTION)}
                >
                  {extraOpen(OUTBOX_SECTION) ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
                  <span>{OUTBOX_SECTION}</span>
                  <span className="access-nav-count">{outbox.length}</span>
                </button>
                {extraOpen(OUTBOX_SECTION) ? (
                  <div className="access-section-rows">
                    {data?.texts.enabled ? (
                      <p>
                        Texts this month: <strong>{data.texts.usedThisMonth} / {data.texts.monthlyLimit}</strong>
                      </p>
                    ) : (
                      <p className="field-hint">Text messaging is not turned on for your department yet. Contact Fire Ultimate to set it up.</p>
                    )}
                    <p className="field-hint">
                      Status "logged" means the server is in log mode and recorded the message without sending it. At the monthly text limit, texts pause until next month and admins get one warning.{" "}
                      <button type="button" className="secondary-button compact-button" onClick={() => void refreshOutbox()}>
                        Refresh
                      </button>
                    </p>
                    {outbox.length === 0 ? (
                      <p className="field-hint">Nothing yet.</p>
                    ) : (
                      <ul className="settings-list">
                        {outbox.map((row) => (
                          <li key={row.id}>
                            {row.channel === "sms" ? "Text" : "Email"} to {row.toAddress} — {row.subject} — {row.status}
                            {row.lastError ? ` (${row.lastError})` : ""}, {row.attempts} {row.attempts === 1 ? "try" : "tries"}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : null}
              </section>
            </>
          ) : null}
        </div>
      </div>

      {drawerRule ? (
        <NotificationRuleDrawer
          rule={drawerRule}
          groups={data.groups}
          people={data.people}
          saving={savingKey === drawerRule.eventKey}
          error={drawerError}
          onChange={(next) => void saveRule(next)}
          onClose={() => setDrawerKey("")}
        />
      ) : null}
    </div>
    </section>
  );
}
