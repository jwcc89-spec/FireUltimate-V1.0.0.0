# 2026-12-17 — Groups plan closed; live canvas rule

- Operator decided: keep the four built-in roles (Superadmin / Admin / Subadmin / User). No custom roles for now.
- Groups plan Stages 13–14 removed; moved with the Stage 12 production migration to the backlog plan, tab "Parked from other plans".
- Groups plan archived to `docs/completed/groups-permissions-messaging-plan.canvas.tsx`; READMEs, PRIORITY, integrations, task-2 links updated.
- Backlog plan now has a local live canvas at `~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/backlog-integration-plan.canvas.tsx`. Old cursor.com copies (f0c37ac5, 455fa742) are not updated by agents.
- Operator rule added to `.cursor/rules/planning-canvas.mdc`: every plan update writes the repo copy AND the live canvas; pull and merge other worktrees' changes first (worktree-3 edits backlog Stage 5).
- Checked: worktree-3 had no committed or uncommitted backlog edits; nothing overwritten.
- Commits: `4047df7`, `986a73f` (both on staging/staging-checks). Docs only; lint passed.
- Repair plan still only has a cursor.com link; give it a live file next time it is updated.
