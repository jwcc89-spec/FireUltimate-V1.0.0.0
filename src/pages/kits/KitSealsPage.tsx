import { useMyPermissions } from "../../useMyPermissions";
import { KitSealsTab } from "./KitSealTabs";
import "./kitSeals.css";

/** E-Checks > Kit Seals: Open and Reseal lives here. Assets > Kits keeps a read-only seal history. */
export function KitSealsPage() {
  const grants = useMyPermissions();
  const canReseal = grants?.["inventory.complete"] === true;
  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Kit Seals</h1>
          <p>Open and reseal sealed kits. Assets &gt; Kits keeps the kit details and a read-only seal history.</p>
        </div>
      </header>
      <KitSealsTab canReseal={canReseal} resealHere />
    </section>
  );
}
