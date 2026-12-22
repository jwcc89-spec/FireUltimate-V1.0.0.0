import { useEffect, useMemo, useRef, useState } from "react";
import type { EmsPayload } from "../api/ems";
import {
  getCustomFieldValues,
  getCustomFields,
  requiredWhenMet,
  saveCustomFieldValues,
  type CustomFieldDefinition,
  type CustomFieldValue,
} from "../api/customFields";
import { customFieldDef } from "../ems/emsLayout";
import { useModuleLookups } from "../moduleLookups";
import { EmsField, type EmsFieldContext } from "./ems/EmsFields";
import { errorText } from "./maintenance/maintenanceUtils";
import { placementsForNerisGroup } from "./neris/nerisCustomPlacements";

const SAVE_DELAY_MS = 1000;

/**
 * Department fields placed on one NERIS tab/group (crew view).
 * Admin changes use Edit Fields at the top of the report (same pattern as EMS).
 * Answers are stored per incident and never go into the NERIS draft or export.
 */
export function NerisCustomFieldsCard({
  incidentId,
  sectionId,
  groupId,
  canEdit,
  definitions: definitionsProp,
}: {
  incidentId: string;
  sectionId: string;
  /** When set, only placements for this group (empty string matches legacy empty groupId). */
  groupId?: string;
  canEdit: boolean;
  definitions?: CustomFieldDefinition[];
}) {
  const lookups = useModuleLookups();
  const [definitionsLocal, setDefinitionsLocal] = useState<CustomFieldDefinition[]>([]);
  const [values, setValues] = useState<Record<string, CustomFieldValue>>({});
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState<"saved" | "pending" | "saving">("saved");
  const pending = useRef<Record<string, CustomFieldValue>>({});
  const definitions = definitionsProp ?? definitionsLocal;

  useEffect(() => {
    if (definitionsProp) return;
    let active = true;
    void getCustomFields()
      .then((next) => {
        if (active) setDefinitionsLocal(next);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [definitionsProp]);

  useEffect(() => {
    if (!incidentId) return;
    void getCustomFieldValues(incidentId)
      .then(setValues)
      .catch(() => undefined);
  }, [incidentId]);

  const placed = useMemo(
    () => placementsForNerisGroup(definitions, sectionId, groupId ?? ""),
    [definitions, sectionId, groupId],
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

  if (placed.length === 0) return null;

  const byKey = new Map(placed.map((entry) => [entry.definition.chartKey, entry.definition.id]));
  const payload: EmsPayload = Object.fromEntries(
    placed.map(({ definition }) => [definition.chartKey, values[definition.id] ?? ""]),
  );
  const valueOf = (key: string) => {
    const raw = payload[key];
    if (Array.isArray(raw)) return raw.map(String);
    const text = String(raw ?? "").trim();
    return text ? [text] : [];
  };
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

  return (
    <div className="ems-ehr-fields neris-department-fields">
      {saveState !== "saved" ? (
        <p className="field-hint neris-department-fields-status">
          {saveState === "saving" ? "Saving department fields…" : "Unsaved department field changes…"}
        </p>
      ) : null}
      {placed.map((entry) => {
        const field = customFieldDef(entry);
        const half =
          field.kind === "text" ||
          field.kind === "number" ||
          field.kind === "date" ||
          field.kind === "time";
        const agencyRequired =
          entry.placement.required || requiredWhenMet(entry.placement.requiredWhen, valueOf);
        return (
          <EmsField
            key={entry.placement.id}
            field={{ ...field, half: half || field.half }}
            context={context}
            agencyRequired={agencyRequired}
          />
        );
      })}
      {error ? <p className="field-error">{error}</p> : null}
    </div>
  );
}
