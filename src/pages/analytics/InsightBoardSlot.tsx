import type { ReactNode } from "react";

interface Props {
  menuPath: string;
  fallback: ReactNode;
}

/** Slot on every main menu page, Lane C: the Insight Board assigned to `menuPath`. Shows the usual cards until C5 fills it. */
export function InsightBoardSlot({ fallback }: Props) {
  return <>{fallback}</>;
}
