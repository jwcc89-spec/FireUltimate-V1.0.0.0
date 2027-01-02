import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  Ambulance,
  BriefcaseBusiness,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Clock,
  CreditCard,
  Brain,
  Baby,
  Car,
  ChevronDown,
  FileCode,
  FileText,
  Flame,
  Gauge,
  HardHat,
  HeartCrack,
  HeartPulse,
  History,
  Hospital,
  Hourglass,
  House,
  ListOrdered,
  LoaderCircle,
  Lock,
  LockOpen,
  MapPin,
  MessageSquare,
  NotebookPen,
  PenLine,
  Pill,
  Printer,
  Radio,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Stethoscope,
  Syringe,
  Thermometer,
  ThermometerSun,
  TrendingUp,
  TriangleAlert,
  User,
  Users,
  Wind,
  Workflow,
  type LucideProps,
} from "lucide-react";
import { getCustomFields, type CustomFieldDefinition } from "../../api/customFields";
import {
  applyEmsCustomSync,
  deleteEmsReport,
  downloadNemsisXml,
  emsStatusTone,
  getEmsLists,
  getEmsReport,
  getEmsReportAccess,
  getEmsReportHistory,
  getEmsSettings,
  getEmsCustomSync,
  saveEmsSettings,
  changeEmsReportStatus,
  EmsNemsisLockError,
  patientName,
  saveEmsReportOnLeave,
  updateEmsReport,
  type EmsAccessEntry,
  type EmsAgencySettings,
  type EmsChange,
  type EmsLists,
  type EmsPayload,
  type EmsReportDetail,
  type EmsStatusAction,
  type EmsSyncChange,
  type NemsisCheckResult,
} from "../../api/ems";
import { applyResidentServiceArea } from "../../ems/residentServiceArea";
import {
  asText,
  DEFAULT_ADMIN_ONLY_FIELDS,
  EMS_SECTIONS,
  LOCK_FILLED_KEYS,
  fieldApplies,
  fieldLabel,
  fieldOptions,
  isStateRequired,
  isUnableToObtain,
  migrateFlatRows,
  asList,
  rowsOf,
  summaryFromPayload,
  UTO_KEY,
  type EmsFieldDef,
  type EmsGroup,
  type EmsGroupIcon,
  type EmsSection,
} from "../../ems/emsForm";
import { NEMSIS_ELEMENTS } from "../../ems/nemsisElements.generated";
import { hasValue, homeMedsComplete, missingRequired, timeWarnings } from "../../ems/emsClinical";
import { buildEmsLayout, type EmsLayout } from "../../ems/emsLayout";
import { useModuleLookups } from "../../moduleLookups";
import { useMyPermissions } from "../../useMyPermissions";
import { EditDialog } from "../maintenance/MaintenanceSetupTabs";
import { errorText, formatDateKey, formatTimestamp24 } from "../maintenance/maintenanceUtils";
import { CrewTable, EmsField, HomeMedsTable, type EmsFieldContext } from "./EmsFields";
import { EmsDemoBanner, IncidentPicker } from "./EmsReportsPage";
import { CopySceneAddress, FireIncidentCard, MileageSummary, NoDelaysToggle, PatientLookupCard, TimesSummary } from "./EmsSummaries";
import { DELAY_KEYS } from "../../ems/noDelays";
import { requiredOnlyFields } from "../../ems/requiredOnly";
import { AssessmentsPanel } from "./EmsAssessments";
import { CincinnatiPanel, NarrativePanel, RacePanel, VitalsPanel, VitalsTrend } from "./EmsPanels";
import { FlowchartBar, MedicationsPanel, ProceduresPanel, TimelinePanel } from "./EmsFlowchart";
import { SepsisPanel, SuppliesPanel } from "./EmsForms";
import { CmsLevelCard, RestockPanel } from "./EmsBillingPanels";
import { SupplyRestockSlot } from "../supplies/SupplyRestockSlot";
import { reviewEditAllows } from "../../api/qm";
import { RowGroupEditor } from "./EmsRowGroups";
import { CommentsPanel, MissingPanel, NemsisCheckPanel, StatusPanel } from "./EmsReview";
import { EmsPrintView } from "./EmsPrintView";
import { SignaturesPanel } from "./EmsSignatures";
import { RequiredDot } from "./RequiredDot";
import { AddCustomFieldDialog, FieldSettingsDialog, VitalsEditFieldsPanel } from "./EmsEditFields";
import { FieldRulesPanel } from "../../fieldRules/FieldRulesPanel";
import { emsRulesFromSettings, evaluateFieldRules } from "../../fieldRules/evaluate.mjs";
import { EmsQmCrewPanel } from "./EmsQmPanels";

type Icon = ComponentType<LucideProps>;

const SECTION_ICONS: Record<string, Icon> = {
  incident: Ambulance,
  patient: User,
  vitals: HeartPulse,
  flowchart: Workflow,
  assessments: Stethoscope,
  narrative: FileText,
  forms: ClipboardList,
  outcome: Hospital,
  billing: Receipt,
  signatures: PenLine,
  review: ShieldCheck,
};

const GROUP_ICONS: Record<EmsGroupIcon, Icon> = {
  response: Siren,
  dispatch: Radio,
  scene: MapPin,
  crew: Users,
  disposition: ClipboardCheck,
  destination: Hospital,
  times: Clock,
  delays: Hourglass,
  mileage: Gauge,
  fire: Flame,
  patient: User,
  contact: House,
  history: History,
  allergies: TriangleAlert,
  medications: Pill,
  vitals: HeartPulse,
  trend: TrendingUp,
  medication: Syringe,
  procedure: Activity,
  airway: Wind,
  timeline: ListOrdered,
  exam: Stethoscope,
  complaint: MessageSquare,
  impression: Brain,
  symptoms: ThermometerSun,
  injury: TriangleAlert,
  protocol: ClipboardList,
  narrative: NotebookPen,
  arrest: HeartCrack,
  stroke: Brain,
  safety: HardHat,
  payment: CreditCard,
  insurance: Building2,
  family: Users,
  employer: BriefcaseBusiness,
  checklist: ClipboardCheck,
  signature: PenLine,
  status: ShieldCheck,
  comments: MessageSquare,
  print: Printer,
  vehicle: Car,
  ob: Baby,
  outbreak: ShieldAlert,
  sepsis: Thermometer,
  supplies: Package,
};

/** Autosave waits this long after the last keystroke. */
const AUTOSAVE_DELAY_MS = 1500;

type SaveState = "saved" | "pending" | "saving" | "error" | "conflict";

