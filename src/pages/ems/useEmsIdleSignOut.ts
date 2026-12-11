import { useEffect, useRef } from "react";

export const EMS_IDLE_MS = 15 * 60 * 1000;
const ACTIVITY_KEY = "fireultimate.lastActivityAt";
const ACTIVITY_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
const WRITE_INTERVAL_MS = 15 * 1000;
const CHECK_INTERVAL_MS = 30 * 1000;

function sharedLastActivity(): number {
  try {
    return Number(window.localStorage.getItem(ACTIVITY_KEY)) || 0;
  } catch {
    return 0;
  }
}

/**
 * HIPAA idle sign-out: while an EMS page is open, sign out after 15 minutes without keyboard, mouse or touch input.
 * Input in any tab of the app counts (shared through localStorage), so a background EMS tab does not sign out someone working elsewhere.
 */
export function useEmsIdleSignOut(onEmsPage: boolean, onSignOut: () => void) {
  const signOutRef = useRef(onSignOut);
  const lastLocalRef = useRef(0);

  useEffect(() => {
    signOutRef.current = onSignOut;
  }, [onSignOut]);

  useEffect(() => {
    let lastWrite = 0;
    const record = () => {
      const now = Date.now();
      lastLocalRef.current = now;
      if (now - lastWrite < WRITE_INTERVAL_MS) return;
      lastWrite = now;
      try {
        window.localStorage.setItem(ACTIVITY_KEY, String(now));
      } catch {
        // Private mode or full storage: this tab still tracks its own input.
      }
    };
    record();
    for (const name of ACTIVITY_EVENTS) window.addEventListener(name, record, { capture: true, passive: true });
    return () => {
      for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, record, { capture: true });
    };
  }, []);

  useEffect(() => {
    if (!onEmsPage) return;
    lastLocalRef.current = Date.now();
    const check = () => {
      const last = Math.max(lastLocalRef.current, sharedLastActivity());
      if (Date.now() - last >= EMS_IDLE_MS) signOutRef.current();
    };
    const timer = window.setInterval(check, CHECK_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [onEmsPage]);
}
