/** Promote single-option subgroups only for 2-segment enums (location_use). */
export function shouldPromoteSingleOptionSubgroup(optionValue: string): boolean {
  const segmentCount = String(optionValue ?? "")
    .split("||")
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0).length;
  return segmentCount > 0 && segmentCount <= 2;
}
