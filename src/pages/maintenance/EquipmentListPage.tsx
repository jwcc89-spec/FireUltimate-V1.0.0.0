import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import {
  EQUIPMENT_STATUSES,
  createEquipment,
  deleteEquipment,
  getEquipment,
  updateEquipment,
  type EquipmentItem,
} from "../../api/maintenance";
import { ModuleTable, type ModuleTableColumn } from "../../components/ModuleTable";
import { useModuleLookups } from "../../moduleLookups";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import { useMyPermissions } from "../../useMyPermissions";
import { errorText, toOptions } from "./maintenanceUtils";
import { AccessGate } from "../../access/AccessGate";
import { CompartmentInventoryPanel } from "./CompartmentInventoryPanel";
import { BulkTestDialog } from "./BulkTestDialog";
import {
  APPARATUS_LINK_HINT,
  MANAGE_KEY_BY_GROUP,
  equipmentGroup,
  linkedApparatusId,
  locationOptions as buildLocationOptions,
  matchesTypeFilter,
  type EquipmentTypeFilter,
} from "../assets/assetLinks";

type EquipmentTab = "equipment" | "compartments";

function readTab(): EquipmentTab {
  return new URLSearchParams(window.location.search).get("tab") === "compartments" ? "compartments" : "equipment";
}

type EquipmentDraft = Omit<EquipmentItem, "id"> & { id: string | null };

const EMPTY_DRAFT: EquipmentDraft = {
  id: null,
  name: "",
  equipmentType: "",
  serialNumber: "",
  locationRef: "",
  status: "In Service",
};

function statusClass(status: string): string {
  if (status === "In Service") return "tone tone-positive";
  if (status === "Out of Service") return "tone tone-critical";
  return "tone tone-neutral";
}

const TYPE_PAGES: Record<EquipmentTypeFilter, { title: string; summary: string; placeholder: string; empty: string }> = {
  Hose: {
    title: "Hose",
    summary: "Equipment List items whose type includes Hose. Pick an apparatus as the location to link a section to it.",
    placeholder: "For example 1.75 in Attack Line 3",
    empty: "No hose yet. Add a section here or give an Equipment List item a type that includes Hose.",
  },
  SCBA: {
    title: "SCBA",
    summary: "Equipment List items whose type includes SCBA, such as packs and cylinders. Pick an apparatus as the location to link one to it.",
    placeholder: "For example SCBA Pack 12",
    empty: "No SCBA yet. Add a pack or cylinder here or give an Equipment List item a type that includes SCBA.",
  },
};

