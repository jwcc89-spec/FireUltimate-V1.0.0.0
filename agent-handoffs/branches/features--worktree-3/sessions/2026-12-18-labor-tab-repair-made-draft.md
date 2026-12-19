# 2026-12-18 — Labor tab and Repair Made drafts

Branch: `features/worktree-3`.

## Done
- Labor tab now uses the same panel, cost-row list, dropdowns and Add button as Costs and Parts.
- Repair Made on an inspection can add costs, parts and attachments. Those are optional to submit the inspection.
- Without a cost, a part and an attachment, the work order is saved as Draft. With all three, it is Completed.
- Work Complete on a Repair Made record is refused until those three are on the record.
- Draft is an open status, so the person who filed it can add the missing items. Closing still needs maintenance.manage.

## Checks
- lint and build passed.
- inspections and maintenance tests passed, including the new Draft test.
- Full `npm test`: 352 pass, 2 fail (`sessions`, `fireRecovery`) because local Postgres is missing.

## Operator
Click-check on staging after Render builds. Apply migration `20261218030000` if it is still pending.
