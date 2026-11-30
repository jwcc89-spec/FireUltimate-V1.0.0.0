# 2026-11-29 — Production CAD/NERIS release, incident number fixes, EMS UI fixes

**Agent:** Claude Opus 5.5. **Branches:** `feature/demo-modules`, `main`.

## Operator asked
- Which personnel fields from the demo and EMS plans belong in Personnel Management > Users.
- EMS UI fixes from click testing (procedures collapsed, transport method order, Vitals legend, timeline rows, Forms/Billing collapsed, NEMSIS XML purpose, transport mode dropdowns not opening).
- Release only the CAD and NERIS work to production.
- Switch the CAD email Worker from staging to production.
- Incident number table: `2026-014` did not count up newer calls; Force update saved only some edits.
- Format support for four-digit years and KFD's 7-digit sequence (`27-0000789`).

## Done
- Personnel rule written into `docs/agent-execution-contract.md` § 4.2 and the plans: all person details live in Personnel Management > Users; ask the operator before adding a field. Checklist PIN, inspector certification and Payroll parked.
- EMS UI fixes on `feature/demo-modules`, merged to staging (`314de62`). Dropdown fix: portaled panels that open upward set `top: "auto"`.
- PR #47: 18 CAD/NERIS commits up to `18a3567` cherry-picked to `main`. Operator backed up production Neon, applied `20261123160000_add_cad_incident_update_flag`, merged.
- PR #48: a four-digit year starts a run; Force update saves the number in each box and asks first when a typed number does not fit the format.
- PR #49: `{yyyy}` (2000–2099) and `{seq:N}` tokens; a typed start keeps its digit count. Help text under the format box. Browser and server copies changed together.
- PR #48 and #49 cherry-picked onto `feature/demo-modules`.

## Verified
- Lint and build pass on every change. `npm test` 77/79 on `main` (2 known local-Postgres failures). Server copy of the format math run against the same cases.
- CI green on PR #47, #48, #49.

## Open
- CAD Worker to production: URL changed by the operator; first test email had no production Raw Email row. Operator's last reply ("it came in on my personal email") was not clarified. Check Email Routing still sends `cifpdil@cad.fireultimate.app` to the Worker, Worker logs, exact-email allowed senders on production, and the production secret (curl in `EMAIL_AND_CAD_SETUP.md` § B9).
- Operator to fix CIFPD numbers in the production Incident number table and pick `{yy}-{seq}` or `{yyyy}-{seq}`.
- Personnel Management additions wait on the operator's yes for a new personnel details table and API read rules.
- Merge `feature/demo-modules` into `submenu/neris-golive-cifpd` so staging gets PR #48/#49.
