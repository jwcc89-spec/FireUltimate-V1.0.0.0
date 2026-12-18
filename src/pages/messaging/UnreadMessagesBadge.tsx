import { useUnreadMessages } from "./useUnreadMessages";

/** Unread count next to Messaging > View Messages in the side menu. */
export function UnreadMessagesBadge() {
  const { unread } = useUnreadMessages();
  if (unread <= 0) return null;
  return (
    <span className="submenu-unread-badge" aria-label={`${unread} unread`}>
      {unread > 99 ? "99+" : unread}
    </span>
  );
}
