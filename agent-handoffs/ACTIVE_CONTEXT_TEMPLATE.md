# Active Context Snapshot (<branch-name>)

**Keep this file short.** Agents update it at session end. Put finished long history in `ACTIVE_CONTEXT_ARCHIVE.md` (create if missing). Session detail goes in `sessions/`, not here.

Target contents: branch/staging tip, active plan + Next step, hard rules, do-not-re-do, open decisions. Do not append full stage logs.

---

## Current branch
- `<branch-name>`

## Staging tip
- 

## Active plan / Next
- Plan: 
- **Next:** 

## Do not re-do
- 

## Hard rules
- Operator tests on staging (`https://cifpdil.staging.fireultimate.app`), not local, unless there is no other way.
- No Prisma schema / migration / auth without explicit approval.
- Tenant isolation; NERIS export / NerisDraft / sign-in untouched unless approved; 24h time; no secrets in `payloadJson`; demo tenant persistent.
- End responses with **Agent used for this response:** and the **model actually used** (never hardcode a model name in start prompts).

## Open decisions / Later
- 

## Session end checklist (agents)
1. Update this file — keep it short; archive old detail if needed.
2. Add one `sessions/` note.
3. Update canvas/plan copies if status changed.
4. Commit + push per branch rules.
