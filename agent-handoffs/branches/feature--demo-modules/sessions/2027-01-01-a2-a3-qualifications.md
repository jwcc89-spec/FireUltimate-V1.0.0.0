# Kankakee sprint Lane A: A2 and A3 (January 1, 2027)

## Done
- A2: schedule, trades and overrides read `Qualification` / `PersonQualification` plus each seat's accepted ids. Schedule Settings edits the tables through `/api/qualifications` (needs `settings.department`). Saved names also carry `userId`.
- A3: `qualificationExpiryScan` (daily, and after each qualification save), events `qualification.expiring` / `qualification.expired`, red seat with tooltip, rename reaches split shifts, `||OT||` pairs and override requests.
- No schema or migration change.

## Verified
- Lint, build, tests (only the 2 local-Postgres failures).
- Old vs new check on staging before the switch: 0 differences (ciems, cifpdil, kankakee 550 checks, watsekademo). `--apply` added nothing new.
- Read-only load of the new view for Kankakee: 14 qualifications, 50 people all matched to accounts, none expired.
- Not clicked in a browser; click session A-1 is with the operator.

## Notes
- `server/notifications/events.mjs` was edited (marked Lane A block); the A3 card did not list it.
- Production is `MESSAGING_MODE=live`: expiry alerts become real messages once this reaches `main`.
- Sprint canvas weblink not republished (operator instruction).
