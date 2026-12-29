import { type CSSProperties, type RefObject, useLayoutEffect, useState } from "react";

const GAP = 4;
const MARGIN = 12;
const MAX_HEIGHT = 480;
/** Below this much room the panel opens above the field when there is more space there. */
const COMFORTABLE_HEIGHT = 280;
/** Below this much room on both sides the panel covers part of the field instead of leaving the window. */
const MIN_HEIGHT = 200;

export type PanelRect = Pick<DOMRect, "top" | "bottom" | "left" | "width">;

/** Fixed position for a dropdown panel. The whole panel always fits inside the window; its list scrolls. */
export function portalPanelStyle(
  rect: PanelRect,
  minWidth: number,
  viewport: { width: number; height: number },
): CSSProperties {
  const width = Math.min(Math.max(rect.width, minWidth), viewport.width - MARGIN * 2);
  const left = Math.max(MARGIN, Math.min(rect.left, viewport.width - width - MARGIN));
  const base: CSSProperties = {
    position: "fixed",
    left,
    width,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    zIndex: 100000,
  };
  const below = viewport.height - rect.bottom - GAP - MARGIN;
  const above = rect.top - GAP - MARGIN;
  const openAbove = below < COMFORTABLE_HEIGHT && above > below;
  const room = openAbove ? above : below;
  if (room < MIN_HEIGHT) {
    const height = Math.min(MIN_HEIGHT, viewport.height - MARGIN * 2);
    const top = Math.max(MARGIN, Math.min(rect.bottom + GAP, viewport.height - MARGIN - height));
    return { ...base, top, bottom: "auto", maxHeight: `${height}px` };
  }
  const maxHeight = `${Math.min(MAX_HEIGHT, room)}px`;
  return openAbove
    ? { ...base, top: "auto", bottom: viewport.height - rect.top + GAP, maxHeight }
    : { ...base, top: rect.bottom + GAP, bottom: "auto", maxHeight };
}

/** Keeps an open portal panel beside its field while the page scrolls or resizes; closes it once the field is off screen. */
export function usePortalPanelStyle({
  active,
  minWidth,
  triggerRef,
  panelRef,
  setIsOpen,
}: {
  active: boolean;
  minWidth: number;
  triggerRef: RefObject<HTMLElement | null>;
  panelRef: RefObject<HTMLElement | null>;
  setIsOpen: (open: boolean) => void;
}): CSSProperties {
  const [style, setStyle] = useState<CSSProperties>({});
  useLayoutEffect(() => {
    if (!active) return;
    const place = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        setIsOpen(false);
        return;
      }
      setStyle(portalPanelStyle(rect, minWidth, { width: window.innerWidth, height: window.innerHeight }));
    };
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && panelRef.current?.contains(event.target)) return;
      place();
    };
    place();
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
    };
  }, [active, minWidth, triggerRef, panelRef, setIsOpen]);
  return style;
}
