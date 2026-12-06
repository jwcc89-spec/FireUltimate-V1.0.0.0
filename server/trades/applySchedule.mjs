/**
 * Step 12: when a trade is accepted, split the schedule.
 * The other person takes the leaving person's own seat for the requested hours. Only when they do
 * not meet that seat's qualification does the crew get re-seated so a qualified person holds it.
 * The payback day uses the same rule. scheduleChangeJson keeps the previous day so a later cancel
 * can put it back.
 */

import {
  allApparatusPlacements,
  assignPeopleToSeats,
  bestRank,
  readTradeDepartment,
  scheduleSnapshotFromRows,
  seatRank,
  shiftWindow,
  tradeInterval,
  tradeRequestBlockReasonFromStored,
} from "./eligibility.mjs";

function overlaps(start, end, otherStart, otherEnd) {
  return Math.max(start, otherStart) < Math.min(end, otherEnd);
}

function sameName(left, right) {
  return String(left ?? "").trim().toLowerCase() === String(right ?? "").trim().toLowerCase();
}

function unwrap(row) {
  const payload = row?.assignmentsJson && typeof row.assignmentsJson === "object" ? row.assignmentsJson : {};
  const assignments =
    payload.assignments && typeof payload.assignments === "object" ? payload.assignments : payload;
  const overtimeSplit =
    payload.overtimeSplit && typeof payload.overtimeSplit === "object" ? payload.overtimeSplit : {};
  const slotSegments =
    payload.slotSegments && typeof payload.slotSegments === "object" ? payload.slotSegments : {};
  return { assignments, overtimeSplit, slotSegments };
}

function cloneRows(rows) {
  return (rows ?? []).map((row) => ({
    shiftType: row.shiftType,
    dateKey: row.dateKey,
    assignmentsJson: structuredClone(row.assignmentsJson ?? {}),
  }));
}

function mergeSegments(segments) {
  const sorted = [...segments].sort(
    (left, right) =>
      left.startMinutes - right.startMinutes || left.personnelName.localeCompare(right.personnelName),
  );
  const merged = [];
  for (const segment of sorted) {
    if (!(segment.endMinutes > segment.startMinutes)) continue;
    const last = merged[merged.length - 1];
    if (
      last &&
      last.personnelName === segment.personnelName &&
      last.source === segment.source &&
      last.tradeRef === segment.tradeRef &&
      last.endMinutes === segment.startMinutes
    ) {
      last.endMinutes = segment.endMinutes;
      continue;
    }
    merged.push({ ...segment });
  }
  return merged;
}

function mergeIntervals(intervals) {
  const sorted = intervals.filter((interval) => interval.end > interval.start).sort((left, right) => left.start - right.start);
  const merged = [];
  for (const interval of sorted) {
    const last = merged[merged.length - 1];
    if (last && interval.start <= last.end) last.end = Math.max(last.end, interval.end);
    else merged.push({ start: interval.start, end: interval.end });
  }
  return merged;
}

function subtractInterval(intervals, start, end) {
  const next = [];
  for (const interval of intervals) {
    if (interval.end <= start || interval.start >= end) {
      next.push(interval);
      continue;
    }
    if (interval.start < start) next.push({ start: interval.start, end: start });
    if (interval.end > end) next.push({ start: end, end: interval.end });
  }
  return next;
}

function coversWindow(intervals, start, end) {
  return mergeIntervals(intervals).some((interval) => interval.start <= start && interval.end >= end);
}

function maxConcurrent(people, windowStart, windowEnd) {
  const events = [];
  for (const person of people) {
    for (const interval of person.intervals) {
      const start = Math.max(windowStart, interval.start);
      const end = Math.min(windowEnd, interval.end);
      if (end <= start) continue;
      events.push({ time: start, delta: 1 });
      events.push({ time: end, delta: -1 });
    }
  }
  events.sort((left, right) => left.time - right.time || left.delta - right.delta);
  let current = 0;
  let highest = 0;
  for (const event of events) {
    current += event.delta;
    if (current > highest) highest = current;
  }
  return highest;
}

/** Trade hours on the shift's clock. 02:00-05:00 on a 07:00 shift is the next morning. */
function alignedTradeInterval(startTime, endTime, windowStart) {
  let [start, end] = tradeInterval(startTime, endTime);
  if (end <= windowStart) {
    start += 1440;
    end += 1440;
  }
  return [start, end];
}

