# Session: staging branch rename (2026-12-14, America/Chicago)

## Outcome
- Staging git branch name is **`staging/staging-checks`** (was `submenu/neris-golive-cifpd`).
- Handoff folder renamed to `agent-handoffs/branches/staging--staging-checks/`.
- Live agent docs, QUICK_PROMPTS, ACTIVE_CONTEXT tips, procedures, and plan canvases updated to the new branch name (112 files).

## Operator still
1. Confirm Render staging service Branch = `staging/staging-checks` and deploy is Live.
2. After Live, delete remote `submenu/neris-golive-cifpd` if no longer needed.
3. Merge this tip into work branches (`feature/demo-modules`, `NEMSIS/compliance`) so their QUICK_PROMPTS match.
