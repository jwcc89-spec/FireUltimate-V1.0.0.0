import { useCallback, useEffect, useState } from "react";
import { MessageSquare, Send, TriangleAlert } from "lucide-react";
import { addChartQmMessage, getChartQm, getNeedsFix, type QmCrewView, type QmFeedback, type QmMessage } from "../../api/qm";
import { errorText, formatTimestamp24 } from "../maintenance/maintenanceUtils";

function initialsOf(name: string): string {
  const parts = name.replace(/,/g, " ").split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? "?").toUpperCase() + (parts[1]?.[0] ?? "").toUpperCase();
}

export function QmFeedbackList({ feedback, empty }: { feedback: QmFeedback[]; empty: string }) {
  if (feedback.length === 0) return <p className="field-hint">{empty}</p>;
  return (
    <ul className="qm-feedback-list">
      {feedback.map((item) => (
        <li key={item.id} className={item.sentToCrewAt ? "sent" : ""}>
          <div className="qm-feedback-head">
            <span className="qm-chip">{item.category || "Feedback"}</span>
            {item.reviewType ? <span className="field-hint">{item.reviewType} review</span> : null}
            <span className={`qm-feedback-sent${item.sentToCrewAt ? " yes" : ""}`}>{item.sentToCrewAt ? "Sent to crew" : "Not sent yet"}</span>
          </div>
          <p>{item.text}</p>
          <small>
            {item.createdBy} · {formatTimestamp24(item.createdAt)}
            {item.sentToCrewAt ? ` · sent ${formatTimestamp24(item.sentToCrewAt)}` : ""}
          </small>
        </li>
      ))}
    </ul>
  );
}

/** Reviewer and crew messages about one chart (every review on the chart shares the thread). */
export function QmMessageThread({ messages, onSend }: { messages: QmMessage[]; onSend?: (text: string) => Promise<void> }) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const send = async () => {
    if (!onSend || !draft.trim()) return;
    setSending(true);
    setError("");
    try {
      await onSend(draft.trim());
      setDraft("");
    } catch (sendError) {
      setError(errorText(sendError, "Could not send the message."));
    } finally {
      setSending(false);
    }
  };
  return (
    <div className="qm-thread">
      <div className="qm-thread-scroll">
        {messages.length === 0 ? (
          <div className="qm-thread-empty">
            <MessageSquare size={28} aria-hidden="true" />
            <p>No messages yet. Start the conversation with the crew.</p>
          </div>
        ) : null}
        <ul>
          {messages.map((message) => (
            <li key={message.id} className={message.mine ? "mine" : ""}>
              {message.mine ? null : <span className="qm-avatar small">{initialsOf(message.authorName)}</span>}
              <div className="qm-bubble">
                <div className="qm-bubble-meta">
                  <strong>{message.mine ? "You" : message.authorName}</strong>
                  <small>{formatTimestamp24(message.createdAt)}</small>
                </div>
                <p>{message.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      {onSend ? (
        <div className="qm-thread-compose">
          <textarea
            rows={2}
            value={draft}
            placeholder="Write a message… (Enter to send, Shift+Enter for a new line)"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
          />
          <button type="button" className="qm-send-button" aria-label="Send message" disabled={sending || !draft.trim()} onClick={() => void send()}>
            <Send size={18} aria-hidden="true" />
          </button>
        </div>
      ) : null}
      {error ? <p className="field-error">{error}</p> : null}
    </div>
  );
}

/** What QM sent back on this chart, shown to the crew at the top of the chart. Hidden when QM has said nothing. */
export function EmsQmCrewPanel({ reportId, infoNeeded, canReply }: { reportId: string; infoNeeded: boolean; canReply: boolean }) {
  const [view, setView] = useState<QmCrewView | null>(null);
  const load = useCallback(() => {
    void getChartQm(reportId)
      .then(setView)
      .catch(() => setView(null));
  }, [reportId]);
  useEffect(load, [load]);
  if (!view || (!infoNeeded && view.feedback.length === 0 && view.messages.length === 0)) return null;
  return (
    <section className={`ems-ehr-group qm-crew-panel${infoNeeded ? " info-needed" : ""}`}>
      <h3 className="ems-ehr-group-title">
        {infoNeeded ? <TriangleAlert size={16} aria-hidden="true" /> : <MessageSquare size={16} aria-hidden="true" />} Quality Management
      </h3>
      <div className="ems-ehr-group-body">
        {infoNeeded ? (
          <p>
            <strong>QM needs more information on this chart.</strong> Fix the items below, then Lock the chart again. Locking sends it back to QM.
          </p>
        ) : null}
        <QmFeedbackList feedback={view.feedback} empty="No feedback was sent to the crew." />
        <h4>Messages with QM</h4>
        <QmMessageThread
          messages={view.messages}
          onSend={
            canReply
              ? async (text) => {
                  await addChartQmMessage(reportId, text);
                  load();
                }
              : undefined
          }
        />
      </div>
    </section>
  );
}

/** Count of charts QM sent back to me, next to Reporting > EMS in the menu. Checks every 5 minutes. */
export function EmsFixBadge() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let active = true;
    const check = () =>
      void getNeedsFix()
        .then((rows) => {
          if (active) setCount(rows.length);
        })
        .catch(() => undefined);
    check();
    const timer = window.setInterval(check, 5 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);
  if (count === 0) return null;
  return (
    <span className="nav-count-badge" title={`${count} ePCR chart${count === 1 ? "" : "s"} QM sent back for you to fix`}>
      {count}
    </span>
  );
}