function arriverMeetsSeat(department, apparatus, slotIndex, arriverName) {
  const rank = seatRank(apparatus, slotIndex, department.rankMap);
  if (rank === null) return true;
  const person = department.personnel.find((entry) => sameName(entry.name, arriverName));
  const best = bestRank(person, department.rankMap);
  return Number.isFinite(best) && best <= rank;
}

/** Puts the arriving person in the leaving person's own seat for the traded hours. */
function coverSeatDirectly(parts, unitId, slotIndex, window, cut, cover) {
  const { leaverName, arriverName, tradeId } = cover;
  const [windowStart, windowEnd] = window;
  const [cutStart, cutEnd] = cut;
  if (!Array.isArray(parts.slotSegments[unitId])) parts.slotSegments[unitId] = [];
  if (!Array.isArray(parts.assignments[unitId])) parts.assignments[unitId] = [];
  const flags = Array.isArray(parts.overtimeSplit[unitId]) ? [...parts.overtimeSplit[unitId]] : [];
  while (parts.slotSegments[unitId].length <= slotIndex) parts.slotSegments[unitId].push([]);
  while (parts.assignments[unitId].length <= slotIndex) parts.assignments[unitId].push("");
  while (flags.length <= slotIndex) flags.push(false);
  const stored = Array.isArray(parts.slotSegments[unitId][slotIndex]) ? parts.slotSegments[unitId][slotIndex] : [];
  const leaverInSegments = stored.some((segment) => sameName(segment?.personnelName, leaverName));
  const pieces = leaverInSegments
    ? stored.map((segment) => ({ ...segment }))
    : [
        {
          id: `${tradeId}-${slotIndex}-base`,
          assigneeType: "personnel",
          personnelName: leaverName,
          startMinutes: windowStart,
          endMinutes: windowEnd,
          source: "manual",
          overtime: false,
        },
      ];
  const next = [];
  for (const piece of pieces) {
    const start = Number(piece.startMinutes);
    const end = Number(piece.endMinutes);
    if (!sameName(piece.personnelName, leaverName) || !overlaps(start, end, cutStart, cutEnd)) {
      next.push(piece);
      continue;
    }
    const mark = { source: "trade", tradeRef: tradeId, overtime: false, assigneeType: "personnel" };
    if (start < cutStart) {
      next.push({ ...piece, ...mark, id: `${tradeId}-${slotIndex}-${start}`, startMinutes: start, endMinutes: cutStart });
    }
    next.push({
      ...piece,
      ...mark,
      id: `${tradeId}-${slotIndex}-${Math.max(start, cutStart)}`,
      personnelName: arriverName,
      startMinutes: Math.max(start, cutStart),
      endMinutes: Math.min(end, cutEnd),
    });
    if (end > cutEnd) {
      next.push({ ...piece, ...mark, id: `${tradeId}-${slotIndex}-${cutEnd}`, startMinutes: cutEnd, endMinutes: end });
    }
  }
  const merged = mergeSegments(next);
  const wholeShift =
    merged.length === 1 && merged[0].startMinutes <= windowStart && merged[0].endMinutes >= windowEnd;
  if (wholeShift) {
    const current = String(parts.assignments[unitId][slotIndex] ?? "");
    parts.assignments[unitId][slotIndex] = current.includes("||OT||")
      ? current
          .split("||OT||")
          .map((name) => (sameName(name, leaverName) ? arriverName : name))
          .join("||OT||")
      : merged[0].personnelName;
    parts.slotSegments[unitId][slotIndex] = [];
    flags[slotIndex] = false;
  } else {
    parts.assignments[unitId][slotIndex] = merged[0]?.personnelName ?? "";
    parts.slotSegments[unitId][slotIndex] = merged;
    flags[slotIndex] = true;
  }
  parts.overtimeSplit[unitId] = flags;
}

