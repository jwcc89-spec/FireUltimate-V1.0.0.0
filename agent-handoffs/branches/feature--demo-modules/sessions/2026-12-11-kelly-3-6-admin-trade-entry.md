# Kelly 3.6 Admin / Shift Commander Manual Trade Entry (2026-12-11)

Code commit: `3e5ee32` on `feature/demo-modules`. No schema, migration, or auth change.

## What was built
- **Trades page** (`src/PersonnelTradesPage.tsx`): new panel "Enter a Trade for Members", shown only to sub admin and above (same people who already see all trades and approve trades). Fields: Trade Type (Hours / Kelly Days), Requested By, Trade With, then the hours or Kelly fields. Button: "Enter Approved Trade".
- **Server** (`server/neris-proxy.mjs`): new `POST /api/trades/admin-entry`.
  - Tenant-scoped; `canSeeAllTrades` check (403 for members).
  - Both people must be on Scheduler Settings → Personnel and have a sign-in account (same rule as member trades).
  - Hours: date/time rules via shared `hoursTradeFieldError`; payback follows the department setting; schedule block reasons via `tradeRequestBlockReasonFromStored`.
  - Kelly: same `createKellyTrade` checks (Kelly allowed, same shift, requester's and other person's Kelly days, no clash with a waiting Kelly trade).
  - Saved through `saveAcceptedTrade` (same apply-to-schedule code as accepted trades). History action `admin_entered`, then `approved`. If the schedule cannot take it, the new row is deleted and the admin sees the message.
- **Shared helper** (`server/trades/eligibility.mjs`): `hoursTradeFieldError`, used by member POST and admin entry. Unit test added in `eligibility.test.mjs`.
- **Canvas**: 3.6 status `Updated`, fix/done text filled in, Next callout updated (`docs/plans/canvases/kelly-vacation-plan.canvas.tsx`).

## Verified
- `npm run lint`: clean.
- `npm run build` (tsc + vite): passed.
- `npm test`: 280 pass; 2 fail, both the known local-Postgres tests (`server/auth/sessions.test.mjs` sign-in, `server/fireRecovery.test.mjs` fake vendor). New `hoursTradeFieldError` test passes.
- `node --check server/neris-proxy.mjs`: OK.
- Not run: live API calls (needs Postgres). Covered by staging click check.

## Decisions / assumptions
- Admin entries are approved immediately (no accept or admin-approval step).
- Admin entries use the department payback setting, not the form value.
- No trade alert on admin entry: the member "trade request" alert would be wrong. Later: notify both people with an "entered by admin" message.
- Both people need a sign-in account (so the trade shows on their Trades page).

## Operator click check (kankakee staging, after Render redeploys)
1. Open `https://kankakee.staging.fireultimate.app` and sign in as a sub admin or admin.
2. Go to Personnel → Trades.
3. Confirm "Enter a Trade for Members" is visible. Sign in as a plain member: it should not be there.
4. Hours: Trade Type = Hours; Requested By = person A; Trade With = person B; Date = a scheduled day; Start 08:00, End 10:00; Enter Approved Trade.
   Expect: "Trade entered for A and B…", the trade appears in Active Requests with status approved, and on Personnel → Schedule both days show the swap.
5. Whole shift: same, tick "24 hour (whole shift)"; expect the shift start time is used.
6. Kelly (if Kelly Days is enabled): Trade Type = Kelly Days; pick two people on the same shift; pick each Kelly day; Enter Approved Trade. Expect the Kelly swap on the schedule.
7. Negative: pick the same person twice, or a time that is already filled; expect a clear red notice and no trade row.

## Now vs Later
- Now: operator click check of 3.6 on kankakee staging.
- Later: trade alert to both people for admin entries; admin entry for trades with no sign-in account; scheduled-day picker for admin hours entry (currently a plain date box).
