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
  shiftOccursOnDate,
  toDateKey,
  type ScheduleShiftEntryLike,
} from "./scheduleUtils";
import {
  toScheduleStorageDateKey,
  type ScheduleAssignments,
} from "./scheduleStorage";

type YearViewShiftEntry = ScheduleShiftEntryLike & { shiftType: string };

interface KellyYearViewProps {
  shiftEntries: YearViewShiftEntry[];
  settings: KellyShiftSetting[];
  assignments: KellyAssignment[];
  /** Vacation row "Maximum rows" from Schedule Settings. Pads empty V lines (up to 6). */
  vacationSlots?: number;
  initialShift?: string;
}

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const VACATION_FIELD_ID = "support-vacation";
const KELLY_FIELD_ID = "support-kelly-day";

function sameText(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

function cleanNames(value: unknown): string[] {
  return Array.isArray(value)
    ? value.map((name) => String(name ?? "").trim()).filter(Boolean)
    : [];
}

/**
 * Read-only "Vacation and Kelly" sheet for one shift and one year. Kelly comes from the rotation plus
 * Kelly day trades in effect; vacation comes from the saved schedule days.
 */
export function KellyYearView({
  shiftEntries,
  settings,
  assignments,
  vacationSlots = 0,
  initialShift,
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
  const [savedDays, setSavedDays] = useState<ScheduleAssignments>({});
  const [trades, setTrades] = useState<ScheduleTradeLike[]>([]);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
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
          };
          if (
            json?.ok &&
            json.assignments &&
            typeof json.assignments === "object"
          )
            setSavedDays(json.assignments);
        } else {
          setLoadError("Saved vacation days could not be loaded.");
        }
        if (tradesResponse.ok) {
          const json = (await tradesResponse.json()) as {
            ok?: boolean;
            trades?: ScheduleTradeLike[];
          };
          if (json?.ok && Array.isArray(json.trades)) setTrades(json.trades);
        }
      } catch {
        if (active) setLoadError("Saved vacation days could not be loaded.");
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const shiftEntry = shiftEntries.find((entry) =>
    sameText(entry.shiftType, shiftType),
  );
  const setting = kellySettingForShift(settings, shiftType);
  const kellyOn = Boolean(setting?.enabled && setting.startsOn);
  const kellySlotCount = kellyOn ? (setting?.slotsPerShift ?? 0) : 0;
  const vacationPad = Math.min(6, Math.max(0, vacationSlots));
  const shiftTrades = useMemo(
    () => trades.filter((trade) => (trade.shiftType ?? "") === shiftType),
    [trades, shiftType],
  );

  const columns = useMemo(() => {
    return MONTH_LABELS.map((_, month) => {
      const days: Array<{
        day: number;
        kelly: string[];
        vacation: string[];
      } | null> = [];
      const lastDay = new Date(year, month + 1, 0).getDate();
      for (let day = 1; day <= lastDay; day += 1) {
        const date = new Date(year, month, day);
        if (!shiftType || !shiftOccursOnDate(shiftEntry, date, shiftType)) {
          days.push(null);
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
        const kelly = [...rotation];
        swaps.forEach(({ working, off }) => {
          const at = kelly.findIndex((name) => name && sameText(name, working));
          if (at >= 0 && !kelly.some((name) => name && sameText(name, off)))
            kelly[at] = off;
          else if (at >= 0) kelly[at] = "";
        });
        const saved = savedDays[toScheduleStorageDateKey(shiftType, dateKey)];
        if (kellyOn) {
          cleanNames(saved?.[KELLY_FIELD_ID])
            .filter(
              (name) => !swaps.some((swap) => sameText(swap.working, name)),
            )
            .forEach((name) => {
              if (kelly.some((entry) => entry && sameText(entry, name))) return;
              const empty = kelly.findIndex((entry) => !entry);
              if (empty >= 0) kelly[empty] = name;
              else kelly.push(name);
            });
        }
        const vacation = cleanNames(saved?.[VACATION_FIELD_ID]);
        while (vacation.length < vacationPad) vacation.push("");
        days.push({ day, kelly, vacation });
      }
      return days;
    });
  }, [
    assignments,
    kellyOn,
    savedDays,
    settings,
    shiftEntry,
    shiftTrades,
    shiftType,
    vacationPad,
    year,
  ]);

  return (
    <div className="kelly-year-view">
      <div className="kelly-rotation-toolbar shift-information-core-fields">
        <label>
          Shift
          <select
            className="department-select-box"
            value={shiftType}
            onChange={(event) => setShiftChoice(event.target.value)}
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
            K = Kelly slot, V = vacation. Kelly includes trades in effect. Read
            only.
          </p>
          <div className="table-wrapper kelly-table-frame kelly-year-scroll">
            <table className="kelly-year-table">
              <thead>
                <tr>
                  {MONTH_LABELS.map((label) => (
                    <th key={`kelly-year-head-${label}`}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 31 }, (_, rowIndex) => (
                  <tr key={`kelly-year-row-${rowIndex}`}>
                    {columns.map((days, month) => {
                      const cell = days[rowIndex];
                      return (
                        <td
                          key={`kelly-year-cell-${month}-${rowIndex}`}
                          className={cell ? "kelly-year-day" : undefined}
                        >
                          {cell ? (
                            <div className="kelly-year-cell">
                              <span className="kelly-year-daynum">
                                {cell.day}
                              </span>
                              <div className="kelly-year-names">
                                {Array.from(
                                  {
                                    length: Math.max(
                                      kellySlotCount,
                                      cell.kelly.length,
                                    ),
                                  },
                                  (_, slot) => (
                                    <span
                                      key={`k-${slot}`}
                                      className="kelly-year-k"
                                    >
                                      <em>K</em> {cell.kelly[slot] ?? ""}
                                    </span>
                                  ),
                                )}
                                {cell.vacation.map((name, slot) => (
                                  <span
                                    key={`v-${slot}`}
                                    className="kelly-year-v"
                                  >
                                    <em>V</em> {name}
                                  </span>
                                ))}
                              </div>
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
    </div>
  );
}
