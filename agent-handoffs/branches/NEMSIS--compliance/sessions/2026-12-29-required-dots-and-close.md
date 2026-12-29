# 2026-12-29 — Required dots and session close

- Required dots (red until valid, then green) added to ePCR Settings: Agency (name, IDPH Agency ID, agency number, state, EMS system), Units (IDPH Vehicle #) and Demographics (Mandatory/Required fields and groups). Shared component `src/pages/ems/RequiredDot.tsx`. Operator click-checks passed 2026-12-29.
- Correction: the 12-28 reply said the chart already dots every required element. Not so. Narrative (eNarrative.01) has no dot, and vitals dots follow the department's required categories. Medication and procedure rows do have dots. Not fixed; logged as an open item.
- Earlier work this session: see `2026-12-24-stage-16-qm-extras.md` and `2026-12-24-idph-sender.md`.
- Next: 6b.2 via `docs/ems/production-rollout-checklist.md`, blockers first.
