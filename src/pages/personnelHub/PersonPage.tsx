import { BeingBuiltPage } from "../../components/BeingBuiltPage";
import "./personnelHub.css";

/** Sprint page, Lane A. Opened from Personnel Management > Users. */
export function PersonPage({ userId }: { userId: string }) {
  return (
    <div data-user-id={userId}>
      <BeingBuiltPage title="Person" />
    </div>
  );
}