export function EquipmentListPage({ typeFilter }: { typeFilter?: EquipmentTypeFilter } = {}) {
  const typePage = typeFilter ? TYPE_PAGES[typeFilter] : null;
  const grants = useMyPermissions();
  const manageKey = MANAGE_KEY_BY_GROUP[typeFilter ?? "Equipment"];
  const canManage = grants?.[manageKey] === true;
  const canManageInventory = grants?.["maintenance.manage"] === true;
  const lookups = useModuleLookups();
  const [items, setItems] = useState<EquipmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<EquipmentDraft | null>(null);
  const [dialogError, setDialogError] = useState("");
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<EquipmentTab>(() => (typeFilter ? "equipment" : readTab()));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState("");

  const switchTab = (next: EquipmentTab) => {
    window.history.replaceState(null, "", `${window.location.pathname}${next === "compartments" ? "?tab=compartments" : ""}`);
    setTab(next);
  };

  const load = useCallback(
    () =>
      getEquipment()
        .then(setItems)
        .catch((loadError) => setError(errorText(loadError, "Could not load equipment.")))
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const draftLocation = draft?.locationRef ?? "";
  const locationOptions = useMemo(
    () => buildLocationOptions(lookups, draftLocation),
    [lookups, draftLocation],
  );
  const rows = useMemo(
    () =>
      typeFilter
        ? items.filter((item) => matchesTypeFilter(item.equipmentType, typeFilter))
        : items.filter((item) => equipmentGroup(item.equipmentType) === "Equipment"),
    [items, typeFilter],
  );
  const apparatusLabel = (locationRef: string) => {
    const unitId = linkedApparatusId(locationRef, lookups);
    return unitId ? (lookups.apparatus.find((unit) => unit.unitId === unitId)?.label ?? unitId) : "";
  };

  const selectedRows = rows.filter((row) => selected.has(row.id));
  const toggleSelected = (id: string) =>
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const selectColumn: ModuleTableColumn<EquipmentItem> = {
    id: "select",
    label: "",
    width: 50,
    render: (row) => (
      <span onClick={(event) => event.stopPropagation()}>
        <input type="checkbox" aria-label={`Select ${row.name}`} checked={selected.has(row.id)} onChange={() => toggleSelected(row.id)} />
      </span>
    ),
  };

  const columns: ModuleTableColumn<EquipmentItem>[] = [
    ...(canManage ? [selectColumn] : []),
    { id: "name", label: "Name", width: 200, value: (row) => row.name, render: (row) => <strong>{row.name}</strong> },
    { id: "type", label: "Type", width: 150, value: (row) => row.equipmentType, render: (row) => row.equipmentType || "—" },
    { id: "serial", label: "Serial Number", width: 160, value: (row) => row.serialNumber, render: (row) => row.serialNumber || "—" },
    { id: "location", label: "Location", width: 160, value: (row) => row.locationRef, render: (row) => row.locationRef || "—" },
    {
      id: "linkedApparatus",
      label: "Linked Apparatus",
      width: 170,
      value: (row) => apparatusLabel(row.locationRef),
      render: (row) => apparatusLabel(row.locationRef) || "—",
    },
    {
      id: "status",
      label: "Status",
      width: 130,
      value: (row) => row.status,
      render: (row) => <span className={statusClass(row.status)}>{row.status}</span>,
    },
  ];

  const save = async () => {
    if (!draft) return;
    const { id, ...input } = draft;
    setSaving(true);
    setDialogError("");
    try {
      if (id) await updateEquipment(id, input);
      else await createEquipment(input);
      setDraft(null);
      await load();
    } catch (saveError) {
      setDialogError(errorText(saveError, "Could not save the equipment."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!draft?.id) return;
    setSaving(true);
    try {
      await deleteEquipment(draft.id);
      setDraft(null);
      await load();
    } catch (deleteError) {
      setDialogError(errorText(deleteError, "Could not delete the equipment."));
    } finally {
      setSaving(false);
    }
  };

  const textField = (key: "name" | "equipmentType" | "serialNumber", label: string, placeholder = "") =>
    draft ? (
      <label>
        {label}
        <input
          type="text"
          placeholder={placeholder}
          value={draft[key]}
          onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
        />
      </label>
    ) : null;

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>{typePage ? typePage.title : "Equipment List"}</h1>
          <p>
            {typePage
              ? typePage.summary
              : tab === "equipment"
                ? "SCBA, hose, ladders, extinguishers and other equipment. These items can be picked in Equipment Maintenance."
                : "What each apparatus carries, by compartment and subheader. Every item is checked on that unit's inspection."}
          </p>
        </div>
        <AccessGate permission={manageKey} label={typePage ? `Add ${typePage.title}` : "Add Equipment"}>
        {canManage && tab === "equipment" ? (
          <button
            type="button"
            className="primary-button maintenance-icon-button"
            onClick={() => {
              setDialogError("");
              setDraft({ ...EMPTY_DRAFT, equipmentType: typeFilter ?? "" });
            }}
          >
            <Plus size={15} aria-hidden="true" /> {typePage ? `Add ${typePage.title}` : "Add Equipment"}
          </button>
        ) : null}
        </AccessGate>
      </header>
      {typePage ? null : (
      <div className="department-editor-toolbar-actions" role="tablist">
        {(
          [
            ["equipment", "Equipment"],
            ["compartments", "Compartment Inventory"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            className={`secondary-button compact-button ${tab === value ? "department-toggle-active" : ""}`}
            onClick={() => switchTab(value)}
          >
            {label}
          </button>
        ))}
      </div>
      )}
      {tab === "compartments" ? <CompartmentInventoryPanel canManage={canManageInventory} /> : null}
      {error && tab === "equipment" ? <p className="field-error">{error}</p> : null}
      {notice && tab === "equipment" ? <p className="field-hint">{notice}</p> : null}
      {tab === "equipment" ? (
      <article className="panel">
        {loading ? (
          <p className="field-hint">Loading...</p>
        ) : (
          <ModuleTable
            tableId={typeFilter ? `assets-${typeFilter.toLowerCase()}` : "equipment-list"}
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id}
            toolbarStart={
              canManage ? (
                <span className="header-actions">
                  <button
                    type="button"
                    className="secondary-button compact-button"
                    onClick={() => setSelected(selected.size === rows.length ? new Set() : new Set(rows.map((row) => row.id)))}
                  >
                    {selected.size > 0 && selected.size === rows.length ? "Clear Selection" : "Select All"}
                  </button>
                  <button
                    type="button"
                    className="primary-button compact-button"
                    disabled={selectedRows.length === 0}
                    onClick={() => {
                      setNotice("");
                      setTesting(true);
                    }}
                  >
                    Enter Test Results{selectedRows.length > 0 ? ` (${selectedRows.length})` : ""}
                  </button>
                </span>
              ) : undefined
            }
            emptyText={typePage ? typePage.empty : "No equipment added yet."}
            defaultSort={{ id: "name", direction: "asc" }}
            onRowClick={(row) => {
              setDialogError("");
              setDraft({ ...row });
            }}
          />
        )}
      </article>
      ) : null}
      {draft ? (
        <div className="schedule-notice-backdrop" role="dialog" aria-modal="true" aria-label="Equipment">
          <div className="schedule-notice maintenance-dialog">
            <h3>{draft.id ? (canManage ? "Edit Equipment" : "Equipment") : typePage ? `Add ${typePage.title}` : "Add Equipment"}</h3>
            <fieldset className="maintenance-fieldset" disabled={!canManage}>
              <div className="department-edit-grid">
                {textField("name", "Name", typePage?.placeholder ?? "For example SCBA Pack 12")}
                {textField("equipmentType", "Type", "SCBA, Hose, Ladder...")}
                {textField("serialNumber", "Serial Number")}
                <label>
                  Location
                  <NerisFlatSingleOptionSelect
                    inputId="equipment-location"
                    value={draft.locationRef}
                    options={locationOptions}
                    usePortal
                    allowClear
                    disabled={!canManage}
                    placeholder="Unit or station"
                    onChange={(value) => setDraft({ ...draft, locationRef: value })}
                  />
                  <small className="field-hint">{APPARATUS_LINK_HINT}</small>
                </label>
                <label>
                  Status
                  <NerisFlatSingleOptionSelect
                    inputId="equipment-status"
                    value={draft.status}
                    options={toOptions(EQUIPMENT_STATUSES)}
                    usePortal
                    disabled={!canManage}
                    onChange={(value) => setDraft({ ...draft, status: value || "In Service" })}
                  />
                </label>
              </div>
            </fieldset>
            {dialogError ? <p className="field-error">{dialogError}</p> : null}
            <div className="header-actions">
              {canManage ? (
                <button type="button" className="primary-button compact-button" disabled={saving} onClick={() => void save()}>
                  {saving ? "Saving..." : "Save"}
                </button>
              ) : null}
              <button type="button" className="secondary-button compact-button" onClick={() => setDraft(null)}>
                {canManage ? "Cancel" : "Close"}
              </button>
              {canManage && draft.id ? (
                <button type="button" className="secondary-button compact-button" disabled={saving} onClick={() => void remove()}>
                  Delete
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
      {testing ? (
        <BulkTestDialog
          items={selectedRows.map((row) => ({ id: row.id, name: row.name }))}
          typeFilter={typeFilter}
          onClose={(saved) => {
            setTesting(false);
            if (!saved) return;
            setNotice(`Test results saved for ${selectedRows.length} items. Each item's record is in Equipment Maintenance.`);
            setSelected(new Set());
            void load();
          }}
        />
      ) : null}
    </section>
  );
}