function coverDay(rows, department, originals, cover) {
  const { dateKey, leaverName, arriverName, startTime, endTime, tradeId } = cover;
  const snapshot = scheduleSnapshotFromRows(rows);
  const leaverSeats = allApparatusPlacements(
    dateKey,
    snapshot.assignments,
    snapshot.slotSegments,
    department.shiftEntries,
  ).filter((seat) => {
    if (!sameName(seat.name, leaverName)) return false;
    const [windowStart] = shiftWindow(seat.shiftType, department.shiftEntries);
    const [tradeStart, tradeEnd] = alignedTradeInterval(startTime, endTime, windowStart);
    return overlaps(tradeStart, tradeEnd, seat.start, seat.end);
  });
  if (leaverSeats.length === 0) {
    return {
      ok: false,
      message: `${leaverName} is not scheduled on ${dateKey}, so this trade cannot be placed.`,
    };
  }
  const apparatusByLabel = new Map(department.apparatus.map((entry) => [entry.label, entry]));
  const units = [...new Set(leaverSeats.map((seat) => `${seat.shiftType}::${seat.unitId}`))];
  for (const unitKey of units) {
    const splitAt = unitKey.indexOf("::");
    const shiftType = unitKey.slice(0, splitAt);
    const unitId = unitKey.slice(splitAt + 2);
    const row = rows.find((entry) => entry.shiftType === shiftType && entry.dateKey === dateKey);
    if (!row) {
      return { ok: false, message: `${leaverName} is not scheduled on ${dateKey}, so this trade cannot be placed.` };
    }
    const originalKey = `${shiftType}::${dateKey}`;
    if (!originals.has(originalKey)) originals.set(originalKey, structuredClone(row.assignmentsJson ?? {}));
    const parts = unwrap(row);
    const [windowStart, windowEnd] = shiftWindow(shiftType, department.shiftEntries);
    const [tradeStart, tradeEnd] = alignedTradeInterval(startTime, endTime, windowStart);
    const apparatusForUnit = apparatusByLabel.get(unitId);
    const leaverSlots = [
      ...new Set(
        leaverSeats
          .filter((seat) => seat.shiftType === shiftType && seat.unitId === unitId)
          .map((seat) => seat.slotIndex),
      ),
    ];
    if (
      leaverSlots.every((slotIndex) => arriverMeetsSeat(department, apparatusForUnit, slotIndex, arriverName))
    ) {
      const cut = [Math.max(windowStart, tradeStart), Math.min(windowEnd, tradeEnd)];
      if (cut[1] > cut[0]) {
        for (const slotIndex of leaverSlots) {
          coverSeatDirectly(parts, unitId, slotIndex, [windowStart, windowEnd], cut, cover);
        }
      }
      row.assignmentsJson = parts;
      continue;
    }
    const onUnit = allApparatusPlacements(
      dateKey,
      { [`${shiftType}::${dateKey}`]: parts.assignments },
      { [`${shiftType}::${dateKey}`]: parts.slotSegments },
      department.shiftEntries,
    ).filter((seat) => seat.unitId === unitId);
    const intervals = new Map();
    const remember = (name) => {
      const key = String(name ?? "").trim().toLowerCase();
      if (!key) return null;
      if (!intervals.has(key)) intervals.set(key, { name: String(name).trim(), intervals: [] });
      return intervals.get(key);
    };
    for (const seat of onUnit) {
      const start = Math.max(windowStart, seat.start);
      const end = Math.min(windowEnd, seat.end);
      if (end > start) remember(seat.name).intervals.push({ start, end });
    }
    for (const person of intervals.values()) person.intervals = mergeIntervals(person.intervals);
    const leaver = [...intervals.values()].find((person) => sameName(person.name, leaverName));
    if (leaver) {
      leaver.intervals = subtractInterval(leaver.intervals, tradeStart, tradeEnd);
      if (leaver.intervals.length === 0) intervals.delete(leaver.name.toLowerCase());
    }
    const arriveStart = Math.max(windowStart, tradeStart);
    const arriveEnd = Math.min(windowEnd, tradeEnd);
    if (arriveEnd > arriveStart) {
      const arriver = remember(arriverName);
      arriver.intervals = mergeIntervals([...arriver.intervals, { start: arriveStart, end: arriveEnd }]);
    }

    const apparatus = apparatusByLabel.get(unitId);
    const rankedSeats = [...new Set(onUnit.map((seat) => seat.slotIndex))]
      .map((slotIndex) => ({
        slotIndex,
        rank: seatRank(apparatus, slotIndex, department.rankMap),
      }))
      .sort((left, right) => {
        const leftRank = left.rank === null ? Number.POSITIVE_INFINITY : left.rank;
        const rightRank = right.rank === null ? Number.POSITIVE_INFINITY : right.rank;
        return leftRank - rightRank || left.slotIndex - right.slotIndex;
      });
    const workers = [...intervals.values()];
    const fullShift = workers.filter((person) => coversWindow(person.intervals, windowStart, windowEnd));
    const partial = workers.filter((person) => !coversWindow(person.intervals, windowStart, windowEnd));
    const originalSeat = (name) => {
      const found = onUnit.filter((seat) => sameName(seat.name, name));
      if (found.length === 0) return 999;
      return Math.min(...found.map((seat) => seat.slotIndex));
    };
    fullShift.sort(
      (left, right) => originalSeat(left.name) - originalSeat(right.name) || left.name.localeCompare(right.name),
    );
    const stableCount = Math.min(
      fullShift.length,
      Math.max(0, rankedSeats.length - maxConcurrent(partial, windowStart, windowEnd)),
    );
    const stableSeats = rankedSeats.slice(0, stableCount);
    const flexSeats = rankedSeats.slice(stableCount);
    const stableAssigned =
      stableSeats.length === 0
        ? new Map()
        : assignPeopleToSeats(
            fullShift.map((person) => person.name),
            stableSeats,
            department.personnel,
            department.rankMap,
          );
    if (stableSeats.length > 0 && !stableAssigned) {
      return {
        ok: false,
        message: `Cannot assign ${arriverName}: does not meet required qualification for that segmented slot.`,
      };
    }

    const pieces = new Map();
    for (const [slotIndex, personName] of stableAssigned) {
      pieces.set(slotIndex, [{ name: personName, start: windowStart, end: windowEnd }]);
    }
    if (flexSeats.length > 0) {
      const points = new Set([windowStart, windowEnd]);
      for (const person of partial) {
        for (const interval of person.intervals) {
          if (interval.start > windowStart && interval.start < windowEnd) points.add(interval.start);
          if (interval.end > windowStart && interval.end < windowEnd) points.add(interval.end);
        }
      }
      const cuts = [...points].sort((left, right) => left - right);
      for (let index = 0; index < cuts.length - 1; index += 1) {
        const sliceStart = cuts[index];
        const sliceEnd = cuts[index + 1];
        const present = partial.filter((person) =>
          person.intervals.some((interval) => overlaps(sliceStart, sliceEnd, interval.start, interval.end)),
        );
        if (present.length === 0) continue;
        const assigned = assignPeopleToSeats(
          present.map((person) => person.name),
          flexSeats,
          department.personnel,
          department.rankMap,
        );
        if (!assigned) {
          return {
            ok: false,
            message: `Cannot assign ${arriverName}: does not meet required qualification for that segmented slot.`,
          };
        }
        for (const [slotIndex, personName] of assigned) {
          const list = pieces.get(slotIndex) ?? [];
          list.push({ name: personName, start: sliceStart, end: sliceEnd });
          pieces.set(slotIndex, list);
        }
      }
    }

    const slotSegments = parts.slotSegments;
    const assignments = parts.assignments;
    if (!Array.isArray(slotSegments[unitId])) slotSegments[unitId] = [];
    if (!Array.isArray(assignments[unitId])) assignments[unitId] = [];
    const flags = Array.isArray(parts.overtimeSplit[unitId]) ? [...parts.overtimeSplit[unitId]] : [];
    for (const seat of rankedSeats) {
      while (slotSegments[unitId].length <= seat.slotIndex) slotSegments[unitId].push([]);
      while (assignments[unitId].length <= seat.slotIndex) assignments[unitId].push("");
      while (flags.length <= seat.slotIndex) flags.push(false);
      const merged = mergeSegments(
        (pieces.get(seat.slotIndex) ?? []).map((piece) => ({
          id: `${tradeId}-${seat.slotIndex}-${piece.start}`,
          assigneeType: "personnel",
          personnelName: piece.name,
          startMinutes: piece.start,
          endMinutes: piece.end,
          source: "trade",
          overtime: false,
          tradeRef: tradeId,
        })),
      );
      const wholeShift =
        merged.length === 1 && merged[0].startMinutes <= windowStart && merged[0].endMinutes >= windowEnd;
      if (wholeShift) {
        assignments[unitId][seat.slotIndex] = merged[0].personnelName;
        slotSegments[unitId][seat.slotIndex] = [];
        flags[seat.slotIndex] = false;
      } else if (merged.length > 0) {
        assignments[unitId][seat.slotIndex] = merged[0].personnelName;
        slotSegments[unitId][seat.slotIndex] = merged;
        flags[seat.slotIndex] = true;
      }
    }
    parts.overtimeSplit[unitId] = flags;
    row.assignmentsJson = parts;
  }
  return { ok: true };
}

