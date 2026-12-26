import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  addEmsListItem,
  deleteEmsListItem,
  getAllEmsLists,
  getEmsSettings,
  saveEmsSettings,
  updateEmsListItem,
  type EmsAgencySettings,
  type EmsListItem,
  type EmsListItemInput,
  type EmsLists,
} from "../../api/ems";
import { getPersonnel, savePersonnelEms, type PersonnelDetails } from "../../api/personnel";
import { capabilityForUnitType, DEFAULT_ADMIN_ONLY_FIELDS, EMS_SECTIONS, fieldLabel, fieldOptions, isStateRequired } from "../../ems/emsForm";
import { normalizeZip5 } from "../../ems/residentServiceArea";
import { DOSE_UNIT_KEY, doseOf, formatDose, type MedDose } from "../../ems/medDose";
import { BillingSettingsPanel } from "./EmsBillingSettings";
import { WorkflowSettingsPanel } from "./EmsWorkflowSettings";
import { SubmissionSettingsPanel } from "./EmsSubmissionSettings";
import { restockOf, type RestockEntry } from "../../ems/restock";
import { useModuleLookups } from "../../moduleLookups";
import { getNerisValueOptions } from "../../nerisMetadata";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import { ILLINOIS_EMS_SYSTEMS } from "../../ems/illinoisEmsSystems";
import { useMyPermissions } from "../../useMyPermissions";
import { EmsDemEditor } from "./EmsDemEditor";
import { QmSettingsPanel } from "./QmSettingsPanel";
import { facilityImporter, personnelImporter, stationImporter, vehicleImporter } from "../../ems/demImport";
import { EditDialog } from "../maintenance/MaintenanceSetupTabs";
import { errorText } from "../maintenance/maintenanceUtils";

function ResidentZipAdd({ existing, onAdd }: { existing: string[]; onAdd: (zip: string) => void }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const zip = normalizeZip5(draft);
    if (!zip || existing.includes(zip)) {
      setDraft("");
      return;
    }
    onAdd(zip);
    setDraft("");
  };
  return (
    <div className="qm-chip-editor-add">
      <input
        value={draft}
        maxLength={10}
        inputMode="numeric"
        placeholder="Add ZIP (for example 60901)"
        aria-label="Add resident ZIP code"
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            add();
          }
        }}
      />
      <button type="button" className="secondary-button compact-button" disabled={!normalizeZip5(draft)} onClick={add}>
        <Plus size={14} aria-hidden="true" /> Add
      </button>
    </div>
  );
}

/** Red until the field holds a value the state file accepts, then green (same dot as the chart). */
function RequiredDot({ done }: { done: boolean }) {
  return <span className={`ems-required${done ? " done" : ""}`} aria-label={done ? "required, filled in" : "required, missing or not valid"} />;
}

type Tab = "agency" | "demographics" | "units" | "agencies" | "crew" | "lists" | "fields" | "workflows" | "qm" | "billing" | "submission";

const TABS: { id: Tab; label: string }[] = [
  { id: "agency", label: "Agency" },
  { id: "demographics", label: "Demographics" },
  { id: "units", label: "Units" },
  { id: "agencies", label: "Other Agencies" },
  { id: "crew", label: "Crew Roster" },
  { id: "lists", label: "Pick Lists" },
  { id: "fields", label: "Fields" },
  { id: "workflows", label: "Workflows" },
  { id: "qm", label: "Quality Management" },
  { id: "billing", label: "Billing" },
  { id: "submission", label: "State Submission" },
];

const LIST_NAMES: { key: string; label: string }[] = [
  { key: "medications", label: "Medications" },
  { key: "procedures", label: "Procedures" },
  { key: "destinations", label: "Destinations" },
];
const LEVELS = ["EMR", "BLS", "ILS", "ALS"];
const EMS_SYSTEM_OPTIONS = ILLINOIS_EMS_SYSTEMS.map((system) => ({ value: system.code, label: `${system.name} — ${system.city} (${system.code})` }));
const PROCEDURE_GROUPS = ["Airway", "Cardiac", "Vascular", "Assessment", "Trauma", "Other"];
/** IDPH rule 15 for eResponse.13: 2 digits, NT, or agency number + 2 digits / NT (optional hyphen). */
const IL_VEHICLE_NUMBER = /^([0-9]{4}-?)?([0-9]{2}|[Nn][Tt])$/;

type DestinationPlaceKey = "address" | "city" | "state" | "zip" | "county";
/** Filled into the chart (eDisposition.03 to .07) when the crew picks this destination. Codes are NEMSIS FIPS codes. */
const DESTINATION_PLACE_FIELDS: [DestinationPlaceKey, string, string][] = [
  ["address", "Street Address", "350 N Wall St"],
  ["city", "City", "Kankakee"],
  ["state", "State (FIPS code)", "17 = Illinois"],
  ["zip", "ZIP", "60901"],
  ["county", "County (FIPS code)", "17091 = Kankakee"],
];

