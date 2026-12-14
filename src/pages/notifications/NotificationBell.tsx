import { useCallback, useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getNotifications, markNotificationsRead, type NotificationList } from "../../api/notifications";

const REFRESH_MS = 60_000;

/** Top-bar bell: unread count, the latest alerts, and a link to the dashboard alerts. Refreshes every 60 seconds. */
export function NotificationBell({ onOpenDashboardAlerts }: { onOpenDashboardAlerts: () => void }) {
  const navigate = useNavigate();
  const [list, setList] = useState<NotificationList>({ unread: 0, items: [] });
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const refresh = useCallback(async () => {
    try {
      setList(await getNotifications());
    } catch {
      // The bell stays quiet when the server is unreachable.
    }
  }, []);

  useEffect(() => {
    let active = true;
    const pull = () =>
      getNotifications()
        .then((next) => active && setList(next))
        .catch(() => undefined);
    void pull();
    const timer = window.setInterval(() => void pull(), REFRESH_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const openItem = async (id: string, linkPath: string) => {
    setOpen(false);
    await markNotificationsRead({ ids: [id] }).catch(() => undefined);
    void refresh();
    if (linkPath) navigate(linkPath);
  };

  const markAll = async () => {
    await markNotificationsRead({ all: true }).catch(() => undefined);
    void refresh();
  };

  return (
    <div className="settings-wrap" ref={wrapRef}>
      <button
        type="button"
        className="icon-button"
        aria-label={list.unread > 0 ? `Alerts, ${list.unread} unread` : "Alerts"}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setOpen((previous) => !previous);
          void refresh();
        }}
      >
        <Bell size={16} />
        {list.unread > 0 ? <span className="notification-badge">{list.unread > 99 ? "99+" : list.unread}</span> : null}
      </button>
      {open ? (
        <div className="settings-dropdown notification-dropdown" role="menu">
          {list.items.length === 0 ? <p className="field-hint notification-empty">No notifications yet.</p> : null}
          {list.items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              className={`settings-dropdown-item notification-item${item.read ? "" : " notification-unread"}`}
              onClick={() => void openItem(item.id, item.linkPath)}
            >
              <span>
                <strong>{item.urgent ? "URGENT: " : ""}{item.title}</strong>
                <small className="notification-body">{item.body}</small>
              </span>
            </button>
          ))}
          <div className="notification-footer">
            {list.unread > 0 ? (
              <button type="button" className="settings-dropdown-item" onClick={() => void markAll()}>
                <span>Mark all read</span>
              </button>
            ) : null}
            <button
              type="button"
              className="settings-dropdown-item"
              onClick={() => {
                setOpen(false);
                navigate("/personnel/notifications");
              }}
            >
              <span>View all notifications</span>
            </button>
            <button
              type="button"
              className="settings-dropdown-item"
              onClick={() => {
                setOpen(false);
                onOpenDashboardAlerts();
              }}
            >
              <span>Dashboard alerts</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
