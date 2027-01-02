import { useCallback, useEffect, useMemo, useState } from "react";
import { getCustomFields, type CustomFieldDefinition } from "../../api/customFields";
import { emptyNerisFieldLayout, getNerisFieldLayout, type NerisFieldLayout } from "../../api/nerisFieldLayout";
import { NERIS_FORM_SECTIONS, type NerisSectionId } from "../../nerisMetadata";
import { NerisCustomFieldsCard } from "../NerisCustomFieldsCard";
import { NerisAddDepartmentFieldDialog, NerisFieldSettingsDialog } from "./NerisEditFields";
import type { NerisCustomPlacement } from "./nerisCustomPlacements";

/** Department fields placed on NERIS reports. Answers are entered on the report, not here. */
export function NerisCustomFieldsAdminPanel() {
  const [definitions, setDefinitions] = useState<CustomFieldDefinition[]>([]);
  const [layout, setLayout] = useState<NerisFieldLayout>(emptyNerisFieldLayout());
  const [sectionId, setSectionId] = useState<NerisSectionId>("core");
  const [editing, setEditing] = useState<NerisCustomPlacement | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setDefinitions(await getCustomFields());
  }, []);

  useEffect(() => {
    let cancelled = false;
    void getCustomFields()
      .then((next) => {
        if (!cancelled) setDefinitions(next);
      })
      .catch(() => {
        if (!cancelled) setError("Could not load department fields.");
      });
    void getNerisFieldLayout()
      .then((next) => {
        if (!cancelled) setLayout({ ...emptyNerisFieldLayout(), ...next });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const placements = useMemo(
    () =>
      definitions.flatMap((definition) =>
        definition.placements
          .filter((placement) => placement.module === "neris")
          .map((placement) => ({ definition, placement })),
      ),
    [definitions],
  );
  const sections = NERIS_FORM_SECTIONS.filter((section) => section.id !== "admin");
  const sectionLabel = Object.fromEntries(NERIS_FORM_SECTIONS.map((section) => [section.id, section.label]));

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Custom fields</h1>
          <p>Department fields on the NERIS report. Crews fill the answers on each report. These answers stay in the department and do not go to NERIS.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="primary-button compact-button" onClick={() => setAdding(true)}>
            Add department field
          </button>
        </div>
      </header>
      {error ? <p className="field-error">{error}</p> : null}
      <nav className="department-editor-toolbar-actions maintenance-tabs" aria-label="NERIS report sections">
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            className={section.id === sectionId ? "is-active" : ""}
            onClick={() => setSectionId(section.id)}
          >
            {section.label}
          </button>
        ))}
      </nav>
      <article className="panel">
        {placements.filter((entry) => entry.placement.sectionId === sectionId).length === 0 ? (
          <p className="field-hint">No department fields on this section yet.</p>
        ) : (
          <ul className="neris-settings-custom-list">
            {placements
              .filter((entry) => entry.placement.sectionId === sectionId)
              .map((entry) => (
                <li key={entry.placement.id}>
                  <button type="button" className="ems-edit-row" onClick={() => setEditing(entry)}>
                    <span className="ems-edit-row-label">
                      {entry.placement.label || entry.definition.label}
                    </span>
                    <span className="ems-edit-row-tags">
                      <span className="ems-edit-tag">{sectionLabel[entry.placement.sectionId] ?? entry.placement.sectionId}</span>
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        )}
        <NerisCustomFieldsCard
          incidentId=""
          sectionId={sectionId}
          canEdit={false}
          definitions={definitions}
        />
      </article>
      {editing ? (
        <NerisFieldSettingsDialog
          field={{
            id: editing.definition.chartKey,
            label: editing.placement.label || editing.definition.label,
          }}
          layout={layout}
          custom={editing}
          onSaveLayout={async () => undefined}
          onCustomChanged={refresh}
          onCancel={() => setEditing(null)}
        />
      ) : null}
      {adding ? (
        <NerisAddDepartmentFieldDialog
          sectionId={sectionId}
          groupId=""
          definitions={definitions}
          onDone={async () => {
            await refresh();
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
        />
      ) : null}
    </section>
  );
}
