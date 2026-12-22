import { useEffect, useId, useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, Download, Plus, Trash2 } from "lucide-react";
import { checkDemNemsis, downloadDemXml, type NemsisCheckResult, type NemsisIssue } from "../../api/ems";
import type { DemImporter } from "../../ems/demImport";
import { errorText } from "../maintenance/maintenanceUtils";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import {
  DEM_SECTIONS,
  DEM_SECTION_LABELS,
  NOT_VALUE_LABELS,
  countMissing,
  emptyInstance,
  groupLabel,
  repeatsNode,
  type DemData,
  type DemInstance,
  type DemNode,
} from "../../ems/demModel";

/** ANSI (FIPS) state codes: DEM stores the 2-digit code, the screen shows the name. */
const STATE_OPTIONS: [string, string][] = [
  ["01", "Alabama"], ["02", "Alaska"], ["04", "Arizona"], ["05", "Arkansas"], ["06", "California"], ["08", "Colorado"],
  ["09", "Connecticut"], ["10", "Delaware"], ["11", "District of Columbia"], ["12", "Florida"], ["13", "Georgia"],
  ["15", "Hawaii"], ["16", "Idaho"], ["17", "Illinois"], ["18", "Indiana"], ["19", "Iowa"], ["20", "Kansas"],
  ["21", "Kentucky"], ["22", "Louisiana"], ["23", "Maine"], ["24", "Maryland"], ["25", "Massachusetts"], ["26", "Michigan"],
  ["27", "Minnesota"], ["28", "Mississippi"], ["29", "Missouri"], ["30", "Montana"], ["31", "Nebraska"], ["32", "Nevada"],
  ["33", "New Hampshire"], ["34", "New Jersey"], ["35", "New Mexico"], ["36", "New York"], ["37", "North Carolina"],
  ["38", "North Dakota"], ["39", "Ohio"], ["40", "Oklahoma"], ["41", "Oregon"], ["42", "Pennsylvania"], ["44", "Rhode Island"],
  ["45", "South Carolina"], ["46", "South Dakota"], ["47", "Tennessee"], ["48", "Texas"], ["49", "Utah"], ["50", "Vermont"],
  ["51", "Virginia"], ["53", "Washington"], ["54", "West Virginia"], ["55", "Wisconsin"], ["56", "Wyoming"],
  ["60", "American Samoa"], ["66", "Guam"], ["69", "Northern Mariana Islands"], ["72", "Puerto Rico"], ["78", "Virgin Islands"],
];

/** Elements filled from the Agency tab (shown read-only here). */
export type LockedDemValues = Record<string, string>;

function optionsFor(node: DemNode, attribute?: { o?: [string, string][] }): [string, string][] | null {
  if (attribute) return attribute.o ?? null;
  if (node.o?.length) return node.o;
  if (node.t === "ANSIStateCode") return STATE_OPTIONS;
  return null;
}

/** NEMSIS CodeType values allowed on a medication (dConfiguration.09): RxNorm 9924003 or SNOMED-CT 9924005. */
const MEDICATION_CODE_TYPE_OPTIONS: [string, string][] = [
  ["9924003", "RxNorm (9924003)"],
  ["9924005", "SNOMED-CT (9924005)"],
];

/** Options for an attribute box. CodeType on a medication is a fixed two-choice list, so it is a dropdown. */
function attributeOptionsFor(node: { t?: string }, attribute: { n: string; o?: [string, string][] }): [string, string][] | null {
  if (attribute.o) return attribute.o;
  if (attribute.n === "CodeType" && node.t === "Medication") return MEDICATION_CODE_TYPE_OPTIONS;
  return null;
}

