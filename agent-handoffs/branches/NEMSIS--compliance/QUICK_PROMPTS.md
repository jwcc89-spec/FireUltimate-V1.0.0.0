# Quick prompts — NEMSIS/compliance

Optional paste template. The operator usually asks the ending agent for a fresh start prompt; keep those short like the block below.

---

## Start prompt (cheap default)

```text
Branch: NEMSIS/compliance.
At session start (before reading/editing): `git fetch origin && git pull --ff-only` on this branch.
After EVERY response that changes files: lint/build/test (if code) → `git pull --ff-only` on this branch → commit + push this branch → check out `submenu/neris-golive-cifpd`, `git pull --ff-only` right before merging (multiple worktrees push staging), merge this branch in (FF if possible, else `--no-ff`), push staging, switch back. Never force-push. No PR unless asked. No schema/migration/auth without my OK.
Before ending ANY response: `git status` must be clean (never leave work uncommitted), and if you updated the plan canvas, sync both the repo copy and the live Cursor canvas (`~/.cursor/projects/.../canvases/nemsis-compliance-plan.canvas.tsx`).

Read only:
1) agent-handoffs/branches/NEMSIS--compliance/ACTIVE_CONTEXT.md
2) The Stage marked Next in docs/plans/canvases/nemsis-compliance-plan.canvas.tsx
Do not read ACTIVE_CONTEXT_ARCHIVE.md unless you need older history.

Hard rules: staging-only click tests on https://ciems.staging.fireultimate.app (or cifpdil); tenant isolation; 24h time; no secrets in payloadJson; demo tenant stays; legal name is "Fire Ultimate HQ".

Do: confirm branch + restate the Next stage (files, risks, schema?). Wait for “go” before edits unless this message already said to build it.

Prefer Claude Sonnet 5.5 + medium effort unless I say Opus. End with Agent used for this response: <model actually used>.
```

---

## When to use Opus instead
- Architecture / NEMSIS schema & data-model design across modules
- Nasty tenant/auth bugs
- Conflicting compliance requirements that need a careful plan

Otherwise Sonnet + medium for implement / click-check fixes / canvas updates.

---

## End-session prompt (paste when wrapping up)

```text
This session is coming to an end.

Do only:
1) Update ACTIVE_CONTEXT.md — keep it short (tip, Next, hard rules, open decisions). Move any long finished history to ACTIVE_CONTEXT_ARCHIVE.md. Do not re-append full stage logs.
2) One new sessions/ note for this work.
3) Update both the repo canvas copy (`docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`) and the live Cursor canvas (`~/.cursor/projects/.../canvases/nemsis-compliance-plan.canvas.tsx`) if a stage status/decision changed.
4) Run `git status`; commit EVERYTHING (stray files from earlier sessions too, or ask me) so the tree is clean. Pull (`--ff-only`) + commit + push feature branch, then pull/merge/push `submenu/neris-golive-cifpd` and switch back (every response with changes).
5) Give me a short start prompt for the next agent: branch + push rules, read ACTIVE_CONTEXT + Next canvas step only, wait for go, prefer Sonnet + medium unless I say Opus, end with Agent used: <model actually used> (never hardcode Opus).

Do not: re-read the archive, rewrite task-2, paste long file lists, or write a multi-page start prompt.
```
