/**
 * NERIS primary unit (N17): earliest on-scene time wins. When an on-scene time is
 * missing or two units share the earliest time, the Primary unit checkbox decides.
 */

export interface PrimaryUnitInput {
  unitId: string;
  onSceneTime?: string;
  isPrimary?: boolean;
}

export function onSceneTimestamp(value: string | undefined): number | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  const normalized = trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T");
  const ms = Date.parse(normalized);
  return Number.isNaN(ms) ? null : ms;
}

/** True when the crew must pick Primary unit: a missing on-scene time, or a tie at the earliest time. */
export function primaryUnitNeedsCheckbox(units: PrimaryUnitInput[]): boolean {
  const filled = units.filter((unit) => unit.unitId.trim().length > 0);
  if (filled.length <= 1) return false;
  const stamps = filled.map((unit) => onSceneTimestamp(unit.onSceneTime));
  if (stamps.some((stamp) => stamp === null)) return true;
  const earliest = Math.min(...(stamps as number[]));
  return stamps.filter((stamp) => stamp === earliest).length > 1;
}

export function pickPrimaryUnit<T extends PrimaryUnitInput>(units: T[]): T | undefined {
  const filled = units.filter((unit) => unit.unitId.trim().length > 0);
  if (filled.length === 0) return undefined;
  if (filled.length === 1) return filled[0];

  const timed = filled.map((unit) => ({ unit, stamp: onSceneTimestamp(unit.onSceneTime) }));
  const missing = timed.some((row) => row.stamp === null);
  if (!missing) {
    const earliest = Math.min(...timed.map((row) => row.stamp as number));
    const winners = timed.filter((row) => row.stamp === earliest).map((row) => row.unit);
    if (winners.length === 1) return winners[0];
    return winners.find((unit) => unit.isPrimary) ?? winners[0];
  }

  const checked = filled.filter((unit) => unit.isPrimary);
  if (checked.length >= 1) return checked[0];
  return filled[0];
}
