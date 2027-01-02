import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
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
  const navigate = useNavigate();
  const location = useLocation();
  const fromAdmin = location.pathname.startsWith("/admin-functions");
  const grants = useMyPermissions();
  const canManage = isAdminOrHigher(sessionRole()) || grants?.["neris.settings"] === true;
  const [tab, setTab] = useState<Tab>("required-fields");
  useTabParam(TABS.map((entry) => entry.id), setTab);

  if (!canManage && grants !== null) {
    return (
      <section className="page-section">
        <p className="field-error">NERIS Settings is for department admins.</p>
      </section>
    );
  }

  return (
    <section className="page-section neris-settings-hub">
      <header className="page-header">
        <div>
          <button
            type="button"
            className="link-button maintenance-icon-button"
            onClick={() => navigate(fromAdmin ? "/admin-functions" : "/reporting/neris")}
          >
            <ChevronLeft size={14} aria-hidden="true" /> {fromAdmin ? "Admin Functions" : "NERIS"}
          </button>
          <h1 className="page-title-keep">{fromAdmin ? "NERIS Reporting" : "NERIS Settings"}</h1>
          <p>Required fields, Edit Fields, custom fields, Narrative Builder, NERIS configuration, and Fire Recovery.</p>
        </div>
      </header>
      <nav className="ems-settings-tabs" aria-label="NERIS settings">
        {TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            className={tab === entry.id ? "active" : ""}
            onClick={() => setTab(entry.id)}
          >
            {entry.label}
          </button>
        ))}
      </nav>
      <article className="panel neris-settings-panel">
        {tab === "required-fields" ? <NerisRequiredFieldsAdminPage /> : null}
        {tab === "edit-fields" ? <NerisEditFieldsAdminPanel /> : null}
        {tab === "custom-fields" ? <NerisCustomFieldsAdminPanel /> : null}
        {tab === "narrative-builder" ? <NarrativeBuilderAdminPage embedded /> : null}
        {tab === "configuration" ? <NerisConfigurationPanel /> : null}
        {tab === "fire-recovery" ? <NerisFireRecoverySettingsPanel /> : null}
      </article>
    </section>
  );
}
