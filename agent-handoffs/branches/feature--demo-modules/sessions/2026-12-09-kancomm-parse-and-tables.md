# Session — 2026-12-09 — KANCOMM parse hardening + Incidents/NERIS tables

Branch: `feature/demo-modules` → merged/pushed `submenu/neris-golive-cifpd`.

## Done
- KANCOMM parser: optional/multi-part codes; exact Initial Dispatch Code from email; multi-word (`MENTAL CASE`); multi-bracket pick KB211; intersection addresses with no house number (`BATTERY E COURT ST @ …`).
- KANCOMM ingest also writes `mapReference` (Initial Dispatch Code).
- Incidents + NERIS queues switched to EMS-style `ModuleTable` (search + status filters, resize/reorder).
- Incidents column labeled Initial Dispatch Code; Last Updated shown as `MM/DD/YY HH:MM:SS`.
- Operator click-check on `kankakee.staging` passed (including Reprocess for failed emails; intersection `2026-00007444` after follow-on fix).

## Tips / commits (approx)
- `85af940` MENTAL CASE + ModuleTable; `064af15` / staging `15627f7` intersection BATTERY.

## Next
- Wait for operator go. Groups Stage 7 notifications click check (apply `20261207220000_add_notifications` on staging Neon first if needed).
