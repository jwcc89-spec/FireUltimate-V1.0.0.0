/**
 * Who can sit where (Shared foundations 5.2c). Each required seat has an "accepts" list of qualification
 * names; a person needs any one of them that has not expired on the shift date. `null` means anyone.
 * Pure: no database. src/seatRules.ts is the browser copy; keep the two in step.
 */

function clean(value) {
  return String(value ?? "").trim();
}

function sameName(left, right) {
  return clean(left).toLowerCase() === clean(right).toLowerCase();
}

/**
 * Departments that have not moved to the tables keep the old ranking: the list order is the rank,
 * a seat that requires X takes X or anything above it, and a requirement that is not on the list
 * takes anyone with a listed qualification.
 */
export function legacySeatAccepts(requirement, qualificationOrder) {
  const required = clean(requirement);
  if (!required) return null;
  const index = qualificationOrder.indexOf(required);
  return index < 0 ? [...qualificationOrder] : qualificationOrder.slice(0, index + 1);
}

/** One entry per required seat of an apparatus record. */
export function seatAcceptsForRecord(record, qualificationOrder) {
  const minimum = Math.max(0, Math.floor(Number(record?.minimumPersonnel) || 0));
  return Array.from({ length: minimum }, (_, slotIndex) => {
    if (Array.isArray(record?.seatAccepts)) {
      const accepts = record.seatAccepts[slotIndex];
      return Array.isArray(accepts) ? accepts : null;
    }
    return legacySeatAccepts(record?.personnelRequirements?.[slotIndex], qualificationOrder);
  });
}

/** An expired qualification stops counting the day after it expires. No date means it never expires. */
export function holdsOn(person, qualification, dateKey) {
  if (!person?.qualifications?.includes(qualification)) return false;
  const expires = person.qualificationExpires?.[qualification];
  return !expires || !dateKey || dateKey <= expires;
}

export function personMeetsSeat(person, accepts, dateKey) {
  if (!accepts) return true;
  return accepts.some((qualification) => holdsOn(person, qualification, dateKey));
}

function highestRank(person, qualificationOrder, dateKey) {
  let best = Number.POSITIVE_INFINITY;
  for (const qualification of person?.qualifications ?? []) {
    const index = qualificationOrder.indexOf(qualification);
    if (index >= 0 && index < best && holdsOn(person, qualification, dateKey)) best = index;
  }
  return best;
}

/**
 * Puts people on seats, strictest seat (shortest accepts list) first, highest qualified person first.
 * Someone already placed is moved only when another seat could not be filled otherwise.
 * @param {Array<{ slotIndex: number, accepts: string[] | null }>} seats
 * @returns {Map<number, string> | null} null when the people cannot fill these seats
 */
export function assignPeopleToSeats(people, seats, personnel, qualificationOrder, dateKey) {
  const records = people.map((name) => personnel.find((entry) => sameName(entry.name, name)));
  const order = records
    .map((record, index) => ({ index, rank: highestRank(record, qualificationOrder, dateKey) }))
    .sort((left, right) => (left.rank === right.rank ? left.index - right.index : left.rank - right.rank))
    .map((entry) => entry.index);
  const strict = seats
    .filter((seat) => seat.accepts)
    .sort((left, right) => left.accepts.length - right.accepts.length || left.slotIndex - right.slotIndex);
  const holder = new Map();

  const place = (seatPosition, visited) => {
    const candidates = order.filter((index) => personMeetsSeat(records[index], strict[seatPosition].accepts, dateKey));
    const free = candidates.find((index) => !holder.has(index));
    if (free !== undefined) {
      holder.set(free, seatPosition);
      return true;
    }
    for (const index of candidates) {
      if (visited.has(index)) continue;
      visited.add(index);
      if (place(holder.get(index), visited)) {
        holder.set(index, seatPosition);
        return true;
      }
    }
    return false;
  };

  for (let position = 0; position < strict.length; position += 1) {
    if (!place(position, new Set())) return null;
  }
  const bySlot = new Map();
  for (const [index, position] of holder) bySlot.set(strict[position].slotIndex, people[index]);
  const open = seats.filter((seat) => !seat.accepts).sort((left, right) => left.slotIndex - right.slotIndex);
  const remaining = people.filter((_, index) => !holder.has(index));
  if (remaining.length < open.length) return null;
  open.forEach((seat, index) => bySlot.set(seat.slotIndex, remaining[index]));
  return bySlot;
}
