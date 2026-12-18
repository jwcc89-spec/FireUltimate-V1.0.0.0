import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Send } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  getConversation,
  getConversations,
  markConversationRead,
  sendReply,
  type ConversationSummary,
  type ConversationThread,
} from "../../api/messages";
import { AdminSideLayout } from "../../components/AdminSideLayout";
import { errorText } from "../maintenance/maintenanceUtils";
import { NewMessageDialog } from "./NewMessageDialog";
import { MESSAGES_REFRESH_MS, VIEW_MESSAGES_PATH, messageTime } from "./messagingUtils";
import { refreshUnreadMessages } from "./useUnreadMessages";

function audience(thread: ConversationThread): string {
  if (thread.kind === "groups") {
    const groups = thread.groups.map((group) => group.name).join(", ") || "A removed group";
    return `${groups} · ${thread.members.length} member${thread.members.length === 1 ? "" : "s"}`;
  }
  return thread.members.map((member) => member.fullName).join(", ");
}

function initial(name: string): string {
  return (name.trim().slice(0, 1) || "?").toUpperCase();
}

/** Messaging > View Messages (inbox + SMS-style thread) and Create Message (opens the compose dialog). */
export function MessagesPage({ startNew = false }: { startNew?: boolean }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get("conversation") ?? "";
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [thread, setThread] = useState<ConversationThread | null>(null);
  const [threadError, setThreadError] = useState("");
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [replyError, setReplyError] = useState("");
  const [composing, setComposing] = useState(startNew);
  const lastMarked = useRef("");
  const endRef = useRef<HTMLDivElement | null>(null);
  const replyRef = useRef<HTMLTextAreaElement | null>(null);

  const selectConversation = useCallback(
    (id: string) => {
      setSearchParams(id ? { conversation: id } : {}, { replace: false });
    },
    [setSearchParams],
  );

  const loadList = useCallback(async () => {
    try {
      const rows = await getConversations();
      setConversations(rows);
      setListError("");
    } catch (error) {
      setListError(errorText(error, "Could not load messages."));
    } finally {
      setListLoading(false);
    }
  }, []);

  const loadThread = useCallback(async (id: string) => {
    if (!id) {
      setThread(null);
      setThreadError("");
      return;
    }
    try {
      const next = await getConversation(id);
      setThread(next);
      setThreadError("");
      const newest = next.messages[next.messages.length - 1]?.id ?? "";
      const marker = `${id}:${newest}`;
      if (lastMarked.current !== marker) {
        lastMarked.current = marker;
        await markConversationRead(id).catch(() => undefined);
        setConversations((previous) => previous.map((row) => (row.id === id ? { ...row, unread: 0 } : row)));
        void refreshUnreadMessages();
      }
    } catch (error) {
      setThread(null);
      setThreadError(errorText(error, "Could not load this conversation."));
    }
  }, []);

  useEffect(() => {
    void loadList();
    const timer = window.setInterval(() => void loadList(), MESSAGES_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [loadList]);

  useEffect(() => {
    setReply("");
    setReplyError("");
    void loadThread(selectedId);
    if (!selectedId) return;
    const timer = window.setInterval(() => void loadThread(selectedId), MESSAGES_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [selectedId, loadThread]);

  const messageCount = thread?.messages.length ?? 0;
  useEffect(() => {
    if (messageCount > 0) endRef.current?.scrollIntoView({ block: "end" });
  }, [messageCount, thread?.id]);

  const submitReply = async () => {
    if (!thread || !reply.trim()) {
      setReplyError("Type a message.");
      return;
    }
    setSending(true);
    setReplyError("");
    try {
      await sendReply(thread.id, reply);
      setReply("");
      await Promise.all([loadThread(thread.id), loadList()]);
      replyRef.current?.focus();
    } catch (error) {
      setReplyError(errorText(error, "Could not send the reply."));
    } finally {
      setSending(false);
    }
  };

  const navItems = conversations.map((row) => {
    const last = row.lastMessage ? `${row.lastMessage.senderName}: ${row.lastMessage.body}` : "";
    return {
      id: row.id,
      label: row.unread > 0 ? `${row.title} (${row.unread > 99 ? "99+" : row.unread})` : row.title,
      hint: [messageTime(row.lastMessageAt), last].filter(Boolean).join(" · "),
    };
  });

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Messages</h1>
          <p>Text-style conversations with your groups and other members.</p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="primary-button compact-button maintenance-icon-button"
            onClick={() => setComposing(true)}
          >
            <Plus size={15} aria-hidden="true" /> New message
          </button>
          <button
            type="button"
            className="secondary-button compact-button"
            onClick={() => {
              void loadList();
              void loadThread(selectedId);
            }}
          >
            Refresh
          </button>
        </div>
      </header>

      {listError ? <p className="field-error">{listError}</p> : null}
      {listLoading ? <p className="field-hint">Loading messages...</p> : null}

      <AdminSideLayout
        title="Inbox"
        subtitle={`${conversations.length} conversation${conversations.length === 1 ? "" : "s"}`}
        navLabel="Conversations"
        items={navItems}
        activeId={selectedId}
        onSelect={selectConversation}
        emptyText="No conversations yet. Use New message to start one."
      >
        {threadError ? <p className="field-error">{threadError}</p> : null}
        {!selectedId ? <p className="field-hint">Choose a conversation, or start a new one.</p> : null}
        {thread ? (
          <div className="messaging-thread messaging-thread-sms">
            <div className="messaging-thread-head">
              <span className="messaging-avatar messaging-avatar-lg" aria-hidden="true">
                {initial(thread.title)}
              </span>
              <div>
                <h3>{thread.title}</h3>
                <p className="field-hint">{audience(thread)}</p>
              </div>
            </div>

            <div className="messaging-messages messaging-messages-sms" aria-live="polite">
              {thread.messages.map((message) => (
                <div key={message.id} className={`messaging-row${message.mine ? " is-mine" : ""}`}>
                  {!message.mine ? (
                    <span className="messaging-avatar" aria-hidden="true" title={message.senderName}>
                      {initial(message.senderName)}
                    </span>
                  ) : null}
                  <div className={`messaging-bubble${message.mine ? " messaging-bubble-mine" : " messaging-bubble-theirs"}`}>
                    {!message.mine ? <span className="messaging-bubble-name">{message.senderName}</span> : null}
                    <p className="messaging-message-body">{message.body}</p>
                    <time className="messaging-bubble-time" dateTime={message.createdAt}>
                      {messageTime(message.createdAt)}
                    </time>
                  </div>
                </div>
              ))}
              <div ref={endRef} />
            </div>

            <div className="messaging-composer">
              <textarea
                ref={replyRef}
                rows={1}
                value={reply}
                maxLength={4000}
                placeholder="Text message"
                onChange={(event) => setReply(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void submitReply();
                  }
                }}
              />
              <button
                type="button"
                className="messaging-send-btn"
                disabled={sending || !reply.trim()}
                aria-label="Send"
                onClick={() => void submitReply()}
              >
                <Send size={16} />
              </button>
            </div>
            {replyError ? <p className="field-error">{replyError}</p> : null}
          </div>
        ) : null}
      </AdminSideLayout>

      {composing ? (
        <NewMessageDialog
          onClose={() => setComposing(false)}
          onSent={(id) => {
            setComposing(false);
            void loadList();
            void refreshUnreadMessages();
            navigate(`${VIEW_MESSAGES_PATH}?conversation=${encodeURIComponent(id)}`);
          }}
        />
      ) : null}
    </section>
  );
}
