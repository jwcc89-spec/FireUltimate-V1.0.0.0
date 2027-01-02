import { useState } from "react";
import { NarrativeBuilderAdminPage } from "../NarrativeBuilderAdminPage";
import { useTabParam } from "../../useTabParam";
import { useMyPermissions } from "../../useMyPermissions";
import { isAdminOrHigher } from "../../roleHierarchy";
import { NerisRequiredFieldsAdminPage } from "./NerisRequiredFieldsAdminPage";
import { NerisEditFieldsAdminPanel } from "./NerisEditFieldsAdminPanel";
import { NerisCustomFieldsAdminPanel } from "./NerisCustomFieldsAdminPanel";
import { NerisConfigurationPanel } from "./NerisConfigurationPanel";
import { NerisFireRecoverySettingsPanel } from "./NerisFireRecoverySettingsPanel";
import "./nerisSettingsHub.css";

type Tab =
  | "required-fields"
  | "edit-fields"
  | "custom-fields"
  | "narrative-builder"
  | "configuration"
  | "fire-recovery";

const TABS: { id: Tab; label: string }[] = [
  { id: "required-fields", label: "Required Fields" },
  { id: "edit-fields", label: "Edit Fields" },
  { id: "custom-fields", label: "Custom fields" },
  { id: "narrative-builder", label: "Narrative Builder" },
  { id: "configuration", label: "NERIS configuration" },
  { id: "fire-recovery", label: "Fire Recovery" },
];

function sessionRole(): string {
  try {
    const raw = window.localStorage.getItem("fire-ultimate-session");
    if (!raw) return "";
    const parsed = JSON.parse(raw) as { role?: string };
    return String(parsed.role ?? "");
  } catch {
    return "";
  }
}

/** Reporting > NERIS Settings and Admin Functions > NERIS Reporting. Admin only. */
export function NerisSettingsHubPage() {
  const grants = useMyPermissions();
  const canManage = isAdminOrHigher(sessionRole()) || grants?.["neris.settings"] === true;
  const [tab, setTab] = useState<Tab>("required-fields");
  useTabParam(TABS.map((entry) => entry.id), setTab);

  if (!canManage && grants !== null) {
    return (
      <section className="page-section">
        <header className="page-header">
          <h1>NERIS Settings</h1>
        </header>
        <p className="field-hint">NERIS Settings is for department admins.</p>
      </section>
    );
  }

  return (
    <section className="page-section neris-settings-hub">
      <header className="page-header">
        <div>
          <h1>NERIS Settings</h1>
          <p>Required fields, Edit Fields, custom fields, Narrative Builder, NERIS configuration, and Fire Recovery. A save here is the same save as the other NERIS setting screens.</p>
        </div>
      </header>
      <nav className="department-editor-toolbar-actions maintenance-tabs" aria-label="NERIS settings">
        {TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            className={tab === entry.id ? "is-active" : ""}
            onClick={() => setTab(entry.id)}
          >
            {entry.label}
          </button>
        ))}
      </nav>
      {tab === "required-fields" ? <NerisRequiredFieldsAdminPage /> : null}
      {tab === "edit-fields" ? <NerisEditFieldsAdminPanel /> : null}
      {tab === "custom-fields" ? <NerisCustomFieldsAdminPanel /> : null}
      {tab === "narrative-builder" ? <NarrativeBuilderAdminPage /> : null}
      {tab === "configuration" ? <NerisConfigurationPanel /> : null}
      {tab === "fire-recovery" ? <NerisFireRecoverySettingsPanel /> : null}
    </section>
  );
}
