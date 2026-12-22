# 2026-12-21 — NERIS Add Additional Aid trash cancel (session close)

Branch: `features/worktree-3`.

## Done
- Operator click-checks for the NERIS Aid wave passed, except an accidental **Add Additional Aid** click had no undo.
- After that click, a trash can now sits next to the pending **Non FD Aid** choice and clears the pending chooser.
- Extra committed additional FD and Non FD rows also have a trash can to remove that row.
- Lint and build passed. NERIS autosave tests passed. Full `npm test` still has 2 Postgres `ECONNREFUSED` failures in this environment (sign-in and Fire Recovery bill); those are pre-existing and not from this change.
- Logistics canvas Next is still Stage 1.1. No canvas republish.

## Not done
- Operator still needs to click-check the new trash can on staging after Render rebuilds `staging/staging-checks`.
- Logistics Stage 1.1 waits for go.
- `main` was left alone.

## Click-check (staging)
1. Open `https://cifpdil.staging.fireultimate.app` and sign in.
2. Open a NERIS report Core Aid section with Aid Given = Yes.
3. Click **Add Additional Aid**. Confirm a trash can appears next to **Non FD Aid**.
4. Click the trash can. Confirm the extra chooser goes away and no extra aid row is added.
5. Click **Add Additional Aid** again, choose **Non FD Aid** or **Fire Department**, then use the trash on that extra row to remove it.