export function applyAcceptedTrade({ payload, rows, trade }) {
  const department = readTradeDepartment(payload);
  const block = tradeRequestBlockReasonFromStored({
    payload,
    rows,
    requesterName: trade.requesterName,
    counterpartName: trade.counterpartName,
    tradeDate: trade.tradeDate,
    startTime: trade.startTime,
    endTime: trade.endTime,
  });
  if (block) return { ok: false, message: block };

  const working = cloneRows(rows);
  const originals = new Map();
  const placed = coverDay(working, department, originals, {
    dateKey: trade.tradeDate,
    leaverName: trade.requesterName,
    arriverName: trade.counterpartName,
    startTime: trade.startTime,
    endTime: trade.endTime,
    tradeId: trade.id,
  });
  if (!placed.ok) return placed;

  if (trade.paybackRequired && trade.paybackDate) {
    const paybackBlock = tradeRequestBlockReasonFromStored({
      payload,
      rows: working,
      requesterName: trade.counterpartName,
      counterpartName: trade.requesterName,
      tradeDate: trade.paybackDate,
      startTime: trade.startTime,
      endTime: trade.endTime,
    });
    if (paybackBlock) return { ok: false, message: `On the payback date, ${paybackBlock}` };
    const payback = coverDay(working, department, originals, {
      dateKey: trade.paybackDate,
      leaverName: trade.counterpartName,
      arriverName: trade.requesterName,
      startTime: trade.startTime,
      endTime: trade.endTime,
      tradeId: trade.id,
    });
    if (!payback.ok) return { ok: false, message: `On the payback date, ${payback.message}` };
  }

  const changed = [];
  const previous = [];
  for (const [key, assignmentsJson] of originals) {
    const [shiftType, dateKey] = key.split("::");
    const row = working.find((entry) => entry.shiftType === shiftType && entry.dateKey === dateKey);
    changed.push({ shiftType, dateKey, assignmentsJson: row.assignmentsJson });
    previous.push({ shiftType, dateKey, assignmentsJson });
  }
  return { ok: true, rows: changed, scheduleChange: { rows: previous } };
}

