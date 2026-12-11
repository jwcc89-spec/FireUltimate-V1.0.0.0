import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ScheduleNoticeDialog } from "./ScheduleNoticeDialog";
import {
  kellyDaysAfterTrades,
  kellyDaysForPerson,
  parseKellyAssignments,
  parseKellyShiftSettings,
  type KellyAssignment,
  type KellyShiftSetting,
  type ScheduleTradeLike,
} from "./kellyDays";
import { shiftOccursOnDate, toDateKey, type ScheduleShiftEntryLike } from "./scheduleUtils";

type TradeStatus =
  | "requested"
  | "awaiting_admin"
  | "accepted"
  | "denied"
  | "admin_denied"
  | "cancel_requested"
  | "cancel_awaiting_admin"
  | "cancelled";

interface TradeRecord {
  id: string;
  shiftType: string;
  kind?: "hours" | "kelly";
  requesterUsername: string;
  requesterName: string;
  counterpartUsername: string;
  counterpartName: string;
  tradeDate: string;
  startTime: string;
  endTime: string;
  paybackRequired: boolean;
  paybackDate: string;
  reason: string;
  status: TradeStatus;
  denialReason: string;
  cancelRequestedBy?: string;
  statusNote?: string;
}

interface RosterEntry {
  name: string;
  shift: string;
}

type ShiftEntry = ScheduleShiftEntryLike & { shiftType: string; startTime: string };
type TradeType = "" | "hours" | "kelly";

const MY_TRADES_FILTER = "__mine__";
const ALL_TRADES_FILTER = "__all__";

const EMPTY_DRAFT = {
  counterpartName: "",
  tradeDate: "",
  startTime: "",
  endTime: "",
  fullShift: false,
  paybackRequired: false,
  paybackDate: "",
  reason: "",
};

/** Admin entry: both people are picked by name, so the draft also holds the requester. */
const EMPTY_ADMIN_DRAFT = {
  kind: "" as TradeType,
  requesterName: "",
  counterpartName: "",
  tradeDate: "",
  startTime: "",
  endTime: "",
  fullShift: false,
  paybackDate: "",
  reason: "",
};

/** Turns 8, 0800, 8:00 or 800 into 08:00. Returns "" when it cannot. */
function normalizeTime24(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  const padded = digits.length <= 2 ? `${digits.padStart(2, "0")}00` : digits.padStart(4, "0").slice(0, 4);
  const hours = Number(padded.slice(0, 2));
  const minutes = Number(padded.slice(2, 4));
  if (hours > 23 || minutes > 59) return "";
  return `${padded.slice(0, 2)}:${padded.slice(2, 4)}`;
}

function statusLabel(trade: TradeRecord): string {
  if (trade.status === "requested") return `Waiting on ${trade.counterpartName}`;
  if (trade.status === "awaiting_admin") return "Waiting for admin approval";
  if (trade.status === "accepted") return "Accepted";
  if (trade.status === "denied") return "Denied";
  if (trade.status === "admin_denied") return "Denied by admin";
  if (trade.status === "cancel_requested") {
    const waitingOn =
      trade.cancelRequestedBy === trade.requesterUsername ? trade.counterpartName : trade.requesterName;
    return `Waiting on ${waitingOn} to accept the cancellation`;
  }
  if (trade.status === "cancel_awaiting_admin") return "Waiting for admin approval to cancel";
  if (trade.status === "cancelled") return "Cancelled";
  return trade.status;
}

function formatMonthDayYear(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  return match ? `${match[2]}-${match[3]}-${match[1].slice(2)}` : value;
}

function formatScheduledDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function namesInSlot(value: unknown): string[] {
  if (typeof value === "string") {
    return value
      .split("||OT||")
      .map((entry) => entry.trim())
      .filter(Boolean);
  }
  if (Array.isArray(value)) return value.flatMap((entry) => namesInSlot(entry));
  return [];
}

function segmentNames(value: unknown): string[] {
  if (!value || typeof value !== "object") return [];
  if (Array.isArray(value)) return value.flatMap((entry) => segmentNames(entry));
  const record = value as Record<string, unknown>;
  const own = typeof record.personnelName === "string" ? [record.personnelName.trim()] : [];
  return [...own, ...Object.values(record).flatMap((entry) => segmentNames(entry))];
}

/** Dates this person is placed on a truck or a split piece. Support rows such as Injury are skipped. */
function scheduledDatesForPerson(
  personName: string,
  assignments: Record<string, unknown>,
  slotSegments: Record<string, unknown>,
): string[] {
  const target = personName.trim().toLowerCase();
  if (!target) return [];
  const dates = new Set<string>();
  const addStorageKey = (storageKey: string) => {
    const dateKey = storageKey.split("::")[1] ?? "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) dates.add(dateKey);
  };
  for (const [storageKey, day] of Object.entries(assignments)) {
    if (!day || typeof day !== "object") continue;
    for (const [unitId, slots] of Object.entries(day as Record<string, unknown>)) {
      if (unitId.startsWith("support-")) continue;
      if (namesInSlot(slots).some((name) => name.toLowerCase() === target)) addStorageKey(storageKey);
    }
  }
  for (const [storageKey, day] of Object.entries(slotSegments)) {
    if (!day || typeof day !== "object") continue;
    for (const [unitId, rows] of Object.entries(day as Record<string, unknown>)) {
      if (unitId.startsWith("support-")) continue;
      if (segmentNames(rows).some((name) => name.toLowerCase() === target)) addStorageKey(storageKey);
    }
  }
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return [...dates].filter((date) => date >= today).sort();
}

