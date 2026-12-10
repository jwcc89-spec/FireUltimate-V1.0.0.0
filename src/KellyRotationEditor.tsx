import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { NerisFlatSingleOptionSelect } from "./NerisFlatSelects";
import {
  kellyAssignmentOn,
  kellyRotationRowDates,
  kellyRotationRowLabels,
  kellySettingForShift,
  setKellySlotPerson,
  type KellyAssignment,
  type KellyRotationUnit,
  type KellyShiftSetting,
} from "./kellyDays";
import { KellyYearView } from "./KellyYearView";
import { toDateKey, type ScheduleShiftEntryLike } from "./scheduleUtils";

type KellyShiftEntry = ScheduleShiftEntryLike & { shiftType: string };

interface KellyRotationEditorProps {
  shiftEntries: KellyShiftEntry[];
  /** People grouped by their Schedule Settings shift. */
  personnelGroups: Array<{ shift: string; members: string[] }>;
  settings: KellyShiftSetting[];
  assignments: KellyAssignment[];
  onSettingsChange: (next: KellyShiftSetting[]) => void;
  onAssignmentsChange: (next: KellyAssignment[]) => void;
  /** Vacation row Maximum rows, for the year view. */
  vacationSlots?: number;
}

function sameText(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

function newAssignmentId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
    return crypto.randomUUID();
  return `kelly-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function defaultSetting(shiftType: string): KellyShiftSetting {
  return {
    shiftType,
    enabled: false,
    repeatsEveryValue: 14,
    repeatsEveryUnit: "Shifts",
    slotsPerShift: 2,
    startsOn: "",
  };
}

function formatDateKey(dateKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  return match ? `${match[2]}/${match[3]}/${match[1]}` : dateKey || "—";
}

function useRotationRows(
  setting: KellyShiftSetting | undefined,
  shiftEntry: KellyShiftEntry | undefined,
) {
  return useMemo(() => {
    const rowDates = kellyRotationRowDates(setting, shiftEntry);
    const count = setting ? Math.max(1, setting.repeatsEveryValue) : 0;
    const labels = kellyRotationRowLabels(
      rowDates.length > 0 ? rowDates : Array.from({ length: count }, () => ""),
    );
    return { rowDates, labels };
  }, [setting, shiftEntry]);
}

export function KellyRotationEditor({
  shiftEntries,
  personnelGroups,
  settings,
  assignments,
  onSettingsChange,
  onAssignmentsChange,
  vacationSlots,
}: KellyRotationEditorProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rotationOpen, setRotationOpen] = useState(false);
  const [personnelOpen, setPersonnelOpen] = useState(false);
  const [yearOpen, setYearOpen] = useState(false);
  const shiftTypes = useMemo(
    () =>
      shiftEntries
        .map((entry) => entry.shiftType.trim())
        .filter((shiftType) => shiftType.length > 0),
    [shiftEntries],
  );
  const settingFor = (shiftType: string) =>
    kellySettingForShift(settings, shiftType) ?? defaultSetting(shiftType);
  const enabledShifts = shiftTypes.filter((shiftType) => {
    const setting = kellySettingForShift(settings, shiftType);
    return Boolean(setting?.enabled && setting.startsOn);
  });

  const updateSetting = (
    shiftType: string,
    patch: Partial<KellyShiftSetting>,
  ) => {
    const others = settings.filter(
      (setting) => !sameText(setting.shiftType, shiftType),
    );
    onSettingsChange([
      ...others,
      { ...settingFor(shiftType), ...patch, shiftType },
    ]);
  };

  const [rotationShift, setRotationShift] = useState("");
  const activeRotationShift = enabledShifts.includes(rotationShift)
    ? rotationShift
    : (enabledShifts[0] ?? "");
  const rotationSetting = kellySettingForShift(settings, activeRotationShift);
  const rotationShiftEntry = shiftEntries.find((entry) =>
    sameText(entry.shiftType, activeRotationShift),
  );
  const rotationRows = useRotationRows(rotationSetting, rotationShiftEntry);
  const shiftHasAssignments = assignments.some((assignment) =>
    sameText(assignment.shiftType, activeRotationShift),
  );
  const [effectiveDateByShift, setEffectiveDateByShift] = useState<
    Record<string, string>
  >({});
  const effectiveDate =
    effectiveDateByShift[activeRotationShift] ||
    (!shiftHasAssignments && rotationSetting?.startsOn
      ? rotationSetting.startsOn
      : toDateKey(new Date()));
  const rotationMembers =
    personnelGroups.find((group) => sameText(group.shift, activeRotationShift))
      ?.members ?? [];

  const holderOn = (rotationIndex: number, slotIndex: number) =>
    kellyAssignmentOn(
      assignments,
      activeRotationShift,
      rotationIndex,
      slotIndex,
      effectiveDate,
    )?.personnel ?? "";
  const takenNames = new Set<string>();
  if (rotationSetting) {
    for (
      let rowIndex = 0;
      rowIndex < rotationSetting.repeatsEveryValue;
      rowIndex += 1
    ) {
      for (
        let slotIndex = 0;
        slotIndex < rotationSetting.slotsPerShift;
        slotIndex += 1
      ) {
        const name = holderOn(rowIndex, slotIndex);
        if (name) takenNames.add(name.toLowerCase());
      }
    }
  }

  const [personnelShift, setPersonnelShift] = useState("");
  const activePersonnelShift = shiftTypes.includes(personnelShift)
    ? personnelShift
    : (enabledShifts[0] ?? shiftTypes[0] ?? "");
  const personnelSetting = kellySettingForShift(settings, activePersonnelShift);
  const personnelShiftEntry = shiftEntries.find((entry) =>
    sameText(entry.shiftType, activePersonnelShift),
  );
  const personnelRows = useRotationRows(personnelSetting, personnelShiftEntry);
  const [personnelError, setPersonnelError] = useState("");
  const shiftAssignments = assignments
    .filter((assignment) =>
      sameText(assignment.shiftType, activePersonnelShift),
    )
    .sort(
      (left, right) =>
        left.rotationIndex - right.rotationIndex ||
        left.slotIndex - right.slotIndex ||
        left.startDate.localeCompare(right.startDate),
    );
  const todayKey = toDateKey(new Date());
  const enabledKellyCount = shiftTypes.filter(
    (shiftType) => settingFor(shiftType).enabled,
  ).length;
  const settingsSummary =
    shiftTypes.length === 0
      ? "No shifts configured"
      : `${enabledKellyCount} of ${shiftTypes.length} shift${shiftTypes.length === 1 ? "" : "s"} with Kelly Days on`;

  const updateAssignmentDates = (
    id: string,
    patch: Partial<Pick<KellyAssignment, "startDate" | "endDate">>,
  ) => {
    const target = assignments.find((assignment) => assignment.id === id);
    if (!target) return;
    const next = { ...target, ...patch };
    if (!next.startDate) {
      setPersonnelError("Every Kelly assignment needs a start date.");
      return;
    }
    if (next.endDate && next.endDate < next.startDate) {
      setPersonnelError("The end date cannot be before the start date.");
      return;
    }
    setPersonnelError("");
    onAssignmentsChange(
      assignments.map((assignment) =>
        assignment.id === id ? next : assignment,
      ),
    );
  };

  return (
    <div className="kelly-rotation-editor">
      <article className="panel collapsible-panel">
        <div className="panel-header collapsible-panel-header">
          <button
            type="button"
            className="collapsible-toggle"
            onClick={() => setSettingsOpen((previous) => !previous)}
            aria-expanded={settingsOpen}
          >
            <span className="kelly-collapsible-title">
              <h2>Kelly Settings</h2>
              {!settingsOpen ? (
                <span className="panel-caption kelly-settings-summary">
                  {settingsSummary}
                </span>
              ) : null}
            </span>
            <ChevronDown
              size={16}
              className={`collapsible-icon ${settingsOpen ? "open" : ""}`}
            />
          </button>
        </div>
        {settingsOpen ? (
          <div className="collapsible-panel-body">
            {shiftTypes.length === 0 ? (
              <p className="field-hint">
                Add shifts under Shift Information first.
              </p>
            ) : (
              <div className="table-wrapper kelly-table-frame">
                <table className="kelly-settings-table additional-fields-table">
                  <thead>
                    <tr>
                      <th>Shift</th>
                      <th>Kelly Days</th>
                      <th>Repeats every</th>
                      <th>Unit</th>
                      <th>Slots per shift</th>
                      <th>Starts on</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shiftTypes.map((shiftType) => {
                      const setting = settingFor(shiftType);
                      return (
                        <tr
                          key={`kelly-setting-${shiftType}`}
                          className={
                            setting.enabled
                              ? undefined
                              : "department-field-disabled"
                          }
                        >
                          <td>
                            <strong className="call-number-text">
                              {shiftType}
                            </strong>
                            <span
                              className={`kelly-shift-status ${setting.enabled ? "kelly-shift-status-on" : "kelly-shift-status-off"}`}
                            >
                              {setting.enabled ? "On" : "Off"}
                            </span>
                          </td>
                          <td>
                            <label className="kelly-toggle-check">
                              <input
                                type="checkbox"
                                checked={setting.enabled}
                                onChange={(event) =>
                                  updateSetting(shiftType, {
                                    enabled: event.target.checked,
                                  })
                                }
                              />
                              <span>
                                {setting.enabled ? "Enabled" : "Disabled"}
                              </span>
                            </label>
                          </td>
                          <td>
                            <input
                              type="number"
                              min={1}
                              max={60}
                              value={setting.repeatsEveryValue}
                              disabled={!setting.enabled}
                              onChange={(event) =>
                                updateSetting(shiftType, {
                                  repeatsEveryValue: Math.min(
                                    60,
                                    Math.max(
                                      1,
                                      Math.floor(
                                        Number(event.target.value) || 1,
                                      ),
                                    ),
                                  ),
                                })
                              }
                            />
                          </td>
                          <td>
                            <select
                              className="department-select-box kelly-compact-select"
                              value={setting.repeatsEveryUnit}
                              disabled={!setting.enabled}
                              onChange={(event) =>
                                updateSetting(shiftType, {
                                  repeatsEveryUnit:
                                    (event.target.value as KellyRotationUnit) ||
                                    "Shifts",
                                })
                              }
                            >
                              <option value="Shifts">Shifts</option>
                              <option value="Days">Days</option>
                            </select>
                          </td>
                          <td>
                            <input
                              type="number"
                              min={1}
                              max={12}
                              value={setting.slotsPerShift}
                              disabled={!setting.enabled}
                              onChange={(event) =>
                                updateSetting(shiftType, {
                                  slotsPerShift: Math.min(
                                    12,
                                    Math.max(
                                      1,
                                      Math.floor(
                                        Number(event.target.value) || 1,
                                      ),
                                    ),
                                  ),
                                })
                              }
                            />
                          </td>
                          <td>
                            <input
                              type="date"
                              value={setting.startsOn}
                              disabled={!setting.enabled}
                              onChange={(event) =>
                                updateSetting(shiftType, {
                                  startsOn: event.target.value,
                                })
                              }
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="field-hint">
              Starts On is the date of rotation day 1. Each following shift is
              the next rotation day, starting over after the last one.
            </p>
          </div>
        ) : null}
      </article>

      <article className="panel collapsible-panel">
        <div className="panel-header collapsible-panel-header">
          <button
            type="button"
            className="collapsible-toggle"
            onClick={() => setRotationOpen((previous) => !previous)}
            aria-expanded={rotationOpen}
          >
            <span className="kelly-collapsible-title">
              <h2>Set Personnel Rotation</h2>
              {!rotationOpen ? (
                <span className="panel-caption kelly-settings-summary">
                  Assign each Kelly slot across the rotation cycle.
                </span>
              ) : null}
            </span>
            <ChevronDown
              size={16}
              className={`collapsible-icon ${rotationOpen ? "open" : ""}`}
            />
          </button>
        </div>
        {rotationOpen ? (
          <div className="collapsible-panel-body">
            {enabledShifts.length === 0 ? (
              <p className="field-hint">
                Enable a shift and set its Starts On date in Kelly Settings.
              </p>
            ) : (
              <>
                <div className="kelly-rotation-toolbar shift-information-core-fields">
                  <label>
                    Shift
                    <select
                      className="department-select-box"
                      value={activeRotationShift}
                      onChange={(event) => setRotationShift(event.target.value)}
                    >
                      {enabledShifts.map((shiftType) => (
                        <option
                          key={`kelly-rotation-shift-${shiftType}`}
                          value={shiftType}
                        >
                          {shiftType}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Changes start on
                    <input
                      type="date"
                      value={effectiveDate}
                      onChange={(event) =>
                        setEffectiveDateByShift((previous) => ({
                          ...previous,
                          [activeRotationShift]: event.target.value,
                        }))
                      }
                    />
                  </label>
                </div>
                <p className="field-hint kelly-section-hint">
                  As of {formatDateKey(effectiveDate)}, pick who holds each
                  slot. A change ends the previous person the day before and
                  starts the new person on that date. Fine-tune dates under
                  Kelly Personnel.
                </p>
                <div className="table-wrapper kelly-table-frame kelly-rotation-table-scroll">
                  <table className="kelly-rotation-table">
                    <thead>
                      <tr>
                        <th>Rotation Day</th>
                        <th>First Date</th>
                        {Array.from(
                          { length: rotationSetting?.slotsPerShift ?? 0 },
                          (_, slotIndex) => (
                            <th key={`kelly-slot-head-${slotIndex}`}>
                              Kelly Slot {slotIndex + 1}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {rotationRows.labels.map((label, rowIndex) => (
                        <tr
                          key={`kelly-rotation-row-${activeRotationShift}-${rowIndex}`}
                        >
                          <td>
                            <strong>{label}</strong>
                          </td>
                          <td>
                            {formatDateKey(
                              rotationRows.rowDates[rowIndex] ?? "",
                            )}
                          </td>
                          {Array.from(
                            { length: rotationSetting?.slotsPerShift ?? 0 },
                            (_, slotIndex) => {
                              const holder = holderOn(rowIndex, slotIndex);
                              return (
                                <td
                                  key={`kelly-rotation-cell-${rowIndex}-${slotIndex}`}
                                  className="kelly-rotation-slot-cell"
                                >
                                  <NerisFlatSingleOptionSelect
                                    inputId={`kelly-rotation-${rowIndex}-${slotIndex}`}
                                    value={holder}
                                    options={rotationMembers.map((name) => ({
                                      value: name,
                                      label: name,
                                    }))}
                                    isOptionDisabled={(name) =>
                                      takenNames.has(name.toLowerCase()) &&
                                      !sameText(name, holder)
                                    }
                                    onChange={(name) => {
                                      if (!effectiveDate) return;
                                      onAssignmentsChange(
                                        setKellySlotPerson(
                                          assignments,
                                          activeRotationShift,
                                          rowIndex,
                                          slotIndex,
                                          name,
                                          effectiveDate,
                                          newAssignmentId(),
                                        ),
                                      );
                                    }}
                                    placeholder="Select personnel"
                                    searchPlaceholder="Search personnel..."
                                    usePortal
                                    allowClear
                                  />
                                </td>
                              );
                            },
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        ) : null}
      </article>

      <article className="panel collapsible-panel">
        <div className="panel-header collapsible-panel-header">
          <button
            type="button"
            className="collapsible-toggle"
            onClick={() => setPersonnelOpen((previous) => !previous)}
            aria-expanded={personnelOpen}
          >
            <span className="kelly-collapsible-title">
              <h2>Kelly Personnel</h2>
              {!personnelOpen ? (
                <span className="panel-caption kelly-settings-summary">
                  Start and end dates for each slot assignment.
                </span>
              ) : null}
            </span>
            <ChevronDown
              size={16}
              className={`collapsible-icon ${personnelOpen ? "open" : ""}`}
            />
          </button>
        </div>
        {personnelOpen ? (
          <div className="collapsible-panel-body">
            {shiftTypes.length === 0 ? (
              <p className="field-hint">
                Add shifts under Shift Information first.
              </p>
            ) : (
              <>
                <div className="kelly-rotation-toolbar shift-information-core-fields">
                  <label>
                    Shift
                    <select
                      className="department-select-box"
                      value={activePersonnelShift}
                      onChange={(event) =>
                        setPersonnelShift(event.target.value)
                      }
                    >
                      {shiftTypes.map((shiftType) => (
                        <option
                          key={`kelly-personnel-shift-${shiftType}`}
                          value={shiftType}
                        >
                          {shiftType}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {personnelError ? (
                  <p className="field-error">{personnelError}</p>
                ) : null}
                <div className="table-wrapper kelly-table-frame">
                  <table className="kelly-personnel-table">
                    <thead>
                      <tr>
                        <th>Personnel</th>
                        <th>Rotation Day</th>
                        <th>Slot</th>
                        <th>Start Date</th>
                        <th>End Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shiftAssignments.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="department-apparatus-empty"
                          >
                            No one is set for{" "}
                            {activePersonnelShift || "this shift"}. Use Set
                            Personnel Rotation above.
                          </td>
                        </tr>
                      ) : (
                        shiftAssignments.map((assignment) => {
                          const ended = Boolean(
                            assignment.endDate && assignment.endDate < todayKey,
                          );
                          return (
                            <tr
                              key={assignment.id}
                              className={
                                ended ? "kelly-personnel-ended" : undefined
                              }
                            >
                              <td>
                                <strong className="call-number-text">
                                  {assignment.personnel}
                                </strong>
                              </td>
                              <td>
                                {personnelRows.labels[
                                  assignment.rotationIndex
                                ] ?? assignment.rotationIndex + 1}
                              </td>
                              <td>{assignment.slotIndex + 1}</td>
                              <td>
                                <input
                                  type="date"
                                  value={assignment.startDate}
                                  onChange={(event) =>
                                    updateAssignmentDates(assignment.id, {
                                      startDate: event.target.value,
                                    })
                                  }
                                />
                              </td>
                              <td>
                                <input
                                  type="date"
                                  value={assignment.endDate}
                                  onChange={(event) =>
                                    updateAssignmentDates(assignment.id, {
                                      endDate: event.target.value,
                                    })
                                  }
                                />
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        ) : null}
      </article>

      <article className="panel collapsible-panel">
        <div className="panel-header collapsible-panel-header">
          <button
            type="button"
            className="collapsible-toggle"
            onClick={() => setYearOpen((previous) => !previous)}
            aria-expanded={yearOpen}
          >
            <span className="kelly-collapsible-title">
              <h2>Vacation and Kelly Year View</h2>
              {!yearOpen ? (
                <span className="panel-caption kelly-settings-summary">
                  Whole year by shift, read only.
                </span>
              ) : null}
            </span>
            <ChevronDown
              size={16}
              className={`collapsible-icon ${yearOpen ? "open" : ""}`}
            />
          </button>
        </div>
        {yearOpen ? (
          <div className="collapsible-panel-body">
            <KellyYearView
              shiftEntries={shiftEntries}
              settings={settings}
              assignments={assignments}
              vacationSlots={vacationSlots}
            />
          </div>
        ) : null}
      </article>
    </div>
  );
}
