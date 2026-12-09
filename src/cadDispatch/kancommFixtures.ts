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

/**
 * Longer R&R body with dispatcher notes and a callback after the bracket
 * (live shape from 2026-00007426).
 */
export const KANCOMM_FIXTURE_WITH_NOTES = `ALARM:FIRE 901 N GREENWOOD AVE, KankakeeSHERWIN WILLIAMS KANK
***12/7/2026***
11:55:14 mfollowell - zone 993 general
11:55:44 mfollowell - kh: 8155074944
11:55:53 mfollowell - no contact made
12/7/2026 11:54:43[2026-00007426 KB211],(877) 206-9141`;

/** Subtype in the alarm code, no space after city (live 2026-00007430). */
export const KANCOMM_FIXTURE_SUBTYPE = `FIRE:STRUCTURE 751 N 5TH AVE 6, Kankakee6
***12/7/2026***
21:43:10 kbuente - wires by the stove are on fire
21:43:33 kbuente - can see flames
12/7/2026 21:42:53[2026-00007430 KB211], [2026-00000470 KB223], [2026-00004413 KB143],(815) 955-9368`;

/**
 * Multi-word code + this department's CAD is not the first bracket
 * (live shape from 2026-00007445).
 */
export const KANCOMM_FIXTURE_MENTAL_CASE = `MENTAL CASE 155 W MERTENS ST 224, Kankakee 224 KANKAKEE KOMMONS
***12/8/2026***
19:03:57 sholmes - caller riverside pshyciatrict associates
19:04:36 sholmes - dr iyi-ojo req check on pt
12/8/2026 19:03:14 [2026-00059437 IL0460200], [2026-00007445 KB211],(815) 937-1237`;

/**
 * Intersection address with no house number (live shape from 2026-00007444).
 */
export const KANCOMM_FIXTURE_INTERSECTION = `BATTERY E COURT ST @ N WILDWOOD AVE, Kankakee
***12/8/2026***
18:09:06 maleman - male half yelling
18:12:16 kbuente - k11 req ems for eval
12/8/2026 18:07:51[2026-00059432 IL0460200], [2026-00006343 PA02], [2026-00007444 KB211],(224) 457-4945`;