/** Illinois-required fields that apply in a group, and how many have a value. */
function groupProgress(
  group: EmsGroup,
  payload: EmsPayload,
  skip: ReadonlySet<string>,
  isAgencyRequired?: EmsLayout["isAgencyRequired"],
): { filled: number; total: number } {
  if (isUnableToObtain(payload, group)) return { filled: 0, total: 0 };
  let filled = 0;
  let total = 0;
  const rowsKey = group.table === "crew" ? "eCrew.CrewGroup" : group.requiredRowsKey;
  if (rowsKey) {
    total += 1;
    if (rowsOf(payload, rowsKey).length > 0) filled += 1;
  }
  if (group.id === "homeMeds" && (!group.applies || group.applies(payload))) {
    total += 1;
    if (homeMedsComplete(payload)) filled += 1;
  }
  for (const field of group.fields ?? []) {
    const required = isStateRequired(field.key) || Boolean(isAgencyRequired?.(field.key, payload));
    if (skip.has(field.key) || !required || !fieldApplies(group, field, payload)) continue;
    total += 1;
    if (field.key === "eSituation.10" ? hasValue(payload, "eSituation.10") || hasValue(payload, "custom.symptomsNotPresent") : hasValue(payload, field.key)) filled += 1;
  }
  return { filled, total };
}

function sectionProgress(
  section: EmsSection,
  payload: EmsPayload,
  skip: ReadonlySet<string>,
  isAgencyRequired?: EmsLayout["isAgencyRequired"],
): { filled: number; total: number } {
  return section.groups.reduce(
    (sum, group) => {
      const counts = groupProgress(group, payload, skip, isAgencyRequired);
      return { filled: sum.filled + counts.filled, total: sum.total + counts.total };
    },
    { filled: 0, total: 0 },
  );
}

function historyLabel(fieldName: string): string {
  // Locked-chart edits (16.1) are saved as "ePayment.01 = "old" → "new" (Billing review)".
  const locked = /^(\S+) (= .*)$/.exec(fieldName);
  if (locked) return `${historyLabel(locked[1])} ${locked[2]}`;
  if (fieldName === "eCrew.CrewGroup") return "Crew";
  if (fieldName === "eHistory.CurrentMedsGroup") return "Current Medications";
  if (fieldName.startsWith("custom.cf.")) return fieldName.replace("custom.cf.", "Department field ");
  if (fieldName.startsWith("custom.")) return fieldName.replace("custom.", "");
  const element = NEMSIS_ELEMENTS[fieldName];
  return element ? fieldLabel({ key: fieldName }) : fieldName;
}

const groupDomId = (groupId: string) => `ems-group-${groupId}`;

/** Fields the department hid in EMS Settings (Illinois-required fields always show), minus admin-only fields the reader may not see. */
function shownFields(
  group: EmsGroup,
  hidden: Set<string>,
  adminHidden: ReadonlySet<string>,
  ruleHide: Set<string> = new Set(),
  ruleShow: Set<string> = new Set(),
): EmsFieldDef[] {
  return (group.fields ?? []).filter((field) => {
    if (adminHidden.has(field.key)) return false;
    if (isStateRequired(field.key) || ruleShow.has(field.key)) return true;
    if (hidden.has(field.key) || ruleHide.has(field.key)) return false;
    return true;
  });
}

function emsChartValueOf(payload: EmsPayload) {
  return (key: string) => {
    const list = asList(payload[key]);
    return list.length ? list : [asText(payload[key])].filter(Boolean);
  };
}

