/**
 * Browser copy of server/qualifications/seatRules.mjs; keep the two in step.
 * Each required seat has an "accepts" list of qualification names; a person needs any one of them
 * that has not expired on the shift date. `null` means anyone.
 */

export interface SeatHolder {
  name: string;
  qualifications: string[];
  /** Qualification name -> last day it counts (YYYY-MM-DD). Missing means it never expires. */
  qualificationExpires?: Record<string, string>;
}

export type SeatAccepts = string[] | null;

export function legacySeatAccepts(requirement: string | undefined, qualificationOrder: string[]): SeatAccepts {
  const required = String(requirement ?? "").trim();
  if (!required) return null;
  const index = qualificationOrder.indexOf(required);
  return index < 0 ? [...qualificationOrder] : qualificationOrder.slice(0, index + 1);
}

export function seatAcceptsForRecord(
  record: { minimumPersonnel: number; personnelRequirements?: string[]; seatAccepts?: SeatAccepts[] },
  qualificationOrder: string[],
): SeatAccepts[] {
  const minimum = Math.max(0, Math.floor(Number(record.minimumPersonnel) || 0));
  return Array.from({ length: minimum }, (_, slotIndex) =>
    record.seatAccepts
      ? (record.seatAccepts[slotIndex] ?? null)
      : legacySeatAccepts(record.personnelRequirements?.[slotIndex], qualificationOrder),
  );
}

export function holdsOn(person: SeatHolder | undefined, qualification: string, dateKey: string): boolean {
  if (!person?.qualifications.includes(qualification)) return false;
  const expires = person.qualificationExpires?.[qualification];
  return !expires || !dateKey || dateKey <= expires;
}

export function personMeetsSeat(person: SeatHolder | undefined, accepts: SeatAccepts, dateKey: string): boolean {
  if (!accepts) return true;
  return accepts.some((qualification) => holdsOn(person, qualification, dateKey));
}

/** "Paramedic expired 12-31-26" when this seat is refused only because of a date, otherwise "". */
export function expiredSeatReason(person: SeatHolder | undefined, accepts: SeatAccepts, dateKey: string): string {
  if (!person || !accepts || personMeetsSeat(person, accepts, dateKey)) return "";
  const expired = accepts.find((qualification) => person.qualifications.includes(qualification));
  if (!expired) return "";
  const [year, month, day] = (person.qualificationExpires?.[expired] ?? "").split("-");
  return year && month && day ? `${expired} expired ${month}-${day}-${year.slice(2)}` : "";
}
