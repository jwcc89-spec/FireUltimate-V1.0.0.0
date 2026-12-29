import { BeingBuiltPage } from "../../components/BeingBuiltPage";
import "./otCalloutRespond.css";

/** Sprint page, Lane A. Opened from the link in an OT text; it has no menu item. */
export function OtCalloutRespondPage({ calloutId }: { calloutId: string }) {
  return (
    <div data-callout-id={calloutId}>
      <BeingBuiltPage title="Overtime Offer" />
    </div>
  );
}
