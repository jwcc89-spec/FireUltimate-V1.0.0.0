# 2026-12-29 — Kankakee demo sprint plan (planning only)

- Operator priorities (Kankakee demo 2027-01-06 on https://kankakee.staging.fireultimate.app): P1 fully working = ePCR/IDPH (Kelly), NERIS, all scheduling, Logistics, Analytics. P2 Preview = phone app, Payroll, Command 360, Fire Prevention, dispatch audio, health and wellness. P3 screenshot = AI. One polish batch for existing modules. Budget: 12 operator hours, about $50 for stronger models, 3 worktrees.
- New plan: `docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx` (README row added). Lanes: A `feature/demo-modules`, B `NEMSIS/compliance`, C `features/worktree-3`. Phase 0: A0 skeleton + A1 one schema batch; B0 and C0 run in parallel on safe files.
- Feature plans got a "Kankakee sprint" pointer in their header. Stale statuses fixed on the backlog plan: 1.1 and 1.2 Done (Shared foundations 2.1a), 2.1 Done (CAD Batch J), 2.2–2.4 Updated (waiting click-check). FirstDue 1.2 Done. Personnel 1.1 records the operator's Personnel Management direction and is Next.
- Local beside-chat canvases in the V1.0.0.0, worktree2 and worktree3 workspaces match the repo copies.

## Operator answers (Day 1 approvals)
- 1–8 approved as written; Kelly production release Dec 30 from `c81fb32`; weblinks republished now and once a day.
- 9 + 20: time off approved by Admin, Sub Admin, and whoever fills an admin-picked "approving seat" (e.g. Car 6, incl. OOR) — any future request, only during the 0700-to-0700 shift day they work that seat. Types editable/hideable (used types only hidden).
- 10: OT callouts follow the Overtime Equalization list and KFD rules, programmed and published by Fire Ultimate (HQ); members view list and rules; admins adjust the list with reasons and set callout waves (default all eligible, then ineligible). Split into A8 (list, rules, settings) and A9 (sending, Job Board); vacation bidding moved to A10 (stretch).
- 12: no part-time limits (parked). 13: PPE 6/12/12 months, retire 10 years, editable per PPE type; checks in E-Checks.
- Standing rule: Assets lists, E-Checks does every check/reseal, Maintenance fixes. Sold as separate modules; independence check parked until after the demo.
- 14 + 23: Analytics main menu; average call time = alarm to last unit clear; general council templates. "Insight Boards" (named widget boards, defaults per topic, editable by Admin/Sub Admin, assignable to a main menu via `InsightBoardSlot` added in A0).
- 21: added tables approved (OtEqualizationCharge, OtRuleSetPublication, PpeType, AnalyticsDashboard.menuPath, TimeOffRequest.decidedAsSeat).
- 11: vacation bid per shift by Department Seniority (hire date, no promotions), 72 hours each from receipt, submit → shift commander accepts and sends to next, limits from schedule + vacation Kelly layout (A10). Department Seniority list built from hire dates in Personnel Management, kept in File Center > Department Lists (A4).
- 17: kankakee staging has no NERIS entity ID; operator will contact the NERIS helpdesk (neris.helpdesk@ul.org / Jira portal "Software Vendor Request"). 18: KANCOMM emails still arrive.
- 22: KFD OT rules received (NQ / IE / E, officers IE at 4 on, eligible charged on accept or decline, IE never charged, charges applied once the day is filled, front-then-back-half walk with pickup, 100-hour drop, new members at highest hours). A8 = list + tested rule engine (12/27/26 example as fixture with made-up names); A9 = Broadcast/Contract run, reply templates, OT sheet review, publish to schedule + File Center.
- 15: the seal-only daily check was already built Dec 24 (Tag seal kits); C0 adds the Tag seal default and fixes the duplicate-kit gap. 24: approved. 25: eligible members are charged on accept, decline or no answer, both modes. All Day 1 approvals answered. No inbound SMS hook exists; "YES" uses an in-app link for the demo.

## Weblinks
- Cloud agent bc-0a3d99dd publishing all changed plans plus the new sprint canvas (from staging `0e5c2cc`); follow-up needed to republish sprint, personnel and analytics from `c3b582a` and to add the sprint weblink to the README.
- No app code changed. Lint passed.
