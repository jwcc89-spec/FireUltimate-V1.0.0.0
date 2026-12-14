# Kelly Batch 3 (2026-12-10)

Built in the Schedule page's Vacation/Kelly window (Kelly Rotation page copy stays read only). No schema, migration, or auth changes.

- **3.1 Vacation:** click an open V to pick a shift member; saved to the day's `support-vacation` row and the person leaves their apparatus seats. Click a filled V to remove (seat stays open).
- **3.2 Dropped:** operator decided Kelly people are never replaced for one day; permanent changes stay in Set Personnel Rotation.
- **3.3 Comp time:** click an open K. Person + required 24-hour start/end (overnight ok). Saved as the person on the Kelly row + one `comp_time` segment (exact minutes, `compTimeSeats` remembers seats) in `slotSegments["support-kelly-day"]`. Their own apparatus seat is split (CT hours open, rest of shift theirs). Schedule shows `WICJ CT 7A-7P` on the Kelly row. Remove restores the seat.
- **Trades:** `server/trades/eligibility.mjs` blocks either person on a CT date.
- Pure logic + tests: `src/compTime.ts`, `src/compTime.test.ts`; trade test in `server/trades/eligibility.test.mjs`.
- Year view edits go through the page state (autosave), never a partial POST (POST /api/schedule-assignments replaces all days).

Verified: lint, build, npm test (only the 2 known local-Postgres failures).
Pending: operator click check on kankakee staging.
