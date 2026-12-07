import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

/**
 * Opens the tab named in `?tab=` when the page loads and each time a link (for example a settings
 * gear) points at it again. Tabs not in `tabIds` are ignored, so pass only the tabs this person may see.
 */
export function useTabParam<T extends string>(tabIds: readonly T[], setTab: (tab: T) => void) {
  const location = useLocation();
  const setTabRef = useRef(setTab);
  useEffect(() => {
    setTabRef.current = setTab;
  });
  const allowed = tabIds.join(",");
  useEffect(() => {
    const tab = new URLSearchParams(location.search).get("tab");
    if (tab && allowed.split(",").includes(tab)) setTabRef.current(tab as T);
  }, [location.key, location.search, allowed]);
}
