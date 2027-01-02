/**
 * NERIS primary unit (N17): earliest on-scene time wins. When an on-scene time is
 * missing or two units share the earliest time, the Primary unit checkbox decides.
 * Keep in step with src/nerisPrimaryUnit.ts.
 */

export function onSceneTimestamp(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  const normalized = trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T");
  const ms = Date.parse(normalized);
  return Number.isNaN(ms) ? null : ms;
}

export function pickPrimaryUnit(units) {
  const filled = (Array.isArray(units) ? units : []).filter(
    (unit) => unit && String(unit.unitId ?? "").trim().length > 0,
  );
  if (filled.length === 0) return undefined;
  if (filled.length === 1) return filled[0];

  const timed = filled.map((unit) => ({ unit, stamp: onSceneTimestamp(unit.onSceneTime) }));
  const missing = timed.some((row) => row.stamp === null);
  if (!missing) {
    const earliest = Math.min(...timed.map((row) => row.stamp));
    const winners = timed.filter((row) => row.stamp === earliest).map((row) => row.unit);
    if (winners.length === 1) return winners[0];
    return winners.find((unit) => unit.isPrimary) ?? winners[0];
  }

  const checked = filled.filter((unit) => unit.isPrimary);
  if (checked.length >= 1) return checked[0];
  return filled[0];
}
