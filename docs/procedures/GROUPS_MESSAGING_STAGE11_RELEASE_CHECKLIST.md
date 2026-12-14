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

1. [ ] Neon backup branch on **production**: `backup-YYYY-MM-DD-groups-messaging-stage11`. Open it and note the incident count.
2. [ ] Point a local shell at **production** `DATABASE_URL` only (not staging). Confirm the host name before continuing.
   - On this Mac, `.env.server` usually points at **staging** Neon (`ep-delicate-bar-...`). That host is **not** production.
   - Copy production `DATABASE_URL` from **Render → production Web Service → Environment** (or the Neon production project). Do not paste it into chat.
3. [ ] From the repo that contains Stage 10 (`feature/demo-modules` has `20261211180000_add_conversations`; `main` may not yet):

```bash
cd /Users/jeremywichtner/CursorProjects/FireUltimate-V1.0.0.0
git fetch origin
git checkout feature/demo-modules
git pull --ff-only
# Paste production URL for this shell only (do not commit .env.server changes):
export DATABASE_URL='postgresql://…production…'
# Confirm the printed host is NOT ep-delicate-bar (that is staging)
python3 -c "import os; u=os.environ.get('DATABASE_URL',''); print(u.split('@')[-1].split('/')[0] if '@' in u else 'DATABASE_URL not set')"
npx prisma migrate status
```

4. [ ] Apply only after status looks right:

```bash
cd /Users/jeremywichtner/CursorProjects/FireUltimate-V1.0.0.0
npx prisma migrate deploy
```

5. [ ] Confirm `20261211180000_add_conversations` is applied (and any other pending migrations you intended).

---

## E. Production env (Render) before code that sends mail/text

1. [ ] `MESSAGING_MODE=log` (required for first deploy of this feature set).
2. [ ] `RESEND_API_KEY`, `NOTIFY_EMAIL_FROM` set if email should be recorded/sent later.
3. [ ] `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGING_SERVICE_SID` set (still log mode until you flip live).
4. [ ] Do **not** set `MESSAGING_MODE=live` until section G.

---

## F. Production code

1. [ ] Operator says **yes in writing** for production merge (this chat counts).
2. [ ] Merge `staging/staging-checks` (or the agreed tip that includes Stage 10) into `main` via the usual PR / merge path for this repo. Prefer the tip that already passed kankakee.
3. [ ] Wait for Render production deploy.
4. [ ] Smoke on production (cifpdil or Crescent as appropriate):
   - [ ] Sign in
   - [ ] Manage Groups opens
   - [ ] Messaging opens; send a **person-to-person** message in log mode (no real SMS)
   - [ ] Bell / Personnel > Notifications load
5. [ ] Update handoff: production tip SHA, backup name, smoke result.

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
- [ ] Handoff / canvas Stage 11 Done when G finishes

---

## Never

- Apply production migrate without a Neon backup.
- Deploy Stage 10 code before `20261211180000_add_conversations` exists on that database.
- Set `MESSAGING_MODE=live` on the first production deploy.
- Put secrets in chat or in `payloadJson`.
- Reset the demo tenant.
