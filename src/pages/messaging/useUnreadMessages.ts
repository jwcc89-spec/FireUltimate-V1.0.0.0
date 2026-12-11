import { useSyncExternalStore } from "react";
import { getUnreadMessages, type UnreadMessages } from "../../api/messages";
import { MESSAGES_REFRESH_MS } from "./messagingUtils";

const EMPTY: UnreadMessages = { unread: 0, conversations: 0 };
let current: UnreadMessages = EMPTY;
let timer: number | null = null;
const listeners = new Set<() => void>();

/** Re-reads the unread count now (after opening or sending a message). */
export function refreshUnreadMessages() {
  return getUnreadMessages()
    .then((next) => {
      current = next ?? EMPTY;
      for (const listener of listeners) listener();
    })
    .catch(() => undefined);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    void refreshUnreadMessages();
    timer = window.setInterval(() => void refreshUnreadMessages(), MESSAGES_REFRESH_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
  };
}

/** Unread message count shared by the menu badge and the dashboard widget: one request every 30 seconds. */
export function useUnreadMessages(): UnreadMessages {
  return useSyncExternalStore(subscribe, () => current);
}
