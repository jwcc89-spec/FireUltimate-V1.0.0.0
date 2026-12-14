# Procedures and runbooks (active)

Use these when performing setup, onboarding, or verification.

| Doc | Purpose |
|-----|--------|
| **admin-api-beginner-guide.md** | How to call the platform admin API: `.env.server`, the admin key header, restart, and what success and failure look like. |
| **RELEASE_CHECKLIST.md** | Approved 2026-10-30. Follow for every release to staging or production: backup, staging first, sign-in check, rollback. |
| **GROUPS_MESSAGING_STAGE11_RELEASE_CHECKLIST.md** | Groups Stages 0–10 → production: decisions, staging smoke, Neon backup/migrate (`add_conversations`), `MESSAGING_MODE=log`, merge, optional live dept. |
| **GO_LIVE_CHECKPOINT_AND_NEXT_STEPS.md** | Resume point for go-live; pre-export verification; NERIS notes. |
| **STAGING_AND_DEPLOYMENT.md** | Staging branch (`staging/staging-checks`), Render, latest commit; “push” vs “redeploy on Render” explained. |
| **STAGING_VS_PRODUCTION_DATA.md** | Why incidents/export history from staging don't show on production (separate databases). |
| **TENANT_ONBOARDING_CHECKLIST.md** | Checklist per new tenant (intake, DB, Render env, DNS, NERIS, first export). |
| **NEON_PRODUCTION_PROJECT_SETUP.md** | Step-by-step: create Neon production project, migrations, seed, domain, Render. |
| **EMAIL_AND_CAD_SETUP.md** | Email + CAD: Google Workspace (jeremy@), CAD address (cifpdil@), Cloudflare Worker, test, troubleshooting. **§ B6.5** = beginner steps to run **`prisma migrate deploy`** against Neon (after new migrations). |
| **NERIS_CROSS_BROWSER_FINDINGS.md** | Why NERIS report and export history don’t show in another browser (localStorage-only); fix direction and code refs. **Next priority after CAD email.** |
| **BACKLOG_INCIDENTS_NERIS_UX.md** | Incidents and NERIS form UX items to prioritize (Reported By, dispatch notes, military time, Aid departments, etc.). **Keep this:** PRIORITY_WHAT_NEEDS_TO_BE_COMPLETED is the master list; BACKLOG has the full implementation detail (issue, desired, options) for those items. |
| **LATER_TASKS_VALIDATE_EXPORT_ROLES_AND_ADMIN_VISIBILITY.md** | Validate for all / Export admin-only; super admin; admin show/hide mode. |
| **CREATE_SUPERADMIN_PRODUCTION.md** | Step-by-step: create a Super Admin user in production (cifpdil.fireultimate.app) when the option is hidden in the UI. |
| **STAGING_TEST_STEPS_BEGINNER.md** | Staging test steps (beginner-friendly). |
| **STAGING_TEST_CHECKLIST_DETAILED.md** | Detailed staging checklist. |
| **NERIS_RENDER_SOURCE_OF_TRUTH.md** | NERIS and Render env as source of truth. |
| **NERIS_WAITING_AND_POST_SUPPORT_STEPS.md** | NERIS support and post-support steps. |
| **INCIDENT_API_EXAMPLES.md** | Example API requests for incidents. |
| **TENANTS_NERIS_AND_BRANCHES_EXPLAINED.md** | Tenants, NERIS, and branches overview. |
| **CROSS_BROWSER_AND_UX_NOTES.md** | Cross-browser and UX notes. |
| **CAD_DISPATCH_PARSING_IMPLEMENTATION_PLAN.md** | Single plan: product goals + implementation batches/phases for CAD email (Dispatch Parsing Settings, rules, auto-create incident, apparatus, dedupe, sequencing). **After NERIS cross-browser Phase 2/3.** |
| **FIRE_RECOVERY_USA_API_REFERENCE.md** | Fire Recovery USA: vendor API reference (JWT, incident submit, billing status). **App UX (queue column, submenu, “Fire Recovery Incidents for Billing”, Update):** `docs/plans/FIRE_RECOVERY_INCIDENT_BILLING_UX_PLAN.md`. |