function isSupportUnit(unitId) {
  return String(unitId).startsWith("support-");
}

function slotIsOpen(parts, unitId, slotIndex) {
  const value = String(parts.assignments[unitId]?.[slotIndex] ?? "").trim();
  if (value) return false;
  const segments = parts.slotSegments[unitId]?.[slotIndex];
  return !(
    Array.isArray(segments) &&
    segments.some((segment) => {
      const name = String(segment?.personnelName ?? "").trim();
      return name && name.toUpperCase() !== "HIRE" && name.toUpperCase() !== "OPEN";
    })
  );
}

function personOnApparatus(parts, name) {
  for (const [unitId, slots] of Object.entries(parts.assignments)) {
    if (isSupportUnit(unitId) || !Array.isArray(slots)) continue;
    if (slots.some((value) => String(value ?? "").split("||OT||").some((entry) => sameName(entry, name)))) {
      return true;
    }
  }
  for (const [unitId, rows] of Object.entries(parts.slotSegments)) {
    if (isSupportUnit(unitId) || !Array.isArray(rows)) continue;
    if (rows.some((segments) => Array.isArray(segments) && segments.some((segment) => sameName(segment?.personnelName, name)))) {
      return true;
    }
  }
  return false;
}

/**
 * Kelly day trade: on each Kelly day the person who was off goes back to their own Personnel seat
 * and the other person goes to the Kelly row, leaving their seat open.
 * `rows` must already hold both days as the calendar shows them (see materializeDay).
 * A person is only put in a seat they are qualified for. When no such seat is open they are left
 * off the apparatus and listed in `unplaced`; the schedule page flags that day for an admin.
 */
