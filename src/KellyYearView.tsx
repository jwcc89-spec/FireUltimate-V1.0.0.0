import { useEffect, useMemo, useState } from "react";
import {
  kellySettingForShift,
  kellySlotsForDate,
  kellyTradeSwapsForDate,
  type KellyAssignment,
  type KellyShiftSetting,
  type ScheduleTradeLike,
} from "./kellyDays";
import {
  contrastingTextColor,
  formatInfoClock,
  normalizeHexColor,
  shiftOccursOnDate,
  toDateKey,
  type ScheduleShiftEntryLike,
} from "./scheduleUtils";
import {
  toScheduleStorageDateKey,
  type ScheduleAssignments,
  type ScheduleSlotSegments,
} from "./scheduleStorage";
import { compTimeSegmentForName, isTime24h } from "./compTime";

type YearViewShiftEntry = ScheduleShiftEntryLike & { shiftType: string };

interface KellyYearViewProps {
  shiftEntries: YearViewShiftEntry[];
  settings: KellyShiftSetting[];
  assignments: KellyAssignment[];
  /** Vacation row "Maximum rows" from Schedule Settings. */
  vacationSlots?: number;
  initialShift?: string;
  /**
   * When the year view sits on the schedule page it shows the page's live schedule (so edits appear at
   * once) instead of loading its own copy.
   */
  live?: {
    assignments: ScheduleAssignments;
    slotSegments: ScheduleSlotSegments;
    trades: ScheduleTradeLike[];
  };
  /** Present when the viewer may edit the schedule. Leave off for the read-only copy. */
  editor?: YearViewEditor;
  onShiftChange?: (shiftType: string) => void;
}

/** Saves year view edits through the schedule page. Each returns "" on success or the reason it was refused. */
export interface YearViewEditor {
  /** The shift the schedule page is editing right now. Edits only apply while the year view shows it. */
  shiftType: string;
  /** Shift hours as 24-hour text, used as the first guess in the Comp Time dialog. */
  defaultStart: string;
  peopleOnDate: (dateKey: string) => string[];
  addVacation: (dateKey: string, name: string) => string;
  removeVacation: (dateKey: string, name: string) => string;
  addCompTime: (dateKey: string, name: string, startTime: string, endTime: string) => string;
  removeCompTime: (dateKey: string, name: string) => string;
}

type YearDialog =
  | { kind: "ct-add"; dateKey: string; header: string; taken: string[] }
  | { kind: "ct-remove"; dateKey: string; header: string; name: string; label: string }
  | { kind: "vac-add"; dateKey: string; header: string; taken: string[] }
  | { kind: "vac-remove"; dateKey: string; header: string; name: string };

/** "0700" or "7:00" becomes "07:00". Anything else is returned as typed. */
function normalizeTimeText(value: string): string {
  const text = value.trim();
  const compact = /^(\d{1,2}):?(\d{2})$/.exec(text);
  return compact ? `${compact[1]!.padStart(2, "0")}:${compact[2]}` : text;
}

const MONTH_LABELS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const VACATION_FIELD_ID = "support-vacation";
const KELLY_FIELD_ID = "support-kelly-day";
const DEFAULT_MONTH_HEADER_BG = "#e2e8f0";

