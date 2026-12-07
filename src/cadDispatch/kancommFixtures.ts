/**
 * Synthetic KANCOMM-style Automatic R&R bodies (from Dec 7, 2026 samples; not extra PII).
 */

/** Jammed city+occupancy and jammed time+[cad] (2 of 3 live emails). */
export const KANCOMM_FIXTURE_JAMMED = `ALARM:FIRE 1991 E MAPLE ST, KankakeeEDISON SCHOOL
12/7/2026 04:12:32[2026-00007418 KB211],`;

/** Spaced city/occupancy and spaced bracket (1 of 3 live emails). */
export const KANCOMM_FIXTURE_SPACED = `ALARM:FIRE 1991 E MAPLE ST, Kankakee  EDISON SCHOOL 
12/7/2026 04:12:32 [2026-00007418 KB211],`;

/** Same content as jammed, used to prove multi-email merge (different Message-ID in ingest tests). */
export const KANCOMM_FIXTURE_DUPLICATE = KANCOMM_FIXTURE_JAMMED;
