import { useState } from "react";
import { SUBMENU_PLACEHOLDER_NOTES, type NavSubmenu } from "./appData";
import { AdminSideLayout } from "./components/AdminSideLayout";

interface SubmenuPlaceholderPageProps {
  submenu: NavSubmenu;
}

const PLACEHOLDER_SECTIONS = [
  { id: "status", label: "Module Status" },
  { id: "steps", label: "Next Build Steps" },
];

export function SubmenuPlaceholderPage({ submenu }: SubmenuPlaceholderPageProps) {
  const [section, setSection] = useState("status");
  const statusPanel = (
    <article className="panel">
      <div className="panel-header">
        <h2>Module Status</h2>
      </div>
      <p className="panel-description">
        {submenu.isBuilt
          ? "This submenu includes an initial UI implementation."
          : "This submenu route is connected with a scaffold placeholder and is ready for detailed build-out."}
      </p>
    </article>
  );
  const stepsPanel = (
    <article className="panel">
      <div className="panel-header">
        <h2>Next Build Steps</h2>
      </div>
      <ul className="activity-list">
        {SUBMENU_PLACEHOLDER_NOTES.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </article>
  );

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>{submenu.label}</h1>
          <p>{submenu.summary}</p>
        </div>
      </header>

      {submenu.path.startsWith("/admin-functions/") ? (
        <AdminSideLayout
          title={submenu.label}
          subtitle="Not built yet"
          navLabel={`${submenu.label} navigation`}
          items={PLACEHOLDER_SECTIONS}
          activeId={section}
          onSelect={setSection}
        >
          {section === "status" ? statusPanel : stepsPanel}
        </AdminSideLayout>
      ) : (
        <section className="panel-grid two-column">
          {statusPanel}
          {stepsPanel}
        </section>
      )}
    </section>
  );
}
