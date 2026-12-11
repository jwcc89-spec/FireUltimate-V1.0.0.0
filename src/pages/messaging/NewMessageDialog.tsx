import { useEffect, useMemo, useState } from "react";
import { createConversation, getMessageRecipients, type MessageRecipients } from "../../api/messages";
import { errorText } from "../maintenance/maintenanceUtils";
import { useDialogSave } from "../maintenance/useDialogSave";

type SendTo = "groups" | "people";

const MAX_BODY = 4000;

function toggle(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((entry) => entry !== id) : [...list, id];
}

/** Compose a new conversation to whole groups (needs messages.send.group) or to named people. */
export function NewMessageDialog({ onClose, onSent }: { onClose: () => void; onSent: (conversationId: string) => void }) {
  const dialog = useDialogSave();
  const [recipients, setRecipients] = useState<MessageRecipients | null>(null);
  const [loadError, setLoadError] = useState("");
  const [sendTo, setSendTo] = useState<SendTo>("people");
  const [groupIds, setGroupIds] = useState<string[]>([]);
  const [userIds, setUserIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  useEffect(() => {
    let active = true;
    getMessageRecipients()
      .then((data) => {
        if (!active) return;
        setRecipients(data);
        if (data.canSendGroup) setSendTo("groups");
      })
      .catch((error) => active && setLoadError(errorText(error, "Could not load who you can message.")));
    return () => {
      active = false;
    };
  }, []);

  const query = search.trim().toLowerCase();
  const options = useMemo(() => {
    if (!recipients) return [];
    const rows =
      sendTo === "groups"
        ? recipients.groups.map((group) => ({
            id: group.id,
            label: group.name,
            hint: `${group.memberCount} member${group.memberCount === 1 ? "" : "s"}`,
          }))
        : recipients.people.map((person) => ({ id: person.userId, label: person.fullName, hint: "" }));
    return query ? rows.filter((row) => row.label.toLowerCase().includes(query)) : rows;
  }, [recipients, sendTo, query]);

  const selected = sendTo === "groups" ? groupIds : userIds;
  const setSelected = sendTo === "groups" ? setGroupIds : setUserIds;

  const submit = async () => {
    if (selected.length === 0) {
      dialog.setError(sendTo === "groups" ? "Choose at least one group." : "Choose at least one person.");
      return;
    }
    if (!body.trim()) {
      dialog.setError("Type a message.");
      return;
    }
    let createdId = "";
    const ok = await dialog.run(async () => {
      const created = await createConversation({
        subject: subject.trim(),
        body,
        groupIds: sendTo === "groups" ? groupIds : [],
        userIds: sendTo === "people" ? userIds : [],
      });
      createdId = created.id;
    }, "Could not send the message.");
    if (ok && createdId) onSent(createdId);
  };

  return (
    <div className="schedule-notice-backdrop" role="dialog" aria-modal="true" aria-label="New message">
      <div className="schedule-notice maintenance-dialog messaging-new-dialog">
        <h3>New message</h3>
        {loadError ? <p className="field-error">{loadError}</p> : null}
        {!recipients && !loadError ? <p className="field-hint">Loading...</p> : null}
        {recipients ? (
          <div className="settings-form">
            {recipients.canSendGroup ? (
              <div className="department-toggle-row">
                {(["groups", "people"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    className={`secondary-button compact-button ${sendTo === option ? "department-toggle-active" : ""}`}
                    onClick={() => {
                      setSendTo(option);
                      setSearch("");
                      dialog.setError("");
                    }}
                  >
                    {option === "groups" ? "To groups" : "To people"}
                  </button>
                ))}
              </div>
            ) : null}
            <p className="field-hint">
              {sendTo === "groups"
                ? "Everyone in the groups you pick sees this conversation, including people added to the group later."
                : "Only the people you pick (and you) see this conversation."}
            </p>
            <label>
              {sendTo === "groups" ? "Find a group" : "Find a person"}
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            <div className="messaging-recipient-list" role="group" aria-label={sendTo === "groups" ? "Groups" : "People"}>
              {options.length === 0 ? (
                <p className="field-hint">{sendTo === "groups" ? "No groups match." : "No people match."}</p>
              ) : (
                options.map((option) => (
                  <label key={option.id} className="messaging-recipient">
                    <input
                      type="checkbox"
                      checked={selected.includes(option.id)}
                      onChange={() => setSelected((previous) => toggle(previous, option.id))}
                    />
                    <span>{option.label}</span>
                    {option.hint ? <small className="field-hint">{option.hint}</small> : null}
                  </label>
                ))
              )}
            </div>
            <p className="field-hint">{`${selected.length} selected`}</p>
            <label>
              Subject (optional)
              <input type="text" value={subject} maxLength={150} onChange={(event) => setSubject(event.target.value)} />
            </label>
            <label>
              Message
              <textarea rows={5} value={body} maxLength={MAX_BODY} onChange={(event) => setBody(event.target.value)} />
            </label>
          </div>
        ) : null}
        {dialog.error ? <p className="field-error">{dialog.error}</p> : null}
        <div className="header-actions">
          <button
            type="button"
            className="primary-button compact-button"
            disabled={dialog.saving || !recipients}
            onClick={() => void submit()}
          >
            {dialog.saving ? "Sending..." : "Send"}
          </button>
          <button type="button" className="secondary-button compact-button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