/** A readable problem with a typed value, or "" when it is fine (the XSD and Schematron check again on export). */
function valueProblem(node: DemNode, value: string): string {
  if (!value) return "";
  if (node.nv?.includes(value)) return "";
  if (node.o?.length && !node.o.some(([code]) => code === value)) return "Pick a value from the list.";
  if (node.p && !new RegExp(`^(?:${node.p})$`).test(value)) return node.t === "PhoneNumber" ? "Use 555-555-1234." : "This does not match the required format.";
  if (node.l1 !== undefined && node.l2 !== undefined && node.t !== "Year" && (value.length < node.l1 || value.length > node.l2) && node.v1 === undefined) {
    return node.l1 === node.l2 ? `Must be exactly ${node.l1} characters.` : `Use ${node.l1} to ${node.l2} characters.`;
  }
  if (node.v1 !== undefined && node.v2 !== undefined && node.t !== "DateType") {
    const number = Number(value);
    if (!Number.isFinite(number) || number < Number(node.v1) || number > Number(node.v2)) return `Enter a number from ${node.v1} to ${node.v2}.`;
  }
  return "";
}

function Choice({
  id,
  node,
  options,
  value,
  onChange,
}: {
  id: string;
  node: DemNode;
  options: [string, string][];
  value: string;
  onChange: (next: string) => void;
}) {
  const notValues = (node.nv ?? []).map((code): [string, string] => [code, NOT_VALUE_LABELS[code] ?? code]);
  if (options.length > 30) {
    return (
      <NerisFlatSingleOptionSelect
        inputId={id}
        value={value}
        options={[...options, ...notValues].map(([code, label]) => ({ value: code, label }))}
        usePortal
        allowClear
        placeholder="Pick one, or type to search"
        searchPlaceholder="Type a name"
        onChange={(next) => onChange(next ?? "")}
      />
    );
  }
  return (
    <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">—</option>
      {options.map(([code, label]) => (
        <option key={code} value={code}>
          {label}
        </option>
      ))}
      {notValues.length ? (
        <optgroup label="Not a value">
          {notValues.map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </optgroup>
      ) : null}
    </select>
  );
}

/** Grey placeholder text for any field with a required format or range. */
function placeholderFor(node: DemNode): string | undefined {
  switch (node.t) {
    case "ANSICountyCode":
      return "5-digit county FIPS code (e.g. 17091)";
    case "CensusTracts":
      return "11-digit census tract (e.g. 17091010100)";
    case "ZIP":
      return "5-digit ZIP (e.g. 60901 or 60901-1234)";
    case "PhoneNumber":
      return "555-555-1234";
    case "EmailAddress":
      return "name@example.com";
    case "GPSLocation":
      return "lat,lon (e.g. 41.120,-87.861)";
    case "USNG":
      return "USNG grid (e.g. 16TDM2800052000)";
    case "NationalRegistryNumber":
      return "Letter + letter/digit + 6 digits (e.g. E1234567)";
    case "VehicleIdentificationNumber":
      return "17-character VIN";
    case "Year":
      return "4-digit year (e.g. 2026)";
    case "CityGnisCode":
      return "City name";
    case "snomed":
      return "SNOMED code (6–18 digits)";
    case "Medication":
      return "RxNorm code (2–9 characters)";
    case "NationalProviderIdentifier":
      return "10-digit NPI";
    default:
      if (node.v1 !== undefined && node.v2 !== undefined && node.t !== "DateType") return `Number (${node.v1}–${node.v2})`;
      return undefined;
  }
}

function Entry({ id, node, value, onChange, attribute }: { id: string; node: DemNode; value: string; onChange: (next: string) => void; attribute?: { n: string; o?: [string, string][] } }) {
  if (attribute) {
    const attributeOptions = attributeOptionsFor(node, attribute);
    if (attributeOptions) return <Choice id={id} node={{ ...node, nv: undefined }} options={attributeOptions} value={value} onChange={onChange} />;
    return <input id={id} type="text" value={value} maxLength={255} placeholder={attribute.n} onChange={(event) => onChange(event.target.value)} />;
  }
  const options = optionsFor(node);
  if (options) return <Choice id={id} node={node} options={options} value={value} onChange={onChange} />;
  if (node.t === "DateType") return <input id={id} type="date" value={value} min={node.v1} max={node.v2} onChange={(event) => onChange(event.target.value)} />;
  const numeric = node.v1 !== undefined || node.t === "snomed" || node.t === "NationalProviderIdentifier";
  return (
    <input
      id={id}
      type="text"
      inputMode={numeric ? "numeric" : undefined}
      value={value}
      maxLength={node.l2 ?? 255}
      placeholder={placeholderFor(node)}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

/** A repeating pick-list element: tick every value that applies. */
function MultiPick({ node, options, value, onChange }: { node: DemNode; options: [string, string][]; value: string[]; onChange: (next: string[]) => void }) {
  const [filter, setFilter] = useState("");
  const shown = options.filter(([code, label]) => `${label} ${code}`.toLowerCase().includes(filter.trim().toLowerCase()));
  const picked = new Set(value);
  return (
    <div className="ems-dem-multipick">
      {options.length > 10 ? <input type="search" placeholder={`Search ${options.length} choices`} value={filter} onChange={(event) => setFilter(event.target.value)} /> : null}
      <div className="ems-dem-multipick-list" role="group" aria-label={node.name ?? node.n}>
        {shown.map(([code, label]) => (
          <label key={code} className="ems-dem-check">
            <input
              type="checkbox"
              checked={picked.has(code)}
              onChange={(event) => onChange(event.target.checked ? [...value, code] : value.filter((entry) => entry !== code))}
            />
            {label}
          </label>
        ))}
      </div>
      <small className="field-hint">{value.length} selected</small>
    </div>
  );
}

function Leaf({ node, instance, onChange, locked }: { node: DemNode; instance: DemInstance; onChange: (next: DemInstance) => void; locked?: string }) {
  const baseId = useId();
  const many = repeatsNode(node);
  const attributes = node.a ?? [];
  const read = (key: string): string[] => {
    const raw = instance.v[key];
    return Array.isArray(raw) ? raw : raw ? [raw] : [];
  };
  const values = many ? (read(node.n).length ? read(node.n) : [""]) : [typeof instance.v[node.n] === "string" ? (instance.v[node.n] as string) : ""];
  const setValues = (key: string, list: string[]) => onChange({ ...instance, v: { ...instance.v, [key]: many ? list : (list[0] ?? "") } });
  const setAt = (key: string, index: number, next: string) => {
    const list = key === node.n ? [...values] : Array.from({ length: values.length }, (_, position) => read(key)[position] ?? "");
    list[index] = next;
    setValues(key, list);
  };
  const addRow = () => {
    const next = { ...instance.v, [node.n]: [...values, ""] };
    for (const attribute of attributes) next[`${node.n}@${attribute.n}`] = [...Array.from({ length: values.length }, (_, position) => read(`${node.n}@${attribute.n}`)[position] ?? ""), ""];
    onChange({ ...instance, v: next });
  };
  const removeRow = (index: number) => {
    const next = { ...instance.v, [node.n]: values.filter((_, position) => position !== index) };
    for (const attribute of attributes) {
      const key = `${node.n}@${attribute.n}`;
      next[key] = Array.from({ length: values.length }, (_, position) => read(key)[position] ?? "").filter((_, position) => position !== index);
    }
    onChange({ ...instance, v: next });
  };

  const usage = node.u ?? "";
  const isRequired = usage === "Mandatory" || node.min > 0;
  const filledValid =
    locked !== undefined
      ? Boolean(locked.trim())
      : values.some((value) => Boolean(value.trim())) && values.every((value) => !valueProblem(node, value));
  return (
    <div data-dem-element={node.n} className={`ems-dem-field${node.min > 0 ? " ems-dem-required" : ""}`}>
      <label htmlFor={`${baseId}-0`} title={node.def}>
        <span>{node.name ?? node.n}</span>
        <span className="ems-dem-id">({node.n})</span>
        {isRequired && !filledValid ? <span className="ems-dem-required-text">Required</span> : null}
      </label>
      {locked === undefined && many && attributes.length === 0 && node.o && node.o.length > 0 ? (
        <MultiPick node={node} options={node.o} value={read(node.n).filter(Boolean)} onChange={(next) => onChange({ ...instance, v: { ...instance.v, [node.n]: next } })} />
      ) : locked !== undefined ? (
        <>
          <input type="text" value={locked} disabled readOnly />
          <small className="field-hint">Set on the Agency tab.</small>
        </>
      ) : (
        values.map((value, index) => {
          const problem = valueProblem(node, value);
          return (
            <div key={index} className="ems-dem-entry">
              <div className="ems-dem-entry-row">
                <Entry id={`${baseId}-${index}`} node={node} value={value} onChange={(next) => setAt(node.n, index, next)} />
                {attributes.map((attribute) => (
                  <Entry
                    key={attribute.n}
                    id={`${baseId}-${index}-${attribute.n}`}
                    node={node}
                    attribute={attribute}
                    value={read(`${node.n}@${attribute.n}`)[index] ?? ""}
                    onChange={(next) => setAt(`${node.n}@${attribute.n}`, index, next)}
                  />
                ))}
                {many && values.length > 1 ? (
                  <button type="button" className="icon-button" aria-label={`Remove ${node.name ?? node.n} ${index + 1}`} onClick={() => removeRow(index)}>
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                ) : null}
              </div>
              {problem ? <small className="field-error">{problem}</small> : null}
            </div>
          );
        })
      )}
      {many && locked === undefined && !(attributes.length === 0 && node.o && node.o.length > 0) ? (
        <button type="button" className="link-button maintenance-icon-button" onClick={addRow}>
          <Plus size={14} aria-hidden="true" /> Add another
        </button>
      ) : null}
    </div>
  );
}

/** First filled text value in an entry (including nested sub-groups), for the collapsed card title. */
function summaryOf(nodes: DemNode[], instance: DemInstance): string {
  const nameGroup = instance.g["dPersonnel.NameGroup"]?.[0];
  if (nameGroup) {
    const full = `${String(nameGroup.v["dPersonnel.02"] ?? "").trim()} ${String(nameGroup.v["dPersonnel.01"] ?? "").trim()}`.trim();
    if (full) return full;
  }
  const locationTypeNode = nodes.find((node) => node.n === "dLocation.01");
  if (locationTypeNode) {
    const typeCode = String(instance.v["dLocation.01"] ?? "").trim();
    const typeLabel = typeCode ? (optionsFor(locationTypeNode)?.find(([code]) => code === typeCode)?.[1] ?? typeCode) : "";
    const locationName = String(instance.v["dLocation.02"] ?? "").trim();
    const parts = [typeLabel, locationName].filter(Boolean);
    if (parts.length) return parts.join(" — ");
  }
  for (const node of nodes) {
    if (node.k) continue;
    const raw = instance.v[node.n];
    const value = Array.isArray(raw) ? raw.find(Boolean) : raw;
    if (!value) continue;
    const options = optionsFor(node);
    return options?.find(([code]) => code === value)?.[1] ?? value;
  }
  for (const node of nodes) {
    if (!node.k) continue;
    const firstChild = instance.g[node.n]?.[0];
    if (!firstChild) continue;
    const nested = summaryOf(node.k, firstChild);
    if (nested) return nested;
  }
  return "";
}

type FocusTarget = { element: string; seq: number } | null;

function containsElement(nodes: DemNode[], target: string): boolean {
  for (const node of nodes) {
    if (node.n === target) return true;
    if (node.k && containsElement(node.k, target)) return true;
  }
  return false;
}

/** Collapsible repeating group card: starts collapsed so long lists (vehicles, stations, personnel) are easy to scan and remove. */
function GroupCard({
  label,
  index,
  summary,
  nodes,
  entry,
  locked,
  focusTarget,
  onChange,
  onRemove,
}: {
  label: string;
  index: number;
  summary: string;
  nodes: DemNode[];
  entry: DemInstance;
  locked: LockedDemValues;
  focusTarget: FocusTarget;
  onChange: (next: DemInstance) => void;
  onRemove: () => void;
}) {
  const [manualOpen, setManualOpen] = useState<{ seq: number; value: boolean }>({ seq: -1, value: false });
  const targetSeq = focusTarget && containsElement(nodes, focusTarget.element) ? focusTarget.seq : -1;
  const open = targetSeq !== -1 && manualOpen.seq !== targetSeq ? true : manualOpen.value;
  const title = `${label} ${index + 1}${summary ? ` — ${summary}` : ""}`;
  return (
    <div className="ems-dem-card">
      <div className="ems-dem-card-header">
        <button type="button" className="ems-dem-card-toggle" aria-expanded={open} onClick={() => setManualOpen({ seq: targetSeq, value: !open })}>
          {open ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
          <span>{title}</span>
        </button>
        <button type="button" className="link-button maintenance-icon-button ems-dem-card-remove" onClick={onRemove}>
          <Trash2 size={14} aria-hidden="true" /> Remove {label} {index + 1}
        </button>
      </div>
      {open ? (
        <div className="ems-dem-card-body">
          <Nodes nodes={nodes} instance={entry} locked={locked} focusTarget={focusTarget} onChange={onChange} />
          <button type="button" className="link-button maintenance-icon-button" onClick={onRemove}>
            <Trash2 size={14} aria-hidden="true" /> Remove {label} {index + 1}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Nodes({
  nodes,
  instance,
  onChange,
  locked,
  focusTarget,
}: {
  nodes: DemNode[];
  instance: DemInstance;
  onChange: (next: DemInstance) => void;
  locked: LockedDemValues;
  focusTarget: FocusTarget;
}) {
  return (
    <>
      {nodes.map((node) => {
        if (!node.k) return <Leaf key={node.n} node={node} instance={instance} locked={locked[node.n]} onChange={onChange} />;
        const entries = instance.g[node.n] ?? [];
        const setEntries = (next: DemInstance[]) => onChange({ ...instance, g: { ...instance.g, [node.n]: next } });
        const label = groupLabel(node.n);
        if (!repeatsNode(node)) {
          const entry = entries[0] ?? emptyInstance();
          return (
            <fieldset key={node.n} data-dem-element={node.n} className="ems-dem-group">
              <legend>{label}</legend>
              <Nodes nodes={node.k} instance={entry} locked={locked} focusTarget={focusTarget} onChange={(next) => setEntries([next])} />
            </fieldset>
          );
        }
        return (
          <div key={node.n} data-dem-element={node.n} className="ems-dem-groups">
            <h3>
              {label}
              {node.min > 0 && entries.length === 0 ? <span className="ems-dem-required-text">At least one required</span> : null}
            </h3>
            {node.def ? <p className="field-hint">{node.def}</p> : null}
            {entries.map((entry, index) => (
              <GroupCard
                key={entry.id ?? index}
                label={label}
                index={index}
                summary={summaryOf(node.k ?? [], entry)}
                nodes={node.k ?? []}
                entry={entry}
                locked={locked}
                focusTarget={focusTarget}
                onChange={(next) => setEntries(entries.map((existing, position) => (position === index ? next : existing)))}
                onRemove={() => setEntries(entries.filter((_, position) => position !== index))}
              />
            ))}
            <button type="button" className="secondary-button compact-button maintenance-icon-button" onClick={() => setEntries([...entries, emptyInstance()])}>
              <Plus size={14} aria-hidden="true" /> Add {label}
            </button>
          </div>
        );
      })}
    </>
  );
}

const SOURCE_LABEL: Record<NemsisIssue["source"], string> = {
  xsd: "File format",
  national: "National rule",
  illinois: "Illinois rule",
  pretest: "Test rule",
  app: "Fire Ultimate check",
};

const ELEMENT_NAMES: Record<string, string> = (() => {
  const names: Record<string, string> = {};
  const walk = (nodes: DemNode[]) => {
    for (const node of nodes) {
      if (node.name) names[node.n] = node.name;
      if (node.k) walk(node.k);
    }
  };
  for (const section of DEM_SECTIONS) walk(section.k);
  return names;
})();

/** "dAgency.09" or "dAgency.AgencyServiceGroup" -> "dAgency". */
const sectionOfElement = (element: string) => /^(d[A-Za-z]+?)(?:\.|Group$)/.exec(element)?.[1] ?? "";

function DemCheck({ dirty, onJump }: { dirty: boolean; onJump: (sectionId: string, element: string) => void }) {
  const [result, setResult] = useState<NemsisCheckResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async () => {
    setBusy(true);
    setError("");
    try {
      setResult(await checkDemNemsis());
    } catch (checkError) {
      setError(errorText(checkError, "Could not check the demographics file."));
    } finally {
      setBusy(false);
    }
  };
  const download = async () => {
    setError("");
    try {
      await downloadDemXml();
    } catch (downloadError) {
      setError(errorText(downloadError, "Could not download the demographics file."));
    }
  };
  const groups: { level: NemsisIssue["level"]; title: string }[] = [
    { level: "error", title: "Errors (these block a clean file)" },
    { level: "warning", title: "Warnings" },
    { level: "info", title: "Notes" },
  ];
  return (
    <div className="ems-dem-check">
      <div className="ems-summary-actions">
        <button type="button" className="primary-button compact-button" disabled={busy || dirty} onClick={() => void run()}>
          {busy ? "Checking..." : result ? "Check again" : "Check demographics file"}
        </button>
        <button type="button" className="secondary-button compact-button maintenance-icon-button" disabled={dirty} onClick={() => void download()}>
          <Download size={14} aria-hidden="true" /> Download DEM file
        </button>
        {dirty ? <span className="field-hint">Save Settings first. The check and download use the saved data.</span> : null}
      </div>
      {error ? <p className="field-error">{error}</p> : null}
      {result ? (
        <div className="ems-nemsis-check">
          <p className={result.valid ? "ems-all-clear" : "field-hint"}>
            {result.valid ? <CheckCircle2 size={18} aria-hidden="true" /> : null} {result.valid ? "No errors." : `${result.counts.error} error${result.counts.error === 1 ? "" : "s"}.`}{" "}
            {result.counts.warning} warning{result.counts.warning === 1 ? "" : "s"}.
            {result.skipped.length > 0 ? ` Skipped: ${result.skipped.join(", ")} (fix the file format errors first).` : ""}
          </p>
          {groups.map(({ level, title }) => {
            const items = result.issues.filter((issue) => issue.level === level);
            if (items.length === 0) return null;
            return (
              <div key={level} className="ems-missing-section">
                <h4>
                  {title} <small>{items.length}</small>
                </h4>
                <ul>
                  {items.map((issue, index) => {
                    const sectionId = sectionOfElement(issue.element);
                    const target = DEM_SECTIONS.some((section) => section.id === sectionId) ? sectionId : "";
                    const body = (
                      <span>
                        <strong>{issue.element ? `${issue.element}${ELEMENT_NAMES[issue.element] ? ` ${ELEMENT_NAMES[issue.element]}` : ""}` : "Demographics file"}</strong>
                        <small className="ems-nemsis-source"> {SOURCE_LABEL[issue.source]}</small>
                        <br />
                        {issue.message}
                      </span>
                    );
                    return (
                      <li key={`${issue.source}-${issue.element}-${index}`}>
                        {target ? (
                          <button type="button" onClick={() => onJump(target, issue.element)}>
                            {body}
                            <ChevronRight size={14} aria-hidden="true" />
                          </button>
                        ) : (
                          <div className="ems-nemsis-issue">{body}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {result.truncated ? <p className="field-hint">Only the first {result.issues.length} results are shown.</p> : null}
        </div>
      ) : null}
    </div>
  );
}

/** "Import from Apparatus (3 new)": adds entries that are not already in the list. */
function ImportBar({ importer, instance, onChange }: { importer: DemImporter; instance: DemInstance; onChange: (next: DemInstance) => void }) {
  const existing = instance.g[importer.groupName] ?? [];
  const known = new Set(existing.map(importer.keyOf));
  const fresh = importer.entries.filter((candidate) => candidate.key && !known.has(candidate.key));
  const [done, setDone] = useState("");
  return (
    <div className="ems-dem-import">
      <button
        type="button"
        className="secondary-button compact-button maintenance-icon-button"
        disabled={fresh.length === 0}
        onClick={() => {
          onChange({ ...instance, g: { ...instance.g, [importer.groupName]: [...existing, ...fresh.map((candidate) => candidate.instance)] } });
          setDone(`Added ${fresh.length}. Review them, then Save Settings.`);
        }}
      >
        <Plus size={14} aria-hidden="true" /> Import from {importer.source} ({fresh.length} new)
      </button>
      <span className="field-hint">
        {done || (fresh.length ? `Adds: ${fresh.slice(0, 6).map((candidate) => candidate.label).join(", ")}${fresh.length > 6 ? ", …" : ""}. Existing entries are never changed.` : `Everything in ${importer.source} is already here.`)}
      </span>
    </div>
  );
}

/** EMS Settings > Demographics: the NEMSIS DEM elements, one tab per section, generated from the official XSDs. */
export function EmsDemEditor({
  dem,
  onChange,
  locked,
  importers,
  dirty,
}: {
  dem: DemData;
  onChange: (next: DemData) => void;
  locked: LockedDemValues;
  importers: Record<string, DemImporter | undefined>;
  dirty: boolean;
}) {
  const [sectionId, setSectionId] = useState(DEM_SECTIONS[0]?.id ?? "dAgency");
  const [focusTarget, setFocusTarget] = useState<FocusTarget>(null);
  const section = DEM_SECTIONS.find((entry) => entry.id === sectionId) ?? DEM_SECTIONS[0];
  const instance = dem[section.id] ?? emptyInstance();
  const importer = useMemo(() => importers[section.id], [importers, section.id]);

  useEffect(() => {
    if (!focusTarget?.element) return;
    const selector = `[data-dem-element="${CSS.escape(focusTarget.element)}"]`;
    let timer = 0;
    const frame = window.requestAnimationFrame(() => {
      timer = window.setTimeout(() => {
        const target = document.querySelector<HTMLElement>(selector);
        if (!target) return;
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        const input = target.querySelector<HTMLElement>("input:not([disabled]), select:not([disabled]), button:not([disabled])");
        input?.focus({ preventScroll: true });
      }, 40);
    });
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [focusTarget, sectionId]);

  return (
    <div className="ems-settings-panel ems-settings-form ems-dem">
      <p className="field-hint">
        Your agency's demographic record (NEMSIS DEM), sent to the state with the charts. Fields marked required must be filled before the file passes. The name, state ID and agency number come from the Agency tab.
      </p>
      <DemCheck
        dirty={dirty}
        onJump={(targetSection, element) => {
          setSectionId(targetSection);
          setFocusTarget({ element, seq: Date.now() });
        }}
      />
      <nav className="ems-dem-sections" aria-label="Demographic sections">
        {DEM_SECTIONS.map((entry) => {
          const missing = countMissing(entry.k, dem[entry.id], locked);
          const started = Boolean(dem[entry.id]) || entry.required;
          return (
            <button key={entry.id} type="button" className={entry.id === section.id ? "active" : ""} onClick={() => setSectionId(entry.id)}>
              {DEM_SECTION_LABELS[entry.id] ?? entry.id}
              {started && missing > 0 ? <span className="ems-dem-missing">{missing} to fill</span> : null}
            </button>
          );
        })}
      </nav>
      {section.def ? <p className="field-hint">{section.def}</p> : null}
      {importer ? <ImportBar importer={importer} instance={instance} onChange={(next) => onChange({ ...dem, [section.id]: next })} /> : null}
      <div className="ems-dem-body">
        <Nodes nodes={section.k} instance={instance} locked={locked} focusTarget={focusTarget} onChange={(next) => onChange({ ...dem, [section.id]: next })} />
      </div>
    </div>
  );
}
