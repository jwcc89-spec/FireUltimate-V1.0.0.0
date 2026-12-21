# Quick prompts — NEMSIS/compliance

Optional paste template. The operator usually asks the ending agent for a fresh start prompt; keep those short like the block below.

---

## Start prompt (cheap default)

```text
Branch: NEMSIS/compliance.
At session start (before reading/editing): `git fetch origin` then `git pull --ff-only` on this branch, then merge `origin/staging/staging-checks`. If Git reports a conflict, stop and name the files; do not edit those files or pick a side.
After EVERY response that changes files: lint/build/test (if code) → `git pull --ff-only` on this branch → commit + push this branch → check out `staging/staging-checks`, `git pull --ff-only` right before merging (multiple worktrees push staging), merge this branch in (FF if possible, else `--no-ff`), push staging, switch back. If a merge conflicts, stop and name the files. Never force-push. No PR unless asked. No schema/migration/auth without my OK.
Before ending ANY response: `git status` must be clean (never leave work uncommitted). If you updated the plan canvas, update the repo copy and republish the same Cursor weblink listed in docs/plans/canvases/README.md. Do not create a second canvas.

Read only:
1) agent-handoffs/branches/NEMSIS--compliance/ACTIVE_CONTEXT.md
2) The NEMSIS README row in docs/plans/canvases/README.md on this branch, and the same row on origin/staging/staging-checks. If the weblink and the repo copy disagree, stop and tell me.
3) The Stage marked Next on that weblink: https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/77b8c064-648c-40e1-bfac-4b9b9482dee7
Do not read ACTIVE_CONTEXT_ARCHIVE.md unless you need older history.

Hard rules: staging-only click tests on https://ciems.staging.fireultimate.app (or cifpdil); tenant isolation; 24h time; no secrets in payloadJson; demo tenant stays; legal name is "Fire Ultimate HQ".

Do: confirm branch + restate the Next stage (files, risks, schema?). Wait for “go” before edits unless this message already said to build it.

End with Agent used for this response: <model actually used>.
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
3) If a stage status/decision changed: update the repo canvas copy (`docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`) and republish the same Cursor weblink in docs/plans/canvases/README.md.
4) Run `git status`; commit EVERYTHING (stray files from earlier sessions too, or ask me) so the tree is clean. Pull (`--ff-only`) + commit + push feature branch, then pull/merge/push `staging/staging-checks` and switch back (every response with changes). If a merge conflicts, stop and name the files. After the staging push, recheck that the staging README weblink matches the published canvas and the repo copy.
5) Give me a short start prompt for the next agent: branch + push rules, read ACTIVE_CONTEXT + Next canvas step only, wait for go, prefer Sonnet + medium unless I say Opus, end with Agent used: <model actually used> (never hardcode Opus).

Do not: re-read the archive, rewrite task-2, paste long file lists, or write a multi-page start prompt.
```
