import { useEffect, useMemo, useState } from "react";
import { Search, Send, X } from "lucide-react";
import { createConversation, getMessageRecipients, type MessageRecipients } from "../../api/messages";
import { errorText } from "../maintenance/maintenanceUtils";
import { useDialogSave } from "../maintenance/useDialogSave";

type SendTo = "groups" | "people";

const MAX_BODY = 4000;

function toggle(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((entry) => entry !== id) : [...list, id];
}

/** Compose a new conversation: pick people or groups, then write the first message like a text thread. */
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
  const selectedLabels = useMemo(() => {
    if (!recipients) return [];
    if (sendTo === "groups") {
      return recipients.groups.filter((group) => groupIds.includes(group.id)).map((group) => ({ id: group.id, label: group.name }));
    }
    return recipients.people.filter((person) => userIds.includes(person.userId)).map((person) => ({ id: person.userId, label: person.fullName }));
  }, [recipients, sendTo, groupIds, userIds]);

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
      <div className="messaging-compose-dialog">
        <header className="messaging-compose-header">
          <div>
            <h3>New message</h3>
            <p className="field-hint">
              {sendTo === "groups"
                ? "Everyone in the groups you pick sees this thread."
                : "Only the people you pick (and you) see this thread."}
            </p>
          </div>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
            <X size={16} />
          </button>
        </header>

        {loadError ? <p className="field-error">{loadError}</p> : null}
        {!recipients && !loadError ? <p className="field-hint">Loading...</p> : null}

        {recipients ? (
          <>
            {recipients.canSendGroup ? (
              <div className="messaging-segment" role="tablist" aria-label="Recipient type">
                {(["groups", "people"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="tab"
                    aria-selected={sendTo === option}
                    className={`messaging-segment-btn${sendTo === option ? " is-active" : ""}`}
                    onClick={() => {
                      setSendTo(option);
                      setSearch("");
                      dialog.setError("");
                    }}
                  >
                    {option === "groups" ? "Groups" : "People"}
                  </button>
                ))}
              </div>
            ) : null}

            <div className="messaging-compose-to">
              <span className="messaging-compose-label">To</span>
              <div className="messaging-chip-row">
                {selectedLabels.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    className="messaging-chip"
                    onClick={() => setSelected((previous) => toggle(previous, chip.id))}
                  >
                    {chip.label}
                    <X size={12} aria-hidden="true" />
                  </button>
                ))}
                <label className="messaging-compose-search">
                  <Search size={14} aria-hidden="true" />
                  <input
                    type="search"
                    value={search}
                    placeholder={sendTo === "groups" ? "Add a group" : "Add a person"}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </label>
              </div>
            </div>

            <div className="messaging-recipient-list messaging-recipient-list-compose" role="group" aria-label={sendTo === "groups" ? "Groups" : "People"}>
              {options.length === 0 ? (
                <p className="field-hint">{sendTo === "groups" ? "No groups match." : "No people match."}</p>
              ) : (
                options.map((option) => {
                  const checked = selected.includes(option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      className={`messaging-recipient-pick${checked ? " is-selected" : ""}`}
                      onClick={() => setSelected((previous) => toggle(previous, option.id))}
                    >
                      <span className="messaging-avatar" aria-hidden="true">
                        {option.label.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="messaging-recipient-pick-text">
                        <strong>{option.label}</strong>
                        {option.hint ? <small>{option.hint}</small> : null}
                      </span>
                      <span className="messaging-recipient-check" aria-hidden="true">
                        {checked ? "✓" : ""}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <label className="messaging-compose-subject">
              Subject <span className="field-hint">(optional)</span>
              <input type="text" value={subject} maxLength={150} onChange={(event) => setSubject(event.target.value)} />
            </label>

            <div className="messaging-compose-preview" aria-hidden={body.trim() ? undefined : true}>
              {body.trim() ? (
                <div className="messaging-bubble messaging-bubble-mine">
                  <p>{body}</p>
                </div>
              ) : (
                <p className="field-hint messaging-compose-empty">Your first message will show here.</p>
              )}
            </div>

            <div className="messaging-composer">
              <textarea
                rows={2}
                value={body}
                maxLength={MAX_BODY}
                placeholder="Type a message"
                onChange={(event) => setBody(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void submit();
                  }
                }}
              />
              <button
                type="button"
                className="messaging-send-btn"
                disabled={dialog.saving || !recipients}
                aria-label="Send"
                onClick={() => void submit()}
              >
                <Send size={16} />
              </button>
            </div>
          </>
        ) : null}

        {dialog.error ? <p className="field-error">{dialog.error}</p> : null}
        {dialog.saving ? <p className="field-hint">Sending...</p> : null}
      </div>
    </div>
  );
}
