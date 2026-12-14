import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getNotifications, markNotificationsRead, type NotificationItem } from "../../api/notifications";
import { errorText } from "../maintenance/maintenanceUtils";
import { messageTime } from "../messaging/messagingUtils";

const REFRESH_MS = 60_000;

/** Personnel > Notifications: full list of the same alerts shown in the top-bar bell. */
export function MyNotificationsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const list = await getNotifications();
      setItems(list.items);
      setUnread(list.unread);
      setError("");
    } catch (loadError) {
      setError(errorText(loadError, "Could not load notifications."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const openItem = async (item: NotificationItem) => {
    if (!item.read) {
      await markNotificationsRead({ ids: [item.id] }).catch(() => undefined);
      void refresh();
    }
    if (item.linkPath) navigate(item.linkPath);
  };

  const markAll = async () => {
    setBusy(true);
    try {
      await markNotificationsRead({ all: true });
      await refresh();
    } catch (markError) {
      setError(errorText(markError, "Could not mark notifications read."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Notifications</h1>
          <p>Alerts for you — the same list as the bell in the top bar.</p>
        </div>
        <div className="header-actions">
          {unread > 0 ? (
            <button type="button" className="secondary-button compact-button" disabled={busy} onClick={() => void markAll()}>
              Mark all read
            </button>
          ) : null}
          <button type="button" className="secondary-button compact-button" onClick={() => void refresh()}>
            Refresh
          </button>
        </div>
      </header>

      {error ? <p className="field-error">{error}</p> : null}
      {loading ? <p className="field-hint">Loading notifications...</p> : null}

      {!loading && items.length === 0 ? <p className="field-hint">No notifications yet.</p> : null}

      {items.length > 0 ? (
        <ul className="my-notifications-list">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={`my-notification-row${item.read ? "" : " is-unread"}`}
                onClick={() => void openItem(item)}
              >
                <span className="my-notification-main">
                  <strong>
                    {item.urgent ? "URGENT: " : ""}
                    {item.title}
                  </strong>
                  {item.body ? <small>{item.body}</small> : null}
                </span>
                <time dateTime={item.createdAt}>{messageTime(item.createdAt)}</time>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
