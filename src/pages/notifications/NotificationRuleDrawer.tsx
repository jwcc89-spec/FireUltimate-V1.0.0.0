import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import type { NotificationRuleRow, NotificationRulesPayload } from "../../api/notifications";

const ENABLE_OPTIONS = [
  { value: "disabled", label: "Disabled" },
  { value: "enabled", label: "Enabled" },
];

/** Groups / People panel for one alert. Same layout as the Access page drawer, with Enabled / Disabled in place of Allow / Deny. */
export function NotificationRuleDrawer({
  rule,
  groups,
  people,
  saving,
  error,
  onChange,
  onClose,
}: {
  rule: NotificationRuleRow;
  groups: NotificationRulesPayload["groups"];
  people: NotificationRulesPayload["people"];
  saving: boolean;
  error: string;
  onChange: (next: NotificationRuleRow) => void;
  onClose: () => void;
}) {
  const [newPersonId, setNewPersonId] = useState("");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const peopleById = useMemo(() => new Map(people.map((person) => [person.userId, person])), [people]);
  const personOptions = useMemo(
    () => people.filter((person) => !rule.userIds.includes(person.userId)).map((person) => ({ value: person.userId, label: person.username })),
    [people, rule.userIds],
  );

  const setGroup = (groupId: string, value: string) =>
    onChange({
      ...rule,
      groupIds: value === "enabled" ? [...new Set([...rule.groupIds, groupId])] : rule.groupIds.filter((id) => id !== groupId),
    });
  const setPerson = (userId: string, value: string) =>
    onChange({
      ...rule,
      userIds: value === "enabled" ? [...new Set([...rule.userIds, userId])] : rule.userIds.filter((id) => id !== userId),
    });

  return (
    <div className="ems-drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="ems-drawer" role="dialog" aria-label={`Groups and people for ${rule.label}`}>
        <header className="ems-drawer-header">
          <div>
            <h2>{rule.label}</h2>
            <p>{rule.description}</p>
          </div>
          <button type="button" className="ems-icon-button" aria-label="Close" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="ems-drawer-body">
          <section className="ems-drawer-section">
            <h3>Alert</h3>
            <NerisFlatSingleOptionSelect
              inputId={`notify-enabled-${rule.eventKey}`}
              value={rule.enabled ? "enabled" : "disabled"}
              options={ENABLE_OPTIONS}
              usePortal
              disabled={saving}
              onChange={(next) => onChange({ ...rule, enabled: next === "enabled" })}
            />
            <p className="field-hint">
              When an alert is enabled for a group or person, they get In-app, Email and Text notifications by default.
              Each person can switch channels off in Settings &gt; Notifications.
            </p>
            {rule.urgent ? (
              <p className="field-hint">Urgent alerts always go out right away, even in quiet hours.</p>
            ) : (
              <label className="field-hint">
                <input
                  type="checkbox"
                  checked={rule.allowDuringQuietHours}
                  disabled={saving}
                  onChange={(event) => onChange({ ...rule, allowDuringQuietHours: event.target.checked })}
                />{" "}
                Send email even during quiet hours
              </label>
            )}
          </section>

          {rule.directOnly ? (
            <section className="ems-drawer-section">
              <p className="field-hint">Only the person this applies to is told, so there are no groups or people to pick.</p>
            </section>
          ) : (
            <>
              <section className="ems-drawer-section">
                <h3>Group settings</h3>
                {groups.length === 0 ? (
                  <p className="field-hint">No groups yet. Create groups in Admin Functions &gt; Manage Groups.</p>
                ) : (
                  <div className="access-grant-list">
                    {groups.map((group) => (
                      <div key={group.id} className="access-grant-row">
                        <div>
                          <strong>{group.name}</strong>
                        </div>
                        <NerisFlatSingleOptionSelect
                          inputId={`notify-group-${rule.eventKey}-${group.id}`}
                          value={rule.groupIds.includes(group.id) ? "enabled" : "disabled"}
                          options={ENABLE_OPTIONS}
                          usePortal
                          disabled={saving}
                          onChange={(next) => setGroup(group.id, next)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="ems-drawer-section">
                <h3>Person settings</h3>
                {rule.userIds.length === 0 ? <p className="field-hint">No people added.</p> : null}
                <div className="access-grant-list">
                  {rule.userIds.map((userId) => (
                    <div key={userId} className="access-grant-row">
                      <div>
                        <strong>{peopleById.get(userId)?.username ?? "Unknown account"}</strong>
                      </div>
                      <NerisFlatSingleOptionSelect
                        inputId={`notify-person-${rule.eventKey}-${userId}`}
                        value="enabled"
                        options={ENABLE_OPTIONS}
                        usePortal
                        disabled={saving}
                        onChange={(next) => setPerson(userId, next)}
                      />
                    </div>
                  ))}
                </div>
                <div className="access-grant-add">
                  <NerisFlatSingleOptionSelect
                    inputId={`notify-person-new-${rule.eventKey}`}
                    value={newPersonId}
                    options={personOptions}
                    placeholder={personOptions.length ? "Select a person" : "Everyone is already added"}
                    usePortal
                    disabled={saving}
                    onChange={setNewPersonId}
                  />
                  <button
                    type="button"
                    className="primary-button compact-button"
                    disabled={!newPersonId || saving}
                    onClick={() => {
                      setPerson(newPersonId, "enabled");
                      setNewPersonId("");
                    }}
                  >
                    Add
                  </button>
                </div>
              </section>
            </>
          )}
          {error ? <p className="field-error">{error}</p> : null}
        </div>
        <footer className="ems-drawer-footer">
          <span className="field-hint">{saving ? "Saving..." : "Changes save right away."}</span>
          <button type="button" className="secondary-button compact-button" onClick={onClose}>
            Close
          </button>
        </footer>
      </aside>
    </div>
  );
}