function sameText(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

function cleanNames(value: unknown): string[] {
  return Array.isArray(value)
    ? value.flatMap((name) => String(name ?? "").split("||OT||").map((part) => part.trim())).filter(Boolean)
    : [];
}

function formatDayHeader(date: Date): string {
  const weekday = WEEKDAY_SHORT[date.getDay()] ?? "";
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${weekday} ${month}/${day}`;
}

interface YearKellySlot {
  name: string;
  traded: boolean;
  /** Comp Time hours such as "CT 7A-7P" when this slot is comp time. */
  ct?: string;
}

interface YearDayBlock {
  dateKey: string;
  header: string;
  kelly: YearKellySlot[];
  vacation: string[];
}

/**
 * "Vacation and Kelly" sheet for one shift and one year. Read only unless an `editor` is given. Shows only the dates
 * that shift works, stacked tightly per month. Kelly comes from the rotation plus Kelly
 * day trades in effect; vacation comes from the saved schedule days. With an editor, open V cells
 * take a Vacation pick and open K cells take Comp Time.
 */
export function KellyYearView({
  shiftEntries,
  settings,
  assignments,
  vacationSlots = 0,
  initialShift,
  live,
  editor,
  onShiftChange,
}: KellyYearViewProps) {
  const shiftTypes = useMemo(
    () =>
      shiftEntries
        .map((entry) => entry.shiftType.trim())
        .filter((shiftType) => shiftType.length > 0),
    [shiftEntries],
  );
  const [shiftChoice, setShiftChoice] = useState(initialShift ?? "");
  const shiftType = shiftTypes.includes(shiftChoice)
    ? shiftChoice
    : (shiftTypes[0] ?? "");
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [fetchedDays, setFetchedDays] = useState<ScheduleAssignments>({});
  const [fetchedSegments, setFetchedSegments] = useState<ScheduleSlotSegments>({});
  const [fetchedTrades, setFetchedTrades] = useState<ScheduleTradeLike[]>([]);
  const [loadError, setLoadError] = useState("");
  const [dialog, setDialog] = useState<YearDialog | null>(null);
  const [dialogName, setDialogName] = useState("");
  const [dialogStart, setDialogStart] = useState("");
  const [dialogEnd, setDialogEnd] = useState("");
  const [dialogError, setDialogError] = useState("");
  const savedDays = live ? live.assignments : fetchedDays;
  const savedSegments = live ? live.slotSegments : fetchedSegments;
  const trades = live ? live.trades : fetchedTrades;

  useEffect(() => {
    if (live) return;
    let active = true;
    const load = async () => {
      try {
        const [scheduleResponse, tradesResponse] = await Promise.all([
          fetch("/api/schedule-assignments"),
          fetch("/api/trades/schedule"),
        ]);
        if (!active) return;
        if (scheduleResponse.ok) {
          const json = (await scheduleResponse.json()) as {
            ok?: boolean;
            assignments?: ScheduleAssignments;
            slotSegments?: ScheduleSlotSegments;
          };
          if (
            json?.ok &&
            json.assignments &&
            typeof json.assignments === "object"
          ) {
            setFetchedDays(json.assignments);
            if (json.slotSegments && typeof json.slotSegments === "object")
              setFetchedSegments(json.slotSegments);
          }
        } else {
          setLoadError("Saved vacation days could not be loaded.");
        }
        if (tradesResponse.ok) {
          const json = (await tradesResponse.json()) as {
            ok?: boolean;
            trades?: ScheduleTradeLike[];
          };
          if (json?.ok && Array.isArray(json.trades)) setFetchedTrades(json.trades);
        }
      } catch {
        if (active) setLoadError("Saved vacation days could not be loaded.");
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [live]);

  const shiftEntry = useMemo(
    () => shiftEntries.find((entry) => sameText(entry.shiftType, shiftType)),
    [shiftEntries, shiftType],
  );
  const monthHeaderBg =
    normalizeHexColor(shiftEntry?.shiftColor) || DEFAULT_MONTH_HEADER_BG;
  const monthHeaderColor = contrastingTextColor(monthHeaderBg);

  const setting = kellySettingForShift(settings, shiftType);
  const kellyOn = Boolean(setting?.enabled && setting.startsOn);
  const kellySlotCount = kellyOn ? (setting?.slotsPerShift ?? 0) : 0;
  const vacationPad = Math.min(12, Math.max(0, Math.floor(vacationSlots)));
  const shiftTrades = useMemo(
    () => trades.filter((trade) => (trade.shiftType ?? "") === shiftType),
    [trades, shiftType],
  );

  const columns = useMemo(() => {
    return MONTH_LABELS.map((_, month) => {
      const days: YearDayBlock[] = [];
      const lastDay = new Date(year, month + 1, 0).getDate();
      for (let day = 1; day <= lastDay; day += 1) {
        const date = new Date(year, month, day);
        if (!shiftType || !shiftOccursOnDate(shiftEntry, date, shiftType)) {
          continue;
        }
        const dateKey = toDateKey(date);
        const swaps = kellyTradeSwapsForDate(shiftTrades, dateKey);
        const rotation = kellyOn
          ? (kellySlotsForDate(
              settings,
              assignments,
              shiftType,
              shiftEntry,
              dateKey,
            )?.slots ?? [])
          : [];
        const kelly: YearKellySlot[] = rotation.map((name) => ({
          name,
          traded: false,
        }));
        swaps.forEach(({ working, off }) => {
          const at = kelly.findIndex(
            (entry) => entry.name && sameText(entry.name, working),
          );
          if (
            at >= 0 &&
            !kelly.some((entry) => entry.name && sameText(entry.name, off))
          ) {
            kelly[at] = { name: off, traded: true };
          } else if (at >= 0) {
            kelly[at] = { name: "", traded: false };
          }
        });
        const storageKey = toScheduleStorageDateKey(shiftType, dateKey);
        const saved = savedDays[storageKey];
        if (kellyOn) {
          cleanNames(saved?.[KELLY_FIELD_ID])
            .filter(
              (name) => !swaps.some((swap) => sameText(swap.working, name)),
            )
            .forEach((name) => {
              if (
                kelly.some((entry) => entry.name && sameText(entry.name, name))
              )
                return;
              const isTraded = swaps.some((swap) => sameText(swap.off, name));
              const empty = kelly.findIndex((entry) => !entry.name);
              if (empty >= 0) kelly[empty] = { name, traded: isTraded };
              else kelly.push({ name, traded: isTraded });
            });
        }
        kelly.forEach((entry, index) => {
          if (!entry.name) return;
          const ct = compTimeSegmentForName(savedSegments[storageKey], entry.name);
          if (ct)
            kelly[index] = {
              ...entry,
              ct: `CT ${formatInfoClock(ct.startMinutes)}-${formatInfoClock(ct.endMinutes)}`,
            };
        });
        while (kelly.length < kellySlotCount)
          kelly.push({ name: "", traded: false });
        const vacation = cleanNames(saved?.[VACATION_FIELD_ID]);
        while (vacation.length < vacationPad) vacation.push("");
        days.push({
          dateKey,
          header: formatDayHeader(date),
          kelly,
          vacation,
        });
      }
      return days;
    });
  }, [
    assignments,
    kellyOn,
    kellySlotCount,
    savedDays,
    savedSegments,
    settings,
    shiftEntry,
    shiftTrades,
    shiftType,
    vacationPad,
    year,
  ]);

  const canEdit = Boolean(editor && editor.shiftType === shiftType);

  const takenNames = (cell: YearDayBlock): string[] => [
    ...cell.kelly.map((entry) => entry.name),
    ...cell.vacation,
  ].filter(Boolean);

  const openDialog = (next: YearDialog) => {
    setDialog(next);
    setDialogName("");
    setDialogStart(editor?.defaultStart ?? "");
    setDialogEnd("");
    setDialogError("");
  };

  const finishDialog = (message: string) => {
    if (message) {
      setDialogError(message);
      return;
    }
    setDialog(null);
  };

  const submitDialog = () => {
    if (!editor || !dialog) return;
    if (dialog.kind === "vac-remove") {
      finishDialog(editor.removeVacation(dialog.dateKey, dialog.name));
      return;
    }
    if (dialog.kind === "ct-remove") {
      finishDialog(editor.removeCompTime(dialog.dateKey, dialog.name));
      return;
    }
    if (!dialogName) {
      setDialogError("Pick a person.");
      return;
    }
    if (dialog.kind === "vac-add") {
      finishDialog(editor.addVacation(dialog.dateKey, dialogName));
      return;
    }
    const start = normalizeTimeText(dialogStart);
    const end = normalizeTimeText(dialogEnd);
    if (!isTime24h(start) || !isTime24h(end)) {
      setDialogError("Enter both times in 24-hour format, such as 07:00 and 19:00.");
      return;
    }
    finishDialog(editor.addCompTime(dialog.dateKey, dialogName, start, end));
  };

  const maxRows = useMemo(
    () => columns.reduce((max, days) => Math.max(max, days.length), 0),
    [columns],
  );

  return (
    <div className="kelly-year-view">
      <div className="kelly-rotation-toolbar shift-information-core-fields">
        <label>
          Shift
          <select
            className="department-select-box"
            value={shiftType}
            onChange={(event) => {
              setShiftChoice(event.target.value);
              onShiftChange?.(event.target.value);
            }}
          >
            {shiftTypes.map((entry) => (
              <option key={`kelly-year-shift-${entry}`} value={entry}>
                {entry}
              </option>
            ))}
          </select>
        </label>
        <div className="kelly-year-nav">
          <button
            type="button"
            className="secondary-button compact-button"
            aria-label="Previous year"
            onClick={() => setYear((previous) => previous - 1)}
          >
            {"<"}
          </button>
          <strong className="kelly-year-label">{year}</strong>
          <button
            type="button"
            className="secondary-button compact-button"
            aria-label="Next year"
            onClick={() => setYear((previous) => previous + 1)}
          >
            {">"}
          </button>
        </div>
      </div>
      {loadError ? <p className="field-error">{loadError}</p> : null}
      {shiftTypes.length === 0 ? (
        <p className="field-hint">Add shifts under Shift Information first.</p>
      ) : (
        <>
          {!kellyOn ? (
            <p className="field-hint">
              Kelly Days are off for {shiftType}. Only vacation shows below.
            </p>
          ) : null}
          <p className="field-hint">
            K = Kelly slot, V = vacation. Kelly includes trades in effect (shown
            in bold blue).{" "}
            {canEdit
              ? "Click an open V to pick vacation, or an open K to give comp time (CT). Click a filled V or a CT to remove it. Change the Kelly rotation itself in Set Personnel Rotation."
              : "Read only."}
          </p>
          <div className="table-wrapper kelly-table-frame kelly-year-scroll">
            <table className="kelly-year-table">
              <thead>
                <tr>
                  {MONTH_LABELS.map((label) => (
                    <th
                      key={`kelly-year-head-${label}`}
                      style={{
                        backgroundColor: monthHeaderBg,
                        color: monthHeaderColor,
                      }}
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: maxRows }, (_, rowIndex) => (
                  <tr key={`kelly-year-row-${rowIndex}`}>
                    {columns.map((days, month) => {
                      const cell = days[rowIndex];
                      return (
                        <td
                          key={`kelly-year-cell-${month}-${rowIndex}`}
                          className={
                            cell ? "kelly-year-day" : "kelly-year-empty"
                          }
                        >
                          {cell ? (
                            <div className="kelly-year-block">
                              <div className="kelly-year-date">
                                {cell.header}
                              </div>
                              {cell.kelly.map((entry, slot) => {
                                const action = !canEdit
                                  ? null
                                  : !entry.name
                                    ? () => openDialog({ kind: "ct-add", dateKey: cell.dateKey, header: cell.header, taken: takenNames(cell) })
                                    : entry.ct
                                      ? () => openDialog({ kind: "ct-remove", dateKey: cell.dateKey, header: cell.header, name: entry.name, label: entry.ct ?? "" })
                                      : null;
                                return (
                                  <div
                                    key={`k-${slot}`}
                                    className={`kelly-year-slot kelly-year-k${action ? " kelly-year-slot-action" : ""}`}
                                    role={action ? "button" : undefined}
                                    tabIndex={action ? 0 : undefined}
                                    title={action ? (entry.name ? "Remove comp time" : "Add comp time") : undefined}
                                    onClick={action ?? undefined}
                                    onKeyDown={
                                      action
                                        ? (event) => {
                                            if (event.key === "Enter" || event.key === " ") {
                                              event.preventDefault();
                                              action();
                                            }
                                          }
                                        : undefined
                                    }
                                  >
                                    <span className="kelly-year-tag">K</span>
                                    <span
                                      className={`kelly-year-name${
                                        entry.traded
                                          ? " personnel-schedule-trade-name"
                                          : ""
                                      }`}
                                    >
                                      {entry.name}
                                      {entry.ct ? (
                                        <span className="kelly-year-ct">{` ${entry.ct}`}</span>
                                      ) : null}
                                    </span>
                                  </div>
                                );
                              })}
                              {cell.vacation.map((name, slot) => {
                                const action = !canEdit
                                  ? null
                                  : name
                                    ? () => openDialog({ kind: "vac-remove", dateKey: cell.dateKey, header: cell.header, name })
                                    : () => openDialog({ kind: "vac-add", dateKey: cell.dateKey, header: cell.header, taken: takenNames(cell) });
                                return (
                                  <div
                                    key={`v-${slot}`}
                                    className={`kelly-year-slot kelly-year-v${action ? " kelly-year-slot-action" : ""}`}
                                    role={action ? "button" : undefined}
                                    tabIndex={action ? 0 : undefined}
                                    title={action ? (name ? "Remove vacation" : "Add vacation") : undefined}
                                    onClick={action ?? undefined}
                                    onKeyDown={
                                      action
                                        ? (event) => {
                                            if (event.key === "Enter" || event.key === " ") {
                                              event.preventDefault();
                                              action();
                                            }
                                          }
                                        : undefined
                                    }
                                  >
                                    <span className="kelly-year-tag">V</span>
                                    <span className="kelly-year-name">
                                      {name}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          ) : null}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {dialog && editor ? (
        <div
          className="schedule-notice-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kelly-year-edit-title"
        >
          <div className="schedule-notice kelly-year-edit-dialog">
            <p id="kelly-year-edit-title">
              <strong>
                {dialog.kind === "ct-add"
                  ? "Comp time"
                  : dialog.kind === "vac-add"
                    ? "Vacation"
                    : dialog.kind === "ct-remove"
                      ? "Remove comp time"
                      : "Remove vacation"}
              </strong>{" "}
              ({shiftType}, {dialog.header})
            </p>
            {dialog.kind === "ct-remove" ? (
              <p>
                Remove {dialog.name} ({dialog.label}) and give those hours back to their seat?
              </p>
            ) : dialog.kind === "vac-remove" ? (
              <p>
                Remove {dialog.name} from vacation on this day? Their seat stays open until you put them back on the schedule.
              </p>
            ) : (
              <>
                <label>
                  Person
                  <select
                    className="department-select-box"
                    value={dialogName}
                    onChange={(event) => setDialogName(event.target.value)}
                  >
                    <option value="">Select personnel</option>
                    {editor
                      .peopleOnDate(dialog.dateKey)
                      .filter((name) => !dialog.taken.some((taken) => sameText(taken, name)))
                      .map((name) => (
                        <option key={`kelly-year-person-${name}`} value={name}>
                          {name}
                        </option>
                      ))}
                  </select>
                </label>
                {dialog.kind === "ct-add" ? (
                  <>
                    <div className="kelly-year-edit-times">
                      <label>
                        Start (24-hour)
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="07:00"
                          maxLength={5}
                          value={dialogStart}
                          onChange={(event) => setDialogStart(event.target.value)}
                        />
                      </label>
                      <label>
                        End (24-hour)
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="19:00"
                          maxLength={5}
                          value={dialogEnd}
                          onChange={(event) => setDialogEnd(event.target.value)}
                        />
                      </label>
                    </div>
                    <p className="field-hint">
                      They come off the schedule for those hours and stay in their seat for the rest of the shift.
                      An end earlier than the start runs into the next morning.
                    </p>
                  </>
                ) : (
                  <p className="field-hint">They come off their seat for the whole day.</p>
                )}
              </>
            )}
            {dialogError ? <p className="field-error">{dialogError}</p> : null}
            <div className="schedule-notice-actions">
              <button type="button" className="secondary-button compact-button" onClick={() => setDialog(null)}>
                Cancel
              </button>
              <button type="button" className="primary-button compact-button" onClick={submitDialog}>
                {dialog.kind === "ct-remove" || dialog.kind === "vac-remove" ? "Remove" : "Save"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
