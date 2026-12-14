# 2026-12-05 — Groups, Permissions & Messaging: plan and Stage 0

**Agent:** Claude Opus 5.5 (Cloud Agent). **Branch:** `feature/demo-modules`.

## Operator asked
- A detailed plan for Groups, deeper admin permissions (a sectioned Access page plus a superadmin on-screen grant tool), and email/text alerts with per-person settings and group messaging.
- Complete Stage 0, list exactly what changed, and give click checks.

## Decided (full list in the canvas Decisions tab)
- Role minimum stays the base; Allow/Deny for groups and people; superadmin always allowed; restricted items hidden; View and Edit per page; granted admin pages open to non-admins.
- Only admins create, rename, delete and set permissions on groups; Group Leaders only add and remove members.
- Settings gear on every module page and sidebar menu (staging's Schedule page already has one, commit `f3c5c66`).
- Full group conversations. In-app + email on by default for targeted groups; text is opt-in with a confirmed phone. Quiet hours in version 1.
- Resend for email. One Fire Ultimate Twilio account, a number per department, a monthly limit per department.
- Personnel details table approved.
- Work on `feature/demo-modules`; merge finished stages into `submenu/neris-golive-cifpd` for staging tests.

## Done (Stage 0, docs only)
- Canvas plan created: https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/eb11eb44-feb6-44ea-befc-ffbaad8e3130
- `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx` (repo copy) and a README row.
- `docs/plans/task-2-multitenant-domain-plan.md`: decision bullet.
- `docs/integrations.md`: "Email and text messaging" section and summary row.
- `docs/PRIORITY_WHAT_NEEDS_TO_BE_COMPLETED.md`: F7 note.
- `.env.server.example`: planned env var names, commented out (the app does not read them yet).
- `ACTIVE_CONTEXT.md`: Groups, Permissions & Messaging section.

## Verified
- `npm run lint` passes. `npm run build` passes. `npm test` 136/138: the 2 failures are the known local-Postgres tests (`server sign-in passes`, `fake vendor proves one bill per incident`).

## Open
- Operator: Twilio account and A2P 10DLC registration, Resend domain verification, Render staging env vars (`MESSAGING_MODE=log`).
- Branch drift: staging has 13 scheduling commits this branch lacks, and this branch has PR #48/#49 plus a docs commit staging lacks. Ask the operator before merging; `src/App.tsx` changed on both sides.
- Not merged into staging: Stage 0 changes only docs, and the handoff still holds the earlier "merge after the CAD Worker production check" condition for PR #48/#49.
- Next: Stage 1 personnel details, after the operator says go.
