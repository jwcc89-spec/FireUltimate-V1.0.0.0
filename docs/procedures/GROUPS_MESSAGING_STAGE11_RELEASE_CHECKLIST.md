# Groups / Permissions / Messaging — Stage 11 release checklist

Use with the general [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md). This page is only for the Groups plan (Stages 0–10) going to production.

**Branch tip:** always `git fetch` and quote the latest `staging/staging-checks` / `main` before you start.  
**Click tests:** `https://kankakee.staging.fireultimate.app`  
**Safety:** production stays on `MESSAGING_MODE=log` until you deliberately run one test text, then turn one department live.

---

## A. Decisions locked (2026-12-14)

- `message.new` keeps the usual channel defaults (bell, email, and text all on). People can still turn channels off in Settings > Notifications.
- A conversation is **groups or people, not both**. No schema flag for mixing them.

---

## B. What production still needs

| Item | On `main` code tree? | On production Neon? |
|------|----------------------|---------------------|
| `20261202100000_add_personnel_details` | Yes | Confirm with `migrate status` |
| `20261203100000_add_groups_access` | Yes | Confirm |
| `20261207220000_add_notifications` | Yes | Confirm |
| `20261209100000_add_messaging_settings` | Yes | Confirm |
| `20261211180000_add_conversations` | **No** (Stage 10 only on staging) | **Must apply after backup, before Stage 10 code** |

Other migrations already on `main` (EMS, occupancy, table prefs, etc.) are outside this checklist unless `migrate status` shows them pending.

---

## C. Staging final smoke (do this first)

**Passed 2026-12-14 (America/Chicago)** — operator confirmed smoke complete on kankakee.

Sign in on kankakee staging and check each box:

1. [x] Sign in / sign out works.
2. [x] Admin Functions > Manage Groups: open a group, see members.
3. [x] Access/Restrictions (or Access page): open catalog; no error.
4. [x] Bell shows alerts; Personnel > Notifications shows the same list.
5. [x] Messaging > Create Message: group conversation (subadmin) and person-to-person (user).
6. [x] Maintenance create (or similar) still saves; alert appears for the right people when rules are on.
7. [x] Dashboard: Unread Messages widget optional; **no** Submenu Cards footer.
8. [x] `MESSAGING_MODE` on staging Render is still `log` (no surprise live texts).

Next: sections D–E (backup, migrate, env), then written OK for section F (production merge).

---

## D. Production database (operator)

**Passed 2026-12-14 (America/Chicago)** — operator applied `20261211180000_add_conversations` on production Neon (`migrate deploy` succeeded). First attempt used staging via `.env.server`; second run used production URL.

1. [x] Neon backup branch on **production**: `backup-YYYY-MM-DD-groups-messaging-stage11` (confirm name kept if you used a different label).
2. [x] Pointed shell at **production** `DATABASE_URL` (not `ep-delicate-bar` staging).
3. [x] `feature/demo-modules` checkout + production `export DATABASE_URL=…` + `migrate status`.
4. [x] `npx prisma migrate deploy`
5. [x] `20261211180000_add_conversations` applied.

---

## E. Production env (Render) before code that sends mail/text

A2P approval does **not** add Render env vars. Staging may already have them; production often does not until you copy them.

1. [x] `MESSAGING_MODE=log` set on production Render (2026-12-14).
2. [ ] **Before live email (section G):** `RESEND_API_KEY` and `EMAIL_FROM` — **not on production today** (no variables exist). Copy from staging Render (same values).
3. [ ] **Before live text (section G):** `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGING_SERVICE_SID` — **not on production today** (no variables exist). Copy from staging Render when ready. Keep `MESSAGING_MODE=log` until G step 3.
4. [x] Do **not** set `MESSAGING_MODE=live` until section G (after vars are saved and deploy finishes).

**OK to merge (F) with only item 1.** Outbox rows record email/text in log mode without calling Resend/Twilio.

---

## F. Production code

1. [x] Operator says **yes in writing** for production merge (this chat counts) — 2026-12-14.
2. [x] Pending migrations on production tip applied as needed (conversations already applied; operator completed release smoke).
3. [x] Merged to `main` as `bfa9a46` (PR [#75](https://github.com/jwcc89-spec/FireUltimate-V1.0.0.0/pull/75) / release branch `cursor/stage11-groups-messaging-release-1349`).
4. [x] Render production deploy live.
5. [x] Smoke on production (`https://cifpdil.fireultimate.app`) — **passed 2026-12-14 (America/Chicago)** (operator):
   - [x] Sign in / sign out
   - [x] Manage Groups opens
   - [x] Messaging: person-to-person message in log mode (no real SMS)
   - [x] Bell / Personnel > Notifications load
6. [x] Handoff: production tip `bfa9a46`; smoke passed; still `MESSAGING_MODE=log` with **no** Resend/Twilio vars on production.

---

## G. One live department (only after F passes)

**In progress 2026-12-15 (America/Chicago)** — operator chose **cifpdil** production (`https://cifpdil.fireultimate.app`) for live Resend/Twilio.

1. [x] Pick one department: **cifpdil**.
2. [ ] Set cifpdil Twilio from-number / monthly limit via platform admin messaging route if not already set (see chat steps; needs `PLATFORM_ADMIN_KEY` from production Render — do not paste the key in chat).
3. [ ] Copy Resend + Twilio env vars from **staging** Render → **production** Render (`RESEND_API_KEY`, `EMAIL_FROM`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGING_SERVICE_SID`). Leave `MESSAGING_MODE=log` until the next step. Wait for deploy.
4. [ ] On production Profile for the test account: save phone (E.164), then after live flip use **Send code** and confirm. (In log mode the code only appears in Render logs.)
5. [ ] Switch production Render to `MESSAGING_MODE=live` (operator choice: leave live after the test unless told to revert).
6. [ ] Live smoke on cifpdil only: (a) Profile Send code → text received; (b) optional one maintenance or message alert with **only the test account** having Text (and Email if testing Resend) on for that event. Confirm receipt.
7. [ ] Tell the agent when vars + live smoke pass so the Groups canvas / this checklist can mark G Done.

---

## H. Docs (agent; can run in parallel with C–F)

- [x] `docs/data_model.md` — Groups / notifications / messaging / conversation tables
- [x] `docs/system_architecture.md` — modules + outbox worker
- [x] `docs/integrations.md` — Email/text section status = built (log default)
- [x] Handoff / canvas Stage 11 Done (F smoke passed). **Stage G is Next** (operator opened production Resend + Twilio live send on Dec 15, 2026).

---

## Never

- Apply production migrate without a Neon backup.
- Deploy Stage 10 code before `20261211180000_add_conversations` exists on that database.
- Set `MESSAGING_MODE=live` on the first production deploy.
- Put secrets in chat or in `payloadJson`.
- Reset the demo tenant.
