import type { FC } from "react";
import type { EmsFieldContext } from "../ems/EmsFields";

interface Props {
  context: EmsFieldContext;
  reportId: string;
}

/** Slot under the ePCR Restock list, Lane C: post the chart's supplies to unit stock. Renders nothing until C3 fills it. */
export const SupplyRestockSlot: FC<Props> = () => null;
