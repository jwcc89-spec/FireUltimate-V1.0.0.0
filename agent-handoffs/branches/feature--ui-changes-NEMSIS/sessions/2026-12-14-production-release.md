# Session: NERIS EMS-look → production release (2026-12-14, America/Chicago)

## Outcome
- Evaluated NERIS-only cherry-pick to `main`: **not recommended** (depends on staging EMS styles, Maps, schedule).
- Full staging release frozen at `a1ce93a`: PR #68 → `main`. Company name PR #69 (Fire Ultimate HQ + one DBA line) → `main`.
- Operator completed Neon backup, production migrations, Maps key/hostnames, and merged both PRs. Waiting on Crescent production smoke click-check (non-NERIS-form data check).

## Pointers for agents
- Production truth: `.cursor/project-context.md` § Production vs staging.
- Staging continues on `submenu/neris-golive-cifpd`; next production cut is another release merge.
