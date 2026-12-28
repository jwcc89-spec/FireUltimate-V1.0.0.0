/** Red until a required value is filled in correctly, then green (same dot as the chart). */
export function RequiredDot({ done }: { done: boolean }) {
  return <span className={`ems-required${done ? " done" : ""}`} aria-label={done ? "required, filled in" : "required, missing or not valid"} />;
}

/** Legend for the dots, worded for state files. */
export function RequiredDotLegend() {
  return (
    <p className="ems-required-legend">
      <span className="ems-required" aria-hidden="true" /> Required for a valid NEMSIS or IDPH file
      <span className="ems-required done" aria-hidden="true" /> Filled in correctly
    </p>
  );
}
