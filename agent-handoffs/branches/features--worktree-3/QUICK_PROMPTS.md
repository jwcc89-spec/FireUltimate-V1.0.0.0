# Quick prompts — features/worktree-3

Optional paste template. The operator usually asks the ending agent for a fresh start prompt; keep those short like the block below.

---

## Start prompt (cheap default)

```text
Branch: features/worktree-3.
At session start (before reading/editing): `git fetch origin` then `git pull --ff-only` on this branch, then merge `origin/staging/staging-checks`. If Git reports a conflict, stop and name the files; do not edit those files or pick a side.
After EVERY response that changes files: lint/build/test (if code) → `git pull --ff-only` on this branch → commit + push this branch → check out `staging/staging-checks`, `git pull --ff-only` right before merging (multiple worktrees push staging), merge this branch in (FF if possible, else `--no-ff`), push staging, switch back. If a merge conflicts, stop and name the files. Never force-push. No PR unless asked. No schema/migration/auth without my OK.
Before ending ANY response: `git status` must be clean (never leave work uncommitted). If you updated a plan canvas, update the repo copy and republish the same Cursor weblink listed in docs/plans/canvases/README.md. Do not create a second canvas.

Read only:
1) agent-handoffs/branches/features--worktree-3/ACTIVE_CONTEXT.md
2) The plan README row in docs/plans/canvases/README.md on this branch, and the same row on origin/staging/staging-checks. If the weblink and the repo copy disagree, stop and tell me.
3) The Stage marked Next on the plan weblink named in ACTIVE_CONTEXT (logistics: https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/cfae4239-7169-4719-999c-6851c6faab5c)
Do not read ACTIVE_CONTEXT_ARCHIVE.md unless you need older history.

Hard rules: staging-only click tests on https://cifpdil.staging.fireultimate.app; tenant isolation; 24h time; no secrets in payloadJson; demo tenant stays.

Do: confirm branch + restate the Next stage (files, risks, schema?). Wait for “go” before edits unless this message already said to build it.

End with Agent used for this response: <model actually used>.
```

---

## When to use Opus instead
- Architecture / access design across many modules
- Nasty tenant/auth bugs
- Conflicting requirements that need a careful plan
- Schema or PIN/auth stages (1.2, 1.3, 2.1)

Otherwise Sonnet + medium for implement / click-check fixes / canvas updates.

---

## End-session prompt (paste when wrapping up)

```text
This session is coming to an end.

Do only:
1) Update ACTIVE_CONTEXT.md — keep it short (tip, Next, hard rules, open decisions). Move any long finished history to ACTIVE_CONTEXT_ARCHIVE.md. Do not re-append full stage logs.
2) One new sessions/ note for this work.
3) If a stage status/decision changed: update the repo canvas copy and republish the same Cursor weblink listed in docs/plans/canvases/README.md.
4) Run `git status`; commit EVERYTHING so the tree is clean. Pull (`--ff-only`) + commit + push feature branch, then pull/merge/push `staging/staging-checks` and switch back (every response with changes). If a merge conflicts, stop and name the files. After the staging push, recheck that the staging README weblink matches the published canvas and the repo copy.
5) Give me a short start prompt for the next agent: branch + push rules, read ACTIVE_CONTEXT + Next canvas step only, wait for go, end with Agent used: <model actually used> (never hardcode a model name).

Do not: re-read the archive, rewrite task-2, paste long file lists, or write a multi-page start prompt.
```
