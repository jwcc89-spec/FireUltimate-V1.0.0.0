import {
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { NavLink, useNavigate, useSearchParams } from "react-router-dom";
import {
  Building2,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  FileText,
  Flame,
  Handshake,
  HeartPulse,
  LifeBuoy,
  LoaderCircle,
  MapPin,
  NotebookPen,
  Paperclip,
  History,
  Pencil,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2,
  TriangleAlert,
  Truck,
  User,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  nerisGroupDomId,
  nerisSectionGroups,
  partitionFieldsByGroup,
  type NerisFormGroup,
} from "../nerisFormGroups";
import {
  getIncidentCallDetail,
  type IncidentCallSummary,
  type UserRole,
} from "../appData";
import { isAdminOrHigher, isSuperadmin } from "../roleHierarchy";
import { getNerisDraftHistory, type NerisReportChangeEntry } from "../api/nerisDrafts";
import {
  NERIS_AUTOSAVE_DELAY_MS,
  formatNerisSaveClock,
  nerisDraftSignature,
  nerisSaveClockLabel,
  type NerisSaveState,
} from "../nerisAutosave";
import { geocodeAddress } from "../api/maps";
import {
  NERIS_FORM_SECTIONS,
  NERIS_REQUIRED_FIELD_MATRIX,
  createDefaultNerisFormValues,
  currentNerisValue,
  repairFallbackCallTimes,
  getNerisFieldsForSection,
  getNerisValueOptions,
  isFieldEffectivelyRequired,
  toNerisStateCode,
  toUsAddressStateCode,
  validateNerisSection,
  type NerisFieldMetadata,
  type NerisFormValues,
  type NerisSectionId,
  type NerisValueOption,
} from "../nerisMetadata";
import { readConfiguredMutualAidAidDepartmentOptions } from "../mutualAidAllowlist";
import {
  billingPrintRows,
  billingValidationIssueLabels,
  composeAddressLine,
  ensureStructuredLocations,
  findBillingGaps,
  incidentLocationParts,
  personOwnerAddressFromIncidentValues,
  splitAddressLine,
  stateLooksLikeStreetSuffix,
  isFireRecoveryBillable,
  parseBilling,
  parseRequirementSettings,
  type CopyContact,
} from "../fireRecovery/billingRequirements";
import { FireRecoveryBillingSection } from "./FireRecoveryBillingSection";
import {
  buildNarrativeFromTemplate,
  formatNarrativeResourceValue,
  formatNerisValueForNarrative,
  type NarrativeTemplate,
} from "../narrativeBuilder";
import {
  NerisFlatMultiOptionSelect as NerisFlatMultiOptionSelectBase,
  NerisFlatSingleOptionSelect as NerisFlatSingleOptionSelectBase,
} from "../NerisFlatSelects";
import { NerisGroupedOptionSelect as NerisGroupedOptionSelectBase } from "../NerisGroupedOptionSelect";
import { NerisPropertyContactPicker } from "./prevention/NerisPropertyContactPicker";
import { useMyPermissions } from "../useMyPermissions";
import { getCustomFields, type CustomFieldDefinition } from "../api/customFields";
import {
  emptyNerisFieldLayout,
  getNerisFieldLayout,
  saveNerisFieldLayout,
  type NerisFieldLayout,
} from "../api/nerisFieldLayout";
import {
  NERIS_RISK_FIELDS,
  NERIS_UNIT_FIELDS,
  UNIT_FIELD_KEYS,
  isNerisFieldShown,
  isRiskDetailFilled,
  isUnitFieldRequired,
  nerisAdminRequiredIds,
  nerisRelaxedIds,
  riskDetailRequiredIds,
  riskProtectionOpen,
  unitFieldId,
  allNerisEditFields,
  findNerisEditField,
  nerisEditFieldOptions,
  type NerisUnitFieldKey,
} from "../nerisEditCatalog";
import { NerisChoiceField } from "./neris/NerisChoiceField";
import { NerisCustomFieldsCard } from "./NerisCustomFieldsCard";
import {
  NerisAddDepartmentFieldDialog,
  NerisEditFieldsList,
  NerisFieldSettingsDialog,
} from "./neris/NerisEditFields";
import { FieldRulesPanel } from "../fieldRules/FieldRulesPanel";
import { NerisWorkflowSettings } from "./neris/NerisWorkflowSettings";
import "./neris/nerisWorkflows.css";
import { pickPrimaryUnit, primaryUnitNeedsCheckbox } from "../nerisPrimaryUnit";
import "./neris/nerisResources.css";
import {
  placementsForNerisGroup,
  type NerisCustomPlacement,
} from "./neris/nerisCustomPlacements";

const RESOURCE_UNIT_ERROR_KEY_PATTERN = new RegExp(
  `^resource_unit_validation_(.+)_(${UNIT_FIELD_KEYS.join("|")})$`,
);
const UNIT_TIME_FIELD_KEYS = new Set<NerisUnitFieldKey>([
  "dispatchTime",
  "enrouteTime",
  "stagedTime",
  "onSceneTime",
  "returningTime",
  "canceledTime",
  "clearTime",
]);
const UNIT_FIELD_LABELS: Record<NerisUnitFieldKey, string> = Object.fromEntries(
  NERIS_UNIT_FIELDS.map((field) => [field.id.slice("resource_unit.".length), field.label]),
) as Record<NerisUnitFieldKey, string>;

/** NERIS EHR always portals dropdowns so ems-ehr-group overflow does not clip them. */
function NerisFlatMultiOptionSelect(
  props: ComponentProps<typeof NerisFlatMultiOptionSelectBase>,
) {
  return <NerisFlatMultiOptionSelectBase {...props} usePortal />;
}
function NerisFlatSingleOptionSelect(
  props: ComponentProps<typeof NerisFlatSingleOptionSelectBase>,
) {
  return <NerisFlatSingleOptionSelectBase {...props} usePortal />;
}
function NerisGroupedOptionSelect(
  props: ComponentProps<typeof NerisGroupedOptionSelectBase>,
) {
  return <NerisGroupedOptionSelectBase {...props} usePortal />;
}

type PrintSummaryRow = { label: string; value: string };
type PrintSummarySection = { id: string; title: string; rows: PrintSummaryRow[] };

export interface NerisExportSettings {
  exportUrl: string;
  vendorCode: string;
  vendorHeaderName: string;
  secretKey: string;
  authHeaderName: string;
  authScheme: string;
  contentType: string;
  apiVersionHeaderName: string;
  apiVersionHeaderValue: string;
}

export interface NerisReportFormPageProps {
  callNumber: string;
  role: UserRole;
  username: string;
  incidentCalls: IncidentCallSummary[];
  onUpdateIncidentCall: (
    callNumber: string,
    patch: Partial<IncidentCallSummary>,
  ) => void;
  onDeleteIncidentCall: (callNumber: string) => void | Promise<void>;
  nerisExportSettings: NerisExportSettings;
  readNerisDraft: (callNumber: string) => NerisStoredDraft | null;
  writeNerisDraft: (
    callNumber: string,
    draft: NerisStoredDraft,
    seedFormValues?: Record<string, string>,
  ) => void | Promise<void>;
  writeNerisDraftOnLeave?: (
    callNumber: string,
    draft: NerisStoredDraft,
    seedFormValues?: Record<string, string>,
  ) => void;
  unlockNerisDraft?: () => Promise<void>;
  appendNerisExportRecord: (record: NerisExportRecord) => void;
  onServerExportRecorded?: () => void | Promise<void>;
  parseAssignedUnits: (value: string) => string[];
  inferResourceUnitTypeValue: (
    unitId: string,
    hintedUnitType: string | undefined,
    unitTypeOptions: NerisValueOption[],
  ) => string;
  getStaffingValueForUnit: (unitId: string, personnelCsv: string) => string;
  nextEmergingHazardItemId: (prefix: string) => string;
  nextRiskReductionSuppressionId: () => string;
  dedupeAndCleanStrings: (values: string[]) => string[];
  normalizeNerisEnumValue: (raw: string) => string;
  parseImportedLocationValues: (
    value: string,
    stateOptionValues: Set<string>,
    countryOptionValues: Set<string>,
  ) => ParsedImportedLocationValues;
  /** Admin-selected NERIS field IDs to treat as required (default [] for new tenants). */
  nerisRequiredFieldOverrides: string[];
  toResourceSummaryTime: (value: string) => string;
  toResourceDateTimeInputValue: (value: string, fallbackDate: string) => string;
  toResourceDateOnlyInputValue: (value: string, fallbackDate: string) => string;
  formatResourceDatePart: (value: string) => string;
  formatResourceTimePart: (value: string) => string;
  parseTimeInput24h: (value: string) => string;
  combineResourceDateTimeFromParts: (datePart: string, timePart: string) => string;
  toResourceDateTimeTimestamp: (value: string, fallbackDate: string) => number | null;
  addMinutesToResourceDateTime: (value: string, minutesToAdd: number) => string;
  resourceUnitValidationErrorKey: (
    unitEntryId: string,
    field: NerisUnitFieldKey,
  ) => string;
  countSelectedPersonnel: (personnelCsv: string) => number;
  readNerisExportHistory: () => NerisExportRecord[];
  toToneClass: (tone: "positive" | "warning" | "critical" | "neutral") => string;
  toneFromNerisStatus: (status: string) => "positive" | "warning" | "critical" | "neutral";
  togglePillValue: (currentValue: string, nextValue: string) => string;
  resourcePersonnelOptions: NerisValueOption[];
  riskReductionYesNoUnknownOptions: NerisValueOption[];
  riskReductionYesNoOptions: NerisValueOption[];
  riskReductionSmokeAlarmTypeOptions: NerisValueOption[];
  riskReductionFireAlarmTypeOptions: NerisValueOption[];
  riskReductionOtherAlarmTypeOptions: NerisValueOption[];
  riskReductionCookingSuppressionTypeOptions: NerisValueOption[];
  riskReductionSuppressionCoverageOptions: NerisValueOption[];
  nerisIncidentIdPattern: RegExp;
  nerisAidDepartmentIdPattern: RegExp;
  nerisProxyMappedFormFieldIds: Set<string>;
  getDefaultNerisExportSettings: () => NerisExportSettings;
  /** Apparatus from Admin Department Details (unit + unitType) for Resources unit-type auto-fill when incident has no apparatus. */
  apparatusFromDepartmentDetails?: { unit: string; unitId: string; commonName: string; unitType: string }[];
  /** When true, show "Use Narrative Builder" in Narrative section (Phase 3). */
  narrativeBuilderEnabled?: boolean;
  /** Templates for Narrative Builder popup (Phase 2). */
  narrativeTemplates?: NarrativeTemplate[];
}

interface IncidentCompareRow {
  id: string;
  label: string;
  submittedValue: string;
  retrievedValue: string;
  status: "match" | "different";
  helpText?: string;
}

interface NerisDraftAidEntry {
  aidDirection: string;
  aidType: string;
  aidDepartment: string;
}

interface NerisDraftNonFdAidEntry {
  aidDirection: string;
  aidType: string;
}

interface NerisStoredDraft {
  formValues: NerisFormValues;
  reportStatus: string;
  lastSavedAt: string;
  additionalAidEntries: NerisDraftAidEntry[];
  additionalNonFdAidEntries: NerisDraftNonFdAidEntry[];
  reportRemoved?: boolean;
}

interface NerisExportRecord {
  id: string;
  callNumber: string;
  incidentType: string;
  address: string;
  exportedAtIso: string;
  exportedAtLabel: string;
  attemptStatus: "success" | "failed";
  httpStatus: number;
  httpStatusText: string;
  statusLabel: string;
  reportStatusAtExport: string;
  validatorName: string;
  reportWriterName: string;
  submittedEntityId: string;
  submittedDepartmentNerisId: string;
  nerisId: string;
  responseSummary: string;
  responseDetail: string;
  submittedPayloadPreview: string;
}

interface ParsedImportedLocationValues {
  locationState: string;
  locationCountry: string;
  locationPostalCode: string;
  locationCounty: string;
}

interface ResourceUnitEntry {
  id: string;
  unitId: string;
  unitType: string;
  staffing: string;
  responseMode: string;
  transportMode: string;
  dispatchTime: string;
  enrouteTime: string;
  stagedTime: string;
  onSceneTime: string;
  returningTime: string;
  canceledTime: string;
  clearTime: string;
  isCanceledEnroute: boolean;
  isComplete: boolean;
  isExpanded: boolean;
  showTimesEditor: boolean;
  personnel: string;
  showPersonnelSelector: boolean;
  reportWriter: string;
  unitNarrative: string;
  isPrimary: boolean;
}

interface EmergingElectrocutionItem {
  id: string;
  electricalHazardType: string;
  suppressionMethods: string;
}

interface EmergingPowerGenerationItem {
  id: string;
  photovoltaicHazardType: string;
  pvSourceTarget: string;
  suppressionMethods: string;
}

interface FireSuppressionSystemEntry {
  id: string;
  suppressionType: string;
  suppressionCoverage: string;
}

const SECTION_ICONS: Partial<Record<NerisSectionId, LucideIcon>> = {
  core: ClipboardList,
  location: MapPin,
  incidentTimes: Clock,
  resources: Truck,
  narrative: NotebookPen,
  personOwner: User,
  fireRecoveryBilling: Car,
  emergingHazards: Zap,
  hazards: TriangleAlert,
  fire: Flame,
  exposures: Building2,
  riskReduction: ShieldCheck,
  medical: HeartPulse,
  rescuesCasualties: LifeBuoy,
  attachments: Paperclip,
  admin: Settings,
};

const GROUP_ICONS: Record<string, LucideIcon> = {
  "core-incident": FileText,
  "core-dispatch": Radio,
  "core-aid": Handshake,
  "core-people": Users,
  "location-incident": MapPin,
  "location-usage": Building2,
  "emerging-electrocution": Zap,
  "emerging-power": Sun,
  "emerging-notes": NotebookPen,
  "admin-change-history": History,
  "admin-submitted-vs-retrieved": ClipboardList,
  "admin-get-incident-test": FileText,
  "admin-required-matrix": ShieldCheck,
};

/** Missing required items and how many required items exist, using the same rules as Validate. */
interface NerisProgress {
  missing: number;
  total: number;
}

interface AidEntry {
  aidDirection: string;
  aidType: string;
  aidDepartment: string;
}

interface NonFdAidEntry {
  /** Local only — not exported on nonfd_aids. */
  aidDirection: string;
  aidType: string;
}

interface ValidationModalState {
  mode: "issues" | "checkSuccess" | "adminConfirm" | "adminSuccess";
  issues: string[];
  /** Each missing item, so a click can open that field. */
  issueItems?: Array<{ fieldId: string; label: string }>;
  /** First missing field/error key so Fix issues can open that section/group. */
  firstIssueFieldId?: string;
}

const EMPTY_AID_ENTRY: AidEntry = {
  aidDirection: "",
  aidType: "",
  aidDepartment: "",
};

const EMPTY_NONFD_AID_ENTRY: NonFdAidEntry = {
  aidDirection: "",
  aidType: "",
};

function AddUnitControl({
  apparatusFromDept,
  resourceUnits,
  onAdd,
}: {
  apparatusFromDept: { unit: string; unitType: string }[];
  resourceUnits: ResourceUnitEntry[];
  onAdd: (unitId: string) => void;
}) {
  const existing = new Set(resourceUnits.map((r) => r.unitId.trim()).filter(Boolean));
  const available = apparatusFromDept.filter((a) => a.unit.trim() && !existing.has(a.unit.trim()));
  const [selectedUnit, setSelectedUnit] = useState("");
  const [customUnit, setCustomUnit] = useState("");
  const handleAdd = () => {
    const toAdd = (selectedUnit || customUnit.trim()).trim();
    if (!toAdd) return;
    onAdd(toAdd);
    setSelectedUnit("");
    setCustomUnit("");
  };
  return (
    <div className="neris-resource-add-unit-control">
      <select
        id="neris-add-unit-select"
        value={selectedUnit}
        onChange={(e) => setSelectedUnit(e.target.value)}
        className="neris-resource-add-unit-select"
      >
        <option value="">Select unit…</option>
        {available.map((a) => (
          <option key={a.unit} value={a.unit}>
            {a.unit} {a.unitType ? `(${a.unitType})` : ""}
          </option>
        ))}
      </select>
      <input
        type="text"
        placeholder="Or type unit ID"
        value={customUnit}
        onChange={(e) => setCustomUnit(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAdd())}
        className="neris-resource-add-unit-input"
      />
      <button type="button" className="primary-button compact-button" onClick={handleAdd}>
        Add
      </button>
    </div>
  );
}

function NerisSaveIndicator({
  state,
  savedClock,
  onRetry,
}: {
  state: NerisSaveState;
  savedClock: string;
  onRetry: () => void;
}) {
  if (state === "saving") {
    return (
      <span className="ems-save-indicator saving" role="status" aria-live="polite">
        <LoaderCircle size={14} className="ems-spin" aria-hidden="true" /> Saving…
      </span>
    );
  }
  if (state === "pending") {
    return (
      <span className="ems-save-indicator pending" role="status" aria-live="polite">
        Unsaved changes…
      </span>
    );
  }
  if (state === "error") {
    return (
      <span className="ems-save-indicator error" role="status" aria-live="polite">
        Not saved{" "}
        <button type="button" className="link-button" onClick={onRetry}>
          Retry
        </button>
      </span>
    );
  }
  if (state === "conflict") {
    return (
      <span className="ems-save-indicator error" role="status" aria-live="polite">
        Not saved: changed elsewhere
      </span>
    );
  }
  if (!savedClock) {
    return (
      <span className="ems-save-indicator pending" role="status" aria-live="polite">
        Not saved yet
      </span>
    );
  }
  return (
    <span className="ems-save-indicator saved" role="status" aria-live="polite">
      <Check size={14} aria-hidden="true" /> All changes saved {savedClock}
    </span>
  );
}

/** Show an unset 00:00:00 as the grey placeholder so typing starts from an empty box. */
function blankMidnightTime(time: string): string {
  return time === "00:00:00" ? "" : time;
}

function NerisReportFormPage({
  callNumber,
  role,
  username,
  incidentCalls,
  onUpdateIncidentCall,
  onDeleteIncidentCall,
  nerisExportSettings,
  readNerisDraft,
  writeNerisDraft,
  writeNerisDraftOnLeave,
  unlockNerisDraft,
  appendNerisExportRecord,
  onServerExportRecorded,
  parseAssignedUnits,
  inferResourceUnitTypeValue,
  getStaffingValueForUnit,
  nextEmergingHazardItemId,
  nextRiskReductionSuppressionId,
  dedupeAndCleanStrings,
  normalizeNerisEnumValue,
  parseImportedLocationValues,
  toResourceSummaryTime,
  toResourceDateTimeInputValue,
  formatResourceDatePart,
  formatResourceTimePart,
  parseTimeInput24h,
  combineResourceDateTimeFromParts,
  toResourceDateTimeTimestamp,
  addMinutesToResourceDateTime,
  resourceUnitValidationErrorKey,
  countSelectedPersonnel,
  readNerisExportHistory,
  toToneClass,
  toneFromNerisStatus,
  togglePillValue,
  resourcePersonnelOptions: RESOURCE_PERSONNEL_OPTIONS,
  riskReductionYesNoUnknownOptions: RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS,
  riskReductionYesNoOptions: RISK_REDUCTION_YES_NO_OPTIONS,
  riskReductionSmokeAlarmTypeOptions: RISK_REDUCTION_SMOKE_ALARM_TYPE_OPTIONS,
  riskReductionFireAlarmTypeOptions: RISK_REDUCTION_FIRE_ALARM_TYPE_OPTIONS,
  riskReductionOtherAlarmTypeOptions: RISK_REDUCTION_OTHER_ALARM_TYPE_OPTIONS,
  riskReductionCookingSuppressionTypeOptions: RISK_REDUCTION_COOKING_SUPPRESSION_TYPE_OPTIONS,
  riskReductionSuppressionCoverageOptions: RISK_REDUCTION_SUPPRESSION_COVERAGE_OPTIONS,
  nerisIncidentIdPattern: NERIS_INCIDENT_ID_PATTERN,
  nerisAidDepartmentIdPattern: NERIS_AID_DEPARTMENT_ID_PATTERN,
  nerisProxyMappedFormFieldIds: NERIS_PROXY_MAPPED_FORM_FIELD_IDS,
  getDefaultNerisExportSettings,
  apparatusFromDepartmentDetails,
  nerisRequiredFieldOverrides,
  narrativeBuilderEnabled = false,
  narrativeTemplates = [],
}: NerisReportFormPageProps) {
  const timeInputText = (value: string) => blankMidnightTime(formatResourceTimePart(value));
  const permissionGrants = useMyPermissions();
  // Report editors without incident-edit rights still keep units and IDs in the NERIS draft.
  const canEditIncidentRecord = permissionGrants?.["incidents.create"] === true;
  const canManageFields = permissionGrants?.["neris.settings"] === true;
  const [editFieldsMode, setEditFieldsMode] = useState(false);
  const [workflowsOpen, setWorkflowsOpen] = useState(false);
  const [fieldLayout, setFieldLayout] = useState<NerisFieldLayout | null>(null);
  const [customFieldDefinitions, setCustomFieldDefinitions] = useState<CustomFieldDefinition[]>([]);
  const [editingBuiltInField, setEditingBuiltInField] = useState<NerisFieldMetadata | null>(null);
  const [editingCustomField, setEditingCustomField] = useState<NerisCustomPlacement | null>(null);
  const [addingToGroupId, setAddingToGroupId] = useState<string | null>(null);
  const [narrativeBuilderModalOpen, setNarrativeBuilderModalOpen] = useState(false);
  const [narrativeBuilderSelectedId, setNarrativeBuilderSelectedId] = useState<string | null>(null);
  const [narrativeBuilderUserValues, setNarrativeBuilderUserValues] = useState<string[]>([]);
  const [narrativeBuilderQuestionAnswers, setNarrativeBuilderQuestionAnswers] = useState<
    string[]
  >([]);

  const setupRequiredFieldIds = useMemo(
    () =>
      new Set(
        nerisRequiredFieldOverrides.map((fieldId) => {
          if (fieldId === "location_state") return "incident_location_state";
          if (fieldId === "location_postal_code") return "incident_location_zip";
          return fieldId;
        }),
      ),
    [nerisRequiredFieldOverrides],
  );

  useEffect(() => {
    let cancelled = false;
    void getNerisFieldLayout()
      .then((layout) => {
        if (!cancelled) {
          setFieldLayout({
            ...emptyNerisFieldLayout(),
            ...layout,
            workflows: layout.workflows ?? [],
            relaxedRequiredFields: layout.relaxedRequiredFields ?? [],
            fieldButtons: layout.fieldButtons ?? {},
            fieldRules: layout.fieldRules ?? [],
          });
        }
      })
      .catch(() => {
        if (!cancelled) setFieldLayout(emptyNerisFieldLayout());
      });
    void getCustomFields()
      .then((definitions) => {
        if (!cancelled) setCustomFieldDefinitions(definitions);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshCustomFieldDefinitions = useCallback(async () => {
    setCustomFieldDefinitions(await getCustomFields());
  }, []);

  const saveFieldLayout = useCallback(async (next: NerisFieldLayout) => {
    const saved = await saveNerisFieldLayout(next);
    setFieldLayout(saved);
  }, []);

  const [fireRecoveryRequirementSettings, setFireRecoveryRequirementSettings] = useState(() =>
    parseRequirementSettings(null),
  );
  const [personAffiliationOptions, setPersonAffiliationOptions] = useState<string[]>([
    "driver",
    "passenger",
    "billing owner",
    "maintenance",
  ]);
  useEffect(() => {
    let cancelled = false;
    void fetch("/api/department-details")
      .then((response) => (response.ok ? response.json() : null))
      .then((json: { data?: Record<string, unknown> } | null) => {
        if (cancelled) return;
        setFireRecoveryRequirementSettings(
          parseRequirementSettings(json?.data?.fireRecoveryFieldRequirements),
        );
        const raw = json?.data?.personAffiliationOptions;
        if (Array.isArray(raw)) {
          const options = raw.map((value) => String(value ?? "").trim()).filter(Boolean);
          if (options.length > 0) setPersonAffiliationOptions(options);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  const navigate = useNavigate();
  useEffect(() => {
    document.body.classList.add("neris-ehr-open");
    return () => document.body.classList.remove("neris-ehr-open");
  }, []);
  const detail =
    getIncidentCallDetail(callNumber) ??
    (() => {
      const summary = incidentCalls.find(
        (entry) => entry.callNumber === callNumber && !entry.deletedAt,
      );
      if (!summary) {
        return null;
      }
      const assignedList = summary.assignedUnits
        ? parseAssignedUnits(summary.assignedUnits)
        : [];
      const apparatusFromAssigned = assignedList.map((unit) => ({
        unit,
        unitType: "",
        status: "",
        crew: "",
        eta: "",
      }));
      return {
        ...summary,
        mapReference: "Pending GIS sync",
        reportedBy: String(summary.reportedBy ?? "").trim(),
        callbackNumber: String(summary.callbackNumber ?? "").trim(),
        apparatus: apparatusFromAssigned,
        dispatchNotes: [],
      };
    })();
  const detailForSideEffects = detail ?? {
    callNumber,
    incidentType: "",
    address: "",
    receivedAt: "",
    assignedUnits: "",
  };
  const persistedDraft = useMemo(() => readNerisDraft(callNumber), [callNumber, readNerisDraft]);
  const defaultFormValues = useMemo(
    () =>
      createDefaultNerisFormValues({
        callNumber: String(detail?.callNumber ?? callNumber).trim() || callNumber,
        incidentInternalId:
          String(
            detail?.incident_internal_id ??
              detail?.incidentNumber ??
              detail?.callNumber ??
              callNumber,
          ).trim() || callNumber,
        dispatchInternalId:
          String(detail?.dispatch_internal_id ?? detail?.dispatchNumber ?? "").trim() || "",
        incidentType: detail?.incidentType,
        receivedAt: detail?.receivedAt,
        address: detail?.address,
        initialDispatchCode: String(detail?.initialDispatchCode ?? "").trim(),
      }),
    [
      callNumber,
      detail?.incidentType,
      detail?.receivedAt,
      detail?.address,
      detail?.callNumber,
      detail?.incident_internal_id,
      detail?.incidentNumber,
      detail?.dispatch_internal_id,
      detail?.dispatchNumber,
      detail?.initialDispatchCode,
    ],
  );
  const [searchParams] = useSearchParams();
  const [activeSectionId, setActiveSectionId] = useState<NerisSectionId>(() => {
    const requested = searchParams.get("section");
    const allowed: NerisSectionId[] = [
      "core",
      "narrative",
      "location",
      "personOwner",
      "fireRecoveryBilling",
      "incidentTimes",
      "resources",
      "emergingHazards",
      "hazards",
      "fire",
      "exposures",
      "riskReduction",
      "medical",
      "rescuesCasualties",
      "attachments",
      "admin",
    ];
    return allowed.includes(requested as NerisSectionId) ? (requested as NerisSectionId) : "core";
  });
  const [showRequiredOnly, setShowRequiredOnly] = useState(false);
  const [activeGroupId, setActiveGroupId] = useState("");
  const groupSpyPausedUntilRef = useRef(0);
  const pendingFixJumpRef = useRef<{
    sectionId: NerisSectionId;
    groupId?: string;
    fieldId?: string;
  } | null>(null);
  const [fixJumpSeq, setFixJumpSeq] = useState(0);
  const ehrHeaderRef = useRef<HTMLElement | null>(null);
  const [ehrHeaderHeight, setEhrHeaderHeight] = useState(124);
  const [reportStatus, setReportStatus] = useState<string>(() =>
    persistedDraft?.reportStatus ?? "Draft",
  );
  const isLocked =
    reportStatus === "In Review" || reportStatus === "Exported";
  const canEdit = !isLocked;
  const canUnlock =
    reportStatus === "In Review" || (reportStatus === "Exported" && isAdminOrHigher(role));
  const [changeHistory, setChangeHistory] = useState<NerisReportChangeEntry[]>([]);
  const [formValues, setFormValues] = useState<NerisFormValues>(() =>
    ensureStructuredLocations(
      repairFallbackCallTimes(
        {
          ...defaultFormValues,
          ...(persistedDraft?.formValues ?? {}),
        },
        defaultFormValues,
      ),
    ),
  );
  const adminRequiredFieldIds = useMemo(
    () => nerisAdminRequiredIds(fieldLayout, formValues, setupRequiredFieldIds),
    [setupRequiredFieldIds, fieldLayout, formValues],
  );
  const relaxedRequiredFieldIds = useMemo(() => nerisRelaxedIds(fieldLayout), [fieldLayout]);
  const [incidentLocationOpen, setIncidentLocationOpen] = useState(true);
  const autoFillSeedRef = useRef<NerisFormValues>({ ...defaultFormValues });
  const userEditedReportRef = useRef(false);
  useEffect(() => {
    if (userEditedReportRef.current) return;
    autoFillSeedRef.current = { ...formValues };
  }, [formValues]);
  const lastSyncedIncidentIdPair = useRef("");
  const previousIncidentIdPair = useRef("");
  const hasInitializedIncidentIdSync = useRef(false);

  useEffect(() => {
    const incidentInternalId = String(formValues.incident_internal_id ?? "").trim();
    const dispatchInternalId = String(formValues.dispatch_internal_id ?? "").trim();
    const syncPair = `${incidentInternalId}::${dispatchInternalId}`;
    if (!hasInitializedIncidentIdSync.current) {
      hasInitializedIncidentIdSync.current = true;
      previousIncidentIdPair.current = syncPair;
      lastSyncedIncidentIdPair.current = syncPair;
      return;
    }
    if (previousIncidentIdPair.current === syncPair) {
      return;
    }
    previousIncidentIdPair.current = syncPair;
    if (lastSyncedIncidentIdPair.current === syncPair) {
      return;
    }
    const detailIncidentInternalId = String(
      detail?.incident_internal_id ?? detail?.incidentNumber ?? "",
    ).trim();
    const detailDispatchInternalId = String(
      detail?.dispatch_internal_id ?? detail?.dispatchNumber ?? "",
    ).trim();
    if (
      detailIncidentInternalId === incidentInternalId &&
      detailDispatchInternalId === dispatchInternalId
    ) {
      lastSyncedIncidentIdPair.current = syncPair;
      return;
    }
    if (!canEditIncidentRecord) return;
    onUpdateIncidentCall(callNumber, {
      incident_internal_id: incidentInternalId,
      dispatch_internal_id: dispatchInternalId,
      incidentNumber: incidentInternalId,
      dispatchNumber: dispatchInternalId,
    });
    lastSyncedIncidentIdPair.current = syncPair;
  }, [
    callNumber,
    canEditIncidentRecord,
    detail?.dispatchNumber,
    detail?.dispatch_internal_id,
    detail?.incidentNumber,
    detail?.incident_internal_id,
    formValues.dispatch_internal_id,
    formValues.incident_internal_id,
    onUpdateIncidentCall,
  ]);
  const [sectionErrors, setSectionErrors] = useState<Record<string, string>>({});
  const [validationModal, setValidationModal] = useState<ValidationModalState | null>(
    null,
  );
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [printSummaryOpen, setPrintSummaryOpen] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [conflictDialogOpen, setConflictDialogOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isFetchingIncidentTest, setIsFetchingIncidentTest] = useState(false);
  const [incidentTestResponseDetail, setIncidentTestResponseDetail] = useState("");
  const [incidentCompareRows, setIncidentCompareRows] = useState<IncidentCompareRow[]>([]);
  const [unmappedFilledFieldLabels, setUnmappedFilledFieldLabels] = useState<string[]>([]);
  const [lastSavedAt, setLastSavedAt] = useState<string>(
    () => persistedDraft?.lastSavedAt ?? "Not saved",
  );
  const [saveState, setSaveState] = useState<NerisSaveState>("saved");

  useEffect(() => {
    if (!callNumber || !isAdminOrHigher(role)) {
      setChangeHistory([]);
      return;
    }
    let cancelled = false;
    getNerisDraftHistory(callNumber)
      .then((rows) => {
        if (!cancelled) setChangeHistory(rows);
      })
      .catch(() => {
        if (!cancelled) setChangeHistory([]);
      });
    return () => {
      cancelled = true;
    };
  }, [callNumber, reportStatus, lastSavedAt, role]);
  const [additionalAidEntries, setAdditionalAidEntries] = useState<AidEntry[]>(() =>
    (persistedDraft?.additionalAidEntries ?? []).map((entry) => ({
      aidDirection: entry.aidDirection,
      aidType: entry.aidType,
      aidDepartment: entry.aidDepartment,
    })),
  );
  const [additionalNonFdAidEntries, setAdditionalNonFdAidEntries] = useState<NonFdAidEntry[]>(() =>
    (persistedDraft?.additionalNonFdAidEntries ?? []).map((entry) => ({
      aidDirection: entry.aidDirection ?? "",
      aidType: entry.aidType,
    })),
  );
  const [pendingAdditionalAid, setPendingAdditionalAid] = useState<"fd" | "nonfd" | null>(null);
  const [personnelOptionsFromApi, setPersonnelOptionsFromApi] = useState<NerisValueOption[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/users")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; users?: Array<{ id?: string; username?: string; name?: string }> } | null) => {
        if (cancelled || !data?.ok || !data?.users || !Array.isArray(data.users)) {
          return;
        }
        const options: NerisValueOption[] = data.users
          .filter((u) => String(u?.username ?? "").trim().length > 0)
          .map((u) => ({
            value: String(u.username ?? u.id ?? "").trim(),
            label: String(u.name ?? u.username ?? "").trim() || String(u.username ?? "").trim(),
          }))
          .filter((o) => o.value.length > 0);
        setPersonnelOptionsFromApi(options);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  const effectivePersonnelOptions = personnelOptionsFromApi ?? RESOURCE_PERSONNEL_OPTIONS;
  const [aidDepartmentOptions, setAidDepartmentOptions] = useState<NerisValueOption[]>(() =>
    getNerisValueOptions("aid_department"),
  );
  const [showDirectionOfTravelField, setShowDirectionOfTravelField] = useState<boolean>(
    () =>
      (persistedDraft?.formValues.location_direction_of_travel ?? "").trim().length >
      0,
  );
  const [showCrossStreetTypeField, setShowCrossStreetTypeField] = useState<boolean>(
    () =>
      (persistedDraft?.formValues.location_cross_street_type ?? "").trim().length > 0 ||
      (persistedDraft?.formValues.location_cross_street_name ?? "").trim().length > 0,
  );
  const locationStateOptionValues = useMemo(
    () => new Set(getNerisValueOptions("state").map((option) => option.value)),
    [],
  );
  const locationCountryOptionValues = useMemo(
    () => new Set(getNerisValueOptions("country").map((option) => option.value)),
    [],
  );

  type PersonOwnerAddress = {
    streetHighwayName: string;
    poBox: string;
    apartmentNumber: string;
    city: string;
    state: string;
    zipCode: string;
  };

  type PersonOwnerPerson = {
    firstName: string;
    lastName: string;
    businessName: string;
    phone: string;
    affiliation: string;
    address: PersonOwnerAddress;
  };

  type PersonOwnerOwner = {
    firstName: string;
    lastName: string;
    businessName: string;
    phone: string;
    address: PersonOwnerAddress;
  };

  const fillPersonAddressSameAsIncident = async () => {
    const parsed = personOwnerAddressFromIncidentValues(formValues);
    setPersonOwnerAddPersonDraft((prev) => ({
      ...prev,
      address: parsed,
    }));

    const lookupAddress =
      composeAddressLine(
        parsed.streetHighwayName,
        parsed.city,
        parsed.state,
        parsed.zipCode,
      ) ||
      String(formValues.incident_location_address ?? "").trim() ||
      String(formValues.dispatch_location_address ?? "").trim();
    if (!lookupAddress) return;
    if (parsed.city.trim() && parsed.state.trim() && parsed.zipCode.trim()) return;

    try {
      const found = await geocodeAddress(lookupAddress);
      const foundCity = String(found.city ?? "").trim();
      const foundState = toUsAddressStateCode(String(found.state ?? ""));
      const foundZip = String(found.zip ?? "").trim();
      if (!foundCity && !foundState && !foundZip) return;
      setPersonOwnerAddPersonDraft((prev) => {
        const street = prev.address.streetHighwayName.trim() || parsed.streetHighwayName;
        const city = prev.address.city.trim() || foundCity;
        const existingState = toUsAddressStateCode(prev.address.state);
        const existingLooksLikeSuffix =
          Boolean(existingState) && stateLooksLikeStreetSuffix(street, existingState);
        const state =
          foundState || (existingLooksLikeSuffix ? "" : existingState) || "";
        const zipCode = prev.address.zipCode.trim() || foundZip;
        return {
          ...prev,
          address: {
            ...prev.address,
            streetHighwayName: street,
            city,
            state,
            zipCode,
          },
        };
      });
    } catch {
      // Census is optional; keep the local parse.
    }
  };
  const responseModeOptions = useMemo(() => getNerisValueOptions("response_mode"), []);
  const unitTypeOptions = useMemo(() => getNerisValueOptions("unit_type"), []);
  const resourceFallbackDate = (formValues.incident_onset_date ?? "").trim() || "2026-02-18";
  const apparatusFromDept = useMemo(
    () => apparatusFromDepartmentDetails ?? [],
    [apparatusFromDepartmentDetails],
  );
  /** Options for the Add-unit dropdown: incident-assigned + all department apparatus (so user can add any unit). */
  const availableResourceUnitOptions = useMemo(() => {
    const fromDetail =
      detail?.apparatus?.map((a) => a.unit) ?? [];
    const fromAssigned = detail ? parseAssignedUnits(detail.assignedUnits) : [];
    const fromDept = apparatusFromDept.flatMap((a) => [a.unit, a.unitId].filter(Boolean));
    const units = dedupeAndCleanStrings([...fromDetail, ...fromAssigned, ...fromDept]);
    return units.map((unitId) => ({
      value: unitId,
      label: unitId,
    }));
  }, [dedupeAndCleanStrings, detail, parseAssignedUnits, apparatusFromDept]);
  /** Only incident-assigned units: used for default Resources list so we don't show all department apparatus. */
  const incidentAssignedResourceUnitOptions = useMemo(() => {
    const fromDetail = detail?.apparatus?.map((a) => a.unit) ?? [];
    const fromAssigned = detail ? parseAssignedUnits(detail.assignedUnits) : [];
    const units = dedupeAndCleanStrings([...fromDetail, ...fromAssigned]);
    return units.map((unitId) => ({ value: unitId, label: unitId }));
  }, [dedupeAndCleanStrings, detail, parseAssignedUnits]);
  const apparatusByResourceUnitId = useMemo(() => {
    const map = new Map<string, { unitType: string }>();
    for (const a of apparatusFromDept) {
      const ut = a.unitType?.trim() ?? "";
      if (a.unit.trim()) map.set(a.unit.trim(), { unitType: ut });
      if (a.unitId.trim() && a.unitId.trim() !== a.unit.trim()) map.set(a.unitId.trim(), { unitType: ut });
      if (a.commonName.trim() && a.commonName.trim() !== a.unit.trim()) map.set(a.commonName.trim(), { unitType: ut });
    }
    if (detail?.apparatus) {
      for (const apparatus of detail.apparatus) {
        const u = String(apparatus.unit ?? "").trim();
        if (u) map.set(u, { unitType: String(apparatus.unitType ?? "").trim() });
      }
    }
    return map;
  }, [detail, apparatusFromDept]);
  const defaultResourceUnits = useMemo<ResourceUnitEntry[]>(() => {
    if (!incidentAssignedResourceUnitOptions.length) {
      return [];
    }

    return incidentAssignedResourceUnitOptions.map((option, index) => {
      const source = apparatusByResourceUnitId.get(option.value);
      return {
        id: `resource-${index}-${option.value.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`,
        unitId: option.value,
        unitType: inferResourceUnitTypeValue(option.value, source?.unitType, unitTypeOptions),
        staffing: getStaffingValueForUnit(option.value, ""),
        responseMode: "",
        transportMode: "",
        dispatchTime: toResourceDateTimeInputValue(detail?.receivedAt ?? "", resourceFallbackDate),
        enrouteTime: "",
        stagedTime: "",
        onSceneTime: "",
        returningTime: "",
        canceledTime: "",
        clearTime: "",
        isCanceledEnroute: false,
        isComplete: false,
        isExpanded: index === 0,
        showTimesEditor: false,
        personnel: "",
        showPersonnelSelector: false,
        reportWriter: "",
        unitNarrative: "",
        isPrimary: index === 0,
      };
    });
  }, [
    incidentAssignedResourceUnitOptions,
    apparatusByResourceUnitId,
    unitTypeOptions,
    detail?.receivedAt,
    resourceFallbackDate,
    inferResourceUnitTypeValue,
    getStaffingValueForUnit,
    toResourceDateTimeInputValue,
  ]);
  const persistedResourceUnits = useMemo<ResourceUnitEntry[]>(() => {
    const rawValue = persistedDraft?.formValues.resource_units_json;
    if (!rawValue) {
      return [];
    }

    try {
      const parsed = JSON.parse(rawValue) as Array<Partial<ResourceUnitEntry>>;
      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed.map((item, index) => {
        const unitId = item.unitId?.trim() ?? "";
        const personnel = item.personnel?.trim() ?? "";
        const normalizedUnitType =
          item.unitType?.trim() ??
          inferResourceUnitTypeValue(unitId, undefined, unitTypeOptions);
        return {
          id:
            item.id?.trim() ||
            `resource-persisted-${index}-${unitId.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`,
          unitId,
          unitType: normalizedUnitType,
          staffing: getStaffingValueForUnit(unitId, personnel),
          responseMode: item.responseMode?.trim() ?? "",
          transportMode: item.transportMode?.trim() ?? "",
          dispatchTime: toResourceDateTimeInputValue(
            item.dispatchTime?.trim() ?? detail?.receivedAt ?? "",
            resourceFallbackDate,
          ),
          enrouteTime: toResourceDateTimeInputValue(
            item.enrouteTime?.trim() ?? "",
            resourceFallbackDate,
          ),
          stagedTime: toResourceDateTimeInputValue(
            item.stagedTime?.trim() ?? "",
            resourceFallbackDate,
          ),
          onSceneTime: toResourceDateTimeInputValue(
            item.onSceneTime?.trim() ?? "",
            resourceFallbackDate,
          ),
          returningTime: toResourceDateTimeInputValue(
            item.returningTime?.trim() ?? "",
            resourceFallbackDate,
          ),
          canceledTime: toResourceDateTimeInputValue(
            item.canceledTime?.trim() ?? "",
            resourceFallbackDate,
          ),
          clearTime: toResourceDateTimeInputValue(item.clearTime?.trim() ?? "", resourceFallbackDate),
          isCanceledEnroute: Boolean(item.isCanceledEnroute),
          isComplete: Boolean(item.isComplete),
          isExpanded: Boolean(item.isExpanded),
          showTimesEditor: Boolean(item.showTimesEditor),
          personnel,
          showPersonnelSelector: Boolean(item.showPersonnelSelector),
          reportWriter: item.reportWriter?.trim() ?? "",
          unitNarrative: item.unitNarrative ?? "",
          isPrimary: Boolean(item.isPrimary),
        };
      });
    } catch {
      return [];
    }
  }, [
    persistedDraft?.formValues.resource_units_json,
    detail?.receivedAt,
    unitTypeOptions,
    resourceFallbackDate,
    inferResourceUnitTypeValue,
    getStaffingValueForUnit,
    toResourceDateTimeInputValue,
  ]);
  const [resourceUnits, setResourceUnits] = useState<ResourceUnitEntry[]>(
    () => (persistedResourceUnits.length ? persistedResourceUnits : defaultResourceUnits),
  );
  const [pendingResourceUnitSave, setPendingResourceUnitSave] = useState<Partial<NerisFormValues> | null>(
    null,
  );
  const [emergingElectrocutionItems, setEmergingElectrocutionItems] = useState<
    EmergingElectrocutionItem[]
  >(() => {
    const stored = persistedDraft?.formValues.emerging_haz_electrocution_items_json;
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as Array<{
          electricalHazardType?: string;
          suppressionMethods?: string;
        }>;
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((item) => ({
            id: nextEmergingHazardItemId("electrocution"),
            electricalHazardType: item.electricalHazardType?.trim() ?? "",
            suppressionMethods: item.suppressionMethods?.trim() ?? "",
          }));
        }
      } catch {
        // Ignore malformed persisted values and fall back to legacy fields.
      }
    }

    const legacyElectricalHazardType =
      persistedDraft?.formValues.emerg_haz_electric_type?.trim() ?? "";
    const legacySuppressionMethods =
      persistedDraft?.formValues.emerg_haz_suppression_methods?.trim() ?? "";
    if (legacyElectricalHazardType || legacySuppressionMethods) {
      return [
        {
          id: nextEmergingHazardItemId("electrocution"),
          electricalHazardType: legacyElectricalHazardType,
          suppressionMethods: legacySuppressionMethods,
        },
      ];
    }

    return [];
  });
  const [emergingPowerGenerationItems, setEmergingPowerGenerationItems] = useState<
    EmergingPowerGenerationItem[]
  >(() => {
    const stored = persistedDraft?.formValues.emerging_haz_power_generation_items_json;
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as Array<{
          photovoltaicHazardType?: string;
          pvSourceTarget?: string;
          suppressionMethods?: string;
        }>;
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((item) => ({
            id: nextEmergingHazardItemId("power-generation"),
            photovoltaicHazardType: item.photovoltaicHazardType?.trim() ?? "",
            pvSourceTarget: item.pvSourceTarget?.trim() ?? "",
            suppressionMethods: item.suppressionMethods?.trim() ?? "",
          }));
        }
      } catch {
        // Ignore malformed persisted values and fall back to legacy fields.
      }
    }

    const legacyPvHazardType = persistedDraft?.formValues.emerg_haz_pv_type?.trim() ?? "";
    const legacyPvSourceTarget =
      persistedDraft?.formValues.emerg_haz_pv_source_target?.trim() ?? "";
    const legacySuppressionMethods =
      persistedDraft?.formValues.emerg_haz_suppression_methods?.trim() ?? "";
    if (legacyPvHazardType || legacyPvSourceTarget || legacySuppressionMethods) {
      return [
        {
          id: nextEmergingHazardItemId("power-generation"),
          photovoltaicHazardType: legacyPvHazardType,
          pvSourceTarget: legacyPvSourceTarget,
          suppressionMethods: legacySuppressionMethods,
        },
      ];
    }

    return [];
  });
  const pvSourceTargetOptions = useMemo(
    () =>
      getNerisValueOptions("source_target").filter((option) =>
        ["SOURCE", "TARGET", "UNKNOWN"].includes(option.value),
      ),
    [],
  );
  const [riskReductionSuppressionSystems, setRiskReductionSuppressionSystems] = useState<
    FireSuppressionSystemEntry[]
  >(() => {
    const stored = persistedDraft?.formValues.risk_reduction_fire_suppression_systems_json;
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as Array<{
          suppressionType?: string;
          suppressionCoverage?: string;
        }>;
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((item) => ({
            id: nextRiskReductionSuppressionId(),
            suppressionType: item.suppressionType?.trim() ?? "",
            suppressionCoverage: item.suppressionCoverage?.trim() ?? "",
          }));
        }
      } catch {
        // Ignore malformed persisted values and fall back to legacy fields.
      }
    }

    const legacySuppressionType = persistedDraft?.formValues.fire_suppression_types?.trim() ?? "";
    const legacySuppressionCoverage =
      persistedDraft?.formValues.fire_suppression_operation?.trim() ?? "";
    if (legacySuppressionType || legacySuppressionCoverage) {
      return [
        {
          id: nextRiskReductionSuppressionId(),
          suppressionType: legacySuppressionType,
          suppressionCoverage: legacySuppressionCoverage,
        },
      ];
    }

    return [];
  });
  const riskReductionCompletedValue = (formValues.risk_reduction_completed ?? "").trim();
  const riskReductionFollowUpValue = (formValues.risk_reduction_follow_up_required ?? "").trim();
  const riskReductionContactMadeValue = (formValues.risk_reduction_contacts_made ?? "").trim();
  const riskReductionSmokeAlarmPresentValue = (
    formValues.risk_reduction_smoke_alarm_present ?? ""
  ).trim();
  const riskReductionSmokeAlarmWorkingValue = (
    formValues.risk_reduction_smoke_alarm_working ?? ""
  ).trim();
  const riskReductionFireAlarmPresentValue = (
    formValues.risk_reduction_fire_alarm_present ?? ""
  ).trim();
  const riskReductionOtherAlarmPresentValue = (
    formValues.risk_reduction_other_alarm_present ?? ""
  ).trim();
  const riskReductionFireSuppressionPresentValue = (
    formValues.risk_reduction_fire_suppression_present ?? ""
  ).trim();
  const riskReductionCookingSuppressionPresentValue = (
    formValues.risk_reduction_cooking_suppression_present ?? ""
  ).trim();

  const personOwnerPersons = useMemo<PersonOwnerPerson[]>(() => {
    const raw = formValues.person_owner_persons_json ?? "";
    if (!raw.trim()) return [];
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((p) => {
          const maybe = p as Partial<PersonOwnerPerson>;
          const address = (maybe.address ?? {}) as Partial<PersonOwnerAddress>;
          const normalizedAddress: PersonOwnerAddress = {
            streetHighwayName: String(address.streetHighwayName ?? ""),
            poBox: String(address.poBox ?? ""),
            apartmentNumber: String(address.apartmentNumber ?? ""),
            city: String(address.city ?? ""),
            state: String(address.state ?? ""),
            zipCode: String(address.zipCode ?? ""),
          };
          return {
            firstName: String(maybe.firstName ?? ""),
            lastName: String(maybe.lastName ?? ""),
            businessName: String(maybe.businessName ?? ""),
            phone: String(maybe.phone ?? ""),
            affiliation: String(maybe.affiliation ?? ""),
            address: normalizedAddress,
          };
        })
        .filter((p) => (p.firstName + p.lastName).trim().length > 0);
    } catch {
      return [];
    }
  }, [formValues.person_owner_persons_json]);
  const personOwnerOwners = useMemo<PersonOwnerOwner[]>(() => {
    const raw = formValues.person_owner_owners_json ?? "";
    if (!raw.trim()) return [];
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((p) => {
          const maybe = p as Partial<PersonOwnerOwner>;
          const address = (maybe.address ?? {}) as Partial<PersonOwnerAddress>;
          const normalizedAddress: PersonOwnerAddress = {
            streetHighwayName: String(address.streetHighwayName ?? ""),
            poBox: String(address.poBox ?? ""),
            apartmentNumber: String(address.apartmentNumber ?? ""),
            city: String(address.city ?? ""),
            state: String(address.state ?? ""),
            zipCode: String(address.zipCode ?? ""),
          };
          return {
            firstName: String(maybe.firstName ?? ""),
            lastName: String(maybe.lastName ?? ""),
            businessName: String(maybe.businessName ?? ""),
            phone: String(maybe.phone ?? ""),
            address: normalizedAddress,
          };
        })
        .filter((p) => (p.firstName + p.lastName).trim().length > 0);
    } catch {
      return [];
    }
  }, [formValues.person_owner_owners_json]);
  const [personOwnerAddPersonModalOpen, setPersonOwnerAddPersonModalOpen] = useState(false);
  const [personOwnerAddPersonDraft, setPersonOwnerAddPersonDraft] = useState<PersonOwnerPerson>(() => ({
    firstName: "",
    lastName: "",
    businessName: "",
    phone: "",
    affiliation: "",
    address: {
      streetHighwayName: "",
      poBox: "",
      apartmentNumber: "",
      city: "",
      state: "",
      zipCode: "",
    },
  }));
  const [personOwnerEditIndex, setPersonOwnerEditIndex] = useState<number | null>(null);
  const [riskReductionCopyOpen, setRiskReductionCopyOpen] = useState(false);
  const [riskReductionCopyNote, setRiskReductionCopyNote] = useState("");
  const resetPersonOwnerAddPersonDraft = () => {
    setPersonOwnerEditIndex(null);
    setPersonOwnerAddPersonDraft({
      firstName: "",
      lastName: "",
      businessName: "",
      phone: "",
      affiliation: "",
      address: {
        streetHighwayName: "",
        poBox: "",
        apartmentNumber: "",
        city: "",
        state: "",
        zipCode: "",
      },
    });
  };
  const [propertyContactPickerOpen, setPropertyContactPickerOpen] = useState(false);
  const openAddPersonModal = () => {
    resetPersonOwnerAddPersonDraft();
    setPersonOwnerAddPersonModalOpen(true);
  };
  const openEditPersonModal = (index: number) => {
    const person = personOwnerPersons[index];
    if (!person) return;
    setPersonOwnerEditIndex(index);
    setPersonOwnerAddPersonDraft(person);
    setPersonOwnerAddPersonModalOpen(true);
  };
  const buildPersonOwnerFormOverrides = useCallback(
    (persons: PersonOwnerPerson[], owners: PersonOwnerOwner[]): Partial<NerisFormValues> => {
      const join = (values: string[]) =>
        values
          .map((value) => value.trim())
          .filter((value) => value.length > 0)
          .join(" | ");
      return {
        person_owner_persons_json: JSON.stringify(persons),
        person_owner_owners_json: JSON.stringify(owners),
        person_owner_person_first_name: join(persons.map((p) => p.firstName)),
        person_owner_person_last_name: join(persons.map((p) => p.lastName)),
        person_owner_person_business_name: join(persons.map((p) => p.businessName)),
        person_owner_person_phone: join(persons.map((p) => p.phone)),
        person_owner_person_affiliation: join(persons.map((p) => p.affiliation)),
        person_owner_person_address_street: join(persons.map((p) => p.address.streetHighwayName)),
        person_owner_person_address_po_box: join(persons.map((p) => p.address.poBox)),
        person_owner_person_address_apartment: join(persons.map((p) => p.address.apartmentNumber)),
        person_owner_person_address_city: join(persons.map((p) => p.address.city)),
        person_owner_person_address_state: join(persons.map((p) => p.address.state)),
        person_owner_person_address_zip: join(persons.map((p) => p.address.zipCode)),
        person_owner_owner_first_name: join(owners.map((o) => o.firstName)),
        person_owner_owner_last_name: join(owners.map((o) => o.lastName)),
        person_owner_owner_business_name: join(owners.map((o) => o.businessName)),
        person_owner_owner_phone: join(owners.map((o) => o.phone)),
        person_owner_owner_address_street: join(owners.map((o) => o.address.streetHighwayName)),
        person_owner_owner_address_po_box: join(owners.map((o) => o.address.poBox)),
        person_owner_owner_address_apartment: join(owners.map((o) => o.address.apartmentNumber)),
        person_owner_owner_address_city: join(owners.map((o) => o.address.city)),
        person_owner_owner_address_state: join(owners.map((o) => o.address.state)),
        person_owner_owner_address_zip: join(owners.map((o) => o.address.zipCode)),
        person_owner_owner_insurance_company: "",
        person_owner_vehicles_json: "[]",
        person_owner_vehicle_type: "",
        person_owner_vehicle_make: "",
        person_owner_vehicle_model: "",
        person_owner_vehicle_color: "",
        person_owner_vehicle_year: "",
        person_owner_vehicle_vin: "",
        person_owner_vehicle_license_plate: "",
        person_owner_vehicle_state: "",
        person_owner_vehicle_license_plate_expires: "",
        person_owner_vehicle_persons_involved: "",
        person_owner_vehicle_uninsured: "",
        person_owner_vehicle_insured_name: "",
        person_owner_vehicle_policy_number: "",
        person_owner_vehicle_policy_type: "",
        person_owner_vehicle_claim_number: "",
        person_owner_vehicle_insurance_company_name: "",
        person_owner_vehicle_insurance_company_phone: "",
        person_owner_vehicle_insurance_company_address: "",
        person_owner_vehicle_insurance_company_email: "",
        person_owner_vehicle_insurance_agent_name: "",
        person_owner_vehicle_insurance_agent_company: "",
        person_owner_vehicle_insurance_agent_address: "",
        person_owner_vehicle_insurance_agent_phone: "",
        person_owner_vehicle_law_enforcement_officer: "",
        person_owner_vehicle_police_report_file_number: "",
        person_owner_vehicle_number_of_occupants: "",
        person_owner_vehicle_number_of_injuries: "",
        person_owner_vehicle_number_of_fatalities: "",
        person_owner_vehicle_notes: "",
      };
    },
    [],
  );

  const [activeResourcePersonnelUnitId, setActiveResourcePersonnelUnitId] = useState<string | null>(
    null,
  );
  /** While user is typing a resource time, hold raw value so cursor doesn't jump (parse on blur). */
  const [resourceTimeDraft, setResourceTimeDraft] = useState<{ key: string; value: string } | null>(
    null,
  );
  /** While user is typing an Incident Times/Core time, hold raw value so cursor doesn't jump (parse on blur). */
  const [incidentTimeDraft, setIncidentTimeDraft] = useState<{ key: string; value: string } | null>(
    null,
  );
  const activeResourcePersonnelUnit = useMemo(
    () =>
      activeResourcePersonnelUnitId
        ? resourceUnits.find((unit) => unit.id === activeResourcePersonnelUnitId) ?? null
        : null,
    [activeResourcePersonnelUnitId, resourceUnits],
  );
  const personnelAssignedToOtherUnits = useMemo(() => {
    if (!activeResourcePersonnelUnitId) {
      return new Set<string>();
    }
    const assigned = new Set<string>();
    resourceUnits.forEach((unit) => {
      if (unit.id === activeResourcePersonnelUnitId) {
        return;
      }
      unit.personnel
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0)
        .forEach((entry) => assigned.add(entry));
    });
    return assigned;
  }, [activeResourcePersonnelUnitId, resourceUnits]);

  const hasAppliedDefaultResourceUnitsForCall = useRef<string | null>(null);
  useEffect(() => {
    if (persistedResourceUnits.length > 0) {
      hasAppliedDefaultResourceUnitsForCall.current = null;
      return;
    }
    if (hasAppliedDefaultResourceUnitsForCall.current === callNumber) {
      return;
    }
    hasAppliedDefaultResourceUnitsForCall.current = callNumber;
    setResourceUnits(defaultResourceUnits);
  }, [callNumber, defaultResourceUnits, persistedResourceUnits.length]);

  useEffect(() => {
    if (activeResourcePersonnelUnitId && !activeResourcePersonnelUnit) {
      setActiveResourcePersonnelUnitId(null);
    }
  }, [activeResourcePersonnelUnitId, activeResourcePersonnelUnit]);

  useEffect(() => {
    const className = "resource-personnel-modal-open";
    if (activeResourcePersonnelUnitId) {
      document.body.classList.add(className);
    } else {
      document.body.classList.remove(className);
    }
    return () => {
      document.body.classList.remove(className);
    };
  }, [activeResourcePersonnelUnitId]);

  useEffect(() => {
    const serializedElectrocutionItems = JSON.stringify(
      emergingElectrocutionItems.map((item) => ({
        electricalHazardType: item.electricalHazardType,
        suppressionMethods: item.suppressionMethods,
      })),
    );
    const serializedPowerGenerationItems = JSON.stringify(
      emergingPowerGenerationItems.map((item) => ({
        photovoltaicHazardType: item.photovoltaicHazardType,
        pvSourceTarget: item.pvSourceTarget,
        suppressionMethods: item.suppressionMethods,
      })),
    );
    const primaryElectrocutionItem = emergingElectrocutionItems[0];
    const primaryPowerGenerationItem = emergingPowerGenerationItems[0];
    const defaultSuppressionMethods =
      primaryElectrocutionItem?.suppressionMethods ||
      primaryPowerGenerationItem?.suppressionMethods ||
      "";

    setFormValues((previous) => {
      if (
        (previous.emerging_haz_electrocution_items_json ?? "") ===
          serializedElectrocutionItems &&
        (previous.emerging_haz_power_generation_items_json ?? "") ===
          serializedPowerGenerationItems &&
        (previous.emerg_haz_electric_type ?? "") ===
          (primaryElectrocutionItem?.electricalHazardType ?? "") &&
        (previous.emerg_haz_pv_type ?? "") ===
          (primaryPowerGenerationItem?.photovoltaicHazardType ?? "") &&
        (previous.emerg_haz_pv_source_target ?? "") ===
          (primaryPowerGenerationItem?.pvSourceTarget ?? "") &&
        (previous.emerg_haz_suppression_methods ?? "") === defaultSuppressionMethods
      ) {
        return previous;
      }

      return {
        ...previous,
        emerging_haz_electrocution_items_json: serializedElectrocutionItems,
        emerging_haz_power_generation_items_json: serializedPowerGenerationItems,
        emerg_haz_electric_type: primaryElectrocutionItem?.electricalHazardType ?? "",
        emerg_haz_pv_type: primaryPowerGenerationItem?.photovoltaicHazardType ?? "",
        emerg_haz_pv_source_target: primaryPowerGenerationItem?.pvSourceTarget ?? "",
        emerg_haz_suppression_methods: defaultSuppressionMethods,
      };
    });
  }, [emergingElectrocutionItems, emergingPowerGenerationItems]);

  useEffect(() => {
    const serializedSuppressionSystems = JSON.stringify(
      riskReductionSuppressionSystems.map((system) => ({
        suppressionType: system.suppressionType,
        suppressionCoverage: system.suppressionCoverage,
      })),
    );
    const primarySuppressionSystem = riskReductionSuppressionSystems[0];

    setFormValues((previous) => {
      if (
        (previous.risk_reduction_fire_suppression_systems_json ?? "") ===
          serializedSuppressionSystems &&
        (previous.fire_suppression_types ?? "") ===
          (primarySuppressionSystem?.suppressionType ?? "") &&
        (previous.fire_suppression_operation ?? "") ===
          (primarySuppressionSystem?.suppressionCoverage ?? "")
      ) {
        return previous;
      }

      return {
        ...previous,
        risk_reduction_fire_suppression_systems_json: serializedSuppressionSystems,
        fire_suppression_types: primarySuppressionSystem?.suppressionType ?? "",
        fire_suppression_operation: primarySuppressionSystem?.suppressionCoverage ?? "",
      };
    });
  }, [riskReductionSuppressionSystems]);

  const validationValues = useMemo(
    () => ({
      ...formValues,
      ...buildPersonOwnerFormOverrides(personOwnerPersons, personOwnerOwners),
      incident_aid_extra_json: JSON.stringify(
        additionalAidEntries.map((entry) => ({
          aidType: entry.aidType,
          aidDirection: entry.aidDirection,
        })),
      ),
    }),
    [formValues, additionalAidEntries, personOwnerPersons, personOwnerOwners, buildPersonOwnerFormOverrides],
  );
  const protectionFieldRequired = (fieldId: string) => {
    const field = getNerisFieldsForSection("riskReduction").find((entry) => entry.id === fieldId);
    return field ? isFieldEffectivelyRequired(field, validationValues, adminRequiredFieldIds, relaxedRequiredFieldIds) : false;
  };
  const riskShown = (fieldId: string) => isNerisFieldShown(fieldId, validationValues, fieldLayout);
  const riskDetailIds = riskDetailRequiredIds(validationValues, fieldLayout, adminRequiredFieldIds);
  const riskDetailRequired = new Set(riskDetailIds);
  const riskTopRequired = (fieldId: string) =>
    protectionFieldRequired(fieldId) || adminRequiredFieldIds.has(fieldId);
  const riskRequiredMark = (fieldId: string, filled: boolean) =>
    riskTopRequired(fieldId) || riskDetailRequired.has(fieldId) ? (
      <span
        className={`ems-required${filled ? " done" : ""}`}
        aria-label={filled ? "required filled" : "required"}
      />
    ) : null;
  const riskError = (fieldId: string) =>
    sectionErrors[fieldId] ? <small className="field-error">{sectionErrors[fieldId]}</small> : null;
  const riskFollowUpOpen = (parentId: string, childIds: string[]) =>
    (formValues[parentId] ?? "").trim() === "YES" &&
    childIds.some((id) => riskShown(id) && (!showRequiredOnly || riskDetailRequired.has(id)));
  const riskFollowUpShown = (fieldId: string) =>
    riskShown(fieldId) && (!showRequiredOnly || riskDetailRequired.has(fieldId));

  const primaryIncidentCategory = useMemo(() => {
    const normalizedPrimaryIncidentType = normalizeNerisEnumValue(
      formValues.primary_incident_type ?? "",
    );
    return (
      normalizedPrimaryIncidentType
        .split("||")
        .map((segment) => segment.trim())
        .filter((segment) => segment.length > 0)[0] ?? ""
    );
  }, [formValues.primary_incident_type, normalizeNerisEnumValue]);
  const visibleNerisSections = useMemo(() => {
    let sections = NERIS_FORM_SECTIONS.filter((section) => {
      if (section.id === "admin") {
        return isAdminOrHigher(role);
      }
      if (section.id === "fire") {
        return primaryIncidentCategory === "FIRE";
      }
      if (section.id === "medical") {
        return primaryIncidentCategory === "MEDICAL";
      }
      if (section.id === "hazards") {
        return (
          primaryIncidentCategory === "HAZSIT" || primaryIncidentCategory === "HAZMAT"
        );
      }
      if (section.id === "fireRecoveryBilling") {
        return isFireRecoveryBillable(
          formValues.primary_incident_type ?? "",
          formValues.additional_incident_types ?? "",
        );
      }
      return true;
    });
    if (showRequiredOnly) {
      sections = sections.filter((section) => {
        // This section is client-only (not NERIS required fields), but should remain visible
        // even when the user toggles "Show required fields only".
        if (section.id === "personOwner" || section.id === "fireRecoveryBilling") return true;
        // Admin tools stay available for admins while RequiredFields is on.
        if (section.id === "admin") return true;
        const fields = getNerisFieldsForSection(section.id);
        if (section.id === "riskReduction") {
          return (
            fields.some((field) =>
              isFieldEffectivelyRequired(field, validationValues, adminRequiredFieldIds, relaxedRequiredFieldIds),
            ) || riskDetailRequiredIds(validationValues, fieldLayout, adminRequiredFieldIds).length > 0
          );
        }
        return fields.some((field) =>
          isFieldEffectivelyRequired(field, validationValues, adminRequiredFieldIds, relaxedRequiredFieldIds),
        );
      });
    }
    return sections;
  }, [primaryIncidentCategory, showRequiredOnly, formValues, validationValues, adminRequiredFieldIds, relaxedRequiredFieldIds, fieldLayout, role]);
  const activeVisibleSectionId =
    visibleNerisSections.find((section) => section.id === activeSectionId)?.id ??
    visibleNerisSections[0]?.id ??
    "core";
  useEffect(() => {
    if (!visibleNerisSections.some((s) => s.id === activeSectionId)) {
      setActiveSectionId((visibleNerisSections[0]?.id ?? "core") as NerisSectionId);
    }
  }, [visibleNerisSections, activeSectionId]);
  const currentSection =
    visibleNerisSections.find((section) => section.id === activeVisibleSectionId) ??
    visibleNerisSections[0] ??
    NERIS_FORM_SECTIONS[0]!;
  const sectionFields = useMemo(
    () => getNerisFieldsForSection(currentSection.id),
    [currentSection.id],
  );
  const displayedSectionFields = useMemo(() => {
    const withoutHidden = editFieldsMode
      ? sectionFields
      : sectionFields.filter((field) => isNerisFieldShown(field.id, formValues, fieldLayout));
    if (currentSection.id !== "location") {
      return withoutHidden;
    }

    const locationFieldOrder = new Map<string, number>([
      ["incident_location_address", 1],
      ["incident_location_street", 2],
      ["incident_location_city", 3],
      ["incident_location_state", 4],
      ["incident_location_zip", 5],
      ["location_country", 6],
      ["location_county", 7],
      ["location_use_primary", 8],
      ["location_place_type", 9],
      ["location_in_use", 10],
      ["location_used_as_intended", 11],
      ["location_use_secondary", 12],
      ["location_vacancy_cause", 13],
      ["location_direction_of_travel", 14],
      ["location_cross_street_type", 15],
      ["location_cross_street_name", 16],
      ["location_notes", 17],
    ]);

    return [...withoutHidden].sort((left, right) => {
      const leftOrder = locationFieldOrder.get(left.id) ?? Number.MAX_SAFE_INTEGER;
      const rightOrder = locationFieldOrder.get(right.id) ?? Number.MAX_SAFE_INTEGER;
      return leftOrder - rightOrder;
    });
  }, [currentSection.id, sectionFields, editFieldsMode, formValues, fieldLayout]);
  const displayedSectionFieldsFiltered = useMemo(() => {
    if (!showRequiredOnly) return displayedSectionFields;
    const locationParts = new Set([
      "dispatch_location_street",
      "dispatch_location_city",
      "dispatch_location_state",
      "dispatch_location_zip",
      "incident_location_street",
      "incident_location_city",
      "incident_location_state",
      "incident_location_zip",
    ]);
    return displayedSectionFields.filter(
      (field) =>
        locationParts.has(field.id) ||
        isFieldEffectivelyRequired(field, validationValues, adminRequiredFieldIds, relaxedRequiredFieldIds),
    );
  }, [showRequiredOnly, displayedSectionFields, validationValues, adminRequiredFieldIds, relaxedRequiredFieldIds]);
  const allNerisFields = useMemo(() => {
    const metadataFields = NERIS_FORM_SECTIONS.flatMap((section) => getNerisFieldsForSection(section.id));
    const have = new Set(metadataFields.map((field) => field.id));
    const extra = [...NERIS_UNIT_FIELDS, ...NERIS_RISK_FIELDS].filter((field) => !have.has(field.id));
    return [...metadataFields, ...extra];
  }, []);
  const nerisFieldLabelById = useMemo(
    () =>
      Object.fromEntries(allNerisFields.map((field) => [field.id, field.label])) as Record<
        string,
        string
      >,
    [allNerisFields],
  );
  const historyFieldLabel = (fieldId: string): string => {
    const extraLabels: Record<string, string> = {
      reportStatus: "Report status",
      additionalAidEntries: "Additional aid",
      additionalNonFdAidEntries: "Additional non-FD aid",
      resource_units_json: "Units",
      emerging_haz_electrocution_items_json: "Electrical hazards",
      emerging_haz_power_generation_items_json: "Power generation hazards",
      risk_reduction_fire_suppression_systems_json: "Suppression systems",
    };
    const named = nerisFieldLabelById[fieldId] || extraLabels[fieldId];
    const text = named && named.trim() ? named : fieldId.replace(/_/g, " ");
    return text.replace(/_/g, " ");
  };
  const nerisFieldSectionById = useMemo(
    () =>
      Object.fromEntries(
        allNerisFields.map((field) => [field.id, field.sectionId]),
      ) as Record<string, NerisSectionId>,
    [allNerisFields],
  );
  const nerisSectionLabelById = useMemo(
    () =>
      Object.fromEntries(
        NERIS_FORM_SECTIONS.map((section) => [section.id, section.label.toUpperCase()]),
      ) as Record<NerisSectionId, string>,
    [],
  );
  const requiredMatrixRows = useMemo(() => {
    const coreRows = NERIS_REQUIRED_FIELD_MATRIX.coreMinimum.map((fieldId) => ({
      fieldId,
      label: nerisFieldLabelById[fieldId] ?? fieldId,
    }));
    const familyRows =
      primaryIncidentCategory in NERIS_REQUIRED_FIELD_MATRIX.byIncidentFamily
        ? NERIS_REQUIRED_FIELD_MATRIX.byIncidentFamily[
            primaryIncidentCategory as keyof typeof NERIS_REQUIRED_FIELD_MATRIX.byIncidentFamily
          ].map((fieldId) => ({
            fieldId,
            label: nerisFieldLabelById[fieldId] ?? fieldId,
          }))
        : [];
    return { coreRows, familyRows };
  }, [nerisFieldLabelById, primaryIncidentCategory]);
  const sectionIndex = visibleNerisSections.findIndex(
    (section) => section.id === currentSection.id,
  );
  const hasNextSection =
    sectionIndex >= 0 && sectionIndex < visibleNerisSections.length - 1;
  const importedLocationAddress =
    (detail?.address ?? "").trim() ||
    (formValues.dispatch_location_address ?? "").trim() ||
    "No imported address available.";
  const parsedImportedLocation = useMemo(
    () =>
      parseImportedLocationValues(
        importedLocationAddress,
        locationStateOptionValues,
        locationCountryOptionValues,
      ),
    [
      importedLocationAddress,
      locationStateOptionValues,
      locationCountryOptionValues,
      parseImportedLocationValues,
    ],
  );

  useEffect(() => {
    let isCancelled = false;
    const fallbackOptions = getNerisValueOptions("aid_department");
    const exportUrl = (nerisExportSettings.exportUrl ?? "").trim();
    if (!exportUrl.startsWith("/api/neris/")) {
      setAidDepartmentOptions(fallbackOptions);
      return () => {
        isCancelled = true;
      };
    }

    const loadAidDepartmentOptions = async () => {
      const configuredAid = readConfiguredMutualAidAidDepartmentOptions();

      if (configuredAid && configuredAid.length > 0) {
        const opts = [...configuredAid];
        if (!isCancelled) {
          setAidDepartmentOptions(opts);
        }
        return;
      }

      try {
        const response = await fetch("/api/neris/entities");
        const responseText = await response.text();
        if (!response.ok) {
          if (!isCancelled) {
            setAidDepartmentOptions(fallbackOptions);
          }
          return;
        }

        const parsed = (() => {
          if (!responseText) {
            return null;
          }
          try {
            return JSON.parse(responseText) as Record<string, unknown>;
          } catch {
            return null;
          }
        })();
        const neris =
          parsed?.neris && typeof parsed.neris === "object"
            ? (parsed.neris as Record<string, unknown>)
            : null;
        const entities = Array.isArray(neris?.entities) ? (neris.entities as unknown[]) : [];
        const apiOptions = entities
          .map((entry) => {
            if (!entry || typeof entry !== "object") {
              return null;
            }
            const candidate = entry as Record<string, unknown>;
            const departmentId =
              typeof candidate.nerisId === "string"
                ? candidate.nerisId.trim()
                : typeof candidate.neris_id === "string"
                  ? candidate.neris_id.trim()
                  : "";
            if (!NERIS_AID_DEPARTMENT_ID_PATTERN.test(departmentId)) {
              return null;
            }
            const departmentName =
              typeof candidate.name === "string" && candidate.name.trim().length > 0
                ? candidate.name.trim()
                : departmentId;
            return {
              value: departmentId,
              label: departmentName,
            } as NerisValueOption;
          })
          .filter((option): option is NerisValueOption => Boolean(option));

        const dedupedOptions = Array.from(
          new Map(
            [...apiOptions, ...fallbackOptions].map((option) => [option.value, option]),
          ).values(),
        );
        if (!isCancelled) {
          setAidDepartmentOptions(dedupedOptions.length > 0 ? dedupedOptions : fallbackOptions);
        }
      } catch {
        if (!isCancelled) {
          setAidDepartmentOptions(fallbackOptions);
        }
      }
    };

    void loadAidDepartmentOptions();

    return () => {
      isCancelled = true;
    };
  }, [nerisExportSettings.exportUrl, NERIS_AID_DEPARTMENT_ID_PATTERN]);

  useEffect(() => {
    const vendorDepartmentCode = (nerisExportSettings.vendorCode ?? "").trim();
    if (!vendorDepartmentCode) {
      return;
    }
    if ((formValues.fd_neris_id ?? "").trim() === vendorDepartmentCode) {
      return;
    }
    setFormValues((previous) => {
      if ((previous.fd_neris_id ?? "").trim() === vendorDepartmentCode) {
        return previous;
      }
      return {
        ...previous,
        fd_neris_id: vendorDepartmentCode,
      };
    });
  }, [nerisExportSettings.vendorCode, formValues.fd_neris_id]);

  const fillIncidentLocationFromDispatch = async () => {
    userEditedReportRef.current = true;
    let seed = { street: "", city: "", state: "", zip: "", address: "" };
    setFormValues((previous) => {
      const street = String(previous.dispatch_location_street ?? "").trim();
      const city = String(previous.dispatch_location_city ?? "").trim();
      const stateRaw = String(previous.dispatch_location_state ?? "").trim();
      const zip = String(previous.dispatch_location_zip ?? "").trim();
      const hasParts = Boolean(street || city || stateRaw || zip);
      const address = hasParts
        ? composeAddressLine(street, city, stateRaw, zip)
        : String(previous.dispatch_location_address ?? "").trim();
      const parsed = hasParts
        ? { street, city, state: stateRaw, zip }
        : incidentLocationParts({
            incident_location_address: address,
            location_state: String(previous.location_state ?? ""),
            location_postal_code: String(previous.location_postal_code ?? ""),
          });
      let state =
        toUsAddressStateCode(parsed.state) ||
        toUsAddressStateCode(String(previous.location_state ?? "")) ||
        "";
      if (state && stateLooksLikeStreetSuffix(parsed.street, state)) {
        state = "";
      }
      const nextAddress =
        address || composeAddressLine(parsed.street, parsed.city, state, parsed.zip);
      seed = {
        street: parsed.street,
        city: parsed.city,
        state,
        zip: parsed.zip,
        address: nextAddress,
      };
      return {
        ...previous,
        incident_location_street: parsed.street,
        incident_location_city: parsed.city,
        incident_location_state: state,
        incident_location_zip: parsed.zip,
        incident_location_address: nextAddress,
        location_state: state || "",
        location_postal_code: parsed.zip || String(previous.location_postal_code ?? ""),
      };
    });

    const lookupAddress =
      composeAddressLine(seed.street, seed.city, seed.state, seed.zip) || seed.address;
    if (!lookupAddress.trim()) return;
    if (seed.city.trim() && seed.state.trim() && seed.zip.trim()) return;

    try {
      const found = await geocodeAddress(lookupAddress);
      const foundCity = String(found.city ?? "").trim();
      const foundState = toUsAddressStateCode(String(found.state ?? ""));
      const foundZip = String(found.zip ?? "").trim();
      if (!foundCity && !foundState && !foundZip) return;
      setFormValues((previous) => {
        const street = String(previous.incident_location_street ?? seed.street).trim();
        const city = String(previous.incident_location_city ?? "").trim() || foundCity;
        const existingState = toUsAddressStateCode(
          String(previous.incident_location_state ?? ""),
        );
        const existingLooksLikeSuffix =
          Boolean(existingState) && stateLooksLikeStreetSuffix(street, existingState);
        // Prefer Census state when filling gaps, and always replace a street-suffix false state (Ct → CT).
        const state =
          foundState ||
          (existingLooksLikeSuffix ? "" : existingState) ||
          "";
        const zip = String(previous.incident_location_zip ?? "").trim() || foundZip;
        return {
          ...previous,
          incident_location_street: street,
          incident_location_city: city,
          incident_location_state: state,
          incident_location_zip: zip,
          incident_location_address: composeAddressLine(street, city, state, zip),
          location_state: state || "",
          location_postal_code: zip || String(previous.location_postal_code ?? ""),
        };
      });
    } catch {
      // Census is optional; keep the local street / city / state / ZIP parse.
    }
  };

  const [openUnitNarrativeIds, setOpenUnitNarrativeIds] = useState<Record<string, boolean>>({});
  const [zipLookupState, setZipLookupState] = useState<{ busy: boolean; message: string }>({
    busy: false,
    message: "",
  });
  const lookupIncidentLocationFromZip = async () => {
    const street = String(formValues.incident_location_street ?? "").trim();
    const zip = String(formValues.incident_location_zip ?? "").trim();
    if (!street || !zip) {
      setZipLookupState({ busy: false, message: "Enter the street and ZIP first." });
      return;
    }
    setZipLookupState({ busy: true, message: "" });
    try {
      const found = await geocodeAddress(`${street}, ${zip}`, { county: true });
      const foundCity = String(found.city ?? "").trim();
      const foundState = toUsAddressStateCode(String(found.state ?? ""));
      const foundZip = String(found.zip ?? "").trim();
      const foundCounty = String(found.county ?? "").trim();
      markNerisFormDirty();
      setFormValues((previous) => {
        const city = foundCity || String(previous.incident_location_city ?? "").trim();
        const state = foundState || toUsAddressStateCode(String(previous.incident_location_state ?? ""));
        const nextZip = String(previous.incident_location_zip ?? "").trim() || foundZip;
        const nextStreet = String(previous.incident_location_street ?? "").trim();
        return {
          ...previous,
          incident_location_city: city,
          incident_location_state: state,
          incident_location_zip: nextZip,
          incident_location_address: composeAddressLine(nextStreet, city, state, nextZip),
          location_state: state || String(previous.location_state ?? ""),
          location_postal_code: nextZip || String(previous.location_postal_code ?? ""),
          location_country: "US",
          location_county: foundCounty || String(previous.location_county ?? ""),
        };
      });
      setZipLookupState({ busy: false, message: "" });
    } catch (error) {
      setZipLookupState({
        busy: false,
        message:
          error instanceof Error && /No map point/.test(error.message)
            ? "No match for that street and ZIP. Fill the fields by hand."
            : "The address lookup is unavailable. Fill the fields by hand.",
      });
    }
  };

  const updateFieldValue = (fieldId: string, value: string) => {
    userEditedReportRef.current = true;
    const sanitizedValue =
      fieldId === "incident_displaced_number" ? value.replace(/[^\d]/g, "") : value;
    const shouldClearNoAction =
      fieldId === "incident_actions_taken" && sanitizedValue.trim().length > 0;
    const shouldClearActions =
      fieldId === "incident_noaction" && sanitizedValue.trim().length > 0;
    const shouldClearDisplacementCause =
      (fieldId === "incident_displaced_number" &&
        (sanitizedValue.trim().length === 0 ||
          Number.parseInt(sanitizedValue, 10) <= 0)) ||
      (fieldId === "incident_people_present" && sanitizedValue === "NO");
    const shouldClearLocationUsedAsIntended =
      fieldId === "location_in_use" && sanitizedValue !== "YES";
    const shouldClearAidFields =
      (fieldId === "incident_has_aid" && sanitizedValue === "NO") ||
      (fieldId === "incident_aid_agency_type" && sanitizedValue === "NON_FD_AID") ||
      (fieldId === "incident_aid_agency_type" && sanitizedValue === "FIRE_DEPARTMENT");
    setFormValues((previous) => {
      const nextValues: NerisFormValues = {
        ...previous,
        [fieldId]: sanitizedValue,
      };
      if (shouldClearNoAction) {
        nextValues.incident_noaction = "";
      }
      if (shouldClearActions) {
        nextValues.incident_actions_taken = "";
      }
      if (shouldClearDisplacementCause) {
        nextValues.incident_displaced_cause = "";
      }
      if (fieldId === "incident_people_present" && sanitizedValue === "NO") {
        nextValues.incident_displaced_number = "";
      }
      if (shouldClearLocationUsedAsIntended) {
        nextValues.location_used_as_intended = "";
      }
      if (fieldId === "incident_has_aid" && sanitizedValue === "NO") {
        nextValues.incident_aid_agency_type = "";
        nextValues.incident_aid_direction = "";
        nextValues.incident_aid_type = "";
        nextValues.incident_aid_department_name = "";
        nextValues.incident_aid_nonfd = "";
      }
      if (fieldId === "incident_aid_agency_type" && sanitizedValue === "NON_FD_AID") {
        // Keep incident_aid_direction for local Given/Received on Non FD Aid (not exported).
        nextValues.incident_aid_type = "";
        nextValues.incident_aid_department_name = "";
      }
      if (fieldId === "incident_aid_agency_type" && sanitizedValue === "FIRE_DEPARTMENT") {
        nextValues.incident_aid_nonfd = "";
      }
      const dispatchPart =
        fieldId === "dispatch_location_street" ||
        fieldId === "dispatch_location_city" ||
        fieldId === "dispatch_location_state" ||
        fieldId === "dispatch_location_zip";
      const incidentPart =
        fieldId === "incident_location_street" ||
        fieldId === "incident_location_city" ||
        fieldId === "incident_location_state" ||
        fieldId === "incident_location_zip";
      if (dispatchPart || incidentPart) {
        const prefix = dispatchPart ? "dispatch_location" : "incident_location";
        let street = fieldId.endsWith("_street") ? sanitizedValue : String(nextValues[`${prefix}_street`] ?? "");
        let city = fieldId.endsWith("_city") ? sanitizedValue : String(nextValues[`${prefix}_city`] ?? "");
        let state = fieldId.endsWith("_state") ? sanitizedValue : String(nextValues[`${prefix}_state`] ?? "");
        let zip = fieldId.endsWith("_zip") ? sanitizedValue : String(nextValues[`${prefix}_zip`] ?? "");
        if (fieldId.endsWith("_street") && street.includes(",") && !city.trim() && !state.trim() && !zip.trim()) {
          const split = splitAddressLine(street);
          street = split.street;
          city = split.city;
          state = split.state;
          zip = split.zip;
          nextValues[`${prefix}_street`] = street;
          nextValues[`${prefix}_city`] = city;
          nextValues[`${prefix}_state`] = state;
          nextValues[`${prefix}_zip`] = zip;
        }
        const stateCode = toUsAddressStateCode(state);
        if (stateCode) {
          state = stateCode;
          nextValues[`${prefix}_state`] = stateCode;
        } else if (state.trim() && toNerisStateCode(state) && !toUsAddressStateCode(state)) {
          // Reject street-suffix / non-US codes (e.g. ST from "Main St").
          state = "";
          nextValues[`${prefix}_state`] = "";
        }
        nextValues[`${prefix}_address`] = composeAddressLine(street, city, state, zip);
        if (incidentPart && stateCode) nextValues.location_state = stateCode;
        if (incidentPart && fieldId.endsWith("_state") && !state.trim()) nextValues.location_state = "";
        if (incidentPart && zip.trim()) nextValues.location_postal_code = zip.trim();
        if (incidentPart && fieldId.endsWith("_zip") && !zip.trim()) nextValues.location_postal_code = "";
      }
      if (fieldId === "location_state" || fieldId === "location_postal_code") {
        const stateSource =
          fieldId === "location_state" ? sanitizedValue : String(nextValues.location_state ?? "");
        const stateCode = toNerisStateCode(stateSource);
        const state = stateCode || stateSource.trim();
        const zip =
          fieldId === "location_postal_code"
            ? sanitizedValue.trim()
            : String(nextValues.location_postal_code ?? "").trim();
        if (fieldId === "location_state") nextValues.location_state = state;
        nextValues.incident_location_state = state;
        nextValues.incident_location_zip = zip;
        nextValues.incident_location_address = composeAddressLine(
          String(nextValues.incident_location_street ?? ""),
          String(nextValues.incident_location_city ?? ""),
          state,
          zip,
        );
      }
      return nextValues;
    });

    if (
      (fieldId === "incident_has_aid" && sanitizedValue === "NO") ||
      (fieldId === "incident_aid_agency_type" && sanitizedValue === "NON_FD_AID")
    ) {
      setAdditionalAidEntries([]);
      setPendingAdditionalAid(null);
    }
    if (
      (fieldId === "incident_has_aid" && sanitizedValue === "NO") ||
      (fieldId === "incident_aid_agency_type" && sanitizedValue === "FIRE_DEPARTMENT")
    ) {
      setAdditionalNonFdAidEntries([]);
      setPendingAdditionalAid(null);
    }

    setSectionErrors((previous) => {
      const hasPrimaryError = Boolean(previous[fieldId]);
      const hasNoActionError = shouldClearNoAction && Boolean(previous.incident_noaction);
      const hasActionsError = shouldClearActions && Boolean(previous.incident_actions_taken);
      const hasDisplacementCauseError =
        shouldClearDisplacementCause && Boolean(previous.incident_displaced_cause);
      const hasDisplacementNumberError =
        fieldId === "incident_people_present" &&
        sanitizedValue === "NO" &&
        Boolean(previous.incident_displaced_number);
      const hasLocationUsedAsIntendedError =
        shouldClearLocationUsedAsIntended && Boolean(previous.location_used_as_intended);
      const hasAidErrors =
        shouldClearAidFields &&
        (Boolean(previous.incident_aid_agency_type) ||
          Boolean(previous.incident_aid_direction) ||
          Boolean(previous.incident_aid_type) ||
          Boolean(previous.incident_aid_department_name) ||
          Boolean(previous.incident_aid_nonfd));
      if (
        !hasPrimaryError &&
        !hasNoActionError &&
        !hasActionsError &&
        !hasDisplacementCauseError &&
        !hasDisplacementNumberError &&
        !hasLocationUsedAsIntendedError &&
        !hasAidErrors
      ) {
        return previous;
      }
      const next = { ...previous };
      delete next[fieldId];
      if (shouldClearNoAction) {
        delete next.incident_noaction;
      }
      if (shouldClearActions) {
        delete next.incident_actions_taken;
      }
      if (shouldClearDisplacementCause) {
        delete next.incident_displaced_cause;
      }
      if (fieldId === "incident_people_present" && sanitizedValue === "NO") {
        delete next.incident_displaced_number;
      }
      if (shouldClearLocationUsedAsIntended) {
        delete next.location_used_as_intended;
      }
      if (shouldClearAidFields) {
        delete next.incident_aid_agency_type;
        delete next.incident_aid_direction;
        delete next.incident_aid_type;
        delete next.incident_aid_department_name;
        delete next.incident_aid_nonfd;
      }
      return next;
    });
    setSaveMessage("");
    setErrorMessage("");
    setValidationModal(null);
    if (reportStatus !== "Draft") {
      setReportStatus("Draft");
    }
  };

  useEffect(() => {
    const locationUpdates: Record<string, string> = {};
    if (
      (formValues.location_state ?? "").trim().length === 0 &&
      parsedImportedLocation.locationState
    ) {
      locationUpdates.location_state = parsedImportedLocation.locationState;
    }
    if (
      (formValues.location_country ?? "").trim().length === 0 &&
      parsedImportedLocation.locationCountry
    ) {
      locationUpdates.location_country = parsedImportedLocation.locationCountry;
    }
    if (
      (formValues.location_postal_code ?? "").trim().length === 0 &&
      parsedImportedLocation.locationPostalCode
    ) {
      locationUpdates.location_postal_code = parsedImportedLocation.locationPostalCode;
    }
    if (
      (formValues.location_county ?? "").trim().length === 0 &&
      parsedImportedLocation.locationCounty
    ) {
      locationUpdates.location_county = parsedImportedLocation.locationCounty;
    }

    if (Object.keys(locationUpdates).length === 0) {
      return;
    }

    setFormValues((previous) => ({
      ...previous,
      ...locationUpdates,
    }));
  }, [
    formValues.location_state,
    formValues.location_country,
    formValues.location_postal_code,
    formValues.location_county,
    parsedImportedLocation.locationState,
    parsedImportedLocation.locationCountry,
    parsedImportedLocation.locationPostalCode,
    parsedImportedLocation.locationCounty,
  ]);

  const markNerisFormDirty = () => {
    userEditedReportRef.current = true;
    setSaveMessage("");
    setErrorMessage("");
    setValidationModal(null);
    if (reportStatus !== "Draft") {
      setReportStatus("Draft");
    }
  };
  const fillResourceDateWithToday = (
    unitId: string,
    field:
      | "dispatchTime"
      | "enrouteTime"
      | "stagedTime"
      | "onSceneTime"
      | "returningTime"
      | "canceledTime"
      | "clearTime",
    current: string,
  ) => {
    const now = new Date();
    const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const time = formatResourceTimePart(current);
    updateResourceUnitField(
      unitId,
      field,
      combineResourceDateTimeFromParts(date, time) || `${date}T00:00:00`,
    );
    clearResourceUnitValidationErrors(unitId);
    setResourceTimeDraft(null);
    markNerisFormDirty();
  };

  /** Tenant allowlist: clear aid department if no longer permitted (does not change report lock). */
  useEffect(() => {
    const configuredAid = readConfiguredMutualAidAidDepartmentOptions();
    if (!configuredAid?.length) {
      return;
    }
    const allowed = new Set(configuredAid.map((o) => o.value));
    const v = (formValues.incident_aid_department_name ?? "").trim();
    if (v && !allowed.has(v)) {
      setFormValues((previous) => ({
        ...previous,
        incident_aid_department_name: "",
      }));
    }
  }, [callNumber, formValues.incident_aid_department_name]);

  const clearResourceUnitValidationErrors = (unitEntryId: string) => {
    const keyPrefix = `resource_unit_validation_${unitEntryId}_`;
    setSectionErrors((previous) => {
      let hasMatch = false;
      const next: Record<string, string> = {};
      Object.entries(previous).forEach(([key, value]) => {
        if (key.startsWith(keyPrefix)) {
          hasMatch = true;
          return;
        }
        next[key] = value;
      });
      return hasMatch ? next : previous;
    });
  };

  const toValidationIssueLabel = (
    fieldId: string,
    customIssueLabelsByFieldId: Record<string, string>,
  ): string => {
    const customLabel = customIssueLabelsByFieldId[fieldId];
    if (customLabel) {
      return customLabel;
    }
    const sectionId = nerisFieldSectionById[fieldId];
    const sectionLabel = sectionId ? nerisSectionLabelById[sectionId] : "UNKNOWN";
    return `${sectionLabel} - ${nerisFieldLabelById[fieldId] ?? fieldId}`;
  };

  const validateResourceUnit = (unitEntry: ResourceUnitEntry, unitIndex: number) => {
    const unitLabel = unitEntry.unitId.trim() || `Unit ${unitIndex + 1}`;
    const errors: Record<string, string> = {};
    const customIssueLabelsByFieldId: Record<string, string> = {};
    const addResourceError = (
      field: NerisUnitFieldKey,
      fieldLabel: string,
      message: string,
    ) => {
      const errorKey = resourceUnitValidationErrorKey(unitEntry.id, field);
      errors[errorKey] = message;
      customIssueLabelsByFieldId[errorKey] = `Resources - ${unitLabel}: ${fieldLabel}`;
    };
    const unitFieldEmpty = (key: NerisUnitFieldKey) => {
      if (key === "personnel") return countSelectedPersonnel(unitEntry.personnel) < 1;
      return !String(unitEntry[key] ?? "").trim();
    };
    const unitRequiredMessage = (key: NerisUnitFieldKey) => {
      if (key === "personnel") return "At least one personnel member is required for each unit.";
      if (key === "dispatchTime") return "Dispatch time is required.";
      if (key === "clearTime") return "Clear time is required.";
      if (key === "enrouteTime") return "Enroute time is required unless dispatched and canceled en route.";
      if (key === "onSceneTime") return "On Scene time is required unless dispatched and canceled en route.";
      if (key === "canceledTime") return "Canceled time is required when dispatched and canceled en route.";
      return `${UNIT_FIELD_LABELS[key]} is required.`;
    };
    const addTimelineError = (
      entry: {
        key: string;
        label: string;
        customIssueLabel?: string;
      },
      message: string,
    ) => {
      errors[entry.key] = message;
      if (entry.customIssueLabel) {
        customIssueLabelsByFieldId[entry.key] = entry.customIssueLabel;
      }
    };

    for (const key of UNIT_FIELD_KEYS) {
      if (key === "unitType") continue;
      if (!isUnitFieldRequired(key, unitEntry, formValues, fieldLayout)) continue;
      if (!unitFieldEmpty(key)) continue;
      addResourceError(key, UNIT_FIELD_LABELS[key], unitRequiredMessage(key));
    }
    if (
      unitEntry.isCanceledEnroute &&
      unitEntry.canceledTime.trim() &&
      unitEntry.clearTime.trim() &&
      isNerisFieldShown(unitFieldId("canceledTime"), formValues, fieldLayout) &&
      isNerisFieldShown(unitFieldId("clearTime"), formValues, fieldLayout)
    ) {
      const canceledTs = toResourceDateTimeTimestamp(
        unitEntry.canceledTime,
        resourceFallbackDate,
      );
      const clearTs = toResourceDateTimeTimestamp(
        unitEntry.clearTime,
        resourceFallbackDate,
      );
      if (
        canceledTs !== null &&
        clearTs !== null &&
        canceledTs !== clearTs
      ) {
        addResourceError(
          "canceledTime",
          "Canceled time",
          "When dispatched and canceled en route, Canceled and Clear times must be the same.",
        );
        addResourceError(
          "clearTime",
          "Clear time",
          "When dispatched and canceled en route, Canceled and Clear times must be the same.",
        );
      }
    }

    const timelineEntries = [
      {
        key: "incident_time_call_create",
        label: "Call created time",
        value: formValues.incident_time_call_create ?? "",
      },
      {
        key: "incident_time_call_answered",
        label: "Call answered time",
        value: formValues.incident_time_call_answered ?? "",
      },
      {
        key: "incident_time_call_arrival",
        label: "Call arrival time",
        value: formValues.incident_time_call_arrival ?? "",
      },
      {
        key: resourceUnitValidationErrorKey(unitEntry.id, "dispatchTime"),
        label: "Unit dispatched time",
        customIssueLabel: `Resources - ${unitLabel}: Dispatch time`,
        value: unitEntry.dispatchTime,
      },
      {
        key: resourceUnitValidationErrorKey(unitEntry.id, "enrouteTime"),
        label: "Unit enroute time",
        customIssueLabel: `Resources - ${unitLabel}: Enroute time`,
        value: unitEntry.enrouteTime,
      },
      {
        key: resourceUnitValidationErrorKey(unitEntry.id, "onSceneTime"),
        label: "Unit on scene time",
        customIssueLabel: `Resources - ${unitLabel}: On Scene time`,
        value: unitEntry.onSceneTime,
      },
      {
        key: resourceUnitValidationErrorKey(unitEntry.id, "stagedTime"),
        label: "Unit staged time",
        customIssueLabel: `Resources - ${unitLabel}: Staged time`,
        value: unitEntry.stagedTime,
      },
      {
        key: resourceUnitValidationErrorKey(unitEntry.id, "canceledTime"),
        label: "Unit canceled time",
        customIssueLabel: `Resources - ${unitLabel}: Canceled time`,
        value: unitEntry.canceledTime,
      },
      {
        key: resourceUnitValidationErrorKey(unitEntry.id, "clearTime"),
        label: "Unit clear time",
        customIssueLabel: `Resources - ${unitLabel}: Clear time`,
        value: unitEntry.clearTime,
      },
      {
        key: "incident_time_clear",
        label: "Incident clear time",
        value: formValues.incident_time_clear ?? formValues.time_incident_clear ?? "",
      },
    ].filter((entry) => {
      const timeKey = UNIT_FIELD_KEYS.find(
        (key) => entry.key === resourceUnitValidationErrorKey(unitEntry.id, key),
      );
      if (!timeKey) return true;
      return isNerisFieldShown(unitFieldId(timeKey), formValues, fieldLayout);
    });

    let previousTimelineEntry: { label: string; timestamp: number } | null = null;
    timelineEntries.forEach((entry) => {
      const trimmedValue = entry.value.trim();
      if (!trimmedValue) {
        return;
      }
      const timestamp = toResourceDateTimeTimestamp(trimmedValue, resourceFallbackDate);
      if (timestamp === null) {
        addTimelineError(entry, `${entry.label} has an invalid date/time value.`);
        return;
      }
      if (previousTimelineEntry && timestamp < previousTimelineEntry.timestamp) {
        addTimelineError(
          entry,
          `${entry.label} cannot be earlier than ${previousTimelineEntry.label}.`,
        );
      }
      previousTimelineEntry = {
        label: entry.label,
        timestamp,
      };
    });

    return {
      errors,
      customIssueLabelsByFieldId,
    };
  };

  const buildResourceFormPatch = useCallback((units: ResourceUnitEntry[]): Partial<NerisFormValues> => {
    const primaryUnit = pickPrimaryUnit(units);
    const primaryUnitId = primaryUnit?.unitId ?? "";
    const primaryUnitType = primaryUnit?.unitType ?? "";
    const primaryUnitStaffing = primaryUnit
      ? getStaffingValueForUnit(primaryUnit.unitId, primaryUnit.personnel)
      : "";
    const primaryUnitResponseMode = primaryUnit?.responseMode ?? "";
    const additionalUnits = units
      .filter((unit) => unit.unitId.trim() && unit.unitId.trim() !== primaryUnitId)
      .map((unit) => unit.unitId.trim())
      .filter((unitId) => unitId.length > 0)
      .join(", ");
    return {
      resource_primary_unit_id: primaryUnitId,
      resource_primary_unit_type: primaryUnitType,
      resource_primary_unit_staffing: primaryUnitStaffing,
      resource_primary_unit_response_mode: primaryUnitResponseMode,
      resource_additional_units: additionalUnits,
      resource_units_json: JSON.stringify(
        units.map((unit) => ({
          id: unit.id,
          unitId: unit.unitId,
          unitType: unit.unitType,
          staffing: getStaffingValueForUnit(unit.unitId, unit.personnel),
          responseMode: unit.responseMode,
          transportMode: unit.transportMode,
          dispatchTime: unit.dispatchTime,
          enrouteTime: unit.enrouteTime,
          stagedTime: unit.stagedTime,
          onSceneTime: unit.onSceneTime,
          returningTime: unit.returningTime,
          canceledTime: unit.canceledTime,
          clearTime: unit.clearTime,
          isCanceledEnroute: unit.isCanceledEnroute,
          isComplete: unit.isComplete,
          isExpanded: unit.isExpanded,
          showTimesEditor: unit.showTimesEditor,
          personnel: unit.personnel,
          showPersonnelSelector: unit.showPersonnelSelector,
          reportWriter: unit.reportWriter,
          unitNarrative: unit.unitNarrative,
          isPrimary: unit.isPrimary,
        })),
      ),
    };
  }, [getStaffingValueForUnit]);

  useEffect(() => {
    const patch = buildResourceFormPatch(resourceUnits);
    setFormValues((previous) => {
      if (
        (previous.resource_primary_unit_id ?? "") === (patch.resource_primary_unit_id ?? "") &&
        (previous.resource_primary_unit_type ?? "") === (patch.resource_primary_unit_type ?? "") &&
        (previous.resource_primary_unit_staffing ?? "") === (patch.resource_primary_unit_staffing ?? "") &&
        (previous.resource_primary_unit_response_mode ?? "") ===
          (patch.resource_primary_unit_response_mode ?? "") &&
        (previous.resource_additional_units ?? "") === (patch.resource_additional_units ?? "") &&
        (previous.resource_units_json ?? "") === (patch.resource_units_json ?? "")
      ) {
        return previous;
      }
      return {
        ...previous,
        ...patch,
      } as NerisFormValues;
    });
  }, [buildResourceFormPatch, resourceUnits]);

  const toggleResourceUnitExpanded = (unitEntryId: string) => {
    setResourceUnits((previous) =>
      previous.map((entry) =>
        entry.id === unitEntryId
          ? {
              ...entry,
              isExpanded: !entry.isExpanded,
            }
          : entry,
      ),
    );
    markNerisFormDirty();
  };

  const toggleResourceUnitComplete = (unitEntryId: string) => {
    setResourceUnits((previous) =>
      previous.map((entry) =>
        entry.id === unitEntryId
          ? {
              ...entry,
              isComplete: !entry.isComplete,
            }
          : entry,
      ),
    );
    markNerisFormDirty();
  };

  const syncResourceUnitsToIncident = (unitIds: string[]) => {
    if (!canEditIncidentRecord) return;
    const next = dedupeAndCleanStrings(unitIds).filter((id) => id.length > 0);
    onUpdateIncidentCall(callNumber, { assignedUnits: next.join(", ") });
  };

  const addResourceUnitAndSyncToIncident = (unitId: string) => {
    const trimmed = unitId.trim();
    if (!trimmed) return;
    const existingIds = resourceUnits.map((r) => r.unitId.trim()).filter(Boolean);
    if (existingIds.includes(trimmed)) return;
    const source = apparatusByResourceUnitId.get(trimmed);
    const newEntry: ResourceUnitEntry = {
      id: `resource-add-${Date.now()}-${trimmed.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`,
      unitId: trimmed,
      unitType: inferResourceUnitTypeValue(trimmed, source?.unitType, unitTypeOptions),
      staffing: getStaffingValueForUnit(trimmed, ""),
      responseMode: "",
      transportMode: "",
      dispatchTime: toResourceDateTimeInputValue(detail?.receivedAt ?? "", resourceFallbackDate),
      enrouteTime: "",
      stagedTime: "",
      onSceneTime: "",
      returningTime: "",
      canceledTime: "",
      clearTime: "",
      isCanceledEnroute: false,
      isComplete: false,
      isExpanded: true,
      showTimesEditor: false,
      personnel: "",
      showPersonnelSelector: false,
      reportWriter: "",
      unitNarrative: "",
      isPrimary: resourceUnits.length === 0,
    };
    setResourceUnits((prev) => [...prev, newEntry]);
    syncResourceUnitsToIncident([...existingIds, trimmed]);
    markNerisFormDirty();
  };

  const deleteResourceUnit = (unitEntryId: string) => {
    const removed = resourceUnits.find((e) => e.id === unitEntryId);
    setResourceUnits((previous) =>
      previous.filter((entry) => entry.id !== unitEntryId),
    );
    if (removed?.unitId) {
      const remaining = resourceUnits
        .filter((e) => e.id !== unitEntryId)
        .map((r) => r.unitId.trim())
        .filter(Boolean);
      syncResourceUnitsToIncident(remaining);
    }
    clearResourceUnitValidationErrors(unitEntryId);
    if (activeResourcePersonnelUnitId === unitEntryId) {
      setActiveResourcePersonnelUnitId(null);
    }
    markNerisFormDirty();
  };

  const updateResourceUnitField = (
    unitEntryId: string,
    field:
      | "unitId"
      | "unitType"
      | "staffing"
      | "responseMode"
      | "transportMode"
      | "dispatchTime"
      | "enrouteTime"
      | "stagedTime"
      | "onSceneTime"
      | "returningTime"
      | "canceledTime"
      | "clearTime"
      | "personnel"
      | "reportWriter"
      | "unitNarrative",
    value: string,
  ) => {
    setResourceUnits((previous) =>
      previous.map((entry) =>
        entry.id === unitEntryId
          ? (() => {
              if (field === "personnel") {
                const nextStaffing = getStaffingValueForUnit(entry.unitId, value);
                return {
                  ...entry,
                  personnel: value,
                  staffing: nextStaffing,
                };
              }
              if (field === "dispatchTime") {
                const normalizedDispatch = toResourceDateTimeInputValue(value, resourceFallbackDate);
                const normalizedClear = toResourceDateTimeInputValue(
                  entry.clearTime,
                  resourceFallbackDate,
                );
                const normalizedCanceled = toResourceDateTimeInputValue(
                  entry.canceledTime,
                  resourceFallbackDate,
                );
                const sameTime = entry.isCanceledEnroute && normalizedDispatch
                  ? normalizedCanceled || normalizedClear || addMinutesToResourceDateTime(normalizedDispatch, 1)
                  : undefined;
                return {
                  ...entry,
                  dispatchTime: normalizedDispatch,
                  ...(sameTime !== undefined
                    ? { canceledTime: sameTime, clearTime: sameTime }
                    : {
                        canceledTime: normalizedCanceled,
                        clearTime: normalizedClear,
                      }),
                };
              }
              if (
                field === "enrouteTime" ||
                field === "stagedTime" ||
                field === "onSceneTime" ||
                field === "canceledTime" ||
                field === "clearTime"
              ) {
                const normalized = toResourceDateTimeInputValue(value, resourceFallbackDate);
                if (entry.isCanceledEnroute && (field === "canceledTime" || field === "clearTime")) {
                  return {
                    ...entry,
                    canceledTime: normalized,
                    clearTime: normalized,
                  };
                }
                return {
                  ...entry,
                  [field]: normalized,
                };
              }
              return {
                ...entry,
                [field]: value,
              };
            })()
          : entry,
      ),
    );
    clearResourceUnitValidationErrors(unitEntryId);
    markNerisFormDirty();
  };

  const handleResourceUnitIdChange = (unitEntryId: string, nextUnitId: string) => {
    const source = apparatusByResourceUnitId.get(nextUnitId);
    const inferredUnitType = inferResourceUnitTypeValue(
      nextUnitId,
      source?.unitType,
      unitTypeOptions,
    );
    setResourceUnits((previous) =>
      previous.map((entry) =>
        entry.id === unitEntryId
          ? {
              ...entry,
              unitId: nextUnitId,
              unitType: inferredUnitType || entry.unitType,
              staffing: getStaffingValueForUnit(nextUnitId, entry.personnel),
            }
          : entry,
      ),
    );
    clearResourceUnitValidationErrors(unitEntryId);
    markNerisFormDirty();
  };

  const openResourcePersonnelModal = (unitEntryId: string) => {
    setActiveResourcePersonnelUnitId(unitEntryId);
  };

  const closeResourcePersonnelModal = () => {
    setActiveResourcePersonnelUnitId(null);
  };

  const [schedulePopulateState, setSchedulePopulateState] = useState<
    Record<string, { busy: boolean; message: string }>
  >({});
  const populateResourcePersonnelFromSchedule = async (unitEntryId: string) => {
    const entry = resourceUnits.find((unit) => unit.id === unitEntryId);
    if (!entry?.unitId.trim()) return;
    const setState = (busy: boolean, message: string) =>
      setSchedulePopulateState((previous) => ({ ...previous, [unitEntryId]: { busy, message } }));
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const nowLocal = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(
      now.getHours(),
    )}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    const at =
      toResourceDateTimeInputValue(entry.dispatchTime, resourceFallbackDate) ||
      toResourceDateTimeInputValue(formValues.incident_time_call_create ?? "", resourceFallbackDate) ||
      nowLocal;
    setState(true, "");
    try {
      const response = await fetch(
        `/api/neris/schedule-crew?${new URLSearchParams({ unit: entry.unitId.trim(), at }).toString()}`,
      );
      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
        data?: { found?: boolean; people?: Array<{ name?: string }> };
      } | null;
      if (!response.ok || !payload?.ok) {
        setState(false, payload?.message || "Could not read the schedule.");
        return;
      }
      const names = (payload.data?.people ?? [])
        .map((person) => String(person?.name ?? "").trim())
        .filter(Boolean);
      if (!payload.data?.found || names.length === 0) {
        setState(false, `No one is scheduled on ${entry.unitId} for that shift.`);
        return;
      }
      const onOtherUnits = new Set<string>();
      resourceUnits.forEach((unit) => {
        if (unit.id === unitEntryId) return;
        unit.personnel
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean)
          .forEach((value) => onOtherUnits.add(value));
      });
      const current = entry.personnel
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
      const next = [...current];
      const notMatched: string[] = [];
      const elsewhere: string[] = [];
      for (const name of names) {
        const key = name.toLowerCase();
        const option = effectivePersonnelOptions.find(
          (candidate) =>
            candidate.label.trim().toLowerCase() === key || candidate.value.trim().toLowerCase() === key,
        );
        if (!option) {
          notMatched.push(name);
        } else if (onOtherUnits.has(option.value)) {
          elsewhere.push(name);
        } else if (!next.includes(option.value)) {
          next.push(option.value);
        }
      }
      if (next.length !== current.length) {
        updateResourceUnitField(unitEntryId, "personnel", next.join(","));
      }
      const notes = [
        notMatched.length ? `Not in the personnel list: ${notMatched.join(", ")}.` : "",
        elsewhere.length ? `Already on another unit: ${elsewhere.join(", ")}.` : "",
        next.length === current.length && !notMatched.length && !elsewhere.length
          ? "Everyone scheduled is already listed."
          : "",
      ].filter(Boolean);
      setState(false, notes.join(" "));
    } catch {
      setState(false, "Could not read the schedule.");
    }
  };

  const removeResourcePersonnel = (unitEntryId: string, personnelValue: string) => {
    setResourceUnits((previous) =>
      previous.map((entry) => {
        if (entry.id !== unitEntryId) {
          return entry;
        }

        const nextPersonnelValues = entry.personnel
          .split(",")
          .map((value) => value.trim())
          .filter((value) => value.length > 0 && value !== personnelValue);
        const nextPersonnelCsv = nextPersonnelValues.join(",");
        const nextStaffing = getStaffingValueForUnit(entry.unitId, nextPersonnelCsv);
        const nextReportWriter =
          entry.reportWriter === personnelValue ? "" : entry.reportWriter;

        return {
          ...entry,
          personnel: nextPersonnelCsv,
          staffing: nextStaffing,
          reportWriter: nextReportWriter,
        };
      }),
    );
    clearResourceUnitValidationErrors(unitEntryId);
    markNerisFormDirty();
  };

  const toggleResourceTimesEditor = (unitEntryId: string) => {
    setResourceUnits((previous) =>
      previous.map((entry) =>
        entry.id === unitEntryId
          ? {
              ...entry,
              showTimesEditor: !entry.showTimesEditor,
            }
          : entry,
      ),
    );
    markNerisFormDirty();
  };

  const toggleResourceCanceledEnroute = (unitEntryId: string) => {
    setResourceUnits((previous) =>
      previous.map((entry) =>
        entry.id === unitEntryId
          ? (() => {
              const nextCanceledEnroute = !entry.isCanceledEnroute;
              if (!nextCanceledEnroute) {
                return {
                  ...entry,
                  isCanceledEnroute: false,
                  canceledTime: "",
                };
              }

              const normalizedDispatch = toResourceDateTimeInputValue(
                entry.dispatchTime,
                resourceFallbackDate,
              );
              const normalizedClear = toResourceDateTimeInputValue(
                entry.clearTime,
                resourceFallbackDate,
              );
              const normalizedCanceled = toResourceDateTimeInputValue(
                entry.canceledTime,
                resourceFallbackDate,
              );
              const sameTime =
                normalizedClear ||
                normalizedCanceled ||
                (normalizedDispatch
                  ? addMinutesToResourceDateTime(normalizedDispatch, 1)
                  : "");
              return {
                ...entry,
                isCanceledEnroute: true,
                dispatchTime: normalizedDispatch,
                canceledTime: sameTime,
                clearTime: sameTime,
              };
            })()
          : entry,
      ),
    );
    clearResourceUnitValidationErrors(unitEntryId);
    markNerisFormDirty();
  };

  const populateResourceTimesFromDispatch = (unitEntryId: string) => {
    // Prefer Incident Onset Date (Core), then dispatch/call-create date, then fallback
    const onsetDate = (formValues.incident_onset_date ?? "").trim();
    const populateDatePart =
      onsetDate && /^\d{4}-\d{2}-\d{2}$/.test(onsetDate)
        ? onsetDate
        : formatResourceDatePart(
            toResourceDateTimeInputValue(
              formValues.incident_time_unit_dispatched ??
                formValues.incident_time_call_create ??
                "",
              resourceFallbackDate,
            ),
          ) || resourceFallbackDate;
    if (!populateDatePart || !/^\d{4}-\d{2}-\d{2}$/.test(populateDatePart)) {
      return;
    }
    setResourceUnits((previous) =>
      previous.map((entry) => {
        if (entry.id !== unitEntryId) {
          return entry;
        }
        // Only populate date (preserve times) for dispatch, en route, on scene, clear — not staged or canceled
        const withDate = (
          field: "dispatchTime" | "enrouteTime" | "onSceneTime" | "clearTime",
        ) =>
          combineResourceDateTimeFromParts(
            populateDatePart,
            formatResourceTimePart(entry[field]),
          ) || entry[field];
        return {
          ...entry,
          dispatchTime: withDate("dispatchTime"),
          enrouteTime: withDate("enrouteTime"),
          onSceneTime: withDate("onSceneTime"),
          clearTime: withDate("clearTime"),
          // stagedTime and canceledTime are left unchanged
        };
      }),
    );
    clearResourceUnitValidationErrors(unitEntryId);
    markNerisFormDirty();
  };

  const completeAndCollapseResourceUnit = (unitEntryId: string) => {
    const unitIndex = resourceUnits.findIndex((entry) => entry.id === unitEntryId);
    if (unitIndex < 0) {
      return;
    }
    const unitEntry = resourceUnits[unitIndex]!;
    const { errors } = validateResourceUnit(unitEntry, unitIndex);
    const hasErrors = Object.keys(errors).length > 0;
    if (hasErrors) {
      const unitErrorKeyPrefix = `resource_unit_validation_${unitEntryId}_`;
      setSectionErrors((previous) => {
        const next: Record<string, string> = {};
        Object.entries(previous).forEach(([key, value]) => {
          if (key.startsWith(unitErrorKeyPrefix)) {
            return;
          }
          next[key] = value;
        });
        return {
          ...next,
          ...errors,
        };
      });

      setValidationModal(null);
      setSaveMessage("");
      setErrorMessage(
        "Unit requirements are incomplete or out of sequence. Fix highlighted fields before completing.",
      );
      setResourceUnits((previous) =>
        previous.map((entry) =>
          entry.id === unitEntryId
            ? {
                ...entry,
                isExpanded: true,
                showTimesEditor: true,
                isComplete: false,
              }
            : entry,
        ),
      );
      return;
    }

    clearResourceUnitValidationErrors(unitEntryId);
    const nextUnits = resourceUnits.map((entry) =>
      entry.id === unitEntryId
        ? {
            ...entry,
            isComplete: true,
            isExpanded: false,
            showTimesEditor: false,
          }
        : entry,
    );
    setResourceUnits(nextUnits);
    markNerisFormDirty();
    setPendingResourceUnitSave(buildResourceFormPatch(nextUnits));
  };

  const collapseResourceUnit = (unitEntryId: string) => {
    setResourceUnits((previous) =>
      previous.map((entry) =>
        entry.id === unitEntryId
          ? {
              ...entry,
              isExpanded: false,
              showTimesEditor: false,
            }
          : entry,
      ),
    );
    markNerisFormDirty();
  };

  const addEmergingElectrocutionItem = () => {
    setEmergingElectrocutionItems((previous) => [
      ...previous,
      {
        id: nextEmergingHazardItemId("electrocution"),
        electricalHazardType: "",
        suppressionMethods: "",
      },
    ]);
    markNerisFormDirty();
  };

  const updateEmergingElectrocutionItem = (
    itemId: string,
    field: "electricalHazardType" | "suppressionMethods",
    value: string,
  ) => {
    setEmergingElectrocutionItems((previous) =>
      previous.map((item) =>
        item.id === itemId
          ? {
              ...item,
              [field]: value,
            }
          : item,
      ),
    );
    markNerisFormDirty();
  };

  const deleteEmergingElectrocutionItem = (itemId: string) => {
    setEmergingElectrocutionItems((previous) =>
      previous.filter((item) => item.id !== itemId),
    );
    markNerisFormDirty();
  };

  const addEmergingPowerGenerationItem = () => {
    setEmergingPowerGenerationItems((previous) => [
      ...previous,
      {
        id: nextEmergingHazardItemId("power-generation"),
        photovoltaicHazardType: "",
        pvSourceTarget: "",
        suppressionMethods: "",
      },
    ]);
    markNerisFormDirty();
  };

  const updateEmergingPowerGenerationItem = (
    itemId: string,
    field: "photovoltaicHazardType" | "pvSourceTarget" | "suppressionMethods",
    value: string,
  ) => {
    setEmergingPowerGenerationItems((previous) =>
      previous.map((item) =>
        item.id === itemId
          ? {
              ...item,
              [field]: value,
            }
          : item,
      ),
    );
    markNerisFormDirty();
  };

  const deleteEmergingPowerGenerationItem = (itemId: string) => {
    setEmergingPowerGenerationItems((previous) =>
      previous.filter((item) => item.id !== itemId),
    );
    markNerisFormDirty();
  };

  const addRiskReductionSuppressionSystem = () => {
    setRiskReductionSuppressionSystems((previous) => [
      ...previous,
      {
        id: nextRiskReductionSuppressionId(),
        suppressionType: "",
        suppressionCoverage: "",
      },
    ]);
    markNerisFormDirty();
  };

  const updateRiskReductionSuppressionSystem = (
    systemId: string,
    field: "suppressionType" | "suppressionCoverage",
    value: string,
  ) => {
    setRiskReductionSuppressionSystems((previous) =>
      previous.map((system) =>
        system.id === systemId
          ? {
              ...system,
              [field]: value,
            }
          : system,
      ),
    );
    markNerisFormDirty();
  };

  const deleteRiskReductionSuppressionSystem = (systemId: string) => {
    setRiskReductionSuppressionSystems((previous) =>
      previous.filter((system) => system.id !== systemId),
    );
    markNerisFormDirty();
  };

  const NERIS_SAVE_CONFLICT_MESSAGE =
    "Someone else saved this report while you were editing. Reload to see their changes before saving again.";

  const autosaveArmedRef = useRef(false);
  const autosaveSuspendedRef = useRef(false);
  const lastSavedSignatureRef = useRef("");
  const pendingSavesRef = useRef(0);
  const lastSavePromiseRef = useRef<Promise<boolean>>(Promise.resolve(true));
  const saveConflictRef = useRef(false);
  const currentDraftSignature = nerisDraftSignature(
    formValues,
    additionalAidEntries,
    additionalNonFdAidEntries,
  );
  const latestDraftRef = useRef({
    signature: currentDraftSignature,
    formValues,
    reportStatus,
    additionalAidEntries,
    additionalNonFdAidEntries,
    locked: isLocked,
  });
  useEffect(() => {
    latestDraftRef.current = {
      signature: currentDraftSignature,
      formValues,
      reportStatus,
      additionalAidEntries,
      additionalNonFdAidEntries,
      locked: isLocked,
      };
  });

  const buildLatestDraft = (savedAt: string): NerisStoredDraft => {
    const latest = latestDraftRef.current;
    return {
      formValues: latest.formValues,
      reportStatus: latest.reportStatus,
      lastSavedAt: savedAt,
      additionalAidEntries: latest.additionalAidEntries.map((entry) => ({
        aidDirection: entry.aidDirection,
        aidType: entry.aidType,
        aidDepartment: entry.aidDepartment,
      })),
      additionalNonFdAidEntries: latest.additionalNonFdAidEntries.map((entry) => ({
        aidDirection: entry.aidDirection,
        aidType: entry.aidType,
      })),
    };
  };

  /** Writes the draft and keeps the save indicator in step. Resolves true when the server accepted it. */
  const persistNerisDraft = (draft: NerisStoredDraft): Promise<boolean> => {
    const signature = nerisDraftSignature(
      draft.formValues,
      draft.additionalAidEntries,
      draft.additionalNonFdAidEntries,
    );
    lastSavedSignatureRef.current = signature;
    pendingSavesRef.current += 1;
    setSaveState("saving");
    const markFailed = () => {
      autosaveArmedRef.current = true;
      if (lastSavedSignatureRef.current === signature) lastSavedSignatureRef.current = "";
    };
    const finish = (state: NerisSaveState | "auto") => {
      pendingSavesRef.current = Math.max(0, pendingSavesRef.current - 1);
      if (pendingSavesRef.current > 0) return;
      if (state === "auto") {
        setSaveState(latestDraftRef.current.signature === lastSavedSignatureRef.current ? "saved" : "pending");
        return;
      }
      setSaveState(state);
    };
    const run = (async (): Promise<boolean> => {
      try {
        await writeNerisDraft(callNumber, draft, autoFillSeedRef.current);
        finish("auto");
        return true;
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "The report was not saved.";
        if (message === NERIS_SAVE_CONFLICT_MESSAGE) {
          // Successful NERIS export marks Exported on the server first. A follow-up browser
          // save can hit a revision conflict; keep the local Exported status and do not block the user.
          if (draft.reportStatus === "Exported") {
            finish("auto");
            return true;
          }
          markFailed();
          saveConflictRef.current = true;
          finish("conflict");
          setSaveMessage("");
          setErrorMessage("");
          setConflictDialogOpen(true);
          return false;
        }
        markFailed();
        finish("error");
        setSaveMessage("");
        setErrorMessage(message);
        return false;
      }
    })();
    lastSavePromiseRef.current = run;
    return run;
  };

  /** Saves now if there is something new to save. Resolves false when the save did not go through. */
  const flushAutosave = async (): Promise<boolean> => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const latest = latestDraftRef.current;
      if (autosaveSuspendedRef.current || latest.locked) return true;
      if (saveConflictRef.current) return false;
      if (latest.signature === lastSavedSignatureRef.current) {
        if (pendingSavesRef.current === 0) return true;
        const inFlightOk = await lastSavePromiseRef.current;
        if (!inFlightOk) return false;
        continue;
      }
      if (pendingSavesRef.current > 0) {
        await lastSavePromiseRef.current;
        continue;
      }
      const savedAt = formatNerisSaveClock();
      const ok = await persistNerisDraft(buildLatestDraft(savedAt));
      if (!ok) return false;
      setLastSavedAt(savedAt);
    }
    return true;
  };
  const flushAutosaveRef = useRef(flushAutosave);
  useEffect(() => {
    flushAutosaveRef.current = flushAutosave;
  });

  const armAutosave = (event: { target: EventTarget | null }) => {
    if (autosaveArmedRef.current) return;
    const target = event.target;
    if (target instanceof Element && target.closest(".ems-ehr-header")) return;
    autosaveArmedRef.current = true;
  };

  useEffect(() => {
    if (!autosaveArmedRef.current || isLocked) {
      lastSavedSignatureRef.current = currentDraftSignature;
      return;
    }
    if (currentDraftSignature === lastSavedSignatureRef.current) {
      if (pendingSavesRef.current === 0) {
        setSaveState((previous) => (previous === "pending" ? "saved" : previous));
      }
      return;
    }
    setSaveState((previous) => (previous === "conflict" ? previous : "pending"));
    if (saveConflictRef.current) return;
    const timer = window.setTimeout(() => {
      void flushAutosaveRef.current();
    }, NERIS_AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [currentDraftSignature, isLocked]);

  useEffect(() => {
    const isDirty = () => {
      const latest = latestDraftRef.current;
      if (autosaveSuspendedRef.current || latest.locked) return false;
      return latest.signature !== lastSavedSignatureRef.current;
    };
    const warn = (event: BeforeUnloadEvent) => {
      if (!isDirty() && pendingSavesRef.current === 0) return;
      event.preventDefault();
    };
    const saveOnLeave = () => {
      if (!isDirty()) return;
      const latest = latestDraftRef.current;
      writeNerisDraftOnLeave?.(
        callNumber,
        buildLatestDraft(formatNerisSaveClock()),
        autoFillSeedRef.current,
      );
      lastSavedSignatureRef.current = latest.signature;
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("pagehide", saveOnLeave);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("pagehide", saveOnLeave);
      void flushAutosaveRef.current();
    };
    // Registered once. The handlers read the latest values through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callNumber]);

  const stampSavedAt = (
    mode: "manual" | "auto",
    nextStatus: string = reportStatus,
    messageOverride?: string,
    formValuesOverride?: Partial<NerisFormValues>,
  ) => {
    const savedAt = formatNerisSaveClock();
    const valuesToWrite: NerisFormValues =
      formValuesOverride != null && Object.keys(formValuesOverride).length > 0
        ? ({ ...formValues, ...formValuesOverride } as NerisFormValues)
        : formValues;
    persistNerisDraft({
      formValues: valuesToWrite,
      reportStatus: nextStatus,
      lastSavedAt: savedAt,
      additionalAidEntries: additionalAidEntries.map((entry) => ({
        aidDirection: entry.aidDirection,
        aidType: entry.aidType,
        aidDepartment: entry.aidDepartment,
      })),
      additionalNonFdAidEntries: additionalNonFdAidEntries.map((entry) => ({
        aidDirection: entry.aidDirection,
        aidType: entry.aidType,
      })),
    });
    if (formValuesOverride != null && Object.keys(formValuesOverride).length > 0) {
      setFormValues((prev) => ({ ...prev, ...formValuesOverride } as NerisFormValues));
    }
    setReportStatus(nextStatus);
    setLastSavedAt(savedAt);
    setSaveMessage(
      messageOverride ??
        (mode === "auto"
          ? `Draft auto-saved for ${detailForSideEffects.callNumber} at ${savedAt}.`
          : `Draft saved for ${detailForSideEffects.callNumber} at ${savedAt}.`),
    );
  };

  useEffect(() => {
    if (!pendingResourceUnitSave) return;
    const patch = pendingResourceUnitSave;
    setPendingResourceUnitSave(null);
    stampSavedAt("manual", "Draft", "Resources unit saved.", patch);
    // stampSavedAt is recreated each render. This save runs only when Complete and Collapse queues a patch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingResourceUnitSave]);

  const buildValidationSnapshot = () => {
    const syncedValues = ensureStructuredLocations(formValues);
    const requiredCheckValues = {
      ...syncedValues,
      ...buildPersonOwnerFormOverrides(personOwnerPersons, personOwnerOwners),
      incident_aid_extra_json: JSON.stringify(
        additionalAidEntries.map((entry) => ({
          aidType: entry.aidType,
          aidDirection: entry.aidDirection,
        })),
      ),
    };
    const mergedErrors: Record<string, string> = {};
    const customIssueLabelsByFieldId: Record<string, string> = {};
    for (const section of NERIS_FORM_SECTIONS) {
      if (section.id === "admin") continue;
      const validation = validateNerisSection(
        section.id,
        requiredCheckValues,
        adminRequiredFieldIds,
        relaxedRequiredFieldIds,
      );
      Object.assign(mergedErrors, validation.errors);
    }

    resourceUnits.forEach((unitEntry, unitIndex) => {
      const unitValidation = validateResourceUnit(unitEntry, unitIndex);
      Object.assign(mergedErrors, unitValidation.errors);
      Object.assign(customIssueLabelsByFieldId, unitValidation.customIssueLabelsByFieldId);
    });
    if (resourceUnits.length === 0) {
      mergedErrors.resource_primary_unit_id = "Add at least one unit.";
      customIssueLabelsByFieldId.resource_primary_unit_id = "Resources - Add at least one unit";
    }

    billingValidationIssueLabels(formValues, fireRecoveryRequirementSettings).forEach((label, index) => {
      const fieldId = `fire_recovery_billing_gap_${index}`;
      mergedErrors[fieldId] = `${label} is required.`;
      customIssueLabelsByFieldId[fieldId] = label;
    });

    const riskDetailIds = riskDetailRequiredIds(requiredCheckValues, fieldLayout, adminRequiredFieldIds);
    for (const fieldId of riskDetailIds) {
      if (!isRiskDetailFilled(fieldId, requiredCheckValues)) {
        const label = nerisFieldLabelById[fieldId] ?? fieldId;
        mergedErrors[fieldId] = `${label} is required.`;
      }
    }

    setSectionErrors(mergedErrors);
    const issueItems = Object.keys(mergedErrors).map((fieldId) => ({
      fieldId,
      label: toValidationIssueLabel(fieldId, customIssueLabelsByFieldId),
    }));
    const issueLabels = Array.from(new Set(issueItems.map((item) => item.label)));
    return {
      mergedErrors,
      issueLabels,
      issueItems,
      syncedValues,
    };
  };

  const buildStoredAdditionalAidEntries = () =>
    additionalAidEntries.map((entry) => ({
      aidDirection: entry.aidDirection,
      aidType: entry.aidType,
      aidDepartment: entry.aidDepartment,
    }));

  const buildStoredAdditionalNonFdAidEntries = () =>
    additionalNonFdAidEntries.map((entry) => ({
      aidDirection: entry.aidDirection,
      aidType: entry.aidType,
    }));

  const signedInDisplayName = () => {
    const key = username.trim().toLowerCase();
    if (!key) return "";
    const option = effectivePersonnelOptions.find(
      (candidate) =>
        candidate.value.trim().toLowerCase() === key || candidate.label.trim().toLowerCase() === key,
    );
    return option?.label.trim() || username.trim();
  };

  const buildReportWriterName = (values: NerisFormValues = formValues) => {
    const narrativeWriter = (values.narrative_report_writer ?? "").trim();
    const rawReportWriter =
      narrativeWriter ||
      resourceUnits
        .map((unit) => unit.reportWriter.trim())
        .find((candidate) => candidate.length > 0) ||
      signedInDisplayName() ||
      username.trim();
    if (!rawReportWriter) {
      return "";
    }
    if (!rawReportWriter.includes("_")) {
      return rawReportWriter;
    }
    return rawReportWriter
      .toLowerCase()
      .split("_")
      .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
      .join(" ");
  };

  const applyValidationFailure = (
    issueLabels: string[],
    valuesToSave: NerisFormValues = formValues,
    firstIssueFieldId?: string,
    issueItems?: Array<{ fieldId: string; label: string }>,
  ) => {
    if (issueLabels.length === 0) {
      return;
    }
    const serializedAidEntries = buildStoredAdditionalAidEntries();
    const serializedNonFdAidEntries = buildStoredAdditionalNonFdAidEntries();
    persistNerisDraft({
      formValues: valuesToSave,
      reportStatus: "Draft",
      lastSavedAt,
      additionalAidEntries: serializedAidEntries,
      additionalNonFdAidEntries: serializedNonFdAidEntries,
    });
    setReportStatus("Draft");
    setSaveMessage("");
    setErrorMessage("");
    setValidationModal({
      mode: "issues",
      issues: issueLabels,
      issueItems,
      firstIssueFieldId,
    });
  };

  const handleCheckForErrors = () => {
    const { mergedErrors, issueLabels, issueItems, syncedValues } = buildValidationSnapshot();
    setFormValues(syncedValues);
    setSectionErrors(mergedErrors);

    if (issueLabels.length > 0) {
      applyValidationFailure(issueLabels, syncedValues, Object.keys(mergedErrors)[0], issueItems);
      return;
    }

    setErrorMessage("");
    setValidationModal({
      mode: "checkSuccess",
      issues: [],
    });
    const validatorName = signedInDisplayName();
    stampSavedAt(
      "manual",
      "In Review",
      "Check for Errors passed. Status updated to In Review.",
      {
        ...syncedValues,
        narrative_report_writer: validatorName || syncedValues.narrative_report_writer,
      },
    );
  };

  type ExportRequestConfig = {
    exportUrl: string;
    isProxyRequest: boolean;
    headers: Record<string, string>;
    payload: Record<string, unknown>;
  };

  type ExportExecutionResult = {
    exportedAtIso: string;
    exportedAtLabel: string;
    attemptStatus: "success" | "failed";
    httpStatus: number;
    httpStatusText: string;
    nerisId: string;
    submittedEntityId: string;
    submittedDepartmentNerisId: string;
    statusLabel: string;
    responseSummary: string;
    responseDetail: string;
    submittedPayloadPreview: string;
    recordedByServer?: boolean;
  };

  type ExportRequestError = Error & {
    httpStatus?: number;
    httpStatusText?: string;
    submittedEntityId?: string;
    submittedDepartmentNerisId?: string;
    responseSummary?: string;
    responseDetail?: string;
    submittedPayloadPreview?: string;
    recordedByServer?: boolean;
  };

  const toPrettyJson = (value: unknown): string => {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return "";
    }
  };

  const extractSubmittedDepartmentFromResponse = (
    responseJson: Record<string, unknown> | null,
  ): string => {
    if (
      responseJson?.submittedPayload &&
      typeof responseJson.submittedPayload === "object" &&
      (responseJson.submittedPayload as Record<string, unknown>).base &&
      typeof (responseJson.submittedPayload as Record<string, unknown>).base === "object" &&
      typeof (
        (responseJson.submittedPayload as Record<string, unknown>).base as Record<string, unknown>
      ).department_neris_id === "string"
    ) {
      return ((responseJson.submittedPayload as Record<string, unknown>).base as Record<
        string,
        unknown
      >).department_neris_id as string;
    }
    return (formValues.fd_neris_id ?? "").trim();
  };

  const extractExportResponseSummary = (
    response: Response,
    responseJson: Record<string, unknown> | null,
    responseText: string,
  ): string => {
    if (typeof responseJson?.message === "string" && responseJson.message.trim().length > 0) {
      return responseJson.message.trim();
    }
    const fallback =
      responseJson?.fallback && typeof responseJson.fallback === "object"
        ? (responseJson.fallback as Record<string, unknown>)
        : null;
    if (typeof fallback?.reason === "string" && fallback.reason.trim().length > 0) {
      const updateStatus =
        typeof fallback.updateStatus === "number" ? fallback.updateStatus : null;
      const updateStatusText =
        typeof fallback.updateStatusText === "string" ? fallback.updateStatusText : "";
      if (updateStatus !== null) {
        return `Fallback ${fallback.succeeded ? "succeeded" : "failed"} (${updateStatus} ${updateStatusText}). ${fallback.reason}`.trim();
      }
      return fallback.reason;
    }
    const detailFromNeris =
      responseJson?.neris && typeof responseJson.neris === "object"
        ? (responseJson.neris as Record<string, unknown>).detail
        : null;
    if (typeof detailFromNeris === "string" && detailFromNeris.trim().length > 0) {
      return detailFromNeris.trim();
    }
    if (Array.isArray(detailFromNeris) && detailFromNeris.length > 0) {
      return toPrettyJson(detailFromNeris);
    }
    if (responseText.trim().length > 0) {
      return responseText.slice(0, 280);
    }
    return `${response.status} ${response.statusText}`;
  };

  const createExportRequestError = (
    message: string,
    metadata: Omit<ExportExecutionResult, "exportedAtIso" | "exportedAtLabel" | "attemptStatus" | "nerisId" | "statusLabel"> & {
      httpStatus: number;
      httpStatusText: string;
    },
  ): ExportRequestError => {
    const error = new Error(message) as ExportRequestError;
    error.httpStatus = metadata.httpStatus;
    error.httpStatusText = metadata.httpStatusText;
    error.submittedEntityId = metadata.submittedEntityId;
    error.submittedDepartmentNerisId = metadata.submittedDepartmentNerisId;
    error.responseSummary = metadata.responseSummary;
    error.responseDetail = metadata.responseDetail;
    error.submittedPayloadPreview = metadata.submittedPayloadPreview;
    error.recordedByServer = metadata.recordedByServer === true;
    return error;
  };

  const getExistingIncidentNerisIdHint = () => {
    const fromForm = (formValues.incident_neris_id ?? "").trim();
    if (NERIS_INCIDENT_ID_PATTERN.test(fromForm)) {
      return fromForm;
    }
    const fromHistory = readNerisExportHistory().find(
      (entry) =>
        entry.callNumber === callNumber &&
        entry.attemptStatus === "success" &&
        NERIS_INCIDENT_ID_PATTERN.test(entry.nerisId),
    );
    return fromHistory?.nerisId ?? "";
  };

  const buildExportRequestConfig = (sourceValues?: NerisFormValues): ExportRequestConfig => {
    const values = sourceValues ?? formValues;
    const defaultExportSettings = getDefaultNerisExportSettings();
    const exportUrl =
      nerisExportSettings.exportUrl.trim() ||
      String(import.meta.env.VITE_NERIS_EXPORT_URL ?? "").trim() ||
      defaultExportSettings.exportUrl;
    const vendorCode =
      nerisExportSettings.vendorCode.trim() ||
      String(import.meta.env.VITE_NERIS_VENDOR_CODE ?? "").trim();
    const secretKey =
      nerisExportSettings.secretKey.trim() ||
      String(import.meta.env.VITE_NERIS_SECRET_KEY ?? "").trim();
    const vendorHeaderName =
      nerisExportSettings.vendorHeaderName.trim() ||
      String(import.meta.env.VITE_NERIS_VENDOR_HEADER_NAME ?? "").trim() ||
      defaultExportSettings.vendorHeaderName;
    const authHeaderName =
      nerisExportSettings.authHeaderName.trim() ||
      String(import.meta.env.VITE_NERIS_AUTH_HEADER_NAME ?? "").trim() ||
      defaultExportSettings.authHeaderName;
    const authScheme =
      nerisExportSettings.authScheme.trim() ||
      String(import.meta.env.VITE_NERIS_AUTH_SCHEME ?? "").trim() ||
      defaultExportSettings.authScheme;
    const contentType =
      nerisExportSettings.contentType.trim() ||
      String(import.meta.env.VITE_NERIS_CONTENT_TYPE ?? "").trim() ||
      defaultExportSettings.contentType;
    const apiVersionHeaderName = nerisExportSettings.apiVersionHeaderName.trim();
    const apiVersionHeaderValue = nerisExportSettings.apiVersionHeaderValue.trim();
    const isProxyRequest = exportUrl.startsWith("/api/neris/");
    const existingIncidentNerisId = getExistingIncidentNerisIdHint();
    if (!exportUrl) {
      throw new Error(
        "Export is not configured. Add the Export URL in Admin Functions → Setup/Configuration → NERIS Configuration → NERIS Export Configuration.",
      );
    }

    const timezoneSourceDate = (() => {
      const dispatchTime = (values.incident_time_call_create ?? "").trim();
      if (!dispatchTime) {
        return new Date();
      }
      const parsed = new Date(dispatchTime);
      if (Number.isNaN(parsed.getTime())) {
        return new Date();
      }
      return parsed;
    })();
    const clientUtcOffsetMinutes = timezoneSourceDate.getTimezoneOffset();

    const payload = {
      callNumber: detailForSideEffects.callNumber,
      reportStatus,
      exportedAt: new Date().toISOString(),
      source: "Fire Ultimate Prototype",
      reportWriterName: buildReportWriterName(values),
      validatorName: (values.narrative_report_writer ?? "").trim() || buildReportWriterName(values),
      formValues: values,
      incidentSnapshot: {
        incidentType: detailForSideEffects.incidentType,
        address: detailForSideEffects.address,
        receivedAt: detailForSideEffects.receivedAt,
        assignedUnits: detailForSideEffects.assignedUnits,
        incidentNumber: String(detail?.incidentNumber ?? detail?.incident_internal_id ?? "").trim(),
        dispatchNumber: String(detail?.dispatchNumber ?? detail?.dispatch_internal_id ?? "").trim(),
      },
      integration: {
        entityId: vendorCode,
        contentType,
        apiVersionHeaderName,
        apiVersionHeaderValue,
        existingIncidentNerisId,
        allowUpdateFallback: true,
        clientUtcOffsetMinutes,
      },
      additionalAidEntries: buildStoredAdditionalAidEntries(),
      additionalNonFdAidEntries: buildStoredAdditionalNonFdAidEntries(),
    };
    const headers: Record<string, string> = {
      "Content-Type": contentType,
    };
    if (vendorCode && vendorHeaderName) {
      headers[vendorHeaderName] = vendorCode;
    }
    if (!isProxyRequest && secretKey) {
      headers[authHeaderName] = authScheme
        ? `${authScheme} ${secretKey}`
        : secretKey;
    }
    if (apiVersionHeaderName && apiVersionHeaderValue) {
      headers[apiVersionHeaderName] = apiVersionHeaderValue;
    }
    return {
      exportUrl,
      isProxyRequest,
      headers,
      payload,
    };
  };

  const parseJsonResponseText = (responseText: string): Record<string, unknown> | null => {
    if (!responseText) {
      return null;
    }
    try {
      return JSON.parse(responseText) as Record<string, unknown>;
    } catch {
      return null;
    }
  };

  const readPathValue = (source: unknown, path: Array<string | number>): unknown => {
    let current: unknown = source;
    for (const segment of path) {
      if (typeof segment === "number") {
        if (!Array.isArray(current) || segment < 0 || segment >= current.length) {
          return undefined;
        }
        current = current[segment];
        continue;
      }
      if (!current || typeof current !== "object") {
        return undefined;
      }
      current = (current as Record<string, unknown>)[segment];
    }
    return current;
  };

  const toComparableText = (value: unknown): string => {
    if (value === null || value === undefined) {
      return "";
    }
    if (typeof value === "boolean") {
      return value ? "YES" : "NO";
    }
    if (typeof value === "number") {
      return String(value);
    }
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
        const parsedTimestamp = Date.parse(trimmed);
        if (!Number.isNaN(parsedTimestamp)) {
          return `DT:${parsedTimestamp}`;
        }
      }
      return trimmed.toUpperCase();
    }
    if (Array.isArray(value)) {
      return value
        .map((entry) => toComparableText(entry))
        .filter((entry) => entry.length > 0)
        .sort()
        .join("|");
    }
    return "";
  };

  const toFriendlyValue = (value: unknown): string => {
    if (value === null || value === undefined) {
      return "Not provided";
    }
    if (typeof value === "boolean") {
      return value ? "Yes" : "No";
    }
    if (typeof value === "number") {
      return String(value);
    }
    if (typeof value === "string") {
      return value.trim() || "Not provided";
    }
    if (Array.isArray(value)) {
      const flattened = value
        .map((entry) => {
          if (typeof entry === "string") {
            return entry.trim();
          }
          if (typeof entry === "number") {
            return String(entry);
          }
          return "";
        })
        .filter((entry) => entry.length > 0);
      return flattened.length > 0 ? flattened.join(", ") : "Not provided";
    }
    return "Not provided";
  };

  const isCompareMatch = (submittedValue: unknown, retrievedValue: unknown): boolean =>
    toComparableText(submittedValue) === toComparableText(retrievedValue);

  const extractPrimaryIncidentType = (value: unknown): string => {
    if (!Array.isArray(value)) {
      return "";
    }
    const primaryEntry = value.find(
      (entry) =>
        entry &&
        typeof entry === "object" &&
        (entry as Record<string, unknown>).primary === true &&
        typeof (entry as Record<string, unknown>).type === "string",
    ) as Record<string, unknown> | undefined;
    if (!primaryEntry) {
      return "";
    }
    return String(primaryEntry.type).replaceAll("||", " > ").trim();
  };

  const extractAdditionalIncidentTypes = (value: unknown): string[] => {
    if (!Array.isArray(value)) {
      return [];
    }
    return value
      .filter(
        (entry) =>
          entry &&
          typeof entry === "object" &&
          (entry as Record<string, unknown>).primary !== true &&
          typeof (entry as Record<string, unknown>).type === "string",
      )
      .map((entry) => String((entry as Record<string, unknown>).type).replaceAll("||", " > ").trim())
      .filter((entry) => entry.length > 0)
      .sort((left, right) => left.localeCompare(right));
  };

  const extractUnitSummaries = (
    value: unknown,
  ): {
    units: string[];
    staffing: string[];
  } => {
    if (!Array.isArray(value)) {
      return { units: [], staffing: [] };
    }
    const units: string[] = [];
    const staffing: string[] = [];
    value.forEach((entry) => {
      if (!entry || typeof entry !== "object") {
        return;
      }
      const candidate = entry as Record<string, unknown>;
      const reportedUnitId =
        typeof candidate.reported_unit_id === "string" ? candidate.reported_unit_id.trim() : "";
      const unitNerisId =
        typeof candidate.unit_neris_id === "string" ? candidate.unit_neris_id.trim() : "";
      const unitLabel = reportedUnitId || unitNerisId;
      if (!unitLabel) {
        return;
      }
      units.push(unitLabel);
      const staffingValue =
        typeof candidate.staffing === "number"
          ? String(candidate.staffing)
          : typeof candidate.staffing === "string"
            ? candidate.staffing.trim()
            : "";
      staffing.push(staffingValue ? `${unitLabel} (${staffingValue})` : `${unitLabel} (Not provided)`);
    });
    return {
      units: dedupeAndCleanStrings(units).sort((left, right) => left.localeCompare(right)),
      staffing: dedupeAndCleanStrings(staffing).sort((left, right) => left.localeCompare(right)),
    };
  };

  const extractAidSummaries = (value: unknown): string[] => {
    if (!Array.isArray(value)) {
      return [];
    }
    const summaries = value
      .map((entry) => {
        if (!entry || typeof entry !== "object") {
          return "";
        }
        const candidate = entry as Record<string, unknown>;
        const department =
          typeof candidate.department_neris_id === "string"
            ? candidate.department_neris_id.trim()
            : "";
        const aidType = typeof candidate.aid_type === "string" ? candidate.aid_type.trim() : "";
        const direction =
          typeof candidate.aid_direction === "string" ? candidate.aid_direction.trim() : "";
        const parts = [direction, aidType, department].filter((part) => part.length > 0);
        return parts.join(" | ");
      })
      .filter((entry) => entry.length > 0);
    return dedupeAndCleanStrings(summaries).sort((left, right) => left.localeCompare(right));
  };

  const extractUnitFieldSummaries = (
    value: unknown,
    field: "response_mode" | "transport_mode" | "dispatch" | "enroute_to_scene" | "staging" | "on_scene" | "canceled_enroute" | "unit_clear",
  ): string[] => {
    if (!Array.isArray(value)) {
      return [];
    }
    const summaries = value
      .map((entry) => {
        if (!entry || typeof entry !== "object") {
          return "";
        }
        const candidate = entry as Record<string, unknown>;
        const reportedUnitId =
          typeof candidate.reported_unit_id === "string" ? candidate.reported_unit_id.trim() : "";
        const unitNerisId =
          typeof candidate.unit_neris_id === "string" ? candidate.unit_neris_id.trim() : "";
        const unitLabel = reportedUnitId || unitNerisId || "Unknown unit";
        const rawFieldValue = candidate[field];
        if (typeof rawFieldValue !== "string" || rawFieldValue.trim().length === 0) {
          return "";
        }
        return `${unitLabel}: ${rawFieldValue.trim()}`;
      })
      .filter((entry) => entry.length > 0);
    return dedupeAndCleanStrings(summaries).sort((left, right) => left.localeCompare(right));
  };

  const extractActionNoActionSummary = (value: unknown): string => {
    if (!value || typeof value !== "object") {
      return "";
    }
    const actionNoAction =
      (value as Record<string, unknown>).action_noaction &&
      typeof (value as Record<string, unknown>).action_noaction === "object"
        ? ((value as Record<string, unknown>).action_noaction as Record<string, unknown>)
        : null;
    if (!actionNoAction) {
      return "";
    }
    const type = typeof actionNoAction.type === "string" ? actionNoAction.type.trim() : "";
    if (type === "ACTION") {
      const actions = Array.isArray(actionNoAction.actions)
        ? (actionNoAction.actions as unknown[])
            .filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0)
            .map((entry) => entry.trim())
        : [];
      return actions.length > 0 ? actions.join(", ") : "Action selected";
    }
    if (type === "NOACTION") {
      const noActionType =
        typeof actionNoAction.noaction_type === "string"
          ? actionNoAction.noaction_type.trim()
          : "";
      return noActionType ? `No Action: ${noActionType}` : "No Action selected";
    }
    return "";
  };

  const extractLocationUseSummary = (value: unknown): string[] => {
    if (!value || typeof value !== "object") {
      return [];
    }
    const candidate = value as Record<string, unknown>;
    const summary: string[] = [];
    const useType = typeof candidate.use_type === "string" ? candidate.use_type.trim() : "";
    const secondaryUse =
      typeof candidate.secondary_use === "string" ? candidate.secondary_use.trim() : "";
    const vacancyCause =
      typeof candidate.vacancy_cause === "string" ? candidate.vacancy_cause.trim() : "";
    if (useType) {
      summary.push(`Primary: ${useType}`);
    }
    if (secondaryUse) {
      summary.push(`Secondary: ${secondaryUse}`);
    }
    if (vacancyCause) {
      summary.push(`Vacancy: ${vacancyCause}`);
    }
    const inUse =
      candidate.in_use && typeof candidate.in_use === "object"
        ? (candidate.in_use as Record<string, unknown>)
        : null;
    if (inUse && typeof inUse.in_use === "boolean") {
      summary.push(`In Use: ${inUse.in_use ? "Yes" : "No"}`);
    }
    if (inUse && typeof inUse.intended === "boolean") {
      summary.push(`As Intended: ${inUse.intended ? "Yes" : "No"}`);
    }
    return summary;
  };

  const buildCompareRow = (
    id: string,
    label: string,
    submittedValue: unknown,
    retrievedValue: unknown,
    helpText?: string,
  ): IncidentCompareRow => ({
    id,
    label,
    submittedValue: toFriendlyValue(submittedValue),
    retrievedValue: toFriendlyValue(retrievedValue),
    status: isCompareMatch(submittedValue, retrievedValue) ? "match" : "different",
    helpText,
  });

  const readLatestSubmittedPayloadForCompare = (): Record<string, unknown> | null => {
    const latestSuccessfulEntry = readNerisExportHistory().find(
      (entry) =>
        entry.callNumber === callNumber &&
        entry.attemptStatus === "success" &&
        entry.submittedPayloadPreview.trim().length > 0,
    );
    if (!latestSuccessfulEntry) {
      return null;
    }
    const parsed = parseJsonResponseText(latestSuccessfulEntry.submittedPayloadPreview);
    if (!parsed || typeof parsed !== "object") {
      return null;
    }
    const hasNerisPayloadShape =
      parsed.base &&
      typeof parsed.base === "object" &&
      parsed.dispatch &&
      typeof parsed.dispatch === "object";
    return hasNerisPayloadShape ? parsed : null;
  };

  const collectUnmappedFilledFieldLabels = (): string[] => {
    const labels = Object.entries(formValues)
      .filter(([fieldId, fieldValue]) => {
        if (NERIS_PROXY_MAPPED_FORM_FIELD_IDS.has(fieldId)) {
          return false;
        }
        return typeof fieldValue === "string" && fieldValue.trim().length > 0;
      })
      .map(([fieldId]) => nerisFieldLabelById[fieldId] ?? fieldId);
    return dedupeAndCleanStrings(labels).sort((left, right) => left.localeCompare(right));
  };

  const buildIncidentCompareRows = (
    submittedPayload: Record<string, unknown>,
    retrievedIncident: Record<string, unknown>,
  ): IncidentCompareRow[] => {
    const submittedIncidentTypes = readPathValue(submittedPayload, ["incident_types"]);
    const retrievedIncidentTypes = readPathValue(retrievedIncident, ["incident_types"]);
    const submittedPrimaryType = extractPrimaryIncidentType(submittedIncidentTypes);
    const retrievedPrimaryType = extractPrimaryIncidentType(retrievedIncidentTypes);
    const submittedAdditionalTypes = extractAdditionalIncidentTypes(submittedIncidentTypes);
    const retrievedAdditionalTypes = extractAdditionalIncidentTypes(retrievedIncidentTypes);
    const submittedDispatchUnits = extractUnitSummaries(
      readPathValue(submittedPayload, ["dispatch", "unit_responses"]),
    );
    const retrievedDispatchUnits = extractUnitSummaries(
      readPathValue(retrievedIncident, ["dispatch", "unit_responses"]),
    );
    const submittedDispatchUnitResponses = readPathValue(submittedPayload, ["dispatch", "unit_responses"]);
    const retrievedDispatchUnitResponses = readPathValue(retrievedIncident, ["dispatch", "unit_responses"]);
    const submittedResponseModes = extractUnitFieldSummaries(
      submittedDispatchUnitResponses,
      "response_mode",
    );
    const retrievedResponseModes = extractUnitFieldSummaries(
      retrievedDispatchUnitResponses,
      "response_mode",
    );
    const submittedTransportModes = extractUnitFieldSummaries(
      submittedDispatchUnitResponses,
      "transport_mode",
    );
    const retrievedTransportModes = extractUnitFieldSummaries(
      retrievedDispatchUnitResponses,
      "transport_mode",
    );
    const submittedStagedTimes = extractUnitFieldSummaries(
      submittedDispatchUnitResponses,
      "staging",
    );
    const retrievedStagedTimes = extractUnitFieldSummaries(
      retrievedDispatchUnitResponses,
      "staging",
    );
    const submittedCanceledTimes = extractUnitFieldSummaries(
      submittedDispatchUnitResponses,
      "canceled_enroute",
    );
    const retrievedCanceledTimes = extractUnitFieldSummaries(
      retrievedDispatchUnitResponses,
      "canceled_enroute",
    );
    const submittedActionSummary = extractActionNoActionSummary(
      readPathValue(submittedPayload, ["actions_tactics"]),
    );
    const retrievedActionSummary = extractActionNoActionSummary(
      readPathValue(retrievedIncident, ["actions_tactics"]),
    );
    const submittedAidSummary = extractAidSummaries(readPathValue(submittedPayload, ["aids"]));
    const retrievedAidSummary = extractAidSummaries(readPathValue(retrievedIncident, ["aids"]));
    const submittedLocationUseSummary = extractLocationUseSummary(
      readPathValue(submittedPayload, ["base", "location_use"]),
    );
    const retrievedLocationUseSummary = extractLocationUseSummary(
      readPathValue(retrievedIncident, ["base", "location_use"]),
    );

    return [
      buildCompareRow(
        "department-id",
        "Department NERIS ID",
        readPathValue(submittedPayload, ["base", "department_neris_id"]),
        readPathValue(retrievedIncident, ["base", "department_neris_id"]),
      ),
      buildCompareRow(
        "incident-number",
        "Incident Number",
        readPathValue(submittedPayload, ["base", "incident_number"]),
        readPathValue(retrievedIncident, ["base", "incident_number"]),
      ),
      buildCompareRow("primary-incident-type", "Primary Incident Type", submittedPrimaryType, retrievedPrimaryType),
      buildCompareRow(
        "additional-incident-types",
        "Additional Incident Type(s)",
        submittedAdditionalTypes,
        retrievedAdditionalTypes,
      ),
      buildCompareRow(
        "special-modifiers",
        "Special Incident Modifier(s)",
        readPathValue(submittedPayload, ["special_modifiers"]),
        readPathValue(retrievedIncident, ["special_modifiers"]),
        "Some special modifiers are incident-type dependent and may be ignored by NERIS.",
      ),
      buildCompareRow("actions-or-no-action", "Actions / No Action", submittedActionSummary, retrievedActionSummary),
      buildCompareRow(
        "people-present",
        "Were people present?",
        readPathValue(submittedPayload, ["base", "people_present"]),
        readPathValue(retrievedIncident, ["base", "people_present"]),
      ),
      buildCompareRow(
        "displaced-count",
        "Number of People Displaced",
        readPathValue(submittedPayload, ["base", "displacement_count"]),
        readPathValue(retrievedIncident, ["base", "displacement_count"]),
      ),
      buildCompareRow(
        "displacement-causes",
        "Displacement Cause(s)",
        readPathValue(submittedPayload, ["base", "displacement_causes"]),
        readPathValue(retrievedIncident, ["base", "displacement_causes"]),
      ),
      buildCompareRow(
        "narrative-outcome",
        "Narrative - Outcome",
        readPathValue(submittedPayload, ["base", "outcome_narrative"]),
        readPathValue(retrievedIncident, ["base", "outcome_narrative"]),
      ),
      buildCompareRow(
        "narrative-obstacles",
        "Narrative - Obstacles",
        readPathValue(submittedPayload, ["base", "impediment_narrative"]),
        readPathValue(retrievedIncident, ["base", "impediment_narrative"]),
      ),
      buildCompareRow(
        "incident-address-street",
        "Incident Address - Street",
        readPathValue(submittedPayload, ["base", "location", "street"]),
        readPathValue(retrievedIncident, ["base", "location", "street"]),
      ),
      buildCompareRow(
        "incident-address-city",
        "Incident Address - City",
        readPathValue(submittedPayload, ["base", "location", "incorporated_municipality"]),
        readPathValue(retrievedIncident, ["base", "location", "incorporated_municipality"]),
      ),
      buildCompareRow(
        "incident-address-state",
        "Incident Address - State",
        readPathValue(submittedPayload, ["base", "location", "state"]),
        readPathValue(retrievedIncident, ["base", "location", "state"]),
      ),
      buildCompareRow(
        "incident-address-postal",
        "Incident Address - Postal Code",
        readPathValue(submittedPayload, ["base", "location", "postal_code"]),
        readPathValue(retrievedIncident, ["base", "location", "postal_code"]),
      ),
      buildCompareRow(
        "incident-address-county",
        "Incident Address - County",
        readPathValue(submittedPayload, ["base", "location", "county"]),
        readPathValue(retrievedIncident, ["base", "location", "county"]),
      ),
      buildCompareRow(
        "incident-place-type",
        "Incident Place Type",
        readPathValue(submittedPayload, ["base", "location", "place_type"]),
        readPathValue(retrievedIncident, ["base", "location", "place_type"]),
      ),
      buildCompareRow(
        "incident-location-use",
        "Incident Location Use",
        submittedLocationUseSummary,
        retrievedLocationUseSummary,
      ),
      buildCompareRow(
        "dispatch-incident-number",
        "Dispatch Incident Number",
        readPathValue(submittedPayload, ["dispatch", "incident_number"]),
        readPathValue(retrievedIncident, ["dispatch", "incident_number"]),
      ),
      buildCompareRow(
        "dispatch-code",
        "Dispatch Code",
        readPathValue(submittedPayload, ["dispatch", "incident_code"]),
        readPathValue(retrievedIncident, ["dispatch", "incident_code"]),
      ),
      buildCompareRow(
        "dispatch-center-id",
        "Dispatch Center ID",
        readPathValue(submittedPayload, ["dispatch", "center_id"]),
        readPathValue(retrievedIncident, ["dispatch", "center_id"]),
      ),
      buildCompareRow(
        "dispatch-clear-time",
        "Incident Clear Time",
        readPathValue(submittedPayload, ["dispatch", "incident_clear"]),
        readPathValue(retrievedIncident, ["dispatch", "incident_clear"]),
      ),
      buildCompareRow(
        "dispatch-auto-alarm",
        "Automatic Alarm",
        readPathValue(submittedPayload, ["dispatch", "automatic_alarm"]),
        readPathValue(retrievedIncident, ["dispatch", "automatic_alarm"]),
      ),
      buildCompareRow(
        "dispatch-units",
        "Dispatch Units",
        submittedDispatchUnits.units,
        retrievedDispatchUnits.units,
      ),
      buildCompareRow(
        "dispatch-unit-staffing",
        "Dispatch Unit Staffing",
        submittedDispatchUnits.staffing,
        retrievedDispatchUnits.staffing,
      ),
      buildCompareRow(
        "dispatch-unit-response-mode",
        "Dispatch Unit Response Mode",
        submittedResponseModes,
        retrievedResponseModes,
      ),
      buildCompareRow(
        "dispatch-unit-transport-mode",
        "Dispatch Unit Transport Mode",
        submittedTransportModes,
        retrievedTransportModes,
      ),
      buildCompareRow(
        "dispatch-unit-staged-time",
        "Dispatch Unit Staged Time",
        submittedStagedTimes,
        retrievedStagedTimes,
      ),
      buildCompareRow(
        "dispatch-unit-canceled-time",
        "Dispatch Unit Canceled Time",
        submittedCanceledTimes,
        retrievedCanceledTimes,
      ),
      buildCompareRow(
        "dispatch-location-street",
        "Dispatch Location - Street",
        readPathValue(submittedPayload, ["dispatch", "location", "street"]),
        readPathValue(retrievedIncident, ["dispatch", "location", "street"]),
      ),
      buildCompareRow(
        "dispatch-location-city",
        "Dispatch Location - City",
        readPathValue(submittedPayload, ["dispatch", "location", "incorporated_municipality"]),
        readPathValue(retrievedIncident, ["dispatch", "location", "incorporated_municipality"]),
      ),
      buildCompareRow(
        "dispatch-location-state",
        "Dispatch Location - State",
        readPathValue(submittedPayload, ["dispatch", "location", "state"]),
        readPathValue(retrievedIncident, ["dispatch", "location", "state"]),
      ),
      buildCompareRow(
        "dispatch-location-postal",
        "Dispatch Location - Postal Code",
        readPathValue(submittedPayload, ["dispatch", "location", "postal_code"]),
        readPathValue(retrievedIncident, ["dispatch", "location", "postal_code"]),
      ),
      buildCompareRow(
        "dispatch-location-county",
        "Dispatch Location - County",
        readPathValue(submittedPayload, ["dispatch", "location", "county"]),
        readPathValue(retrievedIncident, ["dispatch", "location", "county"]),
      ),
      buildCompareRow("aid-fire-department", "Aid (Fire Department)", submittedAidSummary, retrievedAidSummary),
      buildCompareRow(
        "aid-non-fd",
        "Aid (Non FD)",
        readPathValue(submittedPayload, ["nonfd_aids"]),
        readPathValue(retrievedIncident, ["nonfd_aids"]),
      ),
    ];
  };

  const getRequestedEntityId = (requestConfig: ExportRequestConfig): string => {
    const integration =
      requestConfig.payload.integration && typeof requestConfig.payload.integration === "object"
        ? (requestConfig.payload.integration as Record<string, unknown>)
        : null;
    return integration && typeof integration.entityId === "string" ? integration.entityId : "";
  };

  const executeExport = async (
    requestConfig: ExportRequestConfig,
  ): Promise<ExportExecutionResult> => {
    const isProxyRequest = requestConfig.isProxyRequest;
    // Do not re-save the draft here. A mid-export save of "In Review" raced the post-export
    // "Exported" stamp and left non-admins stuck on In Review after NERIS already accepted the send.
    // The server now marks the report Exported when it stores a successful export receipt.

    const requestController = new AbortController();
    const timeoutId = window.setTimeout(() => requestController.abort(), 20_000);

    try {
      const response = await fetch(requestConfig.exportUrl, {
        method: "POST",
        headers: requestConfig.headers,
        body: JSON.stringify(requestConfig.payload),
        signal: requestController.signal,
      });
      const responseText = await response.text();
      const responseJson = parseJsonResponseText(responseText);
      const submittedEntityId =
        typeof responseJson?.submittedEntityId === "string"
          ? responseJson.submittedEntityId
          : getRequestedEntityId(requestConfig);
      const submittedDepartmentNerisId = extractSubmittedDepartmentFromResponse(responseJson);
      const submittedPayloadPreview =
        toPrettyJson(responseJson?.submittedPayload ?? requestConfig.payload) ||
        toPrettyJson(requestConfig.payload);
      const responseDetail = responseJson ? toPrettyJson(responseJson) : responseText;
      const responseSummary = extractExportResponseSummary(response, responseJson, responseText);
      const recordedByServer = responseJson?.exportRecorded === true;
      if (!response.ok) {
        if (response.status === 403) {
          const troubleshooting =
            responseJson?.troubleshooting &&
            typeof responseJson.troubleshooting === "object"
              ? (responseJson.troubleshooting as Record<string, unknown>)
              : null;
          const accessibleEntityIds = Array.isArray(troubleshooting?.accessibleEntityIds)
            ? (troubleshooting?.accessibleEntityIds as unknown[])
                .filter((value): value is string => typeof value === "string")
                .slice(0, 8)
            : [];
          const submittedDepartmentFromTroubleshooting =
            typeof troubleshooting?.submittedDepartmentNerisId === "string"
              ? troubleshooting.submittedDepartmentNerisId
              : submittedDepartmentNerisId;
          const troubleshootingMessage =
            typeof troubleshooting?.message === "string" ? troubleshooting.message : "";
          const detailedMessage =
            accessibleEntityIds.length
              ? `Export denied (403). ${
                  troubleshootingMessage ||
                  `Submitted entity ID ${submittedEntityId} is not authorized for this token.`
                } Submitted entity ID: ${submittedEntityId}. ${
                  submittedDepartmentFromTroubleshooting
                    ? `Submitted Department NERIS ID: ${submittedDepartmentFromTroubleshooting}. `
                    : ""
                }Accessible entity IDs: ${accessibleEntityIds.join(", ")}`
              : `Export denied (403). ${
                  troubleshootingMessage ||
                  `Submitted entity ID ${submittedEntityId} is not authorized for this token.`
                } Submitted entity ID: ${submittedEntityId}. ${
                  submittedDepartmentFromTroubleshooting
                    ? `Submitted Department NERIS ID: ${submittedDepartmentFromTroubleshooting}.`
                    : ""
                }`;
          throw createExportRequestError(detailedMessage, {
            httpStatus: response.status,
            httpStatusText: response.statusText,
            submittedEntityId,
            submittedDepartmentNerisId: submittedDepartmentFromTroubleshooting,
            responseSummary:
              troubleshootingMessage ||
              responseSummary ||
              "Export denied by NERIS authorization checks.",
            responseDetail,
            submittedPayloadPreview,
            recordedByServer,
          });
        }
        throw createExportRequestError(
          `Export failed (${response.status} ${response.statusText}). ${
            responseSummary || "No response details."
          }`,
          {
            httpStatus: response.status,
            httpStatusText: response.statusText,
            submittedEntityId,
            submittedDepartmentNerisId,
            responseSummary: responseSummary || `${response.status} ${response.statusText}`,
            responseDetail,
            submittedPayloadPreview,
            recordedByServer,
          },
        );
      }

      const exportedAtDate = new Date();
      const exportedAtIso = exportedAtDate.toISOString();
      const exportedAtLabel = new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(exportedAtDate);
      const nerisIdFromNeris =
        typeof responseJson?.neris === "object" &&
        responseJson.neris &&
        typeof (responseJson.neris as Record<string, unknown>).neris_id === "string"
          ? String((responseJson.neris as Record<string, unknown>).neris_id).trim()
          : "";
      const nerisIdFromCreateResult =
        responseJson?.createResult &&
        typeof responseJson.createResult === "object" &&
        typeof (responseJson.createResult as Record<string, unknown>).neris === "object" &&
        (responseJson.createResult as Record<string, unknown>).neris &&
        typeof ((responseJson.createResult as Record<string, unknown>).neris as Record<string, unknown>).neris_id === "string"
          ? String(((responseJson.createResult as Record<string, unknown>).neris as Record<string, unknown>).neris_id).trim()
          : "";
      const nerisIdFromFallback =
        responseJson?.fallback &&
        typeof responseJson.fallback === "object" &&
        typeof (responseJson.fallback as Record<string, unknown>).usedIncidentNerisId === "string"
          ? String((responseJson.fallback as Record<string, unknown>).usedIncidentNerisId).trim()
          : "";
      const nerisId =
        nerisIdFromNeris ||
        nerisIdFromCreateResult ||
        nerisIdFromFallback ||
        "";

      return {
        exportedAtIso,
        exportedAtLabel,
        attemptStatus: "success",
        httpStatus: response.status,
        httpStatusText: response.statusText,
        nerisId,
        submittedEntityId,
        submittedDepartmentNerisId,
        statusLabel: `${response.status} ${response.statusText}`.trim(),
        responseSummary: responseSummary || "Export submitted successfully.",
        responseDetail,
        submittedPayloadPreview,
        recordedByServer,
      };
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw createExportRequestError(
          "Export timed out after 20 seconds. If using local proxy, confirm `npm run proxy` is running, then retry.",
          {
            httpStatus: 0,
            httpStatusText: "Timeout",
            submittedEntityId: getRequestedEntityId(requestConfig),
            submittedDepartmentNerisId: (formValues.fd_neris_id ?? "").trim(),
            responseSummary: "Request timed out before receiving response from export endpoint.",
            responseDetail: "",
            submittedPayloadPreview: toPrettyJson(requestConfig.payload),
          },
        );
      }
      const reason = error instanceof Error ? error.message : "Unknown export error.";
      if (reason.includes("Failed to fetch")) {
        throw createExportRequestError(
          isProxyRequest
            ? "Export request could not reach local proxy. Start it with `npm run proxy`, then retry."
            : "Export request could not reach the endpoint (network/CORS/proxy issue). Check endpoint URL and server logs.",
          {
            httpStatus: 0,
            httpStatusText: "Network Error",
            submittedEntityId: getRequestedEntityId(requestConfig),
            submittedDepartmentNerisId: (formValues.fd_neris_id ?? "").trim(),
            responseSummary: "Network failure (no response body).",
            responseDetail: "",
            submittedPayloadPreview: toPrettyJson(requestConfig.payload),
          },
        );
      }
      if (
        error &&
        typeof error === "object" &&
        "httpStatus" in error
      ) {
        throw error as ExportRequestError;
      }
      throw createExportRequestError(reason, {
        httpStatus: 0,
        httpStatusText: "Unexpected Error",
        submittedEntityId: getRequestedEntityId(requestConfig),
        submittedDepartmentNerisId: (formValues.fd_neris_id ?? "").trim(),
        responseSummary: reason,
        responseDetail: "",
        submittedPayloadPreview: toPrettyJson(requestConfig.payload),
      });
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const appendFailedExportHistoryRecord = (
    error: unknown,
    validatorNameOverride: string,
    statusAtExport: string,
  ) => {
    const metadata =
      error && typeof error === "object" ? (error as ExportRequestError) : null;
    const exportedAtDate = new Date();
    const exportedAtIso = exportedAtDate.toISOString();
    const exportedAtLabel = new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(exportedAtDate);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown export error.";
    const httpStatus = typeof metadata?.httpStatus === "number" ? metadata.httpStatus : 0;
    const httpStatusText =
      typeof metadata?.httpStatusText === "string" ? metadata.httpStatusText : "Error";
    appendNerisExportRecord({
      id: `${detailForSideEffects.callNumber}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      callNumber: detailForSideEffects.callNumber,
      incidentType: detailForSideEffects.incidentType,
      address: detailForSideEffects.address,
      exportedAtIso,
      exportedAtLabel,
      attemptStatus: "failed",
      httpStatus,
      httpStatusText,
      statusLabel: `${httpStatus || "Error"} ${httpStatusText}`.trim(),
      reportStatusAtExport: statusAtExport,
      validatorName: validatorNameOverride.trim(),
      reportWriterName: buildReportWriterName(),
      submittedEntityId:
        typeof metadata?.submittedEntityId === "string" ? metadata.submittedEntityId : "",
      submittedDepartmentNerisId:
        typeof metadata?.submittedDepartmentNerisId === "string"
          ? metadata.submittedDepartmentNerisId
          : (formValues.fd_neris_id ?? "").trim(),
      nerisId: "",
      responseSummary:
        typeof metadata?.responseSummary === "string" && metadata.responseSummary.trim().length > 0
          ? metadata.responseSummary
          : errorMessage,
      responseDetail:
        typeof metadata?.responseDetail === "string" ? metadata.responseDetail : "",
      submittedPayloadPreview:
        typeof metadata?.submittedPayloadPreview === "string"
          ? metadata.submittedPayloadPreview
          : "",
    });
  };

  const reportIsValidated = reportStatus === "In Review" || reportStatus === "Exported";

  const narrativeFormValues = (): Record<string, string> => ({
    ...formValues,
    resource_units_json: JSON.stringify(resourceUnits),
  });
  const narrativeBuildContext = {
    personnelOptions: effectivePersonnelOptions,
  };

  const handleExportReport = async (
    sourceValues?: NerisFormValues,
    options?: { alreadyValidated?: boolean },
  ) => {
    if (!options?.alreadyValidated && !reportIsValidated) {
      setErrorMessage("Validate the report before exporting.");
      return;
    }
    if (!(await flushAutosave())) {
      setErrorMessage("The report could not be saved. Fix the save problem before exporting.");
      return;
    }
    setValidationModal(null);
    setErrorMessage("");
    setSaveMessage("Export in progress...");
    setIsExporting(true);
    try {
      const requestConfig = buildExportRequestConfig(sourceValues);
      const exportResult = await executeExport(requestConfig);
      if (exportResult.recordedByServer) {
        await onServerExportRecorded?.();
      }
      const successMessage =
        exportResult.nerisId
          ? `Report export accepted for ${detailForSideEffects.callNumber} at ${exportResult.exportedAtLabel}. NERIS ID: ${exportResult.nerisId}`
          : `Report export submitted for ${detailForSideEffects.callNumber} at ${exportResult.exportedAtLabel}.`;
      const formValuesOverride: Partial<NerisFormValues> = { ...(sourceValues ?? {}) };
      if (exportResult.nerisId?.trim()) {
        formValuesOverride.incident_neris_id = exportResult.nerisId.trim();
      }
      stampSavedAt(
        "manual",
        "Exported",
        successMessage,
        Object.keys(formValuesOverride).length > 0 ? formValuesOverride : undefined,
      );
      setSaveMessage(successMessage);
    } catch (error) {
      const recordedByServer = Boolean(
        error &&
          typeof error === "object" &&
          "recordedByServer" in error &&
          (error as ExportRequestError).recordedByServer,
      );
      if (recordedByServer) {
        await onServerExportRecorded?.();
      } else {
        appendFailedExportHistoryRecord(error, "", reportStatus);
      }
      setSaveMessage("");
      setErrorMessage(error instanceof Error ? error.message : "Unknown export error.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleValidateAndExport = async () => {
    const { mergedErrors, issueLabels, issueItems, syncedValues } = buildValidationSnapshot();
    setFormValues(syncedValues);
    setSectionErrors(mergedErrors);

    if (issueLabels.length > 0) {
      applyValidationFailure(issueLabels, syncedValues, Object.keys(mergedErrors)[0], issueItems);
      return;
    }

    setErrorMessage("");
    setValidationModal(null);
    const validatorName = signedInDisplayName();
    const valuesWithWriter = {
      ...syncedValues,
      narrative_report_writer: validatorName || syncedValues.narrative_report_writer,
    };
    setFormValues(valuesWithWriter);
    await handleExportReport(valuesWithWriter, { alreadyValidated: true });
  };

  const handleGetIncidentTest = async () => {
    setValidationModal(null);
    setErrorMessage("");
    setSaveMessage("Get Incident test in progress...");
    setIncidentTestResponseDetail("");
    setIncidentCompareRows([]);
    setUnmappedFilledFieldLabels([]);
    setIsFetchingIncidentTest(true);
    try {
      const requestConfig = buildExportRequestConfig();
      if (!requestConfig.isProxyRequest || !requestConfig.exportUrl.includes("/api/neris/export")) {
        throw new Error(
          "Get Incident test requires proxy mode. Set Export URL to /api/neris/export, then retry.",
        );
      }

      const requestedEntityId = getRequestedEntityId(requestConfig).trim();
      if (!requestedEntityId) {
        throw new Error(
          "Missing NERIS entity ID. Set it in Admin Functions → Setup/Configuration → NERIS Configuration → NERIS Export Configuration.",
        );
      }

      const incidentNerisId = getExistingIncidentNerisIdHint();
      if (!NERIS_INCIDENT_ID_PATTERN.test(incidentNerisId)) {
        throw new Error(
          "No valid incident NERIS ID is available yet. Export this report once, then run Get Incident.",
        );
      }

      const getIncidentUrl = requestConfig.exportUrl.replace(
        "/api/neris/export",
        "/api/neris/debug/incident",
      );
      const query = new URLSearchParams({
        entityId: requestedEntityId,
        incidentNerisId,
      });
      const response = await fetch(`${getIncidentUrl}?${query.toString()}`, {
        method: "GET",
      });
      const responseText = await response.text();
      const responseJson = parseJsonResponseText(responseText);
      const responseDetail = responseJson ? toPrettyJson(responseJson) : responseText;
      setIncidentTestResponseDetail(responseDetail);

      if (!response.ok) {
        const summary =
          typeof responseJson?.message === "string" && responseJson.message.trim().length > 0
            ? responseJson.message.trim()
            : `${response.status} ${response.statusText}`;
        throw new Error(`Get Incident failed (${response.status} ${response.statusText}). ${summary}`);
      }

      const responseIncidentId =
        typeof responseJson?.incidentNerisId === "string" &&
        responseJson.incidentNerisId.trim().length > 0
          ? responseJson.incidentNerisId.trim()
          : incidentNerisId;
      const retrievedIncident =
        responseJson?.neris && typeof responseJson.neris === "object"
          ? (responseJson.neris as Record<string, unknown>)
          : null;
      let openedCompare = false;
      if (retrievedIncident) {
        const submittedPayload = readLatestSubmittedPayloadForCompare();
        if (submittedPayload) {
          setIncidentCompareRows(buildIncidentCompareRows(submittedPayload, retrievedIncident));
          openedCompare = true;
        }
      }
      setUnmappedFilledFieldLabels(collectUnmappedFilledFieldLabels());
      setSaveMessage(
        `Get Incident succeeded for ${responseIncidentId}. Open the Admin tab for Submitted vs Retrieved and the test response.`,
      );
      pendingFixJumpRef.current = {
        sectionId: "admin",
        groupId: openedCompare
          ? "admin-submitted-vs-retrieved"
          : "admin-get-incident-test",
      };
      setActiveSectionId("admin");
      setFixJumpSeq((seq) => seq + 1);
      window.scrollTo({ top: 0 });
    } catch (error) {
      setSaveMessage("");
      setErrorMessage(
        error instanceof Error ? error.message : "Unexpected Get Incident test error.",
      );
    } finally {
      setIsFetchingIncidentTest(false);
    }
  };

  const handleValidationModalClose = () => {
    setValidationModal(null);
  };

  const handleDeleteConfirmClose = () => {
    setDeleteConfirmOpen(false);
  };

  const handleDeleteIncident = async () => {
    if (reportStatus === "In Review" || reportStatus === "Exported") {
      setDeleteConfirmOpen(false);
      alert("This report is locked. Unlock it before deleting.");
      return;
    }
    autosaveSuspendedRef.current = true;
    try {
      await onDeleteIncidentCall(callNumber);
      setDeleteConfirmOpen(false);
      navigate("/reporting/neris");
    } catch (error) {
      autosaveSuspendedRef.current = false;
      setDeleteConfirmOpen(false);
      setSaveMessage("");
      setErrorMessage(error instanceof Error ? error.message : "The report was not deleted.");
    }
  };

  const printSummarySections = useMemo((): PrintSummarySection[] => {
    const normalizeForOptionLookup = (value: string) =>
      value.trim().replace(/\s+/g, "_").replace(/\//g, "_").toUpperCase();

    const formatFieldValueForPrint = (field: NerisFieldMetadata, raw: string): string => {
      const value = raw.trim();
      if (!value) return "";
      if (!field.optionsKey) return value;
      const options = getNerisValueOptions(field.optionsKey);
      const byValue = new Map(
        options.map((option) => [normalizeForOptionLookup(option.value), option.label] as const),
      );
      const parts =
        field.inputKind === "multiselect"
          ? value
              .split(",")
              .map((entry) => entry.trim())
              .filter(Boolean)
          : [value];
      const mapped = parts.map((part) => byValue.get(currentNerisValue(normalizeForOptionLookup(part))) ?? part);
      return mapped.join(", ");
    };

    const sections: PrintSummarySection[] = [];
    for (const section of NERIS_FORM_SECTIONS) {
      const fields = getNerisFieldsForSection(section.id);
      const rows: PrintSummaryRow[] = [];
      for (const field of fields) {
        if (field.id === "fire_recovery_billing_json") continue;
        const raw = String(formValues[field.id] ?? "");
        const formatted = formatFieldValueForPrint(field, raw);
        if (!formatted) continue;
        rows.push({ label: field.label, value: formatted });
      }
      if (rows.length > 0) {
        sections.push({ id: section.id, title: section.label, rows });
      }
    }

    const aidRows: PrintSummaryRow[] = [];
    additionalAidEntries.forEach((entry, index) => {
      const bits = [entry.aidDirection, entry.aidType, entry.aidDepartment]
        .map((value) => value.trim())
        .filter(Boolean);
      if (bits.length > 0) {
        aidRows.push({ label: `Aid (FD) #${index + 1}`, value: bits.join(" • ") });
      }
    });
    additionalNonFdAidEntries.forEach((entry, index) => {
      const bits = [entry.aidDirection, entry.aidType].map((value) => value.trim()).filter(Boolean);
      if (bits.length > 0) {
        aidRows.push({ label: `Aid (Non-FD) #${index + 1}`, value: bits.join(" • ") });
      }
    });
    if (aidRows.length > 0) {
      sections.push({ id: "aidSummary", title: "Aid Given / Received", rows: aidRows });
    }

    const resourceRows: PrintSummaryRow[] = [];
    resourceUnits.forEach((unit, index) => {
      const unitBits: string[] = [];
      const unitIdLabel = unit.unitId.trim() || `Unit ${index + 1}`;
      if (unit.unitType.trim()) unitBits.push(`Type: ${unit.unitType.trim()}`);
      if (unit.staffing.trim()) unitBits.push(`Staffing: ${unit.staffing.trim()}`);
      if (unit.responseMode.trim()) unitBits.push(`Response: ${unit.responseMode.trim()}`);
      if (unit.transportMode.trim()) unitBits.push(`Transport: ${unit.transportMode.trim()}`);
      if (unit.dispatchTime.trim()) unitBits.push(`Dispatched: ${unit.dispatchTime.trim()}`);
      if (unit.enrouteTime.trim()) unitBits.push(`Enroute: ${unit.enrouteTime.trim()}`);
      if (unit.stagedTime.trim()) unitBits.push(`Staged: ${unit.stagedTime.trim()}`);
      if (unit.onSceneTime.trim()) unitBits.push(`On Scene: ${unit.onSceneTime.trim()}`);
      if (unit.canceledTime.trim()) unitBits.push(`Canceled: ${unit.canceledTime.trim()}`);
      if (unit.clearTime.trim()) unitBits.push(`Clear: ${unit.clearTime.trim()}`);
      if (unit.personnel.trim()) unitBits.push(`Personnel: ${unit.personnel.trim()}`);
      if (unit.reportWriter.trim()) unitBits.push(`Writer: ${unit.reportWriter.trim()}`);
      if (unit.unitNarrative.trim()) unitBits.push(`Narrative: ${unit.unitNarrative.trim()}`);
      if (pickPrimaryUnit(resourceUnits)?.id === unit.id) unitBits.unshift("Primary unit");
      if (unitBits.length > 0) {
        resourceRows.push({ label: unitIdLabel, value: unitBits.join(" | ") });
      }
    });
    if (resourceRows.length > 0) {
      sections.push({ id: "resourceSummary", title: "Resources", rows: resourceRows });
    }

    if (personOwnerPersons.length > 0 || personOwnerOwners.length > 0) {
      const formatPersonAddressForPrint = (address: PersonOwnerAddress): string => {
        const bits: string[] = [];
        const streetBits: string[] = [];
        if (address.streetHighwayName.trim()) streetBits.push(address.streetHighwayName.trim());
        if (address.poBox.trim()) streetBits.push(`PO Box ${address.poBox.trim()}`);
        if (address.apartmentNumber.trim()) streetBits.push(`Apt ${address.apartmentNumber.trim()}`);
        if (streetBits.length > 0) bits.push(streetBits.join(" • "));

        const cityStateZipBits: string[] = [];
        if (address.city.trim()) cityStateZipBits.push(address.city.trim());
        const stateZip = [address.state.trim(), address.zipCode.trim()].filter(Boolean).join(" ");
        if (stateZip) cityStateZipBits.push(stateZip);
        if (cityStateZipBits.length > 0) {
          // Typically "City, ST ZIP"
          const city = address.city.trim();
          const rest = cityStateZipBits.filter((b) => b !== city).join(", ");
          bits.push(city ? `${city}${rest ? `, ${rest}` : ""}` : cityStateZipBits.join(", "));
        }
        return bits.filter(Boolean).join(" | ");
      };

      const personRows: PrintSummaryRow[] = personOwnerPersons.map((p, index) => {
        const nameBits = [
          [p.firstName.trim(), p.lastName.trim()].filter(Boolean).join(" "),
          p.businessName.trim() ? `(${p.businessName.trim()})` : "",
        ].filter(Boolean);
        const phoneBit = p.phone.trim() ? `Phone: ${p.phone.trim()}` : "";
        const addressBit = formatPersonAddressForPrint(p.address);
        const value = [nameBits.join(" "), phoneBit, addressBit].filter(Boolean).join(" • ");
        return { label: `Person #${index + 1}`, value };
      });
      const ownerRows: PrintSummaryRow[] = personOwnerOwners.map((o, index) => {
        const nameBits = [
          [o.firstName.trim(), o.lastName.trim()].filter(Boolean).join(" "),
          o.businessName.trim() ? `(${o.businessName.trim()})` : "",
        ].filter(Boolean);
        const phoneBit = o.phone.trim() ? `Phone: ${o.phone.trim()}` : "";
        const addressBit = formatPersonAddressForPrint(o.address);
        const value = [nameBits.join(" "), phoneBit, addressBit].filter(Boolean).join(" • ");
        return { label: `Owner #${index + 1}`, value };
      });
      sections.push({
        id: "personOwnerSummary",
        title: "Person/Owner",
        rows: [...personRows, ...ownerRows],
      });
    } else {
      // If the JSON exists but parsing failed (or the data shape changed), still show something.
      const raw = String(formValues.person_owner_persons_json ?? "").trim();
      if (raw) {
        sections.push({
          id: "personOwnerSummary",
          title: "Person/Owner",
          rows: [{ label: "People (raw)", value: raw }],
        });
      }
    }

    const billingRows = billingPrintRows(String(formValues.fire_recovery_billing_json ?? ""), formValues);
    if (billingRows.length > 0) {
      sections.push({ id: "fireRecoveryBillingSummary", title: "Motor Vehicle Collision", rows: billingRows });
    }

    return sections;
  }, [
    additionalAidEntries,
    additionalNonFdAidEntries,
    formValues,
    resourceUnits,
    personOwnerPersons,
    personOwnerOwners,
  ]);

  const handlePrintSummary = () => {
    if (typeof window === "undefined") return;
    void flushAutosave();
    setPrintSummaryOpen(true);
    document.body.classList.add("printing-neris");
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  };

  useEffect(() => {
    if (!printSummaryOpen || typeof window === "undefined") {
      return;
    }
    const cleanup = () => {
      document.body.classList.remove("printing-neris");
      setPrintSummaryOpen(false);
    };
    window.addEventListener("afterprint", cleanup);
    const fallback = window.setTimeout(cleanup, 8_000);
    return () => {
      window.removeEventListener("afterprint", cleanup);
      window.clearTimeout(fallback);
    };
  }, [printSummaryOpen]);

  const handleValidationModalReturn = () => {
    setValidationModal(null);
    navigate("/reporting/neris");
  };

  const savePersonOwnerDraft = () => {
    const cleaned: PersonOwnerPerson = {
      firstName: personOwnerAddPersonDraft.firstName.trim(),
      lastName: personOwnerAddPersonDraft.lastName.trim(),
      businessName: personOwnerAddPersonDraft.businessName.trim(),
      phone: personOwnerAddPersonDraft.phone.trim(),
      affiliation: personOwnerAddPersonDraft.affiliation.trim(),
      address: {
        streetHighwayName:
          personOwnerAddPersonDraft.address.streetHighwayName.trim(),
        poBox: personOwnerAddPersonDraft.address.poBox.trim(),
        apartmentNumber:
          personOwnerAddPersonDraft.address.apartmentNumber.trim(),
        city: personOwnerAddPersonDraft.address.city.trim(),
        state: personOwnerAddPersonDraft.address.state.trim(),
        zipCode: personOwnerAddPersonDraft.address.zipCode.trim(),
      },
    };

    const nextPersons = (() => {
      if (personOwnerEditIndex === null) {
        return [...personOwnerPersons, cleaned];
      }
      const next = [...personOwnerPersons];
      if (personOwnerEditIndex >= 0 && personOwnerEditIndex < next.length) {
        next[personOwnerEditIndex] = cleaned;
        return next;
      }
      return [...next, cleaned];
    })();

    stampSavedAt(
      "manual",
      reportStatus,
      undefined,
      buildPersonOwnerFormOverrides(nextPersons, personOwnerOwners),
    );

    resetPersonOwnerAddPersonDraft();
    setPersonOwnerAddPersonModalOpen(false);
  };

  const resolveFixJumpTarget = (
    fieldId: string | undefined,
  ): { sectionId: NerisSectionId; groupId?: string; fieldId?: string } => {
    if (!fieldId) {
      return { sectionId: "core" };
    }
    if (fieldId === "resource_primary_unit_id" && resourceUnits.length === 0) {
      return {
        sectionId: "resources",
        fieldId: "neris-add-unit-select",
      };
    }
    const resourceMatch = fieldId.match(RESOURCE_UNIT_ERROR_KEY_PATTERN);
    if (resourceMatch) {
      return {
        sectionId: "resources",
        groupId: `unit-${resourceMatch[1]}`,
        fieldId: resourceUnitValidationErrorKey(resourceMatch[1], resourceMatch[2] as NerisUnitFieldKey),
      };
    }
    if (fieldId.startsWith("fire_recovery_billing_gap_")) {
      // Call details are not shown on the billing tab, so open the tab where the missing one is typed.
      const missing = findBillingGaps(
        parseBilling(formValues.fire_recovery_billing_json ?? ""),
        formValues,
        fireRecoveryRequirementSettings,
        "",
        { omitFiledBy: true },
      ).required[Number(fieldId.slice("fire_recovery_billing_gap_".length))];
      const billingFieldByGap: Record<string, string> = {
        "fr.runDate": "incident_onset_date",
        "fr.alarm": "incident_time_call_arrival",
        "fr.runNumber": "incident_internal_id",
        "fr.street": "incident_location_address",
        "fr.city": "incident_location_city",
        "fr.state": "incident_location_state",
        "fr.zip": "incident_location_zip",
      };
      const billingFieldId = missing ? billingFieldByGap[missing.key] : undefined;
      if (billingFieldId) return resolveFixJumpTarget(billingFieldId);
      if (missing?.key === "fr.lawEnforcementNumber") {
        return { sectionId: "fireRecoveryBilling", fieldId: "fr-law-number" };
      }
      return { sectionId: missing?.fixSection || "fireRecoveryBilling" };
    }
    if (fieldId.startsWith("person_owner_")) {
      return {
        sectionId: "personOwner",
        groupId: "personOwner-person",
        fieldId: "neris-person-add",
      };
    }
    const sectionId = nerisFieldSectionById[fieldId] ?? "core";
    const groups = nerisSectionGroups(sectionId, nerisSectionLabelById[sectionId] ?? sectionId);
    const partitioned = partitionFieldsByGroup(groups, getNerisFieldsForSection(sectionId));
    let groupId: string | undefined;
    for (const [candidateGroupId, fields] of partitioned) {
      if (fields.some((field) => field.id === fieldId)) {
        groupId = candidateGroupId;
        break;
      }
    }
    return { sectionId, groupId, fieldId };
  };

  const jumpToValidationIssue = (fieldId: string | undefined) => {
    const target = resolveFixJumpTarget(fieldId);
    const resourceMatch = fieldId?.match(RESOURCE_UNIT_ERROR_KEY_PATTERN);
    if (resourceMatch) {
      const unitId = resourceMatch[1];
      const unitField = resourceMatch[2] as NerisUnitFieldKey;
      setResourceUnits((previous) =>
        previous.map((entry) =>
          entry.id === unitId
            ? {
                ...entry,
                isExpanded: true,
                showTimesEditor: UNIT_TIME_FIELD_KEYS.has(unitField) ? true : entry.showTimesEditor,
              }
            : entry,
        ),
      );
      if (unitField === "unitNarrative" || unitField === "reportWriter") {
        setOpenUnitNarrativeIds((previous) => ({ ...previous, [unitId]: true }));
      }
    }
    if (
      target.fieldId === "incident_location_address" ||
      target.fieldId?.startsWith("incident_location_") ||
      target.fieldId?.startsWith("dispatch_location_")
    ) {
      setIncidentLocationOpen(true);
    }
    setValidationModal(null);
    setEditFieldsMode(false);
    setShowRequiredOnly(false);
    pendingFixJumpRef.current = target;
    setActiveSectionId(target.sectionId);
    setFixJumpSeq((seq) => seq + 1);
    window.scrollTo({ top: 0 });
  };

  const handleValidationModalFixIssues = () => {
    jumpToValidationIssue(validationModal?.firstIssueFieldId);
  };

  const handleUnlock = () => {
    setSectionErrors({});
    setErrorMessage("");
    setSaveMessage("");
    if (!unlockNerisDraft) {
      stampSavedAt("manual", "Draft", "Report unlocked. You can edit again.");
      return;
    }
    void unlockNerisDraft()
      .then(() => {
        setReportStatus("Draft");
        setSaveMessage("Report unlocked. You can edit again.");
      })
      .catch((error: unknown) => {
        setErrorMessage(error instanceof Error ? error.message : "The report was not unlocked.");
      });
  };

  const goToNextSection = () => {
    if (!hasNextSection) {
      return;
    }
    setSectionErrors({});
    setErrorMessage("");
    setValidationModal(null);
    stampSavedAt("auto");
    const nextSection = visibleNerisSections[sectionIndex + 1];
    if (nextSection) {
      setActiveSectionId(nextSection.id);
      window.scrollTo({ top: 0 });
    }
  };

  const goToPreviousSection = () => {
    void flushAutosave();
    const previousSection = visibleNerisSections[sectionIndex - 1];
    if (previousSection) {
      setActiveSectionId(previousSection.id);
      window.scrollTo({ top: 0 });
    }
  };

  const addAdditionalAidEntry = () => {
    setPendingAdditionalAid("fd");
    setValidationModal(null);
  };

  const updateAdditionalAidEntry = (
    index: number,
    field: keyof AidEntry,
    nextValue: string,
  ) => {
    setAdditionalAidEntries((previous) =>
      previous.map((entry, entryIndex) =>
        entryIndex === index
          ? {
              ...entry,
              [field]: nextValue,
            }
          : entry,
      ),
    );
    setSaveMessage("");
    setErrorMessage("");
    setValidationModal(null);
    if (reportStatus !== "Draft") {
      setReportStatus("Draft");
    }
  };

  const addAdditionalNonFdAidEntry = () => {
    setPendingAdditionalAid("nonfd");
    setValidationModal(null);
  };

  const commitPendingAdditionalAidAs = (kind: "FIRE_DEPARTMENT" | "NON_FD_AID") => {
    if (kind === "FIRE_DEPARTMENT") {
      setAdditionalAidEntries((previous) => [...previous, { ...EMPTY_AID_ENTRY }]);
    } else {
      setAdditionalNonFdAidEntries((previous) => [...previous, { ...EMPTY_NONFD_AID_ENTRY }]);
    }
    setPendingAdditionalAid(null);
    setValidationModal(null);
  };

  const cancelPendingAdditionalAid = () => {
    setPendingAdditionalAid(null);
    setValidationModal(null);
  };

  const removeAdditionalAidEntry = (index: number) => {
    setAdditionalAidEntries((previous) => previous.filter((_, entryIndex) => entryIndex !== index));
    setSaveMessage("");
    setErrorMessage("");
    setValidationModal(null);
    if (reportStatus !== "Draft") {
      setReportStatus("Draft");
    }
  };

  const removeAdditionalNonFdAidEntry = (index: number) => {
    setAdditionalNonFdAidEntries((previous) =>
      previous.filter((_, entryIndex) => entryIndex !== index),
    );
    setSaveMessage("");
    setErrorMessage("");
    setValidationModal(null);
    if (reportStatus !== "Draft") {
      setReportStatus("Draft");
    }
  };

  const updateAdditionalNonFdAidEntry = (
    index: number,
    field: keyof NonFdAidEntry,
    nextValue: string,
  ) => {
    setAdditionalNonFdAidEntries((previous) =>
      previous.map((entry, entryIndex) =>
        entryIndex === index
          ? {
              ...entry,
              [field]: nextValue,
            }
          : entry,
      ),
    );
    setSaveMessage("");
    setErrorMessage("");
    setValidationModal(null);
    if (reportStatus !== "Draft") {
      setReportStatus("Draft");
    }
  };

  const progressValues = ensureStructuredLocations(validationValues);
  const fieldProgress = (fields: NerisFieldMetadata[]): NerisProgress =>
    fields.reduce(
      (sum, field) => {
        if (!isFieldEffectivelyRequired(field, progressValues, adminRequiredFieldIds, relaxedRequiredFieldIds)) return sum;
        const filled = (progressValues[field.id] ?? "").trim().length > 0;
        return { missing: sum.missing + (filled ? 0 : 1), total: sum.total + 1 };
      },
      { missing: 0, total: 0 },
    );
  const unitMissingById = new Map(
    resourceUnits.map((unitEntry, unitIndex) => [
      unitEntry.id,
      Object.keys(validateResourceUnit(unitEntry, unitIndex).errors).length,
    ]),
  );
  const sectionProgress = (sectionId: NerisSectionId): NerisProgress => {
    if (sectionId === "admin") {
      return { missing: 0, total: 0 };
    }
    const counts = fieldProgress(getNerisFieldsForSection(sectionId));
    if (sectionId === "resources") {
      unitMissingById.forEach((missing) => {
        counts.missing += missing;
        counts.total += 1;
      });
    }
    if (sectionId === "fireRecoveryBilling") {
      counts.missing += billingValidationIssueLabels(formValues, fireRecoveryRequirementSettings).length;
      counts.total += 1;
    }
    if (sectionId === "riskReduction") {
      for (const fieldId of riskDetailRequiredIds(progressValues, fieldLayout, adminRequiredFieldIds)) {
        counts.total += 1;
        if (!isRiskDetailFilled(fieldId, progressValues)) counts.missing += 1;
      }
    }
    return counts;
  };

  const currentGroups: NerisFormGroup[] =
    currentSection.id === "resources"
      ? resourceUnits.length
        ? resourceUnits.map((unitEntry, unitIndex) => ({
            id: `unit-${unitEntry.id}`,
            label: unitEntry.unitId.trim() || `Unit ${unitIndex + 1}`,
            kind: "custom" as const,
          }))
        : [{ id: "resources", label: "Units", kind: "custom" as const }]
      : nerisSectionGroups(currentSection.id, currentSection.label);
  const fieldsByGroup = partitionFieldsByGroup(currentGroups, displayedSectionFieldsFiltered);
  const allFieldsByGroup = partitionFieldsByGroup(currentGroups, displayedSectionFields);
  const firstFieldsGroupId =
    currentGroups.find((group) => group.kind === "fields")?.id ?? currentSection.id;
  const visibleGroups = currentGroups.filter((group) => {
    if (currentSection.id === "admin") {
      if (group.id === "admin-submitted-vs-retrieved") {
        return incidentCompareRows.length > 0;
      }
      if (group.id === "admin-get-incident-test") {
        return isSuperadmin(role) && incidentTestResponseDetail.trim().length > 0;
      }
      return true;
    }
    if (group.kind === "custom") return true;
    if (editFieldsMode) return group.kind === "fields";
    const builtInCount = fieldsByGroup.get(group.id)?.length ?? 0;
    const customCount = placementsForNerisGroup(
      customFieldDefinitions,
      currentSection.id,
      group.id,
      { includeSectionOrphans: group.id === firstFieldsGroupId },
    ).length;
    return builtInCount > 0 || customCount > 0;
  });
  const hasGroupAnchors = visibleGroups.length > 1;
  const groupAnchorId = (groupId: string) =>
    hasGroupAnchors ? nerisGroupDomId(groupId) : undefined;
  const groupProgress = (group: NerisFormGroup): NerisProgress | null => {
    if (!hasGroupAnchors) return sectionProgress(currentSection.id);
    if (group.id.startsWith("unit-")) {
      return { missing: unitMissingById.get(group.id.slice("unit-".length)) ?? 0, total: 1 };
    }
    if (group.kind === "fields") return fieldProgress(allFieldsByGroup.get(group.id) ?? []);
    return null;
  };
  const visibleGroupKey = visibleGroups.map((group) => group.id).join("|");

  const renderSectionFieldNodes = (field: NerisFieldMetadata): ReactNode[] => {
    const nodes: ReactNode[] = [];
    if (currentSection.id === "core" && field.id === "dispatch_location_address") {
      nodes.push(
        <div
          key="location-imported-address"
          className="field-span-two neris-imported-address-block"
        >
          <div className="neris-imported-address-header">
            <label htmlFor="location-imported-address-box">
              Imported address/dispatch location
            </label>
          </div>
          <div id="location-imported-address-box" className="neris-imported-address">
            {importedLocationAddress}
          </div>
        </div>,
      );
    }
    if (currentSection.id === "location" && field.id === "location_direction_of_travel") {
      nodes.push(
        <div
          key="location-direction-of-travel-link"
          className="field-span-two neris-location-add-links"
        >
          <button
            type="button"
            className="link-button"
            aria-expanded={showDirectionOfTravelField}
            onClick={() =>
              setShowDirectionOfTravelField((previous) => !previous)
            }
          >
            Add Direction of Travel
          </button>
        </div>,
      );
    }
    if (currentSection.id === "location" && field.id === "location_cross_street_type") {
      nodes.push(
        <div
          key="location-cross-street-link"
          className="field-span-two neris-location-add-links"
        >
          <button
            type="button"
            className="link-button"
            aria-expanded={showCrossStreetTypeField}
            onClick={() =>
              setShowCrossStreetTypeField((previous) => !previous)
            }
          >
            Add Cross Street -&gt; RL
          </button>
        </div>,
      );
    }
    nodes.push(renderNerisField(field, `field-${field.id}`));
    return nodes;
  };

  const openSection = (sectionId: NerisSectionId) => {
    void flushAutosave();
    setActiveSectionId(sectionId);
    window.scrollTo({ top: 0 });
  };

  const jumpToGroup = (groupId: string) => {
    groupSpyPausedUntilRef.current = Date.now() + 900;
    setActiveGroupId(groupId);
    if (!hasGroupAnchors) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    document
      .getElementById(nerisGroupDomId(groupId))
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  useEffect(() => {
    const groupIds = visibleGroupKey.split("|").filter((id) => id.length > 0);
    setActiveGroupId(groupIds[0] ?? "");
    const targets = groupIds
      .map((id) => document.getElementById(nerisGroupDomId(id)))
      .filter((element): element is HTMLElement => Boolean(element));
    if (targets.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (Date.now() < groupSpyPausedUntilRef.current) return;
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveGroupId(visible[0].target.id.replace("neris-group-", ""));
      },
      { rootMargin: "-130px 0px -55% 0px" },
    );
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [visibleGroupKey]);

  useEffect(() => {
    const pending = pendingFixJumpRef.current;
    if (!pending || currentSection.id !== pending.sectionId) {
      return;
    }
    pendingFixJumpRef.current = null;
    const runJump = () => {
      if (pending.fieldId) {
        const field =
          document.getElementById(`neris-field-${pending.fieldId}`) ??
          document.getElementById(pending.fieldId);
        if (field) {
          field.scrollIntoView({ behavior: "smooth", block: "center" });
          const focusable =
            field instanceof HTMLElement && field.matches("input, select, textarea, button")
              ? field
              : field.querySelector("input, select, textarea, button");
          if (focusable instanceof HTMLElement) focusable.focus({ preventScroll: true });
          return;
        }
      }
      if (pending.groupId) {
        groupSpyPausedUntilRef.current = Date.now() + 900;
        setActiveGroupId(pending.groupId);
        document
          .getElementById(nerisGroupDomId(pending.groupId))
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
    requestAnimationFrame(() => requestAnimationFrame(runJump));
  }, [currentSection.id, visibleGroupKey, fixJumpSeq]);

  const hasReportDetail = Boolean(detail);
  useEffect(() => {
    const header = ehrHeaderRef.current;
    if (!header) return;
    const observer = new ResizeObserver(() => setEhrHeaderHeight(Math.ceil(header.offsetHeight)));
    observer.observe(header);
    return () => observer.disconnect();
  }, [hasReportDetail]);

  const renderNerisField = (field: NerisFieldMetadata, fieldKey?: string) => {
    const inputId = `neris-field-${field.id}`;
    const value = formValues[field.id] ?? "";
    const isRequired = isFieldEffectivelyRequired(
      field,
      formValues,
      adminRequiredFieldIds,
      relaxedRequiredFieldIds,
    );
    const isRequiredFilled = value.trim().length > 0;
    const requiredMark = isRequired ? (
      <span
        className={`ems-required${isRequiredFilled ? " done" : ""}`}
        aria-label={isRequiredFilled ? "required filled" : "required"}
      />
    ) : null;
    const options = field.optionsKey ? getNerisValueOptions(field.optionsKey) : [];
    const error = sectionErrors[field.id];
    const wrapperClassName = field.layout === "full" ? "field-span-two" : undefined;
    const normalizedSingleValue = currentNerisValue(normalizeNerisEnumValue(value));
    const isPrimaryIncidentTypeField =
      field.id === "primary_incident_type" &&
      field.inputKind === "select" &&
      field.optionsKey === "incident_type";
    const isAdditionalIncidentTypesField =
      field.id === "additional_incident_types" &&
      field.inputKind === "multiselect" &&
      field.optionsKey === "incident_type";
    const isActionsTakenField =
      field.id === "incident_actions_taken" &&
      field.inputKind === "multiselect" &&
      field.optionsKey === "action_tactic";
    const isSpecialIncidentModifiersField =
      field.id === "special_incident_modifiers" &&
      field.inputKind === "multiselect" &&
      field.optionsKey === "incident_modifier";
    const isLocationUseField =
      (field.id === "location_use_primary" || field.id === "location_use_secondary") &&
      field.inputKind === "select" &&
      field.optionsKey === "location_use";
    const isLocationInUseField =
      field.id === "location_in_use" &&
      field.inputKind === "select" &&
      field.optionsKey === "yes_no";
    const isLocationUsedAsIntendedField =
      field.id === "location_used_as_intended" &&
      field.inputKind === "select" &&
      field.optionsKey === "yes_no";
    const isNoActionReasonField =
      field.id === "incident_noaction" &&
      field.inputKind === "select" &&
      field.optionsKey === "no_action";
    const isAutomaticAlarmField =
      field.id === "dispatch_automatic_alarm" &&
      field.inputKind === "select" &&
      field.optionsKey === "yes_no";
    const isPeoplePresentField =
      field.id === "incident_people_present" &&
      field.inputKind === "select" &&
      field.optionsKey === "yes_no";
    const isDisplacedNumberField =
      field.id === "incident_displaced_number" && field.inputKind === "text";
    const isDisplacementCauseField =
      field.id === "incident_displaced_cause" &&
      field.inputKind === "multiselect" &&
      field.optionsKey === "displace_cause_incident";
    const isAidGivenQuestionField =
      field.id === "incident_has_aid" &&
      field.inputKind === "select" &&
      field.optionsKey === "yes_no";
    const isAidAgencyTypeField =
      field.id === "incident_aid_agency_type" &&
      field.inputKind === "select" &&
      field.optionsKey === "aid_agency_type";
    const isAidDirectionField =
      field.id === "incident_aid_direction" &&
      field.inputKind === "select" &&
      field.optionsKey === "aid_direction";
    const isAidTypeField =
      field.id === "incident_aid_type" &&
      field.inputKind === "select" &&
      field.optionsKey === "aid_type";
    const isAidDepartmentField =
      field.id === "incident_aid_department_name" &&
      field.inputKind === "select" &&
      field.optionsKey === "aid_department";
    const isAidNonFdField =
      field.id === "incident_aid_nonfd" &&
      field.inputKind === "multiselect" &&
      field.optionsKey === "aid_nonfd";
    const isAidManagedHiddenField =
      isAidAgencyTypeField ||
      isAidDirectionField ||
      isAidTypeField ||
      isAidDepartmentField ||
      isAidNonFdField;
    const hasNoActionSelected = (formValues.incident_noaction ?? "").trim().length > 0;
    const isNoActionReasonDisabled = (formValues.incident_actions_taken ?? "").trim().length > 0;
    const isActionsTakenDisabled = hasNoActionSelected;
    const isSingleChoiceButtonField =
      isNoActionReasonField ||
      isAutomaticAlarmField ||
      isPeoplePresentField ||
      isLocationInUseField ||
      isLocationUsedAsIntendedField;
    const displacedNumberValue = Number.parseInt(
      (formValues.incident_displaced_number ?? "").trim(),
      10,
    );
    const selectedPrimaryAidDepartment = (formValues.incident_aid_department_name ?? "").trim();
    const selectedAdditionalAidDepartments = additionalAidEntries
      .map((entry) => entry.aidDepartment.trim())
      .filter((entry) => entry.length > 0);
    const selectedPrimaryNonFdAidTypes = (formValues.incident_aid_nonfd ?? "")
      .split(",")
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);
    const selectedAdditionalNonFdAidTypes = additionalNonFdAidEntries
      .map((entry) => entry.aidType.trim())
      .filter((entry) => entry.length > 0);

    if (
      field.id === "incident_displaced_cause" &&
      (Number.isNaN(displacedNumberValue) || displacedNumberValue <= 0)
    ) {
      return null;
    }
    if (isDisplacedNumberField && (formValues.incident_people_present ?? "") !== "YES") {
      return null;
    }
    if (isAidManagedHiddenField) {
      return null;
    }
    if (field.id === "location_direction_of_travel" && !showDirectionOfTravelField) {
      return null;
    }
    if (field.id === "location_cross_street_type" && !showCrossStreetTypeField) {
      return null;
    }
    if (field.id === "location_cross_street_name" && !showCrossStreetTypeField) {
      return null;
    }
    if (
      field.id === "dispatch_location_address" ||
      field.id === "dispatch_location_street" ||
      field.id === "dispatch_location_city" ||
      field.id === "dispatch_location_state" ||
      field.id === "dispatch_location_zip" ||
      field.id === "location_state" ||
      field.id === "location_postal_code"
    ) {
      return null;
    }
    const incidentLocationPartFields = new Set([
      "incident_location_street",
      "incident_location_city",
      "incident_location_state",
      "incident_location_zip",
    ]);
    if (incidentLocationPartFields.has(field.id) && !incidentLocationOpen) return null;
    const isLocationSummary =
      field.id === "dispatch_location_address" || field.id === "incident_location_address";
    const locationSummaryValue = isLocationSummary
      ? composeAddressLine(
          formValues[field.id.replace("_address", "_street")] ?? "",
          formValues[field.id.replace("_address", "_city")] ?? "",
          formValues[field.id.replace("_address", "_state")] ?? "",
          formValues[field.id.replace("_address", "_zip")] ?? "",
        )
      : value;
    if (
      isLocationUsedAsIntendedField &&
      (formValues.location_in_use ?? "").trim() !== "YES"
    ) {
      return null;
    }
    if (
      field.id === "location_vacancy_cause" &&
      (formValues.location_in_use ?? "").trim() !== "NO"
    ) {
      return null;
    }
    if (currentSection.id === "resources" && field.id.startsWith("resource_")) {
      return null;
    }
    if (currentSection.id === "riskReduction") {
      return null;
    }
    if (
      currentSection.id === "emergingHazards" &&
      [
        "emerg_haz_electric_type",
        "emerg_haz_pv_type",
        "emerg_haz_pv_source_target",
        "emerg_haz_suppression_methods",
      ].includes(field.id)
    ) {
      return null;
    }

    return (
      <div key={fieldKey} className={wrapperClassName}>
        {!isAidGivenQuestionField && !isLocationSummary ? (
          <label
            htmlFor={inputId}
            className={`ems-field-label${isNoActionReasonField ? " neris-field-label-italic" : ""}`}
          >
            {field.label}
            {requiredMark}
          </label>
        ) : null}
        {isLocationSummary ? (
          <div className="neris-location-label-row">
            <button
              type="button"
              className="fr-party-toggle neris-location-toggle"
              aria-expanded={incidentLocationOpen}
              onClick={() => setIncidentLocationOpen((previous) => !previous)}
            >
              <span className="fr-party-chevron" aria-hidden="true">
                {incidentLocationOpen ? "▾" : "▸"}
              </span>
              <span className="ems-field-label">
                {field.label}
                {requiredMark}
              </span>
            </button>
            {field.id === "incident_location_address" ? (
              <button
                type="button"
                className="link-button"
                disabled={!canEdit}
                onClick={fillIncidentLocationFromDispatch}
              >
                Same as dispatch
              </button>
            ) : null}
          </div>
        ) : null}

        {field.inputKind === "textarea" ? (
          <textarea
            id={inputId}
            rows={field.rows ?? 6}
            value={value}
            placeholder={field.placeholder}
            onChange={(event) => updateFieldValue(field.id, event.target.value)}
          />
        ) : null}

        {(field.inputKind === "text" ||
          field.inputKind === "date" ||
          field.inputKind === "time" ||
          field.inputKind === "datetime" ||
          field.inputKind === "readonly") ? (
          (() => {
            const allowAdminEditReadonly =
              field.id === "incident_neris_id" && isAdminOrHigher(role);
            const isReadonlyField =
              (field.inputKind === "readonly" && !allowAdminEditReadonly) || isLocationSummary;
            const isIncidentTimesField =
              currentSection.id === "incidentTimes" && field.inputKind === "datetime";
            const isIncidentOnsetTimeField =
              currentSection.id === "core" && field.id === "incident_onset_time";

            if (isIncidentTimesField) {
              const timeDraftKey = `incidentTimes:${field.id}`;
              const currentDatePart = formatResourceDatePart(value);
              const currentTimePart =
                incidentTimeDraft?.key === timeDraftKey
                  ? incidentTimeDraft.value
                  : timeInputText(value);

              return (
                <span className="neris-resource-datetime-inputs">
                  <input
                    id={inputId}
                    type="date"
                    value={currentDatePart}
                    onChange={(e) =>
                      updateFieldValue(
                        field.id,
                        combineResourceDateTimeFromParts(
                          e.target.value,
                          formatResourceTimePart(value),
                        ) || (e.target.value ? `${e.target.value}T00:00:00` : ""),
                      )
                    }
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="00:00:00"
                    value={currentTimePart}
                    onFocus={() =>
                      setIncidentTimeDraft({
                        key: timeDraftKey,
                        value: timeInputText(value),
                      })
                    }
                    onChange={(e) =>
                      setIncidentTimeDraft((prev) =>
                        prev?.key === timeDraftKey
                          ? { ...prev, value: e.target.value }
                          : { key: timeDraftKey, value: e.target.value },
                      )
                    }
                    onBlur={() => {
                      const raw =
                        incidentTimeDraft?.key === timeDraftKey
                          ? incidentTimeDraft.value
                          : timeInputText(value);
                      const normalized = parseTimeInput24h(raw);
                      updateFieldValue(
                        field.id,
                        combineResourceDateTimeFromParts(currentDatePart, normalized) || value,
                      );
                      setIncidentTimeDraft(null);
                    }}
                  />
                </span>
              );
            }

            if (isIncidentOnsetTimeField) {
              const timeDraftKey = `core:${field.id}`;
              const shown =
                incidentTimeDraft?.key === timeDraftKey
                  ? incidentTimeDraft.value
                  : blankMidnightTime(value);
              return (
                <input
                  id={inputId}
                  type="text"
                  inputMode="numeric"
                  placeholder="00:00:00"
                  readOnly={isReadonlyField}
                  value={shown}
                  onFocus={() =>
                    setIncidentTimeDraft({
                      key: timeDraftKey,
                      value: blankMidnightTime(value),
                    })
                  }
                  onChange={(event) =>
                    setIncidentTimeDraft((prev) =>
                      prev?.key === timeDraftKey
                        ? { ...prev, value: event.target.value }
                        : { key: timeDraftKey, value: event.target.value },
                    )
                  }
                  onBlur={() => {
                    const raw = incidentTimeDraft?.key === timeDraftKey ? incidentTimeDraft.value : value;
                    const normalized = parseTimeInput24h(raw);
                    updateFieldValue(field.id, normalized);
                    setIncidentTimeDraft(null);
                  }}
                />
              );
            }
            const genericInput = (
          <input
            id={inputId}
            className={isLocationSummary ? "neris-location-locked" : undefined}
            type={
              field.inputKind === "readonly"
                ? "text"
                : field.inputKind === "datetime"
                  ? "datetime-local"
                  : field.inputKind
            }
            step={field.inputKind === "time" ? 1 : undefined}
            readOnly={isReadonlyField}
            value={isLocationSummary ? locationSummaryValue : value}
            placeholder={field.placeholder}
            onChange={(event) => {
              if (isLocationSummary) return;
              updateFieldValue(field.id, event.target.value);
            }}
          />
            );
            if (field.id !== "incident_location_zip") return genericInput;
            return (
              <>
                <span className="neris-zip-lookup-row">
                  {genericInput}
                  <button
                    type="button"
                    className="neris-zip-lookup-button"
                    title="Look up city, state, country and county from the street and ZIP"
                    aria-label="Look up city, state, country and county from the street and ZIP"
                    disabled={!canEdit || zipLookupState.busy}
                    onClick={() => void lookupIncidentLocationFromZip()}
                  >
                    <Search size={16} aria-hidden="true" />
                  </button>
                </span>
                {zipLookupState.message ? (
                  <small className="field-error">{zipLookupState.message}</small>
                ) : null}
              </>
            );
          })()
        ) : null}

        {isAidGivenQuestionField ? (
          <div className="neris-aid-block">
            <div className="neris-aid-question">
              <label className="ems-field-label">
                Was aid given or received?
                {requiredMark}
              </label>
              <div className="neris-single-choice-row" role="group" aria-label="Was aid given or received?">
                {getNerisValueOptions("yes_no").map((option) => {
                  const isSelected = option.value === (formValues.incident_has_aid ?? "");
                  return (
                    <button
                      key={`incident-has-aid-${option.value}`}
                      type="button"
                      className={`neris-single-choice-button${isSelected ? " selected" : ""}`}
                      aria-pressed={isSelected}
                      onClick={() =>
                        updateFieldValue(
                          "incident_has_aid",
                          togglePillValue(formValues.incident_has_aid ?? "", option.value),
                        )
                      }
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              {sectionErrors.incident_has_aid ? (
                <small className="field-error">{sectionErrors.incident_has_aid}</small>
              ) : null}
            </div>

            {(formValues.incident_has_aid ?? "") === "YES" ? (
              <div className="neris-aid-question">
                <label>Aid Type</label>
                <div className="neris-single-choice-row" role="group" aria-label="Aid Type">
                  {getNerisValueOptions("aid_agency_type").map((option) => {
                    const isSelected = option.value === (formValues.incident_aid_agency_type ?? "");
                    return (
                      <button
                        key={`incident-aid-agency-${option.value}`}
                        type="button"
                        className={`neris-single-choice-button${isSelected ? " selected" : ""}`}
                        aria-pressed={isSelected}
                        onClick={() =>
                          updateFieldValue(
                            "incident_aid_agency_type",
                            togglePillValue(
                              formValues.incident_aid_agency_type ?? "",
                              option.value,
                            ),
                          )
                        }
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                {sectionErrors.incident_aid_agency_type ? (
                  <small className="field-error">{sectionErrors.incident_aid_agency_type}</small>
                ) : null}
              </div>
            ) : null}

            {(formValues.incident_has_aid ?? "") === "YES" &&
            (formValues.incident_aid_agency_type ?? "") === "NON_FD_AID" ? (
              <div className="neris-aid-question">
                <label>Aid direction</label>
                <div className="neris-single-choice-row" role="group" aria-label="Non FD aid direction">
                  {getNerisValueOptions("aid_direction").map((option) => {
                    const isSelected = option.value === (formValues.incident_aid_direction ?? "");
                    return (
                      <button
                        key={`incident-nonfd-aid-direction-${option.value}`}
                        type="button"
                        className={`neris-single-choice-button${isSelected ? " selected" : ""}`}
                        aria-pressed={isSelected}
                        onClick={() =>
                          updateFieldValue(
                            "incident_aid_direction",
                            togglePillValue(formValues.incident_aid_direction ?? "", option.value),
                          )
                        }
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                <p className="field-hint">Saved on this report for department tracking. Not sent in the NERIS export yet.</p>
                {sectionErrors.incident_aid_direction ? (
                  <small className="field-error">{sectionErrors.incident_aid_direction}</small>
                ) : null}

                <label className="neris-aid-subfield-label">Non FD Aid</label>
                <NerisFlatMultiOptionSelect
                  inputId={`${inputId}-nonfd`}
                  value={formValues.incident_aid_nonfd ?? ""}
                  options={getNerisValueOptions("aid_nonfd")}
                  onChange={(nextValue) => updateFieldValue("incident_aid_nonfd", nextValue)}
                  placeholder="Select non FD aid"
                  searchPlaceholder="Search non FD aid..."
                />
                {sectionErrors.incident_aid_nonfd ? (
                  <small className="field-error">{sectionErrors.incident_aid_nonfd}</small>
                ) : null}
                {additionalNonFdAidEntries.map((entry, entryIndex) => (
                  <div
                    key={`additional-nonfd-aid-${entryIndex}`}
                    className="neris-additional-aid-entry"
                  >
                    <div className="neris-additional-aid-entry-head">
                      <label className="neris-aid-subfield-label">Additional Non FD Aid</label>
                      <button
                        type="button"
                        className="neris-additional-aid-delete-button"
                        aria-label={`Remove additional Non FD Aid ${entryIndex + 1}`}
                        disabled={!canEdit}
                        onClick={() => removeAdditionalNonFdAidEntry(entryIndex)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                    <label className="neris-aid-subfield-label">Aid direction</label>
                    <div
                      className="neris-single-choice-row"
                      role="group"
                      aria-label="Additional non FD aid direction"
                    >
                      {getNerisValueOptions("aid_direction").map((option) => {
                        const isSelected = option.value === entry.aidDirection;
                        return (
                          <button
                            key={`additional-nonfd-aid-direction-${entryIndex}-${option.value}`}
                            type="button"
                            className={`neris-single-choice-button${isSelected ? " selected" : ""}`}
                            aria-pressed={isSelected}
                            onClick={() =>
                              updateAdditionalNonFdAidEntry(
                                entryIndex,
                                "aidDirection",
                                togglePillValue(entry.aidDirection, option.value),
                              )
                            }
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                    <label className="neris-aid-subfield-label">Aid Type</label>
                    <NerisFlatSingleOptionSelect
                      inputId={`${inputId}-additional-nonfd-aid-type-${entryIndex}`}
                      value={entry.aidType}
                      options={getNerisValueOptions("aid_nonfd")}
                      onChange={(nextValue) =>
                        updateAdditionalNonFdAidEntry(entryIndex, "aidType", nextValue)
                      }
                      placeholder="Select non FD aid type"
                      searchPlaceholder="Search non FD aid types..."
                      isOptionDisabled={(optionValue) => {
                        if (optionValue === entry.aidType) {
                          return false;
                        }
                        if (selectedPrimaryNonFdAidTypes.includes(optionValue)) {
                          return true;
                        }
                        return selectedAdditionalNonFdAidTypes.includes(optionValue);
                      }}
                    />
                  </div>
                ))}
                {pendingAdditionalAid === "nonfd" ? (
                  <div className="neris-additional-aid-entry neris-additional-aid-pending">
                    <label className="neris-aid-subfield-label">Aid Type</label>
                    <div className="neris-single-choice-row" role="group" aria-label="Additional aid type">
                      {getNerisValueOptions("aid_agency_type").map((option) => (
                        <span
                          key={`pending-aid-type-${option.value}`}
                          className="neris-pending-aid-choice"
                        >
                          <button
                            type="button"
                            className="neris-single-choice-button"
                            onClick={() => commitPendingAdditionalAidAs(option.value as "FIRE_DEPARTMENT" | "NON_FD_AID")}
                          >
                            {option.label}
                          </button>
                          {option.value === "NON_FD_AID" ? (
                            <button
                              type="button"
                              className="neris-additional-aid-delete-button"
                              aria-label="Cancel additional aid"
                              disabled={!canEdit}
                              onClick={cancelPendingAdditionalAid}
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          ) : null}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
                <button
                  type="button"
                  className="secondary-button compact-button"
                  onClick={addAdditionalNonFdAidEntry}
                >
                  Add Additional Aid
                </button>
              </div>
            ) : null}

            {(formValues.incident_has_aid ?? "") === "YES" &&
            (formValues.incident_aid_agency_type ?? "") === "FIRE_DEPARTMENT" ? (
              <div className="neris-aid-question">
                <label>Aid direction</label>
                <div className="neris-single-choice-row" role="group" aria-label="Aid direction">
                  {getNerisValueOptions("aid_direction").map((option) => {
                    const isSelected = option.value === (formValues.incident_aid_direction ?? "");
                    return (
                      <button
                        key={`incident-aid-direction-${option.value}`}
                        type="button"
                        className={`neris-single-choice-button${isSelected ? " selected" : ""}`}
                        aria-pressed={isSelected}
                        onClick={() =>
                          updateFieldValue(
                            "incident_aid_direction",
                            togglePillValue(
                              formValues.incident_aid_direction ?? "",
                              option.value,
                            ),
                          )
                        }
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                {sectionErrors.incident_aid_direction ? (
                  <small className="field-error">{sectionErrors.incident_aid_direction}</small>
                ) : null}

                <label className="neris-aid-subfield-label">Aid Type</label>
                <NerisFlatSingleOptionSelect
                  inputId={`${inputId}-aid-type`}
                  value={formValues.incident_aid_type ?? ""}
                  options={getNerisValueOptions("aid_type")}
                  onChange={(nextValue) => updateFieldValue("incident_aid_type", nextValue)}
                  placeholder="Select aid type"
                  searchPlaceholder="Search aid types..."
                />
                {sectionErrors.incident_aid_type ? (
                  <small className="field-error">{sectionErrors.incident_aid_type}</small>
                ) : null}

                <label className="neris-aid-subfield-label">Aid department name(s)</label>
                <NerisFlatSingleOptionSelect
                  inputId={`${inputId}-aid-department`}
                  value={formValues.incident_aid_department_name ?? ""}
                  options={aidDepartmentOptions}
                  onChange={(nextValue) =>
                    updateFieldValue("incident_aid_department_name", nextValue)
                  }
                  placeholder="Select aid department"
                  searchPlaceholder="Search aid departments..."
                  isOptionDisabled={(optionValue) =>
                    optionValue !== selectedPrimaryAidDepartment &&
                    selectedAdditionalAidDepartments.includes(optionValue)
                  }
                />
                {sectionErrors.incident_aid_department_name ? (
                  <small className="field-error">{sectionErrors.incident_aid_department_name}</small>
                ) : null}

                <>
                  {additionalAidEntries.map((entry, entryIndex) => (
                    <div key={`additional-aid-${entryIndex}`} className="neris-additional-aid-entry">
                      <div className="neris-additional-aid-entry-head">
                        <label className="neris-aid-subfield-label">Additional aid</label>
                        <button
                          type="button"
                          className="neris-additional-aid-delete-button"
                          aria-label={`Remove additional aid ${entryIndex + 1}`}
                          disabled={!canEdit}
                          onClick={() => removeAdditionalAidEntry(entryIndex)}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                      <label className="neris-aid-subfield-label">Aid direction</label>
                      <div
                        className="neris-single-choice-row"
                        role="group"
                        aria-label="Additional aid direction"
                      >
                        {getNerisValueOptions("aid_direction").map((option) => {
                          const isSelected = option.value === entry.aidDirection;
                          return (
                            <button
                              key={`additional-aid-direction-${entryIndex}-${option.value}`}
                              type="button"
                              className={`neris-single-choice-button${isSelected ? " selected" : ""}`}
                              aria-pressed={isSelected}
                              onClick={() =>
                                updateAdditionalAidEntry(
                                  entryIndex,
                                  "aidDirection",
                                  togglePillValue(entry.aidDirection, option.value),
                                )
                              }
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>

                      <label className="neris-aid-subfield-label">Aid Type</label>
                      <NerisFlatSingleOptionSelect
                        inputId={`${inputId}-additional-aid-type-${entryIndex}`}
                        value={entry.aidType}
                        options={getNerisValueOptions("aid_type")}
                        onChange={(nextValue) =>
                          updateAdditionalAidEntry(entryIndex, "aidType", nextValue)
                        }
                        placeholder="Select aid type"
                        searchPlaceholder="Search aid types..."
                      />

                      <label className="neris-aid-subfield-label">Aid department name(s)</label>
                      <NerisFlatSingleOptionSelect
                        inputId={`${inputId}-additional-aid-department-${entryIndex}`}
                        value={entry.aidDepartment}
                        options={aidDepartmentOptions}
                        onChange={(nextValue) =>
                          updateAdditionalAidEntry(entryIndex, "aidDepartment", nextValue)
                        }
                        placeholder="Select aid department"
                        searchPlaceholder="Search aid departments..."
                        isOptionDisabled={(optionValue) => {
                          if (optionValue === entry.aidDepartment) {
                            return false;
                          }
                          if (selectedPrimaryAidDepartment === optionValue) {
                            return true;
                          }
                          return additionalAidEntries.some(
                            (candidateEntry, candidateIndex) =>
                              candidateIndex !== entryIndex &&
                              candidateEntry.aidDepartment.trim() === optionValue,
                          );
                        }}
                      />
                    </div>
                  ))}

                  {pendingAdditionalAid === "fd" ? (
                    <div className="neris-additional-aid-entry neris-additional-aid-pending">
                      <label className="neris-aid-subfield-label">Aid Type</label>
                      <div className="neris-single-choice-row" role="group" aria-label="Additional aid type">
                        {getNerisValueOptions("aid_agency_type").map((option) => (
                          <span
                            key={`pending-aid-type-fd-${option.value}`}
                            className="neris-pending-aid-choice"
                          >
                            <button
                              type="button"
                              className="neris-single-choice-button"
                              onClick={() => commitPendingAdditionalAidAs(option.value as "FIRE_DEPARTMENT" | "NON_FD_AID")}
                            >
                              {option.label}
                            </button>
                            {option.value === "NON_FD_AID" ? (
                              <button
                                type="button"
                                className="neris-additional-aid-delete-button"
                                aria-label="Cancel additional aid"
                                disabled={!canEdit}
                                onClick={cancelPendingAdditionalAid}
                              >
                                <Trash2 size={14} aria-hidden="true" />
                              </button>
                            ) : null}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <button
                    type="button"
                    className="secondary-button compact-button"
                    onClick={addAdditionalAidEntry}
                  >
                    Add Additional Aid
                  </button>
                </>
              </div>
            ) : null}
          </div>
        ) : null}

        {field.inputKind === "select" ? (
          isAidGivenQuestionField ? null : (
          <NerisChoiceField
            field={findNerisEditField(field.id) ?? field}
            layout={fieldLayout}
            value={normalizedSingleValue}
            options={options}
            disabled={!canEdit || (isNoActionReasonField && isNoActionReasonDisabled)}
            inputId={inputId}
            onChange={(nextValue) => updateFieldValue(field.id, nextValue)}
            standard={isSingleChoiceButtonField ? (
            <div
              className={`neris-single-choice-row${
                isNoActionReasonField && isNoActionReasonDisabled ? " disabled" : ""
              }`}
              role="group"
              aria-label={field.label}
              aria-disabled={isNoActionReasonField && isNoActionReasonDisabled}
            >
              {options.map((option) => {
                const isSelected = option.value === normalizedSingleValue;
                const isDisabled = isNoActionReasonField && isNoActionReasonDisabled;
                return (
                  <button
                    key={`${field.id}-${option.value}`}
                    type="button"
                    className={`neris-single-choice-button${isSelected ? " selected" : ""}${
                      isDisabled ? " disabled" : ""
                    }`}
                    aria-pressed={isSelected}
                    disabled={isDisabled}
                    onClick={() => {
                      if (isDisabled) {
                        return;
                      }
                      updateFieldValue(
                        field.id,
                        togglePillValue(normalizedSingleValue, option.value),
                      );
                    }}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          ) : isPrimaryIncidentTypeField ? (
            <NerisGroupedOptionSelect
              inputId={inputId}
              value={normalizedSingleValue}
              options={options}
              onChange={(nextValue) => updateFieldValue(field.id, nextValue)}
              mode="single"
              variant="incidentType"
              placeholder=""
              searchPlaceholder="Search incident types..."
            />
          ) : isLocationUseField ? (
            <NerisGroupedOptionSelect
              inputId={inputId}
              value={normalizedSingleValue}
              options={options}
              onChange={(nextValue) => updateFieldValue(field.id, nextValue)}
              mode="single"
              variant="incidentType"
              placeholder={`Select ${field.label.toLowerCase()}`}
              searchPlaceholder={`Search ${field.label.toLowerCase()}...`}
              usePortal
            />
          ) : (
            <NerisFlatSingleOptionSelect
              inputId={inputId}
              value={normalizedSingleValue}
              options={options}
              onChange={(nextValue) => updateFieldValue(field.id, nextValue)}
              placeholder={`Select ${field.label.toLowerCase()}`}
              searchPlaceholder={`Search ${field.label.toLowerCase()}...`}
              allowClear={!isRequired}
            />
          )
            }
          />
          )
        ) : null}

        {field.inputKind === "multiselect" ? (
          <NerisChoiceField
            field={findNerisEditField(field.id) ?? field}
            layout={fieldLayout}
            value={value}
            options={options}
            disabled={!canEdit || (isActionsTakenField && isActionsTakenDisabled)}
            inputId={inputId}
            maxSelections={isAdditionalIncidentTypesField ? 2 : undefined}
            onChange={(nextValue) => {
              if (isAdditionalIncidentTypesField) {
                const count = nextValue.split(",").map((entry) => entry.trim()).filter(Boolean).length;
                if (count > 2) return;
              }
              updateFieldValue(field.id, nextValue);
            }}
            standard={isAdditionalIncidentTypesField ? (
            <NerisGroupedOptionSelect
              inputId={inputId}
              value={value}
              options={options}
              onChange={(nextValue) => updateFieldValue(field.id, nextValue)}
              mode="multi"
              variant="incidentType"
              placeholder="Select up to 2 incident types"
              searchPlaceholder="Search incident types..."
              maxSelections={2}
              showCheckboxes
            />
          ) : isSpecialIncidentModifiersField ? (
            <NerisFlatMultiOptionSelect
              inputId={inputId}
              value={value}
              options={options}
              onChange={(nextValue) => updateFieldValue(field.id, nextValue)}
              placeholder="Select special incident modifier(s)"
              searchPlaceholder="Search special modifiers..."
            />
          ) : isDisplacementCauseField ? (
            <NerisFlatMultiOptionSelect
              inputId={inputId}
              value={value}
              options={options}
              onChange={(nextValue) => updateFieldValue(field.id, nextValue)}
              placeholder="Select displacement cause(s)"
              searchPlaceholder="Search displacement causes..."
            />
          ) : isActionsTakenField ? (
            <NerisGroupedOptionSelect
              inputId={inputId}
              value={value}
              options={options}
              onChange={(nextValue) => updateFieldValue(field.id, nextValue)}
              mode="multi"
              variant="actionTactic"
              placeholder="Select action(s) taken"
              searchPlaceholder="Search actions..."
              showCheckboxes
              disabled={isActionsTakenDisabled}
            />
          ) : (
            <NerisFlatMultiOptionSelect
              inputId={inputId}
              value={value}
              options={options}
              onChange={(nextValue) => updateFieldValue(field.id, nextValue)}
              placeholder={`Select ${field.label.toLowerCase()}`}
              searchPlaceholder={`Search ${field.label.toLowerCase()}...`}
            />
          )
            }
          />
        ) : null}

        {field.helperText ? <small className="field-hint">{field.helperText}</small> : null}

        {field.maxLength ? (
          <small className="field-hint">
            {value.length} / {field.maxLength} characters
          </small>
        ) : null}

        {error ? <small className="field-error">{error}</small> : null}
      </div>
    );
  };

  const compareMatchedCount = incidentCompareRows.filter((row) => row.status === "match").length;
  const compareNeedsReviewCount = incidentCompareRows.length - compareMatchedCount;
  const visibleUnmappedFieldLabels = unmappedFilledFieldLabels.slice(0, 8);
  const hiddenUnmappedFieldCount = Math.max(
    0,
    unmappedFilledFieldLabels.length - visibleUnmappedFieldLabels.length,
  );

  const recordIncidentNumber = String(
    detail?.incidentNumber ?? detail?.incident_internal_id ?? "",
  ).trim();
  const formIncidentNumber = String(formValues.incident_internal_id ?? "").trim();
  const headerIncidentNumber =
    (formIncidentNumber && formIncidentNumber !== callNumber ? formIncidentNumber : "") ||
    (recordIncidentNumber && recordIncidentNumber !== callNumber ? recordIncidentNumber : "") ||
    "Not set";
  const headerIncidentType = (() => {
    const normalized = normalizeNerisEnumValue(formValues.primary_incident_type ?? "");
    const lastSegment =
      normalized
        .split("||")
        .map((segment) => segment.trim())
        .filter((segment) => segment.length > 0)
        .at(-1) ?? "";
    if (!lastSegment) {
      return detail?.incidentType || "Not set";
    }
    return lastSegment
      .toLowerCase()
      .replace(/_/g, " ")
      .replace(/\b\w/g, (character) => character.toUpperCase());
  })();

  if (!detail) {
    return (
      <section className="page-section">
        <header className="page-header">
          <div>
            <h1 className="page-title-keep">NERIS report not found</h1>
            <p>No matching incident exists for report ID {callNumber}.</p>
          </div>
          <div className="header-actions">
            <NavLink className="secondary-button button-link" to="/reporting/neris">
              Back to NERIS Queue
            </NavLink>
          </div>
        </header>
      </section>
    );
  }

  return (
    <section
      className="page-section neris-ehr"
      style={{ "--ems-header-height": `${ehrHeaderHeight}px` } as CSSProperties}
      onInputCapture={armAutosave}
      onChangeCapture={armAutosave}
      onKeyDownCapture={armAutosave}
      onClickCapture={armAutosave}
    >
      <header className="ems-ehr-header" ref={ehrHeaderRef}>
        <div className="ems-ehr-topline">
          <button type="button" className="ems-ehr-back" onClick={() => navigate("/reporting/neris")}>
            <ChevronLeft size={18} aria-hidden="true" /> NERIS Queue
          </button>
          <div className="ems-ehr-identity">
            <h1>{headerIncidentNumber}</h1>
            <span
              title={`${headerIncidentType}${detail.address ? ` · ${detail.address}` : ""} · ${formValues.incident_onset_date || "Date not set"}`}
            >
              {headerIncidentType}
              {detail.address ? ` · ${detail.address}` : ""}
              {` · ${formValues.incident_onset_date || "Date not set"}`}
            </span>
          </div>
          <span className={`neris-status-pill ${toToneClass(toneFromNerisStatus(reportStatus))}`}>
            {reportStatus}
          </span>
          <NerisSaveIndicator
            state={saveState}
            savedClock={nerisSaveClockLabel(lastSavedAt)}
            onRetry={() => void flushAutosave()}
          />
          <div className="ems-ehr-actions neris-ehr-actions">
            <button
              type="button"
              className={`secondary-button compact-button neris-required-fields-button${showRequiredOnly ? " on" : ""}`}
              aria-pressed={showRequiredOnly}
              title={showRequiredOnly ? "Showing required fields only" : "Show required fields only"}
              onClick={() => setShowRequiredOnly((previous) => !previous)}
            >
              RequiredFields
            </button>
            {isSuperadmin(role) ? (
              <>
                <button
                  type="button"
                  className="secondary-button compact-button"
                  disabled
                  title="Import is not implemented yet."
                >
                  Import
                </button>
                <button
                  type="button"
                  className="secondary-button compact-button"
                  onClick={handleGetIncidentTest}
                  disabled={isExporting || isFetchingIncidentTest}
                >
                  {isFetchingIncidentTest ? "Getting..." : "Get Incident (Test)"}
                </button>
              </>
            ) : null}
            {isAdminOrHigher(role) ? (
              <>
                <button
                  type="button"
                  className="secondary-button compact-button"
                  onClick={handlePrintSummary}
                >
                  Print
                </button>
                <button
                  type="button"
                  className="secondary-button compact-button"
                  onClick={() => setDeleteConfirmOpen(true)}
                  disabled={isExporting || isFetchingIncidentTest}
                >
                  Delete
                </button>
              </>
            ) : null}
            <button
              type="button"
              className="primary-button compact-button"
              onClick={handleCheckForErrors}
              disabled={isExporting || !canEdit}
            >
              Validate
            </button>
            {isAdminOrHigher(role) ? (
              <>
                <button
                  type="button"
                  className="primary-button compact-button"
                  onClick={() => void handleValidateAndExport()}
                  disabled={isExporting || !canEdit}
                >
                  {isExporting ? "Exporting..." : "Validate/Export"}
                </button>
                <button
                  type="button"
                  className="primary-button compact-button"
                  onClick={() => void handleExportReport()}
                  disabled={isExporting || !reportIsValidated}
                  title={
                    reportIsValidated
                      ? "Export this validated report"
                      : "Validate the report before exporting"
                  }
                >
                  {isExporting ? "Exporting..." : "Export"}
                </button>
              </>
            ) : null}
            {canUnlock ? (
              <button
                type="button"
                className="secondary-button compact-button"
                onClick={handleUnlock}
              >
                Unlock
              </button>
            ) : null}
            {canManageFields ? (
              <button
                type="button"
                className={`secondary-button compact-button maintenance-icon-button${editFieldsMode ? " active" : ""}`}
                aria-pressed={editFieldsMode}
                title="Change which fields show, which are required, and add department fields. Applies to every NERIS report."
                onClick={() => setEditFieldsMode((on) => !on)}
              >
                <SlidersHorizontal size={14} aria-hidden="true" />{" "}
                {editFieldsMode ? "Done Editing Fields" : "Edit Fields"}
              </button>
            ) : null}
            {canManageFields ? (
              <button
                type="button"
                className="secondary-button compact-button"
                title="Require several fields when one answer matches, such as an automatic alarm."
                onClick={() => setWorkflowsOpen(true)}
              >
                Workflows
              </button>
            ) : null}
            <button
              type="button"
              className="primary-button compact-button"
              onClick={() => navigate("/reporting/neris")}
            >
              Close
            </button>
          </div>
        </div>
        <nav className="ems-ehr-tabs" aria-label="NERIS report tabs">
          {visibleNerisSections.map((section) => {
            const TabIcon = SECTION_ICONS[section.id] ?? FileText;
            const counts = sectionProgress(section.id);
            return (
              <button
                key={section.id}
                type="button"
                className={`ems-ehr-tab${section.id === currentSection.id ? " active" : ""}`}
                aria-current={section.id === currentSection.id ? "page" : undefined}
                onClick={() => openSection(section.id)}
              >
                <TabIcon size={20} aria-hidden="true" />
                <span>{section.label}</span>
                {counts.total > 0 && counts.missing === 0 ? (
                  <Check size={12} className="ems-ehr-tab-done" aria-label="required fields complete" />
                ) : counts.missing > 0 ? (
                  <span
                    className="ems-ehr-tab-missing"
                    aria-label={`${counts.missing} required fields missing`}
                  >
                    {counts.missing}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </header>

      {editFieldsMode ? (
        <div className="ems-ehr-alert ems-ehr-edit-mode" role="status">
          <SlidersHorizontal size={14} aria-hidden="true" /> Editing fields for every NERIS report in
          this department. Click a field to hide it, make it required, or add a department field.
          Fields required by NERIS always show.
        </div>
      ) : null}
      {editFieldsMode && fieldLayout ? (
        <FieldRulesPanel
          kind="neris"
          rules={fieldLayout.fieldRules ?? []}
          fieldOptions={allNerisEditFields().map((field) => ({
            value: field.id,
            label: `${field.label} (${field.sectionId})`,
          }))}
          optionsForField={(fieldId) =>
            nerisEditFieldOptions(findNerisEditField(fieldId)).map((option) => ({
              value: option.value,
              label: option.label,
            }))
          }
          onSave={async (fieldRules) => {
            await saveFieldLayout({ ...fieldLayout, fieldRules });
          }}
        />
      ) : null}
      {persistedDraft?.reportRemoved ? (
        <div className="ems-ehr-alert neris-ehr-notice" role="status">
          This report is off the NERIS list. Making a change puts it back. The incident was not
          deleted.
        </div>
      ) : null}
      {saveMessage ? (
        <div className="neris-ehr-save-message" role="status">
          {saveMessage}
        </div>
      ) : null}
      {errorMessage ? (
        <div className="ems-ehr-alert" role="alert">
          {errorMessage}
        </div>
      ) : null}

      {conflictDialogOpen ? (
        <div className="validation-modal-backdrop" role="dialog" aria-modal="true">
          <div className="validation-modal panel">
            <h2>This report was not saved</h2>
            <p>
              Someone else saved this report while you were editing. Reload to see their
              changes before saving again.
            </p>
            <div className="validation-modal-actions">
              <button
                type="button"
                className="primary-button compact-button"
                onClick={() => window.location.reload()}
              >
                Reload
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {validationModal ? (
        <div className="validation-modal-backdrop" role="dialog" aria-modal="true">
          <div className="validation-modal panel">
            {validationModal.mode === "checkSuccess" ? (
              <>
                <h2>Check complete</h2>
                <p>
                  No required-field issues were found. Status has been updated to
                  In Review.
                </p>
                <div className="validation-modal-actions">
                  <button
                    type="button"
                    className="secondary-button compact-button"
                    onClick={handleValidationModalClose}
                  >
                    Continue Editing
                  </button>
                  <button
                    type="button"
                    className="primary-button compact-button"
                    onClick={handleValidationModalReturn}
                  >
                    Return to Incidents
                  </button>
                </div>
              </>
            ) : null}
            {validationModal.mode === "issues" ? (
              <>
                <h2>Validation requires updates</h2>
                <p>The following required fields still need values. Click one to go to it.</p>
                <ul>
                  {(validationModal.issueItems ?? validationModal.issues.map((label) => ({ fieldId: "", label }))).map((issue) => (
                    <li key={`validation-modal-${issue.fieldId || issue.label}`}>
                      {issue.fieldId ? (
                        <button
                          type="button"
                          className="neris-issue-jump"
                          onClick={() => jumpToValidationIssue(issue.fieldId)}
                        >
                          {issue.label}
                        </button>
                      ) : (
                        issue.label
                      )}
                    </li>
                  ))}
                </ul>
                <div className="validation-modal-actions">
                  <button
                    type="button"
                    className="secondary-button compact-button"
                    onClick={handleValidationModalClose}
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    className="primary-button compact-button"
                    onClick={handleValidationModalFixIssues}
                  >
                    Fix issues now
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      {deleteConfirmOpen ? (
        <div
          className="validation-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              handleDeleteConfirmClose();
            }
          }}
        >
          <div className="validation-modal panel">
            <h2>Delete this report?</h2>
            <p>
              This removes the report from the NERIS list. The incident stays on the Incidents
              tab. The change history is kept.
            </p>
            <div className="validation-modal-actions">
              <button
                type="button"
                className="secondary-button compact-button"
                onClick={handleDeleteConfirmClose}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-button compact-button"
                onClick={handleDeleteIncident}
              >
                Delete report
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {printSummaryOpen ? (
        <div className="neris-print-root" aria-hidden>
          <div className="neris-print-header">
            <h1 className="page-title-keep">NERIS Report Summary</h1>
            <p>
              {detailForSideEffects.callNumber}
              {detailForSideEffects.address ? ` • ${detailForSideEffects.address}` : ""}
            </p>
          </div>

          {printSummarySections.length > 0 ? (
            <div className="neris-print-sections">
              {printSummarySections.map((section) => (
                <section key={`print-${section.id}`} className="neris-print-section">
                  <h2>{section.title}</h2>
                  <dl>
                    {section.rows.map((row) => (
                      <div key={`${section.id}-${row.label}`} className="neris-print-row">
                        <dt>{row.label}</dt>
                        <dd>{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </div>
          ) : (
            <p>No report fields have values yet.</p>
          )}
        </div>
      ) : null}

      {!canEdit ? (
        <div className="neris-lock-banner" role="status">
          This report is locked. Only an admin or super admin can unlock it for editing.
        </div>
      ) : null}
      <div className="ems-ehr-body neris-ehr-body">
        <aside className="ems-ehr-subnav" aria-label={`${currentSection.label} sub-sections`}>
          <h2>{currentSection.label}</h2>
          <ul>
            {visibleGroups.map((group) => {
              const GroupIcon =
                GROUP_ICONS[group.id] ??
                (group.id.startsWith("unit-") ? Truck : SECTION_ICONS[currentSection.id] ?? FileText);
              const counts = groupProgress(group);
              const done = counts !== null && counts.total > 0 && counts.missing === 0;
              return (
                <li key={group.id}>
                  <button
                    type="button"
                    className={group.id === activeGroupId ? "active" : ""}
                    onClick={() => jumpToGroup(group.id)}
                  >
                    <GroupIcon size={16} aria-hidden="true" />
                    <span>{group.label}</span>
                    {done ? (
                      <Check size={14} className="ems-subnav-done" aria-label="complete" />
                    ) : counts && counts.missing > 0 ? (
                      <small>
                        {group.id.startsWith("unit-")
                          ? `${counts.missing} missing`
                          : `${counts.total - counts.missing}/${counts.total}`}
                      </small>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <main className="ems-ehr-content neris-ehr-content">
        <article
          className={`panel neris-form-panel${!canEdit ? " neris-form-locked" : ""}`}
        >
          {currentSection.id === "narrative" &&
          narrativeBuilderEnabled &&
          narrativeTemplates.length > 0 ? (
            <div className="neris-ehr-section-actions">
              <button
                type="button"
                className="neris-rl-link"
                onClick={() => {
                  setNarrativeBuilderSelectedId(null);
                  setNarrativeBuilderUserValues([]);
                  setNarrativeBuilderQuestionAnswers([]);
                  setNarrativeBuilderModalOpen(true);
                }}
              >
                Use Narrative Builder
              </button>
            </div>
          ) : null}
          {currentSection.id !== "core" && currentSection.helper.trim().length > 0 ? (
            <p className="panel-description">{currentSection.helper}</p>
          ) : null}
          <div className="neris-ehr-groups">
            {currentSection.id === "admin" ? (
              <>
                <section
                  className="ems-ehr-group"
                  id={nerisGroupDomId("admin-change-history")}
                >
                  <h3 className="ems-ehr-group-title">
                    <History size={16} aria-hidden="true" /> Change History
                  </h3>
                  <div className="ems-ehr-group-body">
                    {changeHistory.length === 0 ? (
                      <p className="field-hint">No saved changes yet.</p>
                    ) : (
                      <ul className="neris-admin-change-history-list">
                        {changeHistory.map((entry) => {
                          const when = new Date(entry.createdAt);
                          const label = Number.isNaN(when.getTime())
                            ? entry.createdAt
                            : when.toLocaleString("en-US", {
                                year: "numeric",
                                month: "2-digit",
                                day: "2-digit",
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: false,
                              });
                          const fields =
                            entry.fieldNames.length > 0
                              ? entry.fieldNames
                                  .map((fieldId) => historyFieldLabel(fieldId))
                                  .join(", ")
                              : "Saved";
                          return (
                            <li key={entry.id}>
                              {label} — {entry.actorUsername} — {fields}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </section>

                {incidentCompareRows.length > 0 ? (
                  <section
                    className="ems-ehr-group"
                    id={nerisGroupDomId("admin-submitted-vs-retrieved")}
                    aria-live="polite"
                  >
                    <h3 className="ems-ehr-group-title">
                      <ClipboardList size={16} aria-hidden="true" /> Submitted vs Retrieved
                    </h3>
                    <div className="ems-ehr-group-body">
                      <div className="neris-incident-compare">
                        <div className="neris-incident-compare-header">
                          <p>
                            {compareMatchedCount} matched • {compareNeedsReviewCount} need review
                          </p>
                        </div>
                        <div className="neris-incident-compare-list">
                          {incidentCompareRows.map((row) => (
                            <article
                              key={row.id}
                              className={`neris-incident-compare-row neris-incident-compare-row-${row.status}`}
                            >
                              <div className="neris-incident-compare-row-top">
                                <h3>{row.label}</h3>
                                <span
                                  className={`neris-incident-compare-badge neris-incident-compare-badge-${row.status}`}
                                >
                                  {row.status === "match" ? "Matched" : "Needs review"}
                                </span>
                              </div>
                              <div className="neris-incident-compare-values">
                                <div>
                                  <span>Submitted</span>
                                  <p>{row.submittedValue}</p>
                                </div>
                                <div>
                                  <span>Retrieved</span>
                                  <p>{row.retrievedValue}</p>
                                </div>
                              </div>
                              {row.helpText ? (
                                <p className="neris-incident-compare-help-text">{row.helpText}</p>
                              ) : null}
                            </article>
                          ))}
                        </div>
                        {visibleUnmappedFieldLabels.length > 0 ? (
                          <div className="neris-incident-compare-unmapped">
                            <h3>Form fields with values not yet sent to NERIS</h3>
                            <p>
                              These fields currently have values in Fire Ultimate, but are not
                              mapped into the export payload yet.
                            </p>
                            <div className="neris-incident-compare-unmapped-list">
                              {visibleUnmappedFieldLabels.map((label) => (
                                <span
                                  key={`unmapped-${label}`}
                                  className="neris-incident-compare-unmapped-pill"
                                >
                                  {label}
                                </span>
                              ))}
                              {hiddenUnmappedFieldCount > 0 ? (
                                <span className="neris-incident-compare-unmapped-pill">
                                  +{hiddenUnmappedFieldCount} more
                                </span>
                              ) : null}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </section>
                ) : null}

                {isSuperadmin(role) && incidentTestResponseDetail ? (
                  <section
                    className="ems-ehr-group"
                    id={nerisGroupDomId("admin-get-incident-test")}
                  >
                    <h3 className="ems-ehr-group-title">
                      <FileText size={16} aria-hidden="true" /> Get Incident Test Response
                    </h3>
                    <div className="ems-ehr-group-body">
                      <pre className="export-attempt-json">{incidentTestResponseDetail}</pre>
                    </div>
                  </section>
                ) : null}

                <section
                  className="ems-ehr-group"
                  id={nerisGroupDomId("admin-required-matrix")}
                >
                  <h3 className="ems-ehr-group-title">
                    <ShieldCheck size={16} aria-hidden="true" /> Required Field Matrix
                  </h3>
                  <div className="ems-ehr-group-body">
                    <div className="neris-required-matrix-grid">
                      <div>
                        <strong>Core minimum</strong>
                        <ul>
                          {requiredMatrixRows.coreRows.map((row) => (
                            <li key={`required-core-${row.fieldId}`}>{row.label}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <strong>
                          Incident family:{" "}
                          {primaryIncidentCategory || "Select Primary Incident Type"}
                        </strong>
                        <ul>
                          {requiredMatrixRows.familyRows.length ? (
                            requiredMatrixRows.familyRows.map((row) => (
                              <li key={`required-family-${row.fieldId}`}>{row.label}</li>
                            ))
                          ) : (
                            <li>No additional family-specific requirements yet.</li>
                          )}
                        </ul>
                      </div>
                    </div>
                  </div>
                </section>
              </>
            ) : null}
            {currentSection.id === "emergingHazards" ? (
              <>
                <section
                  className="ems-ehr-group"
                  id={groupAnchorId("emerging-electrocution") ?? nerisGroupDomId("emerging-electrocution")}
                >
                  <div className="ems-ehr-group-head">
                    <h3 className="ems-ehr-group-title">
                      <Zap size={16} aria-hidden="true" /> Electrocution
                    </h3>
                    <button
                      type="button"
                      className="rl-box-button"
                      onClick={addEmergingElectrocutionItem}
                    >
                      + Add item
                    </button>
                  </div>
                  <div className="ems-ehr-group-body">
                  <div className="neris-emerging-hazard-group">

                  {emergingElectrocutionItems.length ? (
                    <div className="neris-emerging-hazard-item-list">
                      {emergingElectrocutionItems.map((item, itemIndex) => (
                        <div key={item.id} className="neris-emerging-hazard-item-card">
                          <div className="neris-emerging-hazard-item-title">
                            <span>Hazard {itemIndex + 1}</span>
                            <button
                              type="button"
                              className="neris-emerging-hazard-delete-button"
                              aria-label={`Delete electrocution hazard ${itemIndex + 1}`}
                              onClick={() => deleteEmergingElectrocutionItem(item.id)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                          <div className="neris-emerging-hazard-field-grid">
                            <div className="neris-emerging-hazard-field">
                              <label>Electrical Hazard Type</label>
                              <NerisGroupedOptionSelect
                                inputId={`${item.id}-electrical-type`}
                                value={item.electricalHazardType}
                                options={getNerisValueOptions("emerg_haz_elec")}
                                onChange={(nextValue) =>
                                  updateEmergingElectrocutionItem(
                                    item.id,
                                    "electricalHazardType",
                                    nextValue,
                                  )
                                }
                                mode="single"
                                variant="incidentType"
                                placeholder="Select electrical hazard type"
                                searchPlaceholder="Search electrical hazard types..."
                              />
                            </div>
                            <div className="neris-emerging-hazard-field">
                              <label>Emerging Hazard Suppression Method(s)</label>
                              <NerisFlatMultiOptionSelect
                                inputId={`${item.id}-electrical-suppression`}
                                value={item.suppressionMethods}
                                options={getNerisValueOptions("emerg_haz_suppression")}
                                onChange={(nextValue) =>
                                  updateEmergingElectrocutionItem(
                                    item.id,
                                    "suppressionMethods",
                                    nextValue,
                                  )
                                }
                                placeholder="Select suppression method(s)"
                                searchPlaceholder="Search suppression methods..."
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  </div>
                  </div>
                </section>

                <section
                  className="ems-ehr-group"
                  id={groupAnchorId("emerging-power") ?? nerisGroupDomId("emerging-power")}
                >
                  <div className="ems-ehr-group-head">
                    <h3 className="ems-ehr-group-title">
                      <Sun size={16} aria-hidden="true" /> Power Generation
                    </h3>
                    <button
                      type="button"
                      className="rl-box-button"
                      onClick={addEmergingPowerGenerationItem}
                    >
                      + Add item
                    </button>
                  </div>
                  <div className="ems-ehr-group-body">
                  <div className="neris-emerging-hazard-group">

                  {emergingPowerGenerationItems.length ? (
                    <div className="neris-emerging-hazard-item-list">
                      {emergingPowerGenerationItems.map((item, itemIndex) => (
                        <div key={item.id} className="neris-emerging-hazard-item-card">
                          <div className="neris-emerging-hazard-item-title">
                            <span>Hazard {itemIndex + 1}</span>
                            <button
                              type="button"
                              className="neris-emerging-hazard-delete-button"
                              aria-label={`Delete power generation hazard ${itemIndex + 1}`}
                              onClick={() => deleteEmergingPowerGenerationItem(item.id)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                          <div className="neris-emerging-hazard-field-grid">
                            <div className="neris-emerging-hazard-field">
                              <label>Photovoltaic Hazard Type</label>
                              <NerisFlatSingleOptionSelect
                                inputId={`${item.id}-pv-type`}
                                value={item.photovoltaicHazardType}
                                options={getNerisValueOptions("emerg_haz_pv")}
                                onChange={(nextValue) =>
                                  updateEmergingPowerGenerationItem(
                                    item.id,
                                    "photovoltaicHazardType",
                                    nextValue,
                                  )
                                }
                                placeholder="Select photovoltaic hazard type"
                                searchPlaceholder="Search photovoltaic hazard types..."
                              />
                            </div>
                            <div className="neris-emerging-hazard-field">
                              <label>Was PV the Source or Target?</label>
                              <div className="neris-single-choice-row" role="group" aria-label="Was PV the Source or Target?">
                                {pvSourceTargetOptions.map((option) => {
                                  const isSelected = option.value === item.pvSourceTarget;
                                  return (
                                    <button
                                      key={`${item.id}-pv-source-target-${option.value}`}
                                      type="button"
                                      className={`neris-single-choice-button${
                                        isSelected ? " selected" : ""
                                      }`}
                                      aria-pressed={isSelected}
                                      onClick={() =>
                                        updateEmergingPowerGenerationItem(
                                          item.id,
                                          "pvSourceTarget",
                                          togglePillValue(item.pvSourceTarget, option.value),
                                        )
                                      }
                                    >
                                      {option.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                            <div className="neris-emerging-hazard-field field-span-two">
                              <label>Emerging Hazard Suppression Method(s)</label>
                              <NerisFlatMultiOptionSelect
                                inputId={`${item.id}-power-suppression`}
                                value={item.suppressionMethods}
                                options={getNerisValueOptions("emerg_haz_suppression")}
                                onChange={(nextValue) =>
                                  updateEmergingPowerGenerationItem(
                                    item.id,
                                    "suppressionMethods",
                                    nextValue,
                                  )
                                }
                                placeholder="Select suppression method(s)"
                                searchPlaceholder="Search suppression methods..."
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  </div>
                  </div>
                </section>
              </>
            ) : null}
            {currentSection.id === "riskReduction" && editFieldsMode ? (
              <section className="ems-ehr-group" id={nerisGroupDomId("riskReduction")}>
                <h3 className="ems-ehr-group-title">
                  <ShieldCheck size={16} aria-hidden="true" /> Risk Reduction
                </h3>
                <div className="ems-ehr-group-body">
                  <NerisEditFieldsList
                    fields={NERIS_RISK_FIELDS}
                    layout={fieldLayout}
                    customPlacements={[]}
                    onEditBuiltIn={setEditingBuiltInField}
                    onEditCustom={setEditingCustomField}
                    onAdd={() => undefined}
                    canAdd={false}
                  />
                </div>
              </section>
            ) : null}
            {currentSection.id === "riskReduction" && !editFieldsMode ? (
              <section
                className="ems-ehr-group"
                id={nerisGroupDomId("riskReduction")}
              >
                <h3 className="ems-ehr-group-title">
                  <ShieldCheck size={16} aria-hidden="true" /> Risk Reduction
                </h3>
                <div className="ems-ehr-group-body">
              <div className="neris-risk-reduction-layout">

                <>
                <div className="neris-risk-reduction-grid">
                  {riskShown("risk_reduction_completed") && (!showRequiredOnly || riskTopRequired("risk_reduction_completed")) ? (
                  <div className="neris-risk-reduction-field" id="neris-field-risk_reduction_completed">
                    <label>
                      Risk reduction completed
                      {riskRequiredMark("risk_reduction_completed", Boolean(riskReductionCompletedValue))}
                    </label>
                    <NerisChoiceField
                      field={findNerisEditField("risk_reduction_completed")!}
                      layout={fieldLayout}
                      value={riskReductionCompletedValue}
                      options={RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS}
                      disabled={!canEdit}
                      inputId="neris-risk-reduction-completed"
                      onChange={(nextValue) => updateFieldValue("risk_reduction_completed", nextValue)}
                      standard={
                    <div className="neris-single-choice-row" role="group" aria-label="Risk reduction completed">
                      {RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS.map((option) => {
                        const isSelected = option.value === riskReductionCompletedValue;
                        return (
                          <button
                            key={`risk-reduction-completed-${option.value}`}
                            type="button"
                            className={`neris-single-choice-button${isSelected ? " selected" : ""}`}
                            aria-pressed={isSelected}
                            onClick={() =>
                              updateFieldValue(
                                "risk_reduction_completed",
                                togglePillValue(riskReductionCompletedValue, option.value),
                              )
                            }
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                      }
                    />
                    {riskError("risk_reduction_completed")}
                  </div>
                  ) : null}

                  {riskShown("risk_reduction_follow_up_required") && (!showRequiredOnly || riskTopRequired("risk_reduction_follow_up_required")) ? (
                  <div className="neris-risk-reduction-field" id="neris-field-risk_reduction_follow_up_required">
                    <label>
                      Follow-up required
                      {riskRequiredMark("risk_reduction_follow_up_required", Boolean(riskReductionFollowUpValue))}
                    </label>
                    <NerisChoiceField
                      field={findNerisEditField("risk_reduction_follow_up_required")!}
                      layout={fieldLayout}
                      value={riskReductionFollowUpValue}
                      options={RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS}
                      disabled={!canEdit}
                      inputId="neris-risk-reduction-follow-up"
                      onChange={(nextValue) => updateFieldValue("risk_reduction_follow_up_required", nextValue)}
                      standard={
                    <div className="neris-single-choice-row" role="group" aria-label="Follow-up required">
                      {RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS.map((option) => {
                        const isSelected = option.value === riskReductionFollowUpValue;
                        return (
                          <button
                            key={`risk-reduction-follow-up-${option.value}`}
                            type="button"
                            className={`neris-single-choice-button${isSelected ? " selected" : ""}`}
                            aria-pressed={isSelected}
                            onClick={() =>
                              updateFieldValue(
                                "risk_reduction_follow_up_required",
                                togglePillValue(riskReductionFollowUpValue, option.value),
                              )
                            }
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                      }
                    />
                    {riskError("risk_reduction_follow_up_required")}
                  </div>
                  ) : null}

                  {riskShown("risk_reduction_contacts_made") && (!showRequiredOnly || riskTopRequired("risk_reduction_contacts_made")) ? (
                  <div className="neris-risk-reduction-field" id="neris-field-risk_reduction_contacts_made">
                    <label>
                      Contact Made?
                      {riskRequiredMark("risk_reduction_contacts_made", Boolean(riskReductionContactMadeValue))}
                    </label>
                    <NerisChoiceField
                      field={findNerisEditField("risk_reduction_contacts_made")!}
                      layout={fieldLayout}
                      value={riskReductionContactMadeValue}
                      options={RISK_REDUCTION_YES_NO_OPTIONS}
                      disabled={!canEdit}
                      inputId="neris-risk-reduction-contacts-made"
                      onChange={(nextValue) => updateFieldValue("risk_reduction_contacts_made", nextValue)}
                      standard={
                    <div className="neris-single-choice-row" role="group" aria-label="Contact made">
                      {RISK_REDUCTION_YES_NO_OPTIONS.map((option) => {
                        const isSelected = option.value === riskReductionContactMadeValue;
                        return (
                          <button
                            key={`risk-reduction-contact-made-${option.value}`}
                            type="button"
                            className={`neris-single-choice-button${isSelected ? " selected" : ""}`}
                            aria-pressed={isSelected}
                            onClick={() =>
                              updateFieldValue(
                                "risk_reduction_contacts_made",
                                togglePillValue(riskReductionContactMadeValue, option.value),
                              )
                            }
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                      }
                    />
                    {riskError("risk_reduction_contacts_made")}
                  </div>
                  ) : null}
                </div>

                {riskFollowUpOpen("risk_reduction_contacts_made", [
                  "risk_reduction_contact_full_name",
                  "risk_reduction_contact_phone_number",
                  "risk_reduction_contact_street",
                  "risk_reduction_contact_city",
                  "risk_reduction_contact_state",
                  "risk_reduction_contact_zip_code",
                ]) ? (
                  <section className="neris-risk-reduction-contact-box">
                    <div className="neris-risk-reduction-contact-actions">
                      <button
                        type="button"
                        className="secondary-button compact-button"
                        disabled={!canEdit}
                        onClick={() => {
                          if (personOwnerPersons.length === 0 && personOwnerOwners.length === 0) {
                            setRiskReductionCopyNote(
                              "No people were found on Person/Owner. Add someone there first.",
                            );
                            setRiskReductionCopyOpen(false);
                            return;
                          }
                          setRiskReductionCopyNote("");
                          setRiskReductionCopyOpen(true);
                        }}
                      >
                        Copy from Person
                      </button>
                    </div>
                    {riskReductionCopyNote ? (
                      <p className="field-hint">{riskReductionCopyNote}</p>
                    ) : null}
                    {riskReductionCopyOpen ? (
                      <NerisFlatSingleOptionSelect
                        inputId="risk-reduction-copy-from-person"
                        value=""
                        options={[
                          ...personOwnerPersons.map((person, index) => ({
                            value: `person:${index}`,
                            label:
                              [person.firstName, person.lastName]
                                .filter((part) => part.trim())
                                .join(" ") || `Person ${index + 1}`,
                          })),
                          ...personOwnerOwners.map((owner, index) => ({
                            value: `owner:${index}`,
                            label:
                              [owner.firstName, owner.lastName]
                                .filter((part) => part.trim())
                                .join(" ") || `Owner ${index + 1}`,
                          })),
                        ]}
                        disabled={!canEdit}
                        placeholder="Select a person or owner"
                        searchPlaceholder="Search people"
                        onChange={(nextValue) => {
                          const [kind, rawIndex] = nextValue.split(":");
                          const index = Number.parseInt(rawIndex ?? "", 10);
                          const person =
                            kind === "owner"
                              ? personOwnerOwners[index]
                              : personOwnerPersons[index];
                          if (!person) return;
                          const fullName = [person.firstName, person.lastName]
                            .filter((part) => part.trim())
                            .join(" ");
                          updateFieldValue("risk_reduction_contact_full_name", fullName);
                          updateFieldValue(
                            "risk_reduction_contact_phone_number",
                            person.phone ?? "",
                          );
                          updateFieldValue(
                            "risk_reduction_contact_street",
                            person.address.streetHighwayName ?? "",
                          );
                          updateFieldValue(
                            "risk_reduction_contact_city",
                            person.address.city ?? "",
                          );
                          updateFieldValue(
                            "risk_reduction_contact_state",
                            person.address.state ?? "",
                          );
                          updateFieldValue(
                            "risk_reduction_contact_zip_code",
                            person.address.zipCode ?? "",
                          );
                          setRiskReductionCopyOpen(false);
                          setRiskReductionCopyNote("");
                        }}
                      />
                    ) : null}
                    <div className="neris-risk-reduction-contact-grid">
                      {riskFollowUpShown("risk_reduction_contact_full_name") ? (
                      <label id="neris-field-risk_reduction_contact_full_name">
                        Full Name
                        {riskRequiredMark("risk_reduction_contact_full_name", Boolean((formValues.risk_reduction_contact_full_name ?? "").trim()))}
                        <input
                          type="text"
                          value={formValues.risk_reduction_contact_full_name ?? ""}
                          onChange={(event) =>
                            updateFieldValue(
                              "risk_reduction_contact_full_name",
                              event.target.value,
                            )
                          }
                        />
                        {riskError("risk_reduction_contact_full_name")}
                      </label>
                      ) : null}
                      {riskFollowUpShown("risk_reduction_contact_phone_number") ? (
                      <label id="neris-field-risk_reduction_contact_phone_number">
                        Phone Number
                        {riskRequiredMark("risk_reduction_contact_phone_number", Boolean((formValues.risk_reduction_contact_phone_number ?? "").trim()))}
                        <input
                          type="text"
                          value={formValues.risk_reduction_contact_phone_number ?? ""}
                          onChange={(event) =>
                            updateFieldValue(
                              "risk_reduction_contact_phone_number",
                              event.target.value,
                            )
                          }
                        />
                        {riskError("risk_reduction_contact_phone_number")}
                      </label>
                      ) : null}
                      {riskFollowUpShown("risk_reduction_contact_street") ? (
                      <label id="neris-field-risk_reduction_contact_street">
                        Street
                        {riskRequiredMark("risk_reduction_contact_street", Boolean((formValues.risk_reduction_contact_street ?? "").trim()))}
                        <input
                          type="text"
                          value={formValues.risk_reduction_contact_street ?? ""}
                          onChange={(event) =>
                            updateFieldValue("risk_reduction_contact_street", event.target.value)
                          }
                        />
                        {riskError("risk_reduction_contact_street")}
                      </label>
                      ) : null}
                      {riskFollowUpShown("risk_reduction_contact_city") ? (
                      <label id="neris-field-risk_reduction_contact_city">
                        City
                        {riskRequiredMark("risk_reduction_contact_city", Boolean((formValues.risk_reduction_contact_city ?? "").trim()))}
                        <input
                          type="text"
                          value={formValues.risk_reduction_contact_city ?? ""}
                          onChange={(event) =>
                            updateFieldValue("risk_reduction_contact_city", event.target.value)
                          }
                        />
                        {riskError("risk_reduction_contact_city")}
                      </label>
                      ) : null}
                      {riskFollowUpShown("risk_reduction_contact_state") ? (
                      <label id="neris-field-risk_reduction_contact_state">
                        State
                        {riskRequiredMark("risk_reduction_contact_state", Boolean((formValues.risk_reduction_contact_state ?? "").trim()))}
                        <input
                          type="text"
                          value={formValues.risk_reduction_contact_state ?? ""}
                          onChange={(event) =>
                            updateFieldValue("risk_reduction_contact_state", event.target.value)
                          }
                        />
                        {riskError("risk_reduction_contact_state")}
                      </label>
                      ) : null}
                      {riskFollowUpShown("risk_reduction_contact_zip_code") ? (
                      <label id="neris-field-risk_reduction_contact_zip_code">
                        Zip Code
                        {riskRequiredMark("risk_reduction_contact_zip_code", Boolean((formValues.risk_reduction_contact_zip_code ?? "").trim()))}
                        <input
                          type="text"
                          value={formValues.risk_reduction_contact_zip_code ?? ""}
                          onChange={(event) =>
                            updateFieldValue("risk_reduction_contact_zip_code", event.target.value)
                          }
                        />
                        {riskError("risk_reduction_contact_zip_code")}
                      </label>
                      ) : null}
                    </div>
                  </section>
                ) : null}
                </>

                {riskProtectionOpen(validationValues, fieldLayout, adminRequiredFieldIds) ? (
                  <div className="neris-risk-reduction-conditional-layout">
                    {riskShown("risk_reduction_smoke_alarm_present") && (!showRequiredOnly || protectionFieldRequired("risk_reduction_smoke_alarm_present") || riskTopRequired("risk_reduction_smoke_alarm_present")) ? (
                    <section className="neris-risk-reduction-question-card" id="neris-field-risk_reduction_smoke_alarm_present">
                      <label>
                        Was there at least one smoke alarm present?
                        {protectionFieldRequired("risk_reduction_smoke_alarm_present") ? (<span className={`ems-required${(formValues.risk_reduction_smoke_alarm_present ?? "").trim() ? " done" : ""}`} aria-label={(formValues.risk_reduction_smoke_alarm_present ?? "").trim() ? "required filled" : "required"} />) : null}
                      </label>
                      <NerisChoiceField
                        field={findNerisEditField("risk_reduction_smoke_alarm_present")!}
                        layout={fieldLayout}
                        value={riskReductionSmokeAlarmPresentValue}
                        options={RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS}
                        disabled={!canEdit}
                        inputId="neris-risk-reduction-smoke-alarm-present"
                        onChange={(nextValue) => updateFieldValue("risk_reduction_smoke_alarm_present", nextValue)}
                        standard={
                      <div
                        className="neris-single-choice-row"
                        role="group"
                        aria-label="Was there at least one smoke alarm present?"
                      >
                        {RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS.map((option) => {
                          const isSelected = option.value === riskReductionSmokeAlarmPresentValue;
                          return (
                            <button
                              key={`risk-reduction-smoke-alarm-present-${option.value}`}
                              type="button"
                              className={`neris-single-choice-button${isSelected ? " selected" : ""}`}
                              aria-pressed={isSelected}
                              onClick={() =>
                                updateFieldValue(
                                  "risk_reduction_smoke_alarm_present",
                                  togglePillValue(riskReductionSmokeAlarmPresentValue, option.value),
                                )
                              }
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>
                        }
                      />
                      {riskError("risk_reduction_smoke_alarm_present")}

                      {riskFollowUpOpen("risk_reduction_smoke_alarm_present", ["risk_reduction_smoke_alarm_working", "risk_reduction_smoke_alarm_types"]) ? (
                        <div className="neris-risk-reduction-subfields">
                          {riskFollowUpShown("risk_reduction_smoke_alarm_working") ? (
                          <div id="neris-field-risk_reduction_smoke_alarm_working">
                            <label>
                              Was there at least one working or successfully test smoke alarm?
                              {riskRequiredMark("risk_reduction_smoke_alarm_working", Boolean(riskReductionSmokeAlarmWorkingValue))}
                            </label>
                            <NerisChoiceField
                              field={findNerisEditField("risk_reduction_smoke_alarm_working")!}
                              layout={fieldLayout}
                              value={riskReductionSmokeAlarmWorkingValue}
                              options={RISK_REDUCTION_YES_NO_OPTIONS}
                              disabled={!canEdit}
                              inputId="neris-risk-reduction-smoke-alarm-working"
                              onChange={(nextValue) => updateFieldValue("risk_reduction_smoke_alarm_working", nextValue)}
                              standard={
                            <div
                              className="neris-single-choice-row"
                              role="group"
                              aria-label="Was there at least one working or successfully test smoke alarm?"
                            >
                              {RISK_REDUCTION_YES_NO_OPTIONS.map((option) => {
                                const isSelected =
                                  option.value === riskReductionSmokeAlarmWorkingValue;
                                return (
                                  <button
                                    key={`risk-reduction-smoke-working-${option.value}`}
                                    type="button"
                                    className={`neris-single-choice-button${
                                      isSelected ? " selected" : ""
                                    }`}
                                    aria-pressed={isSelected}
                                    onClick={() =>
                                      updateFieldValue(
                                        "risk_reduction_smoke_alarm_working",
                                        togglePillValue(
                                          riskReductionSmokeAlarmWorkingValue,
                                          option.value,
                                        ),
                                      )
                                    }
                                  >
                                    {option.label}
                                  </button>
                                );
                              })}
                            </div>
                              }
                            />
                            {riskError("risk_reduction_smoke_alarm_working")}
                          </div>
                          ) : null}
                          {riskFollowUpShown("risk_reduction_smoke_alarm_types") ? (
                          <div id="neris-field-risk_reduction_smoke_alarm_types">
                            <label>
                              Smoke Alarm Type(s)
                              {riskRequiredMark("risk_reduction_smoke_alarm_types", Boolean((formValues.risk_reduction_smoke_alarm_types ?? "").trim()))}
                            </label>
                            <NerisChoiceField
                              field={findNerisEditField("risk_reduction_smoke_alarm_types")!}
                              layout={fieldLayout}
                              value={formValues.risk_reduction_smoke_alarm_types ?? ""}
                              options={RISK_REDUCTION_SMOKE_ALARM_TYPE_OPTIONS}
                              disabled={!canEdit}
                              inputId="risk-reduction-smoke-alarm-types"
                              onChange={(nextValue) =>
                                updateFieldValue("risk_reduction_smoke_alarm_types", nextValue)
                              }
                              standard={
                            <NerisFlatMultiOptionSelect
                              inputId="risk-reduction-smoke-alarm-types"
                              value={formValues.risk_reduction_smoke_alarm_types ?? ""}
                              options={RISK_REDUCTION_SMOKE_ALARM_TYPE_OPTIONS}
                              onChange={(nextValue) =>
                                updateFieldValue("risk_reduction_smoke_alarm_types", nextValue)
                              }
                              placeholder="Select smoke alarm type(s)"
                              searchPlaceholder="Search smoke alarm types..."
                            />
                              }
                            />
                            {riskError("risk_reduction_smoke_alarm_types")}
                          </div>
                          ) : null}
                        </div>
                      ) : null}
                    </section>
                    ) : null}

                    {riskShown("risk_reduction_fire_alarm_present") && (!showRequiredOnly || protectionFieldRequired("risk_reduction_fire_alarm_present") || riskTopRequired("risk_reduction_fire_alarm_present")) ? (
                    <section className="neris-risk-reduction-question-card" id="neris-field-risk_reduction_fire_alarm_present">
                      <label>
                        Was there at least one fire alarm present?
                        {protectionFieldRequired("risk_reduction_fire_alarm_present") ? (<span className={`ems-required${(formValues.risk_reduction_fire_alarm_present ?? "").trim() ? " done" : ""}`} aria-label={(formValues.risk_reduction_fire_alarm_present ?? "").trim() ? "required filled" : "required"} />) : null}
                      </label>
                      <NerisChoiceField
                        field={findNerisEditField("risk_reduction_fire_alarm_present")!}
                        layout={fieldLayout}
                        value={riskReductionFireAlarmPresentValue}
                        options={RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS}
                        disabled={!canEdit}
                        inputId="neris-risk-reduction-fire-alarm-present"
                        onChange={(nextValue) => updateFieldValue("risk_reduction_fire_alarm_present", nextValue)}
                        standard={
                      <div
                        className="neris-single-choice-row"
                        role="group"
                        aria-label="Was there at least one fire alarm present?"
                      >
                        {RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS.map((option) => {
                          const isSelected = option.value === riskReductionFireAlarmPresentValue;
                          return (
                            <button
                              key={`risk-reduction-fire-alarm-present-${option.value}`}
                              type="button"
                              className={`neris-single-choice-button${isSelected ? " selected" : ""}`}
                              aria-pressed={isSelected}
                              onClick={() =>
                                updateFieldValue(
                                  "risk_reduction_fire_alarm_present",
                                  togglePillValue(riskReductionFireAlarmPresentValue, option.value),
                                )
                              }
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>
                        }
                      />
                      {riskError("risk_reduction_fire_alarm_present")}
                      {riskFollowUpOpen("risk_reduction_fire_alarm_present", ["risk_reduction_fire_alarm_types"]) ? (
                        <div className="neris-risk-reduction-subfields">
                          {riskFollowUpShown("risk_reduction_fire_alarm_types") ? (
                          <div id="neris-field-risk_reduction_fire_alarm_types">
                            <label>
                              Fire Alarm Type(s)
                              {riskRequiredMark("risk_reduction_fire_alarm_types", Boolean((formValues.risk_reduction_fire_alarm_types ?? "").trim()))}
                            </label>
                            <NerisChoiceField
                              field={findNerisEditField("risk_reduction_fire_alarm_types")!}
                              layout={fieldLayout}
                              value={formValues.risk_reduction_fire_alarm_types ?? ""}
                              options={RISK_REDUCTION_FIRE_ALARM_TYPE_OPTIONS}
                              disabled={!canEdit}
                              inputId="risk-reduction-fire-alarm-types"
                              onChange={(nextValue) =>
                                updateFieldValue("risk_reduction_fire_alarm_types", nextValue)
                              }
                              standard={
                            <NerisFlatMultiOptionSelect
                              inputId="risk-reduction-fire-alarm-types"
                              value={formValues.risk_reduction_fire_alarm_types ?? ""}
                              options={RISK_REDUCTION_FIRE_ALARM_TYPE_OPTIONS}
                              onChange={(nextValue) =>
                                updateFieldValue("risk_reduction_fire_alarm_types", nextValue)
                              }
                              placeholder="Select fire alarm type(s)"
                              searchPlaceholder="Search fire alarm types..."
                            />
                              }
                            />
                            {riskError("risk_reduction_fire_alarm_types")}
                          </div>
                          ) : null}
                        </div>
                      ) : null}
                    </section>
                    ) : null}

                    {riskShown("risk_reduction_other_alarm_present") && (!showRequiredOnly || protectionFieldRequired("risk_reduction_other_alarm_present") || riskTopRequired("risk_reduction_other_alarm_present")) ? (
                    <section className="neris-risk-reduction-question-card" id="neris-field-risk_reduction_other_alarm_present">
                      <label>
                        Were there any other alarms present?
                        {protectionFieldRequired("risk_reduction_other_alarm_present") ? (<span className={`ems-required${(formValues.risk_reduction_other_alarm_present ?? "").trim() ? " done" : ""}`} aria-label={(formValues.risk_reduction_other_alarm_present ?? "").trim() ? "required filled" : "required"} />) : null}
                      </label>
                      <NerisChoiceField
                        field={findNerisEditField("risk_reduction_other_alarm_present")!}
                        layout={fieldLayout}
                        value={riskReductionOtherAlarmPresentValue}
                        options={RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS}
                        disabled={!canEdit}
                        inputId="neris-risk-reduction-other-alarm-present"
                        onChange={(nextValue) => updateFieldValue("risk_reduction_other_alarm_present", nextValue)}
                        standard={
                      <div
                        className="neris-single-choice-row"
                        role="group"
                        aria-label="Were there any other alarms present?"
                      >
                        {RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS.map((option) => {
                          const isSelected = option.value === riskReductionOtherAlarmPresentValue;
                          return (
                            <button
                              key={`risk-reduction-other-alarm-present-${option.value}`}
                              type="button"
                              className={`neris-single-choice-button${isSelected ? " selected" : ""}`}
                              aria-pressed={isSelected}
                              onClick={() =>
                                updateFieldValue(
                                  "risk_reduction_other_alarm_present",
                                  togglePillValue(riskReductionOtherAlarmPresentValue, option.value),
                                )
                              }
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>
                        }
                      />
                      {riskError("risk_reduction_other_alarm_present")}
                      {riskFollowUpOpen("risk_reduction_other_alarm_present", ["risk_reduction_other_alarm_types"]) ? (
                        <div className="neris-risk-reduction-subfields">
                          {riskFollowUpShown("risk_reduction_other_alarm_types") ? (
                          <div id="neris-field-risk_reduction_other_alarm_types">
                            <label>
                              Other Alarm Type(s)
                              {riskRequiredMark("risk_reduction_other_alarm_types", Boolean((formValues.risk_reduction_other_alarm_types ?? "").trim()))}
                            </label>
                            <NerisChoiceField
                              field={findNerisEditField("risk_reduction_other_alarm_types")!}
                              layout={fieldLayout}
                              value={formValues.risk_reduction_other_alarm_types ?? ""}
                              options={RISK_REDUCTION_OTHER_ALARM_TYPE_OPTIONS}
                              disabled={!canEdit}
                              inputId="risk-reduction-other-alarm-types"
                              onChange={(nextValue) =>
                                updateFieldValue("risk_reduction_other_alarm_types", nextValue)
                              }
                              standard={
                            <NerisFlatMultiOptionSelect
                              inputId="risk-reduction-other-alarm-types"
                              value={formValues.risk_reduction_other_alarm_types ?? ""}
                              options={RISK_REDUCTION_OTHER_ALARM_TYPE_OPTIONS}
                              onChange={(nextValue) =>
                                updateFieldValue("risk_reduction_other_alarm_types", nextValue)
                              }
                              placeholder="Select other alarm type(s)"
                              searchPlaceholder="Search other alarm types..."
                            />
                              }
                            />
                            {riskError("risk_reduction_other_alarm_types")}
                          </div>
                          ) : null}
                        </div>
                      ) : null}
                    </section>
                    ) : null}

                    {riskShown("risk_reduction_fire_suppression_present") && (!showRequiredOnly || protectionFieldRequired("risk_reduction_fire_suppression_present") || riskTopRequired("risk_reduction_fire_suppression_present")) ? (
                    <section className="neris-risk-reduction-question-card" id="neris-field-risk_reduction_fire_suppression_present">
                      <label>
                        Were there any fire suppression systems present?
                        {protectionFieldRequired("risk_reduction_fire_suppression_present") ? (<span className={`ems-required${(formValues.risk_reduction_fire_suppression_present ?? "").trim() ? " done" : ""}`} aria-label={(formValues.risk_reduction_fire_suppression_present ?? "").trim() ? "required filled" : "required"} />) : null}
                      </label>
                      <NerisChoiceField
                        field={findNerisEditField("risk_reduction_fire_suppression_present")!}
                        layout={fieldLayout}
                        value={riskReductionFireSuppressionPresentValue}
                        options={RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS}
                        disabled={!canEdit}
                        inputId="neris-risk-reduction-fire-suppression-present"
                        onChange={(nextValue) => {
                          updateFieldValue("risk_reduction_fire_suppression_present", nextValue);
                          if (nextValue === "YES" && riskReductionSuppressionSystems.length === 0) {
                            addRiskReductionSuppressionSystem();
                          }
                        }}
                        standard={
                      <div
                        className="neris-single-choice-row"
                        role="group"
                        aria-label="Were there any fire suppression systems present?"
                      >
                        {RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS.map((option) => {
                          const isSelected =
                            option.value === riskReductionFireSuppressionPresentValue;
                          return (
                            <button
                              key={`risk-reduction-fire-suppression-present-${option.value}`}
                              type="button"
                              className={`neris-single-choice-button${isSelected ? " selected" : ""}`}
                              aria-pressed={isSelected}
                              onClick={() => {
                                const nextValue = togglePillValue(
                                  riskReductionFireSuppressionPresentValue,
                                  option.value,
                                );
                                updateFieldValue(
                                  "risk_reduction_fire_suppression_present",
                                  nextValue,
                                );
                                if (
                                  nextValue === "YES" &&
                                  riskReductionSuppressionSystems.length === 0
                                ) {
                                  addRiskReductionSuppressionSystem();
                                }
                              }}
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>
                        }
                      />
                      {riskError("risk_reduction_fire_suppression_present")}

                      {riskFollowUpOpen("risk_reduction_fire_suppression_present", ["risk_reduction_fire_suppression_systems_json"]) ? (
                        <div className="neris-risk-reduction-subfields" id="neris-field-risk_reduction_fire_suppression_systems_json">
                          {riskReductionSuppressionSystems.map((system, systemIndex) => (
                            <div
                              key={system.id}
                              className="neris-risk-reduction-suppression-system-card"
                            >
                              <div className="neris-risk-reduction-suppression-system-header">
                                <strong>Fire Suppression System {systemIndex + 1}</strong>
                                <button
                                  type="button"
                                  className="neris-emerging-hazard-delete-button"
                                  aria-label={`Delete fire suppression system ${systemIndex + 1}`}
                                  onClick={() => deleteRiskReductionSuppressionSystem(system.id)}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                              <div className="neris-risk-reduction-subfield-grid">
                                <label>
                                  Fire Suppression Type
                                  {riskRequiredMark("risk_reduction_fire_suppression_systems_json", isRiskDetailFilled("risk_reduction_fire_suppression_systems_json", formValues))}
                                  <input
                                    type="text"
                                    value={system.suppressionType}
                                    onChange={(event) =>
                                      updateRiskReductionSuppressionSystem(
                                        system.id,
                                        "suppressionType",
                                        event.target.value,
                                      )
                                    }
                                  />
                                </label>
                                <div>
                                  <label>Suppression System Coverage</label>
                                  <div
                                    className="neris-single-choice-row"
                                    role="group"
                                    aria-label="Suppression system coverage"
                                  >
                                    {RISK_REDUCTION_SUPPRESSION_COVERAGE_OPTIONS.map((option) => {
                                      const isSelected =
                                        option.value === system.suppressionCoverage;
                                      return (
                                        <button
                                          key={`${system.id}-coverage-${option.value}`}
                                          type="button"
                                          className={`neris-single-choice-button${
                                            isSelected ? " selected" : ""
                                          }`}
                                          aria-pressed={isSelected}
                                          onClick={() =>
                                            updateRiskReductionSuppressionSystem(
                                              system.id,
                                              "suppressionCoverage",
                                              togglePillValue(
                                                system.suppressionCoverage,
                                                option.value,
                                              ),
                                            )
                                          }
                                        >
                                          {option.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}

                          <button
                            type="button"
                            className="fl-link-button"
                            onClick={addRiskReductionSuppressionSystem}
                          >
                            + Add Another Fire Suppression System
                          </button>
                          {riskError("risk_reduction_fire_suppression_systems_json")}
                        </div>
                      ) : null}
                    </section>
                    ) : null}

                    {riskShown("risk_reduction_cooking_suppression_present") && (!showRequiredOnly || protectionFieldRequired("risk_reduction_cooking_suppression_present") || riskTopRequired("risk_reduction_cooking_suppression_present")) ? (
                    <section className="neris-risk-reduction-question-card" id="neris-field-risk_reduction_cooking_suppression_present">
                      <label>
                        Was there at least one cooking fire suppression system present?
                        {protectionFieldRequired("risk_reduction_cooking_suppression_present") ? (<span className={`ems-required${(formValues.risk_reduction_cooking_suppression_present ?? "").trim() ? " done" : ""}`} aria-label={(formValues.risk_reduction_cooking_suppression_present ?? "").trim() ? "required filled" : "required"} />) : null}
                      </label>
                      <NerisChoiceField
                        field={findNerisEditField("risk_reduction_cooking_suppression_present")!}
                        layout={fieldLayout}
                        value={riskReductionCookingSuppressionPresentValue}
                        options={RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS}
                        disabled={!canEdit}
                        inputId="neris-risk-reduction-cooking-suppression-present"
                        onChange={(nextValue) =>
                          updateFieldValue("risk_reduction_cooking_suppression_present", nextValue)
                        }
                        standard={
                      <div
                        className="neris-single-choice-row"
                        role="group"
                        aria-label="Was there at least one cooking fire suppression system present?"
                      >
                        {RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS.map((option) => {
                          const isSelected =
                            option.value === riskReductionCookingSuppressionPresentValue;
                          return (
                            <button
                              key={`risk-reduction-cooking-suppression-present-${option.value}`}
                              type="button"
                              className={`neris-single-choice-button${isSelected ? " selected" : ""}`}
                              aria-pressed={isSelected}
                              onClick={() =>
                                updateFieldValue(
                                  "risk_reduction_cooking_suppression_present",
                                  togglePillValue(
                                    riskReductionCookingSuppressionPresentValue,
                                    option.value,
                                  ),
                                )
                              }
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>
                        }
                      />
                      {riskError("risk_reduction_cooking_suppression_present")}
                      {riskFollowUpOpen("risk_reduction_cooking_suppression_present", ["risk_reduction_cooking_suppression_types"]) ? (
                        <div className="neris-risk-reduction-subfields">
                          {riskFollowUpShown("risk_reduction_cooking_suppression_types") ? (
                          <div id="neris-field-risk_reduction_cooking_suppression_types">
                            <label>
                              Cooking Fire Suppression Type(s)
                              {riskRequiredMark("risk_reduction_cooking_suppression_types", Boolean((formValues.risk_reduction_cooking_suppression_types ?? "").trim()))}
                            </label>
                            <NerisChoiceField
                              field={findNerisEditField("risk_reduction_cooking_suppression_types")!}
                              layout={fieldLayout}
                              value={formValues.risk_reduction_cooking_suppression_types ?? ""}
                              options={RISK_REDUCTION_COOKING_SUPPRESSION_TYPE_OPTIONS}
                              disabled={!canEdit}
                              inputId="risk-reduction-cooking-suppression-types"
                              onChange={(nextValue) =>
                                updateFieldValue("risk_reduction_cooking_suppression_types", nextValue)
                              }
                              standard={
                            <NerisFlatMultiOptionSelect
                              inputId="risk-reduction-cooking-suppression-types"
                              value={formValues.risk_reduction_cooking_suppression_types ?? ""}
                              options={RISK_REDUCTION_COOKING_SUPPRESSION_TYPE_OPTIONS}
                              onChange={(nextValue) =>
                                updateFieldValue(
                                  "risk_reduction_cooking_suppression_types",
                                  nextValue,
                                )
                              }
                              placeholder="Select cooking fire suppression type(s)"
                              searchPlaceholder="Search cooking suppression types..."
                            />
                              }
                            />
                            {riskError("risk_reduction_cooking_suppression_types")}
                          </div>
                          ) : null}
                        </div>
                      ) : null}
                    </section>
                    ) : null}
                  </div>
                ) : null}
              </div>
                </div>
              </section>
            ) : null}
            {currentSection.id === "resources" && editFieldsMode ? (
              <section className="ems-ehr-group" id={nerisGroupDomId("resources")}>
                <h3 className="ems-ehr-group-title">
                  <Truck size={16} aria-hidden="true" /> Units
                </h3>
                <div className="ems-ehr-group-body">
                  <p className="field-hint">At least one unit is always required. These settings apply to every unit.</p>
                  <NerisEditFieldsList
                    fields={NERIS_UNIT_FIELDS}
                    layout={fieldLayout}
                    customPlacements={[]}
                    onEditBuiltIn={setEditingBuiltInField}
                    onEditCustom={setEditingCustomField}
                    onAdd={() => undefined}
                    canAdd={false}
                  />
                </div>
              </section>
            ) : null}
            {currentSection.id === "resources" && !editFieldsMode ? (
              <section className="neris-resource-unit-list">
                <div className="neris-resource-add-unit-row">
                  <AddUnitControl
                    apparatusFromDept={apparatusFromDept}
                    resourceUnits={resourceUnits}
                    onAdd={addResourceUnitAndSyncToIncident}
                  />
                </div>
                {resourceUnits.length ? (
                  resourceUnits.map((unitEntry) => {
                    const selectedPersonnelValues = unitEntry.personnel
                      .split(",")
                      .map((entry) => entry.trim())
                      .filter((entry) => entry.length > 0);
                    const selectedPersonnelOptions = selectedPersonnelValues
                      .map((value) =>
                        effectivePersonnelOptions.find((option) => option.value === value),
                      )
                      .filter((option): option is NerisValueOption => Boolean(option));
                    const reportWriterOptions = selectedPersonnelOptions.length
                      ? selectedPersonnelOptions
                      : effectivePersonnelOptions;
                    const staffingDisplay = getStaffingValueForUnit(
                      unitEntry.unitId,
                      unitEntry.personnel,
                    );
                    // Show Department Details → Apparatus Unit Type when unit is in apparatus; else NERIS label or fallback
                    const apparatusUnitType = apparatusByResourceUnitId.get(unitEntry.unitId)?.unitType?.trim();
                    const unitTypeDisplayLabel =
                      apparatusUnitType ??
                      (unitTypeOptions.find((option) => option.value === unitEntry.unitType)?.label ??
                        unitEntry.unitType) ??
                      "";
                    const personnelError =
                      sectionErrors[resourceUnitValidationErrorKey(unitEntry.id, "personnel")] ?? "";
                    const dispatchTimeError =
                      sectionErrors[resourceUnitValidationErrorKey(unitEntry.id, "dispatchTime")] ??
                      "";
                    const enrouteTimeError =
                      sectionErrors[resourceUnitValidationErrorKey(unitEntry.id, "enrouteTime")] ??
                      "";
                    const stagedTimeError =
                      sectionErrors[resourceUnitValidationErrorKey(unitEntry.id, "stagedTime")] ?? "";
                    const onSceneTimeError =
                      sectionErrors[resourceUnitValidationErrorKey(unitEntry.id, "onSceneTime")] ??
                      "";
                    const canceledTimeError =
                      sectionErrors[resourceUnitValidationErrorKey(unitEntry.id, "canceledTime")] ?? "";
                    const returningTimeError =
                      sectionErrors[resourceUnitValidationErrorKey(unitEntry.id, "returningTime")] ?? "";
                    const clearTimeError =
                      sectionErrors[resourceUnitValidationErrorKey(unitEntry.id, "clearTime")] ?? "";
                    const unitIdError =
                      sectionErrors[resourceUnitValidationErrorKey(unitEntry.id, "unitId")] ?? "";
                    const responseModeError =
                      sectionErrors[resourceUnitValidationErrorKey(unitEntry.id, "responseMode")] ?? "";
                    const transportModeError =
                      sectionErrors[resourceUnitValidationErrorKey(unitEntry.id, "transportMode")] ?? "";
                    const unitNarrativeError =
                      sectionErrors[resourceUnitValidationErrorKey(unitEntry.id, "unitNarrative")] ?? "";
                    const reportWriterError =
                      sectionErrors[resourceUnitValidationErrorKey(unitEntry.id, "reportWriter")] ?? "";
                    const unitShown = (key: NerisUnitFieldKey) =>
                      isNerisFieldShown(unitFieldId(key), formValues, fieldLayout);
                    const unitRequiredMark = (key: NerisUnitFieldKey, filled: boolean) =>
                      isUnitFieldRequired(key, unitEntry, formValues, fieldLayout) ? (
                        <span
                          className={`ems-required${filled ? " done" : ""}`}
                          aria-label={filled ? "required filled" : "required"}
                        />
                      ) : null;

                    return (
                      <article
                        key={unitEntry.id}
                        className="ems-ehr-group neris-resource-unit-card"
                        id={groupAnchorId(`unit-${unitEntry.id}`) ?? nerisGroupDomId(`unit-${unitEntry.id}`)}
                      >
                        <header className="neris-resource-unit-header ems-ehr-group-head">
                          <div className="neris-resource-unit-summary">
                            <strong className="neris-resource-unit-name ems-ehr-group-title">
                              <Truck size={16} aria-hidden="true" />{" "}
                              {unitEntry.unitId || "Unassigned unit"}
                            </strong>
                            <button
                              type="button"
                              className={`neris-resource-complete-chip ${
                                unitEntry.isComplete ? "complete" : "incomplete"
                              }`}
                              onClick={() => toggleResourceUnitComplete(unitEntry.id)}
                            >
                              <span className="neris-resource-complete-check">
                                {unitEntry.isComplete ? "x" : ""}
                              </span>
                              {unitEntry.isComplete ? "Complete" : "Incomplete"}
                            </button>
                            {(() => {
                              const needsCheckbox = primaryUnitNeedsCheckbox(resourceUnits);
                              const isPrimary = pickPrimaryUnit(resourceUnits)?.id === unitEntry.id;
                              return (
                                <label className="neris-resource-primary-unit">
                                  <input
                                    type="checkbox"
                                    checked={isPrimary}
                                    disabled={!needsCheckbox}
                                    onChange={() => {
                                      if (!needsCheckbox) return;
                                      setResourceUnits((previous) =>
                                        previous.map((entry) => ({
                                          ...entry,
                                          isPrimary: entry.id === unitEntry.id,
                                        })),
                                      );
                                      markNerisFormDirty();
                                    }}
                                  />
                                  Primary unit
                                </label>
                              );
                            })()}
                            {unitShown("personnel") ? (
                            <span className="neris-resource-personnel-indicator">
                              <Users size={14} />
                              <strong>{staffingDisplay || "0"}</strong>
                            </span>
                            ) : null}
                            <div className="neris-resource-time-grid">
                              {unitShown("dispatchTime") ? (
                              <div className="neris-resource-time-item">
                                <span>Dispatch</span>
                                <strong>{toResourceSummaryTime(unitEntry.dispatchTime)}</strong>
                              </div>
                              ) : null}
                              {unitShown("enrouteTime") ? (
                              <div className="neris-resource-time-item">
                                <span>Enroute</span>
                                <strong>{toResourceSummaryTime(unitEntry.enrouteTime)}</strong>
                              </div>
                              ) : null}
                              {unitShown("stagedTime") ? (
                              <div className="neris-resource-time-item">
                                <span>Staged</span>
                                <strong>{toResourceSummaryTime(unitEntry.stagedTime)}</strong>
                              </div>
                              ) : null}
                              {unitShown("onSceneTime") ? (
                              <div className="neris-resource-time-item">
                                <span>On Scene</span>
                                <strong>{toResourceSummaryTime(unitEntry.onSceneTime)}</strong>
                              </div>
                              ) : null}
                              {unitShown("returningTime") ? (
                              <div className="neris-resource-time-item">
                                <span>Return/Avail</span>
                                <strong>{toResourceSummaryTime(unitEntry.returningTime)}</strong>
                              </div>
                              ) : null}
                              {unitShown("canceledTime") ? (
                              <div className="neris-resource-time-item">
                                <span>Canceled</span>
                                <strong>{toResourceSummaryTime(unitEntry.canceledTime)}</strong>
                              </div>
                              ) : null}
                              {unitShown("clearTime") ? (
                              <div className="neris-resource-time-item">
                                <span>Clear</span>
                                <strong>{toResourceSummaryTime(unitEntry.clearTime)}</strong>
                              </div>
                              ) : null}
                            </div>
                          </div>
                          <div className="neris-resource-unit-actions">
                            <button
                              type="button"
                              className="neris-resource-delete-button"
                              onClick={() => deleteResourceUnit(unitEntry.id)}
                              aria-label={`Delete ${unitEntry.unitId || "unit"} block`}
                            >
                              <Trash2 size={14} />
                            </button>
                            <button
                              type="button"
                              className="icon-button"
                              aria-label={
                                unitEntry.isExpanded
                                  ? "Collapse unit details"
                                  : "Expand unit details"
                              }
                              onClick={() => toggleResourceUnitExpanded(unitEntry.id)}
                            >
                              <ChevronDown
                                size={14}
                                className={`neris-resource-expand-icon${
                                  unitEntry.isExpanded ? " open" : ""
                                }`}
                              />
                            </button>
                          </div>
                        </header>
                        {unitEntry.isExpanded ? (
                          <div className="neris-resource-unit-body">
                            <div className="neris-resource-field-grid neris-resource-mode-row">
                              {unitShown("responseMode") ? (
                              <div className="neris-resource-field">
                                <label>
                                  Unit Response Mode
                                  {unitRequiredMark("responseMode", Boolean(unitEntry.responseMode.trim()))}
                                </label>
                                <NerisChoiceField
                                  field={findNerisEditField(unitFieldId("responseMode"))!}
                                  layout={fieldLayout}
                                  value={unitEntry.responseMode}
                                  options={responseModeOptions}
                                  disabled={!canEdit}
                                  inputId={resourceUnitValidationErrorKey(unitEntry.id, "responseMode")}
                                  onChange={(nextValue) =>
                                    updateResourceUnitField(unitEntry.id, "responseMode", nextValue)
                                  }
                                  standard={
                                <div
                                  id={resourceUnitValidationErrorKey(unitEntry.id, "responseMode")}
                                  className="neris-single-choice-row"
                                  role="group"
                                  aria-label="Unit response mode"
                                >
                                  {responseModeOptions.map((option) => {
                                    const isSelected = option.value === unitEntry.responseMode;
                                    return (
                                      <button
                                        key={`${unitEntry.id}-response-mode-${option.value}`}
                                        type="button"
                                        className={`neris-single-choice-button${
                                          isSelected ? " selected" : ""
                                        }`}
                                        aria-pressed={isSelected}
                                        onClick={() =>
                                          updateResourceUnitField(
                                            unitEntry.id,
                                            "responseMode",
                                            isSelected ? "" : option.value,
                                          )
                                        }
                                      >
                                        {option.label}
                                      </button>
                                    );
                                  })}
                                </div>
                                  }
                                />
                                {responseModeError ? (
                                  <small className="field-error">{responseModeError}</small>
                                ) : null}
                              </div>
                              ) : null}
                              {unitShown("transportMode") ? (
                              <div className="neris-resource-field">
                                <label>
                                  Transport Mode (to hospital)
                                  {unitRequiredMark("transportMode", Boolean(unitEntry.transportMode.trim()))}
                                </label>
                                <NerisChoiceField
                                  field={findNerisEditField(unitFieldId("transportMode"))!}
                                  layout={fieldLayout}
                                  value={unitEntry.transportMode}
                                  options={responseModeOptions}
                                  disabled={!canEdit}
                                  inputId={resourceUnitValidationErrorKey(unitEntry.id, "transportMode")}
                                  onChange={(nextValue) =>
                                    updateResourceUnitField(unitEntry.id, "transportMode", nextValue)
                                  }
                                  standard={
                                <div
                                  id={resourceUnitValidationErrorKey(unitEntry.id, "transportMode")}
                                  className="neris-single-choice-row"
                                  role="group"
                                  aria-label="Unit transport mode"
                                >
                                  {responseModeOptions.map((option) => {
                                    const isSelected = option.value === unitEntry.transportMode;
                                    return (
                                      <button
                                        key={`${unitEntry.id}-transport-mode-${option.value}`}
                                        type="button"
                                        className={`neris-single-choice-button${
                                          isSelected ? " selected" : ""
                                        }`}
                                        aria-pressed={isSelected}
                                        onClick={() =>
                                          updateResourceUnitField(
                                            unitEntry.id,
                                            "transportMode",
                                            isSelected ? "" : option.value,
                                          )
                                        }
                                      >
                                        {option.label}
                                      </button>
                                    );
                                  })}
                                </div>
                                  }
                                />
                                {transportModeError ? (
                                  <small className="field-error">{transportModeError}</small>
                                ) : null}
                              </div>
                              ) : null}
                              {unitShown("unitId") ? (
                              <div className="neris-resource-field">
                                <label>
                                  Responding Unit ID
                                  {unitRequiredMark("unitId", Boolean(unitEntry.unitId.trim()))}
                                </label>
                                <NerisFlatSingleOptionSelect
                                  inputId={resourceUnitValidationErrorKey(unitEntry.id, "unitId")}
                                  value={unitEntry.unitId}
                                  options={availableResourceUnitOptions}
                                  onChange={(nextValue) =>
                                    handleResourceUnitIdChange(unitEntry.id, nextValue)
                                  }
                                  isOptionDisabled={(optionValue) =>
                                    optionValue !== unitEntry.unitId &&
                                    resourceUnits.some(
                                      (otherUnit) =>
                                        otherUnit.id !== unitEntry.id &&
                                        otherUnit.unitId.trim() === optionValue,
                                    )
                                  }
                                  placeholder="Select responding unit"
                                  searchPlaceholder="Search responding units..."
                                />
                                {unitIdError ? (
                                  <small className="field-error">{unitIdError}</small>
                                ) : null}
                              </div>
                              ) : null}
                              {unitShown("unitType") ? (
                              <div className="neris-resource-field">
                                <label>Unit Type</label>
                                <input
                                  type="text"
                                  value={unitTypeDisplayLabel}
                                  readOnly
                                  className="neris-resource-unit-type-input"
                                  placeholder={unitTypeDisplayLabel ? undefined : "—"}
                                  aria-label="Unit type from Department Apparatus"
                                />
                              </div>
                              ) : null}
                            </div>

                            <div className="neris-resource-inline-links">
                              <button
                                type="button"
                                className="link-button"
                                aria-expanded={unitEntry.showTimesEditor}
                                onClick={() => toggleResourceTimesEditor(unitEntry.id)}
                              >
                                Edit Times
                              </button>
                              <label className="neris-resource-canceled-enroute-inline">
                                <input
                                  type="checkbox"
                                  checked={unitEntry.isCanceledEnroute}
                                  onChange={() => toggleResourceCanceledEnroute(unitEntry.id)}
                                />
                                <span>Dispatched and canceled en route</span>
                              </label>
                            </div>

                            {unitEntry.showTimesEditor ? (
                              <div className="neris-resource-times-editor">
                                <div className="neris-resource-times-editor-grid">
                                  {unitShown("dispatchTime") ? (
                                  <label className="neris-resource-datetime-label">
                                    <span className="neris-resource-datetime-header">
                                      Dispatch
                                      {unitRequiredMark("dispatchTime", Boolean(unitEntry.dispatchTime.trim()))}
                                      <button
                                        type="button"
                                        className="link-button neris-resource-time-clear"
                                        onClick={() => {
                                          updateResourceUnitField(unitEntry.id, "dispatchTime", "");
                                          clearResourceUnitValidationErrors(unitEntry.id);
                                          setResourceTimeDraft(null);
                                          markNerisFormDirty();
                                        }}
                                      >
                                        Clear
                                      </button>
                                      <button
                                        type="button"
                                        className="link-button neris-resource-time-clear"
                                        onClick={() =>
                                          fillResourceDateWithToday(
                                            unitEntry.id,
                                            "dispatchTime",
                                            unitEntry.dispatchTime,
                                          )
                                        }
                                      >
                                        Today
                                      </button>
                                    </span>
                                    <span className="neris-resource-datetime-inputs">
                                      <input
                                        id={resourceUnitValidationErrorKey(unitEntry.id, "dispatchTime")}
                                        type="date"
                                        value={formatResourceDatePart(unitEntry.dispatchTime)}
                                        onChange={(e) =>
                                          updateResourceUnitField(
                                            unitEntry.id,
                                            "dispatchTime",
                                            combineResourceDateTimeFromParts(
                                              e.target.value,
                                              formatResourceTimePart(unitEntry.dispatchTime),
) || (e.target.value ? e.target.value + "T00:00:00" : "")
                                            )
                                        }
                                      />
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        placeholder="00:00:00"
                                        value={
                                          resourceTimeDraft?.key === `${unitEntry.id}:dispatchTime`
                                            ? resourceTimeDraft.value
                                            : timeInputText(unitEntry.dispatchTime)
                                        }
                                        onFocus={() =>
                                          setResourceTimeDraft({
                                            key: `${unitEntry.id}:dispatchTime`,
                                            value: timeInputText(unitEntry.dispatchTime),
                                          })
                                        }
                                        onChange={(e) =>
                                          setResourceTimeDraft((prev) =>
                                            prev?.key === `${unitEntry.id}:dispatchTime`
                                              ? { ...prev, value: e.target.value }
                                              : { key: `${unitEntry.id}:dispatchTime`, value: e.target.value },
                                          )
                                        }
                                        onBlur={() => {
                                          const raw =
                                            resourceTimeDraft?.key === `${unitEntry.id}:dispatchTime`
                                              ? resourceTimeDraft.value
                                              : timeInputText(unitEntry.dispatchTime);
                                          const v = parseTimeInput24h(raw);
                                          updateResourceUnitField(
                                            unitEntry.id,
                                            "dispatchTime",
                                            combineResourceDateTimeFromParts(
                                              formatResourceDatePart(unitEntry.dispatchTime) ||
                                                resourceFallbackDate,
                                              v,
                                            ) || unitEntry.dispatchTime,
                                          );
                                          setResourceTimeDraft(null);
                                        }}
                                      />
                                    </span>
                                    {dispatchTimeError ? (
                                      <small className="field-error">{dispatchTimeError}</small>
                                    ) : null}
                                  </label>
                                  ) : null}
                                  {unitShown("enrouteTime") ? (
                                  <label className="neris-resource-datetime-label">
                                    <span className="neris-resource-datetime-header">
                                      Enroute
                                      {unitRequiredMark("enrouteTime", Boolean(unitEntry.enrouteTime.trim()))}
                                      <button
                                        type="button"
                                        className="link-button neris-resource-time-clear"
                                        onClick={() => {
                                          updateResourceUnitField(unitEntry.id, "enrouteTime", "");
                                          clearResourceUnitValidationErrors(unitEntry.id);
                                          setResourceTimeDraft(null);
                                          markNerisFormDirty();
                                        }}
                                      >
                                        Clear
                                      </button>
                                      <button
                                        type="button"
                                        className="link-button neris-resource-time-clear"
                                        onClick={() =>
                                          fillResourceDateWithToday(
                                            unitEntry.id,
                                            "enrouteTime",
                                            unitEntry.enrouteTime,
                                          )
                                        }
                                      >
                                        Today
                                      </button>
                                    </span>
                                    <span className="neris-resource-datetime-inputs">
                                      <input
                                        id={resourceUnitValidationErrorKey(unitEntry.id, "enrouteTime")}
                                        type="date"
                                        value={formatResourceDatePart(unitEntry.enrouteTime)}
                                        onChange={(e) =>
                                          updateResourceUnitField(
                                            unitEntry.id,
                                            "enrouteTime",
                                            combineResourceDateTimeFromParts(
                                              e.target.value,
                                              formatResourceTimePart(unitEntry.enrouteTime),
) || (e.target.value ? e.target.value + "T00:00:00" : "")
                                            )
                                        }
                                      />
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        placeholder="00:00:00"
                                        value={
                                          resourceTimeDraft?.key === `${unitEntry.id}:enrouteTime`
                                            ? resourceTimeDraft.value
                                            : timeInputText(unitEntry.enrouteTime)
                                        }
                                        onFocus={() =>
                                          setResourceTimeDraft({
                                            key: `${unitEntry.id}:enrouteTime`,
                                            value: timeInputText(unitEntry.enrouteTime),
                                          })
                                        }
                                        onChange={(e) =>
                                          setResourceTimeDraft((prev) =>
                                            prev?.key === `${unitEntry.id}:enrouteTime`
                                              ? { ...prev, value: e.target.value }
                                              : { key: `${unitEntry.id}:enrouteTime`, value: e.target.value },
                                          )
                                        }
                                        onBlur={() => {
                                          const raw =
                                            resourceTimeDraft?.key === `${unitEntry.id}:enrouteTime`
                                              ? resourceTimeDraft.value
                                              : timeInputText(unitEntry.enrouteTime);
                                          const v = parseTimeInput24h(raw);
                                          updateResourceUnitField(
                                            unitEntry.id,
                                            "enrouteTime",
                                            combineResourceDateTimeFromParts(
                                              formatResourceDatePart(unitEntry.enrouteTime) ||
                                                resourceFallbackDate,
                                              v,
                                            ) || unitEntry.enrouteTime,
                                          );
                                          setResourceTimeDraft(null);
                                        }}
                                      />
                                    </span>
                                    {enrouteTimeError ? (
                                      <small className="field-error">{enrouteTimeError}</small>
                                    ) : null}
                                  </label>
                                  ) : null}
                                  {unitShown("stagedTime") ? (
                                  <label className="neris-resource-datetime-label">
                                    <span className="neris-resource-datetime-header">
                                      Staged
                                      {unitRequiredMark("stagedTime", Boolean(unitEntry.stagedTime.trim()))}
                                      <button
                                        type="button"
                                        className="link-button neris-resource-time-clear"
                                        onClick={() => {
                                          updateResourceUnitField(unitEntry.id, "stagedTime", "");
                                          clearResourceUnitValidationErrors(unitEntry.id);
                                          setResourceTimeDraft(null);
                                          markNerisFormDirty();
                                        }}
                                      >
                                        Clear
                                      </button>
                                      <button
                                        type="button"
                                        className="link-button neris-resource-time-clear"
                                        onClick={() =>
                                          fillResourceDateWithToday(
                                            unitEntry.id,
                                            "stagedTime",
                                            unitEntry.stagedTime,
                                          )
                                        }
                                      >
                                        Today
                                      </button>
                                    </span>
                                    <span className="neris-resource-datetime-inputs">
                                      <input
                                        id={resourceUnitValidationErrorKey(unitEntry.id, "stagedTime")}
                                        type="date"
                                        value={formatResourceDatePart(unitEntry.stagedTime)}
                                        onChange={(e) =>
                                          updateResourceUnitField(
                                            unitEntry.id,
                                            "stagedTime",
                                            combineResourceDateTimeFromParts(
                                              e.target.value,
                                              formatResourceTimePart(unitEntry.stagedTime),
                                            ) || (e.target.value ? e.target.value + "T00:00:00" : "")
                                            )
                                          }
                                      />
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        placeholder="00:00:00"
                                        value={
                                          resourceTimeDraft?.key === `${unitEntry.id}:stagedTime`
                                            ? resourceTimeDraft.value
                                            : timeInputText(unitEntry.stagedTime)
                                        }
                                        onFocus={() =>
                                          setResourceTimeDraft({
                                            key: `${unitEntry.id}:stagedTime`,
                                            value: timeInputText(unitEntry.stagedTime),
                                          })
                                        }
                                        onChange={(e) =>
                                          setResourceTimeDraft((prev) =>
                                            prev?.key === `${unitEntry.id}:stagedTime`
                                              ? { ...prev, value: e.target.value }
                                              : { key: `${unitEntry.id}:stagedTime`, value: e.target.value },
                                          )
                                        }
                                        onBlur={() => {
                                          const raw =
                                            resourceTimeDraft?.key === `${unitEntry.id}:stagedTime`
                                              ? resourceTimeDraft.value
                                              : timeInputText(unitEntry.stagedTime);
                                          const v = parseTimeInput24h(raw);
                                          updateResourceUnitField(
                                            unitEntry.id,
                                            "stagedTime",
                                            combineResourceDateTimeFromParts(
                                              formatResourceDatePart(unitEntry.stagedTime) ||
                                                resourceFallbackDate,
                                              v,
                                            ) || unitEntry.stagedTime,
                                          );
                                          setResourceTimeDraft(null);
                                        }}
                                      />
                                    </span>
                                    {stagedTimeError ? (
                                      <small className="field-error">{stagedTimeError}</small>
                                    ) : null}
                                  </label>
                                  ) : null}
                                  {unitShown("onSceneTime") ? (
                                  <label className="neris-resource-datetime-label">
                                    <span className="neris-resource-datetime-header">
                                      On Scene
                                      {unitRequiredMark("onSceneTime", Boolean(unitEntry.onSceneTime.trim()))}
                                      <button
                                        type="button"
                                        className="link-button neris-resource-time-clear"
                                        onClick={() => {
                                          updateResourceUnitField(unitEntry.id, "onSceneTime", "");
                                          clearResourceUnitValidationErrors(unitEntry.id);
                                          setResourceTimeDraft(null);
                                          markNerisFormDirty();
                                        }}
                                      >
                                        Clear
                                      </button>
                                      <button
                                        type="button"
                                        className="link-button neris-resource-time-clear"
                                        onClick={() =>
                                          fillResourceDateWithToday(
                                            unitEntry.id,
                                            "onSceneTime",
                                            unitEntry.onSceneTime,
                                          )
                                        }
                                      >
                                        Today
                                      </button>
                                    </span>
                                    <span className="neris-resource-datetime-inputs">
                                      <input
                                        id={resourceUnitValidationErrorKey(unitEntry.id, "onSceneTime")}
                                        type="date"
                                        value={formatResourceDatePart(unitEntry.onSceneTime)}
                                        onChange={(e) =>
                                          updateResourceUnitField(
                                            unitEntry.id,
                                            "onSceneTime",
                                            combineResourceDateTimeFromParts(
                                              e.target.value,
                                              formatResourceTimePart(unitEntry.onSceneTime),
) || (e.target.value ? e.target.value + "T00:00:00" : "")
                                            )
                                        }
                                      />
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        placeholder="00:00:00"
                                        value={
                                          resourceTimeDraft?.key === `${unitEntry.id}:onSceneTime`
                                            ? resourceTimeDraft.value
                                            : timeInputText(unitEntry.onSceneTime)
                                        }
                                        onFocus={() =>
                                          setResourceTimeDraft({
                                            key: `${unitEntry.id}:onSceneTime`,
                                            value: timeInputText(unitEntry.onSceneTime),
                                          })
                                        }
                                        onChange={(e) =>
                                          setResourceTimeDraft((prev) =>
                                            prev?.key === `${unitEntry.id}:onSceneTime`
                                              ? { ...prev, value: e.target.value }
                                              : { key: `${unitEntry.id}:onSceneTime`, value: e.target.value },
                                          )
                                        }
                                        onBlur={() => {
                                          const raw =
                                            resourceTimeDraft?.key === `${unitEntry.id}:onSceneTime`
                                              ? resourceTimeDraft.value
                                              : timeInputText(unitEntry.onSceneTime);
                                          const v = parseTimeInput24h(raw);
                                          updateResourceUnitField(
                                            unitEntry.id,
                                            "onSceneTime",
                                            combineResourceDateTimeFromParts(
                                              formatResourceDatePart(unitEntry.onSceneTime) ||
                                                resourceFallbackDate,
                                              v,
                                            ) || unitEntry.onSceneTime,
                                          );
                                          setResourceTimeDraft(null);
                                        }}
                                      />
                                    </span>
                                    {onSceneTimeError ? (
                                      <small className="field-error">{onSceneTimeError}</small>
                                    ) : null}
                                  </label>
                                  ) : null}
                                  {unitShown("returningTime") ? (
                                  <label className="neris-resource-datetime-label">
                                    <span className="neris-resource-datetime-header">
                                      Return/Avail
                                      {unitRequiredMark("returningTime", Boolean(unitEntry.returningTime.trim()))}
                                      <button
                                        type="button"
                                        className="link-button neris-resource-time-clear"
                                        onClick={() => {
                                          updateResourceUnitField(unitEntry.id, "returningTime", "");
                                          clearResourceUnitValidationErrors(unitEntry.id);
                                          setResourceTimeDraft(null);
                                          markNerisFormDirty();
                                        }}
                                      >
                                        Clear
                                      </button>
                                      <button
                                        type="button"
                                        className="link-button neris-resource-time-clear"
                                        onClick={() =>
                                          fillResourceDateWithToday(
                                            unitEntry.id,
                                            "returningTime",
                                            unitEntry.returningTime,
                                          )
                                        }
                                      >
                                        Today
                                      </button>
                                    </span>
                                    <span className="neris-resource-datetime-inputs">
                                      <input
                                        id={resourceUnitValidationErrorKey(unitEntry.id, "returningTime")}
                                        type="date"
                                        value={formatResourceDatePart(unitEntry.returningTime)}
                                        onChange={(e) =>
                                          updateResourceUnitField(
                                            unitEntry.id,
                                            "returningTime",
                                            combineResourceDateTimeFromParts(
                                              e.target.value,
                                              formatResourceTimePart(unitEntry.returningTime),
                                            ) || (e.target.value ? e.target.value + "T00:00:00" : ""),
                                          )
                                        }
                                      />
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        placeholder="00:00:00"
                                        value={
                                          resourceTimeDraft?.key === `${unitEntry.id}:returningTime`
                                            ? resourceTimeDraft.value
                                            : timeInputText(unitEntry.returningTime)
                                        }
                                        onFocus={() =>
                                          setResourceTimeDraft({
                                            key: `${unitEntry.id}:returningTime`,
                                            value: timeInputText(unitEntry.returningTime),
                                          })
                                        }
                                        onChange={(e) =>
                                          setResourceTimeDraft((prev) =>
                                            prev?.key === `${unitEntry.id}:returningTime`
                                              ? { ...prev, value: e.target.value }
                                              : { key: `${unitEntry.id}:returningTime`, value: e.target.value },
                                          )
                                        }
                                        onBlur={() => {
                                          const raw =
                                            resourceTimeDraft?.key === `${unitEntry.id}:returningTime`
                                              ? resourceTimeDraft.value
                                              : timeInputText(unitEntry.returningTime);
                                          const v = parseTimeInput24h(raw);
                                          updateResourceUnitField(
                                            unitEntry.id,
                                            "returningTime",
                                            combineResourceDateTimeFromParts(
                                              formatResourceDatePart(unitEntry.returningTime) ||
                                                resourceFallbackDate,
                                              v,
                                            ) || unitEntry.returningTime,
                                          );
                                          setResourceTimeDraft(null);
                                        }}
                                      />
                                    </span>
                                    {returningTimeError ? (
                                      <small className="field-error">{returningTimeError}</small>
                                    ) : null}
                                  </label>
                                  ) : null}
                                  {unitShown("canceledTime") ? (
                                  <label className="neris-resource-datetime-label">
                                    <span className="neris-resource-datetime-header">
                                      Canceled
                                      {unitRequiredMark("canceledTime", Boolean(unitEntry.canceledTime.trim()))}
                                      <button
                                        type="button"
                                        className="link-button neris-resource-time-clear"
                                        onClick={() => {
                                          updateResourceUnitField(unitEntry.id, "canceledTime", "");
                                          clearResourceUnitValidationErrors(unitEntry.id);
                                          setResourceTimeDraft(null);
                                          markNerisFormDirty();
                                        }}
                                      >
                                        Clear
                                      </button>
                                      <button
                                        type="button"
                                        className="link-button neris-resource-time-clear"
                                        onClick={() =>
                                          fillResourceDateWithToday(
                                            unitEntry.id,
                                            "canceledTime",
                                            unitEntry.canceledTime,
                                          )
                                        }
                                      >
                                        Today
                                      </button>
                                    </span>
                                    <span className="neris-resource-datetime-inputs">
                                      <input
                                        id={resourceUnitValidationErrorKey(unitEntry.id, "canceledTime")}
                                        type="date"
                                        value={formatResourceDatePart(unitEntry.canceledTime)}
                                        onChange={(e) =>
                                          updateResourceUnitField(
                                            unitEntry.id,
                                            "canceledTime",
                                            combineResourceDateTimeFromParts(
                                              e.target.value,
                                              formatResourceTimePart(unitEntry.canceledTime),
) || (e.target.value ? e.target.value + "T00:00:00" : "")
                                            )
                                        }
                                      />
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        placeholder="00:00:00"
                                        value={
                                          resourceTimeDraft?.key === `${unitEntry.id}:canceledTime`
                                            ? resourceTimeDraft.value
                                            : timeInputText(unitEntry.canceledTime)
                                        }
                                        onFocus={() =>
                                          setResourceTimeDraft({
                                            key: `${unitEntry.id}:canceledTime`,
                                            value: timeInputText(unitEntry.canceledTime),
                                          })
                                        }
                                        onChange={(e) =>
                                          setResourceTimeDraft((prev) =>
                                            prev?.key === `${unitEntry.id}:canceledTime`
                                              ? { ...prev, value: e.target.value }
                                              : { key: `${unitEntry.id}:canceledTime`, value: e.target.value },
                                          )
                                        }
                                        onBlur={() => {
                                          const raw =
                                            resourceTimeDraft?.key === `${unitEntry.id}:canceledTime`
                                              ? resourceTimeDraft.value
                                              : timeInputText(unitEntry.canceledTime);
                                          const v = parseTimeInput24h(raw);
                                          updateResourceUnitField(
                                            unitEntry.id,
                                            "canceledTime",
                                            combineResourceDateTimeFromParts(
                                              formatResourceDatePart(unitEntry.canceledTime) ||
                                                resourceFallbackDate,
                                              v,
                                            ) || unitEntry.canceledTime,
                                          );
                                          setResourceTimeDraft(null);
                                        }}
                                      />
                                    </span>
                                    {canceledTimeError ? (
                                      <small className="field-error">{canceledTimeError}</small>
                                    ) : null}
                                  </label>
                                  ) : null}
                                  {unitShown("clearTime") ? (
                                  <label className="neris-resource-datetime-label">
                                    <span className="neris-resource-datetime-header">
                                      Clear
                                      {unitRequiredMark("clearTime", Boolean(unitEntry.clearTime.trim()))}
                                      <button
                                        type="button"
                                        className="link-button neris-resource-time-clear"
                                        onClick={() => {
                                          updateResourceUnitField(unitEntry.id, "clearTime", "");
                                          clearResourceUnitValidationErrors(unitEntry.id);
                                          setResourceTimeDraft(null);
                                          markNerisFormDirty();
                                        }}
                                      >
                                        Clear
                                      </button>
                                      <button
                                        type="button"
                                        className="link-button neris-resource-time-clear"
                                        onClick={() =>
                                          fillResourceDateWithToday(
                                            unitEntry.id,
                                            "clearTime",
                                            unitEntry.clearTime,
                                          )
                                        }
                                      >
                                        Today
                                      </button>
                                    </span>
                                    <span className="neris-resource-datetime-inputs">
                                      <input
                                        id={resourceUnitValidationErrorKey(unitEntry.id, "clearTime")}
                                        type="date"
                                        value={formatResourceDatePart(unitEntry.clearTime)}
                                        onChange={(e) =>
                                          updateResourceUnitField(
                                            unitEntry.id,
                                            "clearTime",
                                            combineResourceDateTimeFromParts(
                                              e.target.value,
                                              formatResourceTimePart(unitEntry.clearTime),
) || (e.target.value ? e.target.value + "T00:00:00" : "")
                                            )
                                        }
                                      />
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        placeholder="00:00:00"
                                        value={
                                          resourceTimeDraft?.key === `${unitEntry.id}:clearTime`
                                            ? resourceTimeDraft.value
                                            : timeInputText(unitEntry.clearTime)
                                        }
                                        onFocus={() =>
                                          setResourceTimeDraft({
                                            key: `${unitEntry.id}:clearTime`,
                                            value: timeInputText(unitEntry.clearTime),
                                          })
                                        }
                                        onChange={(e) =>
                                          setResourceTimeDraft((prev) =>
                                            prev?.key === `${unitEntry.id}:clearTime`
                                              ? { ...prev, value: e.target.value }
                                              : { key: `${unitEntry.id}:clearTime`, value: e.target.value },
                                          )
                                        }
                                        onBlur={() => {
                                          const raw =
                                            resourceTimeDraft?.key === `${unitEntry.id}:clearTime`
                                              ? resourceTimeDraft.value
                                              : timeInputText(unitEntry.clearTime);
                                          const v = parseTimeInput24h(raw);
                                          updateResourceUnitField(
                                            unitEntry.id,
                                            "clearTime",
                                            combineResourceDateTimeFromParts(
                                              formatResourceDatePart(unitEntry.clearTime) ||
                                                resourceFallbackDate,
                                              v,
                                            ) || unitEntry.clearTime,
                                          );
                                          setResourceTimeDraft(null);
                                        }}
                                      />
                                    </span>
                                    {clearTimeError ? (
                                      <small className="field-error">{clearTimeError}</small>
                                    ) : null}
                                  </label>
                                  ) : null}
                                </div>
                                <button
                                  type="button"
                                  className={`neris-resource-canceled-enroute-button${
                                    unitEntry.isCanceledEnroute ? " active" : ""
                                  }`}
                                  aria-pressed={unitEntry.isCanceledEnroute}
                                  onClick={() => toggleResourceCanceledEnroute(unitEntry.id)}
                                >
                                  Dispatched and canceled en route
                                </button>
                                <button
                                  type="button"
                                  className="secondary-button compact-button"
                                  onClick={() => populateResourceTimesFromDispatch(unitEntry.id)}
                                >
                                  Populate Date
                                </button>
                              </div>
                            ) : null}

                            {unitShown("personnel") ? (
                            <section className="neris-resource-personnel-panel">
                              <div className="neris-resource-personnel-header-row">
                                <h4>
                                  Personnel
                                  {unitRequiredMark("personnel", countSelectedPersonnel(unitEntry.personnel) > 0)}
                                </h4>
                                <span className="neris-resource-personnel-header-actions">
                                  <button
                                    type="button"
                                    className="link-button"
                                    disabled={schedulePopulateState[unitEntry.id]?.busy}
                                    onClick={() => void populateResourcePersonnelFromSchedule(unitEntry.id)}
                                  >
                                    {schedulePopulateState[unitEntry.id]?.busy
                                      ? "Reading schedule..."
                                      : "Populate from schedule"}
                                  </button>
                                  <button
                                    type="button"
                                    id={resourceUnitValidationErrorKey(unitEntry.id, "personnel")}
                                    className="link-button"
                                    onClick={() => openResourcePersonnelModal(unitEntry.id)}
                                  >
                                    Add Personnel
                                  </button>
                                </span>
                              </div>
                              {schedulePopulateState[unitEntry.id]?.message ? (
                                <small className="field-hint">
                                  {schedulePopulateState[unitEntry.id]?.message}
                                </small>
                              ) : null}
                              <div className="neris-resource-personnel-table-head">
                                <span>Name</span>
                              </div>
                              {selectedPersonnelOptions.length ? (
                                <ul className="neris-resource-personnel-list">
                                  {selectedPersonnelOptions.map((option) => (
                                    <li key={`${unitEntry.id}-personnel-${option.value}`}>
                                      <span>{option.label}</span>
                                      <div className="neris-resource-personnel-row-actions">
                                        <button
                                          type="button"
                                          className="icon-button"
                                          aria-label={`Edit ${option.label} assignment`}
                                        >
                                          <Pencil size={13} />
                                        </button>
                                        <button
                                          type="button"
                                          className="icon-button"
                                          aria-label={`Remove ${option.label} from this unit`}
                                          onClick={() =>
                                            removeResourcePersonnel(unitEntry.id, option.value)
                                          }
                                        >
                                          <Trash2 size={13} />
                                        </button>
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <div className="neris-resource-personnel-empty">
                                  <Users size={24} className="neris-resource-personnel-empty-icon" />
                                  <p>No personnel assigned to this unit.</p>
                                  <small>Add personnel using the Add Personnel link above.</small>
                                </div>
                              )}
                              {personnelError ? (
                                <small className="field-error neris-resource-personnel-error">
                                  {personnelError}
                                </small>
                              ) : null}
                            </section>
                            ) : null}

                            {unitShown("unitNarrative") || unitShown("reportWriter") ? (
                            <section className="neris-unit-narrative-section">
                              <button
                                type="button"
                                className="neris-unit-narrative-toggle"
                                aria-expanded={Boolean(openUnitNarrativeIds[unitEntry.id])}
                                onClick={() =>
                                  setOpenUnitNarrativeIds((previous) => ({
                                    ...previous,
                                    [unitEntry.id]: !previous[unitEntry.id],
                                  }))
                                }
                              >
                                {openUnitNarrativeIds[unitEntry.id] ? (
                                  <ChevronDown size={16} aria-hidden="true" />
                                ) : (
                                  <ChevronRight size={16} aria-hidden="true" />
                                )}
                                Unit Narrative
                                {unitRequiredMark("unitNarrative", Boolean(unitEntry.unitNarrative.trim()))}
                                {unitEntry.unitNarrative.trim() || unitEntry.reportWriter.trim()
                                  ? " · filled"
                                  : ""}
                              </button>
                              {openUnitNarrativeIds[unitEntry.id] ? (
                                <div className="neris-unit-narrative-body">
                                  {unitShown("unitNarrative") ? (
                                  <div className="neris-resource-unit-narrative">
                                    <textarea
                                      id={resourceUnitValidationErrorKey(unitEntry.id, "unitNarrative")}
                                      rows={6}
                                      value={unitEntry.unitNarrative}
                                      placeholder="Insert text here..."
                                      onChange={(event) =>
                                        updateResourceUnitField(
                                          unitEntry.id,
                                          "unitNarrative",
                                          event.target.value,
                                        )
                                      }
                                    />
                                    {unitNarrativeError ? (
                                      <small className="field-error">{unitNarrativeError}</small>
                                    ) : null}
                                  </div>
                                  ) : null}
                                  {unitShown("reportWriter") ? (
                                  <div className="neris-resource-field">
                                    <label>
                                      Unit Report Writer
                                      {unitRequiredMark("reportWriter", Boolean(unitEntry.reportWriter.trim()))}
                                    </label>
                                    <NerisFlatSingleOptionSelect
                                      inputId={resourceUnitValidationErrorKey(unitEntry.id, "reportWriter")}
                                      value={unitEntry.reportWriter}
                                      options={reportWriterOptions}
                                      onChange={(nextValue) =>
                                        updateResourceUnitField(
                                          unitEntry.id,
                                          "reportWriter",
                                          nextValue,
                                        )
                                      }
                                      placeholder="Select report writer"
                                      searchPlaceholder="Search personnel..."
                                      allowClear
                                    />
                                    {reportWriterError ? (
                                      <small className="field-error">{reportWriterError}</small>
                                    ) : null}
                                  </div>
                                  ) : null}
                                </div>
                              ) : null}
                            </section>
                            ) : null}

                            <div className="neris-resource-footer-actions">
                              <button
                                type="button"
                                className="primary-button compact-button neris-resource-complete-collapse-button"
                                onClick={() => completeAndCollapseResourceUnit(unitEntry.id)}
                              >
                                Complete and Collapse
                              </button>
                              <button
                                type="button"
                                className="primary-button compact-button"
                                onClick={() => collapseResourceUnit(unitEntry.id)}
                              >
                                Collapse
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </article>
                    );
                  })
                ) : (
                  <div className="neris-resource-empty-state">
                    No responding units are available for this incident yet.
                  </div>
                )}
              </section>
            ) : null}
            {currentSection.id === "resources" && !editFieldsMode && activeResourcePersonnelUnit ? (
              <div
                className="neris-resource-personnel-modal-backdrop"
                role="dialog"
                aria-modal="true"
                onClick={(event) => {
                  if (event.target === event.currentTarget) {
                    closeResourcePersonnelModal();
                  }
                }}
              >
                <section
                  className="panel neris-resource-personnel-modal"
                  onWheel={(event) => event.stopPropagation()}
                >
                  <div className="neris-resource-personnel-modal-header">
                    <h3>
                      Add Personnel
                      {activeResourcePersonnelUnit.unitId
                        ? ` - ${activeResourcePersonnelUnit.unitId}`
                        : ""}
                    </h3>
                    <button
                      type="button"
                      className="secondary-button compact-button"
                      onClick={closeResourcePersonnelModal}
                    >
                      Close
                    </button>
                  </div>
                  <NerisFlatMultiOptionSelect
                    inputId={`resource-personnel-modal-${activeResourcePersonnelUnit.id}`}
                    value={activeResourcePersonnelUnit.personnel}
                    options={effectivePersonnelOptions}
                    onChange={(nextValue) =>
                      updateResourceUnitField(activeResourcePersonnelUnit.id, "personnel", nextValue)
                    }
                    placeholder="Select personnel"
                    searchPlaceholder="Search personnel..."
                    isOptionDisabled={(optionValue) =>
                      personnelAssignedToOtherUnits.has(optionValue)
                    }
                  />
                  <small className="field-hint">
                    Select one or more personnel. Click outside this dialog to close.
                  </small>
                </section>
              </div>
            ) : null}
            {currentSection.id === "personOwner" && editFieldsMode ? (
              <section className="ems-ehr-group" id={nerisGroupDomId("personOwner")}>
                <h3 className="ems-ehr-group-title">
                  <User size={16} aria-hidden="true" /> Person/Owner
                </h3>
                <div className="ems-ehr-group-body">
                  <NerisEditFieldsList
                    fields={getNerisFieldsForSection("personOwner")}
                    layout={fieldLayout}
                    customPlacements={[]}
                    onEditBuiltIn={setEditingBuiltInField}
                    onEditCustom={setEditingCustomField}
                    onAdd={() => undefined}
                    canAdd={false}
                  />
                </div>
              </section>
            ) : null}
            {currentSection.id === "personOwner" && !editFieldsMode ? (
              <div className="neris-person-owner-module">
                <div className="neris-ehr-person-owner-grid">
                  <section className="ems-ehr-group" id={nerisGroupDomId("personOwner-person")}>
                    <h3 className="ems-ehr-group-title">
                      <User size={16} aria-hidden="true" /> Person
                    </h3>
                    <div className="ems-ehr-group-body">
                    <div className="neris-person-add-row">
                      <button
                        type="button"
                        id="neris-person-add"
                        className="primary-button compact-button"
                        onClick={openAddPersonModal}
                      >
                        Add Person
                      </button>
                      <button
                        type="button"
                        className="secondary-button compact-button"
                        onClick={() => setPropertyContactPickerOpen(true)}
                      >
                        Add from Properties
                      </button>
                    </div>
                    {propertyContactPickerOpen ? (
                      <NerisPropertyContactPicker
                        address={
                          (formValues.incident_location_address ?? "").trim() ||
                          (formValues.dispatch_location_address ?? "").trim() ||
                          (detail?.address ?? "").trim()
                        }
                        affiliationOptions={personAffiliationOptions}
                        onCancel={() => setPropertyContactPickerOpen(false)}
                        onPick={(person) => {
                          setPropertyContactPickerOpen(false);
                          resetPersonOwnerAddPersonDraft();
                          setPersonOwnerAddPersonDraft(person);
                          setPersonOwnerAddPersonModalOpen(true);
                        }}
                      />
                    ) : null}

                    <div style={{ height: "0.7rem" }} />
                    {personOwnerPersons.length ? (
                      <div style={{ display: "grid", gap: "0.55rem" }}>
                        {personOwnerPersons.map((p, idx) => (
                          <div key={`${p.firstName}-${p.lastName}-${idx}`} className="panel">
                            <div style={{ display: "flex", justifyContent: "space-between", gap: "0.8rem" }}>
                              <div style={{ display: "flex", flexDirection: "column", gap: "0.2rem" }}>
                                <strong style={{ fontSize: "0.9rem" }}>
                                  {(p.firstName + " " + p.lastName).trim() || "Unnamed person"}
                                </strong>
                                {p.affiliation.trim() ? (
                                  <span
                                    style={{
                                      color: "#475569",
                                      fontSize: "0.54rem",
                                      fontStyle: "italic",
                                      lineHeight: 1.25,
                                    }}
                                  >
                                    {p.affiliation.trim()}
                                  </span>
                                ) : null}
                              </div>
                              <div style={{ display: "inline-flex", gap: "0.35rem", alignItems: "flex-start" }}>
                                <button
                                  type="button"
                                  className="secondary-button compact-button"
                                  onClick={() => openEditPersonModal(idx)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="secondary-button compact-button"
                                  onClick={() => {
                                    const nextPersons = personOwnerPersons.filter((_, i) => i !== idx);
                                    stampSavedAt(
                                      "manual",
                                      reportStatus,
                                      undefined,
                                      buildPersonOwnerFormOverrides(nextPersons, personOwnerOwners),
                                    );
                                    if (personOwnerEditIndex === idx) {
                                      resetPersonOwnerAddPersonDraft();
                                      setPersonOwnerAddPersonModalOpen(false);
                                    }
                                  }}
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="neris-section-placeholder">
                        <p>No people added yet.</p>
                      </div>
                    )}
                    </div>
                  </section>

                </div>
                {personOwnerAddPersonModalOpen ? (
                  <div
                    className="neris-resource-personnel-modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    onClick={(event) => {
                      if (event.target === event.currentTarget) {
                        resetPersonOwnerAddPersonDraft();
                        setPersonOwnerAddPersonModalOpen(false);
                      }
                    }}
                  >
                    <section
                      className="panel neris-resource-personnel-modal"
                      onWheel={(event) => event.stopPropagation()}
                    >
                      <div className="neris-resource-personnel-modal-header">
                        <h3>{personOwnerEditIndex === null ? "Add Person" : "Edit Person"}</h3>
                        <div className="neris-form-actions">
                          <button
                            type="button"
                            className="secondary-button compact-button"
                            onClick={() => {
                              resetPersonOwnerAddPersonDraft();
                              setPersonOwnerAddPersonModalOpen(false);
                            }}
                          >
                            Close
                          </button>
                          <button
                            type="button"
                            className="primary-button compact-button"
                            onClick={savePersonOwnerDraft}
                          >
                            Save
                          </button>
                        </div>
                      </div>

                      <div className="settings-form">
                        <label>First Name</label>
                        <input
                          type="text"
                          value={personOwnerAddPersonDraft.firstName}
                          onChange={(e) => {
                            setPersonOwnerAddPersonDraft((prev) => ({
                              ...prev,
                              firstName: e.target.value,
                            }));
                          }}
                        />

                        <label>Last Name</label>
                        <input
                          type="text"
                          value={personOwnerAddPersonDraft.lastName}
                          onChange={(e) => {
                            setPersonOwnerAddPersonDraft((prev) => ({
                              ...prev,
                              lastName: e.target.value,
                            }));
                          }}
                        />

                        <label>Business Name</label>
                        <input
                          type="text"
                          value={personOwnerAddPersonDraft.businessName}
                          onChange={(e) => {
                            setPersonOwnerAddPersonDraft((prev) => ({
                              ...prev,
                              businessName: e.target.value,
                            }));
                          }}
                        />

                        <label>Phone</label>
                        <input
                          type="text"
                          value={personOwnerAddPersonDraft.phone}
                          onChange={(e) => {
                            setPersonOwnerAddPersonDraft((prev) => ({
                              ...prev,
                              phone: e.target.value,
                            }));
                          }}
                        />

                        <label>Affiliation</label>
                        <select
                          value={personOwnerAddPersonDraft.affiliation}
                          onChange={(e) => {
                            setPersonOwnerAddPersonDraft((prev) => ({
                              ...prev,
                              affiliation: e.target.value,
                            }));
                          }}
                        >
                          <option value="">Select affiliation</option>
                          {personAffiliationOptions.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                          {personOwnerAddPersonDraft.affiliation &&
                          !personAffiliationOptions.includes(personOwnerAddPersonDraft.affiliation) ? (
                            <option value={personOwnerAddPersonDraft.affiliation}>
                              {personOwnerAddPersonDraft.affiliation}
                            </option>
                          ) : null}
                        </select>

                        <div className="state-edit-row">
                          <label>Address</label>
                          <button
                            type="button"
                            className="link-button"
                            onClick={() => {
                              void fillPersonAddressSameAsIncident();
                            }}
                          >
                            Same as Incident
                          </button>
                        </div>

                        <label>Street or Highway Name</label>
                        <input
                          type="text"
                          value={personOwnerAddPersonDraft.address.streetHighwayName}
                          onChange={(e) => {
                            const v = e.target.value;
                            setPersonOwnerAddPersonDraft((prev) => ({
                              ...prev,
                              address: { ...prev.address, streetHighwayName: v },
                            }));
                          }}
                        />

                        <label>Post Office Box</label>
                        <input
                          type="text"
                          value={personOwnerAddPersonDraft.address.poBox}
                          onChange={(e) => {
                            const v = e.target.value;
                            setPersonOwnerAddPersonDraft((prev) => ({
                              ...prev,
                              address: { ...prev.address, poBox: v },
                            }));
                          }}
                        />

                        <label>Apartment Number</label>
                        <input
                          type="text"
                          value={personOwnerAddPersonDraft.address.apartmentNumber}
                          onChange={(e) => {
                            const v = e.target.value;
                            setPersonOwnerAddPersonDraft((prev) => ({
                              ...prev,
                              address: { ...prev.address, apartmentNumber: v },
                            }));
                          }}
                        />

                        <label>City</label>
                        <input
                          type="text"
                          value={personOwnerAddPersonDraft.address.city}
                          onChange={(e) => {
                            const v = e.target.value;
                            setPersonOwnerAddPersonDraft((prev) => ({
                              ...prev,
                              address: { ...prev.address, city: v },
                            }));
                          }}
                        />

                        <label>State</label>
                        <input
                          type="text"
                          value={personOwnerAddPersonDraft.address.state}
                          onChange={(e) => {
                            const v = e.target.value;
                            setPersonOwnerAddPersonDraft((prev) => ({
                              ...prev,
                              address: { ...prev.address, state: v },
                            }));
                          }}
                          placeholder="e.g. IL"
                        />

                        <label>Zip Code</label>
                        <input
                          type="text"
                          value={personOwnerAddPersonDraft.address.zipCode}
                          onChange={(e) => {
                            const v = e.target.value;
                            setPersonOwnerAddPersonDraft((prev) => ({
                              ...prev,
                              address: { ...prev.address, zipCode: v },
                            }));
                          }}
                          placeholder="e.g. 62704"
                        />

                        <div className="neris-form-actions" style={{ justifyContent: "space-between" }}>
                          <button
                            type="button"
                            className="secondary-button compact-button"
                            onClick={() => {
                              resetPersonOwnerAddPersonDraft();
                              setPersonOwnerAddPersonModalOpen(false);
                            }}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            className="primary-button compact-button"
                            onClick={savePersonOwnerDraft}
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    </section>
                  </div>
                ) : null}
              </div>
            ) : null}
            {currentSection.id === "fireRecoveryBilling" ? (
              <div id={nerisGroupDomId("fireRecoveryBilling")}>
                <FireRecoveryBillingSection
                  rawJson={formValues.fire_recovery_billing_json ?? ""}
                  readOnly={reportStatus === "In Review" || reportStatus === "Exported"}
                  persons={personOwnerPersons.map(
                    (person): CopyContact => ({
                      firstName: person.firstName,
                      lastName: person.lastName,
                      phone: person.phone,
                      street: person.address.streetHighwayName,
                      city: person.address.city,
                      state: person.address.state,
                      zip: person.address.zipCode,
                    }),
                  )}
                  owners={personOwnerOwners.map(
                    (owner): CopyContact => ({
                      firstName: owner.firstName,
                      lastName: owner.lastName,
                      phone: owner.phone,
                      street: owner.address.streetHighwayName,
                      city: owner.address.city,
                      state: owner.address.state,
                      zip: owner.address.zipCode,
                    }),
                  )}
                  onChange={(json) => updateFieldValue("fire_recovery_billing_json", json)}
                  requirementSettings={fireRecoveryRequirementSettings}
                />
              </div>
            ) : null}
            {currentSection.id !== "admin" &&
            currentSection.id !== "personOwner" &&
            currentSection.id !== "fireRecoveryBilling" &&
            currentSection.id !== "riskReduction"
              ? visibleGroups
                  .filter((group) => group.kind === "fields")
                  .map((group, groupIndex) => {
                    const GroupIcon =
                      GROUP_ICONS[group.id] ??
                      SECTION_ICONS[currentSection.id] ??
                      FileText;
                    const includeOrphans = group.id === firstFieldsGroupId || groupIndex === 0;
                    const groupCustomPlacements = placementsForNerisGroup(
                      customFieldDefinitions,
                      currentSection.id,
                      group.id,
                      { includeSectionOrphans: includeOrphans },
                    );
                    return (
                      <section
                        key={group.id}
                        id={nerisGroupDomId(group.id)}
                        className="ems-ehr-group"
                      >
                        <h3 className="ems-ehr-group-title">
                          <GroupIcon size={16} aria-hidden="true" /> {group.label}
                        </h3>
                        <div className="ems-ehr-group-body">
                          {editFieldsMode ? (
                            <NerisEditFieldsList
                              fields={allFieldsByGroup.get(group.id) ?? []}
                              layout={fieldLayout}
                              customPlacements={groupCustomPlacements}
                              onEditBuiltIn={setEditingBuiltInField}
                              onEditCustom={setEditingCustomField}
                              onAdd={() => setAddingToGroupId(group.id)}
                              canAdd={canManageFields}
                            />
                          ) : (
                            <>
                              <div
                                className={`settings-form neris-field-grid${
                                  currentSection.id === "incidentTimes" ? " neris-field-grid-thirds" : ""
                                }`}
                              >
                                {(fieldsByGroup.get(group.id) ?? []).flatMap(renderSectionFieldNodes)}
                              </div>
                              <NerisCustomFieldsCard
                                incidentId={callNumber}
                                sectionId={currentSection.id}
                                groupId={group.id}
                                canEdit={canEdit && permissionGrants?.["reports.edit"] !== false}
                                definitions={customFieldDefinitions}
                              />
                              {includeOrphans ? (
                                <NerisCustomFieldsCard
                                  incidentId={callNumber}
                                  sectionId={currentSection.id}
                                  groupId=""
                                  canEdit={canEdit && permissionGrants?.["reports.edit"] !== false}
                                  definitions={customFieldDefinitions}
                                />
                              ) : null}
                            </>
                      )}
                        </div>
                      </section>
                    );
                  })
              : null}
            {currentSection.id === "personOwner" ||
            currentSection.id === "riskReduction" ||
            currentSection.id === "fireRecoveryBilling" ? (
              <section className="ems-ehr-group" id={nerisGroupDomId(`${currentSection.id}-department`)}>
                <h3 className="ems-ehr-group-title">
                  <SlidersHorizontal size={16} aria-hidden="true" /> Department fields
                </h3>
                <div className="ems-ehr-group-body">
                  {editFieldsMode ? (
                    <NerisEditFieldsList
                      fields={[]}
                      layout={fieldLayout}
                      customPlacements={placementsForNerisGroup(
                        customFieldDefinitions,
                        currentSection.id,
                        currentSection.id,
                        { includeSectionOrphans: true },
                      )}
                      onEditBuiltIn={setEditingBuiltInField}
                      onEditCustom={setEditingCustomField}
                      onAdd={() => setAddingToGroupId(currentSection.id)}
                      canAdd={canManageFields}
                    />
                  ) : (
                    <>
                      <NerisCustomFieldsCard
                        incidentId={callNumber}
                        sectionId={currentSection.id}
                        groupId={currentSection.id}
                        canEdit={canEdit && permissionGrants?.["reports.edit"] !== false}
                        definitions={customFieldDefinitions}
                      />
                      <NerisCustomFieldsCard
                        incidentId={callNumber}
                        sectionId={currentSection.id}
                        groupId=""
                        canEdit={canEdit && permissionGrants?.["reports.edit"] !== false}
                        definitions={customFieldDefinitions}
                      />
                    </>
                  )}
                </div>
              </section>
            ) : null}
          </div>

          <div className="ems-ehr-pager neris-form-actions">
            <button
              type="button"
              className="secondary-button compact-button"
              onClick={goToPreviousSection}
              disabled={sectionIndex <= 0}
            >
              <ChevronLeft size={16} aria-hidden="true" />
              {visibleNerisSections[sectionIndex - 1]?.label ?? "Previous"}
            </button>
            <button
              type="button"
              className="primary-button compact-button"
              onClick={goToNextSection}
              disabled={!hasNextSection}
            >
              {visibleNerisSections[sectionIndex + 1]?.label ?? "Next"}
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </article>
        </main>
      </div>

      {narrativeBuilderModalOpen ? (
        <div
          className="neris-narrative-builder-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="neris-narrative-builder-modal-title"
        >
          <div className="neris-narrative-builder-modal panel">
            <h2 id="neris-narrative-builder-modal-title">Use Narrative Builder</h2>
            <button
              type="button"
              className="neris-narrative-builder-close"
              aria-label="Close"
              onClick={() => {
                setNarrativeBuilderModalOpen(false);
                setNarrativeBuilderSelectedId(null);
                setNarrativeBuilderUserValues([]);
                setNarrativeBuilderQuestionAnswers([]);
              }}
            >
              Close
            </button>
            {!narrativeBuilderSelectedId ? (
              <>
                <p>Choose a template to insert into the narrative field.</p>
                <ul className="neris-narrative-builder-template-list">
                  {narrativeTemplates.map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        className="neris-narrative-builder-template-btn"
                        onClick={() => {
                          setNarrativeBuilderSelectedId(t.id);
                          const userCount = t.segments.filter(
                            (s) => s.type === "userFillable",
                          ).length;
                          setNarrativeBuilderUserValues(Array(userCount).fill(""));
                          const questionSegments = t.segments.filter(
                            (s) => s.type === "question",
                          ) as Array<{
                            type: "question";
                            questionText: string;
                            rows: Array<{ answer: string; response: string }>;
                          }>;
                          const questionAnswers = questionSegments.map(
                            (seg) => seg.rows[0]?.answer ?? "",
                          );
                          setNarrativeBuilderQuestionAnswers(questionAnswers);
                        }}
                      >
                        {t.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (() => {
              const selected = narrativeTemplates.find(
                (t) => t.id === narrativeBuilderSelectedId,
              );
              if (!selected) return null;
              let userIndex = 0;
              let questionIndex = 0;
              return (
                <>
                  <p>
                    <strong>Template:</strong> {selected.name}
                  </p>
                  <div className="neris-narrative-builder-preview">
                    {selected.segments.map((seg, idx) => (
                      <Fragment key={idx}>
                        {idx > 0 ? " " : null}
                        {seg.type === "fillable" ? <span>{seg.text}</span> : null}
                        {seg.type === "neris" ? (
                          <span>
                            {(() => {
                              const narrativeValues = narrativeFormValues();
                              const resourceValue = formatNarrativeResourceValue(
                                seg.fieldId,
                                narrativeValues,
                                narrativeBuildContext,
                              );
                              if (resourceValue !== null) return resourceValue || "—";
                              const rawValue = (narrativeValues[seg.fieldId] ?? "").trim();
                              const displayValue = formatNerisValueForNarrative(
                                seg.fieldId,
                                rawValue,
                              );
                              return displayValue || `[${seg.fieldId}]`;
                            })()}
                          </span>
                        ) : null}
                        {seg.type === "userFillable" ? (
                          (() => {
                            const i = userIndex++;
                            return (
                              <span className="neris-narrative-builder-user-slot">
                                <input
                                  type="text"
                                  value={narrativeBuilderUserValues[i] ?? ""}
                                  onChange={(e) => {
                                    const next = [...narrativeBuilderUserValues];
                                    next[i] = e.target.value;
                                    setNarrativeBuilderUserValues(next);
                                  }}
                                  placeholder={
                                    seg.placeholderHint ?? "Your text here"
                                  }
                                  aria-label={
                                    seg.placeholderHint ?? `User fillable ${i + 1}`
                                  }
                                />
                              </span>
                            );
                          })()
                        ) : null}
                        {seg.type === "question" ? (
                          (() => {
                            const qi = questionIndex++;
                            const selectedAnswer =
                              narrativeBuilderQuestionAnswers[qi] ?? "";
                            const selectedRow =
                              seg.rows.find((r) => r.answer === selectedAnswer) ??
                              null;
                            const selectedResponse = selectedRow?.response ?? "";
                            return (
                              <span className="neris-narrative-builder-question-slot">
                                <select
                                  value={selectedAnswer}
                                  onChange={(e) => {
                                    const next = [
                                      ...narrativeBuilderQuestionAnswers,
                                    ];
                                    next[qi] = e.target.value;
                                    setNarrativeBuilderQuestionAnswers(next);
                                  }}
                                  aria-label={seg.questionText}
                                >
                                  {seg.rows.map((row) => (
                                    <option key={row.answer} value={row.answer}>
                                      {row.answer}
                                    </option>
                                  ))}
                                </select>
                                {selectedResponse ? (
                                  <span className="neris-narrative-builder-question-response">
                                    {selectedResponse}
                                  </span>
                                ) : null}
                              </span>
                            );
                          })()
                        ) : null}
                      </Fragment>
                    ))}
                  </div>
                  <div className="neris-narrative-builder-modal-actions">
                    <button
                      type="button"
                      className="secondary-button compact-button"
                      onClick={() => {
                        setNarrativeBuilderSelectedId(null);
                        setNarrativeBuilderUserValues([]);
                        setNarrativeBuilderQuestionAnswers([]);
                      }}
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      className="primary-button compact-button"
                      onClick={() => {
                        const built = buildNarrativeFromTemplate(
                          selected,
                          narrativeFormValues(),
                          narrativeBuilderUserValues,
                          narrativeBuilderQuestionAnswers,
                          narrativeBuildContext,
                        );
                        updateFieldValue("narrative_outcome", built);
                        setNarrativeBuilderModalOpen(false);
                        setNarrativeBuilderSelectedId(null);
                        setNarrativeBuilderUserValues([]);
                        setNarrativeBuilderQuestionAnswers([]);
                      }}
                    >
                      Use Template
                    </button>
                    <button
                      type="button"
                      className="secondary-button compact-button"
                      onClick={() => {
                        setNarrativeBuilderModalOpen(false);
                        setNarrativeBuilderSelectedId(null);
                        setNarrativeBuilderUserValues([]);
                        setNarrativeBuilderQuestionAnswers([]);
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      ) : null}

      {workflowsOpen && fieldLayout ? (
        <NerisWorkflowSettings
          layout={{
            ...emptyNerisFieldLayout(),
            ...fieldLayout,
            workflows: fieldLayout.workflows ?? [],
            relaxedRequiredFields: fieldLayout.relaxedRequiredFields ?? [],
          }}
          onSaveLayout={saveFieldLayout}
          onClose={() => setWorkflowsOpen(false)}
        />
      ) : null}

      {editingBuiltInField && fieldLayout ? (
        <NerisFieldSettingsDialog
          field={{ id: editingBuiltInField.id, label: editingBuiltInField.label }}
          layout={fieldLayout}
          onSaveLayout={saveFieldLayout}
          onCustomChanged={refreshCustomFieldDefinitions}
          onCancel={() => setEditingBuiltInField(null)}
        />
      ) : null}
      {editingCustomField && fieldLayout ? (
        <NerisFieldSettingsDialog
          field={{
            id: editingCustomField.definition.chartKey,
            label: editingCustomField.placement.label || editingCustomField.definition.label,
          }}
          layout={fieldLayout}
          custom={editingCustomField}
          onSaveLayout={saveFieldLayout}
          onCustomChanged={async () => {
            await refreshCustomFieldDefinitions();
          }}
          onCancel={() => setEditingCustomField(null)}
        />
      ) : null}
      {addingToGroupId ? (
        <NerisAddDepartmentFieldDialog
          sectionId={currentSection.id}
          groupId={addingToGroupId}
          definitions={customFieldDefinitions}
          onDone={async () => {
            await refreshCustomFieldDefinitions();
          }}
          onCancel={() => setAddingToGroupId(null)}
        />
      ) : null}
    </section>
  );
}


export { NerisReportFormPage };