function datesFromToday(entry: ScheduleShiftEntryLike & { shiftType: string }, monthsAhead: number): string[] {
  const dates: string[] = [];
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setMonth(end.getMonth() + monthsAhead);
  const cursor = new Date(start);
  while (cursor <= end) {
    if (shiftOccursOnDate(entry, cursor, entry.shiftType)) dates.push(toDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

export function PersonnelTradesPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const activeRequestsRef = useRef<HTMLElement | null>(null);
  const [trades, setTrades] = useState<TradeRecord[]>([]);
  const [canSeeAll, setCanSeeAll] = useState(false);
  const [username, setUsername] = useState("");
  const [myName, setMyName] = useState("");
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [scheduledDates, setScheduledDates] = useState<string[]>([]);
  const [tradeSettings, setTradeSettings] = useState({
    adminApproval: false,
    paybackRequired: false,
    cancelApproval: false,
    kellyDayAllowed: false,
  });
  const [tradeType, setTradeType] = useState<TradeType>("");
  const [shiftEntries, setShiftEntries] = useState<ShiftEntry[]>([]);
  const [kellyShiftSettings, setKellyShiftSettings] = useState<KellyShiftSetting[]>([]);
  const [kellyAssignments, setKellyAssignments] = useState<KellyAssignment[]>([]);
  const [tradesInEffect, setTradesInEffect] = useState<ScheduleTradeLike[]>([]);
  const paybackDefaultApplied = useRef(false);
  const [filter, setFilter] = useState(ALL_TRADES_FILTER);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [denyReasons, setDenyReasons] = useState<Record<string, string>>({});
  const [denyPromptId, setDenyPromptId] = useState<string | null>(null);
  const [denyPromptReason, setDenyPromptReason] = useState("");
  const [denyPromptError, setDenyPromptError] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [overrideRequests, setOverrideRequests] = useState<
    Array<{
      id: string;
      personName: string;
      apparatus: string;
      unitId: string;
      dateKey: string;
      requiredQualification: string;
      shiftType: string;
      status: string;
      slotIndex: number;
    }>
  >([]);
  const [isSaving, setIsSaving] = useState(false);
  const [adminDraft, setAdminDraft] = useState(EMPTY_ADMIN_DRAFT);

  const loadTrades = useCallback(async () => {
    const [response, inEffectResponse] = await Promise.all([fetch("/api/trades"), fetch("/api/trades/schedule")]);
    const inEffectJson = (await inEffectResponse.json().catch(() => null)) as {
      ok?: boolean;
      trades?: ScheduleTradeLike[];
    } | null;
    if (inEffectJson?.ok && Array.isArray(inEffectJson.trades)) setTradesInEffect(inEffectJson.trades);
    const json = (await response.json().catch(() => null)) as {
      ok?: boolean;
      canSeeAll?: boolean;
      username?: string;
      name?: string;
      trades?: TradeRecord[];
      message?: string;
    } | null;
    if (!response.ok || !json?.ok) {
      setNotice(json?.message || "Trades could not be loaded.");
      return "";
    }
    setTrades(Array.isArray(json.trades) ? json.trades : []);
    setCanSeeAll(json.canSeeAll === true);
    setUsername(String(json.username ?? ""));
    setMyName(String(json.name ?? ""));
    return String(json.name ?? "");
  }, []);

  useEffect(() => {
    if (location.hash !== "#active-requests") return;
    activeRequestsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [location.hash, overrideRequests, trades]);

  const loadOverrideRequests = useCallback(async () => {
    const response = await fetch("/api/qualification-overrides");
    const json = (await response.json().catch(() => null)) as {
      ok?: boolean;
      canReview?: boolean;
      requests?: Array<{
        id: string;
        personName: string;
        apparatus: string;
        unitId: string;
        dateKey: string;
        requiredQualification: string;
        shiftType: string;
        status: string;
        slotIndex: number;
      }>;
    } | null;
    if (!response.ok || !json?.ok || json.canReview !== true) {
      setOverrideRequests([]);
      return;
    }
    setOverrideRequests((json.requests ?? []).filter((row) => row.status === "pending"));
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const personName = await loadTrades();
      await loadOverrideRequests();
      const [detailsResponse, scheduleResponse] = await Promise.all([
        fetch("/api/department-details"),
        fetch("/api/schedule-assignments"),
      ]);
      const json = (await detailsResponse.json().catch(() => null)) as {
        ok?: boolean;
        data?: Record<string, unknown>;
      } | null;
      const scheduleJson = (await scheduleResponse.json().catch(() => null)) as {
        ok?: boolean;
        assignments?: Record<string, unknown>;
        slotSegments?: Record<string, unknown>;
      } | null;
      if (cancelled || !json?.ok || !json.data) return;
      const data = json.data;
      const records = Array.isArray(data.schedulerPersonnelRecords)
        ? (data.schedulerPersonnelRecords as Array<Record<string, unknown>>)
        : [];
      setRoster(
        records
          .map((record) => ({
            name: String(record?.name ?? "").trim(),
            shift: String(record?.shift ?? "").split("|")[0].trim(),
          }))
          .filter((entry) => entry.name)
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
      const nextSettings = {
        adminApproval: data.tradeAdminApproval === true,
        paybackRequired: data.tradePaybackRequired === true,
        cancelApproval: data.tradeCancelApproval !== false,
        kellyDayAllowed: data.tradeKellyDayAllowed === true,
      };
      setTradeSettings(nextSettings);
      setKellyShiftSettings(parseKellyShiftSettings(data.kellyShiftSettings));
      setKellyAssignments(parseKellyAssignments(data.kellyAssignments));
      setShiftEntries(
        (Array.isArray(data.shiftInformationEntries)
          ? (data.shiftInformationEntries as Array<Record<string, unknown>>)
          : []
        ).map((entry) => ({
          shiftType: String(entry.shiftType ?? "").trim(),
          startTime: String(entry.startTime ?? ""),
          recurrence: String(entry.recurrence ?? ""),
          recurrenceCustomValue: String(entry.recurrenceCustomValue ?? ""),
          recurrenceCustomMode: String(entry.recurrenceCustomMode ?? ""),
          recurrenceWeekdays: Array.isArray(entry.recurrenceWeekdays)
            ? entry.recurrenceWeekdays.map((day) => Math.floor(Number(day)))
            : [],
          rotationStartsOn: String(entry.rotationStartsOn ?? ""),
        })),
      );
      if (!paybackDefaultApplied.current) {
        paybackDefaultApplied.current = true;
        setDraft((prev) => ({ ...prev, paybackRequired: nextSettings.paybackRequired }));
      }
      if (!cancelled) {
        const saved = scheduleJson?.ok
          ? scheduledDatesForPerson(
              personName ?? "",
              scheduleJson.assignments ?? {},
              scheduleJson.slotSegments ?? {},
            )
          : [];
        const shiftName = String(
          records.find((record) => String(record?.name ?? "").trim().toLowerCase() === (personName ?? "").trim().toLowerCase())
            ?.shift ?? "",
        )
          .split("|")[0]
          .trim();
        const shiftEntries = Array.isArray(data.shiftInformationEntries)
          ? (data.shiftInformationEntries as Array<Record<string, unknown>>)
          : [];
        const shiftEntry = shiftEntries.find(
          (entry) => String(entry.shiftType ?? "").trim().toLowerCase() === shiftName.toLowerCase(),
        );
        const generated = shiftEntry
          ? datesFromToday(
              {
                shiftType: String(shiftEntry.shiftType ?? shiftName),
                recurrence: String(shiftEntry.recurrence ?? ""),
                recurrenceCustomValue: String(shiftEntry.recurrenceCustomValue ?? ""),
                recurrenceCustomMode: String(shiftEntry.recurrenceCustomMode ?? ""),
                recurrenceWeekdays: Array.isArray(shiftEntry.recurrenceWeekdays)
                  ? shiftEntry.recurrenceWeekdays.map((day) => Math.floor(Number(day)))
                  : [],
                rotationStartsOn: String(shiftEntry.rotationStartsOn ?? ""),
              },
              3,
            )
          : [];
        setScheduledDates([...new Set([...saved, ...generated])].sort());
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadOverrideRequests, loadTrades]);

  const shiftOptions = useMemo(() => {
    const names = new Set<string>();
    for (const entry of roster) if (entry.shift) names.add(entry.shift);
    for (const trade of trades) if (trade.shiftType) names.add(trade.shiftType);
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [roster, trades]);

  const myShift = useMemo(
    () => roster.find((entry) => entry.name.toLowerCase() === myName.trim().toLowerCase())?.shift ?? "",
    [myName, roster],
  );
  const shiftEntryFor = useCallback(
    (shift: string) =>
      shiftEntries.find((entry) => entry.shiftType.toLowerCase() === shift.trim().toLowerCase()),
    [shiftEntries],
  );
  const myShiftStart = normalizeTime24(shiftEntryFor(myShift)?.startTime ?? "") || "00:00";
  const counterpartOptions = useMemo(
    () =>
      roster.filter(
        (entry) =>
          entry.name.toLowerCase() !== myName.toLowerCase() &&
          (tradeType !== "kelly" || (myShift !== "" && entry.shift.toLowerCase() === myShift.toLowerCase())),
      ),
    [myName, myShift, roster, tradeType],
  );
  const kellyDaysOf = useCallback(
    (personName: string, shift: string): string[] => {
      const today = new Date();
      const first = toDateKey(today);
      const last = toDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 365));
      const rotationDays = kellyDaysForPerson(
        kellyShiftSettings,
        kellyAssignments,
        personName,
        shift,
        shiftEntryFor(shift),
        today,
        365,
      );
      return kellyDaysAfterTrades(rotationDays, personName, tradesInEffect).filter(
        (dateKey) => dateKey >= first && dateKey <= last,
      );
    },
    [kellyAssignments, kellyShiftSettings, shiftEntryFor, tradesInEffect],
  );
  const myKellyDays = useMemo(
    () => (tradeType === "kelly" ? kellyDaysOf(myName, myShift) : []),
    [kellyDaysOf, myName, myShift, tradeType],
  );
  const counterpartKellyDays = useMemo(() => {
    if (tradeType !== "kelly" || !draft.counterpartName) return [];
    const shift = roster.find((entry) => entry.name === draft.counterpartName)?.shift ?? myShift;
    return kellyDaysOf(draft.counterpartName, shift);
  }, [draft.counterpartName, kellyDaysOf, myShift, roster, tradeType]);

  const chooseTradeType = (next: TradeType) => {
    setTradeType(next);
    setDraft({ ...EMPTY_DRAFT, paybackRequired: tradeSettings.paybackRequired });
  };

  const adminRequesterShift = useMemo(
    () => roster.find((entry) => entry.name === adminDraft.requesterName)?.shift ?? "",
    [adminDraft.requesterName, roster],
  );
  const adminRequesterShiftStart =
    normalizeTime24(shiftEntryFor(adminRequesterShift)?.startTime ?? "") || "00:00";
  const adminCounterpartOptions = useMemo(
    () =>
      roster.filter(
        (entry) =>
          entry.name !== adminDraft.requesterName &&
          (adminDraft.kind !== "kelly" ||
            (adminRequesterShift !== "" && entry.shift.toLowerCase() === adminRequesterShift.toLowerCase())),
      ),
    [adminDraft.kind, adminDraft.requesterName, adminRequesterShift, roster],
  );
  const adminRequesterKellyDays = useMemo(
    () =>
      adminDraft.kind === "kelly" && adminDraft.requesterName
        ? kellyDaysOf(adminDraft.requesterName, adminRequesterShift)
        : [],
    [adminDraft.kind, adminDraft.requesterName, adminRequesterShift, kellyDaysOf],
  );
  const adminCounterpartKellyDays = useMemo(() => {
    if (adminDraft.kind !== "kelly" || !adminDraft.counterpartName) return [];
    const shift = roster.find((entry) => entry.name === adminDraft.counterpartName)?.shift ?? adminRequesterShift;
    return kellyDaysOf(adminDraft.counterpartName, shift);
  }, [adminDraft.counterpartName, adminDraft.kind, adminRequesterShift, kellyDaysOf, roster]);

  const chooseAdminKind = (next: TradeType) => {
    setAdminDraft((prev) => ({
      ...EMPTY_ADMIN_DRAFT,
      kind: next,
      requesterName: prev.requesterName,
    }));
  };

  const chooseAdminRequester = (name: string) => {
    setAdminDraft((prev) => ({
      ...prev,
      requesterName: name,
      counterpartName: "",
      tradeDate: "",
      startTime: "",
      endTime: "",
      fullShift: false,
      paybackDate: "",
    }));
  };

  const submitAdminEntry = async () => {
    const { kind, requesterName, counterpartName, tradeDate, paybackDate, fullShift, reason } = adminDraft;
    if (!requesterName) {
      setNotice("Choose the person who is requesting the trade.");
      return;
    }
    if (!counterpartName) {
      setNotice("Choose the person they are trading with.");
      return;
    }
    let startTime = "";
    let endTime = "";
    if (kind === "kelly") {
      if (!tradeDate) {
        setNotice(`Choose ${requesterName}'s Kelly day to trade.`);
        return;
      }
      if (!paybackDate) {
        setNotice(`Choose the ${counterpartName} Kelly day they take off instead.`);
        return;
      }
    } else {
      startTime = fullShift ? adminRequesterShiftStart : normalizeTime24(adminDraft.startTime);
      endTime = fullShift ? adminRequesterShiftStart : normalizeTime24(adminDraft.endTime);
      if (!tradeDate) {
        setNotice("Enter the date.");
        return;
      }
      if (!startTime || !endTime) {
        setNotice("Enter start and end times in 24-hour format, for example 08:00 and 10:00.");
        return;
      }
      if (startTime === endTime && !fullShift) {
        setNotice("Start and end times are the same. Check 24 hour to trade the whole shift.");
        return;
      }
      if (tradeSettings.paybackRequired && !paybackDate) {
        setNotice("Payback is required, so enter the date they work instead.");
        return;
      }
    }
    setIsSaving(true);
    try {
      const response = await fetch("/api/trades/admin-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          requesterName,
          counterpartName,
          tradeDate,
          startTime,
          endTime,
          fullShift,
          paybackDate: kind === "kelly" || tradeSettings.paybackRequired ? paybackDate : "",
          reason,
        }),
      });
      const json = (await response.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
      if (!response.ok || !json?.ok) {
        setNotice(json?.message || "The trade could not be entered.");
        return;
      }
      setAdminDraft({ ...EMPTY_ADMIN_DRAFT });
      await loadTrades();
      setNotice(
        `Trade entered for ${requesterName} and ${counterpartName}. It is approved and is on the schedule now.`,
      );
    } finally {
      setIsSaving(false);
    }
  };

  const visibleTrades = useMemo(() => {
    if (!canSeeAll || filter === ALL_TRADES_FILTER) return trades;
    if (filter === MY_TRADES_FILTER) {
      return trades.filter(
        (trade) => trade.requesterUsername === username || trade.counterpartUsername === username,
      );
    }
    return trades.filter((trade) => trade.shiftType === filter);
  }, [canSeeAll, filter, trades, username]);

  const submitKellyRequest = async () => {
    if (!draft.counterpartName) {
      setNotice("Choose who you are trading with.");
      return;
    }
    if (!draft.tradeDate) {
      setNotice("Choose your Kelly day to trade.");
      return;
    }
    if (!draft.paybackDate) {
      setNotice(`Choose the ${draft.counterpartName} Kelly day you take off instead.`);
      return;
    }
    setIsSaving(true);
    try {
      const response = await fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "kelly",
          counterpartName: draft.counterpartName,
          tradeDate: draft.tradeDate,
          paybackDate: draft.paybackDate,
          reason: draft.reason,
        }),
      });
      const json = (await response.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
      if (!response.ok || !json?.ok) {
        setNotice(json?.message || "The Kelly day trade request could not be sent.");
        return;
      }
      setDraft({ ...EMPTY_DRAFT, paybackRequired: tradeSettings.paybackRequired });
      await loadTrades();
      setNotice(
        `Kelly day trade request sent to ${draft.counterpartName}. After they accept, a shift commander must approve it.`,
      );
    } finally {
      setIsSaving(false);
    }
  };

  const submitRequest = async () => {
    if (tradeType === "kelly") {
      await submitKellyRequest();
      return;
    }
    const startTime = draft.fullShift ? myShiftStart : normalizeTime24(draft.startTime);
    const endTime = draft.fullShift ? myShiftStart : normalizeTime24(draft.endTime);
    if (!draft.counterpartName) {
      setNotice("Choose who you are trading with.");
      return;
    }
    if (!draft.tradeDate) {
      setNotice("Enter the date.");
      return;
    }
    if (!startTime || !endTime) {
      setNotice("Enter start and end times in 24-hour format, for example 08:00 and 10:00.");
      return;
    }
    if (startTime === endTime && !draft.fullShift) {
      setNotice("Start and end times are the same. Check 24 hour to trade the whole shift.");
      return;
    }
    if (tradeSettings.paybackRequired && !draft.paybackDate) {
      setNotice("Payback is required, so enter the date you work instead.");
      return;
    }
    setIsSaving(true);
    try {
      const response = await fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          kind: "hours",
          startTime,
          endTime,
          paybackRequired: tradeSettings.paybackRequired,
          paybackDate: tradeSettings.paybackRequired ? draft.paybackDate : "",
        }),
      });
      const json = (await response.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
      if (!response.ok || !json?.ok) {
        setNotice(json?.message || "The trade request could not be sent.");
        return;
      }
      setDraft({ ...EMPTY_DRAFT, paybackRequired: tradeSettings.paybackRequired });
      await loadTrades();
      setNotice(`Trade request sent to ${draft.counterpartName}.`);
    } finally {
      setIsSaving(false);
    }
  };

  const answerTrade = async (
    trade: TradeRecord,
    action:
      | "accept"
      | "deny"
      | "approve"
      | "admin_deny"
      | "cancel_request"
      | "cancel_accept"
      | "cancel_decline"
      | "cancel_approve"
      | "cancel_admin_deny",
  ) => {
    const denialReason = (denyReasons[trade.id] ?? "").trim();
    if ((action === "deny" || action === "admin_deny" || action === "cancel_admin_deny") && !denialReason) {
      setNotice("Enter a reason before denying.");
      return;
    }
    if (action === "cancel_decline" && !denialReason) {
      setNotice("Enter a reason for keeping the trade.");
      return;
    }
    const response = await fetch(`/api/trades/${encodeURIComponent(trade.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, denialReason }),
    });
    const json = (await response.json().catch(() => null)) as {
      ok?: boolean;
      message?: string;
      trade?: TradeRecord;
    } | null;
    if (!response.ok || !json?.ok) {
      setNotice(json?.message || "The trade could not be updated.");
      return;
    }
    await loadTrades();
    if (json.message) setNotice(json.message);
    if (json.trade?.status === "cancelled") {
      setNotice(
        json.trade.kind === "kelly"
          ? "The Kelly day trade is cancelled. Both Kelly days are back to how they were."
          : "The trade is cancelled. Open Schedule and refresh it. Both days are back to how they were before the trade.",
      );
    }
  };

  const answerOverride = async (id: string, action: "approve" | "deny", denialReason = "") => {
    const reason = denialReason.trim();
    if (action === "deny" && !reason) {
      setDenyPromptError("Enter a reason before denying.");
      return;
    }
    const response = await fetch(`/api/qualification-overrides/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, denialReason: reason }),
    });
    const json = (await response.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
    if (!response.ok || !json?.ok) {
      const message = json?.message || "The permission request could not be updated.";
      if (action === "deny") setDenyPromptError(message);
      else setNotice(message);
      return;
    }
    const removal = overrideRequests.some(
      (request) => request.id === id && request.requiredQualification === "Remove from seat",
    );
    const partial = overrideRequests.some(
      (request) => request.id === id && request.requiredQualification.startsWith("Partial shift "),
    );
    setDenyPromptId(null);
    setDenyPromptReason("");
    setDenyPromptError("");
    await loadOverrideRequests();
    setNotice(
      action === "approve"
        ? partial
          ? "Those hours are on the schedule."
          : removal
            ? "They are removed from that seat."
            : "The seat is approved."
        : partial
          ? "The partial shift was denied."
          : removal
            ? "The cancellation stays denied and the person remains on the schedule."
            : "The request is denied and the person is removed from that seat.",
    );
  };

  return (
    <section className="page-section">
      <header className="page-header">
        <h1>Trades</h1>
        <p>Ask another member to cover part or all of a shift you are scheduled to work.</p>
      </header>
      <article className="panel">
        <h3>New Trade Request</h3>
        <div className="trade-request-top-row trade-request-type-row">
          <label>
            Trade Type
            <select value={tradeType} onChange={(event) => chooseTradeType(event.target.value as TradeType)}>
              <option value="">Choose Hours or Kelly Days</option>
              <option value="hours">Hours</option>
              {tradeSettings.kellyDayAllowed ? <option value="kelly">Kelly Days</option> : null}
            </select>
          </label>
        </div>
        {tradeType === "hours" ? (
          <>
            <div className="trade-request-top-row">
              <label>
                Trade With
                <select
                  value={draft.counterpartName}
                  onChange={(event) => setDraft((prev) => ({ ...prev, counterpartName: event.target.value }))}
                >
                  <option value="">Choose a person</option>
                  {counterpartOptions.map((entry) => (
                    <option key={entry.name} value={entry.name}>
                      {entry.name}
                      {entry.shift ? ` (${entry.shift})` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Date
                <input
                  type="date"
                  value={draft.tradeDate}
                  onChange={(event) => setDraft((prev) => ({ ...prev, tradeDate: event.target.value }))}
                />
              </label>
              <label>
                Select Scheduled Day
                <select
                  value={scheduledDates.includes(draft.tradeDate) ? draft.tradeDate : ""}
                  onChange={(event) => setDraft((prev) => ({ ...prev, tradeDate: event.target.value }))}
                >
                  <option value="">
                    {scheduledDates.length === 0 ? "No scheduled days yet" : "Choose a scheduled day"}
                  </option>
                  {scheduledDates.map((date) => (
                    <option key={date} value={date}>
                      {formatScheduledDate(date)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="trade-request-top-row trade-request-time-row">
              <label>
                Start Time
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="08:00"
                  disabled={draft.fullShift}
                  value={draft.fullShift ? myShiftStart : draft.startTime}
                  onChange={(event) => setDraft((prev) => ({ ...prev, startTime: event.target.value }))}
                  onBlur={(event) => {
                    const value = normalizeTime24(event.target.value);
                    if (value) setDraft((prev) => ({ ...prev, startTime: value }));
                  }}
                />
              </label>
              <label>
                End Time
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="10:00"
                  disabled={draft.fullShift}
                  value={draft.fullShift ? myShiftStart : draft.endTime}
                  onChange={(event) => setDraft((prev) => ({ ...prev, endTime: event.target.value }))}
                  onBlur={(event) => {
                    const value = normalizeTime24(event.target.value);
                    if (value) setDraft((prev) => ({ ...prev, endTime: value }));
                  }}
                />
              </label>
              <label className="additional-field-check trade-full-shift-check">
                <input
                  type="checkbox"
                  checked={draft.fullShift}
                  onChange={(event) => setDraft((prev) => ({ ...prev, fullShift: event.target.checked }))}
                />
                24 hour (whole shift)
              </label>
            </div>
            <div className="department-edit-grid">
              <label className={tradeSettings.paybackRequired ? undefined : "department-field-disabled"}>
                Date You Work Instead
                <input
                  type="date"
                  disabled={!tradeSettings.paybackRequired}
                  value={draft.paybackDate}
                  onChange={(event) => setDraft((prev) => ({ ...prev, paybackDate: event.target.value }))}
                />
              </label>
              <label>
                Reason
                <input
                  type="text"
                  value={draft.reason}
                  onChange={(event) => setDraft((prev) => ({ ...prev, reason: event.target.value }))}
                />
              </label>
            </div>
            <p className="field-hint">
              Type a date or choose one from Select Scheduled Day. Times use 24-hour format, such as 08:00.
            </p>
            {draft.fullShift ? (
              <p className="field-hint">
                24 hour trades the whole shift starting at {myShiftStart}.
              </p>
            ) : null}
          </>
        ) : null}
        {tradeType === "kelly" ? (
          <>
            <div className="trade-request-top-row">
              <label>
                Trade With
                <select
                  value={draft.counterpartName}
                  onChange={(event) =>
                    setDraft((prev) => ({ ...prev, counterpartName: event.target.value, paybackDate: "" }))
                  }
                >
                  <option value="">
                    {counterpartOptions.length === 0 ? "No one else is on your shift" : "Choose a person"}
                  </option>
                  {counterpartOptions.map((entry) => (
                    <option key={entry.name} value={entry.name}>
                      {entry.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Date to Trade (your Kelly day, you work it)
                <select
                  value={draft.tradeDate}
                  onChange={(event) => setDraft((prev) => ({ ...prev, tradeDate: event.target.value }))}
                >
                  <option value="">
                    {myKellyDays.length === 0 ? "You have no Kelly days in the next 365 days" : "Choose your Kelly day"}
                  </option>
                  {myKellyDays.map((date) => (
                    <option key={date} value={date}>
                      {formatScheduledDate(date)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Their Kelly Day (you take it off instead)
                <select
                  value={draft.paybackDate}
                  disabled={!draft.counterpartName}
                  onChange={(event) => setDraft((prev) => ({ ...prev, paybackDate: event.target.value }))}
                >
                  <option value="">
                    {!draft.counterpartName
                      ? "Choose a person first"
                      : counterpartKellyDays.length === 0
                        ? `${draft.counterpartName} has no Kelly days in the next 365 days`
                        : `Choose ${draft.counterpartName}'s Kelly day`}
                  </option>
                  {counterpartKellyDays
                    .filter((date) => date !== draft.tradeDate)
                    .map((date) => (
                      <option key={date} value={date}>
                        {formatScheduledDate(date)}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <div className="department-edit-grid">
              <label>
                Reason
                <input
                  type="text"
                  value={draft.reason}
                  onChange={(event) => setDraft((prev) => ({ ...prev, reason: event.target.value }))}
                />
              </label>
            </div>
            <p className="field-hint">
              Kelly day trades are full days, so there are no times. On your Kelly day you work in{" "}
              {draft.counterpartName || "the other person"}&apos;s seat and they are off. On their Kelly day they work in
              your seat and you are off. After they accept, a shift commander must approve the trade.
            </p>
          </>
        ) : null}
        {tradeType ? (
          <>
            {tradeSettings.adminApproval ? (
              <p className="field-hint">
                This department requires an administrator to approve a trade after the other person accepts.
              </p>
            ) : null}
            {tradeSettings.cancelApproval ? (
              <p className="field-hint">
                Cancelling an accepted trade requires an administrator's approval before the schedule is changed back.
              </p>
            ) : null}
            <button
              type="button"
              className="primary-button compact-button"
              disabled={isSaving}
              onClick={() => void submitRequest()}
            >
              Submit Trade Request
            </button>
          </>
        ) : null}
      </article>
      {canSeeAll ? (
        <article className="panel">
          <h3>Enter a Trade for Members</h3>
          <p className="field-hint">
            For trades agreed outside the app. Both people are chosen here, so nobody has to accept it. It is saved as
            approved right away and changes the schedule.
          </p>
          <div className="trade-request-top-row trade-request-type-row">
            <label>
              Trade Type
              <select value={adminDraft.kind} onChange={(event) => chooseAdminKind(event.target.value as TradeType)}>
                <option value="">Choose Hours or Kelly Days</option>
                <option value="hours">Hours</option>
                {tradeSettings.kellyDayAllowed ? <option value="kelly">Kelly Days</option> : null}
              </select>
            </label>
          </div>
          {adminDraft.kind ? (
            <>
              <div className="trade-request-top-row">
                <label>
                  Requested By
                  <select value={adminDraft.requesterName} onChange={(event) => chooseAdminRequester(event.target.value)}>
                    <option value="">Choose a person</option>
                    {roster.map((entry) => (
                      <option key={entry.name} value={entry.name}>
                        {entry.name}
                        {entry.shift ? ` (${entry.shift})` : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Trade With
                  <select
                    value={adminDraft.counterpartName}
                    disabled={!adminDraft.requesterName}
                    onChange={(event) =>
                      setAdminDraft((prev) => ({
                        ...prev,
                        counterpartName: event.target.value,
                        tradeDate: "",
                        paybackDate: "",
                      }))
                    }
                  >
                    <option value="">
                      {!adminDraft.requesterName
                        ? "Choose the requester first"
                        : adminCounterpartOptions.length === 0
                          ? "No one else is available"
                          : "Choose a person"}
                    </option>
                    {adminCounterpartOptions.map((entry) => (
                      <option key={entry.name} value={entry.name}>
                        {entry.name}
                        {entry.shift ? ` (${entry.shift})` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {adminDraft.kind === "hours" ? (
                <>
                  <div className="trade-request-top-row trade-request-time-row">
                    <label>
                      Date
                      <input
                        type="date"
                        value={adminDraft.tradeDate}
                        onChange={(event) => setAdminDraft((prev) => ({ ...prev, tradeDate: event.target.value }))}
                      />
                    </label>
                    <label>
                      Start Time
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="08:00"
                        disabled={adminDraft.fullShift}
                        value={adminDraft.fullShift ? adminRequesterShiftStart : adminDraft.startTime}
                        onChange={(event) => setAdminDraft((prev) => ({ ...prev, startTime: event.target.value }))}
                        onBlur={(event) => {
                          const value = normalizeTime24(event.target.value);
                          if (value) setAdminDraft((prev) => ({ ...prev, startTime: value }));
                        }}
                      />
                    </label>
                    <label>
                      End Time
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="10:00"
                        disabled={adminDraft.fullShift}
                        value={adminDraft.fullShift ? adminRequesterShiftStart : adminDraft.endTime}
                        onChange={(event) => setAdminDraft((prev) => ({ ...prev, endTime: event.target.value }))}
                        onBlur={(event) => {
                          const value = normalizeTime24(event.target.value);
                          if (value) setAdminDraft((prev) => ({ ...prev, endTime: value }));
                        }}
                      />
                    </label>
                    <label className="additional-field-check trade-full-shift-check">
                      <input
                        type="checkbox"
                        checked={adminDraft.fullShift}
                        onChange={(event) => setAdminDraft((prev) => ({ ...prev, fullShift: event.target.checked }))}
                      />
                      24 hour (whole shift)
                    </label>
                  </div>
                  <div className="department-edit-grid">
                    <label className={tradeSettings.paybackRequired ? undefined : "department-field-disabled"}>
                      Date They Work Instead
                      <input
                        type="date"
                        disabled={!tradeSettings.paybackRequired}
                        value={adminDraft.paybackDate}
                        onChange={(event) => setAdminDraft((prev) => ({ ...prev, paybackDate: event.target.value }))}
                      />
                    </label>
                    <label>
                      Reason
                      <input
                        type="text"
                        value={adminDraft.reason}
                        onChange={(event) => setAdminDraft((prev) => ({ ...prev, reason: event.target.value }))}
                      />
                    </label>
                  </div>
                  <p className="field-hint">Times use 24-hour format, such as 08:00.</p>
                </>
              ) : (
                <>
                  <div className="trade-request-top-row">
                    <label>
                      Date to Trade (their Kelly day, they work it)
                      <select
                        value={adminDraft.tradeDate}
                        disabled={!adminDraft.requesterName}
                        onChange={(event) => setAdminDraft((prev) => ({ ...prev, tradeDate: event.target.value }))}
                      >
                        <option value="">
                          {adminRequesterKellyDays.length === 0
                            ? "No Kelly days in the next 365 days"
                            : "Choose the requester's Kelly day"}
                        </option>
                        {adminRequesterKellyDays.map((date) => (
                          <option key={date} value={date}>
                            {formatScheduledDate(date)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Their Kelly Day (they take it off instead)
                      <select
                        value={adminDraft.paybackDate}
                        disabled={!adminDraft.counterpartName}
                        onChange={(event) => setAdminDraft((prev) => ({ ...prev, paybackDate: event.target.value }))}
                      >
                        <option value="">
                          {!adminDraft.counterpartName
                            ? "Choose the other person first"
                            : adminCounterpartKellyDays.length === 0
                              ? `${adminDraft.counterpartName} has no Kelly days in the next 365 days`
                              : `Choose ${adminDraft.counterpartName}'s Kelly day`}
                        </option>
                        {adminCounterpartKellyDays
                          .filter((date) => date !== adminDraft.tradeDate)
                          .map((date) => (
                            <option key={date} value={date}>
                              {formatScheduledDate(date)}
                            </option>
                          ))}
                      </select>
                    </label>
                  </div>
                  <div className="department-edit-grid">
                    <label>
                      Reason
                      <input
                        type="text"
                        value={adminDraft.reason}
                        onChange={(event) => setAdminDraft((prev) => ({ ...prev, reason: event.target.value }))}
                      />
                    </label>
                  </div>
                </>
              )}
              <button
                type="button"
                className="primary-button compact-button"
                disabled={isSaving}
                onClick={() => void submitAdminEntry()}
              >
                Enter Approved Trade
              </button>
            </>
          ) : null}
        </article>
      ) : null}
      <article className="panel" id="active-requests" ref={activeRequestsRef}>
        <div className="trades-active-header">
          <h3>Active Requests</h3>
          {canSeeAll ? (
            <label>
              Show
              <select value={filter} onChange={(event) => setFilter(event.target.value)}>
                <option value={ALL_TRADES_FILTER}>All trades</option>
                <option value={MY_TRADES_FILTER}>My trades</option>
                {shiftOptions.map((shift) => (
                  <option key={shift} value={shift}>
                    {shift}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
        {visibleTrades.length === 0 && overrideRequests.length === 0 ? (
          <p className="field-hint">No trades yet.</p>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Shift</th>
                  <th>Requester</th>
                  <th>Covered By</th>
                  <th>Date and Hours</th>
                  <th>Payback</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {overrideRequests.map((request, index) => (
                  <tr
                    key={`override-${request.id}`}
                    className="trades-override-row trades-override-row-link"
                    style={{ top: `${index * 2.6}rem` }}
                    title="Show this request on the schedule"
                    onClick={() => {
                      const params = new URLSearchParams();
                      if (request.dateKey) params.set("date", request.dateKey);
                      if (request.shiftType) params.set("shift", request.shiftType);
                      const unit = request.unitId || request.apparatus;
                      if (unit) params.set("unit", unit);
                      navigate(`/personnel/schedule?${params.toString()}`);
                    }}
                  >
                    <td>{`* ${request.shiftType || "—"}`}</td>
                    <td>{request.personName}</td>
                    <td>{request.apparatus || "—"}</td>
                    <td>
                      {request.requiredQualification.startsWith("Partial shift ")
                        ? `${formatMonthDayYear(request.dateKey)} ${request.requiredQualification
                            .replace("Partial shift ", "")
                            .replace("-", "–")}`
                        : formatMonthDayYear(request.dateKey)}
                    </td>
                    <td>—</td>
                    <td>
                      {request.requiredQualification === "Remove from seat"
                        ? "Request to cancel shift"
                        : request.requiredQualification.startsWith("Partial shift ")
                          ? `Asked to work ${request.requiredQualification.replace("Partial shift ", "").replace("-", " to ")}`
                          : `Needs approval for ${request.requiredQualification}`}
                    </td>
                    <td>Pending</td>
                    <td>
                      <div className="trades-override-actions">
                        <button
                          type="button"
                          className="primary-button compact-button"
                          onClick={(event) => {
                            event.stopPropagation();
                            void answerOverride(request.id, "approve");
                          }}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="secondary-button compact-button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setDenyPromptId(request.id);
                            setDenyPromptReason("");
                            setDenyPromptError("");
                          }}
                        >
                          Deny
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {visibleTrades.map((trade) => {
                  const isCounterpart = trade.counterpartUsername === username;
                  const isParty = isCounterpart || trade.requesterUsername === username;
                  const canAnswerCancel =
                    trade.status === "cancel_requested" &&
                    isParty &&
                    username !== (trade.cancelRequestedBy ?? "");
                  return (
                    <tr key={trade.id}>
                      <td>{trade.shiftType || "—"}</td>
                      <td>{trade.requesterName}</td>
                      <td>{trade.counterpartName}</td>
                      <td>
                        {trade.kind === "kelly"
                          ? `${formatMonthDayYear(trade.tradeDate)} Kelly day trade`
                          : trade.startTime === trade.endTime
                            ? `${formatMonthDayYear(trade.tradeDate)} 24 hours from ${trade.startTime}`
                            : `${formatMonthDayYear(trade.tradeDate)} ${trade.startTime}–${trade.endTime}`}
                      </td>
                      <td>
                        {trade.kind === "kelly"
                          ? `${formatMonthDayYear(trade.paybackDate)} (${trade.counterpartName}'s Kelly day)`
                          : trade.paybackRequired
                            ? formatMonthDayYear(trade.paybackDate)
                            : "Not required"}
                      </td>
                      <td>{trade.reason || "—"}</td>
                      <td>
                        {statusLabel(trade)}
                        {trade.statusNote ? <div className="field-hint">{trade.statusNote}</div> : null}
                      </td>
                      <td>
                        {trade.status === "requested" && isCounterpart ? (
                          <div className="trades-action-cell">
                            <button
                              type="button"
                              className="primary-button compact-button"
                              onClick={() => void answerTrade(trade, "accept")}
                            >
                              Accept
                            </button>
                            <input
                              type="text"
                              placeholder="Reason to deny"
                              value={denyReasons[trade.id] ?? ""}
                              onChange={(event) =>
                                setDenyReasons((prev) => ({ ...prev, [trade.id]: event.target.value }))
                              }
                            />
                            <button
                              type="button"
                              className="secondary-button compact-button"
                              onClick={() => void answerTrade(trade, "deny")}
                            >
                              Deny
                            </button>
                          </div>
                        ) : trade.status === "awaiting_admin" && canSeeAll ? (
                          <div className="trades-action-cell">
                            <button
                              type="button"
                              className="primary-button compact-button"
                              onClick={() => void answerTrade(trade, "approve")}
                            >
                              Approve
                            </button>
                            <input
                              type="text"
                              placeholder="Reason to deny"
                              value={denyReasons[trade.id] ?? ""}
                              onChange={(event) =>
                                setDenyReasons((prev) => ({ ...prev, [trade.id]: event.target.value }))
                              }
                            />
                            <button
                              type="button"
                              className="secondary-button compact-button"
                              onClick={() => void answerTrade(trade, "admin_deny")}
                            >
                              Deny
                            </button>
                          </div>
                        ) : trade.status === "accepted" && isParty ? (
                          <button
                            type="button"
                            className="secondary-button compact-button"
                            onClick={() => void answerTrade(trade, "cancel_request")}
                          >
                            Cancel Requested Trade
                          </button>
                        ) : canAnswerCancel ? (
                          <div className="trades-action-cell">
                            <button
                              type="button"
                              className="primary-button compact-button"
                              onClick={() => void answerTrade(trade, "cancel_accept")}
                            >
                              Accept Cancellation
                            </button>
                            <input
                              type="text"
                              placeholder="Reason to keep the trade"
                              value={denyReasons[trade.id] ?? ""}
                              onChange={(event) =>
                                setDenyReasons((prev) => ({ ...prev, [trade.id]: event.target.value }))
                              }
                            />
                            <button
                              type="button"
                              className="secondary-button compact-button"
                              onClick={() => void answerTrade(trade, "cancel_decline")}
                            >
                              Keep Trade
                            </button>
                          </div>
                        ) : trade.status === "cancel_awaiting_admin" && canSeeAll ? (
                          <div className="trades-action-cell">
                            <button
                              type="button"
                              className="primary-button compact-button"
                              onClick={() => void answerTrade(trade, "cancel_approve")}
                            >
                              Approve Cancellation
                            </button>
                            <input
                              type="text"
                              placeholder="Reason to deny"
                              value={denyReasons[trade.id] ?? ""}
                              onChange={(event) =>
                                setDenyReasons((prev) => ({ ...prev, [trade.id]: event.target.value }))
                              }
                            />
                            <button
                              type="button"
                              className="secondary-button compact-button"
                              onClick={() => void answerTrade(trade, "cancel_admin_deny")}
                            >
                              Deny
                            </button>
                          </div>
                        ) : trade.status === "denied" || trade.status === "admin_denied" ? (
                          trade.denialReason || "—"
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </article>
      {denyPromptId ? (
        <div className="schedule-notice-backdrop" role="dialog" aria-modal="true" aria-labelledby="deny-override-title">
          <div className="schedule-notice">
            <p id="deny-override-title">Enter a reason to deny this request.</p>
            <input
              className="qualification-override-deny-input"
              type="text"
              value={denyPromptReason}
              autoFocus
              onChange={(event) => {
                setDenyPromptReason(event.target.value);
                setDenyPromptError("");
              }}
            />
            {denyPromptError ? <p className="field-error">{denyPromptError}</p> : null}
            <div className="schedule-notice-actions">
              <button
                type="button"
                className="secondary-button compact-button"
                onClick={() => void answerOverride(denyPromptId, "deny", denyPromptReason)}
              >
                Deny
              </button>
              <button
                type="button"
                className="secondary-button compact-button"
                onClick={() => {
                  setDenyPromptId(null);
                  setDenyPromptReason("");
                  setDenyPromptError("");
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
      <ScheduleNoticeDialog message={notice} onClose={() => setNotice(null)} />
    </section>
  );
}