export function applyKellyTrade({ payload, rows, trade, homeSeat }) {
  const working = cloneRows(rows);
  const originals = new Map();
  const unplaced = [];
  const department = payload ? readTradeDepartment(payload) : null;
  const apparatusByLabel = new Map((department?.apparatus ?? []).map((entry) => [entry.label, entry]));
  const qualifiedFor = (unitId, slotIndex, name) =>
    !department || arriverMeetsSeat(department, apparatusByLabel.get(unitId), slotIndex, name);
  const days = [
    { dateKey: trade.tradeDate, back: trade.requesterName, off: trade.counterpartName },
    { dateKey: trade.paybackDate, back: trade.counterpartName, off: trade.requesterName },
  ];
  for (const day of days) {
    const row = working.find((entry) => entry.shiftType === trade.shiftType && entry.dateKey === day.dateKey);
    if (!row) {
      return { ok: false, message: `${trade.shiftType} does not work on ${day.dateKey}, so this Kelly day trade cannot be placed.` };
    }
    const key = `${row.shiftType}::${row.dateKey}`;
    if (!originals.has(key)) originals.set(key, structuredClone(row.assignmentsJson ?? {}));
    const parts = unwrap(row);

    const kelly = (Array.isArray(parts.assignments["support-kelly-day"]) ? parts.assignments["support-kelly-day"] : [])
      .map((value) => (sameName(value, day.back) ? "" : value));
    if (!kelly.some((value) => sameName(value, day.off))) {
      const empty = kelly.findIndex((value) => !String(value ?? "").trim());
      if (empty >= 0) kelly[empty] = day.off;
      else kelly.push(day.off);
    }
    parts.assignments["support-kelly-day"] = kelly;

    for (const [unitId, slots] of Object.entries(parts.assignments)) {
      if (isSupportUnit(unitId) || !Array.isArray(slots)) continue;
      parts.assignments[unitId] = slots.map((value) =>
        String(value ?? "")
          .split("||OT||")
          .filter((entry) => !sameName(entry, day.off))
          .join("||OT||"),
      );
    }
    for (const [unitId, slotRows] of Object.entries(parts.slotSegments)) {
      if (isSupportUnit(unitId) || !Array.isArray(slotRows)) continue;
      parts.slotSegments[unitId] = slotRows.map((segments) =>
        Array.isArray(segments)
          ? segments.map((segment) =>
              sameName(segment?.personnelName, day.off) ? { ...segment, personnelName: "" } : segment,
            )
          : segments,
      );
    }

    if (!personOnApparatus(parts, day.back)) {
      const seat = homeSeat(day.back, day.dateKey);
      let target = -1;
      if (seat) {
        if (!Array.isArray(parts.assignments[seat.unitId])) parts.assignments[seat.unitId] = [];
        const canTake = (index) => slotIsOpen(parts, seat.unitId, index) && qualifiedFor(seat.unitId, index, day.back);
        if (canTake(seat.slotIndex)) target = seat.slotIndex;
        const count = Math.max(parts.assignments[seat.unitId].length, seat.slotCount ?? 0);
        for (let index = 0; index < count && target < 0; index += 1) {
          if (canTake(index)) target = index;
        }
      }
      if (target < 0) {
        unplaced.push({ name: day.back, dateKey: day.dateKey });
      } else {
        const slots = parts.assignments[seat.unitId];
        while (slots.length <= target) slots.push("");
        slots[target] = day.back;
        if (Array.isArray(parts.slotSegments[seat.unitId])) parts.slotSegments[seat.unitId][target] = [];
        if (Array.isArray(parts.overtimeSplit[seat.unitId])) parts.overtimeSplit[seat.unitId][target] = false;
      }
    }
    row.assignmentsJson = parts;
  }
  const changed = [];
  const previous = [];
  for (const [key, assignmentsJson] of originals) {
    const [shiftType, dateKey] = key.split("::");
    const row = working.find((entry) => entry.shiftType === shiftType && entry.dateKey === dateKey);
    changed.push({ shiftType, dateKey, assignmentsJson: row.assignmentsJson });
    previous.push({ shiftType, dateKey, assignmentsJson });
  }
  return { ok: true, rows: changed, scheduleChange: { rows: previous }, unplaced };
}

/** Puts the saved pre-trade days back. Used when a cancellation is finally approved. */
export function rowsFromScheduleChange(scheduleChange) {
  const saved = Array.isArray(scheduleChange?.rows) ? scheduleChange.rows : [];
  const rows = [];
  for (const entry of saved) {
    const shiftType = String(entry?.shiftType ?? "").trim();
    const dateKey = String(entry?.dateKey ?? "").trim();
    const assignmentsJson = entry?.assignmentsJson;
    if (!shiftType || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !assignmentsJson || typeof assignmentsJson !== "object") {
      return {
        ok: false,
        message: "This trade was accepted before the previous schedule was saved, so it cannot be cancelled.",
      };
    }
    rows.push({
      shiftType,
      dateKey,
      assignmentsJson: structuredClone(assignmentsJson),
    });
  }
  if (rows.length === 0) {
    return {
      ok: false,
      message: "This trade was accepted before the previous schedule was saved, so it cannot be cancelled.",
    };
  }
  return { ok: true, rows };
}
