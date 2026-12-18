import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import type { EmsPayload } from "../api/ems";
import {
  deleteCustomFieldPlacement,
  getCustomFieldValues,
  getCustomFields,
  saveCustomFieldValues,
  type CustomFieldDefinition,
  type CustomFieldValue,
} from "../api/customFields";
import { customFieldDef } from "../ems/emsLayout";
import { useModuleLookups } from "../moduleLookups";
import { AddCustomFieldDialog } from "./ems/EmsEditFields";
import { EmsField, type EmsFieldContext } from "./ems/EmsFields";
import { errorText } from "./maintenance/maintenanceUtils";

const SAVE_DELAY_MS = 1000;

/**
 * Department fields placed on one NERIS tab. Answers are stored per incident (shared with EMS charts on the call),
 * never in the NERIS draft or the NERIS export.
 */
export function NerisCustomFieldsCard({
  incidentId,
  sectionId,
  canEdit,
  canManage,
}: {
  incidentId: string;
  sectionId: string;
  canEdit: boolean;
  canManage: boolean;
}) {
  const lookups = useModuleLookups();
  const [definitions, setDefinitions] = useState<CustomFieldDefinition[]>([]);
  const [values, setValues] = useState<Record<string, CustomFieldValue>>({});
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState<"saved" | "pending" | "saving">("saved");
  const pending = useRef<Record<string, CustomFieldValue>>({});

  const loadDefinitions = useCallback(async () => {
    setDefinitions(await getCustomFields());
  }, []);

  useEffect(() => {
    let active = true;
    void getCustomFields()
      .then((next) => {
        if (active) setDefinitions(next);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!incidentId) return;
    void getCustomFieldValues(incidentId)
      .then(setValues)
      .catch(() => undefined);
  }, [incidentId]);

  const placed = useMemo(
    () =>
      definitions
        .flatMap((definition) =>
          definition.placements.filter((placement) => placement.module === "neris" && placement.sectionId === sectionId).map((placement) => ({ definition, placement })),
        )
        .sort((a, b) => a.placement.sortOrder - b.placement.sortOrder),
    [definitions, sectionId],
  );

  useEffect(() => {
    if (saveState !== "pending") return;
    const timer = window.setTimeout(() => {
      const batch = pending.current;
      pending.current = {};
      setSaveState("saving");
      void saveCustomFieldValues(incidentId, batch)
        .then(() => {
          setError("");
          setSaveState(Object.keys(pending.current).length ? "pending" : "saved");
        })
        .catch((saveError) => {
          pending.current = { ...batch, ...pending.current };
          setError(errorText(saveError, "Could not save the department fields."));
          setSaveState("saved");
        });
    }, SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [saveState, values, incidentId]);

  if (placed.length === 0 && !canManage) return null;

  const byKey = new Map(placed.map((entry) => [entry.definition.chartKey, entry.definition.id]));
  const payload: EmsPayload = Object.fromEntries(placed.map(({ definition }) => [definition.chartKey, values[definition.id] ?? ""]));
  const context: EmsFieldContext = {
    payload,
    disabled: !canEdit || !incidentId,
    lookups,
    lists: {},
    settings: null,
    patch: (changes) => {
      const next: Record<string, CustomFieldValue> = {};
      for (const [key, value] of Object.entries(changes)) {
        const id = byKey.get(key);
        if (id) next[id] = Array.isArray(value) ? value.map(String) : String(value ?? "");
      }
      pending.current = { ...pending.current, ...next };
      setValues((current) => ({ ...current, ...next }));
      setSaveState("pending");
    },
  };

  const remove = async (placementId: string, label: string) => {
    if (!window.confirm(`Remove ${label} from this NERIS tab? Saved answers stay with the incident.`)) return;
    try {
      await deleteCustomFieldPlacement(placementId);
      await loadDefinitions();
    } catch (removeError) {
      setError(errorText(removeError, "Could not remove the field."));
    }
  };

  return (
    <section className="ems-ehr-group neris-custom-fields">
      <div className="ems-ehr-group-head">
        <h3 className="ems-ehr-group-title">
          <SlidersHorizontal size={16} aria-hidden="true" /> Department Fields
        </h3>
        {saveState !== "saved" ? <span className="field-hint">{saveState === "saving" ? "Saving…" : "Unsaved changes…"}</span> : null}
        {canManage ? (
          <button type="button" className="secondary-button compact-button" onClick={() => setEditing((on) => !on)}>
            {editing ? "Done" : "Edit"}
          </button>
        ) : null}
      </div>
      <div className="ems-ehr-group-body">
        <p className="field-hint">Your department&apos;s own fields. They are not sent to NERIS. EMS charts on this call share the same answers.</p>
        {placed.length === 0 ? <p className="field-hint">No department fields on this tab yet.</p> : null}
        <div className="ems-ehr-fields">
          {placed.map((entry) => {
            const field = customFieldDef(entry);
            return editing ? (
              <div key={entry.placement.id} className="ems-edit-row">
                <span className="ems-edit-row-label">{field.label}</span>
                <span className="ems-edit-row-tags">
                  {entry.definition.placements.some((placement) => placement.module === "ems") ? <span className="ems-edit-tag">Also on EMS</span> : null}
                </span>
                <button type="button" className="link-button" aria-label={`Remove ${field.label}`} onClick={() => void remove(entry.placement.id, field.label ?? "")}>
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <EmsField key={entry.placement.id} field={field} context={context} agencyRequired={entry.placement.required} />
            );
          })}
        </div>
        {editing ? (
          <button type="button" className="secondary-button compact-button maintenance-icon-button ems-edit-add" onClick={() => setAdding(true)}>
            <Plus size={14} aria-hidden="true" /> Add department field
          </button>
        ) : null}
        {error ? <p className="field-error">{error}</p> : null}
      </div>
      {adding ? (
        <AddCustomFieldDialog
          module="neris"
          sectionId={sectionId}
          groupId=""
          definitions={definitions}
          allowLink={false}
          onDone={loadDefinitions}
          onCancel={() => setAdding(false)}
        />
      ) : null}
    </section>
  );
}
