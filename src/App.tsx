import {
  type CSSProperties,
  type ChangeEvent,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Shield,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import "./App.css";
import {
  getIncidentList,
  createIncident,
  updateIncident,
  deleteIncident,
} from "./api/incidents";
import {
  getNerisExportHistory,
  postNerisExportRecord,
} from "./api/nerisExportHistory";
import {
  deleteNerisDraft,
  getNerisDraft,
  getRemovedNerisReportCallNumbers,
  patchNerisDraft,
  unlockNerisDraft,
} from "./api/nerisDrafts";
import { patchSharedDepartmentSettings } from "./api/sharedDepartmentSettings";
import { getNerisSettings, patchNerisSettings } from "./api/nerisSettings";
import {
  fireRecoveryStatusLabel,
  fireRecoveryStatusTone,
  getFireRecoveryIncidents,
  getFireRecoverySettings,
  patchFireRecoverySettings,
  type FireRecoveryIncidentApi,
  type FireRecoverySettingsApi,
} from "./api/fireRecovery";
import { FireRecoveryIncidentsPage } from "./pages/FireRecoveryIncidentsPage";
import { FireRecoveryIncidentDetailPage } from "./pages/FireRecoveryIncidentDetailPage";
import { FireRecoveryExportPanel, FireRecoveryQuickPreview } from "./pages/FireRecoveryExportPanel";
import { isFireRecoveryBillable } from "./fireRecovery/billingRequirements";
import {
  ALL_SUBMENU_PATHS,
  DEFAULT_DISPATCH_WORKFLOW_STATES,
  DEFAULT_INCIDENT_CALL_FIELD_ORDER,
  INCIDENT_CALL_FIELD_OPTIONS,
  INCIDENT_QUEUE_STATS,
  MAIN_MENUS,
  getDefaultPathForRole,
  getDisplayCardOptions,
  getIncidentCallDetail,
  getMainMenuById,
  getMainMenuByPath,
  getSubmenuByPath,
  getSubmenuForPath,
  getVisibleMenus,
  getIncidentDisplayNumber,
  canOpenPath,
  canOpenSubmenu,
  type DisplayCardOption,
  type IncidentCallSummary,
  type IncidentCallFieldId,
  type IncidentDisplaySettings,
  type IncidentStatId,
  type MainMenu,
  type MainMenuId,
  type Tone,
  type UserRole,
} from "./appData";
import { isAdminOrHigher, isSuperadmin } from "./roleHierarchy";
import { SubmenuPlaceholderPage } from "./SubmenuPlaceholderPage";
import { HydrantsAdminPage } from "./HydrantsAdminPage";
import { DispatchParsingAdminPage } from "./pages/DispatchParsingSettingsPage";
import {
  getNerisValueOptions,
  getNerisFieldsForSection,
  isFieldRequiredByNeris,
  isFieldConditionallyRequiredByNeris,
  NERIS_FORM_SECTIONS,
  type NerisFormValues,
  type NerisValueOption,
} from "./nerisMetadata";
import {
  FIRE_RECOVERY_REQUIREMENT_ROWS,
  parseRequirementSettings,
  type FireRecoveryRequirementKey,
  type RequirementLevel,
} from "./fireRecovery/billingRequirements";
import { PersonnelSchedulePage as PersonnelSchedulePageView } from "./PersonnelSchedulePage";
import {
  PERSONNEL_SEAT_ROLE_OPTIONS,
  parseDefaultCalendarView,
  parsePersonnelAssignmentHistory,
  parsePersonnelSeatRole,
  personnelSeatRoleLabel,
  withPersonnelEffectiveDate,
  type PersonnelAssignmentHistoryEntry,
  type PersonnelSeatRole,
} from "./scheduleDomain";
import { PersonnelTradesPage } from "./PersonnelTradesPage";
import { MaintenancePage } from "./pages/maintenance/MaintenancePage";
import { PersonnelDetailsFields } from "./pages/personnel/PersonnelDetailsFields";
import {
  EMPTY_PERSONNEL_DETAILS,
  personnelDetailsProblem,
  type PersonnelDetailsDraft,
} from "./pages/personnel/personnelForm";
import { PersonnelCsvImport } from "./pages/personnel/PersonnelCsvImport";
import { AccountAuditLogPanel } from "./pages/audit/AccountAuditLogPanel";
import { MessageDialog } from "./components/MessageDialog";
import {
  formatPhone,
  getMyPersonnel,
  getPersonnel,
  importPersonnel,
  joinName,
  saveMyPersonnel,
  sendMyPhoneCode,
  verifyMyPhoneCode,
  savePersonnel,
  splitFullName,
  type PersonnelDetails,
  type PersonnelImportRow,
} from "./api/personnel";
import { EquipmentListPage } from "./pages/maintenance/EquipmentListPage";
import { ApparatusOverviewPage } from "./pages/maintenance/ApparatusOverviewPage";
import { InspectionsPage } from "./pages/maintenance/InspectionsPage";
import { ChecklistsPage } from "./pages/checklists/ChecklistsPage";
import { DashboardPage as ModuleDashboardPage } from "./pages/dashboard/DashboardPage";
import { PoliciesHomePage } from "./pages/policies/PoliciesHomePage";
import { PolicyBuilderPage } from "./pages/policies/PolicyBuilderPage";
import { PolicyLibraryPage } from "./pages/policies/PolicyLibraryPage";
import { GroupsPage } from "./pages/groups/GroupsPage";
import { NotificationBell } from "./pages/notifications/NotificationBell";
import { NotificationRulesPage } from "./pages/notifications/NotificationRulesPage";
import { NotificationSettingsPage } from "./pages/notifications/NotificationSettingsPage";
import { getMyGroups } from "./api/groups";
import { InspectionsPage as FireInspectionsPage } from "./pages/prevention/InspectionsPage";
import { PrePlansPage } from "./pages/prevention/PrePlansPage";
import { EmsReportsPage } from "./pages/ems/EmsReportsPage";
import { EmsReportFormPage } from "./pages/ems/EmsReportFormPage";
import { EmsSettingsPage } from "./pages/ems/EmsSettingsPage";
import { IncidentEhrPanel } from "./pages/ems/IncidentEhrPanel";
import { PropertiesPage } from "./pages/prevention/PropertiesPage";
import { CallMap } from "./pages/displays/CallMap";
import { DisplayBoardPage } from "./pages/displays/DisplayBoardPage";
import { DisplaysAdminPage } from "./pages/displays/DisplaysAdminPage";
import { MapMarkersPage } from "./pages/maps/MapMarkersPage";
import { MapViewPage } from "./pages/maps/MapViewPage";
import type { NarrativeTemplate } from "./narrativeBuilder";
import { NarrativeBuilderAdminPage } from "./pages/NarrativeBuilderAdminPage";
import { NerisReportFormPage as NerisReportFormPageView } from "./pages/NerisReportFormPage";
import {
  NerisFlatMultiOptionSelect,
  NerisFlatSingleOptionSelect,
} from "./NerisFlatSelects";
import { NerisGroupedOptionSelect } from "./NerisGroupedOptionSelect";
import {
  getRecurrenceIntervalDays,
  parseQualificationColorMap,
  parseQualificationOverrides,
  parseRecurrenceWeekdays,
  QUALIFICATION_COLOR_OPTIONS,
  SCHEDULE_ROW_ICON_OPTIONS,
  parseScheduleRowColor,
  parseScheduleRowIcon,
  KELLY_DAY_ADDITIONAL_FIELD_ID,
  kellyRotationEnabledFromDraft,
  hideKellyDayWhenRotationOff,
  recurrenceDisplayLabel,
  formatMonthDayYear,
  WEEKDAY_CHOICES,
  type QualificationOverrideRule,
  toDateKey,
} from "./scheduleUtils";
import { ScheduleRowLabelIcon } from "./scheduleRowLabels";
import { onSessionExpired } from "./api/http";
import { RolePermissionsPanel } from "./RolePermissionsPanel";
import { AccessEditProvider } from "./access/AccessEditProvider";
import { AccessGate, AccessPageBar, EditAccessToggle } from "./access/AccessGate";
import { ModuleSettingsGear } from "./access/ModuleSettingsGear";
import { moduleSettingsForMenu, moduleSettingsForPath } from "./access/moduleSettingsMap";
import { AdminSideLayout } from "./components/AdminSideLayout";
import { useMyPermissions } from "./useMyPermissions";

interface SessionState {
  isAuthenticated: boolean;
  username: string;
  unit: string;
  role: UserRole;
}

interface AuthPageProps {
  onLogin: (department: string, username: string, password: string) => Promise<string | null>;
}

interface ShellLayoutProps {
  session: SessionState;
  onLogout: () => void;
}

interface DashboardPageProps {
  role: UserRole;
  submenuVisibility: SubmenuVisibilityMap;
}

interface IncidentCreatePayload {
  incident_internal_id: string;
  dispatch_internal_id: string;
  incidentType: string;
  priority: string;
  stillDistrict: string;
  currentState: string;
  reportedBy: string;
  assignedUnits: string[];
  address: string;
  occupancy: string;
  callbackNumber: string;
  dispatchNotes: string;
  /** YYYY-MM-DD — maps to NERIS Incident Onset Date + receivedAt */
  incidentOnsetDate: string;
  /** HH:MM:SS (24h) — maps to NERIS Incident Onset Time */
  incidentOnsetTime: string;
  /** Free-text initial dispatch code; maps to NERIS initial_dispatch_code. */
  initialDispatchCode: string;
  /** CAD description of the call. Stored on the incident as dispatch info. */
  dispatchInfo: string;
}

interface RouteResolverProps {
  role: UserRole;
  username: string;
  incidentCalls: IncidentCallSummary[];
  onCreateIncidentCall: (payload: IncidentCreatePayload) => Promise<IncidentCallSummary>;
  onUpdateIncidentCall: (
    callNumber: string,
    patch: Partial<IncidentCallSummary>,
  ) => void;
  onSetIncidentDeleted: (
    callNumber: string,
    deleted: boolean,
    reason?: string,
  ) => void;
  workflowStates: string[];
  onSaveWorkflowStates: (nextStates: string[]) => void;
  incidentDisplaySettings: IncidentDisplaySettings;
  onSaveIncidentDisplaySettings: (nextSettings: IncidentDisplaySettings) => void;
  submenuVisibility: SubmenuVisibilityMap;
  onSaveSubmenuVisibility: (nextVisibility: SubmenuVisibilityMap) => void;
  nerisExportSettings: NerisExportSettings;
  onSaveNerisExportSettings: (nextSettings: NerisExportSettings) => void;
  apparatusFromDepartmentDetails: { unit: string; unitId: string; commonName: string; unitType: string }[];
  nerisExportHistory: NerisExportRecord[];
  setNerisExportHistory: React.Dispatch<React.SetStateAction<NerisExportRecord[]>>;
}

interface MainMenuLandingPageProps {
  menu: MainMenu;
  role: UserRole;
  submenuVisibility: SubmenuVisibilityMap;
}

interface IncidentsListPageProps {
  role: UserRole;
  incidentDisplaySettings: IncidentDisplaySettings;
  onSaveIncidentDisplaySettings: (nextSettings: IncidentDisplaySettings) => void;
  incidentCalls: IncidentCallSummary[];
  onCreateIncidentCall: (payload: IncidentCreatePayload) => Promise<IncidentCallSummary>;
}

interface IncidentCallDetailPageProps {
  callNumber: string;
  incidentCalls: IncidentCallSummary[];
  onUpdateIncidentCall: (
    callNumber: string,
    patch: Partial<IncidentCallSummary>,
  ) => void;
  onSetIncidentDeleted: (
    callNumber: string,
    deleted: boolean,
    reason?: string,
  ) => void;
}

interface NerisQueuePageProps {
  incidentCalls: IncidentCallSummary[];
}

interface MenuDisplayCardsProps {
  menu: MainMenu;
  role: UserRole;
  submenuVisibility: SubmenuVisibilityMap;
}

interface CustomizationPageProps {
  workflowStates: string[];
  onSaveWorkflowStates: (nextStates: string[]) => void;
  incidentDisplaySettings: IncidentDisplaySettings;
  onSaveIncidentDisplaySettings: (nextSettings: IncidentDisplaySettings) => void;
  submenuVisibility: SubmenuVisibilityMap;
  onSaveSubmenuVisibility: (nextVisibility: SubmenuVisibilityMap) => void;
}

interface CustomizationSectionProps {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  defaultOpen?: boolean;
}

type DisplayCardConfig = Partial<Record<MainMenuId, string[]>>;
type SubmenuVisibilityMap = Record<string, boolean>;

interface NerisDraftAidEntry {
  aidDirection: string;
  aidType: string;
  aidDepartment: string;
}

interface NerisDraftNonFdAidEntry {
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

interface NerisExportSettings {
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

type DepartmentCollectionKey =
  | "stations"
  | "apparatus"
  | "schedulerApparatus"
  | "shiftInformation"
  | "additionalFields"
  | "overtimeSetup"
  | "tradesSetup"
  | "personnel"
  | "schedulerPersonnel"
  | "personnelQualifications"
  | "kellyRotation"
  | "mutualAidDepartments"
  | "userType";

type ShiftRecurrencePreset =
  | "Daily"
  | "Every other Day"
  | "Every 2 days"
  | "Every 3 days"
  | "Custom";

interface ShiftInformationEntry {
  shiftType: string;
  shiftDuration: number;
  recurrence: ShiftRecurrencePreset;
  recurrenceCustomValue: string;
  recurrenceCustomMode: "interval" | "weekdays";
  recurrenceWeekdays: number[];
  rotationStartsOn: string;
  startTime: string;
  location: string;
}

const EMPTY_SHIFT_DRAFT: ShiftInformationEntry = {
  shiftType: "",
  shiftDuration: 0,
  recurrence: "Daily",
  recurrenceCustomValue: "",
  recurrenceCustomMode: "interval",
  recurrenceWeekdays: [],
  rotationStartsOn: "",
  startTime: "",
  location: "",
};

/** Turns 0700, 700, or 07:00 into 07:00. Returns "" when the time is not valid. */
function normalizeShiftStartTime(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  const padded = digits.length <= 2 ? `${digits.padStart(2, "0")}00` : digits.padStart(4, "0").slice(0, 4);
  const hours = Number(padded.slice(0, 2));
  const minutes = Number(padded.slice(2, 4));
  if (hours > 23 || minutes > 59) return "";
  return `${padded.slice(0, 2)}:${padded.slice(2, 4)}`;
}

function shiftStartTimeFieldValue(value: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (match) return `${match[1]}${match[2]}`;
  return value.replace(/\D/g, "").slice(0, 4);
}

function formatShiftStartTime(value: string): string {
  return shiftStartTimeFieldValue(value) || "—";
}

function seatRequirementsForMinimum(requirements: string[], minimum: number): string[] {
  const next = requirements.slice(0, Math.max(0, minimum));
  while (next.length < minimum) next.push("");
  return next;
}

function filledSeatRequirements(requirements: string[], minimum: number): string[] | null {
  let next = seatRequirementsForMinimum(requirements, minimum).map((value) => value.trim());
  const filled = next.filter(Boolean);
  const unique = [...new Set(filled)];
  if (unique.length === 1 && filled.length < minimum) {
    next = Array.from({ length: minimum }, () => unique[0]!);
  }
  if (minimum > 0 && next.some((value) => !value)) return null;
  return next;
}

function SeatRequirementFields({
  idPrefix,
  minimumPersonnel,
  requirements,
  qualifications,
  onChange,
}: {
  idPrefix: string;
  minimumPersonnel: number;
  requirements: string[];
  qualifications: string[];
  onChange: (next: string[]) => void;
}) {
  if (minimumPersonnel <= 0) return null;
  const seats = seatRequirementsForMinimum(requirements, minimumPersonnel);
  return (
    <div className="scheduler-apparatus-seats">
      {seats.map((value, index) => (
        <label key={`seat-requirement-${index}`}>
          {`Seat ${index + 1} qualification`}
          <NerisFlatSingleOptionSelect
            inputId={`${idPrefix}-seat-${index}`}
            value={value}
            options={qualifications.map((qualification) => ({ value: qualification, label: qualification }))}
            onChange={(nextValue) => {
              const next = [...seats];
              next[index] = nextValue;
              onChange(next);
            }}
            placeholder="Choose a qualification"
            searchPlaceholder="Search qualifications..."
            allowClear
            usePortal
          />
        </label>
      ))}
    </div>
  );
}

function normalizeShiftDraft(entry: ShiftInformationEntry): ShiftInformationEntry {
  const weekdays = Array.isArray(entry.recurrenceWeekdays)
    ? entry.recurrenceWeekdays.filter((day) => day >= 0 && day <= 6)
    : [];
  return {
    ...EMPTY_SHIFT_DRAFT,
    ...entry,
    startTime: entry.startTime || "",
    recurrenceCustomMode: entry.recurrenceCustomMode === "weekdays" ? "weekdays" : "interval",
    recurrenceWeekdays: weekdays,
    rotationStartsOn: /^\d{4}-\d{2}-\d{2}$/.test(String(entry.rotationStartsOn ?? "").trim())
      ? String(entry.rotationStartsOn).trim()
      : "",
  };
}

type KellyRotationUnit = "Days" | "Shifts";

interface KellyRotationEntry {
  personnel: string;
  repeatsEveryValue: number;
  repeatsEveryUnit: KellyRotationUnit;
  startsOn: string;
}

interface KellyRotationMultiAddDraft {
  shift: string;
  repeatsEveryValue: number;
  repeatsEveryUnit: KellyRotationUnit;
  startsOn: string;
  occurrenceSlots: string[][];
}

interface KellyMultiAddPendingConfirmation {
  entries: KellyRotationEntry[];
  replacements: string[];
}

interface DepartmentPersonnelRecord {
  name: string;
  shift: string;
  apparatusAssignment: string;
  station: string;
  userType: string;
  /** DD-M: credentials/qualifications from personnelQualifications list */
  qualifications: string[];
  /** Default seat on the apparatus: Officer/Lead, Operator/Driver, or BackStep. */
  seatRole?: PersonnelSeatRole;
  assignmentHistory?: PersonnelAssignmentHistoryEntry[];
}

interface DepartmentUserRecord {
  id?: string;
  name: string;
  userType: string;
  username: string;
  password: string;
}

interface MultiAddUserDraft {
  firstName: string;
  lastName: string;
  userType: string;
}

interface DepartmentStationRecord {
  name: string;
  address: string;
  city: string;
  state: string;
  phone: string;
  mobilePhone: string;
}

interface DepartmentApparatusRecord {
  unitId: string;
  commonName: string;
  unitType: string;
  make: string;
  model: string;
  year: string;
}

interface SchedulerApparatusRecord {
  apparatus: string;
  minimumPersonnel: number;
  maximumPersonnel: number;
  personnelRequirements: string[];
  station: string;
  scheduleLabelIcon: string;
  scheduleLabelColor: string;
}

const EMPTY_SCHEDULER_APPARATUS_DRAFT: SchedulerApparatusRecord = {
  apparatus: "",
  minimumPersonnel: 0,
  maximumPersonnel: 2,
  personnelRequirements: [],
  station: "",
  scheduleLabelIcon: "",
  scheduleLabelColor: "",
};

type AdditionalFieldValueMode = "text" | "personnel";

type AdditionalFieldSegmentDisplay = "none" | "info" | "trades";

interface AdditionalFieldRecord {
  id: string;
  fieldName: string;
  numberOfSlots: number;
  rowsVisible: number;
  maximumRows: number;
  valueMode: AdditionalFieldValueMode;
  personnelOverride: boolean;
  segmentedModeEnabled: boolean;
  hidden: boolean;
  segmentDisplayIn: AdditionalFieldSegmentDisplay;
}

const PROTECTED_ADDITIONAL_FIELD_IDS = new Set([
  "support-info",
  "support-kelly-day",
  "support-trade",
  "support-injured",
]);

const DEFAULT_MAXIMUM_ADDITIONAL_ROWS = 12;

function readAdditionalRowCounts(entry: {
  numberOfSlots?: unknown;
  rowsVisible?: unknown;
  maximumRows?: unknown;
}): { numberOfSlots: number; rowsVisible: number; maximumRows: number } {
  const legacySlots = Math.max(1, Math.floor(Number(entry.numberOfSlots ?? 1) || 1));
  const rowsVisible =
    entry.rowsVisible === undefined || entry.rowsVisible === null || entry.rowsVisible === ""
      ? legacySlots
      : Math.max(0, Math.floor(Number(entry.rowsVisible)) || 0);
  const maximumRows = Math.max(
    rowsVisible,
    entry.maximumRows === undefined || entry.maximumRows === null || entry.maximumRows === ""
      ? Math.max(legacySlots, DEFAULT_MAXIMUM_ADDITIONAL_ROWS)
      : Math.max(0, Math.floor(Number(entry.maximumRows)) || 0),
  );
  return { rowsVisible, maximumRows, numberOfSlots: maximumRows };
}

interface DepartmentNerisEntityOption {
  id: string;
  name: string;
  state?: string;
}

type MutualAidDepartmentSelection =
  | { kind: "neris"; nerisId: string; name: string; state: string }
  | { kind: "local"; name: string; state: string };

function parseMutualAidSelectionsFromDraft(d: Record<string, unknown>): MutualAidDepartmentSelection[] {
  const raw = d.mutualAidDepartmentSelections;
  if (Array.isArray(raw) && raw.length > 0) {
    const out: MutualAidDepartmentSelection[] = [];
    for (const e of raw) {
      if (!e || typeof e !== "object") {
        continue;
      }
      const o = e as Record<string, unknown>;
      if (o.localOnly === true) {
        const name = String(o.name ?? "").trim();
        if (name) {
          const st = String(o.state ?? "")
            .trim()
            .toUpperCase()
            .slice(0, 2);
          out.push({ kind: "local", name, state: st || "—" });
        }
        continue;
      }
      const nerisId = String(o.nerisId ?? "").trim();
      if (!/^(FD|FM)\d{8}$/.test(nerisId)) {
        continue;
      }
      const name = String(o.name ?? "").trim() || nerisId;
      const state =
        String(o.state ?? "")
          .trim()
          .toUpperCase()
          .slice(0, 2) || "Unknown";
      out.push({ kind: "neris", nerisId, name, state });
    }
    return out;
  }
  const ids = Array.isArray(d.selectedMutualAidIds)
    ? (d.selectedMutualAidIds as unknown[]).map((x) => String(x ?? "").trim())
    : [];
  return ids
    .filter((id) => /^(FD|FM)\d{8}$/.test(id))
    .map((nerisId) => ({
      kind: "neris" as const,
      nerisId,
      name: nerisId,
      state: "Unknown",
    }));
}

function mutualAidSelectionsToPayload(selections: MutualAidDepartmentSelection[]): unknown[] {
  return selections.map((s) =>
    s.kind === "local"
      ? {
          localOnly: true,
          name: s.name,
          state: s.state === "—" ? "" : s.state,
        }
      : { nerisId: s.nerisId, name: s.name, state: s.state },
  );
}

interface DepartmentCollectionDefinition {
  key: DepartmentCollectionKey;
  label: string;
  editButtonLabel: string;
  helperText: string;
}

const SESSION_STORAGE_KEY = "fire-ultimate-session";
const MANAGE_GROUPS_PATH = "/admin-functions/manage-groups";
const NOTIFICATION_RULES_PATH = "/admin-functions/notifications";
const PERSONNEL_MANAGEMENT_PATH = "/admin-functions/personnel-management";
const PERSONNEL_ACCESS_PATH = `${PERSONNEL_MANAGEMENT_PATH}/access-restrictions`;
const DISPLAY_CARD_STORAGE_KEY = "fire-ultimate-display-cards";
const WORKFLOW_STATE_STORAGE_KEY = "fire-ultimate-workflow-states";
const INCIDENT_DISPLAY_STORAGE_KEY = "fire-ultimate-incident-display";
const SUBMENU_VISIBILITY_STORAGE_KEY = "fire-ultimate-submenu-visibility";
const SHELL_SIDEBAR_WIDTH_STORAGE_KEY = "fire-ultimate-shell-sidebar-width";
const NERIS_DRAFT_STORAGE_KEY = "fire-ultimate-neris-drafts";
const NERIS_EXPORT_SETTINGS_STORAGE_KEY = "fire-ultimate-neris-export-settings";
const NERIS_EXPORT_HISTORY_STORAGE_KEY = "fire-ultimate-neris-export-history";
const INCIDENT_QUEUE_STORAGE_KEY_PREFIX = "fire-ultimate-incident-queue";
const DEPARTMENT_LOGO_DATA_URL_STORAGE_KEY = "fire-ultimate-department-logo-data-url";
const DEPARTMENT_DETAILS_STORAGE_KEY = "fire-ultimate-department-details";

const LEGACY_SESSION_STORAGE_KEYS = ["stationboss-mimic-session"] as const;
const LEGACY_DISPLAY_CARD_STORAGE_KEYS = ["stationboss-mimic-display-cards"] as const;
const LEGACY_WORKFLOW_STATE_STORAGE_KEYS = ["stationboss-mimic-workflow-states"] as const;
const LEGACY_INCIDENT_DISPLAY_STORAGE_KEYS = ["stationboss-mimic-incident-display"] as const;
const LEGACY_SUBMENU_VISIBILITY_STORAGE_KEYS = [
  "stationboss-mimic-submenu-visibility",
] as const;
const LEGACY_SHELL_SIDEBAR_WIDTH_STORAGE_KEYS = [
  "stationboss-mimic-shell-sidebar-width",
] as const;
const LEGACY_NERIS_DRAFT_STORAGE_KEYS = [
  "stationboss-mimic-neris-drafts",
] as const;
const LEGACY_NERIS_EXPORT_SETTINGS_STORAGE_KEYS = [
  "stationboss-mimic-neris-export-settings",
] as const;
const LEGACY_NERIS_EXPORT_HISTORY_STORAGE_KEYS = [
  "stationboss-mimic-neris-export-history",
] as const;

function readStorageWithMigration(
  storageKey: string,
  legacyKeys: readonly string[],
): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  const currentValue = window.localStorage.getItem(storageKey);
  if (currentValue !== null) {
    for (const legacyKey of legacyKeys) {
      window.localStorage.removeItem(legacyKey);
    }
    return currentValue;
  }

  for (const legacyKey of legacyKeys) {
    const legacyValue = window.localStorage.getItem(legacyKey);
    if (legacyValue !== null) {
      window.localStorage.setItem(storageKey, legacyValue);
      window.localStorage.removeItem(legacyKey);
      return legacyValue;
    }
  }

  return null;
}

function writeStorageValue(
  storageKey: string,
  legacyKeys: readonly string[],
  value: string,
): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(storageKey, value);
  for (const legacyKey of legacyKeys) {
    window.localStorage.removeItem(legacyKey);
  }
}

function clearStorageValue(storageKey: string, legacyKeys: readonly string[]): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(storageKey);
  for (const legacyKey of legacyKeys) {
    window.localStorage.removeItem(legacyKey);
  }
}

function normalizeStorageUserKey(username: string | null | undefined): string {
  const cleaned = String(username ?? "").trim().toLowerCase();
  return cleaned.length > 0 ? cleaned : "anonymous";
}

function getUserScopedStorageKey(baseKey: string, username: string | null | undefined): string {
  return `${baseKey}:${normalizeStorageUserKey(username)}`;
}

const EMPTY_SESSION: SessionState = {
  isAuthenticated: false,
  username: "",
  unit: "",
  role: "user",
};

const VALID_STAT_IDS = new Set<IncidentStatId>(
  INCIDENT_QUEUE_STATS.map((stat) => stat.id),
);
const VALID_CALL_FIELD_IDS = new Set<IncidentCallFieldId>(
  INCIDENT_CALL_FIELD_OPTIONS.map((field) => field.id),
);
const MIN_CALL_FIELD_WIDTH = 100;
const MAX_CALL_FIELD_WIDTH = 560;
const DEFAULT_SHELL_SIDEBAR_WIDTH = 269;
const MIN_SHELL_SIDEBAR_WIDTH = 220;
const MAX_SHELL_SIDEBAR_WIDTH = 520;
const DEFAULT_CALL_FIELD_WIDTHS: Record<IncidentCallFieldId, number> = {
  incidentType: 180,
  priority: 120,
  address: 360,
  assignedUnits: 230,
  status: 130,
  lastUpdated: 140,
};
const NERIS_QUEUE_FIELD_ORDER: IncidentCallFieldId[] = [...DEFAULT_INCIDENT_CALL_FIELD_ORDER];
type ApparatusGridFieldId = "commonName" | "unitType" | "make" | "model" | "year";
const APPARATUS_GRID_FIELD_ORDER: ApparatusGridFieldId[] = [
  "commonName",
  "unitType",
  "make",
  "model",
  "year",
];
const MIN_APPARATUS_FIELD_WIDTH = 70;
const MAX_APPARATUS_FIELD_WIDTH = 320;
const DEFAULT_APPARATUS_FIELD_WIDTHS: Record<ApparatusGridFieldId, number> = {
  commonName: 150,
  unitType: 120,
  make: 130,
  model: 130,
  year: 90,
};
type SchedulerApparatusGridFieldId =
  | "minPersonnel"
  | "maxPersonnel"
  | "personnelRequirements"
  | "station";
const SCHEDULER_APPARATUS_GRID_FIELD_ORDER: SchedulerApparatusGridFieldId[] = [
  "minPersonnel",
  "maxPersonnel",
  "personnelRequirements",
  "station",
];
const MIN_SCHEDULER_APPARATUS_FIELD_WIDTH = 70;
const MAX_SCHEDULER_APPARATUS_FIELD_WIDTH = 360;
const DEFAULT_SCHEDULER_APPARATUS_FIELD_WIDTHS: Record<SchedulerApparatusGridFieldId, number> = {
  minPersonnel: 110,
  maxPersonnel: 110,
  personnelRequirements: 210,
  station: 120,
};
type SchedulerPersonnelGridFieldId = "shift" | "apparatusAssignment" | "station" | "qualifications";
type UserTableColumnId = "name" | "username" | "userType";
const SCHEDULER_PERSONNEL_GRID_FIELD_ORDER: SchedulerPersonnelGridFieldId[] = [
  "shift",
  "apparatusAssignment",
  "station",
  "qualifications",
];
const MIN_SCHEDULER_PERSONNEL_FIELD_WIDTH = 80;
const MAX_SCHEDULER_PERSONNEL_FIELD_WIDTH = 360;
const DEFAULT_SCHEDULER_PERSONNEL_FIELD_WIDTHS: Record<SchedulerPersonnelGridFieldId, number> = {
  shift: 120,
  apparatusAssignment: 160,
  station: 120,
  qualifications: 210,
};
const MIN_USER_TABLE_COLUMN_WIDTH = 80;
const MAX_USER_TABLE_COLUMN_WIDTH = 440;
const USER_TABLE_COLUMN_IDS: UserTableColumnId[] = ["name", "username", "userType"];

/** Width that just fits the longest value or header (about 7.4 px per character at the table font size). */
function fitUserTableColumnWidth(values: string[], header: string, headerExtra = 34): number {
  const longestValue = values.reduce((longest, value) => Math.max(longest, value.length), 0);
  const width = Math.max(Math.ceil(longestValue * 7.4) + 26, Math.ceil(header.length * 7.4) + headerExtra);
  return Math.min(MAX_USER_TABLE_COLUMN_WIDTH, Math.max(MIN_USER_TABLE_COLUMN_WIDTH, width));
}
const DEFAULT_ADDITIONAL_FIELDS: AdditionalFieldRecord[] = [
  { id: "support-info", fieldName: "Info", numberOfSlots: 12, rowsVisible: 1, maximumRows: 12, valueMode: "text", personnelOverride: false, segmentedModeEnabled: false, hidden: false, segmentDisplayIn: "none" },
  { id: "support-chief-on-call", fieldName: "Chief on Call", numberOfSlots: 12, rowsVisible: 1, maximumRows: 12, valueMode: "personnel", personnelOverride: true, segmentedModeEnabled: false, hidden: false, segmentDisplayIn: "none" },
  { id: "support-vacation", fieldName: "Vacation", numberOfSlots: 12, rowsVisible: 2, maximumRows: 12, valueMode: "personnel", personnelOverride: true, segmentedModeEnabled: false, hidden: false, segmentDisplayIn: "none" },
  { id: "support-kelly-day", fieldName: "Kelly Day", numberOfSlots: 12, rowsVisible: 2, maximumRows: 12, valueMode: "personnel", personnelOverride: true, segmentedModeEnabled: false, hidden: false, segmentDisplayIn: "none" },
  { id: "support-injured", fieldName: "Injury", numberOfSlots: 12, rowsVisible: 2, maximumRows: 12, valueMode: "personnel", personnelOverride: true, segmentedModeEnabled: false, hidden: false, segmentDisplayIn: "none" },
  { id: "support-sick", fieldName: "Sick", numberOfSlots: 12, rowsVisible: 2, maximumRows: 12, valueMode: "personnel", personnelOverride: true, segmentedModeEnabled: false, hidden: false, segmentDisplayIn: "none" },
  { id: "support-other", fieldName: "Other", numberOfSlots: 12, rowsVisible: 2, maximumRows: 12, valueMode: "personnel", personnelOverride: true, segmentedModeEnabled: false, hidden: false, segmentDisplayIn: "none" },
  { id: "support-trade", fieldName: "Trades", numberOfSlots: 12, rowsVisible: 1, maximumRows: 12, valueMode: "personnel", personnelOverride: true, segmentedModeEnabled: false, hidden: false, segmentDisplayIn: "none" },
];

function normalizeAdditionalFields(raw: unknown): AdditionalFieldRecord[] {
  if (!Array.isArray(raw)) {
    return [...DEFAULT_ADDITIONAL_FIELDS];
  }
  const parsed = raw
    .map((entry, index): AdditionalFieldRecord | null => {
      if (!entry || typeof entry !== "object") return null;
      const id = String((entry as { id?: unknown }).id ?? `support-custom-${index + 1}`).trim();
      let fieldName = String((entry as { fieldName?: unknown }).fieldName ?? "").trim();
      if (id === "support-trade" && fieldName.toLowerCase() === "trade") fieldName = "Trades";
      if (id === "support-injured" && fieldName.toLowerCase() === "injured") fieldName = "Injury";
      const valueModeRaw = String((entry as { valueMode?: unknown }).valueMode ?? "personnel").trim().toLowerCase();
      const valueMode: AdditionalFieldValueMode = valueModeRaw === "text" ? "text" : "personnel";
      const { numberOfSlots, rowsVisible, maximumRows } = readAdditionalRowCounts(
        entry as { numberOfSlots?: unknown; rowsVisible?: unknown; maximumRows?: unknown },
      );
      const personnelOverride = Boolean((entry as { personnelOverride?: unknown }).personnelOverride);
      const segmentedModeEnabled = Boolean(
        (entry as { segmentedModeEnabled?: unknown }).segmentedModeEnabled,
      );
      const hidden = Boolean((entry as { hidden?: unknown }).hidden);
      const displayRaw = String((entry as { segmentDisplayIn?: unknown }).segmentDisplayIn ?? "none");
      const segmentDisplayIn: AdditionalFieldSegmentDisplay =
        displayRaw === "info" || displayRaw === "trades" ? displayRaw : "none";
      if (!fieldName) return null;
      return {
        id,
        fieldName,
        numberOfSlots,
        rowsVisible,
        maximumRows,
        valueMode,
        personnelOverride,
        segmentedModeEnabled,
        hidden,
        segmentDisplayIn,
      };
    })
    .filter((entry): entry is AdditionalFieldRecord => Boolean(entry));

  PROTECTED_ADDITIONAL_FIELD_IDS.forEach((requiredId) => {
    if (parsed.some((entry) => entry.id === requiredId)) return;
    const fallback = DEFAULT_ADDITIONAL_FIELDS.find((entry) => entry.id === requiredId);
    if (fallback) parsed.push({ ...fallback });
  });
  return parsed.length > 0 ? parsed : [...DEFAULT_ADDITIONAL_FIELDS];
}

function toAdditionalFieldId(fieldName: string): string {
  const normalized = fieldName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized ? `support-${normalized}` : "support-custom";
}
const USER_UI_PREFERENCES_FALLBACK_KEY = "__default__";

function normalizeApparatusFieldWidths(
  raw: unknown,
): Record<ApparatusGridFieldId, number> {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const next = { ...DEFAULT_APPARATUS_FIELD_WIDTHS };
  APPARATUS_GRID_FIELD_ORDER.forEach((fieldId) => {
    const candidate = Number(source[fieldId]);
    if (Number.isFinite(candidate)) {
      next[fieldId] = Math.min(
        MAX_APPARATUS_FIELD_WIDTH,
        Math.max(MIN_APPARATUS_FIELD_WIDTH, candidate),
      );
    }
  });
  return next;
}

function normalizeSchedulerApparatusFieldWidths(
  raw: unknown,
): Record<SchedulerApparatusGridFieldId, number> {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const next = { ...DEFAULT_SCHEDULER_APPARATUS_FIELD_WIDTHS };
  SCHEDULER_APPARATUS_GRID_FIELD_ORDER.forEach((fieldId) => {
    const candidate = Number(source[fieldId]);
    if (Number.isFinite(candidate)) {
      next[fieldId] = Math.min(
        MAX_SCHEDULER_APPARATUS_FIELD_WIDTH,
        Math.max(MIN_SCHEDULER_APPARATUS_FIELD_WIDTH, candidate),
      );
    }
  });
  return next;
}

function normalizeSchedulerPersonnelFieldWidths(
  raw: unknown,
): Record<SchedulerPersonnelGridFieldId, number> {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const next = { ...DEFAULT_SCHEDULER_PERSONNEL_FIELD_WIDTHS };
  SCHEDULER_PERSONNEL_GRID_FIELD_ORDER.forEach((fieldId) => {
    const candidate = Number(source[fieldId]);
    if (Number.isFinite(candidate)) {
      next[fieldId] = Math.min(
        MAX_SCHEDULER_PERSONNEL_FIELD_WIDTH,
        Math.max(MIN_SCHEDULER_PERSONNEL_FIELD_WIDTH, candidate),
      );
    }
  });
  return next;
}

/** Only widths a person dragged; other columns fit their content. */
function normalizeUserTableColumnWidths(
  raw: unknown,
): Partial<Record<UserTableColumnId, number>> {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const next: Partial<Record<UserTableColumnId, number>> = {};
  USER_TABLE_COLUMN_IDS.forEach((columnId) => {
    const candidate = Number(source[columnId]);
    if (source[columnId] !== undefined && Number.isFinite(candidate)) {
      next[columnId] = Math.min(
        MAX_USER_TABLE_COLUMN_WIDTH,
        Math.max(MIN_USER_TABLE_COLUMN_WIDTH, candidate),
      );
    }
  });
  return next;
}

function normalizeApparatusFieldOrder(raw: unknown): ApparatusGridFieldId[] {
  if (!Array.isArray(raw)) {
    return [...APPARATUS_GRID_FIELD_ORDER];
  }
  const parsed = raw.filter((value): value is ApparatusGridFieldId =>
    APPARATUS_GRID_FIELD_ORDER.includes(value as ApparatusGridFieldId),
  );
  const unique = Array.from(new Set(parsed));
  if (unique.length !== APPARATUS_GRID_FIELD_ORDER.length) {
    return [...APPARATUS_GRID_FIELD_ORDER];
  }
  return unique;
}
const DEPARTMENT_COLLECTION_DEFINITIONS: DepartmentCollectionDefinition[] = [
  {
    key: "stations",
    label: "Stations",
    editButtonLabel: "Edit Stations",
    helperText: "",
  },
  {
    key: "apparatus",
    label: "Department Apparatus",
    editButtonLabel: "Edit Department Apparatus",
    helperText: "",
  },
  {
    key: "shiftInformation",
    label: "Shift Information",
    editButtonLabel: "Edit Shift Information",
    helperText: "",
  },
  {
    key: "personnel",
    label: "Users",
    editButtonLabel: "Edit Users",
    helperText: "",
  },
  {
    key: "schedulerPersonnel",
    label: "Personnel",
    editButtonLabel: "Edit Personnel",
    helperText: "",
  },
  {
    key: "schedulerApparatus",
    label: "Scheduler Apparatus",
    editButtonLabel: "Edit Scheduler Apparatus",
    helperText: "",
  },
  {
    key: "additionalFields",
    label: "Additional Fields",
    editButtonLabel: "Edit Additional Fields",
    helperText: "",
  },
  {
    key: "overtimeSetup",
    label: "Overtime Setup",
    editButtonLabel: "Edit Overtime Setup",
    helperText: "",
  },
  {
    key: "tradesSetup",
    label: "Schedule Setup",
    editButtonLabel: "Edit Schedule Setup",
    helperText: "",
  },
  {
    key: "personnelQualifications",
    label: "Personnel Qualifications",
    editButtonLabel: "Edit Personnel Qualifications",
    helperText: "",
  },
  {
    key: "kellyRotation",
    label: "Kelly Rotation",
    editButtonLabel: "Edit Kelly Rotation",
    helperText: "",
  },
  {
    key: "mutualAidDepartments",
    label: "Mutual Aid Departments",
    editButtonLabel: "Edit Mutual Aid Departments",
    helperText: "",
  },
  {
    key: "userType",
    label: "User Type",
    editButtonLabel: "Edit User Type",
    helperText: "",
  },
];
const SHIFT_RECURRENCE_PRESET_OPTIONS: ShiftRecurrencePreset[] = [
  "Daily",
  "Every other Day",
  "Every 2 days",
  "Every 3 days",
  "Custom",
];
const DEFAULT_USER_TYPE_VALUES = ["Super Admin", "Admin", "Sub Admin", "Secretary", "User"];

/** Super Admin is only visible in staging (so you can assign super admins); hidden in production. */
function getVisibleUserTypeOptions(options: string[]): string[] {
  if (typeof window === "undefined") return options.filter((t) => t !== "Super Admin");
  const isStaging =
    import.meta.env.DEV || window.location.hostname.includes("staging");
  return isStaging ? options : options.filter((t) => t !== "Super Admin");
}

const GMT_TIMEZONE_OPTIONS = [
  "GMT-05:00 Eastern",
  "GMT-06:00 Central",
  "GMT-07:00 Mountain",
  "GMT-08:00 Pacific",
] as const;
const DEPARTMENT_ENTITY_FALLBACK_OPTIONS: DepartmentNerisEntityOption[] = [
  { id: "FD00001001", name: "Fallback Fire Department 1", state: "Unknown" },
  { id: "FD00001002", name: "Fallback Fire Department 2", state: "Unknown" },
  { id: "FD00001003", name: "Fallback Fire Department 3", state: "Unknown" },
];

type IncidentSetupRequiredFieldKey =
  | "incidentType"
  | "priority"
  | "stillDistrict"
  | "currentState"
  | "reportedBy"
  | "assignedUnits"
  | "address"
  | "occupancy"
  | "callbackNumber"
  | "incidentNumber"
  | "dispatchNumber"
  | "dispatchNotes";

interface IncidentsSetupConfig {
  incidentTypeOptions: string[];
  priorityOptions: string[];
  stillDistrictOptions: string[];
  currentStateOptions: string[];
  reportedByMode: "fill-in" | "dropdown";
  reportedByOptions: string[];
  requiredFields: Record<IncidentSetupRequiredFieldKey, boolean>;
  visibleFields: Record<IncidentSetupRequiredFieldKey, boolean>;
}

const DEFAULT_PERSON_AFFILIATION_OPTIONS = ["driver", "passenger", "billing owner", "maintenance"];

function normalizePersonAffiliationOptions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_PERSON_AFFILIATION_OPTIONS];
  const options = Array.from(
    new Set(raw.map((value) => String(value ?? "").trim()).filter((value) => value.length > 0)),
  );
  return options.length > 0 ? options : [...DEFAULT_PERSON_AFFILIATION_OPTIONS];
}

const DEFAULT_INCIDENTS_SETUP_CONFIG: IncidentsSetupConfig = {
  incidentTypeOptions: ["FIRE", "EMS", "RESCUE", "SERVICE"],
  priorityOptions: ["1", "2", "3", "4"],
  stillDistrictOptions: ["District 1", "District 2", "District 3"],
  currentStateOptions: ["Draft", "Dispatched", "Enroute", "On scene", "Cleared"],
  reportedByMode: "fill-in",
  reportedByOptions: [],
  requiredFields: {
    incidentType: false,
    priority: false,
    stillDistrict: false,
    currentState: false,
    reportedBy: false,
    assignedUnits: false,
    address: false,
    occupancy: false,
    callbackNumber: false,
    incidentNumber: false,
    dispatchNumber: false,
    dispatchNotes: false,
  },
  visibleFields: {
    incidentType: true,
    priority: true,
    stillDistrict: true,
    currentState: true,
    reportedBy: true,
    assignedUnits: true,
    address: true,
    occupancy: true,
    callbackNumber: true,
    incidentNumber: true,
    dispatchNumber: true,
    dispatchNotes: true,
  },
};

const INCIDENTS_REQUIRED_FIELD_ORDER: IncidentSetupRequiredFieldKey[] = [
  "incidentType",
  "priority",
  "stillDistrict",
  "currentState",
  "reportedBy",
  "assignedUnits",
  "address",
  "occupancy",
  "callbackNumber",
  "incidentNumber",
  "dispatchNumber",
  "dispatchNotes",
];

const INCIDENTS_SETUP_FIELD_LABELS: Record<IncidentSetupRequiredFieldKey, string> = {
  incidentType: "Incident Type",
  priority: "Priority",
  stillDistrict: "Still District",
  currentState: "Status",
  reportedBy: "Reported By",
  assignedUnits: "Assigned Units",
  address: "Address",
  occupancy: "Occupancy",
  callbackNumber: "Callback Number",
  incidentNumber: "Incident Number",
  dispatchNumber: "Dispatch Number",
  dispatchNotes: "Dispatch Notes",
};

interface IncidentSetupFieldCardDefinition {
  key: IncidentSetupRequiredFieldKey;
  editButtonLabel?: string;
  optionsKey?: IncidentSetupOptionsKey;
}

type IncidentSetupOptionsKey =
  | "incidentTypeOptions"
  | "priorityOptions"
  | "stillDistrictOptions"
  | "currentStateOptions"
  | "reportedByOptions";

const INCIDENTS_SETUP_FIELD_CARDS: IncidentSetupFieldCardDefinition[] = [
  { key: "incidentType", editButtonLabel: "Edit Incident Type", optionsKey: "incidentTypeOptions" },
  { key: "priority", editButtonLabel: "Edit Priority", optionsKey: "priorityOptions" },
  { key: "stillDistrict", editButtonLabel: "Edit Still District", optionsKey: "stillDistrictOptions" },
  { key: "currentState", editButtonLabel: "Edit Status", optionsKey: "currentStateOptions" },
  { key: "reportedBy", editButtonLabel: "Edit Reported By", optionsKey: "reportedByOptions" },
  { key: "assignedUnits" },
  { key: "address" },
  { key: "occupancy" },
  { key: "callbackNumber" },
  { key: "incidentNumber" },
  { key: "dispatchNumber" },
  { key: "dispatchNotes" },
];

const INCIDENT_CALL_FIELD_TO_SETUP_FIELD: Partial<
  Record<IncidentCallFieldId, IncidentSetupRequiredFieldKey>
> = {
  incidentType: "incidentType",
  priority: "priority",
  address: "address",
  assignedUnits: "assignedUnits",
};

function readDepartmentDetailsDraft(): Record<string, unknown> {
  if (typeof window === "undefined") {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(DEPARTMENT_DETAILS_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function normalizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return Array.from(
    new Set(
      raw
        .map((value) => String(value ?? "").trim())
        .filter((value) => value.length > 0),
    ),
  );
}

function normalizeIncidentsSetupConfig(raw: unknown): IncidentsSetupConfig {
  const source: Record<string, unknown> =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const requiredSource =
    source.requiredFields &&
    typeof source.requiredFields === "object" &&
    !Array.isArray(source.requiredFields)
      ? (source.requiredFields as Record<string, unknown>)
      : {};
  const visibleSource =
    source.visibleFields &&
    typeof source.visibleFields === "object" &&
    !Array.isArray(source.visibleFields)
      ? (source.visibleFields as Record<string, unknown>)
      : {};
  const requiredFields = INCIDENTS_REQUIRED_FIELD_ORDER.reduce(
    (accumulator, key) => {
      accumulator[key] = Boolean(requiredSource[key]);
      return accumulator;
    },
    { ...DEFAULT_INCIDENTS_SETUP_CONFIG.requiredFields } as Record<
      IncidentSetupRequiredFieldKey,
      boolean
    >,
  );
  const visibleFields = INCIDENTS_REQUIRED_FIELD_ORDER.reduce(
    (accumulator, key) => {
      accumulator[key] =
        key in visibleSource
          ? Boolean(visibleSource[key])
          : DEFAULT_INCIDENTS_SETUP_CONFIG.visibleFields[key];
      return accumulator;
    },
    { ...DEFAULT_INCIDENTS_SETUP_CONFIG.visibleFields } as Record<
      IncidentSetupRequiredFieldKey,
      boolean
    >,
  );
  const reportedByMode =
    String(source.reportedByMode ?? "").trim().toLowerCase() === "dropdown"
      ? "dropdown"
      : "fill-in";
  return {
    incidentTypeOptions:
      normalizeStringArray(source.incidentTypeOptions).length > 0
        ? normalizeStringArray(source.incidentTypeOptions)
        : [...DEFAULT_INCIDENTS_SETUP_CONFIG.incidentTypeOptions],
    priorityOptions:
      normalizeStringArray(source.priorityOptions).length > 0
        ? normalizeStringArray(source.priorityOptions)
        : [...DEFAULT_INCIDENTS_SETUP_CONFIG.priorityOptions],
    stillDistrictOptions:
      normalizeStringArray(source.stillDistrictOptions).length > 0
        ? normalizeStringArray(source.stillDistrictOptions)
        : [...DEFAULT_INCIDENTS_SETUP_CONFIG.stillDistrictOptions],
    currentStateOptions:
      normalizeStringArray(source.currentStateOptions).length > 0
        ? normalizeStringArray(source.currentStateOptions)
        : [...DEFAULT_INCIDENTS_SETUP_CONFIG.currentStateOptions],
    reportedByMode,
    reportedByOptions: normalizeStringArray(source.reportedByOptions),
    requiredFields,
    visibleFields,
  };
}

function readIncidentsSetupConfigFromDraft(): IncidentsSetupConfig {
  const draft = readDepartmentDetailsDraft();
  return normalizeIncidentsSetupConfig(draft.incidentsSetup);
}

/** Admin-selected NERIS field IDs to treat as required (default [] for new tenants). */
function readNerisRequiredFieldOverridesFromDraft(): string[] {
  const draft = readDepartmentDetailsDraft();
  const raw = draft.nerisRequiredFieldOverrides;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((id) => String(id ?? "").trim())
    .filter((id) => id.length > 0);
}

/** Whether Narrative Builder is enabled (Phase 3); from department details. */
function readNarrativeBuilderEnabledFromDraft(): boolean {
  const draft = readDepartmentDetailsDraft();
  const v = draft.narrativeBuilderEnabled;
  return v === true || v === "true";
}

/** Narrative Builder templates (Phase 2); from department details. */
function readNarrativeTemplatesFromDraft(): NarrativeTemplate[] {
  const draft = readDepartmentDetailsDraft();
  const raw = draft.narrativeTemplates;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((t): t is NarrativeTemplate => t && typeof t === "object" && Array.isArray((t as NarrativeTemplate).segments))
    .map((t) => ({
      id: String((t as NarrativeTemplate).id ?? ""),
      name: String((t as NarrativeTemplate).name ?? "").trim() || "Unnamed",
      segments: (t as NarrativeTemplate).segments ?? [],
    }));
}

/** Whether Schedule Settings is enabled for this tenant. */
function readSchedulerEnabledFromDraft(): boolean {
  const draft = readDepartmentDetailsDraft();
  const v = draft.schedulerEnabled;
  return v === true || v === "true";
}

function readApparatusOptionsFromDraft(): NerisValueOption[] {
  const draft = normalizeDepartmentDraft(readDepartmentDetailsDraft());
  const records = Array.isArray(draft.masterApparatusRecords)
    ? (draft.masterApparatusRecords as DepartmentApparatusRecord[])
    : [];
  return records
    .map((record) => ({
      value: String(record.commonName || record.unitId || "").trim(),
      label: String(record.commonName || record.unitId || "").trim(),
    }))
    .filter((option) => option.value.length > 0);
}

/** Apparatus from Department Details for NERIS Resources (unit + unitType for auto-fill). Keys by both unitId and commonName so Unit Type resolves whether dropdown shows unitId or commonName. */
function readApparatusFromDepartmentDetails(): {
  unit: string;
  unitId: string;
  commonName: string;
  unitType: string;
}[] {
  const draft = normalizeDepartmentDraft(readDepartmentDetailsDraft());
  const records = Array.isArray(draft.masterApparatusRecords)
    ? (draft.masterApparatusRecords as DepartmentApparatusRecord[])
    : [];
  return records
    .map((record) => {
      const unitId = String(record.unitId ?? "").trim();
      const commonName = String(record.commonName ?? "").trim();
      const unit = commonName || unitId;
      const unitType = String(record.unitType ?? "").trim();
      return { unit, unitId, commonName, unitType };
    })
    .filter((entry) => entry.unit.length > 0);
}

function normalizeDepartmentDraft(raw: Record<string, unknown>): Record<string, unknown> {
  const d = raw && typeof raw === "object" ? raw : {};
  const legacyApparatusRaw = d.apparatusRecords;
  const legacyMaxByUnitType = (unitTypeRaw: unknown): number => {
    const t = String(unitTypeRaw ?? "").toUpperCase();
    if (t.includes("AMB")) return 3;
    if (t.includes("ENGINE")) return 4;
    if (t.includes("LADDER") || t.includes("TOWER")) return 2;
    if (t.includes("CHIEF") || t.includes("COMMAND") || t.includes("CAR")) return 1;
    return 2;
  };
  const legacyApparatusRecords = Array.isArray(legacyApparatusRaw)
    ? legacyApparatusRaw
        .map((entry: Record<string, unknown>) => ({
          unitId: String(entry?.unitId ?? "").trim(),
          commonName: String(entry?.commonName ?? entry?.unitId ?? "").trim(),
          unitType: String(entry?.unitType ?? "").trim(),
          make: String(entry?.make ?? "").trim(),
          model: String(entry?.model ?? "").trim(),
          year: String(entry?.year ?? "").trim(),
          minimumPersonnel: Number(entry?.minimumPersonnel ?? 0) || 0,
          personnelRequirements: Array.isArray(entry?.personnelRequirements)
            ? (entry.personnelRequirements as string[]).filter((q): q is string => typeof q === "string")
            : [],
          station: String(entry?.station ?? "").trim(),
        }))
        .filter((entry) => entry.unitId.length > 0 || entry.commonName.length > 0)
    : [];
  const masterApparatusRaw = d.masterApparatusRecords;
  const masterApparatusRecords = Array.isArray(masterApparatusRaw)
    ? masterApparatusRaw
        .map((entry: Record<string, unknown>) => ({
          unitId: String(entry?.unitId ?? "").trim(),
          commonName: String(entry?.commonName ?? "").trim(),
          unitType: String(entry?.unitType ?? "").trim(),
          make: String(entry?.make ?? "").trim(),
          model: String(entry?.model ?? "").trim(),
          year: String(entry?.year ?? "").trim(),
        }))
        .filter((entry) => entry.unitId.length > 0 || entry.commonName.length > 0)
    : legacyApparatusRecords.map((entry) => ({
        unitId: entry.unitId,
        commonName: entry.commonName,
        unitType: entry.unitType,
        make: entry.make,
        model: entry.model,
        year: entry.year,
      }));
  const schedulerApparatusRaw = d.schedulerApparatusRecords;
  const schedulerApparatusRecords = Array.isArray(schedulerApparatusRaw)
    ? schedulerApparatusRaw
        .map((entry: Record<string, unknown>) => {
          const minimumPersonnel = Number(entry?.minimumPersonnel ?? 0) || 0;
          const maximumCandidate =
            Number(entry?.maximumPersonnel ?? entry?.maxPersonnel ?? minimumPersonnel) || 0;
          return {
            apparatus: String(entry?.apparatus ?? "").trim(),
            minimumPersonnel,
            maximumPersonnel: Math.max(minimumPersonnel, maximumCandidate || 2),
            personnelRequirements: Array.isArray(entry?.personnelRequirements)
              ? (entry.personnelRequirements as string[]).filter((q): q is string => typeof q === "string")
              : [],
            station: String(entry?.station ?? "").trim(),
            scheduleLabelIcon: parseScheduleRowIcon(entry?.scheduleLabelIcon),
            scheduleLabelColor: parseScheduleRowColor(entry?.scheduleLabelColor),
          };
        })
        .filter((entry) => entry.apparatus.length > 0)
    : legacyApparatusRecords.map((entry) => {
        const minimumPersonnel = entry.minimumPersonnel;
        const maximumPersonnel = Math.max(
          minimumPersonnel,
          legacyMaxByUnitType(entry.unitType),
        );
        return {
          apparatus: entry.commonName || entry.unitId,
          minimumPersonnel,
          maximumPersonnel,
          personnelRequirements: entry.personnelRequirements,
          station: entry.station,
          scheduleLabelIcon: "",
          scheduleLabelColor: "",
        };
      });
  const additionalFields = normalizeAdditionalFields(d.additionalFields);
  const personnelRaw = d.personnelRecords;
  const legacySchedulerRecords = Array.isArray(personnelRaw)
    ? personnelRaw.map((entry: Record<string, unknown>) => ({
        name: String(entry?.name ?? ""),
        shift: String(entry?.shift ?? ""),
        apparatusAssignment: String(entry?.apparatusAssignment ?? ""),
        station: String(entry?.station ?? ""),
        userType: String(entry?.userType ?? ""),
        qualifications: Array.isArray(entry?.qualifications)
          ? (entry.qualifications as string[]).filter((q): q is string => typeof q === "string")
          : [],
      }))
    : [];
  const userRecordsRaw = d.userRecords;
  const userRecords = Array.isArray(userRecordsRaw)
    ? userRecordsRaw
        .map((entry: Record<string, unknown>) => ({
          name: String(entry?.name ?? "").trim(),
          userType: String(entry?.userType ?? "").trim(),
          username: String(entry?.username ?? "").trim(),
          password: String(entry?.password ?? ""),
        }))
        .filter((entry) => entry.name.length > 0)
    : legacySchedulerRecords
        .map((entry) => ({
          name: String(entry.name ?? "").trim(),
          userType: String(entry.userType ?? "").trim(),
          username: "",
          password: "",
        }))
        .filter((entry) => entry.name.length > 0);
  const schedulerRaw = d.schedulerPersonnelRecords;
  const schedulerPersonnelSeed = Array.isArray(schedulerRaw)
    ? schedulerRaw.map((entry: Record<string, unknown>) => ({
        name: String(entry?.name ?? ""),
        shift: String(entry?.shift ?? ""),
        apparatusAssignment: String(entry?.apparatusAssignment ?? ""),
        station: String(entry?.station ?? ""),
        userType: String(entry?.userType ?? ""),
        qualifications: Array.isArray(entry?.qualifications)
          ? (entry.qualifications as string[]).filter((q): q is string => typeof q === "string")
          : [],
        seatRole: parsePersonnelSeatRole(entry?.seatRole),
        assignmentHistory: parsePersonnelAssignmentHistory(entry?.assignmentHistory),
      }))
    : legacySchedulerRecords;
  const schedulerByName = new Map(
    schedulerPersonnelSeed
      .map((entry) => [entry.name.trim().toLocaleLowerCase(), entry] as const)
      .filter(([name]) => name.length > 0),
  );
  const schedulerSeedUsers =
    userRecords.length > 0
      ? userRecords
      : schedulerPersonnelSeed
          .map((entry) => ({
            name: String(entry.name ?? "").trim(),
            userType: String(entry.userType ?? "").trim(),
            username: "",
            password: "",
          }))
          .filter((entry) => entry.name.length > 0);
  const schedulerPersonnelRecords = schedulerSeedUsers
    .map((user) => {
      const normalizedName = user.name.trim();
      const match = schedulerByName.get(normalizedName.toLocaleLowerCase());
      if (match) {
        return { ...match, name: normalizedName, userType: user.userType };
      }
      return {
        name: normalizedName,
        shift: "",
        apparatusAssignment: "",
        station: "",
        userType: user.userType,
        qualifications: [],
      } satisfies DepartmentPersonnelRecord;
    })
    .filter((entry) => entry.name.length > 0);
  const kellyRaw = d.kellyRotations;
  const kellyRotations = Array.isArray(kellyRaw)
    ? kellyRaw
        .map((entry) => {
          if (!entry || typeof entry !== "object") return null;
          const repeatsEveryValue = Number((entry as { repeatsEveryValue?: unknown }).repeatsEveryValue);
          const repeatsEveryUnitRaw = String((entry as { repeatsEveryUnit?: unknown }).repeatsEveryUnit ?? "Shifts");
          const repeatsEveryUnit: KellyRotationUnit =
            repeatsEveryUnitRaw === "Days" ? "Days" : "Shifts";
          return {
            personnel: String((entry as { personnel?: unknown }).personnel ?? ""),
            repeatsEveryValue: Number.isFinite(repeatsEveryValue) && repeatsEveryValue > 0 ? repeatsEveryValue : 1,
            repeatsEveryUnit,
            startsOn: String((entry as { startsOn?: unknown }).startsOn ?? ""),
          } satisfies KellyRotationEntry;
        })
        .filter((entry): entry is KellyRotationEntry => Boolean(entry))
    : [];
  const schedulerEnabled =
    typeof d.schedulerEnabled === "boolean"
      ? d.schedulerEnabled
      : schedulerPersonnelRecords.length > 0 || kellyRotations.length > 0;
  const standardOvertimeSlot = Math.max(
    1,
    Math.floor(Number(d.standardOvertimeSlot ?? 24) || 24),
  );
  return {
    ...d,
    masterApparatusRecords,
    schedulerApparatusRecords,
    userRecords,
    schedulerPersonnelRecords,
    additionalFields,
    standardOvertimeSlot,
    schedulerEnabled,
    kellyRotations,
  };
}

const NERIS_REPORT_STATUS_BY_CALL: Record<string, string> = {
  "D-260218-101": "In Review",
  "D-260218-099": "Draft",
  "D-260218-094": "Ready for Review",
  "D-260218-089": "Draft",
  "D-260218-082": "Approved",
};
const SCHEDULE_STAFFING_BY_UNIT_ID: Record<string, string> = {};
const RESOURCE_PERSONNEL_OPTIONS: NerisValueOption[] = [
  { value: "ALEX_JOHNSON", label: "Alex Johnson" },
  { value: "BROOKE_MILLER", label: "Brooke Miller" },
  { value: "CAMERON_DIAZ", label: "Cameron Diaz" },
  { value: "DANIEL_REED", label: "Daniel Reed" },
  { value: "EMERY_PARK", label: "Emery Park" },
  { value: "FRANKIE_MOORE", label: "Frankie Moore" },
  { value: "GRAYSON_LEE", label: "Grayson Lee" },
  { value: "HARPER_YOUNG", label: "Harper Young" },
];
const RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS: NerisValueOption[] = [
  { value: "YES", label: "Yes" },
  { value: "NO", label: "No" },
  { value: "UNKNOWN", label: "Unknown" },
];
const RISK_REDUCTION_YES_NO_OPTIONS: NerisValueOption[] = [
  { value: "YES", label: "Yes" },
  { value: "NO", label: "No" },
];
const RISK_REDUCTION_SMOKE_ALARM_TYPE_OPTIONS: NerisValueOption[] = [
  { value: "BED_SHAKER", label: "Bed Shaker" },
  { value: "COMBINATION_SMOKE_CO", label: "Combination (smoke / CO)" },
  { value: "HARD_OF_HEARING_STROBE", label: "Hard of hearing with strobe" },
  { value: "HARDWIRED", label: "Hardwired" },
  { value: "INTERCONNECTED", label: "Interconnected" },
  { value: "LONG_LIFE_BATTERY_POWERED", label: "Long Life Battery Powered" },
  { value: "REPLACEABLE_BATTERY_POWERED", label: "Replaceable Battery Powered" },
  { value: "UNKNOWN", label: "Unknown" },
];
const RISK_REDUCTION_FIRE_ALARM_TYPE_OPTIONS: NerisValueOption[] = [
  { value: "AUTOMATIC", label: "Automatic" },
  { value: "MANUAL", label: "Manual" },
  { value: "MANUAL_AND_AUTOMATIC", label: "Manual and Automatic" },
];
const RISK_REDUCTION_OTHER_ALARM_TYPE_OPTIONS: NerisValueOption[] = [
  { value: "CARBON_MONOXIDE", label: "Carbon Monoxide" },
  { value: "HEAT_DETECTOR", label: "Heat Detector" },
  { value: "NATURAL_GAS", label: "Natural Gas" },
  { value: "OTHER_CHEMICAL_DETECTOR", label: "Other Chemical Detector" },
];
const RISK_REDUCTION_COOKING_SUPPRESSION_TYPE_OPTIONS: NerisValueOption[] = [
  { value: "COMMERCIAL_HOOD_SUPPRESSION", label: "Commercial Hood Suppression" },
  { value: "ELECTRIC_POWER_CUTOFF_DEVICE", label: "Electric Power Cutoff Device" },
  {
    value: "RESIDENTIAL_HOOD_MOUNTED_SUPPRESSION_DEVICE",
    label: "Residential Hood Mounted Suppression Device",
  },
  { value: "TEMPERATURE_LIMITING_STOVE_BURNER", label: "Temperature limiting Stove Burner" },
  { value: "OTHER", label: "Other" },
];
const RISK_REDUCTION_SUPPRESSION_COVERAGE_OPTIONS: NerisValueOption[] = [
  { value: "FULL", label: "Full" },
  { value: "PARTIAL", label: "Partial" },
  { value: "UNKNOWN", label: "Unknown" },
];
const NERIS_INCIDENT_ID_PATTERN = /^FD\d{8}\|[\w\-:]+\|\d{10}$/;
const NERIS_AID_DEPARTMENT_ID_PATTERN = /^(FD|FM)\d{8}$/;
const NERIS_PROXY_MAPPED_FORM_FIELD_IDS = new Set<string>([
  "incident_internal_id",
  "dispatch_internal_id",
  "fd_neris_id",
  "incident_neris_id",
  "primary_incident_type",
  "additional_incident_types",
  "special_incident_modifiers",
  "incident_actions_taken",
  "incident_noaction",
  "incident_people_present",
  "incident_displaced_number",
  "incident_displaced_cause",
  "narrative_outcome",
  "narrative_obstacles",
  "incident_time_call_create",
  "incident_time_call_answered",
  "incident_time_call_arrival",
  "incident_onset_date",
  "incident_onset_time",
  "incident_location_address",
  "dispatch_location_address",
  "location_place_type",
  "location_use_primary",
  "location_use_secondary",
  "location_in_use",
  "location_used_as_intended",
  "location_vacancy_cause",
  "incident_location_state",
  "incident_location_zip",
  "location_country",
  "location_direction_of_travel",
  "location_cross_street_type",
  "location_cross_street_name",
  "location_county",
  "dispatch_center_id",
  "dispatch_determinate_code",
  "initial_dispatch_code",
  "dispatch_final_disposition",
  "dispatch_automatic_alarm",
  "incident_has_aid",
  "incident_aid_agency_type",
  "incident_aid_direction",
  "incident_aid_type",
  "incident_aid_department_name",
  "incident_aid_nonfd",
  "resource_units_json",
  "resource_primary_unit_id",
  "resource_primary_unit_response_mode",
  "resource_additional_units",
  "resource_primary_unit_staffing",
  "emerging_haz_electrocution_items_json",
  "emerging_haz_power_generation_items_json",
  "medical_patient_care_report_id",
  "medical_patient_care_evaluation",
  "medical_patient_status",
  "medical_transport_disposition",
  "medical_patient_count",
]);

function normalizePath(pathname: string): string {
  if (pathname === "/") {
    return pathname;
  }
  return pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

function toToneClass(tone: Tone): string {
  return `tone tone-${tone}`;
}

function toneFromState(state: string): Tone {
  const normalized = state.trim().toLowerCase();
  if (normalized.includes("clear")) {
    return "positive";
  }
  if (normalized.includes("transport")) {
    return "neutral";
  }
  if (normalized.includes("scene")) {
    return "warning";
  }
  if (normalized.includes("enroute") || normalized.includes("dispatched")) {
    return "warning";
  }
  return "neutral";
}

function toneFromNerisStatus(status: string): Tone {
  const normalized = status.trim().toLowerCase();
  if (
    normalized.includes("exported") ||
    normalized.includes("submitted") ||
    normalized.includes("ready") ||
    normalized.includes("approved")
  ) {
    return "positive";
  }
  if (normalized.includes("review")) {
    return "warning";
  }
  if (normalized.includes("draft") || normalized.includes("missing")) {
    return "critical";
  }
  return "neutral";
}

function normalizeNerisEnumValue(raw: string): string {
  if (raw.includes("||")) {
    return raw;
  }
  return raw
    .split(":")
    .map((segment) => segment.trim())
    .join("||");
}

interface ParsedImportedLocationValues {
  locationState: string;
  locationCountry: string;
  locationPostalCode: string;
  locationCounty: string;
}

function parseImportedLocationValues(
  address: string,
  stateOptionValues: Set<string>,
  countryOptionValues: Set<string>,
): ParsedImportedLocationValues {
  const trimmedAddress = address.trim();
  if (!trimmedAddress || trimmedAddress === "No imported address available.") {
    return {
      locationState: "",
      locationCountry: countryOptionValues.has("US") ? "US" : "",
      locationPostalCode: "",
      locationCounty: "",
    };
  }

  const segments = trimmedAddress
    .split(",")
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);
  const postalMatch = trimmedAddress.match(/\b\d{5}(?:-\d{4})?\b/);
  const locationPostalCode = postalMatch?.[0] ?? "";
  const stateCandidates = Array.from(trimmedAddress.toUpperCase().matchAll(/\b[A-Z]{2}\b/g))
    .map((match) => match[0] ?? "")
    .filter((candidate) => candidate.length > 0);
  const locationState =
    [...stateCandidates].reverse().find((candidate) => stateOptionValues.has(candidate)) ?? "";

  let locationCountry = countryOptionValues.has("US") ? "US" : "";
  const lastSegment = segments[segments.length - 1]?.toUpperCase() ?? "";
  if (lastSegment === "USA" || lastSegment === "UNITED STATES") {
    locationCountry = countryOptionValues.has("US") ? "US" : "";
  } else {
    const countryCandidates = Array.from(lastSegment.matchAll(/\b[A-Z]{2}\b/g))
      .map((match) => match[0] ?? "")
      .filter((candidate) => candidate.length > 0);
    const matchedCountry = countryCandidates.find((candidate) =>
      countryOptionValues.has(candidate),
    );
    if (matchedCountry) {
      locationCountry = matchedCountry;
    }
  }

  let locationCounty = segments.find((segment) => /county/i.test(segment)) ?? "";
  if (!locationCounty && segments.length >= 2) {
    locationCounty = segments[1] ?? "";
  }
  locationCounty = locationCounty
    .replace(/\b\d{5}(?:-\d{4})?\b/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  return {
    locationState,
    locationCountry,
    locationPostalCode,
    locationCounty,
  };
}

function parseAssignedUnits(value: string): string[] {
  return value
    .split(",")
    .map((unit) => unit.trim())
    .filter((unit) => unit.length > 0);
}

function inferResourceUnitTypeValue(
  unitId: string,
  sourceUnitType: string | undefined,
  unitTypeOptions: NerisValueOption[],
): string {
  const optionValues = new Set(unitTypeOptions.map((option) => option.value));
  const normalizedSourceType = sourceUnitType?.trim().toLowerCase() ?? "";
  const normalizedUnitId = unitId.trim().toLowerCase();
  const preferred: string[] = [];

  if (normalizedSourceType.includes("engine")) {
    preferred.push("ENGINE_STRUCT");
  }
  if (
    normalizedSourceType.includes("ladder") ||
    normalizedSourceType.includes("truck")
  ) {
    preferred.push("TRUCK");
  }
  if (normalizedSourceType.includes("rescue")) {
    preferred.push("RESCUE");
  }
  if (
    normalizedSourceType.includes("medic") ||
    normalizedSourceType.includes("ambulance")
  ) {
    preferred.push("ALS_AMB");
  }
  if (normalizedSourceType.includes("chief") || normalizedSourceType.includes("command")) {
    preferred.push("CHIEF_STAFF_COMMAND");
  }

  if (normalizedUnitId.startsWith("engine ") || normalizedUnitId.startsWith("e")) {
    preferred.push("ENGINE_STRUCT");
  }
  if (normalizedUnitId.startsWith("ladder ") || normalizedUnitId.startsWith("truck ")) {
    preferred.push("TRUCK");
  }
  if (normalizedUnitId.startsWith("rescue ") || normalizedUnitId.startsWith("r")) {
    preferred.push("RESCUE");
  }
  if (normalizedUnitId.startsWith("medic ") || normalizedUnitId.startsWith("m")) {
    preferred.push("ALS_AMB");
  }
  if (normalizedUnitId.startsWith("chief ")) {
    preferred.push("CHIEF_STAFF_COMMAND");
  }

  const matchedPreferred = preferred.find((value) => optionValues.has(value));
  if (matchedPreferred) {
    return matchedPreferred;
  }

  const normalizedSourceToken = normalizedSourceType.replace(/\s+/g, "_").toUpperCase();
  if (normalizedSourceToken && optionValues.has(normalizedSourceToken)) {
    return normalizedSourceToken;
  }

  return "";
}

function toResourceSummaryTime(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return "--";
  }
  const normalized = trimmed.replace(" ", "T");
  const datetimeMatch = normalized.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})(?::(\d{2}))?$/,
  );
  if (datetimeMatch) {
    const [, , month, day, time, seconds] = datetimeMatch;
    return `${month}/${day} ${time}:${seconds ?? "00"}`;
  }
  const timeOnlyMatch = trimmed.match(/^(\d{2}:\d{2})(?::(\d{2}))?$/);
  if (timeOnlyMatch) {
    const [, time, seconds] = timeOnlyMatch;
    return `${time ?? "--"}:${seconds ?? "00"}`;
  }
  return trimmed;
}

function toResourceDateTimeInputValue(value: string, fallbackDate: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }
  const normalized = trimmed.replace(" ", "T");
  const datetimeMatch = normalized.match(
    /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2}))?$/,
  );
  if (datetimeMatch) {
    return `${datetimeMatch[1]}T${datetimeMatch[2]}:${datetimeMatch[3] ?? "00"}`;
  }
  const timeOnlyMatch = trimmed.match(/^(\d{2}:\d{2})(?::(\d{2}))?$/);
  if (timeOnlyMatch && /^\d{4}-\d{2}-\d{2}$/.test(fallbackDate)) {
    return `${fallbackDate}T${timeOnlyMatch[1]}:${timeOnlyMatch[2] ?? "00"}`;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.valueOf())) {
    return "";
  }
  const year = String(parsed.getFullYear());
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  const hours = String(parsed.getHours()).padStart(2, "0");
  const minutes = String(parsed.getMinutes()).padStart(2, "0");
  const seconds = String(parsed.getSeconds()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
}

/** Return datetime string with date only (time 00:00:00) for "Populate Date" behavior. */
function toResourceDateOnlyInputValue(value: string, fallbackDate: string): string {
  const full = toResourceDateTimeInputValue(value, fallbackDate);
  if (!full) return "";
  const datePart = full.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return "";
  return `${datePart}T00:00:00`;
}

/** Date part (YYYY-MM-DD) for date input; stored value is YYYY-MM-DDTHH:mm:ss. */
function formatResourceDatePart(value: string): string {
  const trimmed = (value ?? "").trim();
  if (trimmed.length >= 10 && /^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  return "";
}

/** Time part (HH:mm:ss, 24h only) for time input. Never returns 12h AM/PM. */
function formatResourceTimePart(value: string): string {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return "00:00:00";
  // Datetime: YYYY-MM-DDTHH:mm or YYYY-MM-DDTHH:mm:ss or with Z
  if (trimmed.length >= 16 && trimmed[10] === "T") {
    const timePart = trimmed.slice(11, 19);
    if (/^\d{2}:\d{2}:\d{2}$/.test(timePart)) return timePart;
    const short = trimmed.slice(11, 16);
    if (/^\d{2}:\d{2}$/.test(short)) return `${short}:00`;
  }
  // Time only HH:mm or HH:mm:ss
  if (/^\d{1,2}:\d{2}(?::\d{2})?$/.test(trimmed)) {
    const parts = trimmed.split(":");
    const hour = Math.min(23, Math.max(0, parseInt(parts[0], 10) || 0));
    const min = Math.min(59, Math.max(0, parseInt(parts[1], 10) || 0));
    const sec = parts[2] != null ? Math.min(59, Math.max(0, parseInt(parts[2], 10) || 0)) : 0;
    return `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }
  // Legacy or locale string containing AM/PM: parse and force 24h
  const upper = trimmed.toUpperCase();
  if (upper.includes("AM") || upper.includes("PM")) {
    const d = new Date(`1970-01-01 ${trimmed}`);
    if (!Number.isNaN(d.valueOf())) {
      const h = d.getHours();
      const m = d.getMinutes();
      const s = d.getSeconds();
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }
  }
  return "00:00:00";
}

/** Parse user time input to HH:mm:ss 24h (e.g. "160445" -> "16:04:45", "1604" -> "16:04:00"). */
function parseTimeInput24h(value: string): string {
  const digits = (value ?? "").replace(/\D/g, "");
  if (digits.length === 0) return "00:00:00";
  if (digits.length === 1) return `${digits.padStart(2, "0")}:00:00`;
  if (digits.length === 2) return `${digits}:00:00`;
  if (digits.length === 3) {
    const hour = Math.min(23, Math.max(0, parseInt(digits.slice(0, 1), 10)));
    const min = Math.min(59, Math.max(0, parseInt(digits.slice(1, 3), 10)));
    return `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}:00`;
  }
  if (digits.length === 4) {
    const hour = Math.min(23, Math.max(0, parseInt(digits.slice(0, 2), 10)));
    const min = Math.min(59, Math.max(0, parseInt(digits.slice(2, 4), 10)));
    return `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}:00`;
  }
  if (digits.length === 5) {
    const hour = Math.min(23, Math.max(0, parseInt(digits.slice(0, 2), 10)));
    const min = Math.min(59, Math.max(0, parseInt(digits.slice(2, 4), 10)));
    const sec = Math.min(59, Math.max(0, parseInt(digits.slice(4, 5).padEnd(2, "0"), 10)));
    return `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }
  const h = digits.slice(0, 2);
  const m = digits.slice(2, 4);
  const s = digits.slice(4, 6);
  const hour = Math.min(23, Math.max(0, parseInt(h, 10)));
  const min = Math.min(59, Math.max(0, parseInt(m, 10)));
  const sec = Math.min(59, Math.max(0, parseInt(s, 10)));
  return `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

/** Combine date and time parts into YYYY-MM-DDTHH:mm:ss (24h). */
function combineResourceDateTimeFromParts(datePart: string, timePart: string): string {
  if (!datePart || !/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return "";
  const t = (timePart ?? "").trim();
  const time = /^\d{2}:\d{2}:\d{2}$/.test(t) ? t : /^\d{2}:\d{2}$/.test(t) ? `${t}:00` : "00:00:00";
  return `${datePart}T${time}`;
}

function toResourceDateTimeTimestamp(value: string, fallbackDate: string): number | null {
  const normalized = toResourceDateTimeInputValue(value, fallbackDate);
  if (!normalized) {
    return null;
  }
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.valueOf())) {
    return null;
  }
  return parsed.valueOf();
}

function addMinutesToResourceDateTime(value: string, minutesToAdd: number): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) {
    return "";
  }
  parsed.setMinutes(parsed.getMinutes() + minutesToAdd);
  const year = String(parsed.getFullYear());
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  const hours = String(parsed.getHours()).padStart(2, "0");
  const minutes = String(parsed.getMinutes()).padStart(2, "0");
  const seconds = String(parsed.getSeconds()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
}

function resourceUnitValidationErrorKey(
  unitEntryId: string,
  field:
    | "personnel"
    | "dispatchTime"
    | "enrouteTime"
    | "stagedTime"
    | "onSceneTime"
    | "returningTime"
    | "canceledTime"
    | "clearTime",
): string {
  return `resource_unit_validation_${unitEntryId}_${field}`;
}

function togglePillValue(currentValue: string, nextValue: string): string {
  return currentValue === nextValue ? "" : nextValue;
}

function countSelectedPersonnel(personnelCsv: string): number {
  return personnelCsv
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0).length;
}

function getStaffingValueForUnit(unitId: string, personnelCsv: string): string {
  const scheduledStaffing = SCHEDULE_STAFFING_BY_UNIT_ID[unitId]?.trim() ?? "";
  if (scheduledStaffing.length > 0) {
    return scheduledStaffing;
  }
  const selectedPersonnelCount = countSelectedPersonnel(personnelCsv);
  return selectedPersonnelCount > 0 ? String(selectedPersonnelCount) : "";
}

let emergingHazardItemCounter = 0;
let riskReductionSuppressionCounter = 0;

function nextEmergingHazardItemId(prefix: string): string {
  emergingHazardItemCounter += 1;
  return `${prefix}-${emergingHazardItemCounter}`;
}

function nextRiskReductionSuppressionId(): string {
  riskReductionSuppressionCounter += 1;
  return `risk-suppression-${riskReductionSuppressionCounter}`;
}

function dedupeAndCleanStrings(values: string[]): string[] {
  const cleaned = values.map((value) => value.trim()).filter((value) => value.length > 0);
  return Array.from(new Set(cleaned));
}

function dedupeCallFieldOrder(values: IncidentCallFieldId[]): IncidentCallFieldId[] {
  const seen = new Set<IncidentCallFieldId>();
  const order: IncidentCallFieldId[] = [];
  for (const value of values) {
    if (!seen.has(value)) {
      seen.add(value);
      order.push(value);
    }
  }
  return order;
}

function dedupeIncidentStatIds(values: IncidentStatId[]): IncidentStatId[] {
  const seen = new Set<IncidentStatId>();
  const ids: IncidentStatId[] = [];
  for (const value of values) {
    if (!seen.has(value)) {
      seen.add(value);
      ids.push(value);
    }
  }
  return ids;
}

function getDefaultIncidentOnsetDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getDefaultIncidentOnsetTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
}

function formatReceivedAtForDisplay(raw: string): string {
  const t = raw.trim();
  const m = t.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})$/);
  if (m) {
    return `${m[1]} ${m[2]}`;
  }
  return t || "—";
}

function getDefaultSubmenuVisibilityMap(): SubmenuVisibilityMap {
  return Object.fromEntries(ALL_SUBMENU_PATHS.map((path) => [path, true]));
}

function getDefaultIncidentDisplaySettings(): IncidentDisplaySettings {
  return {
    hiddenStatIds: [],
    callFieldOrder: [...DEFAULT_INCIDENT_CALL_FIELD_ORDER],
    callFieldWidths: { ...DEFAULT_CALL_FIELD_WIDTHS },
  };
}

function normalizeIncidentDisplaySettings(
  settings: Partial<IncidentDisplaySettings> | null | undefined,
): IncidentDisplaySettings {
  const defaultSettings = getDefaultIncidentDisplaySettings();
  if (!settings) {
    return defaultSettings;
  }

  const hiddenStatIds = Array.isArray(settings.hiddenStatIds)
    ? (settings.hiddenStatIds.filter((id) => VALID_STAT_IDS.has(id)) as IncidentStatId[])
    : [];
  const callFieldOrder = Array.isArray(settings.callFieldOrder)
    ? dedupeCallFieldOrder(
        settings.callFieldOrder.filter((id) => VALID_CALL_FIELD_IDS.has(id)) as IncidentCallFieldId[],
      )
    : [...defaultSettings.callFieldOrder];
  const rawWidths =
    settings.callFieldWidths &&
    typeof settings.callFieldWidths === "object" &&
    !Array.isArray(settings.callFieldWidths)
      ? (settings.callFieldWidths as Partial<Record<IncidentCallFieldId, number>>)
      : {};
  const callFieldWidths: Record<IncidentCallFieldId, number> = {
    ...DEFAULT_CALL_FIELD_WIDTHS,
  };
  for (const fieldId of INCIDENT_CALL_FIELD_OPTIONS.map((field) => field.id)) {
    const candidate = rawWidths[fieldId];
    if (typeof candidate === "number" && Number.isFinite(candidate)) {
      callFieldWidths[fieldId] = Math.min(
        MAX_CALL_FIELD_WIDTH,
        Math.max(MIN_CALL_FIELD_WIDTH, Math.round(candidate)),
      );
    }
  }

  return {
    hiddenStatIds: dedupeIncidentStatIds(hiddenStatIds),
    callFieldOrder: callFieldOrder.length
      ? callFieldOrder
      : [...defaultSettings.callFieldOrder],
    callFieldWidths,
  };
}

function getDefaultNerisExportSettings(): NerisExportSettings {
  return {
    exportUrl: "/api/neris/export",
    vendorCode: "",
    vendorHeaderName: "X-NERIS-Entity-ID",
    secretKey: "",
    authHeaderName: "Authorization",
    authScheme: "Bearer",
    contentType: "application/json",
    apiVersionHeaderName: "",
    apiVersionHeaderValue: "",
  };
}

function normalizeNerisExportSettings(
  settings: Partial<NerisExportSettings> | null | undefined,
): NerisExportSettings {
  const defaults = getDefaultNerisExportSettings();
  if (!settings) {
    return defaults;
  }
  return {
    exportUrl: typeof settings.exportUrl === "string" ? settings.exportUrl : defaults.exportUrl,
    vendorCode:
      typeof settings.vendorCode === "string" ? settings.vendorCode : defaults.vendorCode,
    vendorHeaderName:
      typeof settings.vendorHeaderName === "string"
        ? settings.vendorHeaderName
        : defaults.vendorHeaderName,
    secretKey: typeof settings.secretKey === "string" ? settings.secretKey : defaults.secretKey,
    authHeaderName:
      typeof settings.authHeaderName === "string"
        ? settings.authHeaderName
        : defaults.authHeaderName,
    authScheme:
      typeof settings.authScheme === "string" ? settings.authScheme : defaults.authScheme,
    contentType:
      typeof settings.contentType === "string" ? settings.contentType : defaults.contentType,
    apiVersionHeaderName:
      typeof settings.apiVersionHeaderName === "string"
        ? settings.apiVersionHeaderName
        : defaults.apiVersionHeaderName,
    apiVersionHeaderValue:
      typeof settings.apiVersionHeaderValue === "string"
        ? settings.apiVersionHeaderValue
        : defaults.apiVersionHeaderValue,
  };
}

function readSession(): SessionState {
  if (typeof window === "undefined") {
    return EMPTY_SESSION;
  }

  const rawValue = readStorageWithMigration(
    SESSION_STORAGE_KEY,
    LEGACY_SESSION_STORAGE_KEYS,
  );
  if (!rawValue) {
    return EMPTY_SESSION;
  }

  try {
    const parsed = JSON.parse(rawValue) as SessionState;
    if (
      typeof parsed.isAuthenticated === "boolean" &&
      typeof parsed.username === "string" &&
      typeof parsed.unit === "string" &&
      typeof parsed.role === "string" &&
      parsed.role.trim().length > 0
    ) {
      return {
        ...parsed,
        role: parsed.role as UserRole,
      };
    }
  } catch {
    return EMPTY_SESSION;
  }

  return EMPTY_SESSION;
}

function writeSession(session: SessionState): void {
  if (typeof window === "undefined") {
    return;
  }

  if (!session.isAuthenticated) {
    clearStorageValue(SESSION_STORAGE_KEY, LEGACY_SESSION_STORAGE_KEYS);
    return;
  }

  writeStorageValue(
    SESSION_STORAGE_KEY,
    LEGACY_SESSION_STORAGE_KEYS,
    JSON.stringify(session),
  );
}

const DEPARTMENT_CACHE_PREFIXES = [
  "fire-ultimate-department-details",
  "fire-ultimate-department-logo",
  "fire-ultimate-neris-drafts",
  "fire-ultimate-neris-export-settings",
  "fire-ultimate-neris-export-history",
  "fire-ultimate-incident-queue",
  "fire-ultimate-schedule-",
  "fire-ultimate-trade-requests",
  "fire-ultimate-session",
  "stationboss-mimic-session",
  "stationboss-mimic-neris-",
];

function clearCachedDepartmentData(): void {
  if (typeof window === "undefined") return;
  const keys: string[] = [];
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (!key) continue;
    if (DEPARTMENT_CACHE_PREFIXES.some((prefix) => key === prefix || key.startsWith(prefix))) {
      keys.push(key);
    }
  }
  for (const key of keys) {
    window.localStorage.removeItem(key);
  }
}

function roleFromServer(role: string): UserRole {
  const normalized = role.trim().toLowerCase();
  if (
    normalized === "superadmin" ||
    normalized === "admin" ||
    normalized === "subadmin"
  ) {
    return normalized;
  }
  return "user";
}

function sessionFromServerUser(user: { username?: string; role?: string }, unit = ""): SessionState {
  return {
    isAuthenticated: true,
    username: String(user.username ?? "").trim(),
    unit,
    role: roleFromServer(String(user.role ?? "")),
  };
}

function readDisplayCardConfig(): DisplayCardConfig {
  if (typeof window === "undefined") {
    return {};
  }

  const rawValue = readStorageWithMigration(
    DISPLAY_CARD_STORAGE_KEY,
    LEGACY_DISPLAY_CARD_STORAGE_KEYS,
  );
  if (!rawValue) {
    return {};
  }

  try {
    const parsed = JSON.parse(rawValue) as DisplayCardConfig;
    if (parsed && typeof parsed === "object") {
      return parsed;
    }
  } catch {
    return {};
  }

  return {};
}

function writeDisplayCardConfig(config: DisplayCardConfig): void {
  if (typeof window === "undefined") {
    return;
  }
  writeStorageValue(
    DISPLAY_CARD_STORAGE_KEY,
    LEGACY_DISPLAY_CARD_STORAGE_KEYS,
    JSON.stringify(config),
  );
}

function readWorkflowStates(): string[] {
  if (typeof window === "undefined") {
    return [...DEFAULT_DISPATCH_WORKFLOW_STATES];
  }

  const rawValue = readStorageWithMigration(
    WORKFLOW_STATE_STORAGE_KEY,
    LEGACY_WORKFLOW_STATE_STORAGE_KEYS,
  );
  if (!rawValue) {
    return [...DEFAULT_DISPATCH_WORKFLOW_STATES];
  }

  try {
    const parsed = JSON.parse(rawValue);
    if (!Array.isArray(parsed)) {
      return [...DEFAULT_DISPATCH_WORKFLOW_STATES];
    }
    const cleaned = dedupeAndCleanStrings(
      parsed.filter((item) => typeof item === "string"),
    );
    return cleaned.length ? cleaned : [...DEFAULT_DISPATCH_WORKFLOW_STATES];
  } catch {
    return [...DEFAULT_DISPATCH_WORKFLOW_STATES];
  }
}

function writeWorkflowStates(states: string[]): void {
  if (typeof window === "undefined") {
    return;
  }
  writeStorageValue(
    WORKFLOW_STATE_STORAGE_KEY,
    LEGACY_WORKFLOW_STATE_STORAGE_KEYS,
    JSON.stringify(states),
  );
}

function readIncidentDisplaySettings(username?: string): IncidentDisplaySettings {
  if (typeof window === "undefined") {
    return getDefaultIncidentDisplaySettings();
  }

  const userScopedKey = getUserScopedStorageKey(INCIDENT_DISPLAY_STORAGE_KEY, username);
  let rawValue = readStorageWithMigration(userScopedKey, []);
  if (!rawValue) {
    const fallbackValue = readStorageWithMigration(
      INCIDENT_DISPLAY_STORAGE_KEY,
      LEGACY_INCIDENT_DISPLAY_STORAGE_KEYS,
    );
    if (fallbackValue) {
      window.localStorage.setItem(userScopedKey, fallbackValue);
      rawValue = fallbackValue;
    }
  }
  if (!rawValue) {
    return getDefaultIncidentDisplaySettings();
  }

  try {
    const parsed = JSON.parse(rawValue) as Partial<IncidentDisplaySettings>;
    return normalizeIncidentDisplaySettings(parsed);
  } catch {
    return getDefaultIncidentDisplaySettings();
  }
}

function writeIncidentDisplaySettings(
  settings: IncidentDisplaySettings,
  username?: string,
): void {
  if (typeof window === "undefined") {
    return;
  }
  writeStorageValue(
    getUserScopedStorageKey(INCIDENT_DISPLAY_STORAGE_KEY, username),
    [],
    JSON.stringify(settings),
  );
}

function getIncidentQueueStorageKey(): string {
  if (typeof window === "undefined") {
    return INCIDENT_QUEUE_STORAGE_KEY_PREFIX;
  }
  const host = window.location.hostname.trim().toLowerCase() || "unknown-host";
  return `${INCIDENT_QUEUE_STORAGE_KEY_PREFIX}:${host}`;
}

function normalizeIncidentSummary(candidate: unknown): IncidentCallSummary | null {
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
    return null;
  }
  const source = candidate as Record<string, unknown>;
  const callNumber = String(source.callNumber ?? "").trim();
  if (!callNumber) {
    return null;
  }
  return {
    callNumber,
    incident_internal_id: String(source.incident_internal_id ?? source.incidentNumber ?? "").trim(),
    dispatch_internal_id: String(source.dispatch_internal_id ?? source.dispatchNumber ?? "").trim(),
    incidentNumber: String(source.incidentNumber ?? source.incident_internal_id ?? "").trim(),
    dispatchNumber: String(source.dispatchNumber ?? source.dispatch_internal_id ?? "").trim(),
    deletedAt: String(source.deletedAt ?? "").trim() || undefined,
    deletedBy: String(source.deletedBy ?? "").trim() || undefined,
    deletedReason: String(source.deletedReason ?? "").trim() || undefined,
    incidentType: String(source.incidentType ?? "").trim() || "Unknown",
    nerisReportStatus: String(source.nerisReportStatus ?? "").trim() || undefined,
    nerisPrimaryIncidentType: String(source.nerisPrimaryIncidentType ?? "").trim() || undefined,
    priority: String(source.priority ?? "").trim() || "3",
    address: String(source.address ?? "").trim() || "Unknown",
    occupancy: String(source.occupancy ?? "").trim(),
    stillDistrict: String(source.stillDistrict ?? "").trim() || "Unknown",
    assignedUnits: String(source.assignedUnits ?? "").trim(),
    reportedBy: String(source.reportedBy ?? "").trim() || undefined,
    callbackNumber: String(source.callbackNumber ?? "").trim() || undefined,
    dispatchNotes: Array.isArray(source.dispatchNotes)
      ? source.dispatchNotes.map((entry) => String(entry ?? "")).join("\n")
      : String(source.dispatchNotes ?? "").trim() || undefined,
    currentState: String(source.currentState ?? "").trim() || "Draft",
    lastUpdated: String(source.lastUpdated ?? "").trim() || "Just now",
    receivedAt: String(source.receivedAt ?? "").trim(),
    dispatchInfo: String(source.dispatchInfo ?? "").trim(),
  };
}

function isIncidentHiddenFromQueue(call: IncidentCallSummary): boolean {
  return Boolean(call.deletedAt && String(call.deletedAt).trim().length > 0);
}

function readIncidentQueue(): IncidentCallSummary[] {
  if (typeof window === "undefined") {
    return [];
  }
  const raw = window.localStorage.getItem(getIncidentQueueStorageKey());
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .map((entry) => normalizeIncidentSummary(entry))
      .filter((entry): entry is IncidentCallSummary => Boolean(entry));
  } catch {
    return [];
  }
}

function writeIncidentQueue(calls: IncidentCallSummary[]): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(getIncidentQueueStorageKey(), JSON.stringify(calls));
}

function readSubmenuVisibility(): SubmenuVisibilityMap {
  const defaults = getDefaultSubmenuVisibilityMap();
  if (typeof window === "undefined") {
    return defaults;
  }

  const rawValue = readStorageWithMigration(
    SUBMENU_VISIBILITY_STORAGE_KEY,
    LEGACY_SUBMENU_VISIBILITY_STORAGE_KEYS,
  );
  if (!rawValue) {
    return defaults;
  }

  try {
    const parsed = JSON.parse(rawValue) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") {
      return defaults;
    }
    const next = { ...defaults };
    for (const path of ALL_SUBMENU_PATHS) {
      const value = parsed[path];
      if (typeof value === "boolean") {
        next[path] = value;
      }
    }
    return next;
  } catch {
    return defaults;
  }
}

function writeSubmenuVisibility(next: SubmenuVisibilityMap): void {
  if (typeof window === "undefined") {
    return;
  }
  writeStorageValue(
    SUBMENU_VISIBILITY_STORAGE_KEY,
    LEGACY_SUBMENU_VISIBILITY_STORAGE_KEYS,
    JSON.stringify(next),
  );
}

function readNerisExportSettings(): NerisExportSettings {
  const defaults = getDefaultNerisExportSettings();
  if (typeof window === "undefined") {
    return defaults;
  }

  const rawValue = readStorageWithMigration(
    NERIS_EXPORT_SETTINGS_STORAGE_KEY,
    LEGACY_NERIS_EXPORT_SETTINGS_STORAGE_KEYS,
  );
  if (!rawValue) {
    return defaults;
  }

  try {
    const parsed = JSON.parse(rawValue) as Partial<NerisExportSettings>;
    return normalizeNerisExportSettings(parsed);
  } catch {
    return defaults;
  }
}

function writeNerisExportSettings(settings: NerisExportSettings): void {
  if (typeof window === "undefined") {
    return;
  }
  writeStorageValue(
    NERIS_EXPORT_SETTINGS_STORAGE_KEY,
    LEGACY_NERIS_EXPORT_SETTINGS_STORAGE_KEYS,
    JSON.stringify(normalizeNerisExportSettings(settings)),
  );
}

function readShellSidebarWidth(): number {
  if (typeof window === "undefined") {
    return DEFAULT_SHELL_SIDEBAR_WIDTH;
  }
  const rawValue = readStorageWithMigration(
    SHELL_SIDEBAR_WIDTH_STORAGE_KEY,
    LEGACY_SHELL_SIDEBAR_WIDTH_STORAGE_KEYS,
  );
  if (!rawValue) {
    return DEFAULT_SHELL_SIDEBAR_WIDTH;
  }
  const parsedWidth = Number.parseInt(rawValue, 10);
  if (Number.isNaN(parsedWidth)) {
    return DEFAULT_SHELL_SIDEBAR_WIDTH;
  }
  return Math.min(
    MAX_SHELL_SIDEBAR_WIDTH,
    Math.max(MIN_SHELL_SIDEBAR_WIDTH, parsedWidth),
  );
}

const SHELL_SIDEBAR_HIDDEN_STORAGE_KEY = "fu.sidebarHidden";

function readShellSidebarHidden(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return window.localStorage.getItem(SHELL_SIDEBAR_HIDDEN_STORAGE_KEY) === "true";
}

function writeShellSidebarHidden(hidden: boolean): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(SHELL_SIDEBAR_HIDDEN_STORAGE_KEY, hidden ? "true" : "false");
}

function writeShellSidebarWidth(width: number): void {
  if (typeof window === "undefined") {
    return;
  }
  const clampedWidth = Math.min(
    MAX_SHELL_SIDEBAR_WIDTH,
    Math.max(MIN_SHELL_SIDEBAR_WIDTH, Math.round(width)),
  );
  writeStorageValue(
    SHELL_SIDEBAR_WIDTH_STORAGE_KEY,
    LEGACY_SHELL_SIDEBAR_WIDTH_STORAGE_KEYS,
    String(clampedWidth),
  );
}

function readNerisDraftStore(): Record<string, NerisStoredDraft> {
  if (typeof window === "undefined") {
    return {};
  }
  const rawValue = readStorageWithMigration(
    NERIS_DRAFT_STORAGE_KEY,
    LEGACY_NERIS_DRAFT_STORAGE_KEYS,
  );
  if (!rawValue) {
    return {};
  }

  try {
    const parsed = JSON.parse(rawValue) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") {
      return {};
    }
    const drafts: Record<string, NerisStoredDraft> = {};
    for (const [callNumber, candidateValue] of Object.entries(parsed)) {
      if (!candidateValue || typeof candidateValue !== "object") {
        continue;
      }
      const candidate = candidateValue as Record<string, unknown>;
      const formValuesCandidate = candidate.formValues;
      if (!formValuesCandidate || typeof formValuesCandidate !== "object") {
        continue;
      }
      const formValues: NerisFormValues = {};
      for (const [fieldId, fieldValue] of Object.entries(
        formValuesCandidate as Record<string, unknown>,
      )) {
        if (typeof fieldValue === "string") {
          formValues[fieldId] = fieldValue;
        }
      }
      const additionalAidEntries: NerisDraftAidEntry[] = Array.isArray(
        candidate.additionalAidEntries,
      )
        ? candidate.additionalAidEntries.reduce<NerisDraftAidEntry[]>(
            (entriesAccumulator, entryValue) => {
              if (!entryValue || typeof entryValue !== "object") {
                return entriesAccumulator;
              }
              const entry = entryValue as Record<string, unknown>;
              entriesAccumulator.push({
                aidDirection:
                  typeof entry.aidDirection === "string" ? entry.aidDirection : "",
                aidType: typeof entry.aidType === "string" ? entry.aidType : "",
                aidDepartment:
                  typeof entry.aidDepartment === "string" ? entry.aidDepartment : "",
              });
              return entriesAccumulator;
            },
            [],
          )
        : [];
      const additionalNonFdAidEntries: NerisDraftNonFdAidEntry[] = Array.isArray(
        candidate.additionalNonFdAidEntries,
      )
        ? candidate.additionalNonFdAidEntries.reduce<NerisDraftNonFdAidEntry[]>(
            (entriesAccumulator, entryValue) => {
              if (!entryValue || typeof entryValue !== "object") {
                return entriesAccumulator;
              }
              const entry = entryValue as Record<string, unknown>;
              entriesAccumulator.push({
                aidType: typeof entry.aidType === "string" ? entry.aidType : "",
              });
              return entriesAccumulator;
            },
            [],
          )
        : [];
      drafts[callNumber] = {
        formValues,
        reportStatus:
          typeof candidate.reportStatus === "string"
            ? candidate.reportStatus
            : NERIS_REPORT_STATUS_BY_CALL[callNumber] ?? "Draft",
        lastSavedAt:
          typeof candidate.lastSavedAt === "string"
            ? candidate.lastSavedAt
            : "Not saved",
        additionalAidEntries,
        additionalNonFdAidEntries,
      };
    }
    return drafts;
  } catch {
    return {};
  }
}

function writeNerisDraftStore(store: Record<string, NerisStoredDraft>): void {
  if (typeof window === "undefined") {
    return;
  }
  writeStorageValue(
    NERIS_DRAFT_STORAGE_KEY,
    LEGACY_NERIS_DRAFT_STORAGE_KEYS,
    JSON.stringify(store),
  );
}

function readNerisDraft(callNumber: string): NerisStoredDraft | null {
  const store = readNerisDraftStore();
  return store[callNumber] ?? null;
}

function writeNerisDraft(callNumber: string, draft: NerisStoredDraft): void {
  const store = readNerisDraftStore();
  store[callNumber] = draft;
  writeNerisDraftStore(store);
}

function removeNerisDraft(callNumber: string): void {
  const store = readNerisDraftStore();
  if (!Object.prototype.hasOwnProperty.call(store, callNumber)) return;
  delete store[callNumber];
  writeNerisDraftStore(store);
}

/** Normalize API draft payload to NerisStoredDraft for form consumption. */
function normalizeApiDraftPayload(
  payload: unknown,
  callNumber: string,
): NerisStoredDraft | null {
  if (!payload || typeof payload !== "object") return null;
  const candidate = payload as Record<string, unknown>;
  const formValuesCandidate = candidate.formValues;
  const formValues: NerisFormValues = {};
  if (formValuesCandidate && typeof formValuesCandidate === "object") {
    for (const [fieldId, fieldValue] of Object.entries(
      formValuesCandidate as Record<string, unknown>,
    )) {
      if (typeof fieldValue === "string") formValues[fieldId] = fieldValue;
    }
  }
  const additionalAidEntries: NerisDraftAidEntry[] = Array.isArray(
    candidate.additionalAidEntries,
  )
    ? (candidate.additionalAidEntries as Record<string, unknown>[]).reduce<
        NerisDraftAidEntry[]
      >((acc, entry) => {
        if (!entry || typeof entry !== "object") return acc;
        acc.push({
          aidDirection: typeof entry.aidDirection === "string" ? entry.aidDirection : "",
          aidType: typeof entry.aidType === "string" ? entry.aidType : "",
          aidDepartment: typeof entry.aidDepartment === "string" ? entry.aidDepartment : "",
        });
        return acc;
      }, [])
    : [];
  const additionalNonFdAidEntries: NerisDraftNonFdAidEntry[] = Array.isArray(
    candidate.additionalNonFdAidEntries,
  )
    ? (candidate.additionalNonFdAidEntries as Record<string, unknown>[]).reduce<
        NerisDraftNonFdAidEntry[]
      >((acc, entry) => {
        if (!entry || typeof entry !== "object") return acc;
        acc.push({ aidType: typeof entry.aidType === "string" ? entry.aidType : "" });
        return acc;
      }, [])
    : [];
    return {
    formValues,
    reportStatus:
      typeof candidate.reportStatus === "string"
        ? candidate.reportStatus
        : NERIS_REPORT_STATUS_BY_CALL[callNumber] ?? "Draft",
    lastSavedAt:
      typeof candidate.lastSavedAt === "string" ? candidate.lastSavedAt : "Not saved",
    additionalAidEntries,
    additionalNonFdAidEntries,
    reportRemoved: candidate.reportRemoved === true,
  };
}

function readNerisExportHistory(): NerisExportRecord[] {
  if (typeof window === "undefined") {
    return [];
  }
  const rawValue = readStorageWithMigration(
    NERIS_EXPORT_HISTORY_STORAGE_KEY,
    LEGACY_NERIS_EXPORT_HISTORY_STORAGE_KEYS,
  );
  if (!rawValue) {
    return [];
  }

  try {
    const parsed = JSON.parse(rawValue) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .map((entry): NerisExportRecord | null => {
        if (!entry || typeof entry !== "object") {
          return null;
        }
        const candidate = entry as Record<string, unknown>;
        const id = typeof candidate.id === "string" ? candidate.id : "";
        const callNumber = typeof candidate.callNumber === "string" ? candidate.callNumber : "";
        const incidentType =
          typeof candidate.incidentType === "string" ? candidate.incidentType : "";
        const address = typeof candidate.address === "string" ? candidate.address : "";
        const exportedAtIso =
          typeof candidate.exportedAtIso === "string" ? candidate.exportedAtIso : "";
        const exportedAtLabel =
          typeof candidate.exportedAtLabel === "string" ? candidate.exportedAtLabel : "";
        const attemptStatus =
          candidate.attemptStatus === "failed" ? "failed" : "success";
        const httpStatus =
          typeof candidate.httpStatus === "number" && Number.isFinite(candidate.httpStatus)
            ? candidate.httpStatus
            : attemptStatus === "failed"
              ? 0
              : 200;
        const httpStatusText =
          typeof candidate.httpStatusText === "string" ? candidate.httpStatusText : "";
        const statusLabel = typeof candidate.statusLabel === "string" ? candidate.statusLabel : "";
        const reportStatusAtExport =
          typeof candidate.reportStatusAtExport === "string"
            ? candidate.reportStatusAtExport
            : "";
        const validatorName =
          typeof candidate.validatorName === "string" ? candidate.validatorName : "";
        const reportWriterName =
          typeof candidate.reportWriterName === "string" ? candidate.reportWriterName : "";
        const submittedEntityId =
          typeof candidate.submittedEntityId === "string" ? candidate.submittedEntityId : "";
        const submittedDepartmentNerisId =
          typeof candidate.submittedDepartmentNerisId === "string"
            ? candidate.submittedDepartmentNerisId
            : "";
        const nerisId = typeof candidate.nerisId === "string" ? candidate.nerisId : "";
        const responseSummary =
          typeof candidate.responseSummary === "string" ? candidate.responseSummary : "";
        const responseDetail =
          typeof candidate.responseDetail === "string" ? candidate.responseDetail : "";
        const submittedPayloadPreview =
          typeof candidate.submittedPayloadPreview === "string"
            ? candidate.submittedPayloadPreview
            : "";
        if (!id || !callNumber || !exportedAtIso) {
          return null;
        }
        return {
          id,
          callNumber,
          incidentType,
          address,
          exportedAtIso,
          exportedAtLabel,
          attemptStatus,
          httpStatus,
          httpStatusText,
          statusLabel,
          reportStatusAtExport,
          validatorName,
          reportWriterName,
          submittedEntityId,
          submittedDepartmentNerisId,
          nerisId,
          responseSummary,
          responseDetail,
          submittedPayloadPreview,
        };
      })
      .filter((entry): entry is NerisExportRecord => Boolean(entry))
      .sort((left, right) => right.exportedAtIso.localeCompare(left.exportedAtIso));
  } catch {
    return [];
  }
}

function writeNerisExportHistory(history: NerisExportRecord[]): void {
  if (typeof window === "undefined") {
    return;
  }
  writeStorageValue(
    NERIS_EXPORT_HISTORY_STORAGE_KEY,
    LEGACY_NERIS_EXPORT_HISTORY_STORAGE_KEYS,
    JSON.stringify(history),
  );
}

function appendNerisExportRecord(record: NerisExportRecord): void {
  const current = readNerisExportHistory();
  current.unshift(record);
  writeNerisExportHistory(current);
}

function getCallFieldValue(
  call: IncidentCallSummary,
  fieldId: IncidentCallFieldId,
): string {
  switch (fieldId) {
    case "incidentType":
      return call.incidentType;
    case "priority":
      return call.priority;
    case "address":
      return call.address;
    case "assignedUnits":
      return call.assignedUnits;
    case "status":
      return call.currentState;
    case "lastUpdated":
      return call.lastUpdated;
    default:
      return "";
  }
}

/** Exports list: a successful NERIS submit shows Exported. Otherwise use the same status as the NERIS queue. */
function getExportsListReportStatus(
  call: IncidentCallSummary,
  latestExport: NerisExportRecord | undefined,
): string {
  if (latestExport?.attemptStatus === "success") {
    return "Exported";
  }
  return getNerisQueueFieldValue(call, "status");
}

function callIsFireRecoveryBillable(call: IncidentCallSummary): boolean {
  const draft = readNerisDraft(call.callNumber);
  const primary =
    draft?.formValues?.primary_incident_type?.trim() || call.nerisPrimaryIncidentType?.trim() || "";
  const additional = draft?.formValues?.additional_incident_types?.trim() || "";
  return isFireRecoveryBillable(primary, additional);
}

function nerisPrimaryIncidentTypeLabel(call: IncidentCallSummary): string {
  const local = readNerisDraft(call.callNumber)?.formValues?.primary_incident_type?.trim() ?? "";
  const raw = local || call.nerisPrimaryIncidentType?.trim() || "";
  if (!raw) return "—";
  const parts = raw
    .split(/\s*(?:\|\||:)\s*/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  const last = parts.at(-1) ?? raw;
  return last
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function getNerisQueueFieldValue(
  call: IncidentCallSummary,
  fieldId: IncidentCallFieldId,
): string {
  if (fieldId === "status") {
    const localStatus = readNerisDraft(call.callNumber)?.reportStatus?.trim();
    if (localStatus) return localStatus;
    const serverStatus = call.nerisReportStatus?.trim();
    if (serverStatus) return serverStatus;
    return "Draft";
  }
  if (fieldId === "incidentType") {
    return nerisPrimaryIncidentTypeLabel(call);
  }
  return getCallFieldValue(call, fieldId);
}

function validatePasswordPolicyClient(password: string): string | null {
  const value = password.trim();
  if (value.length < 8) {
    return "Password must be at least 8 characters.";
  }
  if (!/[a-z]/.test(value)) {
    return "Password must include at least one lowercase letter.";
  }
  if (!/[A-Z]/.test(value)) {
    return "Password must include at least one uppercase letter.";
  }
  if (!/[0-9]/.test(value)) {
    return "Password must include at least one number.";
  }
  if (!/[^A-Za-z0-9]/.test(value)) {
    return "Password must include at least one special character.";
  }
  return null;
}

function normalizeTokenNamePart(value: string): string {
  return value.replace(/[^A-Za-z0-9]/g, "");
}

function toTitleCase(value: string): string {
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function applyNameTemplate(template: string, firstName: string, lastName: string): string {
  const first = normalizeTokenNamePart(firstName.trim());
  const last = normalizeTokenNamePart(lastName.trim());
  if (!template.trim()) return "";

  const shorthand = template.toLowerCase().replace(/\s+/g, "");
  let normalizedTemplate = template;
  if (shorthand === "lllf") {
    normalizedTemplate = "${last:3}${first:1}";
  } else if (shorthand === "f(lastname)" || shorthand === "flastname") {
    normalizedTemplate = "${first:1}${last}";
  }
  normalizedTemplate = normalizedTemplate
    .replace(/\(lastname\)/gi, "${Last}")
    .replace(/\(firstname\)/gi, "${First}");

  const tokenValues: Record<string, string> = {
    first,
    last,
    First: toTitleCase(first),
    Last: toTitleCase(last),
    FIRST: first.toUpperCase(),
    LAST: last.toUpperCase(),
  };
  return normalizedTemplate.replace(/\$\{([A-Za-z]+)(?::(\d+))?\}/g, (_match, token, countRaw) => {
    const base = tokenValues[token] ?? "";
    const count = Number.parseInt(countRaw ?? "", 10);
    if (Number.isFinite(count) && count > 0) {
      return base.slice(0, count);
    }
    return base;
  });
}

function SessionReauthDialog({
  message,
  onLogin,
}: {
  message: string;
  onLogin: AuthPageProps["onLogin"];
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!username.trim() || !password.trim()) {
      setErrorMessage("Please provide username and password.");
      return;
    }
    setErrorMessage("");
    setIsSubmitting(true);
    const loginError = await onLogin("", username.trim(), password);
    if (loginError) setErrorMessage(loginError);
    setIsSubmitting(false);
  };

  return (
    <div className="session-reauth-overlay" role="dialog" aria-modal="true" aria-labelledby="session-reauth-title">
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-form-header">
          <ShieldCheck size={24} />
          <div>
            <h2 id="session-reauth-title">{message}</h2>
            <p>Sign in to continue. What you typed on this screen is still here.</p>
          </div>
        </div>
        <label htmlFor="reauth-username">Username</label>
        <input
          id="reauth-username"
          name="username"
          type="text"
          autoComplete="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
        <label htmlFor="reauth-password">Password</label>
        <input
          id="reauth-password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {errorMessage ? <p className="auth-error">{errorMessage}</p> : null}
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}

function AuthPage({ onLogin }: AuthPageProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!username.trim() || !password.trim()) {
      setErrorMessage("Please provide username and password.");
      return;
    }

    setErrorMessage("");
    setIsSubmitting(true);
    const loginError = await onLogin("", username.trim(), password);
    if (loginError) {
      setErrorMessage(loginError);
    }
    setIsSubmitting(false);
  };

  const [tenantLogo] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    return window.localStorage.getItem(DEPARTMENT_LOGO_DATA_URL_STORAGE_KEY) ?? "";
  });
  const [tenantName, setTenantName] = useState<string>("");

  useEffect(() => {
    let mounted = true;
    fetch("/api/tenant/context")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { ok?: boolean; tenant?: { name?: string } } | null) => {
        if (!mounted || !payload?.tenant) return;
        const name = String(payload.tenant.name ?? "").trim();
        if (name) setTenantName(name);
      })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  const signInHeading = tenantName
    ? `Sign In To ${tenantName}`
    : "Sign In To Fire Ultimate";

  return (
    <div className="auth-page">
      <section className="auth-brand-panel">
        <img
          src="/fire-ultimate-icon-wordmark-featureLine.png"
          alt="Fire Ultimate"
          className="auth-brand-composite-img"
        />
      </section>

      <section className="auth-form-panel">
        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-form-header">
            {tenantLogo ? (
              <img
                src={tenantLogo}
                alt=""
                className="auth-form-header-tenant-logo"
                aria-hidden
              />
            ) : (
              <>
                <ShieldCheck size={24} />
                <div>
                  <h2>{signInHeading}</h2>
                </div>
              </>
            )}
          </div>

          <label htmlFor="username">Username</label>
          <input
            id="username"
            name="username"
            type="text"
            autoComplete="username"
            placeholder="chief.jones"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />

          {errorMessage ? <p className="auth-error">{errorMessage}</p> : null}

          <button type="submit" className="primary-button" disabled={isSubmitting}>
            {isSubmitting ? "Signing In..." : "Login"}
          </button>
        </form>
      </section>
    </div>
  );
}

function sessionInitials(username: string): string {
  const parts = username
    .trim()
    .split(/[^A-Za-z0-9]+/)
    .filter((part) => part.length > 0);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  }
  const word = parts[0] ?? "";
  return word.slice(0, 2).toUpperCase() || "?";
}

function ShellLayout({ session, onLogout }: ShellLayoutProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() =>
    readShellSidebarWidth(),
  );
  const [sidebarHidden, setSidebarHidden] = useState<boolean>(() =>
    readShellSidebarHidden(),
  );
  const toggleSidebarHidden = () => {
    setSidebarHidden((previous) => {
      writeShellSidebarHidden(!previous);
      return !previous;
    });
  };
  /** Which sidebar menu is open. `false` means the user closed it on purpose (do not re-open the active page's menu). */
  const [expandedMenuId, setExpandedMenuId] = useState<MainMenuId | null | false>(
    "incidentsMapping",
  );
  const activeSidebarResize = useRef<{ startX: number; startWidth: number } | null>(
    null,
  );
  const sidebarWidthRef = useRef(sidebarWidth);
  const [departmentLogoDataUrl, setDepartmentLogoDataUrl] = useState<string>(() => {
    if (typeof window === "undefined") {
      return "";
    }
    return window.localStorage.getItem(DEPARTMENT_LOGO_DATA_URL_STORAGE_KEY) ?? "";
  });

  const location = useLocation();
  const navigate = useNavigate();
  const permissionGrants = useMyPermissions();
  const pageModuleSettings = moduleSettingsForPath(normalizePath(location.pathname));
  const [leadsAnyGroup, setLeadsAnyGroup] = useState(false);
  useEffect(() => {
    if (isAdminOrHigher(session.role)) return;
    let active = true;
    getMyGroups()
      .then((payload) => {
        if (active) setLeadsAnyGroup(payload.groups.some((group) => group.mine.isLeader));
      })
      .catch(() => {
        if (active) setLeadsAnyGroup(false);
      });
    return () => {
      active = false;
    };
  }, [session.role, session.username]);
  const visibleMenus = useMemo(() => {
    let menus = getVisibleMenus(session.role, permissionGrants);
    if (permissionGrants && permissionGrants["incidents.view"] === false) {
      menus = menus.filter((menu) => menu.id !== "incidentsMapping");
    }
    if (leadsAnyGroup && !isAdminOrHigher(session.role)) {
      // Group leaders who are not admins get Admin Functions with only Manage Groups.
      // The menu header points at Manage Groups because /admin-functions itself is admin-only.
      const adminMenu = getMainMenuById("adminFunctions");
      const groupsSubmenu = adminMenu?.submenus.find((submenu) => submenu.path === MANAGE_GROUPS_PATH);
      const shownAdminMenu = menus.find((menu) => menu.id === "adminFunctions");
      if (shownAdminMenu && groupsSubmenu && !shownAdminMenu.submenus.some((submenu) => submenu.path === MANAGE_GROUPS_PATH)) {
        menus = menus.map((menu) =>
          menu === shownAdminMenu ? { ...menu, submenus: [...menu.submenus, { ...groupsSubmenu, adminOnly: false }] } : menu,
        );
      } else if (adminMenu && groupsSubmenu && !shownAdminMenu) {
        const leaderMenu: MainMenu = {
          ...adminMenu,
          path: MANAGE_GROUPS_PATH,
          adminOnly: false,
          submenus: [{ ...groupsSubmenu, adminOnly: false }],
        };
        const adminIndex = MAIN_MENUS.findIndex((menu) => menu.id === "adminFunctions");
        const insertAt = menus.findIndex(
          (menu) => MAIN_MENUS.findIndex((entry) => entry.id === menu.id) > adminIndex,
        );
        menus = insertAt === -1 ? [...menus, leaderMenu] : [...menus.slice(0, insertAt), leaderMenu, ...menus.slice(insertAt)];
      }
    }
    return menus;
  }, [leadsAnyGroup, permissionGrants, session.role]);
  const activeMenu = useMemo(
    () => getMainMenuByPath(location.pathname),
    [location.pathname],
  );
  const activeSubmenu = useMemo(
    () => getSubmenuForPath(location.pathname),
    [location.pathname],
  );
  const schedulerEnabled = readSchedulerEnabledFromDraft();
  const accountInitials = sessionInitials(session.username);

  const breadcrumb = useMemo(() => {
    const path = normalizePath(location.pathname);
    if (path === "/settings/profile") {
      return { primary: "Settings", secondary: "Profile Management" };
    }
    if (path === "/settings/notifications") {
      return { primary: "Settings", secondary: "Notifications" };
    }
    if (path === "/settings/display") {
      return { primary: "Settings", secondary: "Edit My Display" };
    }
    if (path === "/access-denied") {
      return { primary: "Access Denied", secondary: null };
    }
    if (path.startsWith("/incidents-mapping/incidents/")) {
      return {
        primary: "Incidents / Mapping",
        secondary: "Incidents",
        secondaryPath: "/incidents-mapping/incidents",
        tertiary: "Incident Detail",
      };
    }
    if (!activeMenu) {
      return { primary: "Dashboard", secondary: null, secondaryPath: null, tertiary: null };
    }
    if (!activeSubmenu) {
      return { primary: activeMenu.title, secondary: null, secondaryPath: null, tertiary: null };
    }
    return {
      primary: activeMenu.title,
      secondary: activeSubmenu.label,
      secondaryPath: null,
      tertiary: null,
    };
  }, [activeMenu, activeSubmenu, location.pathname]);

  const handleNavClick = () => {
    setMobileNavOpen(false);
    setSettingsOpen(false);
  };

  const expandedMenuForRender = expandedMenuId === false ? null : (expandedMenuId ?? activeMenu?.id);

  const revealActiveMenu = () => {
    if (!activeMenu) return;
    setExpandedMenuId(activeMenu.id);
    if (window.matchMedia("(max-width: 1024px)").matches) {
      setMobileNavOpen(true);
      return;
    }
    if (sidebarHidden) {
      setSidebarHidden(false);
      writeShellSidebarHidden(false);
    }
  };

  const handleLogout = () => {
    onLogout();
    setSettingsOpen(false);
    navigate("/auth", { replace: true });
  };

  useEffect(() => {
    sidebarWidthRef.current = sidebarWidth;
  }, [sidebarWidth]);

  useEffect(() => {
    const handleDepartmentLogoUpdate = () => {
      if (typeof window === "undefined") {
        return;
      }
      setDepartmentLogoDataUrl(
        window.localStorage.getItem(DEPARTMENT_LOGO_DATA_URL_STORAGE_KEY) ?? "",
      );
    };

    window.addEventListener("department-logo-updated", handleDepartmentLogoUpdate);
    return () => {
      window.removeEventListener("department-logo-updated", handleDepartmentLogoUpdate);
    };
  }, []);
  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const activeResize = activeSidebarResize.current;
      if (!activeResize) {
        return;
      }
      const delta = event.clientX - activeResize.startX;
      const nextWidth = Math.min(
        MAX_SHELL_SIDEBAR_WIDTH,
        Math.max(MIN_SHELL_SIDEBAR_WIDTH, activeResize.startWidth + delta),
      );
      setSidebarWidth((previous) => (previous === nextWidth ? previous : nextWidth));
    };

    const stopResize = () => {
      if (!activeSidebarResize.current) {
        return;
      }
      activeSidebarResize.current = null;
      document.body.classList.remove("resizing-shell-sidebar");
      writeShellSidebarWidth(sidebarWidthRef.current);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopResize);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopResize);
      document.body.classList.remove("resizing-shell-sidebar");
    };
  }, []);

  const startSidebarResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (mobileNavOpen) {
      return;
    }
    event.preventDefault();
    activeSidebarResize.current = {
      startX: event.clientX,
      startWidth: sidebarWidth,
    };
    document.body.classList.add("resizing-shell-sidebar");
  };

  const shellLayoutStyle = {
    "--shell-sidebar-width": `${sidebarWidth}px`,
  } as CSSProperties;

  return (
    <AccessEditProvider>
    <div
      className={`shell-layout${sidebarHidden ? " sidebar-hidden" : ""}`}
      style={shellLayoutStyle}
    >
      {mobileNavOpen ? (
        <button
          type="button"
          className="mobile-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
        />
      ) : null}

      <aside className={`sidebar ${mobileNavOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <div className="sidebar-logo">
            {departmentLogoDataUrl ? (
              <img
                src={departmentLogoDataUrl}
                alt="Department logo"
                className="sidebar-logo-image"
              />
            ) : (
              <Shield size={18} />
            )}
          </div>
          <div>
            <strong>Fire Ultimate</strong>
            <span>Fire Department Software</span>
          </div>
        </div>

        <nav className="nav-groups">
          {visibleMenus.map((menu) => {
            const Icon = menu.icon;
            const menuRootPath = getMainMenuById(menu.id)?.path ?? menu.path;
            const isMenuRoute =
              location.pathname === menuRootPath ||
              location.pathname.startsWith(`${menuRootPath}/`);
            const visibleSubmenus = menu.submenus.filter(
              (submenu) =>
                !(
                  !isAdminOrHigher(session.role) &&
                  !schedulerEnabled &&
                  submenu.path === "/personnel/schedule"
                ),
            );
            const hasSubmenus = visibleSubmenus.length > 0;
            const isExpanded = hasSubmenus && menu.id === expandedMenuForRender;

            return (
              <section
                key={menu.id}
                className={`nav-module ${isMenuRoute ? "active" : ""}`}
              >
                <div className="nav-module-header">
                  <NavLink
                    to={menu.path}
                    className={({ isActive }) =>
                      `nav-module-link ${
                        isActive || isMenuRoute ? "active" : ""
                      }`
                    }
                    onClick={() => {
                      setExpandedMenuId(menu.id);
                      handleNavClick();
                    }}
                  >
                    <Icon size={16} />
                    <span>{menu.title}</span>
                  </NavLink>

                  <ModuleSettingsGear
                    modules={moduleSettingsForMenu(menuRootPath)}
                    title={`${menu.title} settings`}
                    className="module-toggle nav-module-settings"
                  />

                  {hasSubmenus ? (
                    <button
                      type="button"
                      className={`module-toggle ${isExpanded ? "expanded" : ""}`}
                      aria-label={`Toggle ${menu.title} submenu`}
                      onClick={() =>
                        setExpandedMenuId((previous) => {
                          const showing = previous === false ? null : (previous ?? activeMenu?.id);
                          return showing === menu.id ? false : menu.id;
                        })
                      }
                    >
                      <ChevronDown size={16} />
                    </button>
                  ) : null}
                </div>

                {hasSubmenus ? (
                  <div className={`submenu-links ${isExpanded ? "open" : ""}`}>
                    {visibleSubmenus.map((submenu) => {
                      const isBeta = !submenu.isBuilt;
                      const canClickBeta = isSuperadmin(session.role);
                      const isDisabledSchedulerSubmenu =
                        submenu.path === "/personnel/schedule" && !schedulerEnabled;
                      const showDisabledSchedulerBadge =
                        isDisabledSchedulerSubmenu &&
                        isAdminOrHigher(session.role);
                      if (isBeta && !canClickBeta) {
                        return (
                          <span
                            key={submenu.path}
                            className="submenu-link submenu-link-beta"
                            title="Beta — super admin only"
                          >
                            {submenu.label}
                            <span className="beta-label-inline"> Beta</span>
                          </span>
                        );
                      }
                      if (showDisabledSchedulerBadge) {
                        return (
                          <span
                            key={submenu.path}
                            className="submenu-link submenu-link-beta"
                            title="Disabled — Schedule Settings is off"
                          >
                            {submenu.label}
                            <span className="beta-label-inline"> Disabled</span>
                          </span>
                        );
                      }
                      const link = (
                        <NavLink
                          key={submenu.path}
                          to={submenu.path}
                          className={({ isActive }) =>
                            `submenu-link ${isActive ? "active" : ""}`
                          }
                          onClick={() => {
                            setExpandedMenuId(menu.id);
                            handleNavClick();
                          }}
                        >
                          {submenu.label}
                        </NavLink>
                      );
                      return submenu.accessKey ? (
                        <AccessGate key={submenu.path} permission={submenu.accessKey} label={`${submenu.label} page`}>
                          {link}
                        </AccessGate>
                      ) : (
                        link
                      );
                    })}
                  </div>
                ) : null}
              </section>
            );
          })}
        </nav>
      </aside>

      <div
        className="sidebar-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize main navigation sidebar"
        onPointerDown={startSidebarResize}
      />

      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-button mobile-nav-toggle"
              aria-label="Open navigation"
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu size={18} />
            </button>

            <button
              type="button"
              className="icon-button sidebar-hide-toggle"
              aria-label={sidebarHidden ? "Show sidebar" : "Hide sidebar"}
              aria-pressed={sidebarHidden}
              title={sidebarHidden ? "Show sidebar" : "Hide sidebar"}
              onClick={toggleSidebarHidden}
            >
              {sidebarHidden ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>

            <div className="breadcrumb">
              {activeMenu && breadcrumb.primary === activeMenu.title ? (
                <button
                  type="button"
                  className="breadcrumb-link"
                  title={`Show the ${activeMenu.title} menu`}
                  onClick={revealActiveMenu}
                >
                  {breadcrumb.primary}
                </button>
              ) : (
                <span>{breadcrumb.primary}</span>
              )}
              {breadcrumb.secondary ? (
                <>
                  <ChevronRight size={20} />
                  {breadcrumb.secondaryPath ? (
                    <NavLink className="breadcrumb-link breadcrumb-secondary" to={breadcrumb.secondaryPath}>
                      {breadcrumb.secondary}
                    </NavLink>
                  ) : (
                    <span className="breadcrumb-secondary">{breadcrumb.secondary}</span>
                  )}
                </>
              ) : null}
              {breadcrumb.tertiary ? (
                <>
                  <ChevronRight size={20} />
                  <span className="breadcrumb-secondary">{breadcrumb.tertiary}</span>
                </>
              ) : null}
            </div>
            {pageModuleSettings ? (
              <ModuleSettingsGear modules={[pageModuleSettings]} title={`${pageModuleSettings.title} settings`} />
            ) : null}
          </div>

          <div className="topbar-right">
            <NotificationBell
              onOpenDashboardAlerts={() => {
                if (normalizePath(location.pathname) === "/dashboard") {
                  document.getElementById("dashboard-alerts")?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  });
                  return;
                }
                navigate("/dashboard", { state: { focusAlerts: true } });
              }}
            />

            <EditAccessToggle />

            <span className={`role-badge role-${session.role}`}>
              {isSuperadmin(session.role)
                ? "Super Admin"
                : isAdminOrHigher(session.role)
                  ? "Admin"
                  : "User"}
            </span>

            <div className="settings-wrap topbar-account">
              <button
                type="button"
                className="topbar-account-button"
                aria-label={`Settings for ${session.username}`}
                aria-expanded={settingsOpen}
                aria-haspopup="menu"
                onClick={() => setSettingsOpen((previous) => !previous)}
              >
                <span className="topbar-avatar" aria-hidden>
                  {accountInitials}
                </span>
                <ChevronDown size={16} className="topbar-account-chevron" />
              </button>

              {settingsOpen ? (
                <div className="settings-dropdown">
                  <NavLink
                    to="/settings/profile"
                    className="settings-dropdown-item"
                    onClick={() => setSettingsOpen(false)}
                  >
                    <UserRound size={15} />
                    <span>Profile Management</span>
                  </NavLink>
                  <NavLink
                    to="/settings/notifications"
                    className="settings-dropdown-item"
                    onClick={() => setSettingsOpen(false)}
                  >
                    <Bell size={15} />
                    <span>Notifications</span>
                  </NavLink>
                  <NavLink
                    to="/settings/display"
                    className="settings-dropdown-item"
                    onClick={() => setSettingsOpen(false)}
                  >
                    <Palette size={15} />
                    <span>Edit My Display</span>
                  </NavLink>
                  <button
                    type="button"
                    className="settings-dropdown-item settings-logout"
                    onClick={handleLogout}
                  >
                    <LogOut size={15} />
                    <span>Logout</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="page-content">
          {activeSubmenu?.accessKey && normalizePath(location.pathname) === activeSubmenu.path ? (
            <AccessPageBar view={activeSubmenu.accessKey} edit={activeSubmenu.editKey} />
          ) : null}
          <Outlet />
        </main>
      </div>
    </div>
    </AccessEditProvider>
  );
}

function MenuDisplayCards({
  menu,
  role,
  submenuVisibility,
}: MenuDisplayCardsProps) {
  const permissionGrants = useMyPermissions();
  const schedulerEnabled = readSchedulerEnabledFromDraft();
  const [editorOpen, setEditorOpen] = useState(false);
  const [displayConfig, setDisplayConfig] = useState<DisplayCardConfig>(() =>
    readDisplayCardConfig(),
  );

  useEffect(() => {
    const syncCards = () => setDisplayConfig(readDisplayCardConfig());
    window.addEventListener("department-display-cards-updated", syncCards);
    return () => window.removeEventListener("department-display-cards-updated", syncCards);
  }, []);

  const defaultCards = useMemo(
    () =>
      menu.submenus.filter(
        (submenu) =>
          canOpenSubmenu(submenu, menu, role, permissionGrants) &&
          submenuVisibility[submenu.path] !== false &&
          !(!isAdminOrHigher(role) && !schedulerEnabled && submenu.path === "/personnel/schedule"),
      ),
    [menu, permissionGrants, role, schedulerEnabled, submenuVisibility],
  );
  const defaultPathSet = useMemo(
    () => new Set<string>(defaultCards.map((submenu) => submenu.path)),
    [defaultCards],
  );
  const selectableOptions = useMemo(
    () =>
      getDisplayCardOptions(role, permissionGrants).filter(
        (option) =>
          submenuVisibility[option.path] !== false &&
          !(!isAdminOrHigher(role) && !schedulerEnabled && option.path === "/personnel/schedule"),
      ),
    [permissionGrants, role, schedulerEnabled, submenuVisibility],
  );
  const selectableMap = useMemo(
    () =>
      new Map<string, DisplayCardOption>(
        selectableOptions.map((option) => [option.path, option]),
      ),
    [selectableOptions],
  );

  const extraCardPaths = displayConfig[menu.id] ?? [];
  const extraCards = extraCardPaths.reduce<DisplayCardOption[]>(
    (cardsAccumulator, path) => {
      const card = selectableMap.get(path);
      if (card && !defaultPathSet.has(card.path)) {
        cardsAccumulator.push(card);
      }
      return cardsAccumulator;
    },
    [],
  );

  const cards: DisplayCardOption[] = [
    ...defaultCards.map((submenu) => ({
      ...submenu,
      parentMenuId: menu.id,
      parentMenuTitle: menu.title,
    })),
    ...extraCards,
  ];

  const updateMenuCardSelection = (path: string) => {
    if (defaultPathSet.has(path) || !isAdminOrHigher(role)) {
      return;
    }

    setDisplayConfig((previous) => {
      const current = previous[menu.id] ?? [];
      const next = current.includes(path)
        ? current.filter((item) => item !== path)
        : [...current, path];
      const normalized: DisplayCardConfig = {
        ...previous,
        [menu.id]: next,
      };

      if (next.length === 0) {
        delete normalized[menu.id];
      }

      writeDisplayCardConfig(normalized);
      void patchSharedDepartmentSettings({ displayCards: normalized }).catch((error: unknown) => {
        writeDisplayCardConfig(previous);
        setDisplayConfig(previous);
        window.alert(error instanceof Error ? error.message : "Submenu cards were not saved.");
      });
      return normalized;
    });
  };

  return (
    <section className="panel">
      <div className="panel-header display-panel-header">
        <div>
          <h2>Submenu Cards</h2>
          <p className="panel-caption">
            Click a card to open that submenu directly.
          </p>
        </div>

        {isAdminOrHigher(role) ? <div className="edit-display-wrap">
          <button
            type="button"
            className="edit-display-link"
            onClick={() => setEditorOpen((previous) => !previous)}
          >
            Edit display
          </button>

          {editorOpen ? (
            <div className="edit-display-dropdown">
              <p>Choose extra submenu cards to show on this screen.</p>
              <ul>
                {selectableOptions.map((option) => {
                  const isDefault = defaultPathSet.has(option.path);
                  const isChecked =
                    isDefault || (displayConfig[menu.id] ?? []).includes(option.path);
                  return (
                    <li key={option.path}>
                      <label>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={isDefault}
                          onChange={() => updateMenuCardSelection(option.path)}
                        />
                        <span>
                          {option.label} <em>({option.parentMenuTitle})</em>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              <small>
                Default submenu cards for this menu stay pinned and cannot be
                removed.
              </small>
            </div>
          ) : null}
        </div> : null}
      </div>

      {cards.length > 0 ? (
        <section className="submenu-card-grid">
          {cards.map((card) => {
            const isBeta = !card.isBuilt;
            const canClickBeta = isSuperadmin(role);
            const showDisabledSchedulerCard =
              card.path === "/personnel/schedule" &&
              !schedulerEnabled &&
              isAdminOrHigher(role);
            if (isBeta && !canClickBeta) {
              return (
                <div
                  key={`${menu.id}-${card.path}`}
                  className="submenu-card submenu-card-beta"
                  title="Beta — super admin only"
                >
                  <div className="submenu-card-header">
                    <h2>{card.label}</h2>
                    <span className="build-status build-planned beta-label">
                      Beta
                    </span>
                  </div>
                  <p>{card.summary}</p>
                  <span className="submenu-card-origin">{card.parentMenuTitle}</span>
                </div>
              );
            }
            if (showDisabledSchedulerCard) {
              return (
                <div
                  key={`${menu.id}-${card.path}`}
                  className="submenu-card submenu-card-beta"
                  title="Disabled — Schedule Settings is off"
                >
                  <div className="submenu-card-header">
                    <h2>{card.label}</h2>
                    <span className="build-status build-planned beta-label">
                      Disabled
                    </span>
                  </div>
                  <p>{card.summary}</p>
                  <span className="submenu-card-origin">{card.parentMenuTitle}</span>
                </div>
              );
            }
            return (
              <NavLink
                key={`${menu.id}-${card.path}`}
                to={card.path}
                className="submenu-card submenu-card-link"
              >
                <div className="submenu-card-header">
                  <h2>{card.label}</h2>
                  <span
                    className={`build-status ${
                      card.isBuilt ? "build-ready" : "build-planned beta-label"
                    }`}
                  >
                    {card.isBuilt ? "Built" : "Beta"}
                  </span>
                </div>
                <p>{card.summary}</p>
                <span className="submenu-card-origin">{card.parentMenuTitle}</span>
              </NavLink>
            );
          })}
        </section>
      ) : (
        <p className="panel-description">
          This menu currently has no visible submenu cards. Use{" "}
          <strong>Edit display</strong> to add cards from other menus.
        </p>
      )}
    </section>
  );
}

function formatAlertDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  return match ? `${match[2]}-${match[3]}-${match[1].slice(2)}` : value;
}

function DashboardAttentionAlerts({ anchorId }: { anchorId?: string }) {
  const [alerts, setAlerts] = useState<
    Array<{ id: string; personName: string; apparatus: string; dateKey: string; requiredQualification: string }>
  >([]);
  useEffect(() => {
    let active = true;
    void fetch("/api/qualification-overrides")
      .then(async (response) => (response.ok ? response.json() : null))
      .then((json: { ok?: boolean; canReview?: boolean; requests?: Array<{ id: string; personName: string; apparatus: string; dateKey: string; requiredQualification: string; status: string }> } | null) => {
        if (!active || !json?.ok || json.canReview !== true || !Array.isArray(json.requests)) return;
        setAlerts(json.requests.filter((row) => row.status === "pending"));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  if (alerts.length === 0) return null;
  return (
    <article id={anchorId} className="panel dashboard-attention-alerts">
      <h2>Alerts</h2>
      <ul>
        {alerts.map((alert) => (
          <li key={alert.id}>
            <NavLink to="/personnel/trades">
              <strong>
                {`* ${alert.personName} ${
                  alert.requiredQualification === "Remove from seat"
                    ? `request to cancel shift on ${alert.apparatus || "an apparatus"} for ${formatAlertDate(alert.dateKey)}.`
                    : alert.requiredQualification.startsWith("Partial shift ")
                      ? `asked to work ${alert.requiredQualification.replace("Partial shift ", "").replace("-", " to ")} on ${alert.apparatus || "an apparatus"} for ${formatAlertDate(alert.dateKey)}.`
                      : `needs approval to fill the ${alert.requiredQualification} seat on ${alert.apparatus || "an apparatus"} for ${formatAlertDate(alert.dateKey)}.`
                }`}
              </strong>
            </NavLink>
          </li>
        ))}
      </ul>
    </article>
  );
}

function DashboardPage({ role, submenuVisibility }: DashboardPageProps) {
  const location = useLocation();
  const dashboardMenu = getMainMenuById("dashboard");

  useEffect(() => {
    const state = location.state as { focusAlerts?: boolean } | null;
    if (!state?.focusAlerts) return;
    document.getElementById("dashboard-alerts")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, [location.state]);

  return (
    <ModuleDashboardPage
      alerts={<DashboardAttentionAlerts anchorId="dashboard-alerts" />}
      footer={
        dashboardMenu ? (
          <MenuDisplayCards menu={dashboardMenu} role={role} submenuVisibility={submenuVisibility} />
        ) : null
      }
    />
  );
}

function IncidentsListPage({
  role,
  incidentDisplaySettings,
  onSaveIncidentDisplaySettings,
  incidentCalls,
  onCreateIncidentCall,
}: IncidentsListPageProps) {
  const navigate = useNavigate();
  const permissionGrants = useMyPermissions();
  const canCreateIncident = permissionGrants?.["incidents.create"] === true;
  const [isFieldEditorOpen, setIsFieldEditorOpen] = useState(false);
  const [fieldEditorError, setFieldEditorError] = useState("");
  const [dragFieldId, setDragFieldId] = useState<IncidentCallFieldId | null>(null);
  const [fieldEditorOrderDraft, setFieldEditorOrderDraft] = useState<IncidentCallFieldId[]>([]);
  const [fieldEditorVisibilityDraft, setFieldEditorVisibilityDraft] = useState<
    Record<IncidentCallFieldId, boolean>
  >(
    () =>
      Object.fromEntries(
        INCIDENT_CALL_FIELD_OPTIONS.map((field) => [field.id, true]),
      ) as Record<IncidentCallFieldId, boolean>,
  );
  const [callFieldWidths, setCallFieldWidths] = useState<Record<IncidentCallFieldId, number>>(
    () => ({
      ...DEFAULT_CALL_FIELD_WIDTHS,
      ...(incidentDisplaySettings.callFieldWidths ?? {}),
    }),
  );
  const [isCreateIncidentModalOpen, setIsCreateIncidentModalOpen] = useState(false);
  const incidentsSetup = useMemo(() => readIncidentsSetupConfigFromDraft(), []);
  const apparatusOptions = useMemo(() => readApparatusOptionsFromDraft(), []);
  const [createIncidentDraft, setCreateIncidentDraft] = useState<IncidentCreatePayload>(() => ({
    incident_internal_id: "",
    dispatch_internal_id: "",
    incidentType: incidentsSetup.incidentTypeOptions[0] ?? "",
    priority: incidentsSetup.priorityOptions[0] ?? "",
    stillDistrict: incidentsSetup.stillDistrictOptions[0] ?? "",
    currentState: incidentsSetup.currentStateOptions[0] ?? "Draft",
    reportedBy: "",
    assignedUnits: [],
    address: "",
    occupancy: "",
    callbackNumber: "",
    dispatchNotes: "",
    incidentOnsetDate: getDefaultIncidentOnsetDate(),
    incidentOnsetTime: getDefaultIncidentOnsetTime(),
    initialDispatchCode: "",
    dispatchInfo: "",
  }));
  const [createIncidentError, setCreateIncidentError] = useState("");
  const isIncidentFieldVisible = useCallback(
    (fieldKey: IncidentSetupRequiredFieldKey) => incidentsSetup.visibleFields[fieldKey] !== false,
    [incidentsSetup.visibleFields],
  );
  const activeResizeField = useRef<{
    fieldId: IncidentCallFieldId;
    startX: number;
    startWidth: number;
  } | null>(null);
  const callFieldWidthsRef = useRef(callFieldWidths);
  const incidentDisplaySettingsRef = useRef(incidentDisplaySettings);
  const onSaveIncidentDisplaySettingsRef = useRef(onSaveIncidentDisplaySettings);

  const visibleCallFieldOrder = dedupeCallFieldOrder(
    incidentDisplaySettings.callFieldOrder.filter((fieldId) =>
      VALID_CALL_FIELD_IDS.has(fieldId) &&
      (INCIDENT_CALL_FIELD_TO_SETUP_FIELD[fieldId]
        ? isIncidentFieldVisible(INCIDENT_CALL_FIELD_TO_SETUP_FIELD[fieldId]!)
        : true),
    ),
  );
  const defaultVisibleCallFieldOrder = dedupeCallFieldOrder(
    DEFAULT_INCIDENT_CALL_FIELD_ORDER.filter((fieldId) =>
      INCIDENT_CALL_FIELD_TO_SETUP_FIELD[fieldId]
        ? isIncidentFieldVisible(INCIDENT_CALL_FIELD_TO_SETUP_FIELD[fieldId]!)
        : true,
    ),
  );
  const callFieldOrder =
    visibleCallFieldOrder.length > 0 ? visibleCallFieldOrder : defaultVisibleCallFieldOrder;
  const fieldLabelById = useMemo(
    () =>
      Object.fromEntries(
        INCIDENT_CALL_FIELD_OPTIONS.map((field) => [field.id, field.label]),
      ) as Record<IncidentCallFieldId, string>,
    [],
  );
  const allConfigurableCallFields = useMemo(
    () => INCIDENT_CALL_FIELD_OPTIONS.map((field) => field.id),
    [],
  );

  const getCompleteCallFieldOrder = useCallback(
    (sourceOrder: IncidentCallFieldId[]): IncidentCallFieldId[] => {
      const deduped = dedupeCallFieldOrder(sourceOrder.filter((fieldId) => VALID_CALL_FIELD_IDS.has(fieldId)));
      const missing = allConfigurableCallFields.filter((fieldId) => !deduped.includes(fieldId));
      return [...deduped, ...missing];
    },
    [allConfigurableCallFields],
  );

  const openCallDetail = (callNumber: string) => {
    navigate(`/incidents-mapping/incidents/${encodeURIComponent(callNumber)}`);
  };
  const queueCalls = useMemo(
    () => incidentCalls.filter((entry) => !isIncidentHiddenFromQueue(entry)),
    [incidentCalls],
  );
  const resetCreateIncidentDraft = () => {
    setCreateIncidentDraft({
      incident_internal_id: "",
      dispatch_internal_id: "",
      incidentType: incidentsSetup.incidentTypeOptions[0] ?? "",
      priority: incidentsSetup.priorityOptions[0] ?? "",
      stillDistrict: incidentsSetup.stillDistrictOptions[0] ?? "",
      currentState: incidentsSetup.currentStateOptions[0] ?? "Draft",
      reportedBy: "",
      assignedUnits: [],
      address: "",
      occupancy: "",
      callbackNumber: "",
      dispatchNotes: "",
      incidentOnsetDate: getDefaultIncidentOnsetDate(),
      incidentOnsetTime: getDefaultIncidentOnsetTime(),
      initialDispatchCode: "",
      dispatchInfo: "",
    });
    setCreateIncidentError("");
  };

  const handleOpenCreateIncidentModal = () => {
    resetCreateIncidentDraft();
    setIsCreateIncidentModalOpen(true);
  };

  const handleCreateIncident = async () => {
    const required = incidentsSetup.requiredFields;
    if (
      isIncidentFieldVisible("incidentNumber") &&
      required.incidentNumber &&
      !createIncidentDraft.incident_internal_id.trim()
    ) {
      setCreateIncidentError("Incident Number is required.");
      return;
    }
    if (
      isIncidentFieldVisible("dispatchNumber") &&
      required.dispatchNumber &&
      !createIncidentDraft.dispatch_internal_id.trim()
    ) {
      setCreateIncidentError("Dispatch Number is required.");
      return;
    }
    if (
      isIncidentFieldVisible("incidentType") &&
      required.incidentType &&
      !createIncidentDraft.incidentType.trim()
    ) {
      setCreateIncidentError("Incident Type is required.");
      return;
    }
    if (
      isIncidentFieldVisible("priority") &&
      required.priority &&
      !createIncidentDraft.priority.trim()
    ) {
      setCreateIncidentError("Priority is required.");
      return;
    }
    if (
      isIncidentFieldVisible("stillDistrict") &&
      required.stillDistrict &&
      !createIncidentDraft.stillDistrict.trim()
    ) {
      setCreateIncidentError("Still District is required.");
      return;
    }
    if (
      isIncidentFieldVisible("currentState") &&
      required.currentState &&
      !createIncidentDraft.currentState.trim()
    ) {
      setCreateIncidentError("Status is required.");
      return;
    }
    if (
      isIncidentFieldVisible("reportedBy") &&
      required.reportedBy &&
      !createIncidentDraft.reportedBy.trim()
    ) {
      setCreateIncidentError("Reported By is required.");
      return;
    }
    if (
      isIncidentFieldVisible("assignedUnits") &&
      required.assignedUnits &&
      createIncidentDraft.assignedUnits.length === 0
    ) {
      setCreateIncidentError("At least one assigned unit is required.");
      return;
    }
    if (
      isIncidentFieldVisible("address") &&
      required.address &&
      !createIncidentDraft.address.trim()
    ) {
      setCreateIncidentError("Address is required.");
      return;
    }
    if (
      isIncidentFieldVisible("callbackNumber") &&
      required.callbackNumber &&
      !createIncidentDraft.callbackNumber.trim()
    ) {
      setCreateIncidentError("Callback Number is required.");
      return;
    }
    if (
      isIncidentFieldVisible("dispatchNotes") &&
      required.dispatchNotes &&
      !createIncidentDraft.dispatchNotes.trim()
    ) {
      setCreateIncidentError("Dispatch Notes is required.");
      return;
    }
    const onsetDate = createIncidentDraft.incidentOnsetDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(onsetDate)) {
      setCreateIncidentError("Incident onset date must be YYYY-MM-DD.");
      return;
    }
    // Time is normalized in handleCreateIncidentCall via parseTimeInput24h (e.g. 161654 → 16:16:54)
    try {
      const nextIncident = await onCreateIncidentCall(createIncidentDraft);
      setIsCreateIncidentModalOpen(false);
      openCallDetail(nextIncident.callNumber);
    } catch (err) {
      setCreateIncidentError(
        err instanceof Error ? err.message : "Failed to create incident.",
      );
    }
  };

  useEffect(() => {
    callFieldWidthsRef.current = callFieldWidths;
  }, [callFieldWidths]);

  useEffect(() => {
    incidentDisplaySettingsRef.current = incidentDisplaySettings;
  }, [incidentDisplaySettings]);

  useEffect(() => {
    onSaveIncidentDisplaySettingsRef.current = onSaveIncidentDisplaySettings;
  }, [onSaveIncidentDisplaySettings]);

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const activeResize = activeResizeField.current;
      if (!activeResize) {
        return;
      }

      const delta = event.clientX - activeResize.startX;
      const nextWidth = Math.min(
        MAX_CALL_FIELD_WIDTH,
        Math.max(MIN_CALL_FIELD_WIDTH, activeResize.startWidth + delta),
      );

      setCallFieldWidths((previous) => {
        if (previous[activeResize.fieldId] === nextWidth) {
          return previous;
        }
        return {
          ...previous,
          [activeResize.fieldId]: nextWidth,
        };
      });
    };

    const stopResize = () => {
      if (!activeResizeField.current) {
        return;
      }
      activeResizeField.current = null;
      document.body.classList.remove("resizing-dispatch-columns");
      onSaveIncidentDisplaySettingsRef.current({
        ...incidentDisplaySettingsRef.current,
        callFieldWidths: { ...callFieldWidthsRef.current },
      });
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopResize);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopResize);
      document.body.classList.remove("resizing-dispatch-columns");
    };
  }, []);

  const openFieldEditor = () => {
    const visibleSet = new Set(
      incidentDisplaySettings.callFieldOrder.filter((fieldId) => VALID_CALL_FIELD_IDS.has(fieldId)),
    );
    setFieldEditorOrderDraft(getCompleteCallFieldOrder(incidentDisplaySettings.callFieldOrder));
    setFieldEditorVisibilityDraft(
      Object.fromEntries(
        allConfigurableCallFields.map((fieldId) => [fieldId, visibleSet.has(fieldId)]),
      ) as Record<IncidentCallFieldId, boolean>,
    );
    setFieldEditorError("");
    setIsFieldEditorOpen(true);
  };

  const handleFieldDrop = (targetFieldId: IncidentCallFieldId) => {
    if (!dragFieldId || dragFieldId === targetFieldId) {
      return;
    }
    setFieldEditorOrderDraft((previous) => {
      const fromIndex = previous.indexOf(dragFieldId);
      const toIndex = previous.indexOf(targetFieldId);
      if (fromIndex < 0 || toIndex < 0) {
        return previous;
      }
      const nextOrder = [...previous];
      nextOrder.splice(fromIndex, 1);
      nextOrder.splice(toIndex, 0, dragFieldId);
      return nextOrder;
    });
    setDragFieldId(null);
  };

  const toggleFieldVisibilityFromEditor = (fieldId: IncidentCallFieldId) => {
    setFieldEditorVisibilityDraft((previous) => ({
      ...previous,
      [fieldId]: !previous[fieldId],
    }));
  };

  const applyFieldEditor = () => {
    const visibleOrder = fieldEditorOrderDraft.filter(
      (fieldId) => fieldEditorVisibilityDraft[fieldId],
    );
    if (!visibleOrder.length) {
      setFieldEditorError("At least one column must remain visible.");
      return;
    }
    onSaveIncidentDisplaySettings({
      ...incidentDisplaySettings,
      callFieldOrder: visibleOrder,
      callFieldWidths: { ...callFieldWidths },
    });
    setDragFieldId(null);
    setIsFieldEditorOpen(false);
    setFieldEditorError("");
  };

  const startFieldResize = (
    fieldId: IncidentCallFieldId,
    event: ReactPointerEvent<HTMLSpanElement>,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    activeResizeField.current = {
      fieldId,
      startX: event.clientX,
      startWidth: callFieldWidths[fieldId] ?? DEFAULT_CALL_FIELD_WIDTHS[fieldId],
    };
    document.body.classList.add("resizing-dispatch-columns");
  };

  const dispatchGridStyle = {
    "--dispatch-grid-columns": callFieldOrder
      .map((fieldId) => {
        const width = callFieldWidths[fieldId] ?? DEFAULT_CALL_FIELD_WIDTHS[fieldId];
        const clampedWidth = Math.min(
          MAX_CALL_FIELD_WIDTH,
          Math.max(MIN_CALL_FIELD_WIDTH, width),
        );
        return `${clampedWidth}px`;
      })
      .join(" "),
  } as CSSProperties;

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Incidents / Mapping | Incidents</h1>
          <p>
            Click any call row to open full incident details with call
            information, map, apparatus, and dispatch notes.
          </p>
        </div>
        <div className="header-actions">
          {isSuperadmin(role) ? (
            <button
              type="button"
              className="secondary-button placeholder-superadmin-warning"
            >
              Export Call Queue
            </button>
          ) : null}
          {canCreateIncident ? (
            <button type="button" className="primary-button" onClick={handleOpenCreateIncidentModal}>
              Create Incident
            </button>
          ) : null}
        </div>
      </header>

      <section className="panel-grid">
        <article className="panel">
          <div className="panel-header">
            <h2>Incidents</h2>
            <button
              type="button"
              className="secondary-button compact-button"
              onClick={openFieldEditor}
            >
              <Settings size={15} style={{ marginRight: "0.35rem" }} />
              Configure Table
            </button>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Call #</th>
                  <th>
                    <div
                      className="dispatch-grid-line dispatch-grid-header"
                      style={dispatchGridStyle}
                    >
                      {callFieldOrder.map((fieldId, index) => (
                        <span
                          key={`header-${fieldId}`}
                          className={`dispatch-field dispatch-field-${fieldId} dispatch-header-field`}
                        >
                          <span className="dispatch-header-label">{fieldLabelById[fieldId]}</span>
                          {index < callFieldOrder.length - 1 ? (
                            <span
                              className="dispatch-column-resizer"
                              role="separator"
                              aria-label={`Resize ${fieldLabelById[fieldId]} column`}
                              aria-orientation="vertical"
                              onPointerDown={(event) => startFieldResize(fieldId, event)}
                              title={`Drag to resize ${fieldLabelById[fieldId]}`}
                            >
                              |
                            </span>
                          ) : null}
                        </span>
                      ))}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {queueCalls.map((call) => (
                  <tr
                    key={call.callNumber}
                    className="clickable-row"
                    role="button"
                    tabIndex={0}
                    onClick={() => openCallDetail(call.callNumber)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openCallDetail(call.callNumber);
                      }
                    }}
                  >
                    <td>
                      <strong className="call-number-text">
                        {getIncidentDisplayNumber(call)}
                      </strong>
                    </td>
                    <td>
                      <div className="dispatch-info-cell">
                        <div className="dispatch-grid-line" style={dispatchGridStyle}>
                          {callFieldOrder.map((fieldId) => (
                            <span
                              key={`${call.callNumber}-${fieldId}`}
                              className={`dispatch-field dispatch-field-${fieldId}`}
                            >
                              {getCallFieldValue(call, fieldId)}
                            </span>
                          ))}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
                {queueCalls.length === 0 ? (
                  <tr>
                    <td colSpan={2}>
                      <div className="empty-message">
                        No incidents yet.
                        {canCreateIncident ? " Click Create Incident to start a live record." : ""}
                      </div>
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <p className="panel-description">
            Future API integration will update these calls and notes in real-time as
            dispatch centers enter new information.
          </p>
        </article>
      </section>
      {isFieldEditorOpen ? (
        <div className="department-editor-backdrop" role="dialog" aria-modal="true">
          <article className="panel department-editor-modal">
            <div className="panel-header">
              <h2>Configure Table</h2>
              <button
                type="button"
                className="secondary-button compact-button"
                onClick={() => {
                  setIsFieldEditorOpen(false);
                  setDragFieldId(null);
                  setFieldEditorError("");
                }}
              >
                Close
              </button>
            </div>
            <p className="field-hint">Select columns to appear in the table and drag to reorder.</p>
            <div className="field-editor-panel">
              <ul className="drag-order-list">
                {fieldEditorOrderDraft.map((fieldId) => (
                  <li
                    key={`configure-order-${fieldId}`}
                    draggable
                    onDragStart={() => setDragFieldId(fieldId)}
                    onDragEnd={() => setDragFieldId(null)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => handleFieldDrop(fieldId)}
                  >
                    <div className="drag-order-row" style={{ gap: "0.5rem" }}>
                      <span className="drag-handle" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                      <span style={{ flex: 1 }}>{fieldLabelById[fieldId]}</span>
                      <label className="field-hint" style={{ display: "inline-flex", gap: "0.35rem", alignItems: "center" }}>
                        <span>{fieldEditorVisibilityDraft[fieldId] ? "On" : "Off"}</span>
                        <input
                          type="checkbox"
                          checked={fieldEditorVisibilityDraft[fieldId]}
                          onChange={() => toggleFieldVisibilityFromEditor(fieldId)}
                        />
                      </label>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            {fieldEditorError ? <p className="auth-error">{fieldEditorError}</p> : null}
            <div className="header-actions">
              <button
                type="button"
                className="secondary-button compact-button"
                onClick={() => {
                  setIsFieldEditorOpen(false);
                  setDragFieldId(null);
                  setFieldEditorError("");
                }}
              >
                Cancel
              </button>
              <button type="button" className="primary-button compact-button" onClick={applyFieldEditor}>
                Apply
              </button>
            </div>
          </article>
        </div>
      ) : null}
      {isCreateIncidentModalOpen ? (
        <div className="department-editor-backdrop" role="dialog" aria-modal="true">
          <article className="panel department-editor-modal">
            <div className="panel-header">
              <h2>Create Incident</h2>
              <button
                type="button"
                className="secondary-button compact-button"
                onClick={() => setIsCreateIncidentModalOpen(false)}
              >
                Close
              </button>
            </div>
            <div className="settings-form">
              <label>
                Incident onset date
                <input
                  type="date"
                  value={createIncidentDraft.incidentOnsetDate}
                  onChange={(event) =>
                    setCreateIncidentDraft((previous) => ({
                      ...previous,
                      incidentOnsetDate: event.target.value,
                    }))
                  }
                />
              </label>
              <label>
                Incident onset time (24h — e.g. 16:16:54 or 161654)
                <input
                  type="text"
                  placeholder="16:16:54 or 161654"
                  autoComplete="off"
                  value={createIncidentDraft.incidentOnsetTime}
                  onChange={(event) =>
                    setCreateIncidentDraft((previous) => ({
                      ...previous,
                      incidentOnsetTime: event.target.value,
                    }))
                  }
                  onBlur={(event) => {
                    const raw = event.target.value.trim();
                    if (raw) {
                      const normalized = parseTimeInput24h(raw);
                      setCreateIncidentDraft((previous) =>
                        previous.incidentOnsetTime !== normalized
                          ? { ...previous, incidentOnsetTime: normalized }
                          : previous,
                      );
                    }
                  }}
                />
              </label>
              <p className="panel-description" style={{ marginTop: 0 }}>
                Used for NERIS <strong>Incident Onset Date</strong> and{" "}
                <strong>Incident Onset Time</strong> when you open the report for this incident.
              </p>
              {isIncidentFieldVisible("incidentNumber") ? (
              <label>
                Incident Number
                <input
                  type="text"
                  value={createIncidentDraft.incident_internal_id}
                  onChange={(event) =>
                    setCreateIncidentDraft((previous) => ({
                      ...previous,
                      incident_internal_id: event.target.value,
                    }))
                  }
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("dispatchNumber") ? (
              <label>
                Dispatch Number
                <input
                  type="text"
                  value={createIncidentDraft.dispatch_internal_id}
                  onChange={(event) =>
                    setCreateIncidentDraft((previous) => ({
                      ...previous,
                      dispatch_internal_id: event.target.value,
                    }))
                  }
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("incidentType") ? (
              <label>
                Incident Type
                <NerisFlatSingleOptionSelect
                  inputId="create-incident-type"
                  value={createIncidentDraft.incidentType}
                  options={incidentsSetup.incidentTypeOptions.map((value) => ({
                    value,
                    label: value,
                  }))}
                  onChange={(value) =>
                    setCreateIncidentDraft((previous) => ({
                      ...previous,
                      incidentType: value,
                    }))
                  }
                />
              </label>
              ) : null}
              <label>
                Initial Dispatch Code
                <input
                  type="text"
                  value={createIncidentDraft.initialDispatchCode}
                  onChange={(event) =>
                    setCreateIncidentDraft((previous) => ({
                      ...previous,
                      initialDispatchCode: event.target.value,
                    }))
                  }
                />
              </label>
              {isIncidentFieldVisible("priority") ? (
              <label>
                Priority
                <NerisFlatSingleOptionSelect
                  inputId="create-incident-priority"
                  value={createIncidentDraft.priority}
                  options={incidentsSetup.priorityOptions.map((value) => ({
                    value,
                    label: value,
                  }))}
                  onChange={(value) =>
                    setCreateIncidentDraft((previous) => ({
                      ...previous,
                      priority: value,
                    }))
                  }
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("stillDistrict") ? (
              <label>
                Still District
                <NerisFlatSingleOptionSelect
                  inputId="create-incident-still-district"
                  value={createIncidentDraft.stillDistrict}
                  options={incidentsSetup.stillDistrictOptions.map((value) => ({
                    value,
                    label: value,
                  }))}
                  onChange={(value) =>
                    setCreateIncidentDraft((previous) => ({
                      ...previous,
                      stillDistrict: value,
                    }))
                  }
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("currentState") ? (
              <label>
                Status
                <NerisFlatSingleOptionSelect
                  inputId="create-incident-current-state"
                  value={createIncidentDraft.currentState}
                  options={incidentsSetup.currentStateOptions.map((value) => ({
                    value,
                    label: value,
                  }))}
                  onChange={(value) =>
                    setCreateIncidentDraft((previous) => ({
                      ...previous,
                      currentState: value,
                    }))
                  }
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("reportedBy") ? (
              <label>
                Reported By
                {incidentsSetup.reportedByMode === "dropdown" ? (
                  <NerisFlatSingleOptionSelect
                    inputId="create-incident-reported-by"
                    value={createIncidentDraft.reportedBy}
                    options={incidentsSetup.reportedByOptions.map((value) => ({
                      value,
                      label: value,
                    }))}
                    onChange={(value) =>
                      setCreateIncidentDraft((previous) => ({
                        ...previous,
                        reportedBy: value,
                      }))
                    }
                  />
                ) : (
                  <input
                    type="text"
                    value={createIncidentDraft.reportedBy}
                    onChange={(event) =>
                      setCreateIncidentDraft((previous) => ({
                        ...previous,
                        reportedBy: event.target.value,
                      }))
                    }
                  />
                )}
              </label>
              ) : null}
              {isIncidentFieldVisible("assignedUnits") ? (
              <label>
                Assigned Units
                <NerisFlatMultiOptionSelect
                  inputId="create-incident-assigned-units"
                  options={apparatusOptions}
                  value={createIncidentDraft.assignedUnits.join(",")}
                  onChange={(nextValue) =>
                    setCreateIncidentDraft((previous) => ({
                      ...previous,
                      assignedUnits: dedupeAndCleanStrings(
                        nextValue
                          .split(",")
                          .map((entry) => entry.trim())
                          .filter((entry) => entry.length > 0),
                      ),
                    }))
                  }
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("address") ? (
              <label>
                Address
                <input
                  type="text"
                  value={createIncidentDraft.address}
                  onChange={(event) =>
                    setCreateIncidentDraft((previous) => ({
                      ...previous,
                      address: event.target.value,
                    }))
                  }
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("occupancy") ? (
              <label>
                Occupancy
                <input
                  type="text"
                  value={createIncidentDraft.occupancy}
                  onChange={(event) =>
                    setCreateIncidentDraft((previous) => ({
                      ...previous,
                      occupancy: event.target.value,
                    }))
                  }
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("callbackNumber") ? (
              <label>
                Callback Number
                <input
                  type="text"
                  value={createIncidentDraft.callbackNumber}
                  onChange={(event) =>
                    setCreateIncidentDraft((previous) => ({
                      ...previous,
                      callbackNumber: event.target.value,
                    }))
                  }
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("dispatchNotes") ? (
              <label>
                Dispatch Notes
                <textarea
                  rows={4}
                  value={createIncidentDraft.dispatchNotes}
                  onChange={(event) =>
                    setCreateIncidentDraft((previous) => ({
                      ...previous,
                      dispatchNotes: event.target.value,
                    }))
                  }
                />
              </label>
              ) : null}
              {createIncidentError ? <p className="auth-error">{createIncidentError}</p> : null}
              <div className="header-actions">
                <button type="button" className="primary-button" onClick={handleCreateIncident}>
                  Create Incident
                </button>
              </div>
            </div>
          </article>
        </div>
      ) : null}
    </section>
  );
}

function IncidentCallDetailPage({
  callNumber,
  incidentCalls,
  onUpdateIncidentCall,
  onSetIncidentDeleted,
}: IncidentCallDetailPageProps) {
  const navigate = useNavigate();
  const detail =
    getIncidentCallDetail(callNumber) ??
    (() => {
      const summary = incidentCalls.find(
        (entry) => entry.callNumber === callNumber && !isIncidentHiddenFromQueue(entry),
      );
      if (!summary) {
        return null;
      }
      return {
        ...summary,
        mapReference: "Pending GIS sync",
        apparatus: [] as { unit: string; unitType: string; status: string; crew: string; eta: string }[],
      };
    })();
  const [callInfoExpanded, setCallInfoExpanded] = useState(false);
  const incidentsSetup = useMemo(() => readIncidentsSetupConfigFromDraft(), []);
  const apparatusOptions = useMemo(() => readApparatusOptionsFromDraft(), []);
  const [draft, setDraft] = useState<IncidentCreatePayload>(() => ({
    incident_internal_id: String(
      detail?.incident_internal_id ?? detail?.incidentNumber ?? detail?.callNumber ?? "",
    ).trim(),
    dispatch_internal_id: String(
      detail?.dispatch_internal_id ?? detail?.dispatchNumber ?? "",
    ).trim(),
    incidentType: String(detail?.incidentType ?? "").trim(),
    priority: String(detail?.priority ?? "").trim(),
    stillDistrict: String(detail?.stillDistrict ?? "").trim(),
    currentState: String(detail?.currentState ?? "").trim(),
    reportedBy: String(detail?.reportedBy ?? "").trim(),
    assignedUnits: dedupeAndCleanStrings(String(detail?.assignedUnits ?? "").split(",")),
    address: String(detail?.address ?? "").trim(),
    occupancy: String(detail?.occupancy ?? "").trim(),
    callbackNumber: String(detail?.callbackNumber ?? "").trim(),
    dispatchNotes: String(detail?.dispatchNotes ?? detail?.dispatchInfo ?? "").trim(),
    incidentOnsetDate: "",
    incidentOnsetTime: "",
    initialDispatchCode: String(detail?.initialDispatchCode ?? "").trim(),
    dispatchInfo: String(detail?.dispatchInfo ?? "").trim(),
  }));
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");
  const isIncidentFieldVisible = useCallback(
    (fieldKey: IncidentSetupRequiredFieldKey) => incidentsSetup.visibleFields[fieldKey] !== false,
    [incidentsSetup.visibleFields],
  );
  const reportedByDropdownOptions = useMemo(() => {
    const base = incidentsSetup.reportedByOptions.map((value) => ({ value, label: value }));
    const v = draft.reportedBy.trim();
    if (v && !base.some((o) => o.value === v)) {
      return [{ value: v, label: v }, ...base];
    }
    return base;
  }, [incidentsSetup.reportedByOptions, draft.reportedBy]);
  const nerisReportStatus = readNerisDraft(callNumber)?.reportStatus ?? "";
  const isIncidentLockedByNeris =
    nerisReportStatus === "In Review" || nerisReportStatus === "Exported";

  if (!detail) {
    return (
      <section className="page-section">
        <header className="page-header">
          <div>
            <h1 className="page-title-keep">Incident not found</h1>
            <p>No incident record was found for call {callNumber}.</p>
          </div>
          <div className="header-actions">
            <NavLink className="secondary-button button-link" to="/incidents-mapping/incidents">
              Back to Incidents
            </NavLink>
          </div>
        </header>
      </section>
    );
  }

  const handleSaveDetail = () => {
    const required = incidentsSetup.requiredFields;
    if (
      isIncidentFieldVisible("incidentNumber") &&
      required.incidentNumber &&
      !draft.incident_internal_id.trim()
    ) {
      setSaveError("Incident Number is required.");
      return;
    }
    if (
      isIncidentFieldVisible("dispatchNumber") &&
      required.dispatchNumber &&
      !draft.dispatch_internal_id.trim()
    ) {
      setSaveError("Dispatch Number is required.");
      return;
    }
    if (
      isIncidentFieldVisible("incidentType") &&
      required.incidentType &&
      !draft.incidentType.trim()
    ) {
      setSaveError("Incident Type is required.");
      return;
    }
    if (
      isIncidentFieldVisible("priority") &&
      required.priority &&
      !draft.priority.trim()
    ) {
      setSaveError("Priority is required.");
      return;
    }
    if (
      isIncidentFieldVisible("stillDistrict") &&
      required.stillDistrict &&
      !draft.stillDistrict.trim()
    ) {
      setSaveError("Still District is required.");
      return;
    }
    if (
      isIncidentFieldVisible("currentState") &&
      required.currentState &&
      !draft.currentState.trim()
    ) {
      setSaveError("Status is required.");
      return;
    }
    if (
      isIncidentFieldVisible("reportedBy") &&
      required.reportedBy &&
      !draft.reportedBy.trim()
    ) {
      setSaveError("Reported By is required.");
      return;
    }
    if (
      isIncidentFieldVisible("assignedUnits") &&
      required.assignedUnits &&
      draft.assignedUnits.length === 0
    ) {
      setSaveError("Assigned Units is required.");
      return;
    }
    if (isIncidentFieldVisible("address") && required.address && !draft.address.trim()) {
      setSaveError("Address is required.");
      return;
    }
    if (
      isIncidentFieldVisible("callbackNumber") &&
      required.callbackNumber &&
      !draft.callbackNumber.trim()
    ) {
      setSaveError("Callback Number is required.");
      return;
    }
    if (
      isIncidentFieldVisible("dispatchNotes") &&
      required.dispatchNotes &&
      !draft.dispatchNotes.trim()
    ) {
      setSaveError("Dispatch Notes is required.");
      return;
    }

    onUpdateIncidentCall(callNumber, {
      incident_internal_id: draft.incident_internal_id.trim() || detail.callNumber,
      dispatch_internal_id: draft.dispatch_internal_id.trim(),
      incidentNumber: draft.incident_internal_id.trim() || detail.callNumber,
      dispatchNumber: draft.dispatch_internal_id.trim(),
      incidentType: draft.incidentType.trim(),
      priority: draft.priority.trim(),
      stillDistrict: draft.stillDistrict.trim(),
      currentState: draft.currentState.trim(),
      reportedBy: draft.reportedBy.trim(),
      assignedUnits: draft.assignedUnits.join(", "),
      address: draft.address.trim(),
      occupancy: draft.occupancy.trim(),
      callbackNumber: draft.callbackNumber.trim(),
      dispatchNotes: draft.dispatchNotes.trim(),
      initialDispatchCode: draft.initialDispatchCode.trim(),
      dispatchInfo: draft.dispatchInfo.trim(),
    });
    setSaveError("");
    setSaveSuccess("Incident details saved.");
  };

  const handleDeleteIncident = () => {
    onSetIncidentDeleted(callNumber, true, "Deleted from Incident Detail page.");
    navigate("/incidents-mapping/incidents");
  };

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1 className="page-title-keep">Incident {getIncidentDisplayNumber(detail)}</h1>
          <p>{detail.dispatchInfo}</p>
        </div>
        <div className="header-actions">
          <NavLink className="secondary-button button-link" to="/incidents-mapping/incidents">
            Back to Incidents
          </NavLink>
          <button
            type="button"
            className="primary-button"
            onClick={() => navigate(`/reporting/neris/${encodeURIComponent(callNumber)}`)}
          >
            Open NERIS report
          </button>
          <button type="button" className="secondary-button">
            Add Note
          </button>
        </div>
        <p className="field-hint">
          The NERIS list hides a deleted report. Use Open NERIS report on this page, then
          click Save, to put that report back on the NERIS list.
        </p>
      </header>

      <IncidentEhrPanel incidentId={callNumber} />

      <section className="panel-grid">
        <article className="panel">
          <button
            type="button"
            className="call-info-toggle"
            onClick={() => setCallInfoExpanded((previous) => !previous)}
          >
            <div className="call-info-line">
              <strong>Incident Details:</strong>
              <span>
                {formatReceivedAtForDisplay(detail.receivedAt)} | {detail.address} |{" "}
                {detail.stillDistrict}
              </span>
            </div>
            <ChevronDown
              size={16}
              className={`call-info-chevron ${callInfoExpanded ? "open" : ""}`}
            />
          </button>

          {callInfoExpanded ? (
            <div className="settings-form">
              {isIncidentLockedByNeris ? (
                <p className="panel-description auth-error" role="status">
                  Incident editing is locked because the NERIS report is{" "}
                  {nerisReportStatus === "Exported" ? "Exported" : "In Review"}. You cannot add or
                  remove apparatus or change incident details until the report is back to Draft.
                </p>
              ) : null}
              {isIncidentFieldVisible("incidentNumber") ? (
              <label>
                Incident Number
                <input
                  type="text"
                  value={draft.incident_internal_id}
                  readOnly={isIncidentLockedByNeris}
                  onChange={(event) =>
                    setDraft((previous) => ({
                      ...previous,
                      incident_internal_id: event.target.value,
                    }))
                  }
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("dispatchNumber") ? (
              <label>
                Dispatch Number
                <input
                  type="text"
                  value={draft.dispatch_internal_id}
                  readOnly={isIncidentLockedByNeris}
                  onChange={(event) =>
                    setDraft((previous) => ({
                      ...previous,
                      dispatch_internal_id: event.target.value,
                    }))
                  }
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("incidentType") ? (
              <label>
                Incident Type
                <NerisFlatSingleOptionSelect
                  inputId={`incident-detail-type-${callNumber}`}
                  value={draft.incidentType}
                  options={incidentsSetup.incidentTypeOptions.map((value) => ({
                    value,
                    label: value,
                  }))}
                  disabled={isIncidentLockedByNeris}
                  onChange={(value) =>
                    setDraft((previous) => ({ ...previous, incidentType: value }))
                  }
                />
              </label>
              ) : null}
              <label>
                Initial Dispatch Code
                <input
                  type="text"
                  value={draft.initialDispatchCode}
                  readOnly={isIncidentLockedByNeris}
                  onChange={(event) =>
                    setDraft((previous) => ({
                      ...previous,
                      initialDispatchCode: event.target.value,
                    }))
                  }
                />
              </label>
              {isIncidentFieldVisible("priority") ? (
              <label>
                Priority
                <NerisFlatSingleOptionSelect
                  inputId={`incident-detail-priority-${callNumber}`}
                  value={draft.priority}
                  options={incidentsSetup.priorityOptions.map((value) => ({
                    value,
                    label: value,
                  }))}
                  disabled={isIncidentLockedByNeris}
                  onChange={(value) => setDraft((previous) => ({ ...previous, priority: value }))}
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("stillDistrict") ? (
              <label>
                Still District
                <NerisFlatSingleOptionSelect
                  inputId={`incident-detail-still-district-${callNumber}`}
                  value={draft.stillDistrict}
                  options={incidentsSetup.stillDistrictOptions.map((value) => ({
                    value,
                    label: value,
                  }))}
                  disabled={isIncidentLockedByNeris}
                  onChange={(value) =>
                    setDraft((previous) => ({ ...previous, stillDistrict: value }))
                  }
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("currentState") ? (
              <label>
                Status
                <NerisFlatSingleOptionSelect
                  inputId={`incident-detail-current-state-${callNumber}`}
                  value={draft.currentState}
                  options={incidentsSetup.currentStateOptions.map((value) => ({
                    value,
                    label: value,
                  }))}
                  disabled={isIncidentLockedByNeris}
                  onChange={(value) =>
                    setDraft((previous) => ({ ...previous, currentState: value }))
                  }
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("reportedBy") ? (
              <label>
                Reported By
                {incidentsSetup.reportedByMode === "dropdown" ? (
                  <NerisFlatSingleOptionSelect
                    inputId={`incident-detail-reported-by-${callNumber}`}
                    value={draft.reportedBy}
                    options={reportedByDropdownOptions}
                    disabled={isIncidentLockedByNeris}
                    onChange={(value) =>
                      setDraft((previous) => ({ ...previous, reportedBy: value }))
                    }
                  />
                ) : (
                  <input
                    type="text"
                    value={draft.reportedBy}
                    readOnly={isIncidentLockedByNeris}
                    onChange={(event) =>
                      setDraft((previous) => ({ ...previous, reportedBy: event.target.value }))
                    }
                  />
                )}
              </label>
              ) : null}
              {isIncidentFieldVisible("assignedUnits") ? (
              <label>
                Assigned Units
                <NerisFlatMultiOptionSelect
                  inputId={`incident-detail-assigned-units-${callNumber}`}
                  options={apparatusOptions}
                  value={draft.assignedUnits.join(",")}
                  disabled={isIncidentLockedByNeris}
                  onChange={(nextValue) =>
                    setDraft((previous) => ({
                      ...previous,
                      assignedUnits: dedupeAndCleanStrings(nextValue.split(",")),
                    }))
                  }
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("address") ? (
              <label>
                Address
                <input
                  type="text"
                  value={draft.address}
                  readOnly={isIncidentLockedByNeris}
                  onChange={(event) =>
                    setDraft((previous) => ({ ...previous, address: event.target.value }))
                  }
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("occupancy") ? (
              <label>
                Occupancy
                <input
                  type="text"
                  value={draft.occupancy}
                  readOnly={isIncidentLockedByNeris}
                  onChange={(event) =>
                    setDraft((previous) => ({ ...previous, occupancy: event.target.value }))
                  }
                />
              </label>
              ) : null}
              {isIncidentFieldVisible("callbackNumber") ? (
              <label>
                Callback Number
                <input
                  type="text"
                  value={draft.callbackNumber}
                  readOnly={isIncidentLockedByNeris}
                  onChange={(event) =>
                    setDraft((previous) => ({ ...previous, callbackNumber: event.target.value }))
                  }
                />
              </label>
              ) : null}
              <label>
                Incident Information
                <textarea
                  rows={3}
                  value={draft.dispatchInfo}
                  readOnly={isIncidentLockedByNeris}
                  onChange={(event) =>
                    setDraft((previous) => ({ ...previous, dispatchInfo: event.target.value }))
                  }
                />
              </label>
              {isIncidentFieldVisible("dispatchNotes") ? (
              <label>
                Dispatch Notes
                <textarea
                  rows={4}
                  value={draft.dispatchNotes}
                  readOnly={isIncidentLockedByNeris}
                  onChange={(event) =>
                    setDraft((previous) => ({ ...previous, dispatchNotes: event.target.value }))
                  }
                />
              </label>
              ) : null}
              {saveError ? <p className="auth-error">{saveError}</p> : null}
              {saveSuccess ? <p className="save-message">{saveSuccess}</p> : null}
              <div className="header-actions">
                <button
                  type="button"
                  className="secondary-button"
                  disabled={isIncidentLockedByNeris}
                  onClick={handleDeleteIncident}
                >
                  Delete
                </button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={isIncidentLockedByNeris}
                  onClick={handleSaveDetail}
                >
                  Save Incident Details
                </button>
              </div>
            </div>
          ) : null}
        </article>
      </section>

      <section className="panel-grid incident-detail-split">
        <article className="panel">
          <div className="panel-header">
            <h2>Apparatus Responding</h2>
          </div>
          <ul className="unit-status-list">
            {detail.apparatus.map((item) => (
              <li key={`${detail.callNumber}-${item.unit}`}>
                <div>
                  <strong>
                    {item.unit}{" "}
                    <span className="apparatus-personnel">({item.crew})</span>
                  </strong>
                </div>
                <span className={toToneClass(toneFromState(item.status))}>
                  {item.status}
                </span>
              </li>
            ))}
          </ul>
        </article>

        <article className="panel">
          <div className="panel-header">
            <h2>Live Map</h2>
            <span className="panel-caption">Hydrants and markers within 1,500 ft</span>
          </div>
          {detail.address ? (
            <CallMap key={detail.callNumber} incidentId={detail.callNumber} address={detail.address} latitude={null} longitude={null} />
          ) : (
            <p className="panel-description">No address on this call yet, so there is no map.</p>
          )}
        </article>
      </section>

      <section className="panel-grid">
        <article className="panel">
          <div className="panel-header">
            <h2>Dispatch Notes</h2>
            <span className="panel-caption">
              Future API updates will append notes automatically
            </span>
          </div>
          {(() => {
            const dn = detail.dispatchNotes;
            const rows = Array.isArray(dn)
              ? dn
              : typeof dn === "string" && dn.trim()
                ? [{ time: "—", text: dn.trim() }]
                : [];
            if (rows.length === 0) {
              return <p className="panel-description">No dispatch notes yet.</p>;
            }
            return (
              <ul className="timeline-list">
                {rows.map((note: { time: string; text: string }, idx: number) => (
                  <li key={`${detail.callNumber}-${note.time}-${idx}-${note.text.slice(0, 40)}`}>
                    <p className="dispatch-note-line">
                      <strong>{note.time}</strong> | {note.text}
                    </p>
                  </li>
                ))}
              </ul>
            );
          })()}
        </article>
      </section>
    </section>
  );
}

function MainMenuLandingPage({
  menu,
  role,
  submenuVisibility,
}: MainMenuLandingPageProps) {
  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>{menu.title}</h1>
          <p>{menu.summary}</p>
        </div>
      </header>

      <MenuDisplayCards menu={menu} role={role} submenuVisibility={submenuVisibility} />
    </section>
  );
}

function PersonnelSchedulePage() {
  return (
    <PersonnelSchedulePageView
      readDepartmentDetailsDraft={readDepartmentDetailsDraft}
      normalizeDepartmentDraft={normalizeDepartmentDraft}
      normalizeAdditionalFields={normalizeAdditionalFields}
    />
  );
}

function NerisReportingPage({ incidentCalls }: NerisQueuePageProps) {
  const permissionGrants = useMyPermissions();
  const canViewBilling = permissionGrants?.["billing.view"] === true;
  const canViewExports = permissionGrants?.["neris.export"] === true;
  const navigate = useNavigate();
  const [removedCallNumbers, setRemovedCallNumbers] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    let cancelled = false;
    getRemovedNerisReportCallNumbers()
      .then((callNumbers) => {
        if (!cancelled) setRemovedCallNumbers(new Set(callNumbers));
      })
      .catch(() => {
        if (!cancelled) setRemovedCallNumbers(new Set());
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const queueCalls = useMemo(
    () =>
      incidentCalls.filter(
        (entry) => !isIncidentHiddenFromQueue(entry) && !removedCallNumbers.has(entry.callNumber),
      ),
    [incidentCalls, removedCallNumbers],
  );
  const fieldLabelById = useMemo(
    () =>
      Object.fromEntries(
        INCIDENT_CALL_FIELD_OPTIONS.map((field) => [field.id, field.label]),
      ) as Record<IncidentCallFieldId, string>,
    [],
  );

  const openNerisReport = (callNumber: string) => {
    navigate(`/reporting/neris/${encodeURIComponent(callNumber)}`);
  };

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Reporting | NERIS</h1>
          <p>
            Click any incident row to open the NERIS report form. This workflow will
            support admin-required fields, review, and export/API submission.
          </p>
        </div>
        <div className="header-actions">
          {canViewBilling ? (
            <AccessGate permission="billing.view" label="Fire Recovery">
              <NavLink
                className="secondary-button button-link compact-button"
                to="/reporting/neris/fire-recovery"
              >
                Fire Recovery
              </NavLink>
            </AccessGate>
          ) : null}
          {canViewExports ? (
            <NavLink className="secondary-button button-link compact-button" to="/reporting/neris/exports">
              View Exports
            </NavLink>
          ) : null}
        </div>
      </header>

      <section className="panel-grid">
        <article className="panel">
          <div className="panel-header">
            <h2>Incident Report Queue</h2>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Incident #</th>
                  <th>
                    <div className="dispatch-grid-line dispatch-grid-header">
                      {NERIS_QUEUE_FIELD_ORDER.map((fieldId) => (
                        <span
                          key={`neris-header-${fieldId}`}
                          className={`dispatch-field dispatch-field-${fieldId}`}
                        >
                          {fieldLabelById[fieldId]}
                        </span>
                      ))}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {queueCalls.map((call) => (
                  <tr
                    key={`neris-${call.callNumber}`}
                    className="clickable-row"
                    role="button"
                    tabIndex={0}
                    onClick={() => openNerisReport(call.callNumber)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openNerisReport(call.callNumber);
                      }
                    }}
                  >
                    <td>
                      <strong className="call-number-text">
                        {getIncidentDisplayNumber(call)}
                      </strong>
                    </td>
                    <td>
                      <div className="dispatch-info-cell">
                        <div className="dispatch-grid-line">
                          {NERIS_QUEUE_FIELD_ORDER.map((fieldId) => {
                            const value = getNerisQueueFieldValue(call, fieldId);
                            return (
                              <span
                                key={`neris-${call.callNumber}-${fieldId}`}
                                className={`dispatch-field dispatch-field-${fieldId}`}
                              >
                                {fieldId === "status" ? (
                                  <span className={toToneClass(toneFromNerisStatus(value))}>
                                    {value}
                                  </span>
                                ) : (
                                  value
                                )}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
                {queueCalls.length === 0 ? (
                  <tr>
                    <td colSpan={2}>
                      <div className="empty-message">
                        No sample incidents are shown for live tenants. Connect your CAD/import flow or
                        create live incident records to begin NERIS exports.
                      </div>
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <p className="panel-description">
            This queue mirrors the Incidents module layout while routing directly into
            incident-specific NERIS forms.
          </p>
        </article>
      </section>
    </section>
  );
}

interface NerisExportDetailsPageProps {
  callNumber: string;
  incidentCalls: IncidentCallSummary[];
  exportHistory?: NerisExportRecord[];
  role: UserRole;
}

interface NerisExportsPagePropsWithHistory extends NerisQueuePageProps {
  exportHistory?: NerisExportRecord[];
}

function NerisExportsPage({ incidentCalls, exportHistory = [] }: NerisExportsPagePropsWithHistory) {
  const navigate = useNavigate();
  const permissionGrants = useMyPermissions();
  const canViewBilling = permissionGrants?.["billing.view"] === true;
  const canSubmitBilling = canViewBilling && permissionGrants?.["billing.submit"] === true;
  const canViewExports = permissionGrants?.["neris.export"] === true;
  const [frByCall, setFrByCall] = useState<Map<string, FireRecoveryIncidentApi>>(new Map());
  const [previewCallNumber, setPreviewCallNumber] = useState<string | null>(null);

  const queueCalls = useMemo(
    () => incidentCalls.filter((entry) => !isIncidentHiddenFromQueue(entry)),
    [incidentCalls],
  );
  const latestExportByCall = useMemo(() => {
    const map = new Map<string, NerisExportRecord>();
    const history = exportHistory.length > 0 ? exportHistory : readNerisExportHistory();
    history.forEach((entry) => {
      if (!map.has(entry.callNumber)) {
        map.set(entry.callNumber, entry);
      }
    });
    return map;
  }, [exportHistory]);

  useEffect(() => {
    if (!canViewBilling) return;
    let cancelled = false;
    getFireRecoveryIncidents()
      .then((list) => {
        if (cancelled) return;
        const next = new Map<string, FireRecoveryIncidentApi>();
        list.forEach((r) => next.set(r.callNumber, r));
        setFrByCall(next);
      })
      .catch(() => {
        if (!cancelled) setFrByCall(new Map());
      });
    return () => {
      cancelled = true;
    };
  }, [canViewBilling, exportHistory]);

  const openExportDetails = (callNumber: string) => {
    navigate(`/reporting/neris/exports/${encodeURIComponent(callNumber)}`);
  };

  if (!permissionGrants) {
    return (
      <section className="page-section">
        <p className="panel-description">Loading…</p>
      </section>
    );
  }

  if (!canViewExports) {
    return (
      <section className="page-section">
        <header className="page-header">
          <div>
            <h1>Reporting | NERIS</h1>
            <p>Export history is not shown for this sign-in.</p>
          </div>
          <div className="header-actions">
            <NavLink className="secondary-button button-link compact-button" to="/reporting/neris">
              Back to NERIS Queue
            </NavLink>
          </div>
        </header>
      </section>
    );
  }

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Reporting | NERIS | Exports</h1>
          <p>
            Export visibility queue. Click any incident row to open validator details,
            report writer details, and recent export IDs.
          </p>
        </div>
        <div className="header-actions">
          {canViewBilling ? (
            <AccessGate permission="billing.view" label="Fire Recovery">
              <NavLink
                className="secondary-button button-link compact-button"
                to="/reporting/neris/fire-recovery"
              >
                Fire Recovery
              </NavLink>
            </AccessGate>
          ) : null}
          <NavLink className="secondary-button button-link compact-button" to="/reporting/neris">
            Back to NERIS Queue
          </NavLink>
        </div>
      </header>

      <section className="panel-grid">
        <article className="panel">
          <div className="panel-header">
            <h2>Incident Export Queue</h2>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Incident #</th>
                  <th>Incident Type</th>
                  <th>Report Status</th>
                  <th>Last Attempt Result</th>
                  <th>Last Export</th>
                  <th>Validator</th>
                  <th>Report Writer</th>
                  <th>NERIS ID</th>
                  {canViewBilling ? <th>Fire Recovery</th> : null}
                </tr>
              </thead>
              <tbody>
                {queueCalls.map((call) => {
                  const latestExport = latestExportByCall.get(call.callNumber);
                  const fr = frByCall.get(call.callNumber);
                  return (
                    <tr
                      key={`neris-export-row-${call.callNumber}`}
                      className="clickable-row"
                      role="button"
                      tabIndex={0}
                      onClick={() => openExportDetails(call.callNumber)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          openExportDetails(call.callNumber);
                        }
                      }}
                    >
                      <td>
                        <strong className="call-number-text">
                          {getIncidentDisplayNumber(call)}
                        </strong>
                      </td>
                      <td>{nerisPrimaryIncidentTypeLabel(call)}</td>
                      <td>
                        <span
                          className={toToneClass(
                            toneFromNerisStatus(
                              getExportsListReportStatus(call, latestExport),
                            ),
                          )}
                        >
                          {getExportsListReportStatus(call, latestExport)}
                        </span>
                      </td>
                      <td>
                        {latestExport
                          ? `${latestExport.httpStatus} ${latestExport.httpStatusText}`.trim()
                          : "No attempts"}
                      </td>
                      <td>{latestExport?.exportedAtLabel ?? "Not exported"}</td>
                      <td>{latestExport?.validatorName || "--"}</td>
                      <td>{latestExport?.reportWriterName || "--"}</td>
                      <td>{latestExport?.nerisId || "--"}</td>
                      {canViewBilling ? (
                        <td
                          className="fire-recovery-queue-cell"
                          onClick={(event) => event.stopPropagation()}
                          onKeyDown={(event) => event.stopPropagation()}
                        >
                          {fireRecoveryStatusLabel(fr) === "Not sent" && !callIsFireRecoveryBillable(call) ? (
                            <span className="fire-recovery-not-billable" title="Not a billable incident">
                              —
                            </span>
                          ) : fireRecoveryStatusLabel(fr) === "Not sent" && canSubmitBilling ? (
                            <AccessGate permission="billing.submit" label="Send for billing">
                              <button
                                type="button"
                                className="neris-status-pill tone tone-neutral fire-recovery-not-sent-button"
                                onClick={() => setPreviewCallNumber(call.callNumber)}
                              >
                                Not sent
                              </button>
                            </AccessGate>
                          ) : (
                            <span className={`neris-status-pill ${fireRecoveryStatusTone(fireRecoveryStatusLabel(fr))}`}>
                              {fireRecoveryStatusLabel(fr)}
                            </span>
                          )}
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
                {queueCalls.length === 0 ? (
                  <tr>
                    <td colSpan={canViewBilling ? 9 : 8}>
                      <div className="empty-message">
                        No export queue rows are shown for live tenants until incidents are connected.
                      </div>
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </article>
      </section>
      {previewCallNumber ? (
        <FireRecoveryQuickPreview
          key={previewCallNumber}
          callNumber={previewCallNumber}
          hasNerisExport={latestExportByCall.get(previewCallNumber)?.attemptStatus === "success"}
          onClose={() => setPreviewCallNumber(null)}
          onSent={(row) => {
            setFrByCall((previous) => {
              const next = new Map(previous);
              next.set(row.callNumber, row);
              return next;
            });
          }}
        />
      ) : null}
    </section>
  );
}

function NerisExportDetailsPage({ callNumber, incidentCalls, exportHistory: serverExportHistory = [], role }: NerisExportDetailsPageProps) {
  const navigate = useNavigate();
  const permissionGrants = useMyPermissions();
  const canViewExports = permissionGrants?.["neris.export"] === true;
  const incident =
    getIncidentCallDetail(callNumber) ??
    (() => {
      const summary = incidentCalls.find(
        (entry) => entry.callNumber === callNumber && !isIncidentHiddenFromQueue(entry),
      );
      if (!summary) {
        return null;
      }
      return {
        ...summary,
        mapReference: "",
        reportedBy: "",
        callbackNumber: "",
        apparatus: [],
        dispatchNotes: [],
      };
    })();
  const exportHistory = useMemo(
    () => {
      const history = serverExportHistory.length > 0 ? serverExportHistory : readNerisExportHistory();
      return history.filter((entry) => entry.callNumber === callNumber);
    },
    [callNumber, serverExportHistory],
  );

  if (!permissionGrants) {
    return (
      <section className="page-section">
        <p className="panel-description">Loading…</p>
      </section>
    );
  }

  if (!canViewExports) {
    return (
      <section className="page-section">
        <header className="page-header">
          <div>
            <h1>Reporting | NERIS</h1>
            <p>Export history is not shown for this sign-in.</p>
          </div>
          <div className="header-actions">
            <NavLink className="secondary-button button-link compact-button" to="/reporting/neris">
              Back to NERIS Queue
            </NavLink>
          </div>
        </header>
      </section>
    );
  }

  if (!incident) {
    return (
      <section className="page-section">
        <header className="page-header">
          <div>
            <h1 className="page-title-keep">NERIS export details not found</h1>
            <p>No matching incident exists for report ID {callNumber}.</p>
          </div>
          <div className="header-actions">
            <NavLink className="secondary-button button-link" to="/reporting/neris/exports">
              Back to View Exports
            </NavLink>
          </div>
        </header>
      </section>
    );
  }

  const latestExport = exportHistory[0] ?? null;

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1 className="page-title-keep">Export Details | {incident.callNumber}</h1>
          <p>
            <strong>{incident.incidentType}</strong> at {incident.address}
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="secondary-button compact-button"
            onClick={() => navigate("/reporting/neris/exports")}
          >
            Back to View Exports
          </button>
          <button
            type="button"
            className="secondary-button compact-button"
            onClick={() => navigate(`/reporting/neris/${encodeURIComponent(callNumber)}`)}
          >
            Open Report
          </button>
        </div>
      </header>

      <FireRecoveryExportPanel
        callNumber={callNumber}
        runNumber={getIncidentDisplayNumber(incident)}
        role={role}
        hasNerisExport={exportHistory.some((entry) => entry.attemptStatus === "success")}
      />

      <section className="panel-grid two-column">
        <article className="panel">
          <div className="panel-header">
            <h2>Latest Export Attempt</h2>
          </div>
          {latestExport ? (
            <>
              <dl className="detail-grid">
                <div>
                  <dt>Attempt Result</dt>
                  <dd>
                    {latestExport.attemptStatus === "success" ? "Success" : "Failed"}
                  </dd>
                </div>
                <div>
                  <dt>HTTP Status</dt>
                  <dd>{`${latestExport.httpStatus} ${latestExport.httpStatusText}`.trim() || "--"}</dd>
                </div>
                <div>
                  <dt>Status Label</dt>
                  <dd>{latestExport.statusLabel || "--"}</dd>
                </div>
                <div>
                  <dt>NERIS ID</dt>
                  <dd>{latestExport.nerisId || "--"}</dd>
                </div>
                <div>
                  <dt>Validator</dt>
                  <dd>{latestExport.validatorName || "--"}</dd>
                </div>
                <div>
                  <dt>Report Writer</dt>
                  <dd>{latestExport.reportWriterName || "--"}</dd>
                </div>
                <div>
                  <dt>Submitted Entity ID</dt>
                  <dd>{latestExport.submittedEntityId || "--"}</dd>
                </div>
                <div>
                  <dt>Submitted Department NERIS ID</dt>
                  <dd>{latestExport.submittedDepartmentNerisId || "--"}</dd>
                </div>
                <div>
                  <dt>Exported At</dt>
                  <dd>{latestExport.exportedAtLabel || "--"}</dd>
                </div>
                <div>
                  <dt>Status at Export</dt>
                  <dd>
                    {latestExport.attemptStatus === "success"
                      ? "Exported"
                      : latestExport.reportStatusAtExport || "--"}
                  </dd>
                </div>
              </dl>

              <div className="export-attempt-details-grid">
                <section className="export-attempt-detail-card">
                  <h3>Response Summary</h3>
                  <p>{latestExport.responseSummary || "No summary available."}</p>
                </section>
                <section className="export-attempt-detail-card">
                  <h3>Response Payload</h3>
                  <pre className="export-attempt-json">
                    {latestExport.responseDetail || "No response payload captured."}
                  </pre>
                </section>
                <section className="export-attempt-detail-card">
                  <h3>Submitted Payload</h3>
                  <pre className="export-attempt-json">
                    {latestExport.submittedPayloadPreview || "No payload captured."}
                  </pre>
                </section>
              </div>
            </>
          ) : (
            <p className="panel-description">
              No export attempts have been recorded for this incident yet.
            </p>
          )}
        </article>

        <article className="panel">
          <div className="panel-header">
            <h2>Export History</h2>
          </div>
          {exportHistory.length ? (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Exported At</th>
                    <th>Result</th>
                    <th>HTTP</th>
                    <th>Validator</th>
                    <th>Report Writer</th>
                    <th>NERIS ID</th>
                    <th>Entity ID</th>
                  </tr>
                </thead>
                <tbody>
                  {exportHistory.map((entry) => (
                    <tr key={entry.id}>
                      <td>{entry.exportedAtLabel}</td>
                      <td>{entry.attemptStatus === "success" ? "Success" : "Failed"}</td>
                      <td>{`${entry.httpStatus} ${entry.httpStatusText}`.trim() || "--"}</td>
                      <td>{entry.validatorName || "--"}</td>
                      <td>{entry.reportWriterName || "--"}</td>
                      <td>{entry.nerisId || "--"}</td>
                      <td>{entry.submittedEntityId || "--"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="panel-description">Run an export first to populate this history.</p>
          )}
        </article>
      </section>
    </section>
  );
}

interface NerisReportFormRouteProps {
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
  apparatusFromDepartmentDetails: { unit: string; unitId: string; commonName: string; unitType: string }[];
  exportHistory?: NerisExportRecord[];
  onExportRecordAdded?: (record: NerisExportRecord) => Promise<void>;
  onServerExportRecorded?: () => void | Promise<void>;
  nerisRequiredFieldOverrides: string[];
  narrativeBuilderEnabled?: boolean;
  narrativeTemplates?: NarrativeTemplate[];
}

function NerisReportFormPage(props: NerisReportFormRouteProps) {
  const { callNumber } = props;
  const [serverDraft, setServerDraft] = useState<NerisStoredDraft | null | undefined>(
    undefined,
  );
  const [draftLoadStatus, setDraftLoadStatus] = useState<"loading" | "done">("loading");
  const draftUpdatedAtRef = useRef("");
  const draftSaveChainRef = useRef(Promise.resolve());

  useEffect(() => {
    if (!callNumber) {
      queueMicrotask(() => {
        setDraftLoadStatus("done");
        setServerDraft(null);
      });
      return;
    }
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setDraftLoadStatus("loading");
    });
    getNerisDraft(callNumber)
      .then((record) => {
        if (cancelled) return;
        draftUpdatedAtRef.current = record?.updatedAt ?? "";
        const normalized = record ? normalizeApiDraftPayload(record.draft, callNumber) : null;
        setServerDraft(normalized ?? null);
        setDraftLoadStatus("done");
      })
      .catch(() => {
        if (!cancelled) {
          setServerDraft(null);
          setDraftLoadStatus("done");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [callNumber]);

  const readNerisDraftForForm = useCallback(
    (cn: string): NerisStoredDraft | null => {
      if (cn === callNumber && draftLoadStatus === "done" && serverDraft != null) {
        return serverDraft;
      }
      return readNerisDraft(cn);
    },
    [callNumber, draftLoadStatus, serverDraft],
  );

  const writeNerisDraftForForm = useCallback(
    (cn: string, draft: NerisStoredDraft, seedFormValues?: Record<string, string>) => {
      writeNerisDraft(cn, draft);
      if (cn === callNumber) setServerDraft(draft);
      const run = draftSaveChainRef.current.then(async () => {
        const saved = await patchNerisDraft(
          cn,
          draft,
          draftUpdatedAtRef.current,
          seedFormValues,
        );
        draftUpdatedAtRef.current = saved.updatedAt;
      });
      draftSaveChainRef.current = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
    [callNumber],
  );

  const unlockNerisDraftForForm = useCallback(async () => {
    const saved = await unlockNerisDraft(callNumber, draftUpdatedAtRef.current);
    draftUpdatedAtRef.current = saved.updatedAt;
    const normalized = normalizeApiDraftPayload(saved.draft, callNumber);
    if (normalized) {
      writeNerisDraft(callNumber, normalized);
      setServerDraft(normalized);
    }
  }, [callNumber]);

  const getExportHistory = () =>
    props.exportHistory && props.exportHistory.length > 0
      ? props.exportHistory
      : readNerisExportHistory();
  const appendAndSync = (record: NerisExportRecord) => {
    appendNerisExportRecord(record);
    props.onExportRecordAdded?.(record);
  };

  if (draftLoadStatus === "loading") {
    return (
      <div className="neris-draft-loading" style={{ padding: "1rem" }}>
        Loading draft…
      </div>
    );
  }

  return (
    <NerisReportFormPageView
      key={`neris-form-${callNumber}-ready`}
      {...props}
      readNerisDraft={readNerisDraftForForm}
      writeNerisDraft={writeNerisDraftForForm}
      unlockNerisDraft={unlockNerisDraftForForm}
      appendNerisExportRecord={appendAndSync}
      parseAssignedUnits={parseAssignedUnits}
      inferResourceUnitTypeValue={inferResourceUnitTypeValue}
      getStaffingValueForUnit={getStaffingValueForUnit}
      nextEmergingHazardItemId={nextEmergingHazardItemId}
      nextRiskReductionSuppressionId={nextRiskReductionSuppressionId}
      dedupeAndCleanStrings={dedupeAndCleanStrings}
      normalizeNerisEnumValue={normalizeNerisEnumValue}
      parseImportedLocationValues={parseImportedLocationValues}
      toResourceSummaryTime={toResourceSummaryTime}
      toResourceDateTimeInputValue={toResourceDateTimeInputValue}
      toResourceDateOnlyInputValue={toResourceDateOnlyInputValue}
      formatResourceDatePart={formatResourceDatePart}
      formatResourceTimePart={formatResourceTimePart}
      parseTimeInput24h={parseTimeInput24h}
      combineResourceDateTimeFromParts={combineResourceDateTimeFromParts}
      toResourceDateTimeTimestamp={toResourceDateTimeTimestamp}
      addMinutesToResourceDateTime={addMinutesToResourceDateTime}
      resourceUnitValidationErrorKey={resourceUnitValidationErrorKey}
      countSelectedPersonnel={countSelectedPersonnel}
      readNerisExportHistory={getExportHistory}
      toToneClass={toToneClass}
      toneFromNerisStatus={toneFromNerisStatus}
      togglePillValue={togglePillValue}
      resourcePersonnelOptions={RESOURCE_PERSONNEL_OPTIONS}
      riskReductionYesNoUnknownOptions={RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS}
      riskReductionYesNoOptions={RISK_REDUCTION_YES_NO_OPTIONS}
      riskReductionSmokeAlarmTypeOptions={RISK_REDUCTION_SMOKE_ALARM_TYPE_OPTIONS}
      riskReductionFireAlarmTypeOptions={RISK_REDUCTION_FIRE_ALARM_TYPE_OPTIONS}
      riskReductionOtherAlarmTypeOptions={RISK_REDUCTION_OTHER_ALARM_TYPE_OPTIONS}
      riskReductionCookingSuppressionTypeOptions={RISK_REDUCTION_COOKING_SUPPRESSION_TYPE_OPTIONS}
      riskReductionSuppressionCoverageOptions={RISK_REDUCTION_SUPPRESSION_COVERAGE_OPTIONS}
      nerisIncidentIdPattern={NERIS_INCIDENT_ID_PATTERN}
      nerisAidDepartmentIdPattern={NERIS_AID_DEPARTMENT_ID_PATTERN}
      nerisProxyMappedFormFieldIds={NERIS_PROXY_MAPPED_FORM_FIELD_IDS}
      getDefaultNerisExportSettings={getDefaultNerisExportSettings}
      onUpdateIncidentCall={props.onUpdateIncidentCall}
    />
  );
}

type DepartmentDetailsPageMode =
  | "departmentDetails"
  | "schedulerSettings"
  | "personnelManagement";
type DepartmentDetailsAdminModuleId =
  | "department-profile"
  | "department-logo-image"
  | "contact-info"
  | "operational-details"
  | "incidents-setup"
  | "department-resources"
  | "neris-configuration"
  | "fire-recovery";
type UserSortColumn = "name" | "username" | "userType";
type PersonnelSortColumn =
  | "name"
  | "shift"
  | "apparatusAssignment"
  | "station"
  | "qualifications";

function NerisRequiredFieldsAdminPage() {
  const [overrideIds, setOverrideIds] = useState<Set<string>>(new Set());
  const [billingLevels, setBillingLevels] = useState<Partial<Record<FireRecoveryRequirementKey, RequirementLevel>>>({});
  const [loadStatus, setLoadStatus] = useState<"idle" | "loading" | "done" | "error">("loading");
  const [saveStatus, setSaveStatus] = useState<string>("");

  useEffect(() => {
    fetch("/api/department-details")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok?: boolean; data?: Record<string, unknown> } | null) => {
        const data = json?.data ?? {};
        const raw = data.nerisRequiredFieldOverrides;
        const list = Array.isArray(raw)
          ? (raw as string[]).map((id) => String(id ?? "").trim()).filter(Boolean)
          : [];
        setOverrideIds(new Set(list));
        setBillingLevels(parseRequirementSettings(data.fireRecoveryFieldRequirements));
        setLoadStatus("done");
      })
      .catch(() => setLoadStatus("error"));
  }, []);

  const toggleOverride = useCallback((fieldId: string) => {
    setOverrideIds((prev) => {
      const next = new Set(prev);
      if (next.has(fieldId)) next.delete(fieldId);
      else next.add(fieldId);
      return next;
    });
  }, []);

  const save = useCallback(() => {
    setSaveStatus("Saving…");
    fetch("/api/department-details")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok?: boolean; data?: Record<string, unknown> } | null) => {
        const data = json?.data ?? {};
        const payload = {
          ...data,
          nerisRequiredFieldOverrides: Array.from(overrideIds),
          fireRecoveryFieldRequirements: billingLevels,
        };
        return fetch("/api/department-details", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      })
      .then((res) => {
        if (res.ok) {
          setSaveStatus("Saved.");
          return fetch("/api/department-details").then((r) => (r.ok ? r.json() : null));
        }
        setSaveStatus("Save failed.");
        return null;
      })
      .then((json: { ok?: boolean; data?: Record<string, unknown> } | null) => {
        if (json?.data) {
          window.localStorage.setItem(DEPARTMENT_DETAILS_STORAGE_KEY, JSON.stringify(json.data));
        }
      })
      .catch(() => setSaveStatus("Save failed."));
  }, [overrideIds, billingLevels]);

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>NERIS required fields</h1>
          <p>Choose which NERIS report fields to treat as required (for &quot;Show Required Fields Only&quot; and validation). Fields required by NERIS are fixed.</p>
        </div>
        <div>
          {loadStatus === "loading" && <span>Loading…</span>}
          {loadStatus === "done" && (
            <button type="button" className="primary-button" onClick={save}>
              Save
            </button>
          )}
          {saveStatus && <span>{saveStatus}</span>}
        </div>
      </header>
      {loadStatus === "error" && <p className="error">Could not load department details.</p>}
      {loadStatus === "done" && (
        <div className="panel-grid">
          {NERIS_FORM_SECTIONS.map((section) => {
            const fields = getNerisFieldsForSection(section.id).filter(
              (field) =>
                field.id !== "fire_recovery_billing_json" &&
                field.id !== "location_state" &&
                field.id !== "location_postal_code",
            );
            if (fields.length === 0) return null;
            return (
              <details key={section.id} className="panel neris-required-section">
                <summary>
                  <h2>{section.label}</h2>
                </summary>
                <ul style={{ listStyle: "none", paddingLeft: 0 }}>
                  {fields.map((field) => {
                    const requiredByNeris = isFieldRequiredByNeris(field);
                    const conditionallyRequired = isFieldConditionallyRequiredByNeris(field);
                    const checked = overrideIds.has(field.id);
                    if (requiredByNeris) {
                      return (
                        <li key={field.id} style={{ marginBottom: "0.5rem" }}>
                          <input type="checkbox" checked disabled aria-label={field.label} />
                          <label style={{ marginLeft: "0.5rem" }}>Required by NERIS — {field.label}</label>
                        </li>
                      );
                    }
                    if (conditionallyRequired) {
                      return (
                        <li key={field.id} style={{ marginBottom: "0.5rem" }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleOverride(field.id)}
                            aria-label={`Also require always: ${field.label}`}
                          />
                          <label style={{ marginLeft: "0.5rem" }}>
                            Conditionally required by NERIS — {field.label} — also require always
                          </label>
                        </li>
                      );
                    }
                    return (
                      <li key={field.id} style={{ marginBottom: "0.5rem" }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleOverride(field.id)}
                          aria-label={field.label}
                        />
                        <label style={{ marginLeft: "0.5rem" }}>{field.label}</label>
                      </li>
                    );
                  })}
                </ul>
              </details>
            );
          })}
          <details className="panel neris-required-section">
            <summary>
              <h2>Fire Recovery Billing</h2>
            </summary>
            <p className="field-hint">
              These choices apply to every party. Is Resident stays Recommended until a department sets it to Required.
            </p>
            <ul style={{ listStyle: "none", paddingLeft: 0 }}>
              {FIRE_RECOVERY_REQUIREMENT_ROWS.map((row) => {
                const selected = billingLevels[row.key] ?? row.defaultLevel;
                return (
                  <li key={row.key} style={{ marginBottom: "0.75rem", maxWidth: "28rem" }}>
                    <label htmlFor={`fr-level-${row.key}`}>{row.label}</label>
                    <NerisFlatSingleOptionSelect
                      inputId={`fr-level-${row.key}`}
                      value={selected}
                      options={[
                        { value: "required", label: "Required" },
                        { value: "recommended", label: "Recommended" },
                        { value: "optional", label: "Optional" },
                      ]}
                      usePortal
                      onChange={(nextValue) => {
                        const level: RequirementLevel =
                          nextValue === "required" || nextValue === "recommended" || nextValue === "optional"
                            ? nextValue
                            : row.defaultLevel;
                        setBillingLevels((previous) => ({ ...previous, [row.key]: level }));
                      }}
                    />
                  </li>
                );
              })}
            </ul>
          </details>
        </div>
      )}
    </section>
  );
}

const REPORTING_ADMIN_MODULES = [
  { id: "required-fields", label: "NERIS Required Fields" },
  { id: "narrative-builder", label: "Narrative Builder" },
] as const;
const DEPARTMENT_DETAILS_ADMIN_MODULES: Array<{
  id: DepartmentDetailsAdminModuleId;
  label: string;
  path: string;
}> = [
  {
    id: "department-profile",
    label: "Department Profile",
    path: "/admin-functions/department-details/department-profile",
  },
  {
    id: "department-logo-image",
    label: "Department Logo / Image",
    path: "/admin-functions/department-details/department-logo-image",
  },
  {
    id: "contact-info",
    label: "Contact Info",
    path: "/admin-functions/department-details/contact-info",
  },
  {
    id: "operational-details",
    label: "Operational Details",
    path: "/admin-functions/department-details/operational-details",
  },
  {
    id: "incidents-setup",
    label: "Incidents Setup",
    path: "/admin-functions/department-details/incidents-setup",
  },
  {
    id: "department-resources",
    label: "Department Resources",
    path: "/admin-functions/department-details/department-resources",
  },
  {
    id: "neris-configuration",
    label: "NERIS Configuration",
    path: "/admin-functions/department-details/neris-configuration",
  },
  {
    id: "fire-recovery",
    label: "Fire Recovery",
    path: "/admin-functions/department-details/fire-recovery",
  },
];
const AUDIT_LOGS_ADMIN_MODULES = [
  {
    id: "incident-audit-log",
    label: "Incident Audit Log",
    path: "/admin-functions/audit-logs/incident-audit-log",
  },
  {
    id: "account-audit-log",
    label: "Account Audit Log",
    path: "/admin-functions/audit-logs/account-audit-log",
  },
] as const;

function IncidentAuditLogPanel({
  entries,
  onRestoreIncidentCall,
}: {
  entries: IncidentCallSummary[];
  onRestoreIncidentCall?: (callNumber: string) => void;
}) {
  return (
    <article className="panel">
      <div className="panel-header">
        <h2>Incident Audit Log</h2>
      </div>
      {entries.length > 0 ? (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Incident Number</th>
                <th>Deleted At</th>
                <th>Deleted By</th>
                <th>Reason</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={`incident-audit-${entry.callNumber}`}>
                  <td>{getIncidentDisplayNumber(entry)}</td>
                  <td>{entry.deletedAt || "--"}</td>
                  <td>{entry.deletedBy || "--"}</td>
                  <td>{entry.deletedReason || "--"}</td>
                  <td>
                    <button
                      type="button"
                      className="secondary-button compact-button"
                      onClick={() => onRestoreIncidentCall?.(entry.callNumber)}
                    >
                      Restore
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="field-hint">No deleted incidents are currently hidden.</p>
      )}
    </article>
  );
}

function ReportingAdminPage() {
  const [activeModuleId, setActiveModuleId] = useState<string>(REPORTING_ADMIN_MODULES[0].id);

  return (
    <section className="page-section reporting-admin-root">
      <section className="neris-report-layout reporting-admin-layout">
        <aside className="panel neris-sidebar reporting-admin-sidebar">
          <div className="neris-sidebar-header">
            <h2>NERIS Reporting</h2>
            <p>Admin modules</p>
          </div>
          <nav className="neris-section-nav" aria-label="Reporting module navigation">
            {REPORTING_ADMIN_MODULES.map((mod) => (
              <button
                key={mod.id}
                type="button"
                className={mod.id === activeModuleId ? "active" : ""}
                onClick={() => setActiveModuleId(mod.id)}
              >
                {mod.label}
              </button>
            ))}
          </nav>
        </aside>
        <article className="panel neris-form-panel reporting-admin-content">
          {activeModuleId === "required-fields" && <NerisRequiredFieldsAdminPage />}
          {activeModuleId === "narrative-builder" && <NarrativeBuilderAdminPage />}
        </article>
      </section>
    </section>
  );
}

function AuditLogsAdminPage({
  incidentCalls = [],
  onRestoreIncidentCall,
}: {
  incidentCalls?: IncidentCallSummary[];
  onRestoreIncidentCall?: (callNumber: string) => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const path = normalizePath(location.pathname);
  const activeModuleId =
    AUDIT_LOGS_ADMIN_MODULES.find((mod) => mod.path === path)?.id ?? AUDIT_LOGS_ADMIN_MODULES[0].id;
  const deletedIncidentAuditEntries = useMemo(
    () =>
      incidentCalls
        .filter((entry) => isIncidentHiddenFromQueue(entry))
        .sort((a, b) => String(b.deletedAt ?? "").localeCompare(String(a.deletedAt ?? ""))),
    [incidentCalls],
  );

  return (
    <section className="page-section reporting-admin-root">
      <section className="neris-report-layout reporting-admin-layout">
        <aside className="panel neris-sidebar reporting-admin-sidebar">
          <div className="neris-sidebar-header">
            <h2>Audit Logs</h2>
            <p>Admin modules</p>
          </div>
          <nav className="neris-section-nav" aria-label="Audit logs module navigation">
            {AUDIT_LOGS_ADMIN_MODULES.map((mod) => (
              <button
                key={mod.id}
                type="button"
                className={mod.id === activeModuleId ? "active" : ""}
                onClick={() => navigate(mod.path)}
              >
                {mod.label}
              </button>
            ))}
          </nav>
        </aside>
        <article className="panel neris-form-panel reporting-admin-content">
          {activeModuleId === "account-audit-log" ? (
            <AccountAuditLogPanel />
          ) : (
            <IncidentAuditLogPanel
              entries={deletedIncidentAuditEntries}
              onRestoreIncidentCall={onRestoreIncidentCall}
            />
          )}
        </article>
      </section>
    </section>
  );
}

interface DepartmentDetailsPageProps {
  mode?: DepartmentDetailsPageMode;
  adminModuleId?: DepartmentDetailsAdminModuleId;
  /** Personnel Management only: show Access/Restrictions instead of the Users / User Type editors. */
  showAccessPanel?: boolean;
  nerisExportSettings?: NerisExportSettings;
  onSaveNerisExportSettings?: (nextSettings: NerisExportSettings) => void;
}

function mergeSchedulerPersonnelWithUsers(
  users: DepartmentUserRecord[],
  existing: DepartmentPersonnelRecord[],
): DepartmentPersonnelRecord[] {
  const byName = new Map(
    existing
      .map((entry) => [entry.name.trim().toLocaleLowerCase(), entry] as const)
      .filter(([name]) => name.length > 0),
  );
  return users
    .map((user) => {
      const userName = user.name.trim();
      if (!userName) return null;
      const match = byName.get(userName.toLocaleLowerCase());
      if (match) {
        return { ...match, name: userName, userType: user.userType || match.userType };
      }
      return {
        name: userName,
        shift: "",
        apparatusAssignment: "",
        station: "",
        userType: user.userType,
        qualifications: [],
      } satisfies DepartmentPersonnelRecord;
    })
    .filter((entry): entry is DepartmentPersonnelRecord => entry !== null);
}

function DepartmentDetailsPage({
  mode = "departmentDetails",
  adminModuleId = "department-profile",
  showAccessPanel = false,
  nerisExportSettings,
  onSaveNerisExportSettings,
}: DepartmentDetailsPageProps) {
  const navigate = useNavigate();
  const initialDepartmentDraft = normalizeDepartmentDraft(readDepartmentDetailsDraft());
  const sessionUserName = readSession().username.trim().toLocaleLowerCase();
  const uiPreferenceUserKey = sessionUserName || USER_UI_PREFERENCES_FALLBACK_KEY;
  const initialUiPreferencesByUser =
    initialDepartmentDraft.uiPreferencesByUser &&
    typeof initialDepartmentDraft.uiPreferencesByUser === "object"
      ? (initialDepartmentDraft.uiPreferencesByUser as Record<string, Record<string, unknown>>)
      : {};
  const initialUserUiPreferences =
    initialUiPreferencesByUser[uiPreferenceUserKey] ??
    initialUiPreferencesByUser[USER_UI_PREFERENCES_FALLBACK_KEY] ??
    {};
  const [departmentName, setDepartmentName] = useState(String(initialDepartmentDraft.departmentName ?? ""));
  const [departmentStreet, setDepartmentStreet] = useState(String(initialDepartmentDraft.departmentStreet ?? ""));
  const [departmentCity, setDepartmentCity] = useState(String(initialDepartmentDraft.departmentCity ?? ""));
  const [departmentState, setDepartmentState] = useState(String(initialDepartmentDraft.departmentState ?? ""));
  const [departmentZipCode, setDepartmentZipCode] = useState(String(initialDepartmentDraft.departmentZipCode ?? ""));
  const [departmentTimeZone, setDepartmentTimeZone] = useState(String(initialDepartmentDraft.departmentTimeZone ?? ""));
  const [mainContactName, setMainContactName] = useState(String(initialDepartmentDraft.mainContactName ?? ""));
  const [mainContactPhone, setMainContactPhone] = useState(String(initialDepartmentDraft.mainContactPhone ?? ""));
  const [secondaryContactName, setSecondaryContactName] = useState(String(initialDepartmentDraft.secondaryContactName ?? ""));
  const [secondaryContactPhone, setSecondaryContactPhone] = useState(String(initialDepartmentDraft.secondaryContactPhone ?? ""));
  const [departmentLogoFileName, setDepartmentLogoFileName] = useState(String(initialDepartmentDraft.departmentLogoFileName ?? "No file selected"));
  const [stationRecords, setStationRecords] = useState<DepartmentStationRecord[]>(
    Array.isArray(initialDepartmentDraft.stationRecords) ? (initialDepartmentDraft.stationRecords as DepartmentStationRecord[]) : [],
  );
  const [apparatusRecords, setApparatusRecords] = useState<DepartmentApparatusRecord[]>(
    Array.isArray(initialDepartmentDraft.masterApparatusRecords)
      ? (initialDepartmentDraft.masterApparatusRecords as DepartmentApparatusRecord[])
      : [],
  );
  const [schedulerApparatusRecords, setSchedulerApparatusRecords] = useState<SchedulerApparatusRecord[]>(
    Array.isArray(initialDepartmentDraft.schedulerApparatusRecords)
      ? (initialDepartmentDraft.schedulerApparatusRecords as SchedulerApparatusRecord[])
      : [],
  );
  const [shiftInformationEntries, setShiftInformationEntries] = useState<ShiftInformationEntry[]>(
    Array.isArray(initialDepartmentDraft.shiftInformationEntries) ? (initialDepartmentDraft.shiftInformationEntries as ShiftInformationEntry[]) : [],
  );
  const [userRecords, setUserRecords] = useState<DepartmentUserRecord[]>(() => {
    const raw = initialDepartmentDraft.userRecords;
    if (!Array.isArray(raw)) return [];
    return raw
      .map((entry: Record<string, unknown>) => ({
        name: String(entry.name ?? "").trim(),
        userType: String(entry.userType ?? "").trim(),
        username: String(entry.username ?? "").trim(),
        password: String(entry.password ?? ""),
      }))
      .filter((entry) => entry.name.length > 0);
  });
  const [personnelRecords, setPersonnelRecords] = useState<DepartmentPersonnelRecord[]>(() => {
    const raw = initialDepartmentDraft.schedulerPersonnelRecords;
    if (!Array.isArray(raw)) return [];
    return raw.map((entry: Record<string, unknown>) => ({
      name: String(entry.name ?? ""),
      shift: String(entry.shift ?? ""),
      apparatusAssignment: String(entry.apparatusAssignment ?? ""),
      station: String(entry.station ?? ""),
      userType: String(entry.userType ?? ""),
      qualifications: Array.isArray(entry.qualifications)
        ? (entry.qualifications as string[]).filter((q): q is string => typeof q === "string")
        : [],
      seatRole: parsePersonnelSeatRole(entry.seatRole),
      assignmentHistory: parsePersonnelAssignmentHistory(entry.assignmentHistory),
    }));
  });
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [personnelSearchQuery, setPersonnelSearchQuery] = useState("");
  const [userSortColumn, setUserSortColumn] = useState<UserSortColumn>("name");
  const [userSortDirection, setUserSortDirection] = useState<"asc" | "desc">("asc");
  const [personnelSortColumn, setPersonnelSortColumn] =
    useState<PersonnelSortColumn>("name");
  const [personnelSortDirection, setPersonnelSortDirection] = useState<"asc" | "desc">("asc");
  const [schedulerEnabled, setSchedulerEnabled] = useState(
    Boolean(initialDepartmentDraft.schedulerEnabled ?? false),
  );
  const [standardOvertimeSlot, setStandardOvertimeSlot] = useState(
    Math.max(1, Math.floor(Number(initialDepartmentDraft.standardOvertimeSlot ?? 24) || 24)),
  );
  const [allowScheduledOvertime, setAllowScheduledOvertime] = useState(
    initialDepartmentDraft.allowScheduledOvertime === false ? false : true,
  );
  const [segmentSummaryTarget, setSegmentSummaryTarget] = useState<"info" | "trades">(
    initialDepartmentDraft.segmentSummaryTarget === "trades" ? "trades" : "info",
  );
  const [overtimeSummaryTarget, setOvertimeSummaryTarget] = useState<"info" | "trades">(
    initialDepartmentDraft.overtimeSummaryTarget === "trades" ? "trades" : "info",
  );
  const [tradeAdminApproval, setTradeAdminApproval] = useState(
    initialDepartmentDraft.tradeAdminApproval === true,
  );
  const [tradePaybackRequired, setTradePaybackRequired] = useState(
    initialDepartmentDraft.tradePaybackRequired === true,
  );
  const [tradeCancelApproval, setTradeCancelApproval] = useState(
    initialDepartmentDraft.tradeCancelApproval !== false,
  );
  const [tradeKellyDayAllowed, setTradeKellyDayAllowed] = useState(
    initialDepartmentDraft.tradeKellyDayAllowed === true,
  );
  const [scheduleSelfScheduleAllowed, setScheduleSelfScheduleAllowed] = useState(
    initialDepartmentDraft.scheduleSelfScheduleAllowed !== false,
  );
  const [allowPartialShift, setAllowPartialShift] = useState(
    initialDepartmentDraft.allowPartialShift === true,
  );
  const [scheduleDefaultCalendarView, setScheduleDefaultCalendarView] = useState<"week" | "month">(
    () => parseDefaultCalendarView(initialDepartmentDraft.scheduleDefaultCalendarView),
  );
  const [kellyRotationEnabled, setKellyRotationEnabled] = useState(
    kellyRotationEnabledFromDraft(initialDepartmentDraft.kellyRotationEnabled),
  );
  const [additionalFieldRecords, setAdditionalFieldRecords] = useState<AdditionalFieldRecord[]>(() =>
    hideKellyDayWhenRotationOff(
      normalizeAdditionalFields(initialDepartmentDraft.additionalFields),
      kellyRotationEnabledFromDraft(initialDepartmentDraft.kellyRotationEnabled),
    ),
  );
  const [personnelQualifications, setPersonnelQualifications] = useState<string[]>(
    Array.isArray(initialDepartmentDraft.personnelQualifications) ? (initialDepartmentDraft.personnelQualifications as string[]) : [],
  );
  const [personnelQualificationColors, setPersonnelQualificationColors] = useState<Record<string, string>>(
    () => parseQualificationColorMap(initialDepartmentDraft.personnelQualificationColors),
  );
  const [personnelQualificationOverrides, setPersonnelQualificationOverrides] = useState<
    Record<string, QualificationOverrideRule>
  >(() => parseQualificationOverrides(initialDepartmentDraft.personnelQualificationOverrides));
  const [userTypeValues, setUserTypeValues] = useState<string[]>(
    Array.isArray(initialDepartmentDraft.userTypeValues) && initialDepartmentDraft.userTypeValues.length > 0
      ? (initialDepartmentDraft.userTypeValues as string[])
      : [...DEFAULT_USER_TYPE_VALUES],
  );
  const [mutualAidOptions, setMutualAidOptions] = useState<DepartmentNerisEntityOption[]>(DEPARTMENT_ENTITY_FALLBACK_OPTIONS);
  const [mutualAidDepartmentSelections, setMutualAidDepartmentSelections] = useState<
    MutualAidDepartmentSelection[]
  >(() => parseMutualAidSelectionsFromDraft(initialDepartmentDraft));
  const [mutualAidNerisStatus, setMutualAidNerisStatus] = useState("");
  const [mutualAidAdminKeyOpen, setMutualAidAdminKeyOpen] = useState(false);
  const [mutualAidAdminKeyDraft, setMutualAidAdminKeyDraft] = useState("");
  const [localMutualAidName, setLocalMutualAidName] = useState("");
  const [localMutualAidState, setLocalMutualAidState] = useState("");
  const selectedMutualAidIds = useMemo(
    () =>
      mutualAidDepartmentSelections
        .filter((s): s is Extract<MutualAidDepartmentSelection, { kind: "neris" }> => s.kind === "neris")
        .map((s) => s.nerisId),
    [mutualAidDepartmentSelections],
  );
  const [incidentsSetup, setIncidentsSetup] = useState<IncidentsSetupConfig>(() =>
    normalizeIncidentsSetupConfig(initialDepartmentDraft.incidentsSetup),
  );
  const [personAffiliationOptions, setPersonAffiliationOptions] = useState<string[]>(() =>
    normalizePersonAffiliationOptions(initialDepartmentDraft.personAffiliationOptions),
  );
  const [editingIncidentSetupField, setEditingIncidentSetupField] =
    useState<IncidentSetupRequiredFieldKey | null>(null);
  const [incidentSetupOptionDrafts, setIncidentSetupOptionDrafts] = useState<
    Partial<Record<IncidentSetupRequiredFieldKey, string>>
  >({});
  const [kellyRotations, setKellyRotations] = useState<KellyRotationEntry[]>(
    Array.isArray(initialDepartmentDraft.kellyRotations)
      ? (initialDepartmentDraft.kellyRotations as KellyRotationEntry[])
      : [],
  );
  const [editingKellyRotationIndex, setEditingKellyRotationIndex] = useState<number | null>(null);
  const [kellyRotationDraft, setKellyRotationDraft] = useState<KellyRotationEntry>({
    personnel: "",
    repeatsEveryValue: 14,
    repeatsEveryUnit: "Shifts",
    startsOn: "",
  });
  const [isKellyMultiAddOpen, setIsKellyMultiAddOpen] = useState(false);
  const [kellyMultiAddError, setKellyMultiAddError] = useState("");
  const [kellyMultiAddDraft, setKellyMultiAddDraft] =
    useState<KellyRotationMultiAddDraft>({
      shift: "",
      repeatsEveryValue: 14,
      repeatsEveryUnit: "Shifts",
      startsOn: "",
      occurrenceSlots: [],
    });
  const [kellyMultiAddPendingConfirmation, setKellyMultiAddPendingConfirmation] =
    useState<KellyMultiAddPendingConfirmation | null>(null);
  const [activeCollectionEditor, setActiveCollectionEditor] = useState<DepartmentCollectionKey | null>(null);
  const [schedulerEditorHost, setSchedulerEditorHost] = useState<HTMLDivElement | null>(null);
  const [isMultiEditMode, setIsMultiEditMode] = useState(false);
  const [selectedSingleIndex, setSelectedSingleIndex] = useState<number | null>(null);
  const [selectedMultiIndices, setSelectedMultiIndices] = useState<number[]>([]);
  const [statusMessage, setStatusMessage] = useState("");
  const [isMultiAddOpen, setIsMultiAddOpen] = useState(false);
  const [multiAddUsernameTemplate, setMultiAddUsernameTemplate] = useState("${last:3}${first:1}");
  const [multiAddPasswordTemplate, setMultiAddPasswordTemplate] = useState("${Last}12345!");
  const [multiAddDefaultUserType, setMultiAddDefaultUserType] = useState("User");
  const [multiAddRows, setMultiAddRows] = useState<MultiAddUserDraft[]>([
    { firstName: "", lastName: "", userType: "" },
  ]);
  const [multiAddError, setMultiAddError] = useState("");
  const [multiAddSuccess, setMultiAddSuccess] = useState("");
  const [isMultiAddingUsers, setIsMultiAddingUsers] = useState(false);
  const [resetPasswordTargetIndex, setResetPasswordTargetIndex] = useState<number | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");
  const [resetPasswordConfirmValue, setResetPasswordConfirmValue] = useState("");
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [pendingDeleteUserIndex, setPendingDeleteUserIndex] = useState<number | null>(null);
  const [userFormError, setUserFormError] = useState("");
  const [isDeletingUser, setIsDeletingUser] = useState(false);
  const [resetPasswordError, setResetPasswordError] = useState("");
  const [resetPasswordSuccess, setResetPasswordSuccess] = useState("");
  const [stationDraft, setStationDraft] = useState<DepartmentStationRecord>({
    name: "",
    address: "",
    city: "",
    state: "",
    phone: "",
    mobilePhone: "",
  });
  const [apparatusDraft, setApparatusDraft] = useState<DepartmentApparatusRecord>({
    unitId: "",
    commonName: "",
    unitType: "",
    make: "",
    model: "",
    year: "",
  });
  const [schedulerApparatusDraft, setSchedulerApparatusDraft] = useState<SchedulerApparatusRecord>(
    EMPTY_SCHEDULER_APPARATUS_DRAFT,
  );
  const [shiftDraft, setShiftDraft] = useState<ShiftInformationEntry>(EMPTY_SHIFT_DRAFT);
  const [personnelDraft, setPersonnelDraft] = useState<DepartmentPersonnelRecord>({
    name: "",
    shift: "",
    apparatusAssignment: "",
    station: "",
    userType: "",
    qualifications: [],
  });
  const [userDraft, setUserDraft] = useState<DepartmentUserRecord>({
    name: "",
    userType: "",
    username: "",
    password: "",
  });
  const [userDetailsDraft, setUserDetailsDraft] = useState<PersonnelDetailsDraft>(EMPTY_PERSONNEL_DETAILS);
  const [personnelDetailsByUserId, setPersonnelDetailsByUserId] = useState<Record<string, PersonnelDetails>>({});
  const [isCsvImportOpen, setIsCsvImportOpen] = useState(false);
  const [pendingCsvDetails, setPendingCsvDetails] = useState<PersonnelImportRow[]>([]);
  const [personnelEffectiveDate, setPersonnelEffectiveDate] = useState(() => toDateKey(new Date()));
  const [personnelBulkDraft, setPersonnelBulkDraft] = useState({
    shift: "",
    apparatusAssignment: "",
    station: "",
    userType: "",
    qualifications: [] as string[],
  });
  const [userTypeDraft, setUserTypeDraft] = useState("");
  const [qualificationDraft, setQualificationDraft] = useState("");
  const [additionalFieldDraft, setAdditionalFieldDraft] = useState<AdditionalFieldRecord>({
    id: "",
    fieldName: "",
    numberOfSlots: DEFAULT_MAXIMUM_ADDITIONAL_ROWS,
    rowsVisible: 1,
    maximumRows: DEFAULT_MAXIMUM_ADDITIONAL_ROWS,
    valueMode: "personnel",
    personnelOverride: true,
    segmentedModeEnabled: false,
    hidden: false,
    segmentDisplayIn: "none",
  });
  const [editingAdditionalFieldIndex, setEditingAdditionalFieldIndex] = useState<number | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [isEntryFormOpen, setIsEntryFormOpen] = useState(false);
  const [editingQualificationIndex, setEditingQualificationIndex] = useState<number | null>(null);
  const [dragQualificationIndex, setDragQualificationIndex] = useState<number | null>(null);
  const [dragUserTypeIndex, setDragUserTypeIndex] = useState<number | null>(null);
  const [dragSchedulerApparatusIndex, setDragSchedulerApparatusIndex] = useState<number | null>(null);
  const [dragAdditionalFieldIndex, setDragAdditionalFieldIndex] = useState<number | null>(null);
  const [isImportApparatusModalOpen, setIsImportApparatusModalOpen] = useState(false);
  const [uiPreferencesByUser, setUiPreferencesByUser] = useState<
    Record<string, Record<string, unknown>>
  >(initialUiPreferencesByUser);
  const [autoSaveTick, setAutoSaveTick] = useState(0);
  const [schedulerApparatusFieldWidths, setSchedulerApparatusFieldWidths] = useState<
    Record<SchedulerApparatusGridFieldId, number>
  >(() =>
    normalizeSchedulerApparatusFieldWidths(
      initialUserUiPreferences.schedulerApparatusFieldWidths,
    ),
  );
  const [schedulerPersonnelFieldWidths, setSchedulerPersonnelFieldWidths] = useState<
    Record<SchedulerPersonnelGridFieldId, number>
  >(() =>
    normalizeSchedulerPersonnelFieldWidths(
      initialUserUiPreferences.schedulerPersonnelFieldWidths,
    ),
  );
  const [userTableColumnWidths, setUserTableColumnWidths] = useState<
    Partial<Record<UserTableColumnId, number>>
  >(() =>
    normalizeUserTableColumnWidths(
      initialUserUiPreferences.userTableColumnWidthsV2,
    ),
  );
  const [apparatusFieldWidths, setApparatusFieldWidths] = useState<Record<ApparatusGridFieldId, number>>(
    () => normalizeApparatusFieldWidths(initialUserUiPreferences.apparatusFieldWidths),
  );
  const [apparatusFieldOrder, setApparatusFieldOrder] = useState<ApparatusGridFieldId[]>(() => [
    ...normalizeApparatusFieldOrder(initialUserUiPreferences.apparatusFieldOrder),
  ]);
  const [isApparatusFieldEditorOpen, setIsApparatusFieldEditorOpen] = useState(false);
  const [dragApparatusFieldId, setDragApparatusFieldId] = useState<ApparatusGridFieldId | null>(null);
  const activeApparatusResizeField = useRef<{
    fieldId: ApparatusGridFieldId;
    startX: number;
    startWidth: number;
  } | null>(null);
  const activeSchedulerApparatusResizeField = useRef<{
    fieldId: SchedulerApparatusGridFieldId;
    startX: number;
    startWidth: number;
  } | null>(null);
  const activeSchedulerPersonnelResizeField = useRef<{
    fieldId: SchedulerPersonnelGridFieldId;
    startX: number;
    startWidth: number;
  } | null>(null);
  const activeUserTableResizeField = useRef<{
    fieldId: UserTableColumnId;
    startX: number;
    startWidth: number;
  } | null>(null);

  const unitTypeOptions = useMemo(() => getNerisValueOptions("unit_type"), []);
  const apparatusFieldLabelById = useMemo(
    () =>
      ({
        commonName: "Common Name",
        unitType: "Unit Type",
        make: "Make",
        model: "Model",
        year: "Year",
      }) as Record<ApparatusGridFieldId, string>,
    [],
  );
  const getApparatusFieldValue = useCallback(
    (apparatus: DepartmentApparatusRecord, fieldId: ApparatusGridFieldId): string => {
      switch (fieldId) {
        case "commonName":
          return apparatus.commonName || "—";
        case "unitType":
          return (unitTypeOptions.find((o) => o.value === apparatus.unitType)?.label ?? apparatus.unitType) || "—";
        case "make":
          return apparatus.make || "—";
        case "model":
          return apparatus.model || "—";
        case "year":
          return apparatus.year || "—";
        default:
          return "—";
      }
    },
    [unitTypeOptions],
  );
  const apparatusGridStyle = useMemo(
    () =>
      ({
        "--apparatus-grid-columns": apparatusFieldOrder
          .map((fieldId) => {
            const width = apparatusFieldWidths[fieldId] ?? DEFAULT_APPARATUS_FIELD_WIDTHS[fieldId];
            const clampedWidth = Math.min(
              MAX_APPARATUS_FIELD_WIDTH,
              Math.max(MIN_APPARATUS_FIELD_WIDTH, width),
            );
            return `${clampedWidth}px`;
          })
          .join(" "),
      }) as CSSProperties,
    [apparatusFieldOrder, apparatusFieldWidths],
  );
  const schedulerApparatusGridStyle = useMemo(
    () =>
      ({
        "--scheduler-apparatus-grid-columns": SCHEDULER_APPARATUS_GRID_FIELD_ORDER
          .map((fieldId) => {
            const width =
              schedulerApparatusFieldWidths[fieldId] ??
              DEFAULT_SCHEDULER_APPARATUS_FIELD_WIDTHS[fieldId];
            const clampedWidth = Math.min(
              MAX_SCHEDULER_APPARATUS_FIELD_WIDTH,
              Math.max(MIN_SCHEDULER_APPARATUS_FIELD_WIDTH, width),
            );
            return `${clampedWidth}px`;
          })
          .join(" "),
      }) as CSSProperties,
    [schedulerApparatusFieldWidths],
  );
  const schedulerPersonnelGridStyle = useMemo(
    () =>
      ({
        "--scheduler-personnel-grid-columns": SCHEDULER_PERSONNEL_GRID_FIELD_ORDER
          .map((fieldId) => {
            const width =
              schedulerPersonnelFieldWidths[fieldId] ??
              DEFAULT_SCHEDULER_PERSONNEL_FIELD_WIDTHS[fieldId];
            const clampedWidth = Math.min(
              MAX_SCHEDULER_PERSONNEL_FIELD_WIDTH,
              Math.max(MIN_SCHEDULER_PERSONNEL_FIELD_WIDTH, width),
            );
            return `${clampedWidth}px`;
          })
          .join(" "),
      }) as CSSProperties,
    [schedulerPersonnelFieldWidths],
  );
  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const activeResize = activeApparatusResizeField.current;
      if (!activeResize) {
        return;
      }
      const delta = event.clientX - activeResize.startX;
      const nextWidth = Math.min(
        MAX_APPARATUS_FIELD_WIDTH,
        Math.max(MIN_APPARATUS_FIELD_WIDTH, activeResize.startWidth + delta),
      );
      setApparatusFieldWidths((previous) => {
        if (previous[activeResize.fieldId] === nextWidth) {
          return previous;
        }
        return { ...previous, [activeResize.fieldId]: nextWidth };
      });
    };
    const stopResize = () => {
      if (!activeApparatusResizeField.current) {
        return;
      }
      activeApparatusResizeField.current = null;
      document.body.classList.remove("resizing-dispatch-columns");
      setAutoSaveTick((previous) => previous + 1);
    };
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopResize);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopResize);
      document.body.classList.remove("resizing-dispatch-columns");
    };
  }, []);
  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const activeResize = activeSchedulerApparatusResizeField.current;
      if (!activeResize) {
        return;
      }
      const delta = event.clientX - activeResize.startX;
      const nextWidth = Math.min(
        MAX_SCHEDULER_APPARATUS_FIELD_WIDTH,
        Math.max(MIN_SCHEDULER_APPARATUS_FIELD_WIDTH, activeResize.startWidth + delta),
      );
      setSchedulerApparatusFieldWidths((previous) => {
        if (previous[activeResize.fieldId] === nextWidth) {
          return previous;
        }
        return { ...previous, [activeResize.fieldId]: nextWidth };
      });
    };
    const stopResize = () => {
      if (!activeSchedulerApparatusResizeField.current) {
        return;
      }
      activeSchedulerApparatusResizeField.current = null;
      document.body.classList.remove("resizing-dispatch-columns");
      setAutoSaveTick((previous) => previous + 1);
    };
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopResize);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopResize);
      document.body.classList.remove("resizing-dispatch-columns");
    };
  }, []);
  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const activeResize = activeSchedulerPersonnelResizeField.current;
      if (!activeResize) {
        return;
      }
      const delta = event.clientX - activeResize.startX;
      const nextWidth = Math.min(
        MAX_SCHEDULER_PERSONNEL_FIELD_WIDTH,
        Math.max(MIN_SCHEDULER_PERSONNEL_FIELD_WIDTH, activeResize.startWidth + delta),
      );
      setSchedulerPersonnelFieldWidths((previous) => {
        if (previous[activeResize.fieldId] === nextWidth) {
          return previous;
        }
        return { ...previous, [activeResize.fieldId]: nextWidth };
      });
    };
    const stopResize = () => {
      if (!activeSchedulerPersonnelResizeField.current) {
        return;
      }
      activeSchedulerPersonnelResizeField.current = null;
      document.body.classList.remove("resizing-dispatch-columns");
      setAutoSaveTick((previous) => previous + 1);
    };
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopResize);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopResize);
      document.body.classList.remove("resizing-dispatch-columns");
    };
  }, []);
  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const activeResize = activeUserTableResizeField.current;
      if (!activeResize) {
        return;
      }
      const delta = event.clientX - activeResize.startX;
      const nextWidth = Math.min(
        MAX_USER_TABLE_COLUMN_WIDTH,
        Math.max(MIN_USER_TABLE_COLUMN_WIDTH, activeResize.startWidth + delta),
      );
      setUserTableColumnWidths((previous) => {
        if (previous[activeResize.fieldId] === nextWidth) {
          return previous;
        }
        return { ...previous, [activeResize.fieldId]: nextWidth };
      });
    };
    const stopResize = () => {
      if (!activeUserTableResizeField.current) {
        return;
      }
      activeUserTableResizeField.current = null;
      document.body.classList.remove("resizing-dispatch-columns");
      setAutoSaveTick((previous) => previous + 1);
    };
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopResize);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopResize);
      document.body.classList.remove("resizing-dispatch-columns");
    };
  }, []);
  const startApparatusFieldResize = (
    fieldId: ApparatusGridFieldId,
    event: ReactPointerEvent<HTMLSpanElement>,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    activeApparatusResizeField.current = {
      fieldId,
      startX: event.clientX,
      startWidth: apparatusFieldWidths[fieldId] ?? DEFAULT_APPARATUS_FIELD_WIDTHS[fieldId],
    };
    document.body.classList.add("resizing-dispatch-columns");
  };
  const startSchedulerApparatusFieldResize = (
    fieldId: SchedulerApparatusGridFieldId,
    event: ReactPointerEvent<HTMLSpanElement>,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    activeSchedulerApparatusResizeField.current = {
      fieldId,
      startX: event.clientX,
      startWidth:
        schedulerApparatusFieldWidths[fieldId] ??
        DEFAULT_SCHEDULER_APPARATUS_FIELD_WIDTHS[fieldId],
    };
    document.body.classList.add("resizing-dispatch-columns");
  };
  const startSchedulerPersonnelFieldResize = (
    fieldId: SchedulerPersonnelGridFieldId,
    event: ReactPointerEvent<HTMLSpanElement>,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    activeSchedulerPersonnelResizeField.current = {
      fieldId,
      startX: event.clientX,
      startWidth:
        schedulerPersonnelFieldWidths[fieldId] ??
        DEFAULT_SCHEDULER_PERSONNEL_FIELD_WIDTHS[fieldId],
    };
    document.body.classList.add("resizing-dispatch-columns");
  };
  const startUserTableColumnResize = (
    fieldId: UserTableColumnId,
    event: ReactPointerEvent<HTMLSpanElement>,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    activeUserTableResizeField.current = {
      fieldId,
      startX: event.clientX,
      startWidth: userTableDisplayWidths[fieldId],
    };
    document.body.classList.add("resizing-dispatch-columns");
  };
  const handleApparatusFieldDrop = (targetFieldId: ApparatusGridFieldId) => {
    if (!dragApparatusFieldId || dragApparatusFieldId === targetFieldId) {
      return;
    }
    const fromIndex = apparatusFieldOrder.indexOf(dragApparatusFieldId);
    const toIndex = apparatusFieldOrder.indexOf(targetFieldId);
    if (fromIndex < 0 || toIndex < 0) {
      return;
    }
    const nextOrder = [...apparatusFieldOrder];
    nextOrder.splice(fromIndex, 1);
    nextOrder.splice(toIndex, 0, dragApparatusFieldId);
    setApparatusFieldOrder(nextOrder);
    setDragApparatusFieldId(null);
    setAutoSaveTick((previous) => previous + 1);
  };
  const activeCollectionDefinition = useMemo(
    () =>
      activeCollectionEditor
        ? DEPARTMENT_COLLECTION_DEFINITIONS.find((definition) => definition.key === activeCollectionEditor)
        : undefined,
    [activeCollectionEditor],
  );

  const stationNames = useMemo(
    () => stationRecords.map((station) => station.name).filter((name) => name.trim().length > 0),
    [stationRecords],
  );
  const sortedStationRecords = useMemo(
    () => [...stationRecords].sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" })),
    [stationRecords],
  );
  const sortedApparatusRecords = useMemo(
    () => [...apparatusRecords].sort((a, b) => (a.commonName || "").localeCompare(b.commonName || "", undefined, { sensitivity: "base" })),
    [apparatusRecords],
  );
  const apparatusNames = useMemo(
    () =>
      schedulerApparatusRecords
        .map((apparatus) => apparatus.apparatus)
        .filter((entry) => entry.trim().length > 0),
    [schedulerApparatusRecords],
  );
  const shiftOptionValues = useMemo(
    () =>
      shiftInformationEntries.map((entry) => {
        const recurrenceLabel = recurrenceDisplayLabel(entry);
        return `${entry.shiftType} | ${entry.startTime || "--:--"} | ${entry.shiftDuration} | ${recurrenceLabel}${
          entry.location.trim().length > 0 ? ` | ${entry.location}` : ""
        }`;
      }),
    [shiftInformationEntries],
  );
  const kellyPersonnelGroups = useMemo(() => {
    const shiftByName = new Map<string, string>();
    personnelRecords.forEach((entry) => {
      const name = String(entry.name ?? "").trim();
      const shift = String(entry.shift ?? "").trim();
      if (!name) return;
      shiftByName.set(name, shift);
    });
    const names = Array.from(
      new Set(userRecords.map((record) => record.name.trim()).filter((name) => name.length > 0)),
    );
    const grouped = new Map<string, string[]>();
    names.forEach((name) => {
      const shiftRaw = shiftByName.get(name) ?? "";
      const shiftKey = shiftRaw.split("|")[0]?.trim() || "Unassigned Shift";
      const current = grouped.get(shiftKey) ?? [];
      current.push(name);
      grouped.set(shiftKey, current);
    });
    const shiftRank = (shift: string): number => {
      const normalized = shift.trim().toUpperCase();
      if (normalized.startsWith("A SHIFT")) return 1;
      if (normalized.startsWith("B SHIFT")) return 2;
      if (normalized.startsWith("C SHIFT")) return 3;
      if (normalized.startsWith("D SHIFT")) return 4;
      if (normalized === "UNASSIGNED SHIFT") return 99;
      return 50;
    };
    return Array.from(grouped.entries())
      .map(([shift, members]) => ({
        shift,
        members: [...members].sort((a, b) => a.localeCompare(b)),
      }))
      .sort((a, b) => {
        const rankDiff = shiftRank(a.shift) - shiftRank(b.shift);
        return rankDiff !== 0 ? rankDiff : a.shift.localeCompare(b.shift);
      });
  }, [personnelRecords, userRecords]);
  const kellyShiftOptions = useMemo(
    () =>
      kellyPersonnelGroups
        .map((group) => group.shift)
        .filter((shift) => shift.trim().length > 0 && shift !== "Unassigned Shift"),
    [kellyPersonnelGroups],
  );
  const selectedKellyGroup = useMemo(
    () => kellyPersonnelGroups.find((group) => group.shift === kellyMultiAddDraft.shift),
    [kellyPersonnelGroups, kellyMultiAddDraft.shift],
  );
  const kellySlotCount = useMemo(() => {
    const kellyField = additionalFieldRecords.find((record) => record.id === "support-kelly-day");
    return Math.max(1, Math.floor(Number(kellyField?.rowsVisible ?? kellyField?.numberOfSlots ?? 2) || 2));
  }, [additionalFieldRecords]);
  const kellyOccurrencePreview = useMemo(() => {
    if (!kellyMultiAddDraft.startsOn) {
      return [];
    }
    const startDate = new Date(`${kellyMultiAddDraft.startsOn}T00:00:00`);
    if (Number.isNaN(startDate.getTime())) {
      return [];
    }
    const shiftEntry = shiftInformationEntries.find(
      (entry) =>
        entry.shiftType.trim() === kellyMultiAddDraft.shift.trim(),
    );
    const weekdays = parseRecurrenceWeekdays(shiftEntry);
    const previewCount = Math.max(1, Math.floor(kellyMultiAddDraft.repeatsEveryValue || 1));
    if (weekdays) {
      const found: string[] = [];
      const cursor = new Date(startDate);
      for (let guard = 0; found.length < previewCount && guard < 400; guard += 1) {
        if (weekdays.includes(cursor.getDay())) found.push(toDateKey(cursor));
        cursor.setDate(cursor.getDate() + 1);
      }
      return found;
    }
    const recurrenceDays = Math.max(1, getRecurrenceIntervalDays(shiftEntry));
    const stepDays = recurrenceDays;
    return Array.from({ length: previewCount }, (_, index) => {
      const nextDate = new Date(startDate);
      nextDate.setDate(startDate.getDate() + index * stepDays);
      return toDateKey(nextDate);
    });
  }, [
    kellyMultiAddDraft.repeatsEveryValue,
    kellyMultiAddDraft.shift,
    kellyMultiAddDraft.startsOn,
    shiftInformationEntries,
  ]);
  const addKellyRotation = () => {
    if (!kellyRotationDraft.personnel.trim() || !kellyRotationDraft.startsOn) {
      return;
    }
    const normalized: KellyRotationEntry = {
      personnel: kellyRotationDraft.personnel.trim(),
      repeatsEveryValue: Math.max(1, Math.floor(kellyRotationDraft.repeatsEveryValue || 1)),
      repeatsEveryUnit: kellyRotationDraft.repeatsEveryUnit,
      startsOn: kellyRotationDraft.startsOn,
    };
    setKellyRotations((previous) =>
      editingKellyRotationIndex === null
        ? [...previous.filter((entry) => entry.personnel.trim() !== normalized.personnel), normalized]
        : previous
            .map((entry, index) => (index === editingKellyRotationIndex ? normalized : entry))
            .filter(
              (entry, index) =>
                index === editingKellyRotationIndex || entry.personnel.trim() !== normalized.personnel,
            ),
    );
    setKellyRotationDraft({
      personnel: "",
      repeatsEveryValue: 14,
      repeatsEveryUnit: "Shifts",
      startsOn: "",
    });
    setEditingKellyRotationIndex(null);
    setAutoSaveTick((previous) => previous + 1);
    setStatusMessage("Auto-saved.");
  };
  const openKellyMultiAdd = () => {
    const defaultShift = kellyShiftOptions[0] ?? "";
    setKellyMultiAddError("");
    setKellyMultiAddDraft({
      shift: defaultShift,
      repeatsEveryValue: 14,
      repeatsEveryUnit: "Shifts",
      startsOn: "",
      occurrenceSlots: [],
    });
    setKellyMultiAddPendingConfirmation(null);
    setIsKellyMultiAddOpen(true);
  };
  const closeKellyMultiAdd = () => {
    setIsKellyMultiAddOpen(false);
    setKellyMultiAddError("");
    setKellyMultiAddPendingConfirmation(null);
  };
  const updateKellyMultiAddSlot = (rowIndex: number, slotIndex: number, value: string) => {
    setKellyMultiAddPendingConfirmation(null);
    setKellyMultiAddDraft((previous) => {
      const nextRows = previous.occurrenceSlots.map((row) => [...row]);
      if (!nextRows[rowIndex]) {
        nextRows[rowIndex] = Array.from({ length: kellySlotCount }, () => "");
      }
      nextRows[rowIndex]![slotIndex] = value;
      return { ...previous, occurrenceSlots: nextRows };
    });
  };
  const submitKellyMultiAdd = () => {
    if (!kellyMultiAddDraft.shift.trim()) {
      setKellyMultiAddError("Select a shift before creating rotation rules.");
      return;
    }
    if (!kellyMultiAddDraft.startsOn) {
      setKellyMultiAddError("Select a start date before creating rotation rules.");
      return;
    }
    const selectedEntries = kellyOccurrencePreview.flatMap((dateKey, rowIndex) =>
      (kellyMultiAddDraft.occurrenceSlots[rowIndex] ?? [])
        .map((name) => name.trim())
        .filter((name) => name.length > 0)
        .map((personnel) => ({
          personnel,
          repeatsEveryValue: Math.max(1, Math.floor(kellyMultiAddDraft.repeatsEveryValue || 1)),
          repeatsEveryUnit: kellyMultiAddDraft.repeatsEveryUnit,
          startsOn: dateKey,
        } satisfies KellyRotationEntry)),
    );
    const replacementMap = new Map<string, KellyRotationEntry>();
    selectedEntries.forEach((entry) => {
      replacementMap.set(entry.personnel, entry);
    });
    if (replacementMap.size === 0) {
      setKellyMultiAddError("Select at least one personnel slot.");
      return;
    }
    const entries = Array.from(replacementMap.values());
    const replacements = kellyRotations
      .map((entry) => entry.personnel.trim())
      .filter((personnel) => replacementMap.has(personnel));
    setKellyMultiAddPendingConfirmation({
      entries,
      replacements,
    });
    setKellyMultiAddError("");
  };
  const confirmKellyMultiAdd = () => {
    if (!kellyMultiAddPendingConfirmation) {
      return;
    }
    const replacementMap = new Map(
      kellyMultiAddPendingConfirmation.entries.map((entry) => [entry.personnel, entry]),
    );
    setKellyRotations((previous) => {
      const withoutReplaced = previous.filter(
        (entry) => !replacementMap.has(entry.personnel.trim()),
      );
      return [...withoutReplaced, ...kellyMultiAddPendingConfirmation.entries];
    });
    setAutoSaveTick((previous) => previous + 1);
    setStatusMessage("Kelly rotation rules updated.");
    closeKellyMultiAdd();
  };

  const detailCardOrder: DepartmentCollectionKey[] = [
    "stations",
    "apparatus",
  ];
  const schedulerSettingsCardOrder: DepartmentCollectionKey[] = [
    "tradesSetup",
    "shiftInformation",
    "additionalFields",
    "overtimeSetup",
    "personnelQualifications",
    "schedulerApparatus",
    "schedulerPersonnel",
    "kellyRotation",
  ];
  const detailCards = detailCardOrder
    .map((key) =>
      DEPARTMENT_COLLECTION_DEFINITIONS.find((definition) => definition.key === key),
    )
    .filter((definition): definition is DepartmentCollectionDefinition =>
      Boolean(definition),
    );
  const schedulerSettingsCards = schedulerSettingsCardOrder
    .filter((key) => {
      if (key === "kellyRotation") return kellyRotationEnabled;
      if (key === "overtimeSetup") return allowScheduledOvertime;
      return true;
    })
    .map((key) =>
      DEPARTMENT_COLLECTION_DEFINITIONS.find((definition) => definition.key === key),
    )
    .filter((definition): definition is DepartmentCollectionDefinition =>
      Boolean(definition),
    );
  const resourceCards = DEPARTMENT_COLLECTION_DEFINITIONS.filter(
    (definition) => definition.key === "mutualAidDepartments",
  );
  const personnelManagementCardOrder: DepartmentCollectionKey[] = ["personnel", "userType"];
  const personnelManagementCards = personnelManagementCardOrder
    .map((key) =>
      DEPARTMENT_COLLECTION_DEFINITIONS.find((definition) => definition.key === key),
    )
    .filter((definition): definition is DepartmentCollectionDefinition =>
      Boolean(definition),
    );
  const filteredUserRows = useMemo(() => {
    const query = userSearchQuery.trim().toLocaleLowerCase();
    const rows = userRecords.map((user, index) => ({ user, index }));
    if (!query) {
      return rows;
    }
    return rows.filter(({ user }) => {
      const fields = [user.name, user.username, user.userType]
        .map((value) => String(value ?? "").toLocaleLowerCase());
      return fields.some((value) => value.includes(query));
    });
  }, [userRecords, userSearchQuery]);
  const userTableDisplayWidths = useMemo(() => {
    const emails = userRecords.map((user) => (user.id && personnelDetailsByUserId[user.id]?.email) || "—");
    const phones = userRecords.map((user) => (user.id && formatPhone(personnelDetailsByUserId[user.id]?.phone)) || "—");
    return {
      name: userTableColumnWidths.name ?? fitUserTableColumnWidth(userRecords.map((user) => user.name), "Name", 44),
      username: userTableColumnWidths.username ?? fitUserTableColumnWidth(userRecords.map((user) => user.username), "Username", 44),
      userType: userTableColumnWidths.userType ?? fitUserTableColumnWidth(userRecords.map((user) => user.userType), "User Type", 44),
      email: fitUserTableColumnWidth(emails, "Email"),
      phone: fitUserTableColumnWidth(phones, "Mobile Phone"),
      actions: 214,
    };
  }, [personnelDetailsByUserId, userRecords, userTableColumnWidths]);
  const userTableTotalWidth = Object.values(userTableDisplayWidths).reduce((sum, width) => sum + width, 0);
  const sortedFilteredUserRows = useMemo(() => {
    const rows = [...filteredUserRows];
    rows.sort((left, right) => {
      const leftValue = String(left.user[userSortColumn] ?? "");
      const rightValue = String(right.user[userSortColumn] ?? "");
      const result = leftValue.localeCompare(rightValue, undefined, { sensitivity: "base" });
      return userSortDirection === "asc" ? result : -result;
    });
    return rows;
  }, [filteredUserRows, userSortColumn, userSortDirection]);
  const filteredPersonnelRows = useMemo(() => {
    const query = personnelSearchQuery.trim().toLocaleLowerCase();
    const rows = personnelRecords.map((personnel, index) => ({ personnel, index }));
    if (!query) {
      return rows;
    }
    return rows.filter(({ personnel }) => {
      const fields = [
        personnel.name,
        personnel.shift,
        personnel.apparatusAssignment,
        personnel.station,
        personnel.userType,
        personnel.qualifications.join(", "),
      ].map((value) => String(value ?? "").toLocaleLowerCase());
      return fields.some((value) => value.includes(query));
    });
  }, [personnelRecords, personnelSearchQuery]);
  const sortedFilteredPersonnelRows = useMemo(() => {
    const rows = [...filteredPersonnelRows];
    rows.sort((left, right) => {
      const leftValue =
        personnelSortColumn === "qualifications"
          ? left.personnel.qualifications.join(", ")
          : String(left.personnel[personnelSortColumn] ?? "");
      const rightValue =
        personnelSortColumn === "qualifications"
          ? right.personnel.qualifications.join(", ")
          : String(right.personnel[personnelSortColumn] ?? "");
      const result = leftValue.localeCompare(rightValue, undefined, { sensitivity: "base" });
      return personnelSortDirection === "asc" ? result : -result;
    });
    return rows;
  }, [filteredPersonnelRows, personnelSortColumn, personnelSortDirection]);
  const showDepartmentDetailsSection = mode === "departmentDetails";
  const showDepartmentProfileModule =
    showDepartmentDetailsSection && adminModuleId === "department-profile";
  const showDepartmentLogoModule =
    showDepartmentDetailsSection && adminModuleId === "department-logo-image";
  const showContactInfoModule =
    showDepartmentDetailsSection && adminModuleId === "contact-info";
  const showOperationalDetailsModule =
    showDepartmentDetailsSection && adminModuleId === "operational-details";
  const showIncidentsSetupModule =
    showDepartmentDetailsSection && adminModuleId === "incidents-setup";
  const showDepartmentResourcesModule =
    showDepartmentDetailsSection && adminModuleId === "department-resources";
  const showNerisConfigurationModule =
    showDepartmentDetailsSection && adminModuleId === "neris-configuration";
  const showFireRecoveryModule =
    showDepartmentDetailsSection && adminModuleId === "fire-recovery";
  const hideDepartmentHeaderSave =
    showDepartmentDetailsSection &&
    (adminModuleId === "neris-configuration" || adminModuleId === "fire-recovery");
  const showSchedulerSettingsSection = mode === "schedulerSettings";
  const showPersonnelManagementSection = mode === "personnelManagement";
  const pageTitle = showDepartmentDetailsSection
    ? "Admin Functions | Setup/Configuration"
    : showSchedulerSettingsSection
      ? "Admin Functions | Schedule Settings"
      : "Admin Functions | Personnel Management";
  const pageSubtitle = showDepartmentDetailsSection
    ? "Department setup and configuration values used throughout the system."
    : showSchedulerSettingsSection
      ? "Scheduler configuration and staffing control settings."
      : "Manage users and personnel access settings.";
  const saveButtonLabel = showSchedulerSettingsSection
    ? "Save Schedule Settings"
    : showPersonnelManagementSection
      ? "Save Personnel Management"
      : "Save setup";
  const showSaveButton = true;

  const isStationsEditor = activeCollectionEditor === "stations";
  const isApparatusEditor = activeCollectionEditor === "apparatus";
  const isSchedulerApparatusEditor = activeCollectionEditor === "schedulerApparatus";
  const isUsersEditor = activeCollectionEditor === "personnel";
  const loadPersonnelDetails = useCallback(async () => {
    try {
      const rows = await getPersonnel();
      setPersonnelDetailsByUserId(Object.fromEntries(rows.map((row) => [row.userId, row])));
    } catch {
      setPersonnelDetailsByUserId({});
    }
  }, []);
  useEffect(() => {
    if (isUsersEditor) void loadPersonnelDetails();
  }, [isUsersEditor, loadPersonnelDetails]);
  const detailsDraftFor = (user: DepartmentUserRecord): PersonnelDetailsDraft => {
    const saved = user.id ? personnelDetailsByUserId[user.id] : undefined;
    const names = saved && joinName(saved.firstName, saved.lastName).toLowerCase() === user.name.trim().replace(/\s+/g, " ").toLowerCase()
      ? { firstName: saved.firstName, lastName: saved.lastName }
      : splitFullName(user.name);
    return {
      ...EMPTY_PERSONNEL_DETAILS,
      ...names,
      personnelId: saved?.personnelId ?? "",
      email: saved?.email ?? "",
      phone: formatPhone(saved?.phone),
      emsLevel: saved?.emsLevel ?? "",
      emsLicenseNumber: saved?.emsLicenseNumber ?? "",
      emsLicenseExpiresOn: saved?.emsLicenseExpiresOn ?? "",
    };
  };
  const isSchedulerPersonnelEditor = activeCollectionEditor === "schedulerPersonnel";
  const personnelEditOriginal =
    isSchedulerPersonnelEditor && !isMultiEditMode && editingIndex !== null && editingIndex >= 0
      ? personnelRecords[editingIndex]
      : undefined;
  const personnelAssignmentChanged = Boolean(
    personnelEditOriginal &&
      (personnelEditOriginal.shift !== personnelDraft.shift ||
        personnelEditOriginal.station !== personnelDraft.station ||
        personnelEditOriginal.apparatusAssignment !== personnelDraft.apparatusAssignment ||
        (personnelEditOriginal.seatRole ?? "") !== (personnelDraft.seatRole ?? "")),
  );
  const isShiftEditor = activeCollectionEditor === "shiftInformation";
  const isAdditionalFieldsEditor = activeCollectionEditor === "additionalFields";
  const isOvertimeSetupEditor = activeCollectionEditor === "overtimeSetup";
  const isTradesSetupEditor = activeCollectionEditor === "tradesSetup";
  const isQualificationsEditor = activeCollectionEditor === "personnelQualifications";
  const isKellyRotationEditor = activeCollectionEditor === "kellyRotation";
  const isUserTypeEditor = activeCollectionEditor === "userType";
  const isMutualAidEditor = activeCollectionEditor === "mutualAidDepartments";

  const handleUserSort = (column: UserSortColumn) => {
    if (column === userSortColumn) {
      setUserSortDirection((previous) => (previous === "asc" ? "desc" : "asc"));
      return;
    }
    setUserSortColumn(column);
    setUserSortDirection("asc");
  };
  const handlePersonnelSort = (column: PersonnelSortColumn) => {
    if (column === personnelSortColumn) {
      setPersonnelSortDirection((previous) => (previous === "asc" ? "desc" : "asc"));
      return;
    }
    setPersonnelSortColumn(column);
    setPersonnelSortDirection("asc");
  };

  useEffect(() => {
    if (multiAddDefaultUserType.trim()) {
      return;
    }
    const fallback = userTypeValues.find((value) => value.trim().length > 0) ?? "User";
    setMultiAddDefaultUserType(fallback);
  }, [multiAddDefaultUserType, userTypeValues]);
  useEffect(() => {
    setKellyMultiAddDraft((previous) => {
      if (previous.occurrenceSlots.length === kellyOccurrencePreview.length &&
        previous.occurrenceSlots.every((row) => row.length === kellySlotCount)
      ) {
        return previous;
      }
      const nextRows = Array.from({ length: kellyOccurrencePreview.length }, (_, rowIndex) =>
        Array.from({ length: kellySlotCount }, (_, slotIndex) =>
          previous.occurrenceSlots[rowIndex]?.[slotIndex] ?? "",
        ),
      );
      return { ...previous, occurrenceSlots: nextRows };
    });
  }, [kellyOccurrencePreview.length, kellySlotCount]);

  const multiAddPreview = useMemo(() => {
    const existingUsernames = new Set(
      userRecords.map((record) => record.username.trim().toLowerCase()).filter(Boolean),
    );
    const generatedCounts = new Map<string, number>();

    const generated = multiAddRows.map((row, index) => {
      const first = row.firstName.trim();
      const last = row.lastName.trim();
      const fullName = [first, last].filter(Boolean).join(" ").trim();
      const generatedUsername = applyNameTemplate(multiAddUsernameTemplate, first, last)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      const generatedPassword = applyNameTemplate(multiAddPasswordTemplate, first, last).trim();
      const userType = row.userType.trim() || multiAddDefaultUserType.trim() || "User";
      if (generatedUsername) {
        generatedCounts.set(generatedUsername, (generatedCounts.get(generatedUsername) ?? 0) + 1);
      }
      return {
        index,
        first,
        last,
        fullName,
        username: generatedUsername,
        password: generatedPassword,
        userType,
      };
    });

    return generated.map((entry) => {
      const issues: string[] = [];
      if (!entry.first || !entry.last) {
        issues.push("First and Last Name are required.");
      }
      if (!entry.username) {
        issues.push("Generated username is empty.");
      }
      if (!entry.password) {
        issues.push("Generated password is empty.");
      }
      if (entry.username && existingUsernames.has(entry.username)) {
        issues.push("Username already exists.");
      }
      if ((generatedCounts.get(entry.username) ?? 0) > 1) {
        issues.push("Username collides with another row in this batch.");
      }
      return {
        ...entry,
        error: issues.join(" "),
      };
    });
  }, [
    multiAddRows,
    multiAddUsernameTemplate,
    multiAddPasswordTemplate,
    multiAddDefaultUserType,
    userRecords,
  ]);

  const loadMutualAidDirectoryOptions = useCallback(async (statusLabel: string) => {
    setMutualAidNerisStatus(statusLabel);
    try {
      const response = await fetch("/api/neris/entities");
      const json = (await response.json()) as {
        ok?: boolean;
        neris?: { entities?: Array<{ nerisId?: string; name?: string; state?: string }> };
      };
      if (!response.ok || !json.ok) {
        setMutualAidNerisStatus("Could not load NERIS directory. Using fallback list.");
        return;
      }
      const raw = Array.isArray(json.neris?.entities) ? json.neris!.entities! : [];
      const options: DepartmentNerisEntityOption[] = raw
        .map((entry): DepartmentNerisEntityOption | null => {
          const id = String(entry.nerisId ?? "").trim();
          const name = String(entry.name ?? "").trim();
          const state =
            String(entry.state ?? "")
              .trim()
              .toUpperCase()
              .slice(0, 2) || "Unknown";
          if (!/^(FD|FM)\d{8}$/.test(id)) {
            return null;
          }
          return { id, name: name.length > 0 ? name : id, state };
        })
        .filter((entry): entry is DepartmentNerisEntityOption => entry !== null);
      if (options.length > 0) {
        setMutualAidOptions(options);
        setMutualAidNerisStatus(`Loaded ${options.length} departments from NERIS.`);
      } else {
        setMutualAidNerisStatus("Directory empty; using fallback list.");
      }
    } catch {
      setMutualAidNerisStatus("Network error loading directory.");
    }
  }, []);

  useEffect(() => {
    void loadMutualAidDirectoryOptions("Loading NERIS directory…");
  }, [loadMutualAidDirectoryOptions]);

  useEffect(() => {
    let isMounted = true;
    const loadFromApi = async () => {
      try {
        const response = await fetch("/api/department-details");
        if (!response.ok || !isMounted) return;
        const json = (await response.json()) as { ok?: boolean; data?: Record<string, unknown> };
        if (!json?.ok || !json?.data || !isMounted) return;
        if (typeof window !== "undefined") {
          window.localStorage.setItem(DEPARTMENT_DETAILS_STORAGE_KEY, JSON.stringify(json.data));
        }
        const d = normalizeDepartmentDraft(json.data);
        setDepartmentName(String(d.departmentName ?? ""));
        setDepartmentStreet(String(d.departmentStreet ?? ""));
        setDepartmentCity(String(d.departmentCity ?? ""));
        setDepartmentState(String(d.departmentState ?? ""));
        setDepartmentZipCode(String(d.departmentZipCode ?? ""));
        setDepartmentTimeZone(String(d.departmentTimeZone ?? ""));
        setMainContactName(String(d.mainContactName ?? ""));
        setMainContactPhone(String(d.mainContactPhone ?? ""));
        setSecondaryContactName(String(d.secondaryContactName ?? ""));
        setSecondaryContactPhone(String(d.secondaryContactPhone ?? ""));
        setDepartmentLogoFileName(String(d.departmentLogoFileName ?? "No file selected"));
        const apiUiPreferencesByUser =
          d.uiPreferencesByUser && typeof d.uiPreferencesByUser === "object"
            ? (d.uiPreferencesByUser as Record<string, Record<string, unknown>>)
            : {};
        setUiPreferencesByUser(apiUiPreferencesByUser);
        const apiUserUiPreferences =
          apiUiPreferencesByUser[uiPreferenceUserKey] ??
          apiUiPreferencesByUser[USER_UI_PREFERENCES_FALLBACK_KEY] ??
          {};
        setApparatusFieldWidths(
          normalizeApparatusFieldWidths(apiUserUiPreferences.apparatusFieldWidths),
        );
        setApparatusFieldOrder(
          normalizeApparatusFieldOrder(apiUserUiPreferences.apparatusFieldOrder),
        );
        setSchedulerApparatusFieldWidths(
          normalizeSchedulerApparatusFieldWidths(
            apiUserUiPreferences.schedulerApparatusFieldWidths,
          ),
        );
        setSchedulerPersonnelFieldWidths(
          normalizeSchedulerPersonnelFieldWidths(
            apiUserUiPreferences.schedulerPersonnelFieldWidths,
          ),
        );
        setUserTableColumnWidths(
          normalizeUserTableColumnWidths(
            apiUserUiPreferences.userTableColumnWidthsV2,
          ),
        );
        setStationRecords(
          Array.isArray(d.stationRecords) ? (d.stationRecords as DepartmentStationRecord[]) : [],
        );
        setApparatusRecords(
          Array.isArray(d.masterApparatusRecords)
            ? (d.masterApparatusRecords as DepartmentApparatusRecord[])
            : [],
        );
        setSchedulerApparatusRecords(
          Array.isArray(d.schedulerApparatusRecords)
            ? (d.schedulerApparatusRecords as SchedulerApparatusRecord[])
            : [],
        );
        setShiftInformationEntries(
          Array.isArray(d.shiftInformationEntries)
            ? (d.shiftInformationEntries as ShiftInformationEntry[])
            : [],
        );
        // Prefer /api/users for Department Access (Wave 3); fallback to payload userRecords for older data.
        const usersRes = await fetch("/api/users");
        if (usersRes.ok && isMounted) {
          const usersJson = (await usersRes.json()) as { ok?: boolean; users?: { id: string; username: string; userType: string; name?: string }[] };
          const savedPersonnel = Array.isArray(d.schedulerPersonnelRecords)
            ? (d.schedulerPersonnelRecords as DepartmentPersonnelRecord[])
            : [];
          if (usersJson?.ok && Array.isArray(usersJson.users)) {
            const loadedUsers = usersJson.users.map((u) => ({
              id: u.id,
              name: String(u.name ?? u.username ?? "").trim(),
              userType: String(u.userType ?? "User").trim(),
              username: String(u.username ?? "").trim(),
              password: "",
            }));
            setUserRecords(loadedUsers);
            setPersonnelRecords(mergeSchedulerPersonnelWithUsers(loadedUsers, savedPersonnel));
          } else {
            setUserRecords(
              Array.isArray(d.userRecords)
                ? (d.userRecords as Record<string, unknown>[])
                    .map((entry) => ({
                      id: typeof entry.id === "string" ? entry.id : undefined,
                      name: String(entry.name ?? "").trim(),
                      userType: String(entry.userType ?? "").trim(),
                      username: String(entry.username ?? "").trim(),
                      password: String(entry.password ?? ""),
                    }))
                    .filter((entry) => entry.name.length > 0)
                : [],
            );
            setPersonnelRecords(savedPersonnel);
          }
        } else if (isMounted) {
          setUserRecords(
            Array.isArray(d.userRecords)
              ? (d.userRecords as Record<string, unknown>[])
                  .map((entry) => ({
                    id: typeof entry.id === "string" ? entry.id : undefined,
                    name: String(entry.name ?? "").trim(),
                    userType: String(entry.userType ?? "").trim(),
                    username: String(entry.username ?? "").trim(),
                    password: String(entry.password ?? ""),
                  }))
                  .filter((entry) => entry.name.length > 0)
              : [],
          );
          setPersonnelRecords(
            Array.isArray(d.schedulerPersonnelRecords)
              ? (d.schedulerPersonnelRecords as DepartmentPersonnelRecord[])
              : [],
          );
        }
        setSchedulerEnabled(Boolean(d.schedulerEnabled ?? false));
        setStandardOvertimeSlot(
          Math.max(1, Math.floor(Number(d.standardOvertimeSlot ?? 24) || 24)),
        );
        setAllowScheduledOvertime(d.allowScheduledOvertime === false ? false : true);
        setSegmentSummaryTarget(d.segmentSummaryTarget === "trades" ? "trades" : "info");
        setOvertimeSummaryTarget(d.overtimeSummaryTarget === "trades" ? "trades" : "info");
        setTradeAdminApproval(d.tradeAdminApproval === true);
        setTradePaybackRequired(d.tradePaybackRequired === true);
        setTradeCancelApproval(d.tradeCancelApproval !== false);
        setTradeKellyDayAllowed(d.tradeKellyDayAllowed === true);
        setAllowPartialShift(d.allowPartialShift === true);
        setScheduleSelfScheduleAllowed(d.scheduleSelfScheduleAllowed !== false);
        setScheduleDefaultCalendarView(parseDefaultCalendarView(d.scheduleDefaultCalendarView));
        const savedKellyRotationEnabled = kellyRotationEnabledFromDraft(d.kellyRotationEnabled);
        setKellyRotationEnabled(savedKellyRotationEnabled);
        setAdditionalFieldRecords(
          hideKellyDayWhenRotationOff(
            normalizeAdditionalFields(d.additionalFields),
            savedKellyRotationEnabled,
          ),
        );
        setPersonnelQualifications(
          Array.isArray(d.personnelQualifications) ? (d.personnelQualifications as string[]) : [],
        );
        setPersonnelQualificationColors(parseQualificationColorMap(d.personnelQualificationColors));
        setPersonnelQualificationOverrides(parseQualificationOverrides(d.personnelQualificationOverrides));
        setUserTypeValues(
          Array.isArray(d.userTypeValues) && (d.userTypeValues as string[]).length > 0
            ? (d.userTypeValues as string[])
            : [...DEFAULT_USER_TYPE_VALUES],
        );
        setMutualAidDepartmentSelections(parseMutualAidSelectionsFromDraft(d));
        setIncidentsSetup(normalizeIncidentsSetupConfig(d.incidentsSetup));
        setPersonAffiliationOptions(normalizePersonAffiliationOptions(d.personAffiliationOptions));
        setKellyRotations(
          Array.isArray(d.kellyRotations) ? (d.kellyRotations as KellyRotationEntry[]) : [],
        );
      } catch {
        // Keep localStorage initial values.
      }
    };
    void loadFromApi();
    return () => {
      isMounted = false;
    };
  }, [uiPreferenceUserKey]);

  const handleLogoSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setDepartmentLogoFileName(file?.name ?? "No file selected");
    if (!file) {
      return;
    }
    if (file.size > 500 * 1024) {
      window.alert("The department logo must be 500 KB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof window === "undefined") {
        return;
      }
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      window.localStorage.setItem(DEPARTMENT_LOGO_DATA_URL_STORAGE_KEY, dataUrl);
      window.dispatchEvent(new Event("department-logo-updated"));
      void patchSharedDepartmentSettings({ logoDataUrl: dataUrl }).catch((error: unknown) => {
        window.alert(error instanceof Error ? error.message : "The department logo was not saved.");
      });
    };
    reader.readAsDataURL(file);
  };

  const resetEditorSelection = () => {
    setIsMultiEditMode(false);
    setSelectedSingleIndex(null);
    setSelectedMultiIndices([]);
    setIsEntryFormOpen(false);
    setEditingIndex(null);
  };

  const openCollectionEditor = (collectionKey: DepartmentCollectionKey) => {
    setActiveCollectionEditor(collectionKey);
    resetEditorSelection();
    setIsMultiAddOpen(false);
    setIsKellyMultiAddOpen(false);
    setKellyMultiAddError("");
    setMultiAddError("");
    setMultiAddSuccess("");
    setUserSearchQuery("");
    setPersonnelSearchQuery("");
    if (
      collectionKey === "apparatus" ||
      collectionKey === "personnel" ||
      collectionKey === "schedulerPersonnel" ||
      collectionKey === "schedulerApparatus"
    ) {
      setIsMultiEditMode(false);
    }
    if (collectionKey === "userType") {
      setUserTypeDraft("");
    }
    if (collectionKey === "personnelQualifications") {
      setQualificationDraft("");
      setEditingQualificationIndex(null);
    }
    if (collectionKey === "kellyRotation") {
      setEditingKellyRotationIndex(null);
      setKellyRotationDraft({
        personnel: "",
        repeatsEveryValue: 14,
        repeatsEveryUnit: "Shifts",
        startsOn: "",
      });
    }
    if (collectionKey === "additionalFields") {
      setEditingAdditionalFieldIndex(null);
      setAdditionalFieldDraft({
        id: "",
        fieldName: "",
        numberOfSlots: DEFAULT_MAXIMUM_ADDITIONAL_ROWS,
        rowsVisible: 1,
        maximumRows: DEFAULT_MAXIMUM_ADDITIONAL_ROWS,
        valueMode: "personnel",
        personnelOverride: true,
        segmentedModeEnabled: false,
        hidden: false,
        segmentDisplayIn: "none",
      });
    }
  };

  // Schedule Settings and Personnel Management show their editors inline next to a side bar.
  const showPersonnelAccess = showPersonnelManagementSection && showAccessPanel;
  const inlineEditorCards = showSchedulerSettingsSection
    ? schedulerEnabled
      ? schedulerSettingsCards
      : []
    : showPersonnelManagementSection && !showPersonnelAccess
      ? personnelManagementCards
      : [];
  const firstInlineEditorKey = inlineEditorCards[0]?.key ?? null;
  const inlineEditorOpen = inlineEditorCards.some(
    (definition) => definition.key === activeCollectionEditor,
  );
  useEffect(() => {
    if (!firstInlineEditorKey || inlineEditorOpen) return;
    setActiveCollectionEditor(firstInlineEditorKey);
  }, [firstInlineEditorKey, inlineEditorOpen]);
  const showSchedulerEditorInline = schedulerEditorHost !== null && inlineEditorOpen;
  const renderCollectionEditorShell = (editor: ReactNode) =>
    inlineEditorOpen ? (
      schedulerEditorHost ? createPortal(editor, schedulerEditorHost) : null
    ) : (
      <div className="department-editor-backdrop" role="dialog" aria-modal="true">
        {editor}
      </div>
    );

  const closeCollectionEditor = () => {
    setActiveCollectionEditor(null);
    resetEditorSelection();
    setIsMultiAddOpen(false);
    setIsKellyMultiAddOpen(false);
    setKellyMultiAddError("");
    setResetPasswordTargetIndex(null);
    setResetPasswordValue("");
    setResetPasswordConfirmValue("");
    setIsResettingPassword(false);
    setResetPasswordError("");
    setResetPasswordSuccess("");
  };

  const setSelectionFromMultiSelect = (event: ChangeEvent<HTMLSelectElement>) => {
    setSelectedMultiIndices(
      Array.from(event.target.selectedOptions)
        .map((option) => Number.parseInt(option.value, 10))
        .filter((value) => Number.isFinite(value)),
    );
  };

  const openAddForm = () => {
    setEditingIndex(null);
    if (isStationsEditor) {
      setStationDraft({
        name: "",
        address: "",
        city: departmentCity || "",
        state: departmentState || "",
        phone: "",
        mobilePhone: "",
      });
    }
    if (isApparatusEditor) {
      setApparatusDraft({
        unitId: "",
        commonName: "",
        unitType: "",
        make: "",
        model: "",
        year: "",
      });
    }
    if (isSchedulerApparatusEditor) {
      setSchedulerApparatusDraft(EMPTY_SCHEDULER_APPARATUS_DRAFT);
    }
    if (isUsersEditor) {
      setUserDraft({
        name: "",
        userType: "",
        username: "",
        password: "",
      });
      setUserDetailsDraft(EMPTY_PERSONNEL_DETAILS);
    }
    if (isSchedulerPersonnelEditor) {
      setPersonnelDraft({
        name: "",
        shift: "",
        apparatusAssignment: "",
        station: "",
        userType: "",
        qualifications: [],
      });
      setPersonnelBulkDraft({
        shift: "",
        apparatusAssignment: "",
        station: "",
        userType: "",
        qualifications: [],
      });
    }
    setIsEntryFormOpen(true);
  };

  const openEditForm = (clickedIndex?: number) => {
    if (!isMultiEditMode) {
      const index = clickedIndex ?? selectedSingleIndex;
      if (index === null) {
        return;
      }
      setSelectedSingleIndex(index);
      setEditingIndex(index);
      if (isStationsEditor && stationRecords[index]) {
        setStationDraft(stationRecords[index]!);
      }
      if (isApparatusEditor && apparatusRecords[index]) {
        setApparatusDraft(apparatusRecords[index]!);
      }
      if (isSchedulerApparatusEditor && schedulerApparatusRecords[index]) {
        const entry = schedulerApparatusRecords[index]!;
        setSchedulerApparatusDraft({
          ...EMPTY_SCHEDULER_APPARATUS_DRAFT,
          ...entry,
          scheduleLabelIcon: parseScheduleRowIcon(entry.scheduleLabelIcon),
          scheduleLabelColor: parseScheduleRowColor(entry.scheduleLabelColor),
        });
        return;
      }
      if (isUsersEditor && userRecords[index]) {
        const user = userRecords[index]!;
        setUserDraft(user);
        setUserDetailsDraft(detailsDraftFor(user));
      }
      if (isSchedulerPersonnelEditor && personnelRecords[index]) {
        setPersonnelDraft(personnelRecords[index]!);
        setPersonnelEffectiveDate(toDateKey(new Date()));
      }
      setIsEntryFormOpen(true);
      return;
    }

    if (selectedMultiIndices.length === 0) {
      return;
    }
    setEditingIndex(-1);
    if (isStationsEditor) {
      setStationDraft({
        name: "",
        address: "",
        city: "",
        state: "",
        phone: "",
        mobilePhone: "",
      });
    }
    if (isApparatusEditor) {
      setApparatusDraft({
        unitId: "",
        commonName: "",
        unitType: "",
        make: "",
        model: "",
        year: "",
      });
    }
    if (isSchedulerApparatusEditor) {
      setSchedulerApparatusDraft(EMPTY_SCHEDULER_APPARATUS_DRAFT);
    }
    if (isSchedulerPersonnelEditor) {
      setPersonnelBulkDraft({
        shift: "",
        apparatusAssignment: "",
        station: "",
        userType: "",
        qualifications: [],
      });
    }
    setIsEntryFormOpen(true);
  };

  const saveStationForm = () => {
    if (!isMultiEditMode) {
      if (!stationDraft.name.trim()) {
        return;
      }
      const normalized = { ...stationDraft, name: stationDraft.name.trim() };
      setStationRecords((previous) =>
        editingIndex === null
          ? [...previous, normalized]
          : previous.map((entry, index) => (index === editingIndex ? normalized : entry)),
      );
    } else {
      setStationRecords((previous) =>
        previous.map((entry, index) => {
          if (!selectedMultiIndices.includes(index)) {
            return entry;
          }
          return {
            ...entry,
            address: stationDraft.address || entry.address,
            city: stationDraft.city || entry.city,
            state: stationDraft.state || entry.state,
            phone: stationDraft.phone || entry.phone,
            mobilePhone: stationDraft.mobilePhone || entry.mobilePhone,
          };
        }),
      );
    }
    setIsEntryFormOpen(false);
    setAutoSaveTick((previous) => previous + 1);
    setStatusMessage("Auto-saved.");
  };

  const saveApparatusForm = () => {
    if (!apparatusDraft.unitId.trim() || !apparatusDraft.commonName.trim() || !apparatusDraft.unitType.trim()) {
      return;
    }
    const normalized = {
      ...apparatusDraft,
      unitId: apparatusDraft.unitId.trim(),
      commonName: apparatusDraft.commonName.trim(),
      unitType: apparatusDraft.unitType.trim(),
      make: apparatusDraft.make.trim(),
      model: apparatusDraft.model.trim(),
      year: apparatusDraft.year.trim(),
    };
    setApparatusRecords((previous) =>
      editingIndex === null
        ? [...previous, normalized]
        : previous.map((entry, index) => (index === editingIndex ? normalized : entry)),
    );
    setIsEntryFormOpen(false);
    setAutoSaveTick((previous) => previous + 1);
    setStatusMessage("Auto-saved.");
  };

  const normalizeSchedulerStationGrouping = (
    records: SchedulerApparatusRecord[],
  ): SchedulerApparatusRecord[] => {
    const groups = new Map<string, SchedulerApparatusRecord[]>();
    const stationOrder: string[] = [];
    records.forEach((entry) => {
      const key = entry.station.trim().toLocaleLowerCase();
      if (!groups.has(key)) {
        groups.set(key, []);
        stationOrder.push(key);
      }
      groups.get(key)!.push(entry);
    });
    return stationOrder.flatMap((key) => groups.get(key) ?? []);
  };

  const saveSchedulerApparatusForm = () => {
    if (!schedulerApparatusDraft.apparatus.trim()) {
      return;
    }
    const minimumPersonnel = Number.isFinite(schedulerApparatusDraft.minimumPersonnel)
      ? Math.max(0, Math.floor(schedulerApparatusDraft.minimumPersonnel))
      : 0;
    const maximumPersonnel = Number.isFinite(schedulerApparatusDraft.maximumPersonnel)
      ? Math.max(1, Math.floor(schedulerApparatusDraft.maximumPersonnel))
      : 1;
    if (maximumPersonnel < minimumPersonnel) {
      setStatusMessage("Max Personnel must be greater than or equal to Min Personnel.");
      return;
    }
    const personnelRequirements = filledSeatRequirements(
      schedulerApparatusDraft.personnelRequirements,
      minimumPersonnel,
    );
    if (!personnelRequirements) {
      setStatusMessage("Choose a qualification for each seat. One qualification is used for every seat.");
      return;
    }
    const normalized: SchedulerApparatusRecord = {
      apparatus: schedulerApparatusDraft.apparatus.trim(),
      minimumPersonnel,
      maximumPersonnel,
      personnelRequirements,
      station: schedulerApparatusDraft.station.trim(),
      scheduleLabelIcon: parseScheduleRowIcon(schedulerApparatusDraft.scheduleLabelIcon),
      scheduleLabelColor: parseScheduleRowColor(schedulerApparatusDraft.scheduleLabelColor),
    };
    setSchedulerApparatusRecords((previous) => {
      const next =
        editingIndex === null
          ? [...previous, normalized]
          : previous.map((entry, index) => (index === editingIndex ? normalized : entry));
      return normalizeSchedulerStationGrouping(next);
    });
    setEditingIndex(null);
    setSelectedSingleIndex(null);
    setSchedulerApparatusDraft(EMPTY_SCHEDULER_APPARATUS_DRAFT);
    setIsEntryFormOpen(false);
    setAutoSaveTick((previous) => previous + 1);
    setStatusMessage("Auto-saved.");
  };

  const deleteSchedulerApparatusFormEntry = () => {
    if (editingIndex === null || editingIndex < 0) {
      return;
    }
    setSchedulerApparatusRecords((previous) =>
      previous.filter((_, index) => index !== editingIndex),
    );
    setIsEntryFormOpen(false);
    setEditingIndex(null);
    setSelectedSingleIndex(null);
    setAutoSaveTick((previous) => previous + 1);
    setStatusMessage("Scheduler apparatus entry deleted.");
  };

  const importSchedulerApparatusFromDepartment = () => {
    setSchedulerApparatusRecords((previous) => {
      const existing = new Set(
        previous.map((entry) => entry.apparatus.trim().toLocaleLowerCase()).filter(Boolean),
      );
      const imported = apparatusRecords
        .map((entry) => entry.commonName.trim())
        .filter((name) => name.length > 0 && !existing.has(name.toLocaleLowerCase()))
        .map((name) => ({
          ...EMPTY_SCHEDULER_APPARATUS_DRAFT,
          apparatus: name,
        }));
      return normalizeSchedulerStationGrouping([...previous, ...imported]);
    });
    setIsImportApparatusModalOpen(false);
    setAutoSaveTick((previous) => previous + 1);
    setStatusMessage("Imported apparatus into Schedule Settings.");
  };

  const handleSchedulerApparatusDrop = (targetIndex: number) => {
    setSchedulerApparatusRecords((previous) => {
      const fromIndex = dragSchedulerApparatusIndex;
      if (fromIndex === null || fromIndex < 0 || fromIndex >= previous.length) {
        return previous;
      }
      if (targetIndex < 0 || targetIndex >= previous.length) {
        return previous;
      }
      const fromStation = previous[fromIndex]?.station.trim().toLocaleLowerCase() ?? "";
      const targetStation = previous[targetIndex]?.station.trim().toLocaleLowerCase() ?? "";
      const next = [...previous];

      if (fromStation && fromStation === targetStation) {
        const [moved] = next.splice(fromIndex, 1);
        next.splice(targetIndex, 0, moved!);
        return next;
      }

      const sourceIndexes = next
        .map((entry, index) => ({ entry, index }))
        .filter(({ entry }) => entry.station.trim().toLocaleLowerCase() === fromStation)
        .map(({ index }) => index);

      if (sourceIndexes.length === 0) {
        return previous;
      }

      const movedGroup = sourceIndexes.map((index) => next[index]!);
      const remaining = next.filter((_, index) => !sourceIndexes.includes(index));
      const insertIndex = remaining.findIndex(
        (entry) => entry.station.trim().toLocaleLowerCase() === targetStation,
      );
      const safeInsertIndex = insertIndex < 0 ? remaining.length : insertIndex;
      remaining.splice(safeInsertIndex, 0, ...movedGroup);
      return remaining;
    });
    setDragSchedulerApparatusIndex(null);
    setAutoSaveTick((previous) => previous + 1);
    setStatusMessage("Scheduler apparatus order updated.");
  };

  const saveUserForm = async () => {
    const normalizedName = userDraft.name.trim();
    const normalizedUsername = userDraft.username.trim().toLowerCase();
    if (!normalizedName || !userDetailsDraft.firstName.trim()) {
      setUserFormError("First name is required.");
      return;
    }
    const detailsProblem = personnelDetailsProblem(userDetailsDraft);
    if (detailsProblem) {
      setUserFormError(detailsProblem);
      return;
    }
    const isNewUser = editingIndex === null;
    if (!normalizedUsername || (isNewUser && !userDraft.password.trim())) {
      setUserFormError("Users require username and password.");
      return;
    }
    if (isNewUser) {
      const passwordError = validatePasswordPolicyClient(userDraft.password);
      if (passwordError) {
        setUserFormError(passwordError);
        return;
      }
    } else if (userDraft.password.trim()) {
      const passwordError = validatePasswordPolicyClient(userDraft.password);
      if (passwordError) {
        setUserFormError(passwordError);
        return;
      }
    }
    const duplicateUsernameIndex = userRecords.findIndex(
      (entry, index) =>
        index !== editingIndex &&
        entry.username.trim().toLowerCase() === normalizedUsername,
    );
    if (duplicateUsernameIndex >= 0) {
      setUserFormError("Username already exists. Choose a different username.");
      return;
    }
    const previousName = editingIndex !== null ? userRecords[editingIndex]?.name.trim() ?? "" : "";
    const userId = editingIndex !== null ? userRecords[editingIndex]?.id : undefined;
    let savedUserId: string | undefined;
    try {
      if (isNewUser) {
        const res = await fetch("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: normalizedName,
            username: normalizedUsername,
            password: userDraft.password.trim(),
            userType: userDraft.userType || "User",
          }),
        });
        const json = (await res.json()) as {
          ok?: boolean;
          user?: { id: string; username: string; userType: string; name?: string };
          message?: string;
        };
        if (!res.ok) {
          setUserFormError(json?.message ?? "Failed to create user.");
          return;
        }
        const created = json.user!;
        savedUserId = created.id;
        const nextUserRecords = [
          ...userRecords,
          {
            id: created.id,
            name: String(created.name ?? normalizedName),
            userType: created.userType,
            username: created.username,
            password: "",
          },
        ];
        setUserRecords(nextUserRecords);
        setPersonnelRecords((prev) => {
          const byName = new Map(
            prev
              .map((entry) => [entry.name.trim().toLocaleLowerCase(), entry] as const)
              .filter(([name]) => name.length > 0),
          );
          return nextUserRecords
            .map((user) => {
              const userName = user.name.trim();
              const existing = byName.get(userName.toLocaleLowerCase());
              if (existing) {
                const matched = nextUserRecords.find(
                  (u) => u.name.trim().localeCompare(userName, undefined, { sensitivity: "base" }) === 0,
                );
                return { ...existing, name: userName, userType: matched?.userType ?? existing.userType };
              }
              const matched = nextUserRecords.find(
                (r) => r.name.trim().localeCompare(userName, undefined, { sensitivity: "base" }) === 0,
              );
              return {
                name: userName,
                shift: "",
                apparatusAssignment: "",
                station: "",
                userType: matched?.userType ?? "",
                qualifications: [],
              } satisfies DepartmentPersonnelRecord;
            })
            .filter((entry) => entry.name.length > 0);
        });
      } else {
        let targetId = userId;
        if (!targetId) {
          const listRes = await fetch("/api/users");
          const listJson = (await listRes.json()) as { ok?: boolean; users?: { id: string; username: string }[] };
          if (listJson?.ok && Array.isArray(listJson.users)) {
            const found = listJson.users.find(
              (u) => u.username.toLowerCase() === userRecords[editingIndex!]?.username?.toLowerCase(),
            );
            targetId = found?.id;
          }
        }
        if (!targetId) {
          setUserFormError("Could not find user to update. Refresh the page and try again.");
          return;
        }
        const res = await fetch(`/api/users/${targetId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: normalizedName,
            username: normalizedUsername,
            ...(userDraft.password.trim() ? { password: userDraft.password.trim() } : {}),
            userType: userDraft.userType || "User",
          }),
        });
        const json = (await res.json()) as {
          ok?: boolean;
          user?: { id: string; username: string; userType: string; name?: string };
          message?: string;
        };
        if (!res.ok) {
          setUserFormError(json?.message ?? "Failed to update user.");
          return;
        }
        const updated = json.user!;
        savedUserId = updated.id;
        const nextUserRecords = userRecords.map((entry, index) =>
          index === editingIndex
            ? {
                id: updated.id,
                name: String(updated.name ?? normalizedName),
                userType: updated.userType,
                username: updated.username,
                password: "",
              }
            : entry,
        );
        setUserRecords(nextUserRecords);
        const isRename =
          Boolean(previousName) &&
          Boolean(normalizedName) &&
          previousName.localeCompare(normalizedName, undefined, { sensitivity: "base" }) !== 0;
        setPersonnelRecords((prev) => {
          const carried = isRename
            ? prev.map((entry) => (entry.name.trim() === previousName ? { ...entry, name: normalizedName } : entry))
            : prev;
          const byName = new Map(
            carried
              .map((entry) => [entry.name.trim().toLocaleLowerCase(), entry] as const)
              .filter(([name]) => name.length > 0),
          );
          return nextUserRecords
            .map((user) => {
              const userName = user.name.trim();
              const existing = byName.get(userName.toLocaleLowerCase());
              if (existing) {
                const matched = nextUserRecords.find(
                  (u) => u.name.trim().localeCompare(userName, undefined, { sensitivity: "base" }) === 0,
                );
                return { ...existing, name: userName, userType: matched?.userType ?? existing.userType };
              }
              const matched = nextUserRecords.find(
                (r) => r.name.trim().localeCompare(userName, undefined, { sensitivity: "base" }) === 0,
              );
              return {
                name: userName,
                shift: "",
                apparatusAssignment: "",
                station: "",
                userType: matched?.userType ?? "",
                qualifications: [],
              } satisfies DepartmentPersonnelRecord;
            })
            .filter((entry) => entry.name.length > 0);
        });
        if (isRename) {
          setKellyRotations((previous) =>
            previous.map((entry) =>
              entry.personnel.trim() === previousName ? { ...entry, personnel: normalizedName } : entry,
            ),
          );
        }
      }
      if (savedUserId) {
        try {
          const saved = await savePersonnel(savedUserId, {
            ...userDetailsDraft,
            firstName: userDetailsDraft.firstName.trim(),
            lastName: userDetailsDraft.lastName.trim(),
          });
          setPersonnelDetailsByUserId((previous) => ({ ...previous, [saved.userId]: saved }));
        } catch (detailsError) {
          setIsEntryFormOpen(false);
          setUserFormError(
            `User saved, but the personnel details were not: ${detailsError instanceof Error ? detailsError.message : "network error"}`,
          );
          return;
        }
      }
      setIsEntryFormOpen(false);
      setStatusMessage("User saved.");
    } catch {
      setUserFormError("Network error saving user.");
    }
  };

  const deleteUserAtIndex = async (index: number) => {
    const target = userRecords[index];
    if (!target) {
      setStatusMessage("Could not find that user.");
      setPendingDeleteUserIndex(null);
      return;
    }
    if (
      sessionUserName &&
      target.username.trim().toLocaleLowerCase() === sessionUserName
    ) {
      setStatusMessage("You cannot delete the account you are signed in with.");
      setPendingDeleteUserIndex(null);
      return;
    }
    setIsDeletingUser(true);
    try {
      let targetId = target.id?.trim() ?? "";
      if (!targetId && target.username.trim()) {
        const listRes = await fetch("/api/users", { credentials: "include" });
        const listJson = (await listRes.json()) as {
          ok?: boolean;
          users?: { id: string; username: string }[];
        };
        if (listJson?.ok && Array.isArray(listJson.users)) {
          const found = listJson.users.find(
            (user) =>
              user.username.trim().toLowerCase() === target.username.trim().toLowerCase(),
          );
          targetId = found?.id?.trim() ?? "";
        }
      }
      if (!targetId) {
        setStatusMessage("Could not find user to delete. Refresh the page and try again.");
        setPendingDeleteUserIndex(null);
        return;
      }
      const res = await fetch(`/api/users/${targetId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        let message = "Failed to delete user.";
        try {
          const json = (await res.json()) as { message?: string };
          if (json?.message) message = json.message;
        } catch {
          // 204 and empty errors have no JSON body.
        }
        setStatusMessage(message);
        setPendingDeleteUserIndex(null);
        return;
      }
      const nextUserRecords = userRecords.filter((_entry, rowIndex) => rowIndex !== index);
      setUserRecords(nextUserRecords);
      setPersonnelRecords((previous) => mergeSchedulerPersonnelWithUsers(nextUserRecords, previous));
      setAutoSaveTick((previous) => previous + 1);
      setIsEntryFormOpen(false);
      setEditingIndex(null);
      setPendingDeleteUserIndex(null);
      setStatusMessage(
        `Deleted sign-in for ${target.username || target.name.trim() || "user"}. Schedule assignments already on the calendar stay.`,
      );
    } catch {
      setStatusMessage("Network error deleting user.");
      setPendingDeleteUserIndex(null);
    } finally {
      setIsDeletingUser(false);
    }
  };

  const updateMultiAddRow = (
    index: number,
    key: keyof MultiAddUserDraft,
    value: string,
  ) => {
    setMultiAddRows((previous) =>
      previous.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: value } : row,
      ),
    );
  };

  const addMultiAddRow = () => {
    setMultiAddRows((previous) => [
      ...previous,
      { firstName: "", lastName: "", userType: "" },
    ]);
  };

  const removeMultiAddRow = (index: number) => {
    setMultiAddRows((previous) => {
      const next = previous.filter((_row, rowIndex) => rowIndex !== index);
      return next.length > 0 ? next : [{ firstName: "", lastName: "", userType: "" }];
    });
  };

  const submitMultiAddUsers = async () => {
    setMultiAddError("");
    setMultiAddSuccess("");
    const invalid = multiAddPreview.filter((row) => row.error.length > 0);
    if (invalid.length > 0) {
      setMultiAddError("Fix preview errors before creating users.");
      return;
    }
    if (multiAddPreview.length === 0) {
      setMultiAddError("Add at least one user row.");
      return;
    }

    setIsMultiAddingUsers(true);
    const createdRows: DepartmentUserRecord[] = [];
    const failedRows: Array<{ index: number; message: string }> = [];

    for (const row of multiAddPreview) {
      try {
        const response = await fetch("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: row.fullName,
            username: row.username,
            password: row.password,
            userType: row.userType,
          }),
        });
        const json = (await response.json()) as {
          ok?: boolean;
          user?: { id: string; username: string; userType: string; name?: string };
          message?: string;
        };
        if (!response.ok || !json?.ok || !json.user) {
          failedRows.push({
            index: row.index,
            message: json?.message ?? "Create user failed.",
          });
          continue;
        }
        createdRows.push({
          id: json.user.id,
          name: String(json.user.name ?? row.fullName),
          userType: String(json.user.userType ?? row.userType),
          username: String(json.user.username ?? row.username),
          password: "",
        });
      } catch {
        failedRows.push({
          index: row.index,
          message: "Network error.",
        });
      }
    }

    if (createdRows.length > 0) {
      const nextUserRecords = [...userRecords];
      const existingUsernames = new Set(
        nextUserRecords.map((record) => record.username.trim().toLowerCase()),
      );
      createdRows.forEach((created) => {
        const normalizedUsername = created.username.trim().toLowerCase();
        if (!existingUsernames.has(normalizedUsername)) {
          nextUserRecords.push(created);
          existingUsernames.add(normalizedUsername);
        }
      });
      setUserRecords(nextUserRecords);
      setPersonnelRecords((prev) => {
        const byName = new Map(
          prev
            .map((entry) => [entry.name.trim().toLocaleLowerCase(), entry] as const)
            .filter(([name]) => name.length > 0),
        );
        return nextUserRecords
          .map((user) => {
            const userName = user.name.trim();
            const existing = byName.get(userName.toLocaleLowerCase());
            if (existing) {
              const matched = nextUserRecords.find(
                (u) =>
                  u.name
                    .trim()
                    .localeCompare(userName, undefined, { sensitivity: "base" }) === 0,
              );
              return {
                ...existing,
                name: userName,
                userType: matched?.userType ?? existing.userType,
              };
            }
            const matched = nextUserRecords.find(
              (r) =>
                r.name
                  .trim()
                  .localeCompare(userName, undefined, { sensitivity: "base" }) === 0,
            );
            return {
              name: userName,
              shift: "",
              apparatusAssignment: "",
              station: "",
              userType: matched?.userType ?? "",
              qualifications: [],
            } satisfies DepartmentPersonnelRecord;
          })
          .filter((entry) => entry.name.length > 0);
      });
    }

    if (failedRows.length > 0) {
      setMultiAddError(
        failedRows
          .map((failure) => `Row ${failure.index + 1}: ${failure.message}`)
          .join(" "),
      );
      setMultiAddRows(
        failedRows.map((failure) => multiAddRows[failure.index]!).filter(Boolean),
      );
    } else {
      setMultiAddRows([{ firstName: "", lastName: "", userType: "" }]);
      setMultiAddSuccess(`${createdRows.length} user(s) created.`);
      setStatusMessage(`${createdRows.length} user(s) created.`);
      setIsMultiAddOpen(false);
    }
    if (createdRows.length > 0 && pendingCsvDetails.length > 0) {
      const createdNames = new Set(createdRows.map((row) => row.name.trim().toLowerCase()));
      const rows = pendingCsvDetails
        .filter((row) => createdNames.has(joinName(row.firstName ?? "", row.lastName ?? "").toLowerCase()))
        .map((row) => ({ ...row, username: undefined }));
      if (rows.length > 0) {
        try {
          const results = await importPersonnel(rows);
          const saved = results.filter((result) => result.status === "updated").length;
          setStatusMessage(`${createdRows.length} user(s) created. Details from the CSV saved for ${saved}.`);
        } catch (importError) {
          setStatusMessage(
            `${createdRows.length} user(s) created, but the CSV details were not saved: ${importError instanceof Error ? importError.message : "network error"}`,
          );
        }
        void loadPersonnelDetails();
      }
      if (failedRows.length === 0) setPendingCsvDetails([]);
    }
    setIsMultiAddingUsers(false);
  };

  const openResetPasswordForm = (index: number) => {
    setResetPasswordTargetIndex(index);
    setResetPasswordValue("");
    setResetPasswordConfirmValue("");
    setResetPasswordError("");
    setResetPasswordSuccess("");
  };

  const submitResetUserPassword = async () => {
    if (resetPasswordTargetIndex === null) {
      return;
    }
    const target = userRecords[resetPasswordTargetIndex];
    if (!target) {
      setResetPasswordError("Could not find selected user.");
      return;
    }
    const trimmed = resetPasswordValue.trim();
    const trimmedConfirm = resetPasswordConfirmValue.trim();
    if (!trimmed || !trimmedConfirm) {
      setResetPasswordError("Please enter and confirm the new password.");
      return;
    }
    if (trimmed !== trimmedConfirm) {
      setResetPasswordError("New password and confirm password must match.");
      return;
    }
    const policyError = validatePasswordPolicyClient(trimmed);
    if (policyError) {
      setResetPasswordError(policyError);
      return;
    }
    setIsResettingPassword(true);
    setResetPasswordError("");
    setResetPasswordSuccess("");
    try {
      let targetId = target.id?.trim();
      if (!targetId && target.username.trim()) {
        const listRes = await fetch("/api/users");
        const listJson = (await listRes.json()) as {
          ok?: boolean;
          users?: { id: string; username: string }[];
        };
        if (listJson?.ok && Array.isArray(listJson.users)) {
          const matched = listJson.users.find(
            (user) =>
              user.username.trim().toLowerCase() === target.username.trim().toLowerCase(),
          );
          targetId = matched?.id?.trim() ?? "";
        }
      }
      if (!targetId) {
        setResetPasswordError("Unable to find this user for password reset. Refresh and try again.");
        return;
      }
      const res = await fetch(`/api/users/${targetId}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: trimmed }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json?.ok) {
        setResetPasswordError(json?.message ?? "Unable to reset password.");
        return;
      }
      setResetPasswordSuccess("Password reset.");
      setStatusMessage("Password reset.");
      setResetPasswordValue("");
      setResetPasswordConfirmValue("");
    } catch {
      setResetPasswordError("Unable to reach reset-password service.");
    } finally {
      setIsResettingPassword(false);
    }
  };

  const resetUserPassword = async (index: number) => {
    openResetPasswordForm(index);
  };

  const closeResetPasswordForm = () => {
    setResetPasswordTargetIndex(null);
    setResetPasswordValue("");
    setResetPasswordConfirmValue("");
    setResetPasswordError("");
    setResetPasswordSuccess("");
  };

  const savePersonnelForm = () => {
    if (!isMultiEditMode) {
      if (!personnelDraft.name.trim()) {
        return;
      }
      const previousName =
        editingIndex !== null ? personnelRecords[editingIndex]?.name.trim() ?? "" : "";
      const normalized = {
        ...personnelDraft,
        name: personnelDraft.name.trim(),
        qualifications: personnelDraft.qualifications ?? [],
      };
      setPersonnelRecords((previous) =>
        editingIndex === null
          ? [...previous, normalized]
          : previous.map((entry, index) =>
              index === editingIndex
                ? withPersonnelEffectiveDate(entry, normalized, personnelEffectiveDate)
                : entry,
            ),
      );
      if (
        previousName &&
        normalized.name &&
        previousName.localeCompare(normalized.name, undefined, { sensitivity: "base" }) !== 0
      ) {
        setKellyRotations((previous) =>
          previous.map((entry) =>
            entry.personnel.trim() === previousName
              ? { ...entry, personnel: normalized.name }
              : entry,
          ),
        );
      }
    } else {
      setPersonnelRecords((previous) =>
        previous.map((entry, index) => {
          if (!selectedMultiIndices.includes(index)) {
            return entry;
          }
          return withPersonnelEffectiveDate(
            entry,
            {
              ...entry,
              shift: personnelBulkDraft.shift || entry.shift,
              apparatusAssignment:
                personnelBulkDraft.apparatusAssignment || entry.apparatusAssignment,
              station: personnelBulkDraft.station || entry.station,
              userType: personnelBulkDraft.userType || entry.userType,
              qualifications:
                personnelBulkDraft.qualifications.length > 0
                  ? personnelBulkDraft.qualifications
                  : entry.qualifications,
            },
            personnelEffectiveDate,
          );
        }),
      );
    }
    setIsEntryFormOpen(false);
    setAutoSaveTick((previous) => previous + 1);
    setStatusMessage("Auto-saved.");
  };

  const addShiftInformationEntry = () => {
    const startTime = normalizeShiftStartTime(shiftDraft.startTime);
    if (!shiftDraft.shiftType.trim() || shiftDraft.shiftDuration <= 0) {
      return;
    }
    if (!startTime) {
      return;
    }
    if (shiftDraft.recurrence === "Custom") {
      if (shiftDraft.recurrenceCustomMode === "weekdays") {
        if (shiftDraft.recurrenceWeekdays.length === 0) return;
      } else if (!(Number(shiftDraft.recurrenceCustomValue) > 0)) {
        return;
      }
    }
    const normalized = {
      ...shiftDraft,
      shiftType: shiftDraft.shiftType.trim(),
      shiftDuration: shiftDraft.shiftDuration,
      recurrenceCustomValue: shiftDraft.recurrenceCustomValue.trim(),
      startTime,
      // Location is hidden in Shift Information. Keep the saved value until we know where the schedule should use it.
      location: shiftDraft.location.trim(),
      rotationStartsOn:
        shiftDraft.recurrence === "Custom" && shiftDraft.recurrenceCustomMode === "weekdays"
          ? ""
          : /^\d{4}-\d{2}-\d{2}$/.test(shiftDraft.rotationStartsOn.trim())
            ? shiftDraft.rotationStartsOn.trim()
            : "",
    };
    setShiftInformationEntries((previous) =>
      editingIndex === null
        ? [...previous, normalized]
        : previous.map((entry, index) => (index === editingIndex ? normalized : entry)),
    );
    setShiftDraft(EMPTY_SHIFT_DRAFT);
    setEditingIndex(null);
    setAutoSaveTick((previous) => previous + 1);
    setStatusMessage("Auto-saved.");
  };

  const addOrUpdateUserType = () => {
    const trimmed = userTypeDraft.trim();
    if (!trimmed) {
      return;
    }
    setUserTypeValues((previous) =>
      editingIndex === null
        ? [...previous, trimmed]
        : previous.map((entry, index) => (index === editingIndex ? trimmed : entry)),
    );
    setUserTypeDraft("");
    setEditingIndex(null);
    setAutoSaveTick((previous) => previous + 1);
    setStatusMessage("Auto-saved.");
  };

  const addQualification = () => {
    const trimmed = qualificationDraft.trim();
    if (!trimmed) {
      return;
    }
    setPersonnelQualifications((previous) =>
      editingQualificationIndex === null
        ? [...previous, trimmed]
        : previous.map((entry, index) =>
            index === editingQualificationIndex ? trimmed : entry,
          ),
    );
    if (editingQualificationIndex !== null) {
      const previousName = personnelQualifications[editingQualificationIndex];
      if (previousName && previousName !== trimmed) {
        setPersonnelQualificationColors((previous) => {
          if (!previous[previousName]) return previous;
          const next = { ...previous, [trimmed]: previous[previousName] };
          delete next[previousName];
          return next;
        });
      }
    }
    setQualificationDraft("");
    setEditingQualificationIndex(null);
    setAutoSaveTick((previous) => previous + 1);
    setStatusMessage("Auto-saved.");
  };

  const removeQualification = (index: number) => {
    const name = personnelQualifications[index];
    if (!name) return;
    setPersonnelQualifications((previous) => previous.filter((_, entryIndex) => entryIndex !== index));
    setPersonnelQualificationColors((previous) => {
      if (!previous[name]) return previous;
      const next = { ...previous };
      delete next[name];
      return next;
    });
    setPersonnelRecords((previous) =>
      previous.map((person) => ({
        ...person,
        qualifications: person.qualifications.filter((qualification) => qualification !== name),
      })),
    );
    if (editingQualificationIndex === index) {
      setEditingQualificationIndex(null);
      setQualificationDraft("");
    } else if (editingQualificationIndex !== null && editingQualificationIndex > index) {
      setEditingQualificationIndex(editingQualificationIndex - 1);
    }
    setAutoSaveTick((previous) => previous + 1);
    setStatusMessage("Auto-saved.");
  };

  const resetAdditionalFieldDraft = useCallback(() => {
    setAdditionalFieldDraft({
      id: "",
      fieldName: "",
      numberOfSlots: DEFAULT_MAXIMUM_ADDITIONAL_ROWS,
      rowsVisible: 1,
      maximumRows: DEFAULT_MAXIMUM_ADDITIONAL_ROWS,
      valueMode: "personnel",
      personnelOverride: true,
      segmentedModeEnabled: false,
      hidden: false,
      segmentDisplayIn: "none",
    });
  }, []);

  const saveAdditionalField = () => {
    const normalizedName = additionalFieldDraft.fieldName.trim();
    if (!normalizedName) {
      return;
    }
    const parsedVisible = Math.floor(Number(additionalFieldDraft.rowsVisible));
    const rowsVisible = Number.isFinite(parsedVisible) ? Math.max(0, parsedVisible) : 1;
    const parsedMaximum = Math.floor(Number(additionalFieldDraft.maximumRows));
    const maximumRows = Math.max(
      rowsVisible,
      Number.isFinite(parsedMaximum) ? Math.max(0, parsedMaximum) : rowsVisible,
    );
    const normalizedMode: AdditionalFieldValueMode =
      additionalFieldDraft.valueMode === "text" ? "text" : "personnel";
    const normalizedOverride =
      normalizedMode === "personnel" ? Boolean(additionalFieldDraft.personnelOverride) : false;
    const normalizedSegmented =
      normalizedMode === "personnel" ? Boolean(additionalFieldDraft.segmentedModeEnabled) : false;

    setAdditionalFieldRecords((previous) => {
      const existingRow =
        editingAdditionalFieldIndex !== null ? previous[editingAdditionalFieldIndex] : undefined;
      const preserveKellyId = existingRow?.id === "support-kelly-day";
      const baseId = existingRow?.id ?? toAdditionalFieldId(normalizedName);
      let nextId = preserveKellyId ? "support-kelly-day" : baseId;
      const takenIds = new Set(
        previous
          .map((entry, index) => ({ entry, index }))
          .filter(({ index }) => index !== editingAdditionalFieldIndex)
          .map(({ entry }) => entry.id),
      );
      if (takenIds.has(nextId)) {
        let counter = 2;
        while (takenIds.has(`${nextId}-${counter}`)) {
          counter += 1;
        }
        nextId = `${nextId}-${counter}`;
      }
      const normalizedRow: AdditionalFieldRecord = {
        id: nextId,
        fieldName: normalizedName,
        numberOfSlots: maximumRows,
        rowsVisible,
        maximumRows,
        valueMode: preserveKellyId ? "personnel" : normalizedMode,
        personnelOverride: preserveKellyId ? true : normalizedOverride,
        segmentedModeEnabled: normalizedSegmented,
        hidden: Boolean(additionalFieldDraft.hidden),
        segmentDisplayIn:
          normalizedMode === "personnel" && normalizedSegmented
            ? additionalFieldDraft.segmentDisplayIn
            : "none",
      };
      return editingAdditionalFieldIndex === null
        ? [...previous, normalizedRow]
        : previous.map((entry, index) =>
            index === editingAdditionalFieldIndex ? normalizedRow : entry,
          );
    });

    setEditingAdditionalFieldIndex(null);
    resetAdditionalFieldDraft();
    setAutoSaveTick((previous) => previous + 1);
    setStatusMessage("Auto-saved.");
  };

  const removeAdditionalField = (index: number) => {
    const record = additionalFieldRecords[index];
    if (!record) return;
    if (PROTECTED_ADDITIONAL_FIELD_IDS.has(record.id)) {
      setStatusMessage("Info, Kelly Day, Trades, and Injury can be hidden, but not deleted.");
      return;
    }
    setAdditionalFieldRecords((previous) =>
      previous.filter((_, fieldIndex) => fieldIndex !== index),
    );
    if (editingAdditionalFieldIndex === index) {
      setEditingAdditionalFieldIndex(null);
      resetAdditionalFieldDraft();
    }
    setAutoSaveTick((previous) => previous + 1);
    setStatusMessage("Auto-saved.");
  };

  const handleAdditionalFieldDrop = (targetIndex: number) => {
    setAdditionalFieldRecords((previous) => {
      const fromIndex = dragAdditionalFieldIndex;
      if (fromIndex === null || fromIndex < 0 || fromIndex >= previous.length) {
        return previous;
      }
      if (targetIndex < 0 || targetIndex >= previous.length || targetIndex === fromIndex) {
        return previous;
      }
      const next = [...previous];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) {
        return previous;
      }
      next.splice(targetIndex, 0, moved);
      return next;
    });
    setDragAdditionalFieldIndex(null);
    setAutoSaveTick((previous) => previous + 1);
    setStatusMessage("Additional field order updated.");
  };

  const persistDepartmentDetails = useCallback(() => {
    if (typeof window === "undefined") {
      return;
    }
    const nextUiPreferencesByUser = {
      ...uiPreferencesByUser,
      [uiPreferenceUserKey]: {
        ...(uiPreferencesByUser[uiPreferenceUserKey] ?? {}),
        apparatusFieldWidths,
        apparatusFieldOrder,
        schedulerApparatusFieldWidths,
        schedulerPersonnelFieldWidths,
        userTableColumnWidthsV2: userTableColumnWidths,
      },
    };
    // Omit userRecords from payload: auth lives in User table only (Wave 3), not in DepartmentDetails.payloadJson.
    // Do NOT send narrativeTemplates / narrativeBuilderEnabled from this screen. Those belong to Narrative
    // Builder. Omitting them lets the server keep the existing values (sending [] would wipe them).
    const existingDepartmentDraft = readDepartmentDetailsDraft();
    const payload = {
      departmentName,
      departmentStreet,
      departmentCity,
      departmentState,
      departmentZipCode,
      departmentTimeZone,
      mainContactName,
      mainContactPhone,
      secondaryContactName,
      secondaryContactPhone,
      departmentLogoFileName,
      stationRecords,
      masterApparatusRecords: apparatusRecords,
      schedulerApparatusRecords,
      additionalFields: additionalFieldRecords,
      standardOvertimeSlot,
      allowScheduledOvertime,
      segmentSummaryTarget,
      overtimeSummaryTarget,
      tradeAdminApproval,
      tradePaybackRequired,
      tradeCancelApproval,
      tradeKellyDayAllowed,
      scheduleSelfScheduleAllowed,
      allowPartialShift,
      scheduleDefaultCalendarView,
      kellyRotationEnabled,
      shiftInformationEntries,
      schedulerPersonnelRecords: personnelRecords,
      personnelQualifications,
      personnelQualificationColors,
      personnelQualificationOverrides,
      userTypeValues,
      selectedMutualAidIds,
      mutualAidDepartmentSelections: mutualAidSelectionsToPayload(mutualAidDepartmentSelections),
      incidentsSetup,
      personAffiliationOptions: normalizePersonAffiliationOptions(personAffiliationOptions),
      kellyRotations,
      schedulerEnabled,
      uiPreferencesByUser: nextUiPreferencesByUser,
    };
    window.localStorage.setItem(
      DEPARTMENT_DETAILS_STORAGE_KEY,
      JSON.stringify({
        ...existingDepartmentDraft,
        ...payload,
        ...(Array.isArray(existingDepartmentDraft.narrativeTemplates)
          ? { narrativeTemplates: existingDepartmentDraft.narrativeTemplates }
          : {}),
        ...(existingDepartmentDraft.narrativeBuilderEnabled !== undefined
          ? { narrativeBuilderEnabled: existingDepartmentDraft.narrativeBuilderEnabled }
          : {}),
      }),
    );
    fetch("/api/department-details", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((res) => {
        if (!res.ok) {
          setStatusMessage("Saved locally. File save failed—ensure npm run proxy is running.");
          return null;
        }
        setStatusMessage("Department details saved.");
        return fetch("/api/department-details").then((r) => (r.ok ? r.json() : null));
      })
      .then((json: { ok?: boolean; data?: Record<string, unknown> } | null) => {
        if (json?.data && typeof window !== "undefined") {
          window.localStorage.setItem(DEPARTMENT_DETAILS_STORAGE_KEY, JSON.stringify(json.data));
        }
      })
      .catch(() => {
        setStatusMessage("Saved locally. File save failed—ensure npm run proxy is running.");
      });
  }, [
    apparatusFieldOrder,
    apparatusFieldWidths,
    apparatusRecords,
    departmentCity,
    departmentLogoFileName,
    departmentName,
    departmentState,
    departmentStreet,
    departmentTimeZone,
    departmentZipCode,
    mainContactName,
    mainContactPhone,
    kellyRotations,
    additionalFieldRecords,
    standardOvertimeSlot,
    allowScheduledOvertime,
    segmentSummaryTarget,
    overtimeSummaryTarget,
    tradeAdminApproval,
    tradePaybackRequired,
    tradeCancelApproval,
    tradeKellyDayAllowed,
    scheduleSelfScheduleAllowed,
    allowPartialShift,
    scheduleDefaultCalendarView,
    kellyRotationEnabled,
    personnelQualifications,
    personnelQualificationColors,
    personnelQualificationOverrides,
    personnelRecords,
    schedulerApparatusFieldWidths,
    schedulerApparatusRecords,
    schedulerEnabled,
    schedulerPersonnelFieldWidths,
    userTableColumnWidths,
    uiPreferenceUserKey,
    uiPreferencesByUser,
    secondaryContactName,
    secondaryContactPhone,
    selectedMutualAidIds,
    mutualAidDepartmentSelections,
    incidentsSetup,
    personAffiliationOptions,
    shiftInformationEntries,
    stationRecords,
    userTypeValues,
  ]);

  useEffect(() => {
    if (autoSaveTick === 0) {
      return;
    }
    persistDepartmentDetails();
  }, [autoSaveTick, persistDepartmentDetails]);

  const handleDepartmentDetailsSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    persistDepartmentDetails();
    setStatusMessage("Saving…");
  };

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>{pageTitle}</h1>
          <p>{pageSubtitle}</p>
        </div>
        {showSaveButton && !hideDepartmentHeaderSave ? (
          <div className="header-actions">
            <button type="submit" form="department-details-form" className="primary-button">
              {saveButtonLabel}
            </button>
            {statusMessage ? <p className="save-message">{statusMessage}</p> : null}
          </div>
        ) : null}
      </header>

      <form
        id="department-details-form"
        className="panel-grid"
        onSubmit={handleDepartmentDetailsSave}
      >
        {showDepartmentDetailsSection ? (
          <section className="neris-report-layout reporting-admin-layout">
            <aside className="panel neris-sidebar reporting-admin-sidebar">
              <div className="neris-sidebar-header">
                <h2>Setup/Configuration</h2>
                <p>Admin modules</p>
              </div>
              <nav className="neris-section-nav" aria-label="Department details module navigation">
                {DEPARTMENT_DETAILS_ADMIN_MODULES.map((mod) => (
                  <button
                    key={mod.id}
                    type="button"
                    className={mod.id === adminModuleId ? "active" : ""}
                    onClick={() => navigate(mod.path)}
                  >
                    {mod.label}
                  </button>
                ))}
              </nav>
            </aside>
            <article className="panel neris-form-panel reporting-admin-content">
              {showDepartmentProfileModule ? (
                <article className="panel">
                  <div className="panel-header">
                    <h2>Department Profile</h2>
                  </div>
                  <div className="settings-form">
                    <label htmlFor="department-name">Department Name</label>
                    <input id="department-name" type="text" value={departmentName} onChange={(event) => setDepartmentName(event.target.value)} />
                    <label htmlFor="department-street">Department Address - Street</label>
                    <input id="department-street" type="text" value={departmentStreet} onChange={(event) => setDepartmentStreet(event.target.value)} />
                    <div className="department-inline-grid">
                      <label htmlFor="department-city">
                        Department Address - City
                        <input id="department-city" type="text" value={departmentCity} onChange={(event) => setDepartmentCity(event.target.value)} />
                      </label>
                      <label htmlFor="department-state">
                        Department Address - State
                        <input id="department-state" type="text" value={departmentState} onChange={(event) => setDepartmentState(event.target.value)} />
                      </label>
                      <label htmlFor="department-zip">
                        Department Address - Zip Code
                        <input id="department-zip" type="text" value={departmentZipCode} onChange={(event) => setDepartmentZipCode(event.target.value)} />
                      </label>
                    </div>
                    <label htmlFor="department-time-zone">Time Zone</label>
                    <select id="department-time-zone" className="department-select-box" value={departmentTimeZone} onChange={(event) => setDepartmentTimeZone(event.target.value)}>
                      <option value="">Select time zone</option>
                      {GMT_TIMEZONE_OPTIONS.map((option) => (
                        <option key={`dept-timezone-${option}`} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>
                </article>
              ) : null}
              {showDepartmentLogoModule ? (
                <article className="panel">
                  <div className="panel-header">
                    <h2>Department Logo / Image</h2>
                  </div>
                  <div className="settings-form">
                    <label htmlFor="department-logo-upload">Upload Department Logo/Image</label>
                    <input id="department-logo-upload" type="file" accept="image/*" onChange={handleLogoSelection} />
                    <p className="field-hint">Selected file: {departmentLogoFileName}</p>
                  </div>
                </article>
              ) : null}
              {showContactInfoModule ? (
                <section className="panel-grid two-column">
                  <article className="panel">
                    <div className="panel-header">
                      <h2>Main Contact</h2>
                    </div>
                    <div className="settings-form">
                      <label htmlFor="main-contact-name">Main Contact Name</label>
                      <input id="main-contact-name" type="text" value={mainContactName} onChange={(event) => setMainContactName(event.target.value)} />
                      <label htmlFor="main-contact-phone">Main Contact Phone Number</label>
                      <input id="main-contact-phone" type="tel" value={mainContactPhone} onChange={(event) => setMainContactPhone(event.target.value)} />
                    </div>
                  </article>
                  <article className="panel">
                    <div className="panel-header">
                      <h2>Secondary Contact</h2>
                    </div>
                    <div className="settings-form">
                      <label htmlFor="secondary-contact-name">Secondary Contact Name</label>
                      <input id="secondary-contact-name" type="text" value={secondaryContactName} onChange={(event) => setSecondaryContactName(event.target.value)} />
                      <label htmlFor="secondary-contact-phone">Secondary Contact Phone</label>
                      <input id="secondary-contact-phone" type="tel" value={secondaryContactPhone} onChange={(event) => setSecondaryContactPhone(event.target.value)} />
                    </div>
                  </article>
                </section>
              ) : null}
              {showOperationalDetailsModule ? (
                <article className="panel">
                  <div className="panel-header">
                    <h2>Operational Details</h2>
                  </div>
                  <div className="department-collection-grid">
                    {detailCards.map((definition) => (
                      <div key={definition.key} className="department-collection-card">
                        <div className="department-collection-card-header">
                          <h3>{definition.label}</h3>
                          <button type="button" className="rl-box-button" onClick={() => openCollectionEditor(definition.key)}>
                            {definition.editButtonLabel}
                          </button>
                        </div>
                        <p className="field-hint">
                          {definition.key === "stations"
                            ? `Total Stations: ${stationRecords.length}`
                            : definition.key === "apparatus"
                              ? `Total Apparatus: ${apparatusRecords.length}`
                              : definition.key === "shiftInformation"
                                ? `Total Shift Information Entries: ${shiftInformationEntries.length}`
                                : definition.key === "personnel"
                                  ? `Total Users: ${userRecords.length}`
                                  : definition.key === "kellyRotation"
                                    ? `Total Kelly Rotations: ${kellyRotations.length}`
                                    : `Total Qualifications: ${personnelQualifications.length}`}
                        </p>
                      </div>
                    ))}
                  </div>
                </article>
              ) : null}
              {showIncidentsSetupModule ? (
                <article className="panel">
                  <div className="panel-header">
                    <h2>Incidents Setup</h2>
                  </div>
                  <div className="department-collection-grid">
                    {INCIDENTS_SETUP_FIELD_CARDS.map((fieldCard) => {
                      const fieldKey = fieldCard.key;
                      const isEditing = editingIncidentSetupField === fieldKey;
                      const optionsValue = fieldCard.optionsKey ? incidentsSetup[fieldCard.optionsKey] : [];
                      const isVisible = incidentsSetup.visibleFields[fieldKey];
                      const isRequired = incidentsSetup.requiredFields[fieldKey];
                      return (
                        <div key={`incident-setup-${fieldKey}`} className="department-collection-card">
                          <div className="department-collection-card-header">
                            <h3>{INCIDENTS_SETUP_FIELD_LABELS[fieldKey]}</h3>
                            {fieldCard.editButtonLabel ? (
                              <button
                                type="button"
                                className="rl-box-button"
                                onClick={() => {
                                  if (isEditing) {
                                    setEditingIncidentSetupField(null);
                                    setIncidentSetupOptionDrafts((priorDrafts) => {
                                      const nextDrafts = { ...priorDrafts };
                                      delete nextDrafts[fieldKey];
                                      return nextDrafts;
                                    });
                                    return;
                                  }
                                  setEditingIncidentSetupField(fieldKey);
                                  if (fieldCard.optionsKey) {
                                    const currentOptions = incidentsSetup[fieldCard.optionsKey];
                                    setIncidentSetupOptionDrafts((priorDrafts) => ({
                                      ...priorDrafts,
                                      [fieldKey]: currentOptions.join("\n"),
                                    }));
                                  }
                                }}
                              >
                                {fieldCard.editButtonLabel}
                              </button>
                            ) : null}
                          </div>
                          <label className="field-hint" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                            {isVisible ? <span>Visible</span> : <em>Hidden</em>}
                            <input
                              type="checkbox"
                              checked={isVisible}
                              onChange={(event) =>
                                setIncidentsSetup((previous) => ({
                                  ...previous,
                                  visibleFields: {
                                    ...previous.visibleFields,
                                    [fieldKey]: event.target.checked,
                                  },
                                }))
                              }
                            />
                          </label>
                          <label className="field-hint" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                            {isRequired ? <span>Required</span> : <em>Not required</em>}
                            <input
                              type="checkbox"
                              checked={isRequired}
                              onChange={(event) =>
                                setIncidentsSetup((previous) => ({
                                  ...previous,
                                  requiredFields: {
                                    ...previous.requiredFields,
                                    [fieldKey]: event.target.checked,
                                  },
                                }))
                              }
                            />
                          </label>

                          {isEditing ? (
                            <div className="settings-form" style={{ marginTop: "0.5rem" }}>
                              {fieldCard.key === "reportedBy" ? (
                                <label
                                  className="field-hint"
                                  style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={incidentsSetup.reportedByMode === "fill-in"}
                                    onChange={(event) =>
                                      setIncidentsSetup((previous) => ({
                                        ...previous,
                                        reportedByMode: event.target.checked ? "fill-in" : "dropdown",
                                      }))
                                    }
                                  />
                                  Use fill-in text input (unchecked = DD-S dropdown)
                                </label>
                              ) : null}

                              {fieldCard.optionsKey &&
                              (fieldCard.key !== "reportedBy" || incidentsSetup.reportedByMode === "dropdown") ? (
                                <label>
                                  {INCIDENTS_SETUP_FIELD_LABELS[fieldKey]} options (one per line)
                                  <textarea
                                    rows={4}
                                    value={
                                      incidentSetupOptionDrafts[fieldKey] ??
                                      (Array.isArray(optionsValue) ? optionsValue.join("\n") : "")
                                    }
                                    onChange={(event) =>
                                      (() => {
                                        const raw = event.target.value;
                                        setIncidentSetupOptionDrafts((previousDrafts) => ({
                                          ...previousDrafts,
                                          [fieldKey]: raw,
                                        }));
                                        setIncidentsSetup((previous) => {
                                          const nextOptions = Array.from(
                                            new Set(
                                              raw
                                                .split(/\n|,/)
                                                .map((value) => value.trim())
                                                .filter((value) => value.length > 0),
                                            ),
                                          );
                                          if (!fieldCard.optionsKey) {
                                            return previous;
                                          }
                                          return {
                                            ...previous,
                                            [fieldCard.optionsKey]: nextOptions,
                                          } as IncidentsSetupConfig;
                                        });
                                      })()
                                    }
                                  />
                                </label>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </article>
              ) : null}
              {showDepartmentResourcesModule ? (
                <article className="panel">
                  <div className="panel-header">
                    <h2>Department Resources</h2>
                  </div>
                  <div className="department-collection-grid">
                    {resourceCards.map((definition) => (
                      <div key={definition.key} className="department-collection-card">
                        <div className="department-collection-card-header">
                          <h3>{definition.label}</h3>
                          <button type="button" className="rl-box-button" onClick={() => openCollectionEditor(definition.key)}>
                            {definition.editButtonLabel}
                          </button>
                        </div>
                        <p className="field-hint">
                          Total Mutual Aid Departments: {mutualAidDepartmentSelections.length} (NERIS ID:{" "}
                          {selectedMutualAidIds.length}, local-only:{" "}
                          {mutualAidDepartmentSelections.filter((s) => s.kind === "local").length})
                        </p>
                      </div>
                    ))}
                  </div>
                </article>
              ) : null}
              {showNerisConfigurationModule ? (
                <article className="panel">
                  <h2>Person affiliation</h2>
                  <p className="panel-description">
                    One choice per line. These are the Affiliation options on a NERIS person.
                  </p>
                  <textarea
                    rows={6}
                    value={personAffiliationOptions.join("\n")}
                    onChange={(event) => {
                      setPersonAffiliationOptions(event.target.value.split("\n"));
                      setAutoSaveTick((previous) => previous + 1);
                    }}
                  />
                </article>
              ) : null}
              {showNerisConfigurationModule && nerisExportSettings && onSaveNerisExportSettings ? (
                <SetupNerisExportConfigurationPanel
                  key={JSON.stringify(normalizeNerisExportSettings(nerisExportSettings))}
                  nerisExportSettings={nerisExportSettings}
                  onSave={onSaveNerisExportSettings}
                />
              ) : null}
              {showNerisConfigurationModule &&
              (!nerisExportSettings || !onSaveNerisExportSettings) ? (
                <article className="panel">
                  <p className="panel-description">NERIS configuration could not be loaded.</p>
                </article>
              ) : null}
              {showFireRecoveryModule ? <SetupFireRecoveryPanel /> : null}
            </article>
          </section>
        ) : null}

      </form>

      {showPersonnelManagementSection ? (
        <section className="neris-report-layout reporting-admin-layout">
          <aside className="panel neris-sidebar reporting-admin-sidebar">
            <div className="neris-sidebar-header">
              <h2>Personnel Management</h2>
              <p>Users: {userRecords.length} · User Types: {userTypeValues.length}</p>
            </div>
            <nav className="neris-section-nav" aria-label="Personnel management navigation">
              {personnelManagementCards.map((definition) => (
                <button
                  key={definition.key}
                  type="button"
                  className={!showPersonnelAccess && definition.key === activeCollectionEditor ? "active" : ""}
                  onClick={() => {
                    if (showPersonnelAccess) navigate(PERSONNEL_MANAGEMENT_PATH);
                    openCollectionEditor(definition.key);
                  }}
                >
                  {definition.label}
                </button>
              ))}
              <button
                type="button"
                className={showPersonnelAccess ? "active" : ""}
                onClick={() => {
                  closeCollectionEditor();
                  navigate(PERSONNEL_ACCESS_PATH);
                }}
              >
                Access/Restrictions
              </button>
            </nav>
          </aside>
          <article className="panel neris-form-panel reporting-admin-content">
            {showPersonnelAccess ? (
              <>
                <div className="panel-header">
                  <h2>Access / Restrictions</h2>
                </div>
                <RolePermissionsPanel />
              </>
            ) : (
              <div ref={setSchedulerEditorHost} />
            )}
          </article>
        </section>
      ) : null}

      {showSchedulerSettingsSection ? (
        <section className="neris-report-layout reporting-admin-layout">
          <aside className="panel neris-sidebar reporting-admin-sidebar">
            <div className="neris-sidebar-header">
              <h2>Schedule Settings</h2>
              <label className="schedule-settings-enable">
                <input
                  type="checkbox"
                  checked={schedulerEnabled}
                  onChange={(event) => {
                    setSchedulerEnabled(event.target.checked);
                    setAutoSaveTick((previous) => previous + 1);
                    setStatusMessage("Auto-saved.");
                  }}
                />
                Enable Schedule
              </label>
            </div>
            {schedulerEnabled ? (
              <nav className="neris-section-nav" aria-label="Schedule settings navigation">
                {schedulerSettingsCards.map((definition) => (
                  <button
                    key={definition.key}
                    type="button"
                    className={definition.key === activeCollectionEditor ? "active" : ""}
                    onClick={() => openCollectionEditor(definition.key)}
                  >
                    {definition.label}
                  </button>
                ))}
              </nav>
            ) : null}
          </aside>
          <article className="panel neris-form-panel reporting-admin-content">
            {schedulerEnabled ? (
              <div ref={setSchedulerEditorHost} />
            ) : (
              <p className="field-hint">
                Scheduler settings are hidden until this feature is enabled by a super admin.
              </p>
            )}
          </article>
        </section>
      ) : null}

      {activeCollectionEditor && activeCollectionDefinition ? (
        renderCollectionEditorShell(
          <article
            className={`panel department-editor-modal${showSchedulerEditorInline ? " department-editor-inline" : ""}${isUsersEditor || isSchedulerPersonnelEditor || isAdditionalFieldsEditor || isSchedulerApparatusEditor || isShiftEditor || isApparatusEditor || isQualificationsEditor ? " department-editor-modal-wide" : ""}${isUsersEditor ? " department-editor-modal-users" : ""}`}
          >
            <div className="panel-header">
              <h2>{activeCollectionDefinition.label}</h2>
              <div className="department-editor-toolbar-actions">
                {isQualificationsEditor ? (
                  <>
                    {statusMessage ? <span className="save-message">{statusMessage}</span> : null}
                    <button
                      type="button"
                      className="primary-button compact-button"
                      onClick={() => {
                        setAutoSaveTick((previous) => previous + 1);
                        setStatusMessage("Saved.");
                      }}
                    >
                      Save
                    </button>
                  </>
                ) : null}
                {showSchedulerEditorInline ? null : (
                  <button type="button" className="secondary-button compact-button" onClick={closeCollectionEditor}>
                    Close
                  </button>
                )}
              </div>
            </div>

            {(isStationsEditor || isApparatusEditor || isUsersEditor || isSchedulerPersonnelEditor || isSchedulerApparatusEditor || isAdditionalFieldsEditor) ? (
              <>
                <div className="department-editor-toolbar-actions">
                  {!isSchedulerPersonnelEditor && !isSchedulerApparatusEditor && !isAdditionalFieldsEditor ? (
                    <button type="button" className="secondary-button compact-button" onClick={openAddForm}>
                      Add
                    </button>
                  ) : null}
                  {isUsersEditor ? (
                    <button
                      type="button"
                      className={`secondary-button compact-button ${isMultiAddOpen ? "department-toggle-active" : ""}`}
                      onClick={() => {
                        setIsMultiAddOpen((previous) => !previous);
                        setMultiAddError("");
                        setMultiAddSuccess("");
                      }}
                    >
                      Multi-Add
                    </button>
                  ) : null}
                  {isUsersEditor ? (
                    <button
                      type="button"
                      className={`secondary-button compact-button ${isCsvImportOpen ? "department-toggle-active" : ""}`}
                      onClick={() => setIsCsvImportOpen((previous) => !previous)}
                    >
                      Upload CSV
                    </button>
                  ) : null}
                  {isStationsEditor ? (
                    <button
                      type="button"
                      className={`secondary-button compact-button ${isMultiEditMode ? "department-toggle-active" : ""}`}
                      onClick={() => {
                        setIsMultiEditMode((previous) => !previous);
                        setSelectedSingleIndex(null);
                        setSelectedMultiIndices([]);
                      }}
                    >
                      Edit Multiple
                    </button>
                  ) : null}
                </div>

                {isUsersEditor ? (
                  <div className="department-apparatus-list-wrapper">
                    {statusMessage ? <p className="save-message">{statusMessage}</p> : null}
                    {isCsvImportOpen ? (
                      <PersonnelCsvImport
                        users={userRecords}
                        onUpdated={() => void loadPersonnelDetails()}
                        onNewRows={(rows) => {
                          setPendingCsvDetails(rows);
                          setMultiAddRows(
                            rows.map((row) => ({
                              firstName: row.firstName ?? "",
                              lastName: row.lastName ?? "",
                              userType: row.userType ?? "",
                            })),
                          );
                          setMultiAddError("");
                          setMultiAddSuccess("");
                          setIsMultiAddOpen(true);
                          setIsCsvImportOpen(false);
                        }}
                      />
                    ) : null}
                    {isMultiAddOpen ? (
                      <div className="panel" style={{ marginBottom: "0.75rem" }}>
                        <div className="panel-header">
                          <h3>Multi-Add Users</h3>
                        </div>
                        <div className="settings-form">
                          <label>
                            Username Template
                            <input
                              type="text"
                              value={multiAddUsernameTemplate}
                              onChange={(event) => setMultiAddUsernameTemplate(event.target.value)}
                              placeholder="${last:3}${first:1}"
                            />
                          </label>
                          <label>
                            Password Template
                            <input
                              type="text"
                              value={multiAddPasswordTemplate}
                              onChange={(event) => setMultiAddPasswordTemplate(event.target.value)}
                              placeholder="${Last}12345!"
                            />
                          </label>
                          <label>
                            Default User Type
                            <select
                              value={multiAddDefaultUserType}
                              onChange={(event) => setMultiAddDefaultUserType(event.target.value)}
                            >
                              {getVisibleUserTypeOptions(userTypeValues).map((option) => (
                                <option key={`multi-add-type-${option}`} value={option}>
                                  {option}
                                </option>
                              ))}
                            </select>
                          </label>
                          <p className="field-hint">
                            Tokens: {"${first}"}, {"${last}"}, {"${first:1}"}, {"${last:3}"},{" "}
                            {"${First}"}, {"${Last}"}. Quick shortcuts: <code>LLLF</code> and{" "}
                            <code>f(last name)</code>.
                          </p>
                          <div className="table-wrapper">
                            <table>
                              <thead>
                                <tr>
                                  <th>First Name</th>
                                  <th>Last Name</th>
                                  <th>User Type</th>
                                  <th>Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {multiAddRows.map((row, rowIndex) => (
                                  <tr key={`multi-add-row-${rowIndex}`}>
                                    <td>
                                      <input
                                        type="text"
                                        value={row.firstName}
                                        onChange={(event) =>
                                          updateMultiAddRow(rowIndex, "firstName", event.target.value)
                                        }
                                      />
                                    </td>
                                    <td>
                                      <input
                                        type="text"
                                        value={row.lastName}
                                        onChange={(event) =>
                                          updateMultiAddRow(rowIndex, "lastName", event.target.value)
                                        }
                                      />
                                    </td>
                                    <td>
                                      <select
                                        value={row.userType}
                                        onChange={(event) =>
                                          updateMultiAddRow(rowIndex, "userType", event.target.value)
                                        }
                                      >
                                        <option value="">Use default</option>
                                        {getVisibleUserTypeOptions(userTypeValues).map((option) => (
                                          <option key={`multi-add-row-type-${rowIndex}-${option}`} value={option}>
                                            {option}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                    <td>
                                      <button
                                        type="button"
                                        className="secondary-button compact-button"
                                        onClick={() => removeMultiAddRow(rowIndex)}
                                      >
                                        Remove
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          <div className="department-editor-toolbar-actions">
                            <button type="button" className="secondary-button compact-button" onClick={addMultiAddRow}>
                              Add Row
                            </button>
                            <button
                              type="button"
                              className="primary-button compact-button"
                              onClick={() => void submitMultiAddUsers()}
                              disabled={isMultiAddingUsers}
                            >
                              {isMultiAddingUsers ? "Creating..." : "Create Users"}
                            </button>
                          </div>

                          <div className="table-wrapper" style={{ marginTop: "0.5rem" }}>
                            <table>
                              <thead>
                                <tr>
                                  <th>Full Name</th>
                                  <th>Generated Username</th>
                                  <th>Generated Password</th>
                                  <th>User Type</th>
                                  <th>Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {multiAddPreview.map((row) => (
                                  <tr key={`multi-add-preview-${row.index}`}>
                                    <td>{row.fullName || "—"}</td>
                                    <td>{row.username || "—"}</td>
                                    <td>{row.password || "—"}</td>
                                    <td>{row.userType || "—"}</td>
                                    <td>{row.error || "Ready"}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          {multiAddError ? <p className="auth-error">{multiAddError}</p> : null}
                          {multiAddSuccess ? <p className="save-message">{multiAddSuccess}</p> : null}
                        </div>
                      </div>
                    ) : null}
                    {resetPasswordTargetIndex !== null && userRecords[resetPasswordTargetIndex] ? (
                      <div className="panel" style={{ marginBottom: "0.75rem" }}>
                        <div className="panel-header">
                          <h3>Reset Password</h3>
                        </div>
                        <div className="settings-form">
                          <p className="field-hint">
                            Reset password for{" "}
                            <strong>
                              {userRecords[resetPasswordTargetIndex]?.username ||
                                userRecords[resetPasswordTargetIndex]?.name ||
                                "selected user"}
                            </strong>
                            .
                          </p>
                          <label>
                            New Password
                            <input
                              type="password"
                              value={resetPasswordValue}
                              onChange={(event) => setResetPasswordValue(event.target.value)}
                              autoComplete="new-password"
                            />
                          </label>
                          <label>
                            Confirm New Password
                            <input
                              type="password"
                              value={resetPasswordConfirmValue}
                              onChange={(event) => setResetPasswordConfirmValue(event.target.value)}
                              autoComplete="new-password"
                            />
                          </label>
                          <p className="field-hint">
                            Password policy: 8+ chars, uppercase, lowercase, number, and special
                            character.
                          </p>
                          <div className="department-editor-toolbar-actions">
                            <button
                              type="button"
                              className="primary-button compact-button"
                              onClick={() => void submitResetUserPassword()}
                              disabled={isResettingPassword}
                            >
                              {isResettingPassword ? "Resetting..." : "Save Reset Password"}
                            </button>
                            <button
                              type="button"
                              className="secondary-button compact-button"
                              onClick={closeResetPasswordForm}
                              disabled={isResettingPassword}
                            >
                              Cancel
                            </button>
                          </div>
                          {resetPasswordError ? <p className="auth-error">{resetPasswordError}</p> : null}
                          {resetPasswordSuccess ? <p className="save-message">{resetPasswordSuccess}</p> : null}
                        </div>
                      </div>
                    ) : null}
                    <div className="department-editor-toolbar-actions" style={{ marginBottom: "0.5rem" }}>
                      <input
                        type="search"
                        className="fu-search-input"
                        value={userSearchQuery}
                        onChange={(event) => setUserSearchQuery(event.target.value)}
                        placeholder="Search users by name, username, or user type..."
                        aria-label="Search users"
                      />
                    </div>
                    <div className="table-wrapper">
                      <table className="user-edit-table" style={{ width: `${userTableTotalWidth}px` }}>
                        <colgroup>
                          <col style={{ width: `${userTableDisplayWidths.name}px` }} />
                          <col style={{ width: `${userTableDisplayWidths.username}px` }} />
                          <col style={{ width: `${userTableDisplayWidths.userType}px` }} />
                          <col style={{ width: `${userTableDisplayWidths.email}px` }} />
                          <col style={{ width: `${userTableDisplayWidths.phone}px` }} />
                          <col style={{ width: `${userTableDisplayWidths.actions}px` }} />
                        </colgroup>
                        <thead>
                          <tr>
                            <th>
                              <div className="user-table-header-control">
                                <button
                                  type="button"
                                  className={`table-sort-button ${userSortColumn === "name" ? "table-sort-button-active" : ""}`}
                                  onClick={() => handleUserSort("name")}
                                  aria-label="Sort by user full name"
                                >
                                  <span>User Full Name</span>
                                  {userSortColumn === "name" ? (
                                    <span
                                      className={`table-sort-glyph table-sort-glyph-${userSortDirection}`}
                                      aria-hidden="true"
                                    >
                                      <span />
                                      <span />
                                      <span />
                                    </span>
                                  ) : null}
                                </button>
                                <span
                                  className="dispatch-column-resizer user-table-column-resizer"
                                  role="separator"
                                  aria-label="Resize user full name column"
                                  aria-orientation="vertical"
                                  onPointerDown={(event) =>
                                    startUserTableColumnResize("name", event)
                                  }
                                  title="Drag to resize User Full Name column"
                                >
                                  |
                                </span>
                              </div>
                            </th>
                            <th>
                              <div className="user-table-header-control">
                                <button
                                  type="button"
                                  className={`table-sort-button ${userSortColumn === "username" ? "table-sort-button-active" : ""}`}
                                  onClick={() => handleUserSort("username")}
                                  aria-label="Sort by username"
                                >
                                  <span>Username</span>
                                  {userSortColumn === "username" ? (
                                    <span
                                      className={`table-sort-glyph table-sort-glyph-${userSortDirection}`}
                                      aria-hidden="true"
                                    >
                                      <span />
                                      <span />
                                      <span />
                                    </span>
                                  ) : null}
                                </button>
                                <span
                                  className="dispatch-column-resizer user-table-column-resizer"
                                  role="separator"
                                  aria-label="Resize username column"
                                  aria-orientation="vertical"
                                  onPointerDown={(event) =>
                                    startUserTableColumnResize("username", event)
                                  }
                                  title="Drag to resize Username column"
                                >
                                  |
                                </span>
                              </div>
                            </th>
                            <th>
                              <div className="user-table-header-control">
                                <button
                                  type="button"
                                  className={`table-sort-button ${userSortColumn === "userType" ? "table-sort-button-active" : ""}`}
                                  onClick={() => handleUserSort("userType")}
                                  aria-label="Sort by user type"
                                >
                                  <span>User Type</span>
                                  {userSortColumn === "userType" ? (
                                    <span
                                      className={`table-sort-glyph table-sort-glyph-${userSortDirection}`}
                                      aria-hidden="true"
                                    >
                                      <span />
                                      <span />
                                      <span />
                                    </span>
                                  ) : null}
                                </button>
                                <span
                                  className="dispatch-column-resizer user-table-column-resizer"
                                  role="separator"
                                  aria-label="Resize user type column"
                                  aria-orientation="vertical"
                                  onPointerDown={(event) =>
                                    startUserTableColumnResize("userType", event)
                                  }
                                  title="Drag to resize User Type column"
                                >
                                  |
                                </span>
                              </div>
                            </th>
                            <th>Email</th>
                            <th>Mobile Phone</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sortedFilteredUserRows.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="department-apparatus-empty">
                                {userRecords.length === 0
                                  ? "No users. Click Add to create one."
                                  : "No users match the search."}
                              </td>
                            </tr>
                          ) : (
                            sortedFilteredUserRows.map(({ user, index }) => (
                              <tr
                                key={`user-row-${index}-${user.name}`}
                                className={`clickable-row ${selectedSingleIndex === index ? "clickable-row-selected" : ""}`}
                                role="button"
                                tabIndex={0}
                                onClick={() => openEditForm(index)}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter" || event.key === " ") {
                                    event.preventDefault();
                                    openEditForm(index);
                                  }
                                }}
                              >
                                <td>
                                  <strong className="call-number-text">{user.name || "—"}</strong>
                                </td>
                                <td>
                                  <span className="department-apparatus-field">{user.username || "—"}</span>
                                </td>
                                <td>
                                  <span className="department-apparatus-field">{user.userType || "—"}</span>
                                </td>
                                <td>
                                  <span className="department-apparatus-field">
                                    {(user.id && personnelDetailsByUserId[user.id]?.email) || "—"}
                                  </span>
                                </td>
                                <td>
                                  <span className="department-apparatus-field">
                                    {(user.id && formatPhone(personnelDetailsByUserId[user.id]?.phone)) || "—"}
                                  </span>
                                </td>
                                <td>
                                  <div className="department-editor-toolbar-actions">
                                    <button
                                      type="button"
                                      className="secondary-button compact-button"
                                      onClick={(event) => {
                                        event.preventDefault();
                                        event.stopPropagation();
                                        void resetUserPassword(index);
                                      }}
                                    >
                                      Reset Password
                                    </button>
                                    {pendingDeleteUserIndex === index ? (
                                      <>
                                        <button
                                          type="button"
                                          className="secondary-button compact-button"
                                          disabled={isDeletingUser}
                                          onClick={(event) => {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            void deleteUserAtIndex(index);
                                          }}
                                        >
                                          {isDeletingUser ? "Deleting..." : "Confirm delete"}
                                        </button>
                                        <button
                                          type="button"
                                          className="secondary-button compact-button"
                                          disabled={isDeletingUser}
                                          onClick={(event) => {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            setPendingDeleteUserIndex(null);
                                          }}
                                        >
                                          Cancel
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        className="secondary-button compact-button"
                                        onClick={(event) => {
                                          event.preventDefault();
                                          event.stopPropagation();
                                          setPendingDeleteUserIndex(index);
                                          setStatusMessage(
                                            "Confirm delete removes this sign-in account. Calendar assignments already saved stay.",
                                          );
                                        }}
                                      >
                                        Delete
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : isSchedulerApparatusEditor ? (
                  <div className="department-apparatus-list-wrapper">
                    <div className="scheduler-apparatus-form">
                      <div className="scheduler-apparatus-main-row">
                        <label>
                          Apparatus
                          <input type="text" value={schedulerApparatusDraft.apparatus} readOnly />
                        </label>
                        <label>
                          Min Personnel
                          <input
                            type="number"
                            min={0}
                            value={schedulerApparatusDraft.minimumPersonnel}
                            onChange={(event) =>
                              setSchedulerApparatusDraft((previous) => ({
                                ...previous,
                                minimumPersonnel: Number.parseInt(event.target.value, 10) || 0,
                              }))
                            }
                          />
                        </label>
                        <label>
                          Max Personnel
                          <input
                            type="number"
                            min={1}
                            value={schedulerApparatusDraft.maximumPersonnel}
                            onChange={(event) =>
                              setSchedulerApparatusDraft((previous) => ({
                                ...previous,
                                maximumPersonnel: Number.parseInt(event.target.value, 10) || 1,
                              }))
                            }
                          />
                        </label>
                        <label>
                          Station
                          <NerisFlatSingleOptionSelect
                            inputId="scheduler-apparatus-station-inline"
                            value={schedulerApparatusDraft.station}
                            options={stationNames.map((s) => ({ value: s, label: s }))}
                            onChange={(nextValue) =>
                              setSchedulerApparatusDraft((previous) => ({ ...previous, station: nextValue }))
                            }
                            placeholder="Select station"
                            searchPlaceholder="Search stations..."
                            allowClear
                            usePortal
                          />
                        </label>
                      </div>
                      <SeatRequirementFields
                        idPrefix="scheduler-apparatus-inline"
                        minimumPersonnel={schedulerApparatusDraft.minimumPersonnel}
                        requirements={schedulerApparatusDraft.personnelRequirements}
                        qualifications={personnelQualifications}
                        onChange={(next) =>
                          setSchedulerApparatusDraft((previous) => ({
                            ...previous,
                            personnelRequirements: next,
                          }))
                        }
                      />
                      <div className="scheduler-apparatus-look-row">
                        <div className="scheduler-apparatus-look-group">
                          <span className="field-hint">Schedule label icon</span>
                          <div className="scheduler-apparatus-icon-choices" role="group" aria-label="Schedule label icon">
                            {SCHEDULE_ROW_ICON_OPTIONS.map((choice) => {
                              const selected = schedulerApparatusDraft.scheduleLabelIcon === choice.id;
                              return (
                                <button
                                  key={`inline-icon-${choice.id}`}
                                  type="button"
                                  className={`scheduler-apparatus-icon-choice${selected ? " scheduler-apparatus-icon-choice-selected" : ""}`}
                                  aria-pressed={selected}
                                  title={choice.label}
                                  onClick={() =>
                                    setSchedulerApparatusDraft((previous) => ({
                                      ...previous,
                                      scheduleLabelIcon: selected ? "" : choice.id,
                                    }))
                                  }
                                >
                                  <ScheduleRowLabelIcon icon={choice.id} />
                                  <span>{choice.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div className="scheduler-apparatus-look-group">
                          <span className="field-hint">Schedule label color</span>
                          <div className="qualification-color-choices" role="group" aria-label="Schedule label color">
                            {QUALIFICATION_COLOR_OPTIONS.map((choice) => {
                              const selected = schedulerApparatusDraft.scheduleLabelColor === choice.id;
                              return (
                                <button
                                  key={`inline-color-${choice.id}`}
                                  type="button"
                                  className={`qualification-color-swatch${selected ? " qualification-color-swatch-selected" : ""}`}
                                  style={{ backgroundColor: choice.hex }}
                                  aria-label={`${choice.label}${selected ? ", selected" : ""}`}
                                  aria-pressed={selected}
                                  title={choice.label}
                                  onClick={() =>
                                    setSchedulerApparatusDraft((previous) => ({
                                      ...previous,
                                      scheduleLabelColor: selected ? "" : choice.id,
                                    }))
                                  }
                                />
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                    <p className="field-hint" style={{ marginTop: "0.35rem" }}>
                      Click an apparatus in the list to edit it here. Use Import Apparatus to add trucks from Department Apparatus.
                    </p>
                    <div className="department-editor-toolbar-actions">
                      <button type="button" className="primary-button compact-button" onClick={saveSchedulerApparatusForm}>
                        {editingIndex === null ? "Save" : "Update"}
                      </button>
                      {editingIndex !== null && editingIndex >= 0 ? (
                        <button
                          type="button"
                          className="secondary-button compact-button"
                          onClick={deleteSchedulerApparatusFormEntry}
                        >
                          Delete
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="secondary-button compact-button"
                        onClick={() => setIsImportApparatusModalOpen(true)}
                      >
                        Import Apparatus
                      </button>
                    </div>
                    <div className="table-wrapper scheduler-apparatus-table-wrapper">
                      <table>
                        <thead>
                          <tr>
                            <th style={{ width: "42px" }} aria-label="Drag handle" />
                            <th>Apparatus</th>
                            <th>
                              <div
                                className="department-scheduler-apparatus-grid-line department-personnel-grid-header"
                                style={schedulerApparatusGridStyle}
                              >
                                {SCHEDULER_APPARATUS_GRID_FIELD_ORDER.map((fieldId, idx) => {
                                  const label =
                                    fieldId === "minPersonnel"
                                      ? "Min Personnel"
                                      : fieldId === "maxPersonnel"
                                        ? "Max Personnel"
                                      : fieldId === "personnelRequirements"
                                        ? "Minimum Requirements"
                                        : "Station";
                                  return (
                                    <span
                                      key={`scheduler-apparatus-header-${fieldId}`}
                                      className="department-apparatus-field department-apparatus-header-field"
                                    >
                                      <span className="department-apparatus-header-label">{label}</span>
                                      {idx < SCHEDULER_APPARATUS_GRID_FIELD_ORDER.length - 1 ? (
                                        <span
                                          className="dispatch-column-resizer"
                                          role="separator"
                                          aria-label={`Resize ${label} column`}
                                          aria-orientation="vertical"
                                          onPointerDown={(event) =>
                                            startSchedulerApparatusFieldResize(fieldId, event)
                                          }
                                          title={`Drag to resize ${label}`}
                                        >
                                          |
                                        </span>
                                      ) : null}
                                    </span>
                                  );
                                })}
                              </div>
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {schedulerApparatusRecords.length === 0 ? (
                            <tr>
                              <td colSpan={3} className="department-apparatus-empty">
                                No scheduler apparatus yet. Click Import Apparatus to add rows.
                              </td>
                            </tr>
                          ) : (
                            schedulerApparatusRecords.map((entry, index) => (
                              <tr
                                key={`scheduler-apparatus-${index}-${entry.apparatus}`}
                                className={`clickable-row ${selectedSingleIndex === index ? "clickable-row-selected" : ""}`}
                                draggable
                                onDragStart={() => setDragSchedulerApparatusIndex(index)}
                                onDragEnd={() => setDragSchedulerApparatusIndex(null)}
                                onDragOver={(event) => event.preventDefault()}
                                onDrop={() => handleSchedulerApparatusDrop(index)}
                                role="button"
                                tabIndex={0}
                                onClick={() => openEditForm(index)}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter" || event.key === " ") {
                                    event.preventDefault();
                                    openEditForm(index);
                                  }
                                }}
                              >
                                <td>
                                  <span className="drag-handle" aria-hidden="true">
                                    <span />
                                    <span />
                                    <span />
                                  </span>
                                </td>
                                <td>
                                  <strong className="call-number-text">{entry.apparatus || "—"}</strong>
                                </td>
                                <td>
                                  <div className="dispatch-info-cell">
                                    <div
                                      className="department-scheduler-apparatus-grid-line"
                                      style={schedulerApparatusGridStyle}
                                    >
                                      <span className="department-apparatus-field">{String(entry.minimumPersonnel)}</span>
                                      <span className="department-apparatus-field">{String(entry.maximumPersonnel)}</span>
                                      <span className="department-apparatus-field">
                                        {entry.personnelRequirements.length > 0 ? entry.personnelRequirements.join(", ") : "—"}
                                      </span>
                                      <span className="department-apparatus-field">{entry.station || "—"}</span>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : isSchedulerPersonnelEditor ? (
                  <div className="department-apparatus-list-wrapper">
                      <div className="department-editor-toolbar-actions" style={{ marginBottom: "0.5rem" }}>
                        <input
                          type="search"
                          className="fu-search-input"
                          value={personnelSearchQuery}
                          onChange={(event) => setPersonnelSearchQuery(event.target.value)}
                          placeholder="Search personnel by name, shift, apparatus, station, or qualification..."
                          aria-label="Search personnel"
                        />
                      </div>
                      <div className="table-wrapper scheduler-personnel-table-wrapper">
                        <table>
                          <thead>
                            <tr>
                              <th>
                                <button
                                  type="button"
                                  className={`table-sort-button ${personnelSortColumn === "name" ? "table-sort-button-active" : ""}`}
                                  onClick={() => handlePersonnelSort("name")}
                                  aria-label="Sort personnel by name"
                                >
                                  <span>Name</span>
                                  {personnelSortColumn === "name" ? (
                                    <span
                                      className={`table-sort-glyph table-sort-glyph-${personnelSortDirection}`}
                                      aria-hidden="true"
                                    >
                                      <span />
                                      <span />
                                      <span />
                                    </span>
                                  ) : null}
                                </button>
                              </th>
                              <th>
                                <div
                                  className="department-personnel-grid-line--four department-personnel-grid-header"
                                  style={schedulerPersonnelGridStyle}
                                >
                                  {SCHEDULER_PERSONNEL_GRID_FIELD_ORDER.map((fieldId, idx) => {
                                    const label =
                                      fieldId === "shift"
                                        ? "Shift"
                                        : fieldId === "apparatusAssignment"
                                          ? "Apparatus"
                                          : fieldId === "station"
                                            ? "Station"
                                            : "Qualifications";
                                    return (
                                      <span
                                        key={`scheduler-personnel-header-${fieldId}`}
                                        className="department-apparatus-field department-apparatus-header-field"
                                      >
                                        <button
                                          type="button"
                                          className={`table-sort-button table-sort-button-inline ${personnelSortColumn === fieldId ? "table-sort-button-active" : ""}`}
                                          onClick={() => handlePersonnelSort(fieldId)}
                                          aria-label={`Sort personnel by ${label}`}
                                        >
                                          <span className="department-apparatus-header-label">{label}</span>
                                          {personnelSortColumn === fieldId ? (
                                            <span
                                              className={`table-sort-glyph table-sort-glyph-${personnelSortDirection}`}
                                              aria-hidden="true"
                                            >
                                              <span />
                                              <span />
                                              <span />
                                            </span>
                                          ) : null}
                                        </button>
                                        {idx < SCHEDULER_PERSONNEL_GRID_FIELD_ORDER.length - 1 ? (
                                          <span
                                            className="dispatch-column-resizer"
                                            role="separator"
                                            aria-label={`Resize ${label} column`}
                                            aria-orientation="vertical"
                                            onPointerDown={(event) =>
                                              startSchedulerPersonnelFieldResize(fieldId, event)
                                            }
                                            title={`Drag to resize ${label}`}
                                          >
                                            |
                                          </span>
                                        ) : null}
                                      </span>
                                    );
                                  })}
                                </div>
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {sortedFilteredPersonnelRows.length === 0 ? (
                              <tr>
                                <td colSpan={2} className="department-apparatus-empty">
                                  {personnelRecords.length === 0
                                    ? "No personnel yet. Add users first in Admin Functions -> Personnel Management."
                                    : "No personnel match the search."}
                                </td>
                              </tr>
                            ) : (
                              sortedFilteredPersonnelRows.map(({ personnel, index }) => (
                                <tr
                                  key={`personnel-row-${index}-${personnel.name}`}
                                  className={`clickable-row ${selectedSingleIndex === index ? "clickable-row-selected" : ""}`}
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => openEditForm(index)}
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter" || event.key === " ") {
                                      event.preventDefault();
                                      openEditForm(index);
                                    }
                                  }}
                                >
                                  <td>
                                    <strong className="call-number-text">{personnel.name || "—"}</strong>
                                  </td>
                                  <td>
                                    <div className="dispatch-info-cell">
                                      <div
                                        className="department-personnel-grid-line--four"
                                        style={schedulerPersonnelGridStyle}
                                      >
                                        <span className="department-apparatus-field">{personnel.shift || "—"}</span>
                                        <span className="department-apparatus-field">
                                          {personnel.apparatusAssignment || "—"}
                                          {personnel.seatRole ? ` · ${personnelSeatRoleLabel(personnel.seatRole)}` : ""}
                                        </span>
                                        <span className="department-apparatus-field">{personnel.station || "—"}</span>
                                        <span className="department-apparatus-field">
                                          {personnel.qualifications.length > 0 ? personnel.qualifications.join(", ") : "—"}
                                        </span>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                ) : (isApparatusEditor || isStationsEditor) && isMultiEditMode ? (
                  <select
                    multiple
                    className="department-select-box department-select-multi"
                    value={selectedMultiIndices.map((index) => String(index))}
                    onChange={setSelectionFromMultiSelect}
                  >
                    {(isApparatusEditor ? apparatusNames : stationNames).map((entry, index) => (
                      <option key={`collection-multi-${entry}-${index}`} value={String(index)}>
                        {entry}
                      </option>
                    ))}
                  </select>
                ) : !isMultiEditMode && isApparatusEditor ? (
                    <div className="department-apparatus-list-wrapper">
                      <div className="department-apparatus-list-header">
                        {isApparatusFieldEditorOpen ? (
                          <button
                            type="button"
                            className="primary-button compact-button"
                            onClick={() => setIsApparatusFieldEditorOpen(false)}
                          >
                            Save
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="link-button"
                            onClick={() => setIsApparatusFieldEditorOpen(true)}
                          >
                            Edit
                          </button>
                        )}
                      </div>
                      {isApparatusFieldEditorOpen ? (
                        <div className="field-editor-panel">
                          <p>Drag rows using the handle to reorder apparatus list columns.</p>
                          <ul className="drag-order-list">
                            {apparatusFieldOrder.map((fieldId) => (
                              <li
                                key={`apparatus-order-${fieldId}`}
                                draggable
                                onDragStart={() => setDragApparatusFieldId(fieldId)}
                                onDragEnd={() => setDragApparatusFieldId(null)}
                                onDragOver={(event) => event.preventDefault()}
                                onDrop={() => handleApparatusFieldDrop(fieldId)}
                              >
                                <div className="drag-order-row">
                                  <span>{apparatusFieldLabelById[fieldId]}</span>
                                  <span className="drag-handle" aria-hidden="true">
                                    <span />
                                    <span />
                                    <span />
                                  </span>
                                </div>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      <div className="table-wrapper">
                        <table>
                          <thead>
                            <tr>
                              <th>Unit ID</th>
                              <th>
                                <div
                                  className="department-apparatus-grid-line department-apparatus-grid-header"
                                  style={apparatusGridStyle}
                                >
                                  {apparatusFieldOrder.map((fieldId, idx) => (
                                    <span
                                      key={`apparatus-header-${fieldId}`}
                                      className={`department-apparatus-field department-apparatus-header-field`}
                                    >
                                      <span className="department-apparatus-header-label">
                                        {apparatusFieldLabelById[fieldId]}
                                      </span>
                                      {idx < apparatusFieldOrder.length - 1 ? (
                                        <span
                                          className="dispatch-column-resizer"
                                          role="separator"
                                          aria-label={`Resize ${apparatusFieldLabelById[fieldId]} column`}
                                          aria-orientation="vertical"
                                          onPointerDown={(event) => startApparatusFieldResize(fieldId, event)}
                                          title={`Drag to resize ${apparatusFieldLabelById[fieldId]}`}
                                        >
                                          |
                                        </span>
                                      ) : null}
                                    </span>
                                  ))}
                                </div>
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {sortedApparatusRecords.length === 0 ? (
                              <tr>
                                <td colSpan={2} className="department-apparatus-empty">
                                  No apparatus units. Click Add to create one.
                                </td>
                              </tr>
                            ) : (
                            sortedApparatusRecords.map((apparatus) => {
                              const originalIndex = apparatusRecords.findIndex((a) => a === apparatus);
                              return (
                              <tr
                                key={`apparatus-row-${originalIndex}-${apparatus.unitId}`}
                                className={`clickable-row ${selectedSingleIndex === originalIndex ? "clickable-row-selected" : ""}`}
                                role="button"
                                tabIndex={0}
                                onClick={() => openEditForm(originalIndex)}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter" || event.key === " ") {
                                    event.preventDefault();
                                    openEditForm(originalIndex);
                                  }
                                }}
                              >
                                <td>
                                  <strong className="call-number-text">{apparatus.unitId || "—"}</strong>
                                </td>
                                <td>
                                  <div className="dispatch-info-cell">
                                    <div className="department-apparatus-grid-line" style={apparatusGridStyle}>
                                      {apparatusFieldOrder.map((fieldId) => (
                                        <span
                                          key={`apparatus-${originalIndex}-${fieldId}`}
                                          className="department-apparatus-field"
                                        >
                                          {getApparatusFieldValue(apparatus, fieldId)}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                </td>
                              </tr>
                              );
                            })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : !isMultiEditMode && isStationsEditor ? (
                    <div className="department-apparatus-list-wrapper">
                      <div className="table-wrapper">
                        <table>
                          <thead>
                            <tr>
                              <th>Station Name</th>
                              <th>
                                <div className="department-station-grid-line department-station-grid-header">
                                  <span>Address</span>
                                  <span>City</span>
                                  <span>State</span>
                                  <span>Phone</span>
                                  <span>Mobile Phone</span>
                                </div>
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {sortedStationRecords.length === 0 ? (
                              <tr>
                                <td colSpan={2} className="department-apparatus-empty">
                                  No stations. Click Add to create one.
                                </td>
                              </tr>
                            ) : (
                              sortedStationRecords.map((station) => {
                                const originalIndex = stationRecords.findIndex((s) => s === station);
                                return (
                                <tr
                                  key={`station-row-${originalIndex}-${station.name}`}
                                  className={`clickable-row ${selectedSingleIndex === originalIndex ? "clickable-row-selected" : ""}`}
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => openEditForm(originalIndex)}
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter" || event.key === " ") {
                                      event.preventDefault();
                                      openEditForm(originalIndex);
                                    }
                                  }}
                                >
                                  <td>
                                    <strong className="call-number-text">{station.name || "—"}</strong>
                                  </td>
                                  <td>
                                    <div className="dispatch-info-cell">
                                      <div className="department-station-grid-line">
                                        <span className="department-apparatus-field">{station.address || "—"}</span>
                                        <span className="department-apparatus-field">{station.city || "—"}</span>
                                        <span className="department-apparatus-field">{station.state || "—"}</span>
                                        <span className="department-apparatus-field">{station.phone || "—"}</span>
                                        <span className="department-apparatus-field">{station.mobilePhone || "—"}</span>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : null}
              </>
            ) : null}

            {isShiftEditor ? (
              <>
                <div className="shift-segment-target-row">
                  <span className="shift-segment-target-label">
                    Show segmented shift times in
                    <button
                      type="button"
                      className="shift-segment-help-button"
                      aria-label="This is only for a normal split shift, such as one person from 08:00 to 15:00. Overtime hours are chosen in Overtime Setup."
                    >
                      <span className="shift-segment-help-mark" aria-hidden="true">i</span>
                      <span className="shift-segment-help-bubble" role="tooltip">
                        This is only for a normal split shift, such as one person from 08:00 to 15:00. Overtime hours are chosen in Overtime Setup.
                      </span>
                    </button>
                  </span>
                  <select
                    aria-label="Show segmented shift times in"
                    value={segmentSummaryTarget}
                    onChange={(event) => {
                      setSegmentSummaryTarget(event.target.value === "trades" ? "trades" : "info");
                      setAutoSaveTick((previous) => previous + 1);
                      setStatusMessage("Auto-saved.");
                    }}
                  >
                    <option value="info">Info</option>
                    <option value="trades">Trades</option>
                  </select>
                </div>
                <div className="shift-information-core-fields">
                  <label>
                    Shift Name
                    <input type="text" value={shiftDraft.shiftType} onChange={(event) => setShiftDraft((previous) => ({ ...previous, shiftType: event.target.value }))} />
                  </label>
                  <label>
                    Start Time
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="0700"
                      maxLength={4}
                      value={shiftStartTimeFieldValue(shiftDraft.startTime)}
                      onChange={(event) =>
                        setShiftDraft((previous) => ({
                          ...previous,
                          startTime: event.target.value.replace(/\D/g, "").slice(0, 4),
                        }))
                      }
                      onBlur={() =>
                        setShiftDraft((previous) => {
                          const startTime = normalizeShiftStartTime(previous.startTime);
                          return startTime ? { ...previous, startTime } : previous;
                        })
                      }
                    />
                  </label>
                  <label>
                    Shift Duration
                    <input
                      type="number"
                      min={0}
                      value={shiftDraft.shiftDuration}
                      onChange={(event) =>
                        setShiftDraft((previous) => ({
                          ...previous,
                          shiftDuration: Number.parseInt(event.target.value, 10) || 0,
                        }))
                      }
                    />
                  </label>
                  <label>
                    Recurrence
                    <select value={shiftDraft.recurrence} onChange={(event) => setShiftDraft((previous) => ({ ...previous, recurrence: event.target.value as ShiftRecurrencePreset }))}>
                      {SHIFT_RECURRENCE_PRESET_OPTIONS.map((option) => (
                        <option key={`shift-rec-${option}`} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Rotation Starts On
                    <input
                      type="date"
                      value={shiftDraft.rotationStartsOn}
                      onChange={(event) =>
                        setShiftDraft((previous) => ({
                          ...previous,
                          rotationStartsOn: event.target.value,
                        }))
                      }
                    />
                  </label>
                </div>
                <div className="department-edit-grid">
                  {shiftDraft.recurrence === "Custom" ? (
                    <label>
                      Custom type
                      <select
                        value={shiftDraft.recurrenceCustomMode}
                        onChange={(event) =>
                          setShiftDraft((previous) => ({
                            ...previous,
                            recurrenceCustomMode: event.target.value === "weekdays" ? "weekdays" : "interval",
                          }))
                        }
                      >
                        <option value="interval">Every N days</option>
                        <option value="weekdays">Selected weekdays</option>
                      </select>
                    </label>
                  ) : null}
                  {shiftDraft.recurrence === "Custom" && shiftDraft.recurrenceCustomMode !== "weekdays" ? (
                    <label>
                      Every N days
                      <input
                        type="number"
                        min={1}
                        value={shiftDraft.recurrenceCustomValue}
                        onChange={(event) => setShiftDraft((previous) => ({ ...previous, recurrenceCustomValue: event.target.value }))}
                      />
                    </label>
                  ) : null}
                  {shiftDraft.recurrence === "Custom" && shiftDraft.recurrenceCustomMode === "weekdays" ? (
                    <div className="weekday-choice-row">
                      {WEEKDAY_CHOICES.map((choice) => {
                        const checked = shiftDraft.recurrenceWeekdays.includes(choice.day);
                        return (
                          <label key={`weekday-${choice.day}`}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setShiftDraft((previous) => ({
                                  ...previous,
                                  recurrenceWeekdays: checked
                                    ? previous.recurrenceWeekdays.filter((day) => day !== choice.day)
                                    : [...previous.recurrenceWeekdays, choice.day],
                                }))
                              }
                            />
                            {choice.label}
                          </label>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
                <div className="department-editor-toolbar-actions">
                  <button type="button" className="primary-button compact-button" onClick={addShiftInformationEntry}>
                    {editingIndex === null ? "Add Shift Information" : "Save Shift Information"}
                  </button>
                  {editingIndex !== null ? (
                    <button
                      type="button"
                      className="secondary-button compact-button"
                      onClick={() => {
                        setShiftInformationEntries((previous) =>
                          previous.filter((_, index) => index !== editingIndex),
                        );
                        setEditingIndex(null);
                        setSelectedSingleIndex(null);
                        setShiftDraft(EMPTY_SHIFT_DRAFT);
                        setAutoSaveTick((previous) => previous + 1);
                        setStatusMessage("Auto-saved.");
                      }}
                    >
                      Delete
                    </button>
                  ) : null}
                  {editingIndex !== null ? (
                    <button
                      type="button"
                      className="secondary-button compact-button"
                      onClick={() => {
                        setEditingIndex(null);
                        setSelectedSingleIndex(null);
                        setShiftDraft(EMPTY_SHIFT_DRAFT);
                      }}
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
                <div className="department-apparatus-list-wrapper">
                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th>Shift Name</th>
                          <th>
                            <div className="department-shift-grid-line department-shift-grid-header">
                              <span>Start Time</span>
                              <span>Duration</span>
                              <span>Recurrence</span>
                            </div>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {shiftInformationEntries.length === 0 ? (
                          <tr>
                            <td colSpan={2} className="department-apparatus-empty">
                              No shift entries yet. Use the form above to add one.
                            </td>
                          </tr>
                        ) : (
                          shiftInformationEntries.map((entry, index) => {
                            const recurrenceLabel = recurrenceDisplayLabel(entry);
                            const rotationLabel = formatMonthDayYear(entry.rotationStartsOn);
                            const recurrenceText = rotationLabel ? `${recurrenceLabel} · ${rotationLabel}` : recurrenceLabel;
                            return (
                              <tr
                                key={`shift-row-${index}-${entry.shiftType}`}
                                className={`clickable-row ${selectedSingleIndex === index ? "clickable-row-selected" : ""}`}
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                  setSelectedSingleIndex(index);
                                  setEditingIndex(index);
                                  setShiftDraft(normalizeShiftDraft(entry));
                                }}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter" || event.key === " ") {
                                    event.preventDefault();
                                    setSelectedSingleIndex(index);
                                    setEditingIndex(index);
                                    setShiftDraft(normalizeShiftDraft(entry));
                                  }
                                }}
                              >
                                <td>
                                  <strong className="call-number-text">{entry.shiftType || "—"}</strong>
                                </td>
                                <td>
                                  <div className="dispatch-info-cell">
                                    <div className="department-shift-grid-line">
                                      <span className="department-apparatus-field">
                                        {formatShiftStartTime(entry.startTime)}
                                      </span>
                                      <span className="department-apparatus-field">{String(entry.shiftDuration)}</span>
                                      <span className="department-apparatus-field">{recurrenceText}</span>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : null}

            {isAdditionalFieldsEditor ? (
              <>
                <div className="additional-field-form">
                  <label>
                    Field name
                    <input
                      type="text"
                      value={additionalFieldDraft.fieldName}
                      onChange={(event) =>
                        setAdditionalFieldDraft((previous) => ({
                          ...previous,
                          fieldName: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label>
                    <span className="shift-segment-target-label">
                      Rows visible
                      <button
                        type="button"
                        className="shift-segment-help-button"
                        aria-label={`Rows visible is how many empty rows start on the schedule. The usual value is 1. Use 0 when that field should not offer a blank row to type in. Maximum rows is the most a day can open. Info, Trades, and Injury stay in this list. Hide them if you do not want them on the schedule. ${
                          kellyRotationEnabled
                            ? "Kelly Day stays in this list while Enable Kelly Rotation is on."
                            : "Kelly Day is hidden until Enable Kelly Rotation is turned on in Schedule Setup."
                        }`}
                      >
                        <span className="shift-segment-help-mark" aria-hidden="true">i</span>
                        <span className="shift-segment-help-bubble" role="tooltip">
                          Rows visible is how many empty rows start on the schedule. The usual value is 1. Use 0 when that field should not offer a blank row to type in. Maximum rows is the most a day can open. Info, Trades, and Injury stay in this list. Hide them if you do not want them on the schedule.
                          {kellyRotationEnabled
                            ? " Kelly Day stays in this list while Enable Kelly Rotation is on."
                            : " Kelly Day is hidden until Enable Kelly Rotation is turned on in Schedule Setup."}
                        </span>
                      </button>
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={additionalFieldDraft.rowsVisible}
                      onChange={(event) =>
                        setAdditionalFieldDraft((previous) => {
                          const parsed = Number.parseInt(event.target.value, 10);
                          const rowsVisible = Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
                          return {
                            ...previous,
                            rowsVisible,
                            maximumRows: Math.max(rowsVisible, previous.maximumRows),
                            numberOfSlots: Math.max(rowsVisible, previous.maximumRows),
                          };
                        })
                      }
                    />
                  </label>
                  <label>
                    Maximum rows
                    <input
                      type="number"
                      min={1}
                      value={additionalFieldDraft.maximumRows}
                      onChange={(event) =>
                        setAdditionalFieldDraft((previous) => {
                          const maximumRows = Math.max(1, Number.parseInt(event.target.value, 10) || 1);
                          const rowsVisible = Math.min(previous.rowsVisible, maximumRows);
                          return {
                            ...previous,
                            rowsVisible,
                            maximumRows,
                            numberOfSlots: maximumRows,
                          };
                        })
                      }
                    />
                  </label>
                  <label>
                    Type
                    <select
                      value={additionalFieldDraft.valueMode}
                      onChange={(event) =>
                        setAdditionalFieldDraft((previous) => ({
                          ...previous,
                          valueMode: (event.target.value as AdditionalFieldValueMode) || "personnel",
                          personnelOverride:
                            event.target.value === "text" ? false : previous.personnelOverride,
                          segmentedModeEnabled:
                            event.target.value === "text" ? false : previous.segmentedModeEnabled,
                          segmentDisplayIn:
                            event.target.value === "text" ? "none" : previous.segmentDisplayIn,
                        }))
                      }
                    >
                      <option value="text">Text</option>
                      <option value="personnel">Personnel</option>
                    </select>
                  </label>
                  <div className="additional-field-checks">
                  <label className="field-hint additional-field-check" title="When checked, a person placed here is taken off the apparatus for those hours. The apparatus keeps them only for the hours outside this row.">
                    <input
                      type="checkbox"
                      checked={
                        additionalFieldDraft.valueMode === "personnel" &&
                        additionalFieldDraft.personnelOverride
                      }
                      disabled={additionalFieldDraft.valueMode !== "personnel"}
                      onChange={(event) =>
                        setAdditionalFieldDraft((previous) => ({
                          ...previous,
                          personnelOverride: event.target.checked,
                        }))
                      }
                    />
                    Apparatus override
                  </label>
                  <label className="field-hint additional-field-check" title="Lets this personnel row be split into timed pieces, such as part of a shift, instead of the whole shift.">
                    <input
                      type="checkbox"
                      checked={
                        additionalFieldDraft.valueMode === "personnel" &&
                        additionalFieldDraft.segmentedModeEnabled
                      }
                      disabled={additionalFieldDraft.valueMode !== "personnel"}
                      onChange={(event) =>
                        setAdditionalFieldDraft((previous) => ({
                          ...previous,
                          segmentedModeEnabled: event.target.checked,
                          segmentDisplayIn: event.target.checked ? previous.segmentDisplayIn : "none",
                        }))
                      }
                    />
                    Segmented mode
                  </label>
                  {additionalFieldDraft.valueMode === "personnel" &&
                  additionalFieldDraft.segmentedModeEnabled ? (
                  <label>
                    Show times in
                      <select
                        value={additionalFieldDraft.segmentDisplayIn}
                        onChange={(event) =>
                          setAdditionalFieldDraft((previous) => ({
                            ...previous,
                            segmentDisplayIn:
                              event.target.value === "info" || event.target.value === "trades"
                                ? event.target.value
                                : "none",
                          }))
                        }
                      >
                        <option value="none">Does not</option>
                        <option value="info">Info</option>
                        <option value="trades">Trades</option>
                      </select>
                    </label>
                  ) : null}
                  <label className="field-hint additional-field-check">
                    <input
                      type="checkbox"
                      checked={additionalFieldDraft.hidden}
                      onChange={(event) =>
                        setAdditionalFieldDraft((previous) => ({
                          ...previous,
                          hidden: event.target.checked,
                        }))
                      }
                    />
                    Hidden on the schedule
                  </label>
                  </div>
                  <button
                    type="button"
                    className="primary-button compact-button"
                    onClick={saveAdditionalField}
                  >
                    {editingAdditionalFieldIndex === null ? "Add" : "Update"}
                  </button>
                </div>
                <div className="department-qualifications-list-wrapper">
                  <div className="table-wrapper">
                    <table className="additional-fields-table">
                      <thead>
                        <tr>
                          <th style={{ width: "32px" }} aria-label="Drag to reorder" />
                          <th>Field name</th>
                          <th>Rows visible</th>
                          <th>Maximum rows</th>
                          <th>Type</th>
                          <th>Apparatus override</th>
                          <th>Segmented mode</th>
                          <th>Show times in</th>
                          <th>On schedule</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {additionalFieldRecords.length === 0 ? (
                          <tr>
                            <td colSpan={10} className="department-apparatus-empty">
                              No additional fields. Add one above.
                            </td>
                          </tr>
                        ) : (
                          additionalFieldRecords.map((entry, index) => (
                            !kellyRotationEnabled && entry.id === KELLY_DAY_ADDITIONAL_FIELD_ID
                              ? null
                              : (
                            <tr
                              key={`additional-field-${entry.id}-${index}`}
                              className={`clickable-row ${
                                editingAdditionalFieldIndex === index ? "clickable-row-selected" : ""
                              }`}
                              draggable
                              onDragStart={() => setDragAdditionalFieldIndex(index)}
                              onDragEnd={() => setDragAdditionalFieldIndex(null)}
                              onDragOver={(event) => event.preventDefault()}
                              onDrop={() => handleAdditionalFieldDrop(index)}
                              role="button"
                              tabIndex={0}
                              onClick={() => {
                                setEditingAdditionalFieldIndex(index);
                                setAdditionalFieldDraft(entry);
                              }}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                  event.preventDefault();
                                  setEditingAdditionalFieldIndex(index);
                                  setAdditionalFieldDraft(entry);
                                }
                              }}
                            >
                              <td
                                className="department-qualification-drag-cell"
                                onClick={(event) => event.stopPropagation()}
                              >
                                <span className="drag-handle" aria-hidden="true">
                                  <span />
                                  <span />
                                  <span />
                                </span>
                              </td>
                              <td>
                                <strong className="call-number-text">{entry.fieldName || "—"}</strong>
                                {PROTECTED_ADDITIONAL_FIELD_IDS.has(entry.id) ? (
                                  <small className="field-hint" style={{ marginLeft: "0.45rem" }}>
                                    Required
                                  </small>
                                ) : null}
                              </td>
                              <td>{entry.rowsVisible}</td>
                              <td>{entry.maximumRows}</td>
                              <td>{entry.valueMode === "text" ? "Text" : "Personnel"}</td>
                              <td>{entry.valueMode === "personnel" && entry.personnelOverride ? "Yes" : "No"}</td>
                              <td>{entry.valueMode === "personnel" && entry.segmentedModeEnabled ? "Yes" : "No"}</td>
                              <td>
                                {entry.segmentDisplayIn === "info"
                                  ? "Info"
                                  : entry.segmentDisplayIn === "trades"
                                    ? "Trades"
                                    : "Does not"}
                              </td>
                              <td>{entry.hidden ? "Hidden" : "Shown"}</td>
                              <td>
                                {PROTECTED_ADDITIONAL_FIELD_IDS.has(entry.id) ? (
                                  <button
                                    type="button"
                                    className="secondary-button compact-button"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      setAdditionalFieldRecords((previous) =>
                                        previous.map((field, fieldIndex) =>
                                          fieldIndex === index
                                            ? { ...field, hidden: !field.hidden }
                                            : field,
                                        ),
                                      );
                                      setAutoSaveTick((tick) => tick + 1);
                                      setStatusMessage("Auto-saved.");
                                    }}
                                  >
                                    {entry.hidden ? "Show" : "Hide"}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="secondary-button compact-button"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      removeAdditionalField(index);
                                    }}
                                  >
                                    Remove
                                  </button>
                                )}
                              </td>
                            </tr>
                              )
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : null}

            {isOvertimeSetupEditor ? (
              <>
                <div className="overtime-setup-fields">
                  <div className="overtime-setup-fields-row">
                    <label className={allowScheduledOvertime ? undefined : "department-field-disabled"}>
                      Standard Overtime Slot (hours)
                      <input
                        type="number"
                        min={1}
                        value={standardOvertimeSlot}
                        disabled={!allowScheduledOvertime}
                        onChange={(event) =>
                          setStandardOvertimeSlot(
                            Math.max(1, Number.parseInt(event.target.value, 10) || 1),
                          )
                        }
                      />
                    </label>
                    <label className={allowScheduledOvertime ? undefined : "department-field-disabled"}>
                      Show overtime times in
                      <select
                        value={overtimeSummaryTarget}
                        disabled={!allowScheduledOvertime}
                        onChange={(event) =>
                          setOvertimeSummaryTarget(event.target.value === "trades" ? "trades" : "info")
                        }
                      >
                        <option value="info">Info</option>
                        <option value="trades">Trades</option>
                      </select>
                    </label>
                  </div>
                </div>
                <p className="field-hint" style={{ marginTop: "0.5rem" }}>
                  Allow Scheduled Overtime is in Schedule Setup. It keeps the OT checkbox on each split piece.
                  Show overtime times in chooses where a piece marked OT is listed. A normal split shift is chosen in Shift Information.
                  An empty split piece says OPEN in red. It says HIRE only when that piece’s OT box is checked.
                </p>
                <div className="department-editor-toolbar-actions">
                  <button
                    type="button"
                    className="primary-button compact-button"
                    onClick={() => {
                      setAutoSaveTick((previous) => previous + 1);
                      setStatusMessage("Auto-saved.");
                    }}
                  >
                    Save
                  </button>
                </div>
              </>
            ) : null}

            {isTradesSetupEditor ? (
              <>
                <div className="trades-settings-fields">
                  <label className="trades-settings-select">
                    Default calendar view
                    <select
                      className="fu-select"
                      value={scheduleDefaultCalendarView}
                      onChange={(event) => {
                        setScheduleDefaultCalendarView(parseDefaultCalendarView(event.target.value));
                        setAutoSaveTick((previous) => previous + 1);
                      }}
                    >
                      <option value="week">Week</option>
                      <option value="month">Month</option>
                    </select>
                  </label>
                  <p className="field-hint">
                    The view Personnel &gt; Schedule opens in for everyone in the department. Anyone can still switch views with the calendar button.
                  </p>
                  <label className="additional-field-check">
                    <input
                      type="checkbox"
                      checked={kellyRotationEnabled}
                      onChange={(event) => {
                        const enabled = event.target.checked;
                        setKellyRotationEnabled(enabled);
                        setAdditionalFieldRecords((previous) =>
                          previous.map((field) =>
                            field.id === KELLY_DAY_ADDITIONAL_FIELD_ID
                              ? { ...field, hidden: !enabled }
                              : field,
                          ),
                        );
                        setAutoSaveTick((previous) => previous + 1);
                      }}
                    />
                    Enable Kelly Rotation
                  </label>
                  <p className="field-hint">
                    When this is on, Kelly Rotation appears in Schedule Settings and Kelly Day appears in Additional Fields. When it is off, both stay hidden and Kelly Day is hidden on the schedule.
                  </p>
                  <label className="additional-field-check">
                    <input
                      type="checkbox"
                      checked={allowScheduledOvertime}
                      onChange={(event) => {
                        setAllowScheduledOvertime(event.target.checked);
                        setAutoSaveTick((previous) => previous + 1);
                      }}
                    />
                    Allow Scheduled Overtime
                  </label>
                  <p className="field-hint">
                    When this is on, Overtime Setup appears in Schedule Settings and each split piece can be marked OT. When it is off, Overtime Setup stays hidden.
                  </p>
                  <label className="additional-field-check">
                    <input
                      type="checkbox"
                      checked={tradeAdminApproval}
                      onChange={(event) => {
                        setTradeAdminApproval(event.target.checked);
                        setAutoSaveTick((previous) => previous + 1);
                      }}
                    />
                    Admin approval for trades
                  </label>
                  <p className="field-hint">
                    When this is on, the other person still has to accept. A sub admin, admin, or super admin must approve before the trade is final.
                  </p>
                  <label className="additional-field-check">
                    <input
                      type="checkbox"
                      checked={tradePaybackRequired}
                      onChange={(event) => {
                        setTradePaybackRequired(event.target.checked);
                        setAutoSaveTick((previous) => previous + 1);
                      }}
                    />
                    Payback required
                  </label>
                  <p className="field-hint">
                    New trade requests start with Payback required checked. The person sending the request can still turn it off for one request.
                  </p>
                  <label className="additional-field-check">
                    <input
                      type="checkbox"
                      checked={tradeCancelApproval}
                      onChange={(event) => {
                        setTradeCancelApproval(event.target.checked);
                        setAutoSaveTick((previous) => previous + 1);
                      }}
                    />
                    Require approval before cancelling a trade
                  </label>
                  <p className="field-hint">
                    When this is on, cancelling an accepted trade needs an administrator's approval before the schedule goes back.
                  </p>
                  <label className="additional-field-check">
                    <input
                      type="checkbox"
                      checked={tradeKellyDayAllowed}
                      onChange={(event) => {
                        setTradeKellyDayAllowed(event.target.checked);
                        setAutoSaveTick((previous) => previous + 1);
                      }}
                    />
                    Allow Kelly Day Trades
                  </label>
                  <p className="field-hint">
                    When this is on, members on the same shift can swap Kelly days. A shift commander must approve every Kelly day trade. When it is off, only hours can be traded.
                  </p>
                  <label className="additional-field-check">
                    <input
                      type="checkbox"
                      checked={allowPartialShift}
                      onChange={(event) => {
                        setAllowPartialShift(event.target.checked);
                        setAutoSaveTick((previous) => previous + 1);
                      }}
                    />
                    Allow for partial shift
                  </label>
                  <p className="field-hint">
                    When this is on, a user filling an open seat can ask to work part of the shift. A sub admin must approve those hours before they are added.
                  </p>
                  <label className="additional-field-check">
                    <input
                      type="checkbox"
                      checked={scheduleSelfScheduleAllowed}
                      onChange={(event) => {
                        setScheduleSelfScheduleAllowed(event.target.checked);
                        setAutoSaveTick((previous) => previous + 1);
                      }}
                    />
                    Allow members to self schedule
                  </label>
                  <p className="field-hint">
                    When this is off, members below sub admin can only view the schedule. They cannot open day blocks, fill open seats or remove themselves.
                  </p>
                </div>
              </>
            ) : null}

            {isQualificationsEditor ? (
              <>
                <div className="department-editor-add-row">
                  <input
                    type="text"
                    value={qualificationDraft}
                    onChange={(event) => setQualificationDraft(event.target.value)}
                    placeholder="Qualification name"
                  />
                  <button
                    type="button"
                    className="primary-button compact-button"
                    onClick={addQualification}
                  >
                    {editingQualificationIndex === null ? "Add" : "Update"}
                  </button>
                </div>
                <p className="field-hint" style={{ marginTop: "0.5rem", marginBottom: "0.25rem" }}>
                  Click a row to edit. Drag rows to reorder (order establishes hierarchy for scheduling).
                </p>
                <div className="department-qualifications-list-wrapper">
                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th style={{ width: "32px" }} aria-label="Drag to reorder" />
                          <th>Qualification</th>
                          <th>Admin override</th>
                          <th>Color</th>
                          <th style={{ width: "80px" }}>Order</th>
                          <th style={{ width: "90px" }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {personnelQualifications.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="department-apparatus-empty">
                              No qualifications. Add one above.
                            </td>
                          </tr>
                        ) : (
                          personnelQualifications.map((qualification, index) => (
                            <tr
                              key={`qualification-${qualification}-${index}`}
                              className={`clickable-row ${editingQualificationIndex === index ? "clickable-row-selected" : ""}`}
                              role="button"
                              tabIndex={0}
                              onClick={() => {
                                setEditingQualificationIndex(index);
                                setQualificationDraft(qualification);
                              }}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                  event.preventDefault();
                                  setEditingQualificationIndex(index);
                                  setQualificationDraft(qualification);
                                }
                              }}
                            >
                              <td
                                className="department-qualification-drag-cell"
                                onClick={(e) => e.stopPropagation()}
                                draggable
                                onDragStart={() => setDragQualificationIndex(index)}
                                onDragEnd={() => setDragQualificationIndex(null)}
                                onDragOver={(event) => event.preventDefault()}
                                onDrop={() => {
                                  if (dragQualificationIndex === null || dragQualificationIndex === index) {
                                    return;
                                  }
                                  setPersonnelQualifications((previous) => {
                                    const next = [...previous];
                                    const [moved] = next.splice(dragQualificationIndex, 1);
                                    if (!moved) {
                                      return previous;
                                    }
                                    next.splice(index, 0, moved);
                                    return next;
                                  });
                                  setDragQualificationIndex(null);
                                  setAutoSaveTick((previous) => previous + 1);
                                  setStatusMessage("Auto-saved.");
                                }}
                              >
                                <span className="drag-handle" aria-hidden="true">
                                  <span />
                                  <span />
                                  <span />
                                </span>
                              </td>
                              <td>
                                <strong className="call-number-text">{qualification || "—"}</strong>
                              </td>
                              <td className="qualification-override-cell" onClick={(event) => event.stopPropagation()}>
                                <label className="additional-field-check">
                                  <input
                                    type="checkbox"
                                    checked={personnelQualificationOverrides[qualification]?.enabled === true}
                                    onChange={(event) => {
                                      const enabled = event.target.checked;
                                      setPersonnelQualificationOverrides((previous) => {
                                        const next = { ...previous };
                                        if (!enabled) {
                                          delete next[qualification];
                                          return next;
                                        }
                                        next[qualification] = {
                                          enabled: true,
                                          lowerQualification: previous[qualification]?.lowerQualification ?? "",
                                        };
                                        return next;
                                      });
                                      setAutoSaveTick((previous) => previous + 1);
                                      setStatusMessage("Saved.");
                                    }}
                                  />
                                  Allow
                                </label>
                                {personnelQualificationOverrides[qualification]?.enabled ? (
                                  <select
                                    className="qualification-override-select"
                                    value={personnelQualificationOverrides[qualification]?.lowerQualification ?? ""}
                                    onChange={(event) => {
                                      const lowerQualification = event.target.value;
                                      setPersonnelQualificationOverrides((previous) => ({
                                        ...previous,
                                        [qualification]: { enabled: true, lowerQualification },
                                      }));
                                      setAutoSaveTick((previous) => previous + 1);
                                      setStatusMessage("Saved.");
                                    }}
                                  >
                                    <option value="">Lower qualification</option>
                                    {personnelQualifications
                                      .filter((candidate, candidateIndex) => candidateIndex > index && candidate !== qualification)
                                      .map((candidate) => (
                                        <option key={`${qualification}-lower-${candidate}`} value={candidate}>
                                          {candidate}
                                        </option>
                                      ))}
                                  </select>
                                ) : null}
                              </td>
                              <td onClick={(event) => event.stopPropagation()}>
                                <div className="qualification-color-choices" role="group" aria-label={`Color for ${qualification}`}>
                                  {QUALIFICATION_COLOR_OPTIONS.map((choice) => {
                                    const selected = personnelQualificationColors[qualification] === choice.id;
                                    return (
                                      <button
                                        key={`${qualification}-${choice.id}`}
                                        type="button"
                                        className={`qualification-color-swatch${selected ? " qualification-color-swatch-selected" : ""}`}
                                        style={{ backgroundColor: choice.hex }}
                                        aria-label={`${choice.label}${selected ? ", selected" : ""}`}
                                        aria-pressed={selected}
                                        title={choice.label}
                                        onClick={() => {
                                          setPersonnelQualificationColors((previous) => {
                                            const next = { ...previous };
                                            if (selected) delete next[qualification];
                                            else next[qualification] = choice.id;
                                            return next;
                                          });
                                          setAutoSaveTick((previous) => previous + 1);
                                          setStatusMessage("Auto-saved.");
                                        }}
                                      />
                                    );
                                  })}
                                </div>
                              </td>
                              <td style={{ color: "#64748b", fontSize: "0.82rem" }}>
                                {index + 1}
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="secondary-button compact-button"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    removeQualification(index);
                                  }}
                                >
                                  Remove
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : null}

            {isMutualAidEditor ? (
              <>
                <p className="field-hint" style={{ marginBottom: "0.75rem" }}>
                  Choose NERIS fire departments that may appear as mutual aid on NERIS reports. Local-only
                  entries (no NERIS ID) are for internal reference—they are{" "}
                  <strong>not</strong> sent to NERIS as fire-department aid.
                </p>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
                  <button
                    type="button"
                    className="secondary-button compact-button"
                    onClick={() => void loadMutualAidDirectoryOptions("Reloading…")}
                  >
                    Reload directory (cached)
                  </button>
                  <button
                    type="button"
                    className="secondary-button compact-button"
                    onClick={() => {
                      setMutualAidAdminKeyDraft("");
                      setMutualAidAdminKeyOpen(true);
                    }}
                  >
                    Refresh from NERIS…
                  </button>
                </div>
                {mutualAidNerisStatus ? (
                  <p className="field-hint" style={{ marginBottom: "0.75rem" }}>
                    {mutualAidNerisStatus}
                  </p>
                ) : null}
                <label className="field-hint" style={{ display: "block", marginBottom: "0.35rem" }}>
                  Mutual aid departments (NERIS ID) — grouped by state
                </label>
                <NerisGroupedOptionSelect
                  inputId="mutual-aid-departments"
                  value={mutualAidDepartmentSelections
                    .filter((s): s is Extract<MutualAidDepartmentSelection, { kind: "neris" }> => s.kind === "neris")
                    .map((s) => `${s.state}||${s.nerisId}`)
                    .join(",")}
                  options={mutualAidOptions.map((o) => ({
                    value: `${o.state ?? "Unknown"}||${o.id}`,
                    label: `${o.name} (${o.id})`,
                  }))}
                  onChange={(nextValue) => {
                    const idSet = new Set(
                      nextValue
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean)
                        .map((seg) => {
                          const parts = seg.split("||");
                          return parts.length >= 2 ? parts[1]!.trim() : (parts[0]?.trim() ?? "");
                        })
                        .filter(Boolean),
                    );
                    const localEntries = mutualAidDepartmentSelections.filter((s) => s.kind === "local");
                    const nerisEntries: MutualAidDepartmentSelection[] = Array.from(idSet).map((nerisId) => {
                      const opt = mutualAidOptions.find((o) => o.id === nerisId);
                      return {
                        kind: "neris",
                        nerisId,
                        name: opt?.name ?? nerisId,
                        state: opt?.state ?? "Unknown",
                      };
                    });
                    setMutualAidDepartmentSelections([...nerisEntries, ...localEntries]);
                    setAutoSaveTick((previous) => previous + 1);
                    setStatusMessage("Auto-saved.");
                  }}
                  mode="multi"
                  variant="entityByState"
                  placeholder="Select mutual aid department(s)"
                  searchPlaceholder="Search departments..."
                  showCheckboxes
                  usePortal
                />
                <div className="department-editor-add-row" style={{ marginTop: "1rem" }}>
                  <input
                    type="text"
                    value={localMutualAidName}
                    onChange={(e) => setLocalMutualAidName(e.target.value)}
                    placeholder="Local department name (no NERIS ID yet)"
                    style={{ flex: 1, minWidth: "200px" }}
                  />
                  <input
                    type="text"
                    value={localMutualAidState}
                    onChange={(e) => setLocalMutualAidState(e.target.value.toUpperCase().slice(0, 2))}
                    placeholder="ST"
                    maxLength={2}
                    style={{ width: "4rem" }}
                  />
                  <button
                    type="button"
                    className="primary-button compact-button"
                    onClick={() => {
                      const name = localMutualAidName.trim();
                      if (!name) {
                        setStatusMessage("Enter a name for the local department.");
                        return;
                      }
                      const st = localMutualAidState.trim().toUpperCase().slice(0, 2);
                      setMutualAidDepartmentSelections((prev) => [
                        ...prev,
                        { kind: "local", name, state: st || "—" },
                      ]);
                      setLocalMutualAidName("");
                      setLocalMutualAidState("");
                      setAutoSaveTick((previous) => previous + 1);
                      setStatusMessage("Auto-saved.");
                    }}
                  >
                    Add local
                  </button>
                </div>
                {mutualAidDepartmentSelections.some((s) => s.kind === "local") ? (
                  <div style={{ marginTop: "0.75rem" }}>
                    <p className="field-hint" style={{ marginBottom: "0.35rem" }}>
                      Local-only (not exported as NERIS FD aid)
                    </p>
                    <ul className="field-hint" style={{ listStyle: "disc", paddingLeft: "1.25rem" }}>
                      {mutualAidDepartmentSelections.map((s, idx) =>
                        s.kind !== "local" ? null : (
                          <li key={`local-aid-row-${idx}`}>
                            {s.name}
                            {s.state && s.state !== "—" ? ` (${s.state})` : ""}
                            <button
                              type="button"
                              className="link-button"
                              style={{ marginLeft: "0.5rem" }}
                              onClick={() => {
                                setMutualAidDepartmentSelections((prev) =>
                                  prev.filter((_, i) => i !== idx),
                                );
                                setAutoSaveTick((previous) => previous + 1);
                                setStatusMessage("Auto-saved.");
                              }}
                            >
                              Remove
                            </button>
                          </li>
                        ),
                      )}
                    </ul>
                  </div>
                ) : null}
                {mutualAidAdminKeyOpen ? (
                  <div
                    className="modal-overlay"
                    style={{
                      position: "fixed",
                      inset: 0,
                      background: "rgba(0,0,0,0.45)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      zIndex: 10000,
                    }}
                    role="presentation"
                    onClick={() => setMutualAidAdminKeyOpen(false)}
                  >
                    <div
                      className="panel"
                      style={{ maxWidth: "420px", margin: "1rem", padding: "1.25rem" }}
                      role="dialog"
                      aria-labelledby="mutual-aid-admin-key-title"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <h3 id="mutual-aid-admin-key-title">Refresh NERIS entity directory</h3>
                      <p className="field-hint" style={{ marginBottom: "0.75rem" }}>
                        Platform admin key (not stored). This re-downloads the full nationwide list from
                        NERIS.
                      </p>
                      <input
                        type="password"
                        autoComplete="off"
                        value={mutualAidAdminKeyDraft}
                        onChange={(e) => setMutualAidAdminKeyDraft(e.target.value)}
                        placeholder="X-Platform-Admin-Key"
                        className="full-width"
                        style={{ width: "100%", marginBottom: "0.75rem" }}
                      />
                      <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
                        <button
                          type="button"
                          className="secondary-button compact-button"
                          onClick={() => setMutualAidAdminKeyOpen(false)}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="primary-button compact-button"
                          onClick={() => {
                            const key = mutualAidAdminKeyDraft.trim();
                            if (!key) {
                              return;
                            }
                            void (async () => {
                              try {
                                const res = await fetch("/api/admin/neris/entities/refresh", {
                                  method: "POST",
                                  headers: { "X-Platform-Admin-Key": key },
                                });
                                setMutualAidAdminKeyDraft("");
                                setMutualAidAdminKeyOpen(false);
                                if (res.ok) {
                                  await loadMutualAidDirectoryOptions("Refreshing…");
                                } else {
                                  const j = (await res.json().catch(() => ({}))) as { message?: string };
                                  setMutualAidNerisStatus(j.message ?? "Refresh failed (check admin key).");
                                }
                              } catch {
                                setMutualAidNerisStatus("Refresh request failed.");
                                setMutualAidAdminKeyOpen(false);
                              }
                            })();
                          }}
                        >
                          Refresh now
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </>
            ) : null}

            {isUserTypeEditor ? (
              <>
                <div className="department-editor-add-row">
                  <input type="text" value={userTypeDraft} onChange={(event) => setUserTypeDraft(event.target.value)} placeholder="User type value" />
                  <button type="button" className="primary-button compact-button" onClick={addOrUpdateUserType}>
                    {editingIndex === null ? "Add" : "Update"}
                  </button>
                </div>
                <p className="field-hint" style={{ marginTop: "0.5rem", marginBottom: "0.25rem" }}>
                  Click a row to edit. Drag rows to reorder (order establishes hierarchy).
                </p>
                <div className="department-qualifications-list-wrapper">
                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th style={{ width: "32px" }} aria-label="Drag to reorder" />
                          <th>User Type</th>
                          <th style={{ width: "80px" }}>Order</th>
                        </tr>
                      </thead>
                      <tbody>
                        {userTypeValues.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="department-apparatus-empty">
                              No user types. Add one above.
                            </td>
                          </tr>
                        ) : (
                          getVisibleUserTypeOptions(userTypeValues).map((userType) => {
                            const realIndex = userTypeValues.indexOf(userType);
                            return (
                            <tr
                              key={`user-type-${userType}-${realIndex}`}
                              className={`clickable-row ${editingIndex === realIndex ? "clickable-row-selected" : ""}`}
                              role="button"
                              tabIndex={0}
                              onClick={() => {
                                setEditingIndex(realIndex);
                                setUserTypeDraft(userType);
                              }}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                  event.preventDefault();
                                  setEditingIndex(realIndex);
                                  setUserTypeDraft(userType);
                                }
                              }}
                            >
                              <td
                                className="department-qualification-drag-cell"
                                onClick={(e) => e.stopPropagation()}
                                draggable
                                onDragStart={() => setDragUserTypeIndex(realIndex)}
                                onDragEnd={() => setDragUserTypeIndex(null)}
                                onDragOver={(event) => event.preventDefault()}
                                onDrop={() => {
                                  if (dragUserTypeIndex === null || dragUserTypeIndex === realIndex) {
                                    return;
                                  }
                                  setUserTypeValues((previous) => {
                                    const next = [...previous];
                                    const [moved] = next.splice(dragUserTypeIndex, 1);
                                    if (!moved) {
                                      return previous;
                                    }
                                    next.splice(realIndex, 0, moved);
                                    return next;
                                  });
                                  setDragUserTypeIndex(null);
                                  setAutoSaveTick((previous) => previous + 1);
                                  setStatusMessage("Auto-saved.");
                                }}
                              >
                                <span className="drag-handle" aria-hidden="true">
                                  <span />
                                  <span />
                                  <span />
                                </span>
                              </td>
                              <td>
                                <strong className="call-number-text">{userType || "—"}</strong>
                              </td>
                              <td style={{ color: "#64748b", fontSize: "0.82rem" }}>
                                {realIndex + 1}
                              </td>
                            </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : null}

            {isKellyRotationEditor ? (
              <>
                <div className="department-editor-add-row kelly-rotation-editor-row">
                  <select
                    className="kelly-rotation-personnel-select"
                    value={kellyRotationDraft.personnel}
                    onChange={(event) => {
                      const name = event.target.value;
                      const existingIndex = kellyRotations.findIndex(
                        (entry) => entry.personnel.trim() === name.trim(),
                      );
                      if (name && existingIndex >= 0) {
                        setKellyRotationDraft({ ...kellyRotations[existingIndex]! });
                        setEditingKellyRotationIndex(existingIndex);
                        return;
                      }
                      setKellyRotationDraft((previous) => ({ ...previous, personnel: name }));
                      setEditingKellyRotationIndex(null);
                    }}
                  >
                    <option value="">Select personnel</option>
                    {kellyPersonnelGroups.map((group) => (
                      <optgroup key={`kelly-group-${group.shift}`} label={group.shift}>
                        {group.members.map((name) => (
                          <option key={`kelly-person-${group.shift}-${name}`} value={name}>
                            {name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={kellyRotationDraft.repeatsEveryValue}
                    onChange={(event) =>
                      setKellyRotationDraft((previous) => ({
                        ...previous,
                        repeatsEveryValue: Number(event.target.value) || 1,
                      }))
                    }
                    placeholder="Repeats Every"
                  />
                  <select
                    value={kellyRotationDraft.repeatsEveryUnit}
                    onChange={(event) =>
                      setKellyRotationDraft((previous) => ({
                        ...previous,
                        repeatsEveryUnit: (event.target.value as KellyRotationUnit) || "Shifts",
                      }))
                    }
                  >
                    <option value="Days">Days</option>
                    <option value="Shifts">Shifts</option>
                  </select>
                  <input
                    type="date"
                    value={kellyRotationDraft.startsOn}
                    onChange={(event) =>
                      setKellyRotationDraft((previous) => ({ ...previous, startsOn: event.target.value }))
                    }
                  />
                  <button type="button" className="primary-button compact-button" onClick={addKellyRotation}>
                    {editingKellyRotationIndex === null ? "Add" : "Update"}
                  </button>
                  {editingKellyRotationIndex !== null ? (
                    <span className="field-hint">
                      {kellyRotationDraft.personnel} already has a Kelly rotation. Change it here and click Update.
                    </span>
                  ) : null}
                  <button
                    type="button"
                    className="secondary-button compact-button"
                    onClick={openKellyMultiAdd}
                  >
                    Multi-Add
                  </button>
                </div>
                {isKellyMultiAddOpen ? (
                  <div className="panel" style={{ marginTop: "0.65rem" }}>
                    <div className="panel-header">
                      <h3>Kelly Rotation Multi-Add</h3>
                      <button
                        type="button"
                        className="secondary-button compact-button"
                        onClick={closeKellyMultiAdd}
                      >
                        Close
                      </button>
                    </div>
                    <div className="settings-form">
                      <div className="kelly-multi-add-controls">
                        <label>
                          Shift
                          <select
                            value={kellyMultiAddDraft.shift}
                            onChange={(event) => {
                              setKellyMultiAddPendingConfirmation(null);
                              setKellyMultiAddDraft((previous) => ({
                                ...previous,
                                shift: event.target.value,
                                occurrenceSlots: [],
                              }));
                            }}
                          >
                            <option value="">Select shift</option>
                            {kellyShiftOptions.map((shift) => (
                              <option key={`kelly-multi-shift-${shift}`} value={shift}>
                                {shift}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Repeat Interval
                          <input
                            type="number"
                            min={1}
                            value={kellyMultiAddDraft.repeatsEveryValue}
                            onChange={(event) => {
                              setKellyMultiAddPendingConfirmation(null);
                              setKellyMultiAddDraft((previous) => ({
                                ...previous,
                                repeatsEveryValue: Number(event.target.value) || 1,
                              }));
                            }}
                          />
                        </label>
                        <label>
                          Unit
                          <select
                            value={kellyMultiAddDraft.repeatsEveryUnit}
                            onChange={(event) => {
                              setKellyMultiAddPendingConfirmation(null);
                              setKellyMultiAddDraft((previous) => ({
                                ...previous,
                                repeatsEveryUnit: (event.target.value as KellyRotationUnit) || "Shifts",
                              }));
                            }}
                          >
                            <option value="Days">Days</option>
                            <option value="Shifts">Shifts</option>
                          </select>
                        </label>
                        <label>
                          Start Date
                          <input
                            type="date"
                            value={kellyMultiAddDraft.startsOn}
                            onChange={(event) => {
                              setKellyMultiAddPendingConfirmation(null);
                              setKellyMultiAddDraft((previous) => ({
                                ...previous,
                                startsOn: event.target.value,
                              }));
                            }}
                          />
                        </label>
                      </div>
                      <div className="kelly-multi-add-preview">
                        <p className="field-hint" style={{ margin: 0 }}>
                          Occurrence slots
                        </p>
                        {kellyOccurrencePreview.length > 0 ? (
                          <div className="kelly-multi-add-occurrence-grid">
                            {kellyOccurrencePreview.map((dateKey, index) => {
                              const date = new Date(`${dateKey}T00:00:00`);
                              const displayDate = Number.isNaN(date.getTime())
                                ? dateKey
                                : date.toLocaleDateString();
                              return (
                                <div
                                  key={`kelly-multi-preview-${dateKey}-${index}`}
                                  className="kelly-multi-add-occurrence-card"
                                >
                                  <div className="kelly-multi-add-occurrence-date">
                                    <strong>#{index + 1}</strong>
                                    <span>{displayDate}</span>
                                  </div>
                                  <div className="kelly-multi-add-occurrence-slots">
                                    {Array.from({ length: kellySlotCount }, (_, slotIndex) => (
                                      <label key={`kelly-row-slot-${index}-${slotIndex}`}>
                                        Slot {slotIndex + 1}
                                        <NerisFlatSingleOptionSelect
                                          inputId={`kelly-row-${index}-slot-${slotIndex}`}
                                          value={kellyMultiAddDraft.occurrenceSlots[index]?.[slotIndex] ?? ""}
                                          options={(selectedKellyGroup?.members ?? []).map((name) => ({
                                            value: name,
                                            label: name,
                                          }))}
                                          onChange={(nextValue) =>
                                            updateKellyMultiAddSlot(index, slotIndex, nextValue)
                                          }
                                          isOptionDisabled={(optionValue) =>
                                            kellyMultiAddDraft.occurrenceSlots.some((row, selectedRowIndex) =>
                                              row.some(
                                                (selectedName, selectedSlotIndex) =>
                                                  !(
                                                    selectedRowIndex === index &&
                                                    selectedSlotIndex === slotIndex
                                                  ) &&
                                                  selectedName.trim().length > 0 &&
                                                  selectedName === optionValue,
                                              ),
                                            )
                                          }
                                          placeholder={
                                            kellyMultiAddDraft.shift
                                              ? "Select personnel"
                                              : "Select shift first"
                                          }
                                          searchPlaceholder="Search personnel..."
                                          usePortal
                                          disabled={!kellyMultiAddDraft.shift}
                                          allowClear
                                        />
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="field-hint" style={{ margin: "0.35rem 0 0 0" }}>
                            Select start date to preview.
                          </p>
                        )}
                      </div>
                      <div className="department-editor-toolbar-actions">
                        <button
                          type="button"
                          className="primary-button compact-button"
                          onClick={submitKellyMultiAdd}
                          disabled={Boolean(kellyMultiAddPendingConfirmation)}
                        >
                          Create Rotation Rules
                        </button>
                        {kellyMultiAddPendingConfirmation ? (
                          <button
                            type="button"
                            className="secondary-button compact-button"
                            onClick={() => setKellyMultiAddPendingConfirmation(null)}
                          >
                            Cancel Pending
                          </button>
                        ) : null}
                      </div>
                      {kellyMultiAddPendingConfirmation ? (
                        <div className="panel" style={{ marginTop: "0.45rem" }}>
                          <p className="field-hint" style={{ margin: 0 }}>
                            Confirm creating {kellyMultiAddPendingConfirmation.entries.length} rotation
                            rule(s).
                            {kellyMultiAddPendingConfirmation.replacements.length > 0
                              ? ` ${kellyMultiAddPendingConfirmation.replacements.length} existing rule(s) will be replaced.`
                              : " No existing rules will be replaced."}
                          </p>
                          {kellyMultiAddPendingConfirmation.replacements.length > 0 ? (
                            <p className="field-hint" style={{ marginTop: "0.35rem" }}>
                              Replacing: {kellyMultiAddPendingConfirmation.replacements.join(", ")}
                            </p>
                          ) : null}
                          <div className="department-editor-toolbar-actions">
                            <button
                              type="button"
                              className="primary-button compact-button"
                              onClick={confirmKellyMultiAdd}
                            >
                              Confirm Create
                            </button>
                            <button
                              type="button"
                              className="secondary-button compact-button"
                              onClick={() => setKellyMultiAddPendingConfirmation(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : null}
                      {kellyMultiAddError ? <p className="auth-error">{kellyMultiAddError}</p> : null}
                    </div>
                  </div>
                ) : null}
                <p className="field-hint" style={{ marginTop: "0.5rem", marginBottom: "0.25rem" }}>
                  Click a row to edit.
                </p>
                <div className="department-qualifications-list-wrapper">
                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th>Personnel</th>
                          <th>Repeats Every</th>
                          <th>Starts On</th>
                          <th style={{ width: "90px" }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {kellyRotations.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="department-apparatus-empty">
                              No Kelly rotations. Add one above.
                            </td>
                          </tr>
                        ) : (
                          kellyRotations.map((entry, index) => (
                            <tr
                              key={`kelly-rotation-${entry.personnel}-${index}`}
                              className={`clickable-row ${editingKellyRotationIndex === index ? "clickable-row-selected" : ""}`}
                              role="button"
                              tabIndex={0}
                              onClick={() => {
                                setEditingKellyRotationIndex(index);
                                setKellyRotationDraft(entry);
                              }}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                  event.preventDefault();
                                  setEditingKellyRotationIndex(index);
                                  setKellyRotationDraft(entry);
                                }
                              }}
                            >
                              <td>
                                <strong className="call-number-text">{entry.personnel || "—"}</strong>
                              </td>
                              <td>{entry.repeatsEveryValue} {entry.repeatsEveryUnit}</td>
                              <td>{entry.startsOn || "—"}</td>
                              <td>
                                <button
                                  type="button"
                                  className="secondary-button compact-button"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    setKellyRotations((previous) =>
                                      previous.filter((_, rotationIndex) => rotationIndex !== index),
                                    );
                                    if (editingKellyRotationIndex === index) {
                                      setEditingKellyRotationIndex(null);
                                      setKellyRotationDraft({
                                        personnel: "",
                                        repeatsEveryValue: 14,
                                        repeatsEveryUnit: "Shifts",
                                        startsOn: "",
                                      });
                                    }
                                    setAutoSaveTick((previous) => previous + 1);
                                    setStatusMessage("Auto-saved.");
                                  }}
                                >
                                  Remove
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : null}
          </article>,
        )
      ) : null}

      {userFormError ? (
        <MessageDialog message={userFormError} onClose={() => setUserFormError("")} />
      ) : null}
      {isEntryFormOpen ? (
        <div className="department-editor-backdrop" role="dialog" aria-modal="true">
          <article
            className={`panel department-editor-modal${isSchedulerPersonnelEditor ? " department-editor-modal-wide" : ""}`}
          >
            <div className="panel-header">
              <h2>
                {isUsersEditor
                  ? "User Entry"
                  : isSchedulerApparatusEditor
                    ? "Scheduler Apparatus Entry"
                  : isSchedulerPersonnelEditor
                    ? "Scheduler Personnel Entry"
                  : isApparatusEditor
                    ? "Apparatus Entry"
                    : isMultiEditMode
                      ? "Edit Multiple Stations"
                      : "Station Entry"}
              </h2>
              <button type="button" className="secondary-button compact-button" onClick={() => setIsEntryFormOpen(false)}>
                Close
              </button>
            </div>

            {isStationsEditor ? (
              <div className="department-edit-grid">
                {!isMultiEditMode ? (
                  <label>
                    Station Name
                    <input type="text" value={stationDraft.name} onChange={(event) => setStationDraft((previous) => ({ ...previous, name: event.target.value }))} />
                  </label>
                ) : null}
                <label>
                  Address
                  <input type="text" value={stationDraft.address} onChange={(event) => setStationDraft((previous) => ({ ...previous, address: event.target.value }))} />
                </label>
                <label>
                  City
                  <input type="text" value={stationDraft.city} onChange={(event) => setStationDraft((previous) => ({ ...previous, city: event.target.value }))} />
                </label>
                <label>
                  State
                  <input type="text" value={stationDraft.state} onChange={(event) => setStationDraft((previous) => ({ ...previous, state: event.target.value }))} />
                </label>
                <label>
                  Phone
                  <input type="text" value={stationDraft.phone} onChange={(event) => setStationDraft((previous) => ({ ...previous, phone: event.target.value }))} />
                </label>
                <label>
                  Mobile Phone
                  <input type="text" value={stationDraft.mobilePhone} onChange={(event) => setStationDraft((previous) => ({ ...previous, mobilePhone: event.target.value }))} />
                </label>
              </div>
            ) : null}

            {isApparatusEditor ? (
              <div className="department-edit-grid">
                <label>
                  Unit ID
                  <input type="text" value={apparatusDraft.unitId} onChange={(event) => setApparatusDraft((previous) => ({ ...previous, unitId: event.target.value }))} />
                </label>
                <label>
                  Common Name
                  <input type="text" value={apparatusDraft.commonName} onChange={(event) => setApparatusDraft((previous) => ({ ...previous, commonName: event.target.value }))} />
                </label>
                <label>
                  Unit Type
                  <NerisFlatSingleOptionSelect
                    inputId="apparatus-unit-type"
                    value={apparatusDraft.unitType}
                    options={unitTypeOptions}
                    onChange={(nextValue) =>
                      setApparatusDraft((previous) => ({ ...previous, unitType: nextValue }))
                    }
                    placeholder="Select unit type"
                    searchPlaceholder="Search unit types..."
                    allowClear
                    usePortal
                  />
                </label>
                <label>
                  Make
                  <input type="text" value={apparatusDraft.make} onChange={(event) => setApparatusDraft((previous) => ({ ...previous, make: event.target.value }))} />
                </label>
                <label>
                  Model
                  <input type="text" value={apparatusDraft.model} onChange={(event) => setApparatusDraft((previous) => ({ ...previous, model: event.target.value }))} />
                </label>
                <label>
                  Year
                  <input type="text" value={apparatusDraft.year} onChange={(event) => setApparatusDraft((previous) => ({ ...previous, year: event.target.value }))} />
                </label>
              </div>
            ) : null}

            {isSchedulerApparatusEditor ? (
              <div className="scheduler-apparatus-form">
                <div className="scheduler-apparatus-main-row">
                  <label>
                    Apparatus
                    <input type="text" value={schedulerApparatusDraft.apparatus} readOnly />
                  </label>
                  <label>
                    Min Personnel
                    <input
                      type="number"
                      min={0}
                      value={schedulerApparatusDraft.minimumPersonnel}
                      onChange={(event) =>
                        setSchedulerApparatusDraft((previous) => ({
                          ...previous,
                          minimumPersonnel: Number.parseInt(event.target.value, 10) || 0,
                        }))
                      }
                    />
                  </label>
                  <label>
                    Max Personnel
                    <input
                      type="number"
                      min={1}
                      value={schedulerApparatusDraft.maximumPersonnel}
                      onChange={(event) =>
                        setSchedulerApparatusDraft((previous) => ({
                          ...previous,
                          maximumPersonnel: Number.parseInt(event.target.value, 10) || 1,
                        }))
                      }
                    />
                  </label>
                  <label>
                    Station
                    <NerisFlatSingleOptionSelect
                      inputId="scheduler-apparatus-station"
                      value={schedulerApparatusDraft.station}
                      options={stationNames.map((s) => ({ value: s, label: s }))}
                      onChange={(nextValue) =>
                        setSchedulerApparatusDraft((previous) => ({ ...previous, station: nextValue }))
                      }
                      placeholder="Select station"
                      searchPlaceholder="Search stations..."
                      allowClear
                      usePortal
                    />
                  </label>
                </div>
                <SeatRequirementFields
                  idPrefix="scheduler-apparatus"
                  minimumPersonnel={schedulerApparatusDraft.minimumPersonnel}
                  requirements={schedulerApparatusDraft.personnelRequirements}
                  qualifications={personnelQualifications}
                  onChange={(next) =>
                    setSchedulerApparatusDraft((previous) => ({
                      ...previous,
                      personnelRequirements: next,
                    }))
                  }
                />
                <div className="scheduler-apparatus-look-row">
                  <div className="scheduler-apparatus-look-group">
                    <span className="field-hint">Schedule label icon</span>
                    <div className="scheduler-apparatus-icon-choices" role="group" aria-label="Schedule label icon">
                      {SCHEDULE_ROW_ICON_OPTIONS.map((choice) => {
                        const selected = schedulerApparatusDraft.scheduleLabelIcon === choice.id;
                        return (
                          <button
                            key={`modal-icon-${choice.id}`}
                            type="button"
                            className={`scheduler-apparatus-icon-choice${selected ? " scheduler-apparatus-icon-choice-selected" : ""}`}
                            aria-pressed={selected}
                            title={choice.label}
                            onClick={() =>
                              setSchedulerApparatusDraft((previous) => ({
                                ...previous,
                                scheduleLabelIcon: selected ? "" : choice.id,
                              }))
                            }
                          >
                            <ScheduleRowLabelIcon icon={choice.id} />
                            <span>{choice.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="scheduler-apparatus-look-group">
                    <span className="field-hint">Schedule label color</span>
                    <div className="qualification-color-choices" role="group" aria-label="Schedule label color">
                      {QUALIFICATION_COLOR_OPTIONS.map((choice) => {
                        const selected = schedulerApparatusDraft.scheduleLabelColor === choice.id;
                        return (
                          <button
                            key={`modal-color-${choice.id}`}
                            type="button"
                            className={`qualification-color-swatch${selected ? " qualification-color-swatch-selected" : ""}`}
                            style={{ backgroundColor: choice.hex }}
                            aria-label={`${choice.label}${selected ? ", selected" : ""}`}
                            aria-pressed={selected}
                            title={choice.label}
                            onClick={() =>
                              setSchedulerApparatusDraft((previous) => ({
                                ...previous,
                                scheduleLabelColor: selected ? "" : choice.id,
                              }))
                            }
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {isUsersEditor ? (
              <div className="department-edit-grid">
                <PersonnelDetailsFields
                  part="names"
                  draft={userDetailsDraft}
                  onChange={(changes) => {
                    const next = { ...userDetailsDraft, ...changes };
                    setUserDetailsDraft(next);
                    if (changes.firstName !== undefined || changes.lastName !== undefined) {
                      setUserDraft((previous) => ({ ...previous, name: joinName(next.firstName, next.lastName) }));
                    }
                  }}
                />
                <label>
                  Username
                  <input
                    type="text"
                    value={userDraft.username}
                    onChange={(event) =>
                      setUserDraft((previous) => ({
                        ...previous,
                        username: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  Password
                  <input
                    type="password"
                    value={userDraft.password}
                    onChange={(event) =>
                      setUserDraft((previous) => ({
                        ...previous,
                        password: event.target.value,
                      }))
                    }
                  />
                  <small className="field-hint">
                    Password policy: 8+ chars, uppercase, lowercase, number, and special character.
                  </small>
                </label>
                <label>
                  User Type
                  <select
                    value={userDraft.userType}
                    onChange={(event) =>
                      setUserDraft((previous) => ({ ...previous, userType: event.target.value }))
                    }
                  >
                    <option value="">Select user type</option>
                    {getVisibleUserTypeOptions(userTypeValues).map((option) => (
                      <option key={`user-user-type-${option}`} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
                <PersonnelDetailsFields
                  part="details"
                  draft={userDetailsDraft}
                  onChange={(changes) => setUserDetailsDraft((previous) => ({ ...previous, ...changes }))}
                />
              </div>
            ) : null}

            {isSchedulerPersonnelEditor ? (
              <div className="department-edit-grid">
                <label>
                  Personnel Name
                  <input type="text" value={personnelDraft.name} readOnly />
                </label>
                <label>
                  Shift
                  <select
                    value={personnelDraft.shift}
                    onChange={(event) =>
                      setPersonnelDraft((previous) => ({ ...previous, shift: event.target.value }))
                    }
                  >
                    <option value="">Select shift</option>
                    {shiftOptionValues.map((option) => (
                      <option key={`personnel-shift-${option}`} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Apparatus Assignment
                  <select
                    value={personnelDraft.apparatusAssignment}
                    onChange={(event) => {
                      const nextApparatus = event.target.value;
                      const matchedApparatus = schedulerApparatusRecords.find(
                        (a) => a.apparatus.trim() === nextApparatus,
                      );
                      const defaultStation = matchedApparatus?.station?.trim() ?? "";
                      setPersonnelDraft((previous) => ({
                        ...previous,
                        apparatusAssignment: nextApparatus,
                        station: defaultStation ? defaultStation : previous.station,
                      }));
                    }}
                  >
                    <option value="">Select apparatus</option>
                    {apparatusNames.map((option) => (
                      <option key={`personnel-apparatus-${option}`} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Seat
                  <select
                    value={personnelDraft.seatRole ?? ""}
                    onChange={(event) =>
                      setPersonnelDraft((previous) => ({
                        ...previous,
                        seatRole: parsePersonnelSeatRole(event.target.value),
                      }))
                    }
                  >
                    <option value="">No seat set</option>
                    {PERSONNEL_SEAT_ROLE_OPTIONS.map((option) => (
                      <option key={`personnel-seat-${option.value}`} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Station
                  <NerisFlatSingleOptionSelect
                    inputId="personnel-station"
                    value={personnelDraft.station}
                    options={stationNames.map((s) => ({ value: s, label: s }))}
                    onChange={(nextValue) => {
                      setPersonnelDraft((previous) => ({ ...previous, station: nextValue }));
                    }}
                    placeholder="Select station"
                    searchPlaceholder="Search stations..."
                    allowClear
                    usePortal
                  />
                </label>
                {personnelAssignmentChanged ? (
                  <label>
                    Effective Date
                    <input
                      type="date"
                      value={personnelEffectiveDate}
                      onChange={(event) => setPersonnelEffectiveDate(event.target.value)}
                    />
                    <small className="field-hint">
                      The new shift, station, apparatus, or seat starts on this date. Earlier days keep the old assignment, and days already saved on the schedule do not change.
                    </small>
                  </label>
                ) : null}
                <label className="department-qualifications-field-label">
                  Qualifications (select all that apply)
                  <NerisFlatMultiOptionSelect
                    inputId="personnel-qualifications"
                    value={personnelDraft.qualifications.join(",")}
                    options={personnelQualifications.map((q) => ({ value: q, label: q }))}
                    onChange={(nextValue) => {
                      const arr = nextValue.split(",").map((s) => s.trim()).filter(Boolean);
                      setPersonnelDraft((previous) => ({ ...previous, qualifications: arr }));
                    }}
                    placeholder="Select qualification(s)"
                    searchPlaceholder="Search qualifications..."
                    usePortal
                  />
                  {personnelQualifications.length === 0 ? (
                    <small className="field-hint">Add qualifications in Personnel Qualifications first.</small>
                  ) : null}
                </label>
              </div>
            ) : null}

            <div className="department-editor-toolbar-actions">
              <button
                type="button"
                className="primary-button compact-button"
                onClick={() => {
                  if (isStationsEditor) {
                    saveStationForm();
                  } else if (isApparatusEditor) {
                    saveApparatusForm();
                  } else if (isSchedulerApparatusEditor) {
                    saveSchedulerApparatusForm();
                  } else if (isUsersEditor) {
                    saveUserForm();
                  } else if (isSchedulerPersonnelEditor) {
                    savePersonnelForm();
                  }
                }}
              >
                Save
              </button>
              {isUsersEditor && editingIndex !== null && editingIndex >= 0 ? (
                pendingDeleteUserIndex === editingIndex ? (
                  <>
                    <button
                      type="button"
                      className="secondary-button compact-button"
                      disabled={isDeletingUser}
                      onClick={() => void deleteUserAtIndex(editingIndex)}
                    >
                      {isDeletingUser ? "Deleting..." : "Confirm delete"}
                    </button>
                    <button
                      type="button"
                      className="secondary-button compact-button"
                      disabled={isDeletingUser}
                      onClick={() => setPendingDeleteUserIndex(null)}
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="secondary-button compact-button"
                    onClick={() => {
                      setPendingDeleteUserIndex(editingIndex);
                      setStatusMessage(
                        "Confirm delete removes this sign-in account. Calendar assignments already saved stay.",
                      );
                    }}
                  >
                    Delete
                  </button>
                )
              ) : null}
              {isSchedulerApparatusEditor && editingIndex !== null && editingIndex >= 0 ? (
                <button
                  type="button"
                  className="secondary-button compact-button"
                  onClick={deleteSchedulerApparatusFormEntry}
                >
                  Delete
                </button>
              ) : null}
            </div>
          </article>
        </div>
      ) : null}

      {isImportApparatusModalOpen ? (
        <div className="department-editor-backdrop" role="dialog" aria-modal="true">
          <article className="panel department-editor-modal">
            <div className="panel-header">
              <h2>Import Apparatus</h2>
              <button
                type="button"
                className="secondary-button compact-button"
                onClick={() => setIsImportApparatusModalOpen(false)}
              >
                Close
              </button>
            </div>
            <p className="field-hint">
              Continue will import all Apparatus Common Names from Department Details into Schedule Settings.
            </p>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Common Name</th>
                  </tr>
                </thead>
                <tbody>
                  {apparatusRecords.length === 0 ? (
                    <tr>
                      <td className="department-apparatus-empty">No apparatus available to import.</td>
                    </tr>
                  ) : (
                    apparatusRecords.map((entry, index) => (
                      <tr key={`import-apparatus-${index}-${entry.commonName}`}>
                        <td>{entry.commonName || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="department-editor-toolbar-actions">
              <button
                type="button"
                className="primary-button compact-button"
                onClick={importSchedulerApparatusFromDepartment}
                disabled={apparatusRecords.length === 0}
              >
                Continue
              </button>
            </div>
          </article>
        </div>
      ) : null}
    </section>
  );
}

function SetupNerisExportConfigurationPanel({
  nerisExportSettings,
  onSave,
}: {
  nerisExportSettings: NerisExportSettings;
  onSave: (next: NerisExportSettings) => void;
}) {
  const [draft, setDraft] = useState<NerisExportSettings>(() => ({
    ...nerisExportSettings,
  }));

  const update = (field: keyof NerisExportSettings, value: string) => {
    setDraft((previous) => ({ ...previous, [field]: value }));
  };

  const handleSave = () => {
    const normalized = normalizeNerisExportSettings(draft);
    onSave(normalized);
    setDraft(normalized);
  };

  return (
    <article className="panel">
      <div className="panel-header">
        <h2>NERIS Export Configuration</h2>
      </div>
      <div className="settings-form">
        <p className="field-hint">
          Values used by the Export action on NERIS reports. Stored per tenant when logged in; local
          browser copy is kept in sync for offline testing.
        </p>

        <label htmlFor="setup-neris-export-url">Export URL (endpoint)</label>
        <input
          id="setup-neris-export-url"
          type="text"
          placeholder="https://..."
          value={draft.exportUrl}
          onChange={(event) => update("exportUrl", event.target.value)}
        />

        <label htmlFor="setup-neris-vendor-code">NERIS Entity ID</label>
        <input
          id="setup-neris-vendor-code"
          type="text"
          placeholder="ex: FD24160543"
          value={draft.vendorCode}
          onChange={(event) => update("vendorCode", event.target.value)}
        />
        <small className="field-hint">
          OpenAPI format is usually <code>FD########</code> or <code>VN########</code> (for example:
          FD24160543).
        </small>

        <label htmlFor="setup-neris-vendor-header">Entity ID header name</label>
        <input
          id="setup-neris-vendor-header"
          type="text"
          value={draft.vendorHeaderName}
          onChange={(event) => update("vendorHeaderName", event.target.value)}
        />

        <label htmlFor="setup-neris-secret-key">Secret key / API token (direct mode only)</label>
        <input
          id="setup-neris-secret-key"
          type="password"
          value={draft.secretKey}
          onChange={(event) => update("secretKey", event.target.value)}
        />

        <label htmlFor="setup-neris-auth-header">Auth header name (default from OpenAPI)</label>
        <input
          id="setup-neris-auth-header"
          type="text"
          value={draft.authHeaderName}
          onChange={(event) => update("authHeaderName", event.target.value)}
        />

        <label htmlFor="setup-neris-auth-scheme">Auth scheme prefix (default from OpenAPI)</label>
        <input
          id="setup-neris-auth-scheme"
          type="text"
          placeholder="Bearer"
          value={draft.authScheme}
          onChange={(event) => update("authScheme", event.target.value)}
        />

        <label htmlFor="setup-neris-content-type">Content-Type (default from OpenAPI)</label>
        <input
          id="setup-neris-content-type"
          type="text"
          value={draft.contentType}
          onChange={(event) => update("contentType", event.target.value)}
        />

        <label htmlFor="setup-neris-version-header">API version header name (optional)</label>
        <input
          id="setup-neris-version-header"
          type="text"
          value={draft.apiVersionHeaderName}
          onChange={(event) => update("apiVersionHeaderName", event.target.value)}
        />

        <label htmlFor="setup-neris-version-value">API version header value (optional)</label>
        <input
          id="setup-neris-version-value"
          type="text"
          value={draft.apiVersionHeaderValue}
          onChange={(event) => update("apiVersionHeaderValue", event.target.value)}
        />

        <small className="field-hint">
          Security note: production secrets should be on the server in <code>.env.server</code> when
          using proxy mode.
        </small>

        <button type="button" className="primary-button" onClick={handleSave}>
          Save NERIS configuration
        </button>
      </div>
    </article>
  );
}

function SetupFireRecoveryPanel() {
  const [departmentName, setDepartmentName] = useState("");
  const [apiUsername, setApiUsername] = useState("");
  const [apiPasswordInput, setApiPasswordInput] = useState("");
  const [passwordIsSet, setPasswordIsSet] = useState(false);
  const [serverMode, setServerMode] = useState<FireRecoverySettingsApi["mode"] | "">("");
  const [serverDepartmentId, setServerDepartmentId] = useState("");
  const [serverBanner, setServerBanner] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const applyFireRecoverySettings = (d: FireRecoverySettingsApi) => {
    setDepartmentName(d.departmentName);
    setApiUsername(d.apiUsername ?? "");
    setPasswordIsSet(d.passwordIsSet);
    setServerMode(d.mode);
    setServerDepartmentId(d.departmentId ?? "");
    setServerBanner(d.banner ?? "");
  };

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const d = await getFireRecoverySettings();
        if (!cancelled) applyFireRecoverySettings(d);
      } catch {
        // leave empty
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = () => {
    setSaving(true);
    setMessage("");
    setError("");
    const payload: {
      fireRecoveryDepartmentName: string;
      fireRecoveryApiUsername: string;
      fireRecoveryApiPassword?: string;
    } = {
      fireRecoveryDepartmentName: departmentName.trim(),
      fireRecoveryApiUsername: apiUsername.trim(),
    };
    if (apiPasswordInput.trim()) {
      payload.fireRecoveryApiPassword = apiPasswordInput.trim();
    }
    patchFireRecoverySettings(payload)
      .then((d) => {
        applyFireRecoverySettings(d);
        setApiPasswordInput("");
        setMessage("Fire Recovery settings saved.");
      })
      .catch((e: Error) => {
        setError(e?.message ?? "Could not save Fire Recovery settings.");
      })
      .finally(() => setSaving(false));
  };

  const handleClearPassword = () => {
    setSaving(true);
    setMessage("");
    setError("");
    patchFireRecoverySettings({ fireRecoveryApiPassword: "" })
      .then((d) => {
        applyFireRecoverySettings(d);
        setApiPasswordInput("");
        setMessage("Saved Fire Recovery API password removed.");
      })
      .catch((e: Error) => {
        setError(e?.message ?? "Could not clear password.");
      })
      .finally(() => setSaving(false));
  };

  return (
    <article className="panel">
      <div className="panel-header">
        <h2>Fire Recovery</h2>
      </div>
      <div className="settings-form">
        {serverBanner ? (
          <p className="field-hint" id="fire-recovery-mode-banner">
            <strong>{serverBanner}</strong>
            {serverDepartmentId
              ? ` Department ID that will be sent: ${serverDepartmentId}.`
              : serverMode === "live"
                ? " No department ID will be sent. Live mode needs this department's NERIS Entity ID, and FD12345678 is refused."
                : ""}
          </p>
        ) : null}
        <p className="field-hint">
          <strong>Username</strong> and <strong>password</strong> here are required for Fire Recovery API
          calls (JWT for <strong>Add NERIS Incident for Billing</strong> and billing status). The server
          does not use <code>.env.server</code> for Fire Recovery login—only these tenant fields. The
          line above comes from the server setting <code>FIRE_RECOVERY_MODE</code>. It is not saved with
          these fields. Optional: <code>FIRE_RECOVERY_BASE_URL</code> on the server may point at another host.
        </p>

        <label htmlFor="setup-fr-username">Username</label>
        <input
          id="setup-fr-username"
          type="text"
          autoComplete="off"
          value={apiUsername}
          onChange={(event) => setApiUsername(event.target.value)}
        />

        <label htmlFor="setup-fr-password">Password</label>
        <input
          id="setup-fr-password"
          type="password"
          autoComplete="new-password"
          placeholder={passwordIsSet ? "Leave blank to keep saved password" : "Password"}
          value={apiPasswordInput}
          onChange={(event) => setApiPasswordInput(event.target.value)}
        />
        {passwordIsSet ? (
          <p className="field-hint">A password is saved for this tenant.</p>
        ) : null}

        <label htmlFor="setup-fr-dept-name">Department name</label>
        <input
          id="setup-fr-dept-name"
          type="text"
          placeholder="e.g. Crescent-Iroquois Fire Protection District"
          value={departmentName}
          onChange={(event) => setDepartmentName(event.target.value)}
        />

        {message ? <p className="save-message">{message}</p> : null}
        {error ? <p className="auth-error">{error}</p> : null}

        <button type="button" className="primary-button" disabled={saving} onClick={handleSave}>
          {saving ? "Saving…" : "Save Fire Recovery"}
        </button>
        {passwordIsSet ? (
          <button
            type="button"
            className="secondary-button"
            disabled={saving}
            onClick={handleClearPassword}
            style={{ marginLeft: "0.5rem" }}
          >
            Remove saved password
          </button>
        ) : null}
      </div>
    </article>
  );
}

function CustomizationSection({
  title,
  children,
  action,
  defaultOpen = false,
}: CustomizationSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <article className="panel collapsible-panel">
      <div className="panel-header collapsible-panel-header">
        <button
          type="button"
          className="collapsible-toggle"
          onClick={() => setIsOpen((previous) => !previous)}
          aria-expanded={isOpen}
        >
          <h2>{title}</h2>
          <ChevronDown
            size={16}
            className={`collapsible-icon ${isOpen ? "open" : ""}`}
          />
        </button>
        {action ? <div className="collapsible-action">{action}</div> : null}
      </div>
      {isOpen ? <div className="collapsible-panel-body">{children}</div> : null}
    </article>
  );
}

const CUSTOMIZATION_SECTIONS = [
  { id: "workflow", label: "Dispatch Workflow States" },
  { id: "incident-stats", label: "Incidents Display Settings" },
  { id: "call-fields", label: "Incident Call Field Visibility & Row Order" },
  { id: "submenus", label: "Submenu Display Settings" },
];

function CustomizationPage({
  workflowStates,
  onSaveWorkflowStates,
  incidentDisplaySettings,
  onSaveIncidentDisplaySettings,
  submenuVisibility,
  onSaveSubmenuVisibility,
}: CustomizationPageProps) {
  const [workflowDraft, setWorkflowDraft] = useState<string[]>(() => [...workflowStates]);
  const [newState, setNewState] = useState("");
  const [incidentSettingsDraft, setIncidentSettingsDraft] =
    useState<IncidentDisplaySettings>(() => ({
      hiddenStatIds: [...incidentDisplaySettings.hiddenStatIds],
      callFieldOrder: [...incidentDisplaySettings.callFieldOrder],
    }));
  const [submenuVisibilityDraft, setSubmenuVisibilityDraft] =
    useState<SubmenuVisibilityMap>(() => ({ ...submenuVisibility }));
  const [customizationSection, setCustomizationSection] = useState("workflow");
  const [savedMessage, setSavedMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const visibleCallFieldOrder = dedupeCallFieldOrder(
    incidentSettingsDraft.callFieldOrder.filter((fieldId) =>
      VALID_CALL_FIELD_IDS.has(fieldId),
    ),
  );

  const updateWorkflowState = (index: number, value: string) => {
    setWorkflowDraft((previous) =>
      previous.map((state, currentIndex) =>
        currentIndex === index ? value : state,
      ),
    );
  };

  const removeWorkflowState = (index: number) => {
    setWorkflowDraft((previous) =>
      previous.filter((_, currentIndex) => currentIndex !== index),
    );
  };

  const addWorkflowState = () => {
    const trimmed = newState.trim();
    if (!trimmed) {
      return;
    }
    setWorkflowDraft((previous) => [...previous, trimmed]);
    setNewState("");
  };

  const resetWorkflowStates = () => {
    setWorkflowDraft([...DEFAULT_DISPATCH_WORKFLOW_STATES]);
  };

  const toggleIncidentStatVisibility = (statId: IncidentStatId) => {
    setIncidentSettingsDraft((previous) => {
      const hidden = previous.hiddenStatIds.includes(statId)
        ? previous.hiddenStatIds.filter((id) => id !== statId)
        : [...previous.hiddenStatIds, statId];
      return {
        ...previous,
        hiddenStatIds: hidden,
      };
    });
  };

  const toggleCallFieldVisibility = (fieldId: IncidentCallFieldId) => {
    setIncidentSettingsDraft((previous) => {
      const isVisible = previous.callFieldOrder.includes(fieldId);
      if (isVisible) {
        return {
          ...previous,
          callFieldOrder: previous.callFieldOrder.filter((id) => id !== fieldId),
        };
      }
      return {
        ...previous,
        callFieldOrder: [...previous.callFieldOrder, fieldId],
      };
    });
  };

  const moveCallField = (fieldId: IncidentCallFieldId, direction: "up" | "down") => {
    setIncidentSettingsDraft((previous) => {
      const currentIndex = previous.callFieldOrder.indexOf(fieldId);
      if (currentIndex < 0) {
        return previous;
      }

      const swapIndex =
        direction === "up" ? currentIndex - 1 : currentIndex + 1;
      if (swapIndex < 0 || swapIndex >= previous.callFieldOrder.length) {
        return previous;
      }

      const nextOrder = [...previous.callFieldOrder];
      const currentValue = nextOrder[currentIndex];
      nextOrder[currentIndex] = nextOrder[swapIndex];
      nextOrder[swapIndex] = currentValue;
      return {
        ...previous,
        callFieldOrder: nextOrder,
      };
    });
  };

  const toggleSubmenuVisibility = (path: string) => {
    setSubmenuVisibilityDraft((previous) => ({
      ...previous,
      [path]: previous[path] !== false ? false : true,
    }));
  };

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const normalizedStates = dedupeAndCleanStrings(workflowDraft);
    if (!normalizedStates.length) {
      setSavedMessage("");
      setErrorMessage("Add at least one dispatch workflow state before saving.");
      return;
    }

    const normalizedCallFieldOrder = dedupeCallFieldOrder(
      incidentSettingsDraft.callFieldOrder.filter((fieldId) =>
        VALID_CALL_FIELD_IDS.has(fieldId),
      ),
    );
    if (!normalizedCallFieldOrder.length) {
      setSavedMessage("");
      setErrorMessage("Keep at least one visible incident call field.");
      return;
    }

    const normalizedIncidentSettings: IncidentDisplaySettings = {
      hiddenStatIds: incidentSettingsDraft.hiddenStatIds.filter((id) =>
        VALID_STAT_IDS.has(id),
      ),
      callFieldOrder: normalizedCallFieldOrder,
    };

    const normalizedSubmenuVisibility = {
      ...getDefaultSubmenuVisibilityMap(),
      ...submenuVisibilityDraft,
    };

    onSaveWorkflowStates(normalizedStates);
    onSaveIncidentDisplaySettings(normalizedIncidentSettings);
    onSaveSubmenuVisibility(normalizedSubmenuVisibility);

    setIncidentSettingsDraft(normalizedIncidentSettings);
    setSubmenuVisibilityDraft(normalizedSubmenuVisibility);
    setErrorMessage("");
    setSavedMessage(
      "Customization saved. Incident display, submenu visibility, and workflow states updated.",
    );
  };

  return (
    <section className="page-section">
      <form className="panel-grid customization-form" onSubmit={handleSave}>
        <header className="page-header customization-header">
          <div>
            <h1>Admin Functions | Customization</h1>
            <p>
              Configure dispatch workflow states, incident display controls, and submenu visibility.
            </p>
            {savedMessage ? <p className="save-message">{savedMessage}</p> : null}
            {errorMessage ? <p className="auth-error">{errorMessage}</p> : null}
          </div>
          <div className="header-actions">
            <button type="submit" className="primary-button">
              Save Customization
            </button>
          </div>
        </header>

        <AdminSideLayout
          title="Customization"
          subtitle="Save applies to every section."
          navLabel="Customization navigation"
          items={CUSTOMIZATION_SECTIONS}
          activeId={customizationSection}
          onSelect={setCustomizationSection}
        >
        {customizationSection === "workflow" ? (
        <CustomizationSection
          title="Dispatch Workflow States"
          defaultOpen
          action={
            <button type="button" className="link-button" onClick={resetWorkflowStates}>
              Reset to default
            </button>
          }
        >
          <div className="settings-form">
            {workflowDraft.map((state, index) => (
              <div key={index} className="state-edit-row">
                <input
                  type="text"
                  value={state}
                  onChange={(event) => updateWorkflowState(index, event.target.value)}
                />
                <button
                  type="button"
                  className="secondary-button compact-button"
                  onClick={() => removeWorkflowState(index)}
                >
                  Remove
                </button>
              </div>
            ))}

            <div className="state-edit-row">
              <input
                type="text"
                value={newState}
                placeholder="Add new workflow state"
                onChange={(event) => setNewState(event.target.value)}
              />
              <button
                type="button"
                className="secondary-button compact-button"
                onClick={addWorkflowState}
              >
                Add
              </button>
            </div>

            <small className="field-hint">
              Standard states: {DEFAULT_DISPATCH_WORKFLOW_STATES.join(", ")}
            </small>
          </div>
        </CustomizationSection>
        ) : null}

        {customizationSection === "incident-stats" ? (
        <CustomizationSection title="Incidents Display Settings" defaultOpen>
          <div className="settings-form">
            <label>Incident stat boxes (show/hide)</label>
            <ul className="settings-list">
              {INCIDENT_QUEUE_STATS.map((stat) => {
                const isHidden = incidentSettingsDraft.hiddenStatIds.includes(stat.id);
                return (
                  <li key={stat.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={!isHidden}
                        onChange={() => toggleIncidentStatVisibility(stat.id)}
                      />
                      <span>{stat.label}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        </CustomizationSection>
        ) : null}

        {customizationSection === "call-fields" ? (
        <CustomizationSection title="Incident Call Field Visibility & Row Order" defaultOpen>
          <div className="settings-form">
            <ul className="settings-list field-order-list">
              {INCIDENT_CALL_FIELD_OPTIONS.map((field) => {
                const orderIndex = visibleCallFieldOrder.indexOf(field.id);
                const isVisible = orderIndex >= 0;
                return (
                  <li key={field.id}>
                    <div className="field-order-row">
                      <label>
                        <input
                          type="checkbox"
                          checked={isVisible}
                          onChange={() => toggleCallFieldVisibility(field.id)}
                        />
                        <span>{field.label}</span>
                      </label>
                      <div className="field-order-controls">
                        <button
                          type="button"
                          className="secondary-button compact-button"
                          disabled={!isVisible || orderIndex === 0}
                          onClick={() => moveCallField(field.id, "up")}
                        >
                          Up
                        </button>
                        <button
                          type="button"
                          className="secondary-button compact-button"
                          disabled={
                            !isVisible ||
                            orderIndex === visibleCallFieldOrder.length - 1
                          }
                          onClick={() => moveCallField(field.id, "down")}
                        >
                          Down
                        </button>
                      </div>
                    </div>
                    <small>{field.description}</small>
                  </li>
                );
              })}
            </ul>
          </div>
        </CustomizationSection>
        ) : null}

        {customizationSection === "submenus" ? (
        <CustomizationSection title="Submenu Display Settings" defaultOpen>
          <div className="settings-form">
            <p className="field-hint">
              Each submenu has a visibility setting to control whether it appears
              in menu card displays and Edit Display selections.
            </p>
            {MAIN_MENUS.filter((menu) => menu.submenus.length > 0).map((menu) => (
              <div key={`submenu-settings-${menu.id}`} className="submenu-settings-group">
                <h3>{menu.title}</h3>
                <ul className="settings-list">
                  {menu.submenus.map((submenu) => (
                    <li key={`${menu.id}-${submenu.path}`}>
                      <label>
                        <input
                          type="checkbox"
                          checked={submenuVisibilityDraft[submenu.path] !== false}
                          onChange={() => toggleSubmenuVisibility(submenu.path)}
                        />
                        <span>{submenu.label}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </CustomizationSection>
        ) : null}
        </AdminSideLayout>
      </form>
    </section>
  );
}

function ProfileManagementPage({ username }: { username: string }) {
  const [accountUserId, setAccountUserId] = useState("");
  const [accountUsername, setAccountUsername] = useState(username);
  const [fullName, setFullName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [savedPhone, setSavedPhone] = useState("");
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [message, setMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [phoneCode, setPhoneCode] = useState("");
  const [phoneCodeSent, setPhoneCodeSent] = useState(false);
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneNote, setPhoneNote] = useState("");
  const [phoneProblem, setPhoneProblem] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const loadProfile = async () => {
      try {
        const response = await fetch("/api/users");
        if (!response.ok || !isMounted) {
          return;
        }
        const json = (await response.json()) as {
          ok?: boolean;
          users?: { id: string; username: string; name?: string }[];
        };
        if (!json?.ok || !Array.isArray(json.users) || !isMounted) {
          return;
        }
        const normalizedSessionUsername = username.trim().toLowerCase();
        const matched = json.users.find(
          (user) => user.username.trim().toLowerCase() === normalizedSessionUsername,
        );
        if (!matched) {
          return;
        }
        setAccountUserId(matched.id);
        setAccountUsername(matched.username);
        const accountName = String(matched.name ?? matched.username);
        setFullName(accountName);
        const names = splitFullName(accountName);
        setFirstName(names.firstName);
        setLastName(names.lastName);
        const mine = await getMyPersonnel();
        if (!isMounted) return;
        setFirstName(mine.firstName);
        setLastName(mine.lastName);
        setEmail(mine.email ?? "");
        setPhone(formatPhone(mine.phone));
        setSavedPhone(mine.phone ?? "");
        setPhoneVerified(Boolean(mine.phoneVerified));
      } catch {
        // Leave the fields blank if the profile lookup fails.
      }
    };
    void loadProfile();
    return () => {
      isMounted = false;
    };
  }, [username]);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileError("");
    setMessage("");
    const trimmedName = joinName(firstName, lastName);
    if (!accountUserId) {
      setProfileError("Could not find the signed-in account. Log out and sign in again.");
      return;
    }
    if (!firstName.trim()) {
      setProfileError("First Name is required.");
      return;
    }
    const detailsProblem = personnelDetailsProblem({ email, phone });
    if (detailsProblem) {
      setProfileError(detailsProblem);
      return;
    }
    setIsSavingProfile(true);
    try {
      if (trimmedName !== fullName.trim()) {
        const response = await fetch(`/api/users/${accountUserId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: trimmedName }),
        });
        const json = (await response.json()) as { ok?: boolean; message?: string };
        if (!response.ok || !json?.ok) {
          setProfileError(json?.message ?? "Unable to save profile.");
          return;
        }
        setFullName(trimmedName);
      }
      const saved = await saveMyPersonnel({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: phone.trim(),
      });
      setPhone(formatPhone(saved.phone));
      setSavedPhone(saved.phone ?? "");
      setPhoneVerified(Boolean(saved.phoneVerified));
      if (!saved.phoneVerified) {
        setPhoneCodeSent(false);
        setPhoneCode("");
      }
      setMessage("Profile saved.");
    } catch (saveError) {
      setProfileError(saveError instanceof Error ? saveError.message : "Unable to reach profile service.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSendPhoneCode = async () => {
    setPhoneNote("");
    setPhoneProblem("");
    setPhoneBusy(true);
    try {
      const result = await sendMyPhoneCode();
      setPhoneCodeSent(true);
      setPhoneNote(`Code sent. It expires in ${result.expiresInMinutes} minutes.`);
    } catch (sendError) {
      setPhoneProblem(sendError instanceof Error ? sendError.message : "Could not send the code.");
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleVerifyPhoneCode = async () => {
    setPhoneNote("");
    setPhoneProblem("");
    setPhoneBusy(true);
    try {
      await verifyMyPhoneCode(phoneCode.trim());
      setPhoneVerified(true);
      setPhoneCodeSent(false);
      setPhoneCode("");
      setPhoneNote("Phone confirmed.");
    } catch (verifyError) {
      setPhoneProblem(verifyError instanceof Error ? verifyError.message : "Could not check the code.");
    } finally {
      setPhoneBusy(false);
    }
  };

  const handlePasswordSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError("");
    setPasswordMessage("");
    const trimmedCurrent = currentPassword.trim();
    const trimmedNew = newPassword.trim();
    const trimmedConfirm = confirmNewPassword.trim();
    if (!trimmedCurrent || !trimmedNew || !trimmedConfirm) {
      setPasswordError("Please complete all password fields.");
      return;
    }
    if (trimmedNew !== trimmedConfirm) {
      setPasswordError("New password and confirm password must match.");
      return;
    }
    if (trimmedNew.length < 8) {
      setPasswordError("Password must be at least 8 characters.");
      return;
    }
    if (!/[a-z]/.test(trimmedNew)) {
      setPasswordError("Password must include at least one lowercase letter.");
      return;
    }
    if (!/[A-Z]/.test(trimmedNew)) {
      setPasswordError("Password must include at least one uppercase letter.");
      return;
    }
    if (!/[0-9]/.test(trimmedNew)) {
      setPasswordError("Password must include at least one number.");
      return;
    }
    if (!/[^A-Za-z0-9]/.test(trimmedNew)) {
      setPasswordError("Password must include at least one special character.");
      return;
    }

    setIsSavingPassword(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: accountUsername || username,
          currentPassword: trimmedCurrent,
          newPassword: trimmedNew,
        }),
      });
      const json = (await response.json()) as { ok?: boolean; message?: string };
      if (!response.ok || !json?.ok) {
        setPasswordError(json?.message ?? "Unable to update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setPasswordMessage("Password updated.");
    } catch {
      setPasswordError("Unable to reach password service.");
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Profile Management</h1>
          <p>Manage your account contact details and preferences.</p>
        </div>
      </header>

      <section className="panel-grid">
        <article className="panel">
          <form className="settings-form" onSubmit={handleSave}>
            <label htmlFor="profile-first-name">First Name</label>
            <input
              id="profile-first-name"
              type="text"
              maxLength={100}
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
            />

            <label htmlFor="profile-last-name">Last Name</label>
            <input
              id="profile-last-name"
              type="text"
              maxLength={100}
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
            />

            <label htmlFor="profile-email">Email Address</label>
            <input
              id="profile-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />

            <label htmlFor="profile-phone">Mobile Phone</label>
            <input
              id="profile-phone"
              type="tel"
              maxLength={30}
              placeholder="(815) 555-0142"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
            {savedPhone ? (
              <small className="field-hint">
                {phoneVerified
                  ? "Confirmed for text alerts."
                  : "Not confirmed yet. To get text alerts, save your profile, then send a code to this number."}
              </small>
            ) : null}
            {savedPhone && !phoneVerified ? (
              <div className="settings-form-row">
                <button type="button" className="secondary-button" disabled={phoneBusy} onClick={() => void handleSendPhoneCode()}>
                  {phoneCodeSent ? "Send a new code" : "Send code"}
                </button>
                {phoneCodeSent ? (
                  <>
                    <input
                      id="profile-phone-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="6-digit code"
                      aria-label="Phone confirmation code"
                      value={phoneCode}
                      onChange={(event) => setPhoneCode(event.target.value.replace(/\D/g, ""))}
                    />
                    <button
                      type="button"
                      className="primary-button"
                      disabled={phoneBusy || phoneCode.length !== 6}
                      onClick={() => void handleVerifyPhoneCode()}
                    >
                      Confirm
                    </button>
                  </>
                ) : null}
              </div>
            ) : null}
            {phoneProblem ? <p className="auth-error">{phoneProblem}</p> : null}
            {phoneNote ? <p className="save-message">{phoneNote}</p> : null}

            <button type="submit" className="primary-button" disabled={isSavingProfile}>
              {isSavingProfile ? "Saving..." : "Save Profile"}
            </button>
            {profileError ? <p className="auth-error">{profileError}</p> : null}
            {message ? <p className="save-message">{message}</p> : null}
          </form>
        </article>
        <article className="panel">
          <form className="settings-form" onSubmit={handlePasswordSave}>
            <h2>Change Password</h2>
            <p className="field-hint">
              Account username: <strong>{accountUsername || username || "(unknown)"}</strong>
            </p>

            <label htmlFor="current-password">Current Password</label>
            <input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
            />

            <label htmlFor="new-password">New Password</label>
            <input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
            />

            <label htmlFor="confirm-new-password">Confirm New Password</label>
            <input
              id="confirm-new-password"
              type="password"
              value={confirmNewPassword}
              onChange={(event) => setConfirmNewPassword(event.target.value)}
              autoComplete="new-password"
            />

            <p className="field-hint">
              Password policy: 8+ chars, uppercase, lowercase, number, and special character.
            </p>

            <button type="submit" className="primary-button" disabled={isSavingPassword}>
              {isSavingPassword ? "Updating..." : "Update Password"}
            </button>
            {passwordError ? <p className="auth-error">{passwordError}</p> : null}
            {passwordMessage ? <p className="save-message">{passwordMessage}</p> : null}
          </form>
        </article>
      </section>
    </section>
  );
}

function EditDisplayPage() {
  const [themeMode, setThemeMode] = useState("light");
  const [density, setDensity] = useState("comfortable");
  const [message, setMessage] = useState("");

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("Display preferences updated in this prototype.");
  };

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Edit My Display</h1>
          <p>Set personal display preferences for your workspace.</p>
        </div>
      </header>

      <section className="panel-grid">
        <article className="panel">
          <form className="settings-form" onSubmit={handleSave}>
            <label htmlFor="theme-mode">Theme Mode</label>
            <select
              id="theme-mode"
              value={themeMode}
              onChange={(event) => setThemeMode(event.target.value)}
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">System</option>
            </select>

            <label htmlFor="display-density">Display Density</label>
            <select
              id="display-density"
              value={density}
              onChange={(event) => setDensity(event.target.value)}
            >
              <option value="comfortable">Comfortable</option>
              <option value="compact">Compact</option>
            </select>

            <button type="submit" className="primary-button">
              Save Display Settings
            </button>
            {message ? <p className="save-message">{message}</p> : null}
          </form>
        </article>
      </section>
    </section>
  );
}

function AccessDeniedPage() {
  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Access Denied</h1>
          <p>
            Your current role does not have permission to access this page.
            Admin Functions are limited to Admin login.
          </p>
        </div>
      </header>
      <section className="panel-grid">
        <article className="panel">
          <p className="panel-description">
            If you need access, sign out from the settings menu and log in as an
            Admin account.
          </p>
        </article>
      </section>
    </section>
  );
}

function NotFoundPage() {
  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1 className="page-title-keep">Page Not Found</h1>
          <p>The route you entered is not connected yet.</p>
        </div>
      </header>
      <section className="panel-grid">
        <article className="panel">
          <NavLink className="primary-button button-link" to="/dashboard">
            Return to Dashboard
          </NavLink>
        </article>
      </section>
    </section>
  );
}

class RouteErrorBoundary extends Component<
  { routeKey: string; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(previousProps: { routeKey: string }) {
    if (previousProps.routeKey !== this.props.routeKey && this.state.hasError) {
      // Reset boundary when route changes so the app can recover without a hard refresh.
      this.setState({ hasError: false });
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <section className="page-section">
        <header className="page-header">
          <div>
            <h1 className="page-title-keep">Something went wrong</h1>
            <p>
              This page didn’t finish loading. You can reload the app and try again.
            </p>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="primary-button compact-button"
              onClick={() => window.location.reload()}
            >
              Reload page
            </button>
          </div>
        </header>
      </section>
    );
  }
}

function RouteResolver({
  role,
  username,
  incidentCalls,
  onCreateIncidentCall,
  onUpdateIncidentCall,
  onSetIncidentDeleted,
  workflowStates,
  onSaveWorkflowStates,
  incidentDisplaySettings,
  onSaveIncidentDisplaySettings,
  submenuVisibility,
  onSaveSubmenuVisibility,
  nerisExportSettings,
  onSaveNerisExportSettings,
  apparatusFromDepartmentDetails,
  nerisExportHistory,
  setNerisExportHistory,
}: RouteResolverProps) {
  const location = useLocation();
  const path = normalizePath(location.pathname);
  const permissionGrants = useMyPermissions();

  let content: React.ReactNode;

  if (path === "/") {
    content = <Navigate to="/dashboard" replace />;
  } else if (path === "/settings/profile") {
    content = <ProfileManagementPage username={username} />;
  } else if (path === "/settings/notifications") {
    content = <NotificationSettingsPage />;
  } else if (path === "/settings/display") {
    content = <EditDisplayPage />;
  } else if (path === "/access-denied") {
    content = <AccessDeniedPage />;
  } else if (path === "/incidents") {
    content = <Navigate to="/incidents-mapping" replace />;
  } else if (path === "/incidents/dispatches") {
    content = <Navigate to="/incidents-mapping/incidents" replace />;
  } else if (path === "/incidents/map-view") {
    content = <Navigate to="/incidents-mapping/map-view" replace />;
  } else if (path === "/incidents/hydrants") {
    content = <Navigate to="/admin-functions/hydrants" replace />;
  } else if (
    path === "/personnel" &&
    submenuVisibility["/personnel/schedule"] !== false &&
    (role !== "user" || readSchedulerEnabledFromDraft())
  ) {
    content = <Navigate to="/personnel/schedule" replace />;
  } else if (path !== MANAGE_GROUPS_PATH && !canOpenPath(path, role, permissionGrants)) {
    // Until /api/permissions answers, only the role rules are known; wait instead of bouncing someone
    // who was granted this page.
    content = permissionGrants === null ? (
      <section className="page-section">
        <p className="field-hint">Checking access...</p>
      </section>
    ) : (
      <Navigate to="/access-denied" replace />
    );
  } else if (path === "/dashboard") {
    content = <DashboardPage role={role} submenuVisibility={submenuVisibility} />;
  } else if (path === "/incidents-mapping/incidents") {
    content = (
      <IncidentsListPage
        role={role}
        key={`incidents-list-${username}`}
        incidentDisplaySettings={incidentDisplaySettings}
        onSaveIncidentDisplaySettings={onSaveIncidentDisplaySettings}
        incidentCalls={incidentCalls}
        onCreateIncidentCall={onCreateIncidentCall}
      />
    );
  } else if (path === "/incidents-mapping/map-view") {
    content = <MapViewPage />;
  } else if (path === "/incidents-mapping/map-markers") {
    content = <MapMarkersPage />;
  } else if (path.startsWith("/incidents-mapping/incidents/")) {
    const callNumber = decodeURIComponent(
      path.replace("/incidents-mapping/incidents/", ""),
    );
    content = (
      <IncidentCallDetailPage
        callNumber={callNumber}
        incidentCalls={incidentCalls}
        onUpdateIncidentCall={onUpdateIncidentCall}
        onSetIncidentDeleted={onSetIncidentDeleted}
      />
    );
  } else if (path === "/reporting/neirs") {
    content = <Navigate to="/reporting/neris" replace />;
  } else if (path.startsWith("/reporting/neirs/")) {
    const legacyReportId = decodeURIComponent(path.replace("/reporting/neirs/", ""));
    content = <Navigate to={`/reporting/neris/${encodeURIComponent(legacyReportId)}`} replace />;
  } else if (path === "/reporting/neris") {
    content = <NerisReportingPage incidentCalls={incidentCalls} />;
  } else if (path === "/reporting/neris/fire-recovery") {
    content = <FireRecoveryIncidentsPage incidentCalls={incidentCalls} />;
  } else if (path.startsWith("/reporting/neris/fire-recovery/")) {
    const frCallNumber = decodeURIComponent(path.replace("/reporting/neris/fire-recovery/", ""));
    content = (
      <FireRecoveryIncidentDetailPage
        key={frCallNumber}
        callNumber={frCallNumber}
        incidentCalls={incidentCalls}
      />
    );
  } else if (path === "/reporting/ems") {
    content = <EmsReportsPage />;
  } else if (path === "/reporting/ems/settings") {
    content = <EmsSettingsPage />;
  } else if (path.startsWith("/reporting/ems/")) {
    const emsReportId = decodeURIComponent(path.replace("/reporting/ems/", ""));
    content = <EmsReportFormPage key={emsReportId} reportId={emsReportId} />;
  } else if (path === "/reporting/neris/exports") {
    content = <NerisExportsPage incidentCalls={incidentCalls} exportHistory={nerisExportHistory} />;
  } else if (path.startsWith("/reporting/neris/exports/")) {
    const callNumber = decodeURIComponent(path.replace("/reporting/neris/exports/", ""));
    content = <NerisExportDetailsPage callNumber={callNumber} incidentCalls={incidentCalls} exportHistory={nerisExportHistory} role={role} />;
  } else if (path.startsWith("/reporting/neris/")) {
    const callNumber = decodeURIComponent(path.replace("/reporting/neris/", ""));
    content = (
      <NerisReportFormPage
        key={callNumber}
        callNumber={callNumber}
        role={role}
        username={username}
        incidentCalls={incidentCalls}
        onUpdateIncidentCall={onUpdateIncidentCall}
        onDeleteIncidentCall={async (targetCallNumber: string) => {
          await deleteNerisDraft(targetCallNumber);
          removeNerisDraft(targetCallNumber);
        }}
        nerisExportSettings={nerisExportSettings}
        apparatusFromDepartmentDetails={apparatusFromDepartmentDetails}
        exportHistory={nerisExportHistory}
        onExportRecordAdded={async (record) => {
          if (record.attemptStatus !== "failed") return;
          await postNerisExportRecord(record);
          const list = await getNerisExportHistory();
          setNerisExportHistory(list);
        }}
        onServerExportRecorded={async () => {
          const list = await getNerisExportHistory();
          setNerisExportHistory(list);
        }}
        nerisRequiredFieldOverrides={readNerisRequiredFieldOverridesFromDraft()}
        narrativeBuilderEnabled={readNarrativeBuilderEnabledFromDraft()}
        narrativeTemplates={readNarrativeTemplatesFromDraft()}
      />
    );
  } else if (path === "/admin-functions/reports/neris") {
    content = <Navigate to="/admin-functions/reporting" replace />;
  } else if (path === "/admin-functions/reporting") {
    content = <ReportingAdminPage />;
  } else if (path === "/admin-functions/department-details") {
    content = <Navigate to="/admin-functions/department-details/department-profile" replace />;
  } else if (path === "/admin-functions/department-details/department-profile") {
    content = (
      <DepartmentDetailsPage
        mode="departmentDetails"
        adminModuleId="department-profile"
        nerisExportSettings={nerisExportSettings}
        onSaveNerisExportSettings={onSaveNerisExportSettings}
      />
    );
  } else if (path === "/admin-functions/department-details/department-logo-image") {
    content = (
      <DepartmentDetailsPage
        mode="departmentDetails"
        adminModuleId="department-logo-image"
        nerisExportSettings={nerisExportSettings}
        onSaveNerisExportSettings={onSaveNerisExportSettings}
      />
    );
  } else if (path === "/admin-functions/department-details/contact-info") {
    content = (
      <DepartmentDetailsPage
        mode="departmentDetails"
        adminModuleId="contact-info"
        nerisExportSettings={nerisExportSettings}
        onSaveNerisExportSettings={onSaveNerisExportSettings}
      />
    );
  } else if (path === "/admin-functions/department-details/operational-details") {
    content = (
      <DepartmentDetailsPage
        mode="departmentDetails"
        adminModuleId="operational-details"
        nerisExportSettings={nerisExportSettings}
        onSaveNerisExportSettings={onSaveNerisExportSettings}
      />
    );
  } else if (path === "/admin-functions/department-details/incident-audit-log") {
    content = <Navigate to="/admin-functions/audit-logs/incident-audit-log" replace />;
  } else if (path === "/admin-functions/department-details/incidents-setup") {
    content = (
      <DepartmentDetailsPage
        mode="departmentDetails"
        adminModuleId="incidents-setup"
        nerisExportSettings={nerisExportSettings}
        onSaveNerisExportSettings={onSaveNerisExportSettings}
      />
    );
  } else if (path === "/admin-functions/department-details/department-resources") {
    content = (
      <DepartmentDetailsPage
        mode="departmentDetails"
        adminModuleId="department-resources"
        nerisExportSettings={nerisExportSettings}
        onSaveNerisExportSettings={onSaveNerisExportSettings}
      />
    );
  } else if (path === "/admin-functions/department-details/department-access") {
    content = <Navigate to={PERSONNEL_ACCESS_PATH} replace />;
  } else if (path === "/admin-functions/department-details/neris-configuration") {
    content = (
      <DepartmentDetailsPage
        mode="departmentDetails"
        adminModuleId="neris-configuration"
        nerisExportSettings={nerisExportSettings}
        onSaveNerisExportSettings={onSaveNerisExportSettings}
      />
    );
  } else if (path === "/admin-functions/department-details/fire-recovery") {
    content = (
      <DepartmentDetailsPage
        mode="departmentDetails"
        adminModuleId="fire-recovery"
        nerisExportSettings={nerisExportSettings}
        onSaveNerisExportSettings={onSaveNerisExportSettings}
      />
    );
  } else if (path === "/admin-functions/audit-logs") {
    content = <Navigate to="/admin-functions/audit-logs/incident-audit-log" replace />;
  } else if (
    path === "/admin-functions/audit-logs/incident-audit-log" ||
    path === "/admin-functions/audit-logs/account-audit-log"
  ) {
    content = (
      <AuditLogsAdminPage
        incidentCalls={incidentCalls}
        onRestoreIncidentCall={(targetCallNumber) =>
          onSetIncidentDeleted(targetCallNumber, false)
        }
      />
    );
  } else if (path === "/admin-functions/scheduler-settings") {
    content = <DepartmentDetailsPage mode="schedulerSettings" />;
  } else if (path === PERSONNEL_MANAGEMENT_PATH || path === PERSONNEL_ACCESS_PATH) {
    content = <DepartmentDetailsPage mode="personnelManagement" showAccessPanel={path === PERSONNEL_ACCESS_PATH} />;
  } else if (path === MANAGE_GROUPS_PATH) {
    content = <GroupsPage role={role} />;
  } else if (path === NOTIFICATION_RULES_PATH) {
    content = <NotificationRulesPage />;
  } else if (path === "/personnel/schedule") {
    if (!isAdminOrHigher(role) && !readSchedulerEnabledFromDraft()) {
      content = <Navigate to="/dashboard" replace />;
    } else {
      content = <PersonnelSchedulePage />;
    }
  } else if (path === "/personnel/trades") {
    content = <PersonnelTradesPage />;
  } else if (path === "/apparatus") {
    content = <ApparatusOverviewPage />;
  } else if (path === "/apparatus/maintenance-logs") {
    content = <MaintenancePage key="maintenance-apparatus" assetKind="apparatus" username={username} />;
  } else if (path === "/apparatus/equipment-maintenance") {
    content = <MaintenancePage key="maintenance-equipment" assetKind="equipment" username={username} />;
  } else if (path === "/apparatus/equipment-list") {
    content = <EquipmentListPage />;
  } else if (path === "/apparatus/inspections") {
    content = <InspectionsPage username={username} />;
  } else if (path === "/file-center/checklists") {
    content = <ChecklistsPage username={username} />;
  } else if (path === "/policies") {
    content = <PoliciesHomePage />;
  } else if (path === "/policies/manual") {
    content = <PolicyLibraryPage key="policy-manual" kind="policy" />;
  } else if (path === "/policies/dtbs") {
    content = <PolicyLibraryPage key="policy-dtbs" kind="dtb" />;
  } else if (path === "/policies/builder") {
    content = <PolicyBuilderPage />;
  } else if (path === "/fire-prevention/properties") {
    content = <PropertiesPage />;
  } else if (path === "/fire-prevention/pre-plans") {
    content = <PrePlansPage />;
  } else if (path === "/fire-prevention/inspections") {
    content = <FireInspectionsPage />;
  } else if (path === "/admin-functions/hydrants") {
    content = <HydrantsAdminPage />;
  } else if (path === "/admin-functions/displays") {
    content = <DisplaysAdminPage />;
  } else if (path === "/admin-functions/customization") {
    content = (
      <CustomizationPage
        workflowStates={workflowStates}
        onSaveWorkflowStates={onSaveWorkflowStates}
        incidentDisplaySettings={incidentDisplaySettings}
        onSaveIncidentDisplaySettings={onSaveIncidentDisplaySettings}
        submenuVisibility={submenuVisibility}
        onSaveSubmenuVisibility={onSaveSubmenuVisibility}
      />
    );
  } else if (path === "/admin-functions/dispatch-parsing-settings") {
    content = (
      <Navigate to="/admin-functions/dispatch-parsing-settings/raw-email" replace />
    );
  } else if (
    path === "/admin-functions/dispatch-parsing-settings/allowed-senders" ||
    path === "/admin-functions/dispatch-parsing-settings/raw-email" ||
    path === "/admin-functions/dispatch-parsing-settings/message-parsing" ||
    path === "/admin-functions/dispatch-parsing-settings/incident-parsing"
  ) {
    content = <DispatchParsingAdminPage />;
  } else {
    const menu = getMainMenuByPath(path);
    if (menu && path === menu.path) {
      content = (
        <MainMenuLandingPage
          menu={menu}
          role={role}
          submenuVisibility={submenuVisibility}
        />
      );
    } else {
      const submenu = getSubmenuByPath(path);
      content = submenu ? (
        <SubmenuPlaceholderPage submenu={submenu} /> 
      ) : (
        <NotFoundPage />
      );
    }
  }

  return (
    <RouteErrorBoundary routeKey={path}>
      <div key={path} className="route-resolver-root">
        {content}
      </div>
    </RouteErrorBoundary>
  );
}

function App() {
  const [session, setSession] = useState<SessionState>(EMPTY_SESSION);
  const [sessionReady, setSessionReady] = useState(false);
  const [reauthMessage, setReauthMessage] = useState("");
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);
  const [incidentCalls, setIncidentCalls] = useState<IncidentCallSummary[]>(() =>
    readIncidentQueue(),
  );

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/session")
      .then(async (response) => (response.ok ? response.json() : null))
      .then((json: { ok?: boolean; user?: { username?: string; role?: string } } | null) => {
        if (cancelled) return;
        if (json?.ok && json.user?.username) {
          const nextSession = sessionFromServerUser(json.user);
          writeSession(nextSession);
          setSession(nextSession);
        } else {
          writeSession(EMPTY_SESSION);
          setSession(EMPTY_SESSION);
        }
        setSessionReady(true);
      })
      .catch(() => {
        if (!cancelled) setSessionReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => onSessionExpired(() => {
    if (sessionRef.current.isAuthenticated) {
      setReauthMessage("Your session expired");
    }
  }), []);

  useEffect(() => {
    if (!session.isAuthenticated) return;
    getIncidentList(false)
      .then((list) => {
        setIncidentCalls(list);
        writeIncidentQueue(list);
      })
      .catch(() => {
        setIncidentCalls(readIncidentQueue());
      });
  }, [session.isAuthenticated]);

  const [nerisExportHistory, setNerisExportHistory] = useState<NerisExportRecord[]>([]);
  const [nerisExportSettings, setNerisExportSettings] =
    useState<NerisExportSettings>(() => readNerisExportSettings());

  useEffect(() => {
    if (!session.isAuthenticated) return;
    getNerisExportHistory()
      .then((list) => setNerisExportHistory(list))
      .catch(() => setNerisExportHistory([]));
  }, [session.isAuthenticated]);

  useEffect(() => {
    if (!session.isAuthenticated || typeof window === "undefined") return;
    fetch("/api/department-details")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok?: boolean; data?: Record<string, unknown> } | null) => {
        if (json?.ok && json.data) {
          window.localStorage.setItem(DEPARTMENT_DETAILS_STORAGE_KEY, JSON.stringify(json.data));
        }
      })
      .catch(() => {});
  }, [session.isAuthenticated]);

  useEffect(() => {
    if (!session.isAuthenticated) return;
    getNerisSettings()
      .then((data) => {
        const merged = normalizeNerisExportSettings(data);
        setNerisExportSettings(merged);
        writeNerisExportSettings(merged);
      })
      .catch(() => {});
  }, [session.isAuthenticated]);

  const [workflowStates, setWorkflowStates] = useState<string[]>(() =>
    readWorkflowStates(),
  );
  const [incidentDisplaySettings, setIncidentDisplaySettings] =
    useState<IncidentDisplaySettings>(() => readIncidentDisplaySettings(session.username));
  const [submenuVisibility, setSubmenuVisibility] = useState<SubmenuVisibilityMap>(
    () => readSubmenuVisibility(),
  );

  useEffect(() => {
    if (!session.isAuthenticated || typeof window === "undefined") return;
    let cancelled = false;
    fetch("/api/department-details")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok?: boolean; data?: Record<string, unknown> } | null) => {
        if (cancelled || !json?.ok || !json.data) return;
        const raw = json.data.sharedDepartmentSettings;
        const shared =
          raw && typeof raw === "object" && !Array.isArray(raw)
            ? (raw as Record<string, unknown>)
            : {};
        if (typeof shared.logoDataUrl === "string") {
          window.localStorage.setItem(DEPARTMENT_LOGO_DATA_URL_STORAGE_KEY, shared.logoDataUrl);
          window.dispatchEvent(new Event("department-logo-updated"));
        }
        if (Array.isArray(shared.workflowStates)) {
          const states = dedupeAndCleanStrings(
            shared.workflowStates.filter((item): item is string => typeof item === "string"),
          );
          if (states.length) {
            writeWorkflowStates(states);
            setWorkflowStates(states);
          }
        }
        if (shared.submenuVisibility && typeof shared.submenuVisibility === "object") {
          const source = shared.submenuVisibility as Record<string, unknown>;
          const next = getDefaultSubmenuVisibilityMap();
          for (const path of ALL_SUBMENU_PATHS) {
            if (typeof source[path] === "boolean") next[path] = source[path];
          }
          writeSubmenuVisibility(next);
          setSubmenuVisibility(next);
        }
        if (shared.displayCards && typeof shared.displayCards === "object" && !Array.isArray(shared.displayCards)) {
          writeDisplayCardConfig(shared.displayCards as DisplayCardConfig);
          window.dispatchEvent(new Event("department-display-cards-updated"));
        }
        if (!isAdminOrHigher(session.role)) return;
        const seed: {
          workflowStates?: string[];
          submenuVisibility?: SubmenuVisibilityMap;
          displayCards?: Record<string, string[]>;
        } = {};
        if (!Array.isArray(shared.workflowStates)) seed.workflowStates = readWorkflowStates();
        if (!shared.submenuVisibility || typeof shared.submenuVisibility !== "object") {
          seed.submenuVisibility = readSubmenuVisibility();
        }
        if (!shared.displayCards || typeof shared.displayCards !== "object") {
          seed.displayCards = readDisplayCardConfig();
        }
        if (Object.keys(seed).length > 0) {
          void patchSharedDepartmentSettings(seed).catch(() => {});
        }
        if (typeof shared.logoDataUrl !== "string") {
          const localLogo = window.localStorage.getItem(DEPARTMENT_LOGO_DATA_URL_STORAGE_KEY) ?? "";
          if (localLogo.startsWith("data:image/") && localLogo.length < 680_000) {
            void patchSharedDepartmentSettings({ logoDataUrl: localLogo }).catch(() => {});
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [session.isAuthenticated, session.role]);

  const apparatusFromDepartmentDetails = useMemo(
    () => readApparatusFromDepartmentDetails(),
    [],
  );

  const handleLogin = async (
    department: string,
    username: string,
    password: string,
  ): Promise<string | null> => {
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ department, username, password }),
      });
      const json = (await response.json()) as {
        ok?: boolean;
        message?: string;
        user?: { name?: string; username?: string; role?: string };
      };
      if (!response.ok || !json?.ok || !json.user) {
        return json?.message ?? "Login failed.";
      }
      const nextSession = sessionFromServerUser(
        json.user,
        department || sessionRef.current.unit,
      );
      writeSession(nextSession);
      setSession(nextSession);
      setIncidentDisplaySettings(readIncidentDisplaySettings(nextSession.username));
      setReauthMessage("");
      return null;
    } catch {
      return "Unable to reach login service.";
    }
  };

  const handleLogout = () => {
    void fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    }).catch(() => {});
    clearCachedDepartmentData();
    setSession(EMPTY_SESSION);
    setReauthMessage("");
    setIncidentCalls([]);
    setNerisExportHistory([]);
    setIncidentDisplaySettings(readIncidentDisplaySettings(""));
    writeSession(EMPTY_SESSION);
  };

  const handleSaveWorkflowStates = (nextStates: string[]) => {
    const normalized = dedupeAndCleanStrings(nextStates);
    if (!normalized.length) {
      return;
    }
    setWorkflowStates(normalized);
    writeWorkflowStates(normalized);
    void patchSharedDepartmentSettings({ workflowStates: normalized }).catch((error: unknown) => {
      window.alert(error instanceof Error ? error.message : "Workflow states were not saved.");
    });
  };

  const handleSaveIncidentDisplaySettings = (
    nextSettings: IncidentDisplaySettings,
  ) => {
    const normalized = normalizeIncidentDisplaySettings({
      ...nextSettings,
      callFieldWidths: nextSettings.callFieldWidths ?? incidentDisplaySettings.callFieldWidths,
    });
    if (!normalized.callFieldOrder.length) {
      return;
    }
    setIncidentDisplaySettings(normalized);
    writeIncidentDisplaySettings(normalized, session.username);
  };

  const handleSaveSubmenuVisibility = (nextVisibility: SubmenuVisibilityMap) => {
    const normalized = {
      ...getDefaultSubmenuVisibilityMap(),
      ...nextVisibility,
    };
    setSubmenuVisibility(normalized);
    writeSubmenuVisibility(normalized);
    void patchSharedDepartmentSettings({ submenuVisibility: normalized }).catch((error: unknown) => {
      window.alert(error instanceof Error ? error.message : "Submenu visibility was not saved.");
    });
  };

  const handleSaveNerisExportSettings = (nextSettings: NerisExportSettings) => {
    const normalized = normalizeNerisExportSettings(nextSettings);
    setNerisExportSettings(normalized);
    writeNerisExportSettings(normalized);
    patchNerisSettings(normalized)
      .then((data) => {
        const merged = normalizeNerisExportSettings(data);
        setNerisExportSettings(merged);
        writeNerisExportSettings(merged);
      })
      .catch(() => {});
  };

  const handleCreateIncidentCall = async (
    payload: IncidentCreatePayload,
  ): Promise<IncidentCallSummary> => {
    const od = payload.incidentOnsetDate.trim();
    const ot = parseTimeInput24h(payload.incidentOnsetTime.trim());
    const receivedAt =
      /^\d{4}-\d{2}-\d{2}$/.test(od) && ot
        ? `${od}T${ot}`
        : `${getDefaultIncidentOnsetDate()}T${getDefaultIncidentOnsetTime()}`;
    const body = {
      incidentNumber: payload.incident_internal_id.trim() || undefined,
      dispatchNumber: payload.dispatch_internal_id.trim() || undefined,
      incidentType: payload.incidentType.trim() || "New Incident",
      priority: payload.priority.trim() || "3",
      address: payload.address.trim() || "Update address",
      occupancy: payload.occupancy.trim() || undefined,
      stillDistrict: payload.stillDistrict.trim() || "Update district",
      assignedUnits: payload.assignedUnits.join(", "),
      reportedBy: payload.reportedBy.trim() || undefined,
      callbackNumber: payload.callbackNumber.trim() || undefined,
      dispatchNotes: payload.dispatchNotes.trim() || undefined,
      initialDispatchCode: payload.initialDispatchCode.trim() || undefined,
      currentState: payload.currentState.trim() || "Draft",
      receivedAt,
      dispatchInfo:
        payload.dispatchInfo.trim() ||
        payload.dispatchNotes.trim() ||
        "Manual incident created from Incidents / Mapping.",
    };
    const nextIncident = await createIncident(body);
    setIncidentCalls((previous) => {
      const deduped = previous.filter((entry) => entry.callNumber !== nextIncident.callNumber);
      const next = [nextIncident, ...deduped];
      writeIncidentQueue(next);
      return next;
    });
    return nextIncident;
  };

  const handleUpdateIncidentCall = useCallback(
    async (callNumber: string, patch: Partial<IncidentCallSummary>) => {
      const apiPatch = {
        incidentNumber: patch.incidentNumber ?? patch.incident_internal_id,
        dispatchNumber: patch.dispatchNumber ?? patch.dispatch_internal_id,
        incidentType: patch.incidentType,
        priority: patch.priority,
        address: patch.address,
        occupancy: patch.occupancy,
        stillDistrict: patch.stillDistrict,
        assignedUnits: patch.assignedUnits,
        reportedBy: patch.reportedBy,
        callbackNumber: patch.callbackNumber,
        dispatchNotes:
          typeof patch.dispatchNotes === "string"
            ? patch.dispatchNotes
            : undefined,
        initialDispatchCode:
          typeof patch.initialDispatchCode === "string"
            ? patch.initialDispatchCode
            : undefined,
        currentState: patch.currentState,
        dispatchInfo: patch.dispatchInfo,
      };
      try {
      const updated = await updateIncident(callNumber, apiPatch);
      setIncidentCalls((previous) => {
        const next = previous.map((entry) =>
          entry.callNumber === callNumber ? updated : entry,
        );
        writeIncidentQueue(next);
        return next;
      });
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "The incident was not updated.");
    }
    },
    [],
  );

  const handleSetIncidentDeleted = async (
    callNumber: string,
    deleted: boolean,
    reason?: string,
  ) => {
    const actor = session.username.trim() || "unknown";
    if (deleted) {
      try {
        const draft = await getNerisDraft(callNumber);
        const status = draft?.draft.reportStatus?.trim();
        if (status === "In Review" || status === "Exported") {
          alert("This report is locked. Unlock it before deleting.");
          return;
        }
      } catch {
        // If we cannot fetch the draft, block delete to be safe (fail closed).
        alert(
          "Could not verify NERIS report status. Incident was not deleted. Try again or delete from the NERIS report form.",
        );
        return;
      }
      try {
        const updated = await deleteIncident(callNumber, {
          deletedBy: actor,
          deletedReason: reason?.trim() || "Deleted by user.",
        });
        setIncidentCalls((previous) => {
          const next = previous.map((entry) =>
            entry.callNumber === callNumber ? updated : entry,
          );
          writeIncidentQueue(next);
          return next;
        });
      } catch (error) {
        window.alert(error instanceof Error ? error.message : "The incident was not deleted.");
      }
    } else {
      try {
        const updated = await updateIncident(callNumber, { deletedAt: null });
        setIncidentCalls((previous) => {
          const next = previous.map((entry) =>
            entry.callNumber === callNumber
              ? { ...updated, deletedAt: undefined, deletedBy: undefined, deletedReason: undefined }
              : entry,
          );
          writeIncidentQueue(next);
          return next;
        });
      } catch (error) {
        window.alert(error instanceof Error ? error.message : "The incident was not restored.");
      }
    }
  };

  if (!sessionReady) {
    return <div className="session-checking">Checking sign-in…</div>;
  }

  return (
    <BrowserRouter>
      {reauthMessage && session.isAuthenticated ? (
        <SessionReauthDialog message={reauthMessage} onLogin={handleLogin} />
      ) : null}
      <Routes>
        <Route
          path="/auth"
          element={
            session.isAuthenticated ? (
              <Navigate to={getDefaultPathForRole()} replace />
            ) : (
              <AuthPage onLogin={handleLogin} />
            )
          }
        />

        <Route
          path="/display/:boardId"
          element={session.isAuthenticated ? <DisplayBoardPage /> : <Navigate to="/auth" replace />}
        />

        <Route
          path="/*"
          element={
            session.isAuthenticated ? (
              <ShellLayout session={session} onLogout={handleLogout} />
            ) : (
              <Navigate to="/auth" replace />
            )
          }
        >
          <Route
            path="*"
            element={
              <RouteResolver
                role={session.role}
                username={session.username}
                incidentCalls={incidentCalls}
                onCreateIncidentCall={handleCreateIncidentCall}
                onUpdateIncidentCall={handleUpdateIncidentCall}
                onSetIncidentDeleted={handleSetIncidentDeleted}
                workflowStates={workflowStates}
                onSaveWorkflowStates={handleSaveWorkflowStates}
                incidentDisplaySettings={incidentDisplaySettings}
                onSaveIncidentDisplaySettings={handleSaveIncidentDisplaySettings}
                submenuVisibility={submenuVisibility}
                onSaveSubmenuVisibility={handleSaveSubmenuVisibility}
                nerisExportSettings={nerisExportSettings}
                onSaveNerisExportSettings={handleSaveNerisExportSettings}
                apparatusFromDepartmentDetails={apparatusFromDepartmentDetails}
                nerisExportHistory={nerisExportHistory}
                setNerisExportHistory={setNerisExportHistory}
              />
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;

