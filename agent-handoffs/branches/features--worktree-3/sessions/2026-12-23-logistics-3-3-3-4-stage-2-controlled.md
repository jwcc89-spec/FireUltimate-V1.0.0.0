# 2026-12-23 night — Logistics 3.3 rest, 3.4, Stage 2 Controlled Substances

## What was built
- **3.3 rest + 3.4 (no schema, commit 91dfc3d):** E-Checks > Daily Rig Checks (own templates, subjectKind `rigcheck`, numbers `RIG-`), level and pick-from-list answers with admin-picked Repair Needed choices (auto work order), kit contents on Assets > Kits, kit sections on checks (short / expired file work orders). Add Vendor / Add Part hidden without Manage maintenance (3.6 gap).
- **Stage 2 (schema approved):** migration `20261223180000_add_controlled_substances` (six new tables, nothing changed on existing ones). `server/modules/controlled.mjs`, `src/pages/controlled/ControlledSubstancesPage.tsx`, `src/api/controlled.ts`, alert key `controlled.discrepancy`, permissions in `permissionForRequest`. Kit edits now keep extra `detailsJson` keys (the drug-box flag).
- Operator answers: count frequency is per department (12h / 24h / weekly / monthly); drug list fully editable, starts with Fentanyl, Ketamine, Morphine, Versed; tag colors red, green, blue, purple, yellow, orange; tag number required or not recorded.

## Verified
- `npm run lint`, `npm run build`, `npm test` (440/442; the two known local-Postgres tests fail as before). New `server/modules/controlled.test.mjs`: two signers, wrong PIN, same person, other department, EMS level limit, count match / mismatch / tag change, explanations, on-hand math, transfer, correction once, no PATCH/PUT/DELETE ledger routes, tenant isolation, permission map.

## Operator steps
1. Neon backup of the staging database.
2. Confirm `.env.server` points at the **staging** database, then:
   - `cd /Users/jeremywichtner/CursorProjects/FireUltimate-worktree3`
   - `git checkout staging/staging-checks && git pull --ff-only`
   - `node --env-file=.env.server ./node_modules/.bin/prisma migrate deploy`
   - `git checkout features/worktree-3`
3. Until step 2 runs, only E-Checks > Controlled Substances errors; other pages are unaffected.

## Click-check on https://cifpdil.staging.fireultimate.app
Stage 2 (admin, then a phone-width window):
1. Assets > Kits: add "Drug Box 1" and "Drug Box 2" (location = an apparatus).
2. E-Checks > Controlled Substances > Setup: the four drugs are listed; tick both kits under Drug Boxes; set Rules (count every 24 hours, tag number Required); optionally tick Paramedic under EMS levels and Save Rules.
3. Both test people need a signing PIN (My Profile) and Sign controlled-substance counts (members have it by default).
4. Drug Boxes > Drug Box 1 > Log Event > Receive (new lot): Fentanyl, lot FEN-1, an expiration, quantity 5, red seal tag 1001, your PIN, a second signer and their PIN → saved as CS-26-0001; box shows Fentanyl 5.
5. Count Drug Box 1: Fentanyl 5 and the other drugs 0, red 1001 → Check Count says it matches → sign → "Everything matched"; status Counted.
6. Count again with Fentanyl 4 and blue 2002 → two problems listed; both explanations required → saves flagged. (Turn on the Controlled-substance discrepancy alert in Notifications to get the alert.)
7. Log Event > Administer 1 from lot FEN-1 with a new tag → on hand 4. Try 10 → "Not enough".
8. Event Log: open the administer row → Correct This Event → reason + two PINs → on hand back to 5; the original shows Reversed.
9. Reports: on-hand row for Drug Box 1 / FEN-1; Export CSV and Print. Event Log Export CSV.
10. Wrong PIN, picking yourself as second signer, and (if a level was ticked) an EMT signer are all refused.

3.3 rest + 3.4 (Manage maintenance):
1. E-Checks > Daily Rig Checks > Templates: Default Daily Rig Check exists; link an apparatus; add a pick-from-list item with a Repair Needed choice.
2. Give a kit on that apparatus contents (Assets > Kits, Count 2, Expires ticked).
3. New Rig Check for that apparatus: fuel level Empty, the Repair Needed choice, kit count 1 and an old expiration → each files a work order; RIG- number.
4. Apparatus Inspections still list only inspections; the Apparatus page lists both.
