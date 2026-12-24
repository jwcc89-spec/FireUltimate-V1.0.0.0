# Production rollout checklist (NEMSIS plan, before ciems.fireultimate.app)

Written 2026-12-24. Production = the Render production service that deploys `main`, and the production Neon database. Nothing here has been done yet. Do the steps in order; stop and ask the agent if any step fails.

## Blockers to clear first

| Blocker | Why | Who |
| --- | --- | --- |
| **What goes to `main`** | `staging/staging-checks` (and this branch, which merges it) also carries other worktrees' work: logistics / controlled substances, signing PIN, job runs, department menus. Promoting NEMSIS means promoting all of it, so each owner must say their work is ready (as with PR 77). | Operator |
| **Which migrations production already has** | `main` already has migrations up to `20261218030000_add_apparatus_inventory`; the backlog plan says it is unconfirmed whether production Neon applied the last two. Five newer migrations are only on staging. | Operator runs step 2 below |
| **Organization value for the IDPH login** | Every NEMSIS web service request needs username, password and **organization**. Kelly's email did not say what organization is. Ask Kelly (likely `IL-6773` or `6773`); the login check proves it. | Operator asks Kelly |
| **Does IDPH want a first test file?** | Kelly said there is no test service. Ask whether she wants to watch the first real file, or just the login check. | Operator asks Kelly |
| **HIPAA before real charts** | Production must not hold real patient charts until BAAs (9.1) and the 9.3 checklist are signed. The department and the login check can exist before that; real charts cannot. | Operator |
| **Contract** | Crescent-Iroquois has not signed. Real charts and live sending wait for it. | Operator + agency |

## Migrations production needs (as of 2026-12-24)

On `main` already (confirm applied with step 2): everything up to `20261218030000_add_apparatus_inventory`, including NEMSIS `20261211150000_add_ems_submission_and_access_log` and `20261214180000_add_custom_fields_and_ems_qm`.

Only on staging (applied there, not on production):

1. `20261223140000_add_user_signing_pin` (other worktree)
2. `20261223180000_add_controlled_substances` (other worktree)
3. `20261224150000_add_job_run` (other worktree)
4. `20261224190000_add_ems_qm_review_score` (NEMSIS 16.2)
5. `20261224200000_add_tenant_disabled_menus` (other worktree)

## Steps

1. **Backup.** In the Neon console, production project: create a branch from the current production state named `backup-YYYY-MM-DD-nemsis-rollout`.
2. **See what production is missing (read-only).** `.env.production` must point at the production database.
   ```
   cd /Users/jeremywichtner/CursorProjects/FireUltimate-worktree2
   node --env-file=.env.production ./node_modules/.bin/prisma migrate status
   ```
   Send the output to the agent. Do not run `migrate deploy` yet.
3. **Promote the code.** Operator decides how staging reaches `main` (a PR from `staging/staging-checks`, as PR 77 did). Agents do not touch `main` without that OK.
4. **Apply migrations, right before or with the deploy.**
   ```
   cd /Users/jeremywichtner/CursorProjects/FireUltimate-worktree2
   node --env-file=.env.production ./node_modules/.bin/prisma migrate deploy
   ```
   Never run seed on production.
5. **Production server settings (Render > production service > Environment).** Never in the repo, chat docs or payloadJson.
   - `IDPH_NEMSIS_MODE` = `check` (login check only; change to `live` only at go-live)
   - `IDPH_NEMSIS_URL` = `https://data.biospatial.io/NemsisWsService/` (confirm the exact address with Kelly if the check fails)
   - `IDPH_NEMSIS_ACCOUNTS` = `{"ciems":{"username":"IL-6773-a","password":"<from your password manager>","organization":"<from Kelly>"}}`
   - `EMS_TEST_IMPORT_SLUGS` must **not** include `ciems` on production.
   - Staging never gets `IDPH_NEMSIS_*`.
6. **Create the production department (6b.2).** Slug `ciems`, custom domain `ciems.fireultimate.app` (Render custom domain + DNS). Copy agency settings (agency 6773, system 0746, units, crew roster, pick lists, QM settings) from staging. **Do not copy test charts.** Demo banner stays on.
7. **Login check.** Production `ciems` > ePCR Settings > State Submission > Check login. Expect "Login works" and a size limit. If it says the organization was refused, fix `organization` with Kelly.
8. **Go-live (later, after HIPAA and the contract).** Set the department's "Send locked charts to IDPH" with the go-live date as the first lock date, set `IDPH_NEMSIS_MODE=live`, send the demographics (DEM) file, then watch the first charts on the State Submission screen.