/** One EHR in a full-screen chart: tabs across the top, the tab's sub-sections pinned on the left, autosave. */
export function EmsReportFormPage({ reportId }: { reportId: string }) {
  const navigate = useNavigate();
  const lookups = useModuleLookups();
  const grants = useMyPermissions();
  const [report, setReport] = useState<EmsReportDetail | null>(null);
  const [reviewEdit, setReviewEdit] = useState<EmsReportDetail["viewerReviewEdit"] | null>(null);
  const [payload, setPayload] = useState<EmsPayload>({});
  const [lists, setLists] = useState<EmsLists>({});
  const [settings, setSettings] = useState<EmsAgencySettings | null>(null);
  const [history, setHistory] = useState<EmsChange[]>([]);
  const [access, setAccess] = useState<EmsAccessEntry[] | null>(null);
  const [sectionId, setSectionId] = useState(EMS_SECTIONS[0].id);
  const [activeGroupId, setActiveGroupId] = useState(EMS_SECTIONS[0].groups[0]?.id ?? "");
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [error, setError] = useState("");
  const [linking, setLinking] = useState(false);
  const [commentsKey, setCommentsKey] = useState("");
  const [openedGroups, setOpenedGroups] = useState<Set<string>>(() => new Set());
  const [exporting, setExporting] = useState(false);
  const [locking, setLocking] = useState(false);
  const [printedAt, setPrintedAt] = useState(() => new Date().toISOString());
  /** Last NEMSIS Check or Lock attempt — kept here so leaving Review does not clear the list. */
  const [nemsisResult, setNemsisResult] = useState<NemsisCheckResult | null>(null);
  const [definitions, setDefinitions] = useState<CustomFieldDefinition[]>([]);
  const [editMode, setEditMode] = useState(false);
  const [requiredOnly, setRequiredOnly] = useState(true);
  const [editingField, setEditingField] = useState<EmsFieldDef | null>(null);
  const [addingToGroup, setAddingToGroup] = useState("");
  const [syncChanges, setSyncChanges] = useState<EmsSyncChange[]>([]);
  const [syncOpen, setSyncOpen] = useState(false);

  const payloadRef = useRef<EmsPayload>({});
  const reportRef = useRef<EmsReportDetail | null>(null);
  const settingsRef = useRef<EmsAgencySettings | null>(null);
  const versionRef = useRef(0);
  const savedVersionRef = useRef(0);
  const savingRef = useRef(false);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const loadHistory = useCallback(() => {
    void getEmsReportHistory(reportId)
      .then(setHistory)
      .catch(() => setHistory([]));
  }, [reportId]);

  useEffect(() => {
    document.body.classList.add("ems-ehr-open");
    return () => document.body.classList.remove("ems-ehr-open");
  }, []);

  useEffect(() => {
    let active = true;
    void getEmsReport(reportId)
      .then((detail) => {
        if (!active) return;
        reportRef.current = detail;
        payloadRef.current = migrateFlatRows(detail.payload ?? {});
        versionRef.current = 0;
        savedVersionRef.current = 0;
        setReport(detail);
        setReviewEdit(detail.viewerReviewEdit ?? null);
        setPayload(payloadRef.current);
        setSaveState("saved");
      })
      .catch((loadError) => {
        if (active) setError(errorText(loadError, "Could not load this ePCR."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    void getEmsLists()
      .then((next) => {
        if (active) setLists(next);
      })
      .catch(() => undefined);
    void getEmsSettings()
      .then((next) => {
        if (active) setSettings(next);
      })
      .catch(() => undefined);
    void getCustomFields()
      .then((next) => {
        if (active) setDefinitions(next);
      })
      .catch(() => undefined);
    void getEmsCustomSync(reportId)
      .then((next) => {
        if (active) setSyncChanges(next);
      })
      .catch(() => undefined);
    loadHistory();
    return () => {
      active = false;
    };
  }, [reportId, loadHistory]);

  const reloadDefinitions = useCallback(async () => {
    setDefinitions(await getCustomFields());
  }, []);
  const layout = useMemo(() => buildEmsLayout(settings, definitions), [settings, definitions]);
  const sections = layout.sections;

  const locked = report?.status === "Locked";
  const infoNeeded = report?.status === "Info Needed";
  const canReview = grants?.["ems.review"] === true;
  const canDelete = canReview;
  const canManageFields = grants?.["ems.manage"] === true;
  // Locked: all regular fields are read-only (even for admins) until Unlock. Billing / admin-only fields may still be filled.
  // Info Needed (sent back by QM): only the crew, the author and reviewers can edit (viewerCanEdit from the server).
  const canEdit = Boolean(report) && grants?.["ems.write"] !== false && !locked && report?.viewerCanEdit !== false;
  const canSeeAdminFields = canReview || grants?.["ems.adminFields"] === true;
  const canEditAdminFields = Boolean(report) && canSeeAdminFields && grants?.["ems.write"] !== false && (!infoNeeded || report?.viewerCanEdit !== false);
  // A QM review on a locked chart lets its reviewer fix the fields set for that review type (16.1); the server checks it too.
  const reviewEditAny = locked && Boolean(reviewEdit && (reviewEdit.all || reviewEdit.fields.length > 0));
  const reviewAll = locked && Boolean(reviewEdit?.all);
  const reviewCanFix = (key: string) => locked && reviewEditAllows(reviewEdit, key);
  const canSave = canEdit || canEditAdminFields || reviewEditAny;
  const adminOnly = useMemo(() => new Set(settings?.adminOnlyFields ?? DEFAULT_ADMIN_ONLY_FIELDS), [settings]);
  const adminHidden = useMemo(() => (canSeeAdminFields ? new Set<string>() : adminOnly), [adminOnly, canSeeAdminFields]);
  const progressSkip = useMemo(() => new Set([...adminOnly, ...LOCK_FILLED_KEYS]), [adminOnly]);

  const patch = useCallback(
    (changes: EmsPayload) => {
      let next: EmsPayload = { ...payloadRef.current, ...changes };
      // Stage 13.12: when the patient home ZIP changes, fill ePayment.08 from the admin resident ZIP list.
      if ("ePatient.09" in changes) {
        next = applyResidentServiceArea(next, settingsRef.current?.residentZipCodes);
      }
      payloadRef.current = next;
      versionRef.current += 1;
      setPayload(next);
      setSaveState((previous) => (previous === "conflict" ? previous : "pending"));
    },
    [],
  );

  const flush = useCallback(async (): Promise<boolean> => {
    const current = reportRef.current;
    if (!current) return false;
    if (versionRef.current === savedVersionRef.current) return true;
    if (savingRef.current) return false;
    savingRef.current = true;
    const version = versionRef.current;
    const body = payloadRef.current;
    setSaveState("saving");
    try {
      const saved = await updateEmsReport(current.id, {
        payload: body,
        summary: summaryFromPayload(body),
        expectedUpdatedAt: current.updatedAt,
      });
      reportRef.current = saved;
      savedVersionRef.current = version;
      setReport(saved);
      setError("");
      setSaveState(versionRef.current === version ? "saved" : "pending");
      return versionRef.current === version;
    } catch (saveError) {
      const message = errorText(saveError, "Could not save this ePCR.");
      setError(message);
      setSaveState(message.includes("after you opened it") ? "conflict" : "error");
      return false;
    } finally {
      savingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (saveState !== "pending" || !canSave) return;
    const timer = window.setTimeout(() => void flush(), AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [payload, saveState, canSave, flush]);

  useEffect(() => {
    const unsaved = () => versionRef.current !== savedVersionRef.current && reportRef.current;
    const saveOnLeave = () => {
      const current = reportRef.current;
      if (!current || !unsaved()) return;
      saveEmsReportOnLeave(current.id, {
        payload: payloadRef.current,
        summary: summaryFromPayload(payloadRef.current),
        expectedUpdatedAt: current.updatedAt,
      });
      savedVersionRef.current = versionRef.current;
    };
    const warn = (event: BeforeUnloadEvent) => {
      if (!unsaved()) return;
      saveOnLeave();
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      saveOnLeave();
    };
  }, []);

  const sectionIndex = sections.findIndex((section) => section.id === sectionId);
  const section = sections[sectionIndex] ?? sections[0];

  useEffect(() => {
    const targets = section.groups
      .map((group) => document.getElementById(groupDomId(group.id)))
      .filter((element): element is HTMLElement => Boolean(element));
    if (targets.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveGroupId(visible[0].target.id.replace("ems-group-", ""));
      },
      { rootMargin: "-130px 0px -55% 0px" },
    );
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [section, loading]);

  const context: EmsFieldContext = { payload, disabled: !(canEdit || reviewAll), lookups, lists, settings, patch };
  const adminContext: EmsFieldContext = { ...context, disabled: !canEditAdminFields };
  const reviewContext: EmsFieldContext = { ...context, disabled: false };
  // Lock needs every required field except admin-only ones and the author (filled in by Lock itself).
  const lockMissing = useMemo(
    () =>
      missingRequired(payload, {
        requiredVitals: settings?.requiredVitals,
        requiredVitalsWhen: settings?.requiredVitalsWhen,
        skip: new Set([...adminOnly, ...LOCK_FILLED_KEYS]),
        sections,
        isAgencyRequired: layout.isAgencyRequired,
        workflows: settings?.workflows,
        fieldRules: settings?.fieldRules,
      }),
    [payload, settings, adminOnly, sections, layout],
  );
  // Review, tab counts and Lock all ignore admin-only billing fields. Billing fills those after Lock.
  const missing = lockMissing;
  const warnings = useMemo(() => timeWarnings(payload), [payload]);

  // Fields with a starting value (Complaint Type = Chief, Age Units = Years) are saved once so they count as answered.
  useEffect(() => {
    if (!canEdit) return;
    const defaults: EmsPayload = {};
    for (const entry of EMS_SECTIONS) {
      for (const group of entry.groups) {
        for (const field of group.fields ?? []) {
          if (field.defaultValue && !asText(payloadRef.current[field.key])) defaults[field.key] = field.defaultValue;
        }
      }
    }
    if (Object.keys(defaults).length > 0) patch(defaults);
  }, [canEdit, report?.id, patch]);
  const hidden = useMemo(() => new Set(settings?.hiddenFields ?? []), [settings]);
  const fieldRuleView = useMemo(
    () => evaluateFieldRules(emsRulesFromSettings(settings), emsChartValueOf(payload)),
    [settings, payload],
  );
  const emsRuleFieldOptions = useMemo(
    () =>
      EMS_SECTIONS.flatMap((section) =>
        section.groups.flatMap((group) =>
          (group.fields ?? []).map((field) => ({ value: field.key, label: `${section.label} › ${fieldLabel(field)}` })),
        ),
      ),
    [],
  );
  const missingBySection = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of missing) counts[item.sectionId] = (counts[item.sectionId] ?? 0) + 1;
    return counts;
  }, [missing]);
  const isFolded = (group: EmsGroup) => Boolean(group.collapsed) && !openedGroups.has(group.id);
  const toggleFolded = (group: EmsGroup) =>
    setOpenedGroups((current) => {
      const next = new Set(current);
      if (isFolded(group)) next.add(group.id);
      else next.delete(group.id);
      return next;
    });
  const toggleUto = (group: EmsGroup) => {
    const current = asList(payload[UTO_KEY]);
    patch({ [UTO_KEY]: current.includes(group.id) ? current.filter((id) => id !== group.id) : [...current, group.id] });
  };
  const exportXml = async () => {
    const current = reportRef.current;
    if (!current) return;
    setExporting(true);
    try {
      if (await saveFirst()) await downloadNemsisXml(current.id, current.reportNumber);
    } catch (exportError) {
      setError(errorText(exportError, "Could not build the NEMSIS file."));
    } finally {
      setExporting(false);
    }
  };
  const progress = useMemo(
    () => Object.fromEntries(sections.map((entry) => [entry.id, sectionProgress(entry, payload, progressSkip, layout.isAgencyRequired)])),
    [payload, progressSkip, sections, layout],
  );

  const saveFieldSettings = async (next: EmsAgencySettings) => {
    setSettings(await saveEmsSettings(next));
  };

  const applySync = async () => {
    const current = reportRef.current;
    if (!current || !(await saveFirst())) return;
    try {
      const saved = await applyEmsCustomSync(current.id);
      reportRef.current = saved;
      payloadRef.current = migrateFlatRows(saved.payload ?? {});
      versionRef.current = 0;
      savedVersionRef.current = 0;
      setReport(saved);
      setPayload(payloadRef.current);
      setSyncChanges([]);
      setSyncOpen(false);
      loadHistory();
    } catch (syncError) {
      setError(errorText(syncError, "Could not sync the shared fields."));
    }
  };

  const openSection = (id: string) => {
    const next = sections.find((entry) => entry.id === id);
    if (!next) return;
    void flush();
    setSectionId(next.id);
    setActiveGroupId(next.groups[0]?.id ?? "");
    window.scrollTo({ top: 0 });
  };

  const jumpToGroup = (groupId: string) => {
    setActiveGroupId(groupId);
    setOpenedGroups((current) => (current.has(groupId) ? current : new Set(current).add(groupId)));
    document.getElementById(groupDomId(groupId))?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const jumpTo = (nextSectionId: string, groupId: string) => {
    if (nextSectionId !== section.id) openSection(nextSectionId);
    window.setTimeout(() => jumpToGroup(groupId), 60);
  };

  const saveFirst = async (): Promise<boolean> => {
    while (savingRef.current) await new Promise((resolve) => window.setTimeout(resolve, 100));
    return flush();
  };

  const changeStatus = async (action: EmsStatusAction, note: string): Promise<boolean> => {
    const current = reportRef.current;
    if (!current || !(await saveFirst())) return false;
    try {
      const saved = await changeEmsReportStatus(current.id, action, note);
      reportRef.current = saved;
      // Lock fills in the author (eOther.08) on the server.
      if (versionRef.current === savedVersionRef.current) {
        payloadRef.current = migrateFlatRows(saved.payload ?? {});
        setPayload(payloadRef.current);
      }
      setReport(saved);
      setCommentsKey(`${saved.updatedAt}-${action}`);
      setError("");
      if (action === "lock") setNemsisResult(null);
      loadHistory();
      return true;
    } catch (statusError) {
      if (statusError instanceof EmsNemsisLockError) {
        setNemsisResult(statusError.result);
        setError(statusError.message);
        jumpTo("review", "nemsis");
        return false;
      }
      setError(errorText(statusError, "Could not change the status."));
      return false;
    }
  };

  const renumber = async (reportNumber: string): Promise<boolean> => {
    const current = reportRef.current;
    if (!current || !(await saveFirst())) return false;
    try {
      const saved = await updateEmsReport(current.id, { reportNumber, expectedUpdatedAt: reportRef.current?.updatedAt });
      reportRef.current = saved;
      setReport(saved);
      setError("");
      loadHistory();
      return true;
    } catch (numberError) {
      setError(errorText(numberError, "Could not change the report number."));
      return false;
    }
  };

  const printChart = () => {
    const done = () => {
      document.body.classList.remove("printing-ems");
      window.removeEventListener("afterprint", done);
    };
    setPrintedAt(new Date().toISOString());
    document.body.classList.add("printing-ems");
    window.addEventListener("afterprint", done);
    // Let the print view pick up the new "Printed on" time first.
    window.setTimeout(() => window.print(), 50);
  };

  const toggleLock = async () => {
    if (locking) return;
    if (locked) {
      if (!canReview || !window.confirm("Unlock this chart? Fields can be edited again until it is locked.")) return;
      setLocking(true);
      await changeStatus("unlock", "");
      setLocking(false);
      return;
    }
    if (lockMissing.length > 0) {
      setError(`Can't lock yet: ${lockMissing.length} required item${lockMissing.length === 1 ? " is" : "s are"} still empty. They are listed on the Review tab.`);
      jumpTo("review", "missing");
      return;
    }
    if (!window.confirm("Lock this chart? You will be recorded as the crew member completing it, and only an admin can change or unlock it.")) return;
    setLocking(true);
    await changeStatus("lock", "");
    setLocking(false);
  };

  const close = async () => {
    while (savingRef.current) await new Promise((resolve) => window.setTimeout(resolve, 100));
    if (versionRef.current !== savedVersionRef.current && saveState !== "conflict") {
      const ok = await flush();
      if (!ok && !window.confirm("The latest changes could not be saved. Leave anyway?")) return;
    } else if (saveState === "conflict" && !window.confirm("The latest changes are not saved. Leave anyway?")) {
      return;
    }
    savedVersionRef.current = versionRef.current;
    navigate("/reporting/ems");
  };

  const linkIncident = async (incidentId: string) => {
    if (!report) return;
    while (savingRef.current) await new Promise((resolve) => window.setTimeout(resolve, 100));
    if (!(await flush())) return;
    try {
      const saved = await updateEmsReport(report.id, { incidentId });
      reportRef.current = saved;
      payloadRef.current = migrateFlatRows(saved.payload ?? {});
      setReport(saved);
      setPayload(payloadRef.current);
      setLinking(false);
      loadHistory();
    } catch (linkError) {
      setError(errorText(linkError, "Could not link the incident."));
    }
  };

  const remove = async () => {
    if (!report || !window.confirm(`Delete ePCR ${report.reportNumber}? It will be hidden from the list.`)) return;
    try {
      await deleteEmsReport(report.id);
      savedVersionRef.current = versionRef.current;
      navigate("/reporting/ems");
    } catch (deleteError) {
      setError(errorText(deleteError, "Could not delete this ePCR."));
    }
  };

  if (loading) {
    return (
      <section className="ems-ehr">
        <p className="field-hint ems-ehr-loading">Loading ePCR...</p>
      </section>
    );
  }

  if (!report) {
    return (
      <section className="ems-ehr">
        <div className="ems-ehr-missing">
          <h1>{error ? "Can't open this ePCR" : "ePCR not found"}</h1>
          <p>{error || "This ePCR does not exist or was deleted."}</p>
          <button type="button" className="secondary-button compact-button" onClick={() => navigate("/reporting/ems")}>
            Back to ePCR
          </button>
        </div>
      </section>
    );
  }

  const name = patientName({ patientFirstName: asText(payload["ePatient.03"]), patientLastName: asText(payload["ePatient.02"]) });
  const unit = asText(payload["eResponse.13"]);
  const age = asText(payload["ePatient.15"]);

  return (
    <section className="ems-ehr">
      <header className="ems-ehr-header">
        <div className="ems-ehr-topline">
          <button type="button" className="ems-ehr-back" onClick={() => void close()}>
            <ChevronLeft size={18} aria-hidden="true" /> ePCR
          </button>
          <div className="ems-ehr-identity">
            <h1>{name || "Unnamed Patient"}</h1>
            <span>
              ePCR {report.reportNumber}
              {unit ? ` · ${unit}` : ""}
              {age ? ` · ${age} ${asText(payload["ePatient.16"]) === "2516009" ? "yrs" : ""}`.trimEnd() : ""}
              {report.serviceDate ? ` · ${formatDateKey(report.serviceDate)}` : ""}
            </span>
          </div>
          <span className={`neris-status-pill tone tone-${emsStatusTone(report.status)}`}>{report.status}</span>
          <SaveIndicator state={saveState} savedAt={report.updatedAt} onRetry={() => void flush()} />
          <div className="ems-ehr-actions">
            {canEdit && (canReview || !report.incidentId) ? (
              <button type="button" className="secondary-button compact-button" onClick={() => setLinking(true)}>
                {report.incidentId ? "Change Incident" : "Link Incident"}
              </button>
            ) : null}
            {!editMode ? (
              <button
                type="button"
                className={`ems-toggle-pill${requiredOnly ? " on" : ""}`}
                aria-pressed={requiredOnly}
                title={
                  requiredOnly
                    ? "Showing required fields and fields already filled in. Click to show every field."
                    : "Showing every field. Click to show only required fields."
                }
                onClick={() => setRequiredOnly((on) => !on)}
              >
                Required Fields
              </button>
            ) : null}
            {canManageFields ? (
              <button
                type="button"
                className={`secondary-button compact-button maintenance-icon-button${editMode ? " active" : ""}`}
                aria-pressed={editMode}
                title="Change which fields show, which are required, and add department fields. Applies to every chart."
                onClick={() => setEditMode((on) => !on)}
              >
                <SlidersHorizontal size={14} aria-hidden="true" /> {editMode ? "Done Editing Fields" : "Edit Fields"}
              </button>
            ) : null}
            {canReview ? (
              <button type="button" className="secondary-button compact-button maintenance-icon-button" disabled={exporting} onClick={() => void exportXml()}>
                <FileCode size={14} aria-hidden="true" /> {exporting ? "Building…" : "NEMSIS XML"}
              </button>
            ) : null}
            {canDelete ? (
              <button type="button" className="secondary-button compact-button" onClick={() => void remove()}>
                Delete
              </button>
            ) : null}
            <button
              type="button"
              className={`ems-lock-button${locked ? " locked" : ""}`}
              disabled={locking || (locked ? !canReview : !canEdit)}
              aria-pressed={locked}
              title={
                locked
                  ? canReview
                    ? "Locked. Click to unlock."
                    : `Locked by ${report.lockedBy}. Only an admin can unlock it.`
                  : "Lock the chart when every required field is filled and the NEMSIS check has no errors."
              }
              onClick={() => void toggleLock()}
            >
              {locked ? <Lock size={14} aria-hidden="true" /> : <LockOpen size={14} aria-hidden="true" />}
              {locking ? "Checking…" : locked ? "Locked" : "Lock"}
            </button>
            <button type="button" className="secondary-button compact-button maintenance-icon-button" onClick={printChart}>
              <Printer size={14} aria-hidden="true" /> Print Chart
            </button>
            <button type="button" className="primary-button compact-button" onClick={() => void close()}>
              Close
            </button>
          </div>
        </div>
        <nav className="ems-ehr-tabs" aria-label="ePCR tabs">
          {sections.map((entry) => {
            const TabIcon = SECTION_ICONS[entry.id] ?? FileText;
            const counts = progress[entry.id];
            const done = counts && counts.total > 0 && counts.filled === counts.total;
            return (
              <button
                key={entry.id}
                type="button"
                className={`ems-ehr-tab${entry.id === section.id ? " active" : ""}${entry.buildStep ? " upcoming" : ""}`}
                onClick={() => openSection(entry.id)}
              >
                <TabIcon size={20} aria-hidden="true" />
                <span>{entry.label}</span>
                {done ? (
                  <Check size={12} className="ems-ehr-tab-done" aria-label="required fields complete" />
                ) : missingBySection[entry.id] ? (
                  <span className="ems-ehr-tab-missing" aria-label={`${missingBySection[entry.id]} required fields missing`}>
                    {missingBySection[entry.id]}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </header>

      {error && saveState !== "conflict" ? (
        <div className="ems-ehr-alert" role="alert">
          <span>{error}</span>
          <button type="button" className="secondary-button compact-button" onClick={() => setError("")}>
            Dismiss
          </button>
        </div>
      ) : null}
      {saveState === "conflict" ? (
        <div className="ems-ehr-alert" role="alert">
          <span>{error}</span>
          <button type="button" className="secondary-button compact-button" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      ) : null}
      {locked ? (
        <div className="ems-ehr-alert ems-ehr-locked" role="status">
          <Lock size={14} aria-hidden="true" /> Locked {formatTimestamp24(report.lockedAt)} by {report.lockedBy}.{" "}
          {reviewEditAny && reviewEdit
            ? `${reviewEdit.typeNames.join(", ")} review: you can fix ${reviewEdit.all ? "any field" : "the fields set for this review type"}. Each change is logged in History with the old and new value.`
            : canReview
            ? "Fields are read-only. Click Locked to unlock before editing. Admin-only fields (billing) can still be filled in."
            : canEditAdminFields
              ? "Only the admin-only fields (for example billing) can still be filled in."
              : "Only an admin can unlock it."}
        </div>
      ) : null}
      {infoNeeded ? (
        <div className="ems-ehr-alert ems-ehr-info-needed" role="status">
          <TriangleAlert size={14} aria-hidden="true" /> QM sent this chart back for more information.{" "}
          {canEdit ? "Fix the items QM listed (top of this tab), then Lock again." : "Only the crew on this call can fix it."}
        </div>
      ) : null}
      {editMode ? (
        <div className="ems-ehr-alert ems-ehr-edit-mode" role="status">
          <SlidersHorizontal size={14} aria-hidden="true" /> Editing fields for every chart in this department. Click a field to hide it, make it required, or
          change how its answers show. Fields required by NEMSIS or Illinois always show.
        </div>
      ) : null}
      {editMode && settings ? (
        <FieldRulesPanel
          kind="ems"
          rules={settings.fieldRules ?? []}
          fieldOptions={emsRuleFieldOptions}
          optionsForField={(key) => {
            const field = EMS_SECTIONS.flatMap((section) => section.groups.flatMap((group) => group.fields ?? [])).find((entry) => entry.key === key);
            return field ? fieldOptions(field).map((option) => ({ value: option.value, label: option.label })) : [];
          }}
          onSave={async (fieldRules) => {
            await saveFieldSettings({ ...settings, fieldRules });
          }}
        />
      ) : null}
      {syncChanges.length > 0 && canEdit && !editMode ? (
        <div className="ems-ehr-alert ems-ehr-sync" role="status">
          <RefreshCw size={14} aria-hidden="true" /> {syncChanges.length} department field{syncChanges.length === 1 ? " was" : "s were"} changed on the NERIS
          report or another chart for this call.
          <button type="button" className="secondary-button compact-button" onClick={() => setSyncOpen(true)}>
            Review &amp; Sync
          </button>
        </div>
      ) : null}
      {syncOpen ? (
        <EditDialog title="Sync department fields" error="" saving={false} onSave={() => void applySync()} onCancel={() => setSyncOpen(false)}>
          <p className="field-hint property-form-wide">Save copies the shared answers into this chart.</p>
          <table className="ems-sync-table property-form-wide">
            <thead>
              <tr>
                <th>Field</th>
                <th>This chart</th>
                <th>Shared answer</th>
              </tr>
            </thead>
            <tbody>
              {syncChanges.map((change) => (
                <tr key={change.key}>
                  <td>{change.label}</td>
                  <td>{[change.chartValue].flat().join(", ") || "—"}</td>
                  <td>{[change.sharedValue].flat().join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </EditDialog>
      ) : null}
      {editingField && settings ? (
        <FieldSettingsDialog
          field={editingField}
          section={section}
          settings={settings}
          custom={layout.custom.get(editingField.key)}
          onSaveSettings={saveFieldSettings}
          onCustomChanged={reloadDefinitions}
          onCancel={() => setEditingField(null)}
        />
      ) : null}
      {addingToGroup ? (
        <AddCustomFieldDialog
          module="ems"
          sectionId={section.id}
          groupId={addingToGroup}
          definitions={definitions}
          allowLink
          onDone={reloadDefinitions}
          onCancel={() => setAddingToGroup("")}
        />
      ) : null}
      {linking ? (
        <LinkIncidentDialog current={report.incidentId} onCancel={() => setLinking(false)} onPick={(id) => void linkIncident(id)} />
      ) : null}

      <div className="ems-ehr-body">
        <aside className="ems-ehr-subnav" aria-label={`${section.label} sub-sections`}>
          <h2>{section.label}</h2>
          {section.buildStep ? (
            <p className="field-hint">Coming in plan step {section.buildStep}.</p>
          ) : (
            <ul>
              {section.groups.map((group) => {
                const GroupIcon = GROUP_ICONS[group.icon];
                const counts = groupProgress(group, payload, progressSkip, layout.isAgencyRequired);
                const notApplicable = Boolean(group.applies && !group.applies(payload));
                const done = counts.total > 0 && counts.filled === counts.total;
                return (
                  <li key={group.id}>
                    <button
                      type="button"
                      className={`${group.id === activeGroupId ? "active" : ""}${notApplicable ? " na" : ""}`}
                      onClick={() => jumpToGroup(group.id)}
                    >
                      <GroupIcon size={16} aria-hidden="true" />
                      <span>{group.label}</span>
                      {done ? (
                        <Check size={14} className="ems-subnav-done" aria-label="complete" />
                      ) : counts.total > 0 && !notApplicable ? (
                        <small>
                          {counts.filled}/{counts.total}
                        </small>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <details className="ems-history">
            <summary>Change history</summary>
            {history.length === 0 ? (
              <p className="field-hint">No changes yet.</p>
            ) : (
              <ul>
                {history.slice(0, 30).map((entry) => (
                  <li key={entry.id}>
                    <strong>{formatTimestamp24(entry.createdAt)}</strong> {entry.actorUsername}:{" "}
                    {entry.fieldNames.slice(0, 6).map(historyLabel).join(", ")}
                    {entry.fieldNames.length > 6 ? ` and ${entry.fieldNames.length - 6} more` : ""}
                  </li>
                ))}
              </ul>
            )}
          </details>
          {canReview ? (
            <details
              className="ems-history"
              onToggle={(event) => {
                if (!event.currentTarget.open) return;
                void getEmsReportAccess(reportId)
                  .then(setAccess)
                  .catch(() => setAccess([]));
              }}
            >
              <summary>Who opened this chart</summary>
              {access === null ? (
                <p className="field-hint">Loading...</p>
              ) : access.length === 0 ? (
                <p className="field-hint">No one yet.</p>
              ) : (
                <ul>
                  {access.slice(0, 100).map((entry) => (
                    <li key={entry.id}>
                      <strong>{formatTimestamp24(entry.createdAt)}</strong> {entry.actorUsername}: {entry.action}
                    </li>
                  ))}
                </ul>
              )}
            </details>
          ) : null}
        </aside>

        <main className={`ems-ehr-content${section.id === "flowchart" ? " has-flow-bar" : ""}`}>
          <EmsDemoBanner />
          {sectionIndex <= 0 ? <EmsQmCrewPanel reportId={report.id} infoNeeded={infoNeeded} canReply={canEdit} /> : null}
          {section.id !== "vitals" ? (
            <p className="ems-required-legend">
              <span className="ems-required" aria-hidden="true" /> Required
              <span className="ems-required done" aria-hidden="true" /> Filled in
            </p>
          ) : null}
          {section.buildStep ? (
            <div className="ems-ehr-group">
              <h3 className="ems-ehr-group-title">
                <FileText size={16} aria-hidden="true" /> {section.label}
              </h3>
              <div className="ems-ehr-group-body">
                <p>
                  <strong>This tab is built in plan step {section.buildStep}.</strong>
                </p>
                <ul className="ems-upcoming">
                  {(section.upcoming ?? []).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            section.groups.map((group) => {
              const GroupIcon = GROUP_ICONS[group.icon];
              const groupApplies = !group.applies || group.applies(payload);
              const folded = isFolded(group);
              const uto = isUnableToObtain(payload, group);
              const allFields = editMode
                ? (group.fields ?? []).filter((field) => !adminHidden.has(field.key))
                : shownFields(group, hidden, adminHidden, fieldRuleView.hide, fieldRuleView.show);
              const fields =
                requiredOnly && !editMode
                  ? requiredOnlyFields(allFields, payload, layout.isAgencyRequired, (field) => fieldApplies(group, field, payload))
                  : allFields;
              const nothingRequiredHere =
                groupApplies && fields.length === 0 && allFields.length > 0 && !group.custom && !group.table && !group.rowGroup && !group.summary;
              const title = (
                <>
                  <GroupIcon size={16} aria-hidden="true" /> {group.label}
                  {group.custom === "narrative" ? <RequiredDot done={Boolean(asText(payload["eNarrative.01"]).trim())} /> : null}
                </>
              );
              return (
                <section key={group.id} id={groupDomId(group.id)} className={`ems-ehr-group${folded ? " folded" : ""}`}>
                  <div className="ems-ehr-group-head">
                    {group.collapsed ? (
                      <button type="button" className="ems-ehr-group-title ems-group-toggle" aria-expanded={!folded} onClick={() => toggleFolded(group)}>
                        <ChevronDown size={16} className={folded ? "folded" : ""} aria-hidden="true" />
                        {title}
                      </button>
                    ) : (
                      <h3 className="ems-ehr-group-title">{title}</h3>
                    )}
                    {group.uto && !folded ? (
                      <button
                        type="button"
                        className={`ems-toggle-pill${uto ? " on" : ""}`}
                        disabled={!canEdit}
                        title="Unable to obtain this information"
                        onClick={() => toggleUto(group)}
                      >
                        UTO
                      </button>
                    ) : null}
                  </div>
                  {folded ? null : uto ? (
                    <div className="ems-ehr-group-body">
                      <p className="ems-ehr-na-message">Unable to obtain. These fields are not required while UTO is on.</p>
                    </div>
                  ) : (
                  <div className="ems-ehr-group-body">
                    {!groupApplies && group.notApplicableMessage ? <p className="ems-ehr-na-message">{group.notApplicableMessage}</p> : null}
                    {nothingRequiredHere ? (
                      <p className="field-hint">Nothing required here. Turn off Required Fields at the top to see these fields.</p>
                    ) : null}
                    {group.summary === "times" ? <TimesSummary payload={payload} /> : null}
                    {group.summary === "mileage" && groupApplies ? <MileageSummary context={context} /> : null}
                    {group.summary === "fireIncident" ? <FireIncidentCard incidentId={report.incidentId} /> : null}
                    {group.summary === "patientLookup" ? <PatientLookupCard context={context} reportId={report.id} /> : null}
                    {group.summary === "copySceneAddress" ? <CopySceneAddress context={context} /> : null}
                    {group.summary === "cmsLevel" && !editMode && canSeeAdminFields ? <CmsLevelCard context={adminContext} canApply={canEditAdminFields} /> : null}
                    {group.summary === "noDelays" && !editMode ? (
                      <NoDelaysToggle
                        context={context}
                        keys={fields.filter((field) => DELAY_KEYS.includes(field.key) && fieldApplies(group, field, payload)).map((field) => field.key)}
                      />
                    ) : null}
                    {group.custom === "vitals" ? (
                      editMode && settings ? (
                        <VitalsEditFieldsPanel
                          settings={settings}
                          onSaveSettings={async (next) => {
                            const saved = await saveEmsSettings(next);
                            setSettings(saved);
                          }}
                        />
                      ) : (
                        <VitalsPanel context={context} />
                      )
                    ) : null}
                    {group.custom === "vitalsTrend" && !editMode ? <VitalsTrend context={context} /> : null}
                    {group.custom === "medications" ? <MedicationsPanel context={context} /> : null}
                    {group.custom === "procedures" ? <ProceduresPanel context={context} /> : null}
                    {group.custom === "timeline" ? <TimelinePanel context={context} /> : null}
                    {group.custom === "assessments" ? <AssessmentsPanel context={context} /> : null}
                    {group.custom === "narrative" ? <NarrativePanel context={context} /> : null}
                    {group.custom === "cincinnati" ? <CincinnatiPanel context={context} /> : null}
                    {group.custom === "race" ? <RacePanel context={context} /> : null}
                    {group.custom === "signatures" ? <SignaturesPanel context={context} /> : null}
                    {group.custom === "missing" ? <MissingPanel missing={missing} warnings={warnings} onJump={jumpTo} /> : null}
                    {group.custom === "nemsis" ? (
                      <NemsisCheckPanel
                        reportId={report.id}
                        saveFirst={saveFirst}
                        result={nemsisResult}
                        onResult={(next) => {
                          setNemsisResult(next);
                          if (next?.destinationCode && asText(payloadRef.current["eDisposition.02"]) !== next.destinationCode) {
                            patch({ "eDisposition.02": next.destinationCode });
                          }
                        }}
                        onJump={jumpTo}
                      />
                    ) : null}
                    {group.custom === "status" ? (
                      <StatusPanel
                        key={report.reportNumber}
                        report={report}
                        canEdit={canEdit}
                        canReview={canReview}
                        missingCount={missing.length}
                        onAction={changeStatus}
                        onRenumber={renumber}
                      />
                    ) : null}
                    {group.custom === "comments" ? <CommentsPanel reportId={report.id} refreshKey={commentsKey} /> : null}
                    {group.custom === "sepsis" ? <SepsisPanel context={context} /> : null}
                    {group.custom === "supplies" ? <SuppliesPanel context={context} /> : null}
                    {group.custom === "restock" ? <RestockPanel context={context} reportId={report.id} saveFirst={saveFirst} /> : null}
                    {group.custom === "restock" ? <SupplyRestockSlot context={context} reportId={report.id} /> : null}
                    {group.table === "crew" ? <CrewTable context={context} /> : null}
                    {group.table === "homeMeds" && groupApplies ? <HomeMedsTable context={context} required /> : null}
                    {group.rowGroup ? <RowGroupEditor def={group.rowGroup} context={context} /> : null}
                    {editMode ? (
                      <EditFieldsList
                        fields={fields}
                        settings={settings}
                        layout={layout}
                        onEdit={setEditingField}
                        onAdd={() => setAddingToGroup(group.id)}
                        canAdd={!group.rowGroup && !group.table}
                      />
                    ) : fields.length > 0 ? (
                      <div className="ems-ehr-fields">
                        {fields.map((field) =>
                          adminOnly.has(field.key) ? (
                            <EmsField
                              key={field.key}
                              field={{ ...field, hint: [field.hint, "Admin only: crews do not see this field. It does not block Lock; billing can fill it later."].filter(Boolean).join(" ") }}
                              context={reviewCanFix(field.key) ? reviewContext : adminContext}
                              notApplicable={!fieldApplies(group, field, payload)}
                              agencyRequired={layout.isAgencyRequired(field.key, payload)}
                            />
                          ) : (
                            <EmsField
                              key={field.key}
                              field={field}
                              context={reviewCanFix(field.key) ? reviewContext : context}
                              notApplicable={!fieldApplies(group, field, payload)}
                              agencyRequired={layout.isAgencyRequired(field.key, payload)}
                            />
                          ),
                        )}
                      </div>
                    ) : null}
                  </div>
                  )}
                </section>
              );
            })
          )}

          <div className="ems-ehr-pager">
            <button
              type="button"
              className="secondary-button compact-button maintenance-icon-button"
              disabled={sectionIndex <= 0}
              onClick={() => openSection(sections[sectionIndex - 1]?.id ?? "")}
            >
              <ChevronLeft size={14} aria-hidden="true" /> {sections[sectionIndex - 1]?.label ?? "Previous"}
            </button>
            <button
              type="button"
              className="primary-button compact-button maintenance-icon-button"
              disabled={sectionIndex >= sections.length - 1}
              onClick={() => openSection(sections[sectionIndex + 1]?.id ?? "")}
            >
              {sections[sectionIndex + 1]?.label ?? "Next"} <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </main>
      </div>
      {section.id === "flowchart" ? <FlowchartBar context={context} /> : null}
      <EmsPrintView report={report} payload={payload} settings={settings} printedAt={printedAt} hiddenKeys={adminHidden} />
    </section>
  );
}

/** Edit Fields mode: each field as a row with its department settings and an Edit button. */
function EditFieldsList({
  fields,
  settings,
  layout,
  onEdit,
  onAdd,
  canAdd,
}: {
  fields: EmsFieldDef[];
  settings: EmsAgencySettings | null;
  layout: EmsLayout;
  onEdit: (field: EmsFieldDef) => void;
  onAdd: () => void;
  canAdd: boolean;
}) {
  const hidden = new Set(settings?.hiddenFields ?? []);
  const required = new Set(settings?.requiredFields ?? []);
  return (
    <div className="ems-edit-list">
      {fields.map((field) => {
        const custom = layout.custom.get(field.key);
        const stateRequired = isStateRequired(field.key);
        const buttons = settings?.fieldButtons?.[field.key];
        const when = custom ? custom.placement.requiredWhen : settings?.requiredWhen?.[field.key];
        const tags = [
          stateRequired ? "Required by Illinois" : "",
          !stateRequired && (custom ? custom.placement.required : required.has(field.key)) ? "Required" : "",
          !stateRequired && when?.key && when.values?.length ? "Required when…" : "",
          hidden.has(field.key) && !stateRequired ? "Hidden" : "",
          buttons?.mode === "dropdown" ? "Dropdown" : buttons?.mode === "buttons" ? `${buttons.codes.length} buttons` : "",
          custom ? (custom.definition.linkedElement ? `Department field → ${custom.definition.linkedElement}` : "Department field") : "",
        ].filter(Boolean);
        return (
          <button
            key={field.key}
            type="button"
            className={`ems-edit-row${hidden.has(field.key) && !stateRequired ? " is-hidden" : ""}`}
            disabled={!settings}
            onClick={() => onEdit(field)}
          >
            <span className="ems-edit-row-label">{fieldLabel(field)}</span>
            <span className="ems-edit-row-tags">
              {tags.map((tag) => (
                <span key={tag} className="ems-edit-tag">
                  {tag}
                </span>
              ))}
            </span>
            <Pencil size={14} aria-hidden="true" />
          </button>
        );
      })}
      {canAdd ? (
        <button type="button" className="secondary-button compact-button maintenance-icon-button ems-edit-add" onClick={onAdd}>
          <Plus size={14} aria-hidden="true" /> Add department field
        </button>
      ) : null}
    </div>
  );
}

function SaveIndicator({ state, savedAt, onRetry }: { state: SaveState; savedAt: string; onRetry: () => void }) {
  if (state === "saving") {
    return (
      <span className="ems-save-indicator saving">
        <LoaderCircle size={14} className="ems-spin" aria-hidden="true" /> Saving…
      </span>
    );
  }
  if (state === "pending") return <span className="ems-save-indicator pending">Unsaved changes…</span>;
  if (state === "error") {
    return (
      <span className="ems-save-indicator error">
        Not saved{" "}
        <button type="button" className="link-button" onClick={onRetry}>
          Retry
        </button>
      </span>
    );
  }
  if (state === "conflict") return <span className="ems-save-indicator error">Not saved: changed elsewhere</span>;
  return (
    <span className="ems-save-indicator saved">
      <Check size={14} aria-hidden="true" /> All changes saved {formatTimestamp24(savedAt).slice(-5)}
    </span>
  );
}

function LinkIncidentDialog({ current, onCancel, onPick }: { current: string; onCancel: () => void; onPick: (incidentId: string) => void }) {
  const [incidentId, setIncidentId] = useState(current);
  return (
    <EditDialog title="Link to Incident" error="" saving={false} onSave={() => onPick(incidentId)} onCancel={onCancel}>
      <label className="property-form-wide">
        Incident
        <IncidentPicker inputId="ems-link-incident" value={incidentId} onChange={setIncidentId} />
      </label>
      <p className="field-hint property-form-wide">
        Linking only connects the two records. Fields already typed in the ePCR are not changed. Clear the box and save to unlink.
      </p>
    </EditDialog>
  );
}