function ListItemDialog({
  listKey,
  item,
  onClose,
  onSaved,
}: {
  listKey: string;
  item: EmsListItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [label, setLabel] = useState(item?.label ?? "");
  const [code, setCode] = useState(item?.code ?? "");
  const [levels, setLevels] = useState<string[]>(item?.levels ?? ["ALS"]);
  const [group, setGroup] = useState(String(item?.details.group ?? (listKey === "procedures" ? "Other" : "")));
  const [routes, setRoutes] = useState<Record<string, string>>((item?.details.routes as Record<string, string> | undefined) ?? {});
  const [sortOrder, setSortOrder] = useState(String(item?.sortOrder ?? 500));
  const [dose, setDose] = useState<MedDose>(() => (item ? doseOf(item) : {}));
  const [restock, setRestock] = useState<{ name: string; qty: string }[]>(() => restockOf(item ?? undefined).map((entry) => ({ name: entry.name, qty: String(entry.qty) })));
  const [place, setPlace] = useState<Record<DestinationPlaceKey, string>>(() =>
    Object.fromEntries(DESTINATION_PLACE_FIELDS.map(([key]) => [key, String(item?.details[key] ?? (key === "state" ? "17" : ""))])) as Record<DestinationPlaceKey, string>,
  );
  const setDosePart = (key: keyof MedDose, value: string) => setDose((current) => ({ ...current, [key]: value }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    setSaving(true);
    setError("");
    const input: Partial<EmsListItemInput> = {
      label,
      code,
      levels,
      details: {
        ...(group ? { group } : {}),
        ...(listKey === "medications" ? { routes, dose } : {}),
        ...(listKey === "destinations" && item?.details.type ? { type: String(item.details.type) } : {}),
        ...(listKey === "destinations" ? Object.fromEntries(Object.entries(place).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value)) : {}),
        ...(listKey !== "destinations" ? { restock: restock.map((entry) => ({ name: entry.name.trim(), qty: Number(entry.qty) || 1 })).filter((entry) => entry.name) } : {}),
      },
      sortOrder: Number(sortOrder) || 0,
    };
    try {
      if (item) await updateEmsListItem(item.id, input);
      else await addEmsListItem({ ...input, listKey });
      onSaved();
    } catch (saveError) {
      setError(errorText(saveError, "Could not save the item."));
      setSaving(false);
    }
  };

  return (
    <EditDialog title={item ? `Edit ${item.label}` : "Add Item"} error={error} saving={saving} onSave={() => void save()} onCancel={onClose}>
      <label className="property-form-wide">
        Name
        <input type="text" value={label} maxLength={200} onChange={(event) => setLabel(event.target.value)} />
      </label>
      <label>
        {listKey === "medications" ? "RxNorm Code" : listKey === "procedures" ? "SNOMED Code" : "IDPH Facility Code"}
        <input type="text" value={code} maxLength={60} onChange={(event) => setCode(event.target.value)} />
      </label>
      <label>
        Sort Order
        <input type="number" min={0} max={9999} value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} />
      </label>
      {listKey !== "destinations" ? (
        <fieldset className="property-form-wide ems-level-checks">
          <legend>Levels allowed</legend>
          {LEVELS.map((level) => (
            <label key={level}>
              <input
                type="checkbox"
                checked={levels.includes(level)}
                onChange={(event) => setLevels((current) => (event.target.checked ? [...current, level] : current.filter((entry) => entry !== level)))}
              />
              {level}
            </label>
          ))}
        </fieldset>
      ) : null}
      {listKey === "destinations"
        ? DESTINATION_PLACE_FIELDS.map(([key, labelText, hint]) => (
            <label key={key} className={key === "address" ? "property-form-wide" : undefined}>
              {labelText}
              <input type="text" value={place[key]} maxLength={200} placeholder={hint} onChange={(event) => setPlace((current) => ({ ...current, [key]: event.target.value }))} />
            </label>
          ))
        : null}
      {listKey === "procedures" ? (
        <label className="property-form-wide">
          Group (Flowchart button)
          <select value={group} onChange={(event) => setGroup(event.target.value)}>
            {PROCEDURE_GROUPS.map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {listKey === "medications"
        ? levels.map((level) => (
            <label key={level} className="property-form-wide">
              {level} dose and route (protocol)
              <input
                type="text"
                maxLength={200}
                value={routes[level] ?? ""}
                placeholder="For example 1 mcg/kg IV/IN"
                onChange={(event) => setRoutes((current) => ({ ...current, [level]: event.target.value }))}
              />
            </label>
          ))
        : null}
      {listKey === "medications" ? (
        <fieldset className="property-form-wide ems-dose-fields">
          <legend>Default dose (adult)</legend>
          <p className="field-hint">
            Filled in when a crew adds this medication. A dose outside the low/high range shows in red. Leave the amount blank for weight-based or
            flow-based medications.
          </p>
          <label>
            Amount
            <input type="number" min={0} step="any" value={dose.amount ?? ""} onChange={(event) => setDosePart("amount", event.target.value)} />
          </label>
          <label>
            Unit
            <select value={dose.unit ?? ""} onChange={(event) => setDosePart("unit", event.target.value)}>
              <option value="">—</option>
              {fieldOptions({ key: DOSE_UNIT_KEY }).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Low (single dose)
            <input type="number" min={0} step="any" value={dose.min ?? ""} onChange={(event) => setDosePart("min", event.target.value)} />
          </label>
          <label>
            High (single dose)
            <input type="number" min={0} step="any" value={dose.max ?? ""} onChange={(event) => setDosePart("max", event.target.value)} />
          </label>
          <label className="property-form-wide">
            Protocol note
            <input type="text" maxLength={300} value={dose.note ?? ""} onChange={(event) => setDosePart("note", event.target.value)} />
          </label>
        </fieldset>
      ) : null}
      {listKey !== "destinations" ? (
        <fieldset className="property-form-wide ems-restock-editor">
          <legend>Restock items</legend>
          <p className="field-hint">Each time a crew charts this, these supplies are added to the chart&apos;s Review &gt; Restock list. Nothing goes to billing.</p>
          {restock.map((entry, index) => (
            <div key={index} className="ems-restock-row">
              <input
                type="text"
                maxLength={80}
                aria-label="Supply name"
                placeholder="Supply name"
                value={entry.name}
                onChange={(event) => setRestock((current) => current.map((row, at) => (at === index ? { ...row, name: event.target.value } : row)))}
              />
              <input
                type="number"
                min={1}
                max={99}
                aria-label="Quantity"
                value={entry.qty}
                onChange={(event) => setRestock((current) => current.map((row, at) => (at === index ? { ...row, qty: event.target.value } : row)))}
              />
              <button type="button" className="ems-icon-button" aria-label={`Remove ${entry.name || "supply"}`} onClick={() => setRestock((current) => current.filter((_, at) => at !== index))}>
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="secondary-button compact-button maintenance-icon-button"
            disabled={restock.length >= 20}
            onClick={() => setRestock((current) => [...current, { name: "", qty: "1" }])}
          >
            <Plus size={14} aria-hidden="true" /> Add supply
          </button>
        </fieldset>
      ) : null}
    </EditDialog>
  );
}

const restockText = (entries: RestockEntry[]) => entries.map((entry) => `${entry.qty} ${entry.name}`).join(", ");

function PickLists({ defaultDoses, onDefaultDoses }: { defaultDoses: boolean; onDefaultDoses: (on: boolean) => void }) {
  const [lists, setLists] = useState<EmsLists>({});
  const [listKey, setListKey] = useState("medications");
  const [editing, setEditing] = useState<EmsListItem | "new" | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");

  const load = useCallback(() => {
    void getAllEmsLists()
      .then(setLists)
      .catch((loadError) => setError(errorText(loadError, "Could not load the lists.")));
  }, []);
  useEffect(() => load(), [load]);

  const items = (lists[listKey] ?? []).filter((item) => item.label.toLowerCase().includes(filter.trim().toLowerCase()));
  const run = async (action: () => Promise<unknown>) => {
    setError("");
    try {
      await action();
      load();
    } catch (actionError) {
      setError(errorText(actionError, "Could not change the list."));
    }
  };

  return (
    <div className="ems-settings-panel">
      <div className="ems-settings-toolbar">
        <div className="neris-single-choice-row">
          {LIST_NAMES.map((entry) => (
            <button key={entry.key} type="button" className={`neris-single-choice-button${listKey === entry.key ? " selected" : ""}`} onClick={() => setListKey(entry.key)}>
              {entry.label} ({(lists[entry.key] ?? []).length})
            </button>
          ))}
        </div>
        <input type="search" placeholder="Search" value={filter} onChange={(event) => setFilter(event.target.value)} />
        <button type="button" className="primary-button compact-button maintenance-icon-button" onClick={() => setEditing("new")}>
          <Plus size={14} aria-hidden="true" /> Add Item
        </button>
      </div>
      {error ? <p className="field-error">{error}</p> : null}
      <p className="field-hint">Turned-off items stay on old charts but no longer show as tiles. Removing a Region VII item keeps it off this department's list.</p>
      {listKey === "medications" ? (
        <label className="ems-dose-confirm">
          <input type="checkbox" checked={defaultDoses} onChange={(event) => onDefaultDoses(event.target.checked)} />
          Fill the default dose on the chart (the crew must tick Confirm dose before Lock)
        </label>
      ) : null}
      <table className="ems-settings-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Code</th>
            {listKey !== "destinations" ? <th>Levels</th> : null}
            {listKey === "procedures" ? <th>Group</th> : null}
            {listKey === "medications" ? <th>Default Dose</th> : null}
            {listKey !== "destinations" ? <th>Restock</th> : null}
            <th>Shown</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className={item.enabled ? "" : "off"}>
              <td>
                {item.label}
                {item.isSystem ? <small className="ems-settings-tag">Region VII</small> : null}
              </td>
              <td>{item.code || "—"}</td>
              {listKey !== "destinations" ? <td>{item.levels.join(", ") || "—"}</td> : null}
              {listKey === "procedures" ? <td>{String(item.details.group ?? "Other")}</td> : null}
              {listKey === "medications" ? <td title={doseOf(item).note}>{formatDose(doseOf(item))}</td> : null}
              {listKey !== "destinations" ? <td>{restockText(restockOf(item)) || "—"}</td> : null}
              <td>
                <input type="checkbox" aria-label={`Show ${item.label}`} checked={item.enabled} onChange={(event) => void run(() => updateEmsListItem(item.id, { enabled: event.target.checked }))} />
              </td>
              <td className="ems-settings-actions">
                <button type="button" className="ems-icon-button" aria-label={`Edit ${item.label}`} onClick={() => setEditing(item)}>
                  <Pencil size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="ems-icon-button"
                  aria-label={`Remove ${item.label}`}
                  onClick={() => window.confirm(`Remove ${item.label} from this list?`) && void run(() => deleteEmsListItem(item.id))}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {editing ? (
        <ListItemDialog
          key={editing === "new" ? "new" : editing.id}
          listKey={listKey}
          item={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      ) : null}
    </div>
  );
}

function HiddenFields({ settings, set }: { settings: EmsAgencySettings; set: (changes: Partial<EmsAgencySettings>) => void }) {
  const hidden = new Set(settings.hiddenFields);
  const adminOnlyList = settings.adminOnlyFields ?? DEFAULT_ADMIN_ONLY_FIELDS;
  const adminOnly = new Set(adminOnlyList);
  const toggle = (key: string, show: boolean) => set({ hiddenFields: show ? settings.hiddenFields.filter((entry) => entry !== key) : [...settings.hiddenFields, key] });
  const toggleAdmin = (key: string, on: boolean) => set({ adminOnlyFields: on ? [...adminOnlyList.filter((entry) => entry !== key), key] : adminOnlyList.filter((entry) => entry !== key) });
  return (
    <div className="ems-settings-panel">
      <p className="field-hint">Untick a field to hide it on every chart. Fields Illinois requires always show and can't be hidden. Hidden fields keep any value already saved.</p>
      <p className="field-hint">
        Tick <strong>Admin only</strong> for answers crews don't know (for example billing). Crews don't see those fields and they don't block Lock. Admins and anyone given
        &quot;See and fill admin-only ePCR fields&quot; in Groups &amp; Permissions see them and can fill them in, even after the chart is locked.
      </p>
      {EMS_SECTIONS.map((section) => {
        const groups = section.groups.filter((group) => (group.fields ?? []).length > 0);
        if (groups.length === 0) return null;
        return (
          <details key={section.id} className="ems-hidden-section">
            <summary>
              {section.label}
              <small>
                {groups.flatMap((group) => group.fields ?? []).filter((field) => hidden.has(field.key)).length} hidden ·{" "}
                {groups.flatMap((group) => group.fields ?? []).filter((field) => adminOnly.has(field.key)).length} admin only
              </small>
            </summary>
            {groups.map((group) => (
              <div key={group.id} className="ems-hidden-group">
                <h4>{group.label}</h4>
                {(group.fields ?? []).map((field) => {
                  const required = isStateRequired(field.key);
                  return (
                    <div key={field.key} className="ems-hidden-field">
                      <label className={required ? "required" : ""}>
                        <input type="checkbox" checked={required || !hidden.has(field.key)} disabled={required} onChange={(event) => toggle(field.key, event.target.checked)} />
                        {fieldLabel(field)}
                        {required ? <small>Required</small> : null}
                      </label>
                      {field.key.startsWith("custom.") ? null : (
                        <label className="ems-admin-only-toggle">
                          <input type="checkbox" checked={adminOnly.has(field.key)} onChange={(event) => toggleAdmin(field.key, event.target.checked)} />
                          Admin only
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </details>
        );
      })}
    </div>
  );
}

/** Reporting > EMS > EMS Settings. Saving needs ems.manage (checked by the server too). */
export function EmsSettingsPage() {
  const navigate = useNavigate();
  const grants = useMyPermissions();
  const [tab, setTab] = useState<Tab>("agency");
  const [settings, setSettings] = useState<EmsAgencySettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const fullYear = String(new Date().getFullYear());
  const reportYear = settings?.reportYearFormat === "yyyy" ? fullYear : fullYear.slice(-2);
  const capabilities = useMemo(() => fieldOptions({ key: "eResponse.07" }), []);
  const agencyServiceTypes = useMemo(() => fieldOptions({ key: "eScene.04" }), []);
  const crewLevels = useMemo(() => fieldOptions({ key: "eCrew.02" }), []);
  const lookups = useModuleLookups();
  const unitTypeLabels = useMemo(
    () => new Map(getNerisValueOptions("unit_type").map((option) => [option.value, option.label])),
    [],
  );
  const [members, setMembers] = useState<PersonnelDetails[]>([]);
  const [changedMemberIds, setChangedMemberIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    void getEmsSettings()
      .then((next) => setSettings({ ...next, hiddenFields: next.hiddenFields ?? [] }))
      .catch((loadError) => setError(errorText(loadError, "Could not load ePCR settings.")));
    void getPersonnel()
      .then(setMembers)
      .catch((loadError) => setError(errorText(loadError, "Could not load department members.")));
  }, []);

  const unitRows = useMemo(() => {
    const saved = settings?.units ?? [];
    const fromApparatus = lookups.apparatus.map((unit) => {
      const stored = saved.find((entry) => entry.unitId === unit.unitId);
      return {
        unitId: unit.unitId,
        unitType: unit.unitType,
        callSign: stored?.callSign ?? "",
        capability: stored?.capability ?? "",
        stateVehicleNumber: stored?.stateVehicleNumber ?? "",
        suggested: capabilityForUnitType(unit.unitType),
        removed: false,
      };
    });
    const known = new Set(lookups.apparatus.map((unit) => unit.unitId));
    const leftovers = saved
      .filter((entry) => entry.unitId && !known.has(entry.unitId))
      .map((entry) => ({ ...entry, stateVehicleNumber: entry.stateVehicleNumber ?? "", unitType: "", suggested: "", removed: true }));
    return [...fromApparatus, ...leftovers];
  }, [lookups.apparatus, settings?.units]);

  const [destinations, setDestinations] = useState<EmsListItem[]>([]);
  useEffect(() => {
    if (tab !== "demographics") return;
    void getAllEmsLists()
      .then((lists) => setDestinations(lists.destinations ?? []))
      .catch((loadError) => setError(errorText(loadError, "Could not load the destination list.")));
  }, [tab]);
  const demImporters = useMemo(
    () => ({
      dVehicle: vehicleImporter(lookups.apparatus, settings?.units ?? []),
      dLocation: stationImporter(lookups.stationRecords),
      dPersonnel: personnelImporter(members, { agencyState: settings?.agencyState ?? "" }),
      dFacility: facilityImporter(destinations),
    }),
    [lookups.apparatus, lookups.stationRecords, members, destinations, settings?.units, settings?.agencyState],
  );

  const changeUnit = (unitId: string, changes: { callSign?: string; capability?: string; stateVehicleNumber?: string }) => {
    if (!settings) return;
    const exists = settings.units.some((unit) => unit.unitId === unitId);
    set({
      units: exists
        ? settings.units.map((unit) => (unit.unitId === unitId ? { ...unit, ...changes } : unit))
        : [...settings.units, { unitId, callSign: "", capability: "", ...changes }],
    });
  };

  const changeMember = (userId: string, changes: Partial<PersonnelDetails>) => {
    setMembers((previous) => previous.map((member) => (member.userId === userId ? { ...member, ...changes } : member)));
    setChangedMemberIds((previous) => new Set(previous).add(userId));
    setDirty(true);
    setMessage("");
  };

  const set = (changes: Partial<EmsAgencySettings>) => {
    setSettings((previous) => (previous ? { ...previous, ...changes } : previous));
    setDirty(true);
    setMessage("");
  };

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    setError("");
    try {
      for (const member of members.filter((entry) => changedMemberIds.has(entry.userId))) {
        const saved = await savePersonnelEms(member.userId, {
          emsLevel: member.emsLevel ?? "",
          emsLicenseNumber: member.emsLicenseNumber ?? "",
          emsLicenseExpiresOn: member.emsLicenseExpiresOn ?? "",
        });
        setMembers((previous) => previous.map((entry) => (entry.userId === saved.userId ? saved : entry)));
        setChangedMemberIds((previous) => {
          const next = new Set(previous);
          next.delete(saved.userId);
          return next;
        });
      }
      setSettings(await saveEmsSettings(settings));
      setDirty(false);
      setMessage("Saved.");
    } catch (saveError) {
      setError(errorText(saveError, "Could not save ePCR settings."));
    } finally {
      setSaving(false);
    }
  };

  /** Pick Lists and Workflows save right away (along with any unsaved changes on the other tabs). */
  const saveNow = async (changes: Partial<EmsAgencySettings>, rethrow = false) => {
    if (!settings) return;
    setError("");
    try {
      setSettings(await saveEmsSettings({ ...settings, ...changes }));
      if (changedMemberIds.size === 0) setDirty(false);
      setMessage("Saved.");
    } catch (saveError) {
      if (rethrow) throw saveError;
      setError(errorText(saveError, "Could not save ePCR settings."));
    }
  };

  if (grants && grants["ems.manage"] !== true) {
    return (
      <section className="page-section">
        <p className="field-error">ePCR Settings needs the ePCR manage permission. Ask an administrator.</p>
      </section>
    );
  }

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <button type="button" className="link-button maintenance-icon-button" onClick={() => navigate("/reporting/ems")}>
            <ChevronLeft size={14} aria-hidden="true" /> ePCR
          </button>
          <h1 className="page-title-keep">ePCR Settings</h1>
          <p>Agency details, units, crew, pick lists and which optional fields show on charts.</p>
        </div>
        <div className="header-actions">
          {message ? <span className="field-hint">{message}</span> : null}
          {tab !== "lists" && tab !== "qm" && tab !== "billing" && tab !== "workflows" && tab !== "submission" ? (
            <button type="button" className="primary-button compact-button" disabled={!settings || saving || !dirty} onClick={() => void save()}>
              {saving ? "Saving…" : "Save Settings"}
            </button>
          ) : null}
        </div>
      </header>
      <nav className="ems-settings-tabs" aria-label="ePCR settings">
        {TABS.map((entry) => (
          <button key={entry.id} type="button" className={tab === entry.id ? "active" : ""} onClick={() => setTab(entry.id)}>
            {entry.label}
          </button>
        ))}
      </nav>
      {error ? <p className="field-error">{error}</p> : null}
      {!settings ? (
        <p className="field-hint">Loading…</p>
      ) : (
        <article className="panel">
          {tab === "agency" ? (
            <div className="ems-settings-panel ems-settings-form">
              <p className="ems-required-legend">
                <span className="ems-required" aria-hidden="true" /> Required for a valid NEMSIS or IDPH file
                <span className="ems-required done" aria-hidden="true" /> Filled in correctly
              </p>
              <label>
                <span className="ems-settings-required-label">
                  Agency Name (printed on charts)
                  <RequiredDot done={Boolean(settings.agencyName.trim())} />
                </span>
                <input type="text" value={settings.agencyName} maxLength={200} onChange={(event) => set({ agencyName: event.target.value })} />
              </label>
              <label>
                <span className="ems-settings-required-label">
                  IDPH Agency ID (dAgency.01)
                  <RequiredDot done={/^\d{4}$/.test(settings.agencyStateId.trim())} />
                </span>
                <input type="text" inputMode="numeric" value={settings.agencyStateId} maxLength={50} placeholder="4 digits, for example 1234" onChange={(event) => set({ agencyStateId: event.target.value })} />
              </label>
              <label>
                <span className="ems-settings-required-label">
                  Agency Number (dAgency.02)
                  <RequiredDot done={/^\d{4}$/.test(settings.agencyNumber.trim()) && settings.agencyNumber.trim() === settings.agencyStateId.trim()} />
                </span>
                <input type="text" inputMode="numeric" value={settings.agencyNumber} maxLength={50} placeholder="Same 4 digits as the IDPH Agency ID" onChange={(event) => set({ agencyNumber: event.target.value })} />
              </label>
              <label>
                <span className="ems-settings-required-label">
                  State
                  <RequiredDot done={/^[A-Z]{2}$/.test(settings.agencyState.trim())} />
                </span>
                <input type="text" value={settings.agencyState} maxLength={2} placeholder="2 letters, for example IL" onChange={(event) => set({ agencyState: event.target.value.toUpperCase() })} />
              </label>
              <label>
                <span className="ems-settings-required-label">
                  EMS System
                  <RequiredDot done={/^\d{4}$/.test(settings.emsSystemCode) && settings.emsSystemCode !== settings.agencyStateId.trim()} />
                </span>
                <NerisFlatSingleOptionSelect
                  inputId="ems-system"
                  value={settings.emsSystemCode}
                  options={EMS_SYSTEM_OPTIONS}
                  usePortal
                  allowClear
                  placeholder={settings.emsSystem && !settings.emsSystemCode ? `Pick one (saved text: ${settings.emsSystem})` : "Pick one, or type to search"}
                  searchPlaceholder="Type a name or number"
                  onChange={(code) => {
                    const system = ILLINOIS_EMS_SYSTEMS.find((entry) => entry.code === code);
                    set({ emsSystemCode: system?.code ?? "", emsSystem: system?.name ?? "" });
                  }}
                />
              </label>
              <div className="ems-report-number-format">
                <span>Report Number Format</span>
                <div className="ems-report-number-controls">
                  <label>
                    Year
                    <select value={settings.reportYearFormat} onChange={(event) => set({ reportYearFormat: event.target.value === "yyyy" ? "yyyy" : "yy" })}>
                      <option value="yy">{fullYear.slice(-2)} (yy)</option>
                      <option value="yyyy">{fullYear} (yyyy)</option>
                    </select>
                  </label>
                  <label>
                    Digits after the year
                    <select value={settings.reportNumberDigits} onChange={(event) => set({ reportNumberDigits: Number(event.target.value) })}>
                      {[3, 4, 5, 6, 7, 8, 9, 10].map((digits) => (
                        <option key={digits} value={digits}>
                          {digits} digits
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <small className="field-hint">
                  Example: <strong>{reportYear}-{"1".padStart(settings.reportNumberDigits, "0")}</strong> (the next report in a new year starts at 1 again)
                </small>
              </div>
              <p className="field-hint">The report number format applies to new ePCRs. A reviewer can change one ePCR's number on its Review tab.</p>
              <div className="ems-resident-zips">
                <span>Resident ZIP codes (billing)</span>
                <p className="field-hint">
                  When the patient home ZIP matches one of these, Patient Resides in Service Area (ePayment.08) is set to Resident. Other ZIPs are set to Not a
                  Resident. Billing can still change the answer. Leave the list empty to turn this off.
                </p>
                <div className="qm-chip-editor">
                  <div className="qm-chip-editor-list">
                    {(settings.residentZipCodes ?? []).length === 0 ? <span className="field-hint">None yet.</span> : null}
                    {(settings.residentZipCodes ?? []).map((zip) => (
                      <span key={zip} className="qm-chip-pill">
                        {zip}
                        <button
                          type="button"
                          aria-label={`Remove ZIP ${zip}`}
                          onClick={() => set({ residentZipCodes: (settings.residentZipCodes ?? []).filter((entry) => entry !== zip) })}
                        >
                          <X size={12} aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <ResidentZipAdd
                    existing={settings.residentZipCodes ?? []}
                    onAdd={(zip) => set({ residentZipCodes: [...(settings.residentZipCodes ?? []), zip] })}
                  />
                </div>
              </div>
            </div>
          ) : null}
          {tab === "units" ? (
            <div className="ems-settings-panel">
              <p className="field-hint">
                Units come from Admin Functions &gt; Setup/Configuration &gt; Department Apparatus. Set each unit&apos;s call sign and level of
                care here; to add or rename a unit, change it in Department Apparatus.
              </p>
              <p className="field-hint">
                IDPH Vehicle # is the unit number sent to IDPH (eResponse.13): 2 digits, NT for a non-transport unit, or the agency number plus 2
                digits{settings.agencyStateId ? ` (for example ${settings.agencyStateId}01)` : ""}. IDPH flags any other value.
              </p>
              <table className="ems-settings-table">
                <thead>
                  <tr>
                    <th>Unit</th>
                    <th>Type</th>
                    <th>Call Sign</th>
                    <th>IDPH Vehicle #</th>
                    <th>Level of Care</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {unitRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="field-hint">No apparatus yet. Add units in Department Apparatus first.</td>
                    </tr>
                  ) : null}
                  {unitRows.map((row) => (
                    <tr key={row.unitId}>
                      <td>
                        {row.unitId}
                        {row.removed ? <span className="ems-settings-tag">Not in Department Apparatus</span> : null}
                      </td>
                      <td>{unitTypeLabels.get(row.unitType) ?? (row.unitType || "—")}</td>
                      <td>
                        <input type="text" aria-label={`Call sign for ${row.unitId}`} value={row.callSign} maxLength={50} placeholder={row.unitId} onChange={(event) => changeUnit(row.unitId, { callSign: event.target.value })} />
                      </td>
                      <td>
                        <input
                          type="text"
                          aria-label={`IDPH vehicle number for ${row.unitId}`}
                          value={row.stateVehicleNumber}
                          maxLength={12}
                          placeholder="01 or NT"
                          onChange={(event) => changeUnit(row.unitId, { stateVehicleNumber: event.target.value.toUpperCase() })}
                        />
                        {row.stateVehicleNumber && !IL_VEHICLE_NUMBER.test(row.stateVehicleNumber) ? (
                          <small className="field-error">Use 2 digits, NT, or agency + 2 digits</small>
                        ) : null}
                      </td>
                      <td>
                        <select aria-label={`Level of care for ${row.unitId}`} value={row.capability} onChange={(event) => changeUnit(row.unitId, { capability: event.target.value })}>
                          <option value="">{row.suggested ? `From unit type (${capabilities.find((option) => option.value === row.suggested)?.label ?? row.suggested})` : "Pick one"}</option>
                          {capabilities.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        {row.removed ? (
                          <button type="button" className="ems-icon-button" aria-label={`Remove ${row.unitId}`} onClick={() => set({ units: settings.units.filter((unit) => unit.unitId !== row.unitId) })}>
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          {tab === "agencies" ? (
            <div className="ems-settings-panel">
              <p className="field-hint">
                Agencies that often respond with you (police, fire, other EMS). On a chart, the Other Agencies at Scene card lets the crew pick
                one from a drop-down, which fills the ID number and type of service. They can still type any agency that is not listed.
              </p>
              <table className="ems-settings-table">
                <thead>
                  <tr>
                    <th>Agency Name</th>
                    <th>Agency ID Number</th>
                    <th>Type of Service at Scene</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {(settings.otherAgencies ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="field-hint">No agencies yet. Add the ones your crews meet most often.</td>
                    </tr>
                  ) : null}
                  {(settings.otherAgencies ?? []).map((agency, index) => {
                    const change = (changes: Partial<typeof agency>) =>
                      set({ otherAgencies: (settings.otherAgencies ?? []).map((entry, at) => (at === index ? { ...entry, ...changes } : entry)) });
                    return (
                      <tr key={index}>
                        <td>
                          <input type="text" aria-label={`Agency name ${index + 1}`} value={agency.name} maxLength={200} onChange={(event) => change({ name: event.target.value })} />
                        </td>
                        <td>
                          <input type="text" aria-label={`Agency ID number ${index + 1}`} value={agency.agencyId} maxLength={50} onChange={(event) => change({ agencyId: event.target.value })} />
                        </td>
                        <td>
                          <select aria-label={`Type of service ${index + 1}`} value={agency.serviceType} onChange={(event) => change({ serviceType: event.target.value })}>
                            <option value="">Pick one</option>
                            {agencyServiceTypes.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="ems-icon-button"
                            aria-label={`Remove agency ${index + 1}`}
                            onClick={() => set({ otherAgencies: (settings.otherAgencies ?? []).filter((_, at) => at !== index) })}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <button
                type="button"
                className="secondary-button compact-button maintenance-icon-button"
                onClick={() => set({ otherAgencies: [...(settings.otherAgencies ?? []), { name: "", agencyId: "", serviceType: "" }] })}
              >
                <Plus size={14} aria-hidden="true" /> Add Agency
              </button>
              <p className="field-hint">Blank names are dropped when you save. Click Save Settings at the top when you are done.</p>
            </div>
          ) : null}
          {tab === "crew" ? (
            <div className="ems-settings-panel">
              <h3>Department members</h3>
              <p className="field-hint">
                Everyone with an account. Level, license and expiration are the same fields shown in Admin Functions &gt; Personnel Management, and
                the level fills in automatically when the member is added to a chart's crew.
              </p>
              <table className="ems-settings-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Level</th>
                    <th>State License</th>
                    <th>Expires</th>
                  </tr>
                </thead>
                <tbody>
                  {members.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="field-hint">No department members found.</td>
                    </tr>
                  ) : null}
                  {members.map((member) => (
                    <tr key={member.userId}>
                      <td>{member.fullName || member.username}</td>
                      <td>
                        <select aria-label={`Level for ${member.fullName}`} value={member.emsLevel ?? ""} onChange={(event) => changeMember(member.userId, { emsLevel: event.target.value })}>
                          <option value="">None</option>
                          {crewLevels.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input type="text" aria-label={`License for ${member.fullName}`} value={member.emsLicenseNumber ?? ""} maxLength={50} onChange={(event) => changeMember(member.userId, { emsLicenseNumber: event.target.value })} />
                      </td>
                      <td>
                        <input type="date" aria-label={`License expiration for ${member.fullName}`} value={member.emsLicenseExpiresOn ?? ""} onChange={(event) => changeMember(member.userId, { emsLicenseExpiresOn: event.target.value })} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h3>Other crew (no account)</h3>
              <p className="field-hint">Mutual aid, students and others without an account. License numbers are for the chart only; no passwords or secrets here.</p>
              <table className="ems-settings-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Level</th>
                    <th>IDPH License</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {settings.crew.map((member, index) => {
                    const change = (changes: Partial<typeof member>) => set({ crew: settings.crew.map((entry, at) => (at === index ? { ...entry, ...changes } : entry)) });
                    return (
                      <tr key={index}>
                        <td>
                          <input type="text" aria-label="Name" value={member.name} maxLength={200} onChange={(event) => change({ name: event.target.value })} />
                        </td>
                        <td>
                          <select aria-label="Level" value={member.level} onChange={(event) => change({ level: event.target.value })}>
                            <option value="">Pick one</option>
                            {crewLevels.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input type="text" aria-label="License" value={member.license} maxLength={50} onChange={(event) => change({ license: event.target.value })} />
                        </td>
                        <td>
                          <button type="button" className="ems-icon-button" aria-label="Remove crew member" onClick={() => set({ crew: settings.crew.filter((_, at) => at !== index) })}>
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <button type="button" className="secondary-button compact-button maintenance-icon-button" onClick={() => set({ crew: [...settings.crew, { name: "", level: "", license: "" }] })}>
                <Plus size={14} aria-hidden="true" /> Add Crew Member
              </button>
            </div>
          ) : null}
          {tab === "demographics" ? (
            <EmsDemEditor
              dirty={dirty || changedMemberIds.size > 0}
              importers={demImporters}
              dem={settings.dem ?? {}}
              locked={{ "dAgency.01": settings.agencyStateId, "dAgency.02": settings.agencyNumber, "dAgency.03": settings.agencyName }}
              onChange={(dem) => set({ dem })}
            />
          ) : null}
          {tab === "lists" ? <PickLists defaultDoses={settings.defaultDoses !== false} onDefaultDoses={(on) => void saveNow({ defaultDoses: on })} /> : null}
          {tab === "workflows" ? <WorkflowSettingsPanel workflows={settings.workflows ?? []} onSave={(workflows) => saveNow({ workflows }, true)} /> : null}
          {tab === "fields" ? <HiddenFields settings={settings} set={set} /> : null}
          {tab === "qm" ? <QmSettingsPanel /> : null}
          {tab === "billing" ? <BillingSettingsPanel /> : null}
          {tab === "submission" ? <SubmissionSettingsPanel setting={settings.submission} onSave={(submission) => saveNow({ submission }, true)} /> : null}
        </article>
      )}
    </section>
  );
}
