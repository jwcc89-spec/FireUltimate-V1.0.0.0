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
2. [ ] **Before live email (section G):** `RESEND_API_KEY` and `EMAIL_FROM` — **not on production today** (no variables exist).
3. [ ] **Before live text (section G):** `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGING_SERVICE_SID` — **not on production today** (no variables exist). Copy from staging Render when ready. Keep `MESSAGING_MODE=log` until G.
4. [x] Do **not** set `MESSAGING_MODE=live` until section G.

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

1. [ ] Pick one department and set its Twilio from-number / monthly limit (platform admin messaging route) if not already set.
2. [ ] Confirm one test phone is verified in Profile.
3. [ ] Switch Render to `MESSAGING_MODE=live` **or** keep log and document that live is still deferred (operator choice).
4. [ ] If live: send one maintenance or message alert to the test phone only; confirm receipt; then leave live or revert to log.
5. [ ] Mark Stage 11 Done on the Groups canvas when production is running the features with at least one department as intended.

---

## H. Docs (agent; can run in parallel with C–F)

- [x] `docs/data_model.md` — Groups / notifications / messaging / conversation tables
- [x] `docs/system_architecture.md` — modules + outbox worker
- [x] `docs/integrations.md` — Email/text section status = built (log default)
- [x] Handoff / canvas Stage 11 Done (F smoke passed; optional G parked until operator asks)

---

## Never

- Apply production migrate without a Neon backup.
- Deploy Stage 10 code before `20261211180000_add_conversations` exists on that database.
- Set `MESSAGING_MODE=live` on the first production deploy.
- Put secrets in chat or in `payloadJson`.
- Reset the demo tenant.
