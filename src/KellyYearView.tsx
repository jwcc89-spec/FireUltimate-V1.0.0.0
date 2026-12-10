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
  normalizeHexColor,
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
  /** Vacation row "Maximum rows" from Schedule Settings. */
  vacationSlots?: number;
  initialShift?: string;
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
    ? value.map((name) => String(name ?? "").trim()).filter(Boolean)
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
}

interface YearDayBlock {
  dateKey: string;
  header: string;
  kelly: YearKellySlot[];
  vacation: string[];
}

/**
 * Read-only "Vacation and Kelly" sheet for one shift and one year. Shows only the dates
 * that shift works, stacked tightly per month. Kelly comes from the rotation plus Kelly
 * day trades in effect; vacation comes from the saved schedule days.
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
        const saved = savedDays[toScheduleStorageDateKey(shiftType, dateKey)];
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
    settings,
    shiftEntry,
    shiftTrades,
    shiftType,
    vacationPad,
    year,
  ]);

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
            K = Kelly slot, V = vacation. Kelly includes trades in effect (shown
            in bold blue). Read only.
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
                              {cell.kelly.map((entry, slot) => (
                                <div
                                  key={`k-${slot}`}
                                  className="kelly-year-slot kelly-year-k"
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
                                  </span>
                                </div>
                              ))}
                              {cell.vacation.map((name, slot) => (
                                <div
                                  key={`v-${slot}`}
                                  className="kelly-year-slot kelly-year-v"
                                >
                                  <span className="kelly-year-tag">V</span>
                                  <span className="kelly-year-name">
                                    {name}
                                  </span>
                                </div>
                              ))}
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
