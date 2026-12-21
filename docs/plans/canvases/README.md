# Canvas plans

Canvas plans are the standard planning format for FireUltimate (decided 2026-10-29). Each plan is a Cursor canvas that shows stages, steps, status, decisions, and data-safety rules. This folder keeps a **repo copy** of each **active or parked** canvas so the plan is versioned with the code.

The canvas link is the live view. The `.canvas.tsx` file here is a backup copy. It only displays inside Cursor and is not part of the app build (it is excluded from lint and TypeScript).

Completed canvas plans live in [`docs/completed/`](../../completed/README.md) — do not keep finished plans in this folder.

| Plan | Status | Canvas | Repo copy |
|------|--------|--------|-----------|
| Fire Ultimate — Beginner Repair Plan (Fire Recovery, then CAD) | Active | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/3b7445ce-b395-4e16-b948-f84dab1ca136) | `repair-plan.canvas.tsx` |
| Fire Ultimate — backlog integration execution plan | Active — updated December 18, 2026 (Chicago). Stage 5 click-check passed. Holds custom roles (old Groups Stages 13–14) and the Stage 12 production migration on the "Parked from other plans" tab. worktree-3 also works Stage 5 here. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/f0c37ac5-609e-4a27-af2b-c337ad901635) | `backlog-integration-plan.canvas.tsx` |
| NEMSIS 3.5.1 and Illinois IDPH compliance (branch `NEMSIS/compliance`) | Active — updated December 17, 2026 (Chicago). Batch D click-tested Done. Clinical PCR hides crew names when Lead provider is unchecked. Next: 13.9 (access OK) and 14.1 EMS\|MC research. Production still needs the Stage 12/13 migration. | Open beside chat: [nemsis-compliance-plan.canvas.tsx](/Users/jeremywichtner/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/nemsis-compliance-plan.canvas.tsx) | `nemsis-compliance-plan.canvas.tsx` |
| Personnel Schedule — phone layout | Parked — do not start until asked | Repo copy (open beside chat) | `schedule-mobile-plan.canvas.tsx` |
| Logistics module (PSTrax-style readiness) (branch `features/worktree-3`) | Active — updated December 17, 2026 evening (Chicago). Stage 0 done. Hold released; **Next is Stage 1.1** (menu and permission keys, no schema, no auth). Schema and PIN wait for approval. | Open beside chat: [logistics-plan.canvas.tsx](/Users/jeremywichtner/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-worktree3/canvases/logistics-plan.canvas.tsx) | `logistics-plan.canvas.tsx` |
| Phone response app (branch `features/worktree-3`) | Planning — updated December 17, 2026 evening (Chicago). Crescent first. Capacitor app. Stage 1 is Apple/Google store preapproval plus Critical Alerts request (Next: 1.1 enroll Apple Developer as Fire Ultimate HQ). Every step lists files, checks, and gate. | Open beside chat: [mobile-response-plan.canvas.tsx](/Users/jeremywichtner/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-worktree3/canvases/mobile-response-plan.canvas.tsx) | `mobile-response-plan.canvas.tsx` |
| Payroll (branch `features/worktree-3`) | Planning — updated December 17, 2026 evening (Chicago). ESO screens recorded; schedule mode, POC month, command calendar, time clock, export steps added. Next is 0.3 pay rules. | Open beside chat: [payroll-plan.canvas.tsx](/Users/jeremywichtner/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-worktree3/canvases/payroll-plan.canvas.tsx) | `payroll-plan.canvas.tsx` |
| Analytics (branch `features/worktree-3`) | Planning — updated December 17, 2026 evening (Chicago). Stages split into page, templates, print, sign-ins, pull log. Next is 0.2 definitions and council list. | Open beside chat: [analytics-plan.canvas.tsx](/Users/jeremywichtner/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-worktree3/canvases/analytics-plan.canvas.tsx) | `analytics-plan.canvas.tsx` |
| Dispatch audio (branch `features/worktree-3`) | Planning — updated December 17, 2026 evening (Chicago). Own Pi recorder (no TwoToneDetect/IaR code); version 1 is 30-second clips, replay, tone alerts. Next is 0.3 station hardware. | Open beside chat: [dispatch-audio-plan.canvas.tsx](/Users/jeremywichtner/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-worktree3/canvases/dispatch-audio-plan.canvas.tsx) | `dispatch-audio-plan.canvas.tsx` |
| SEO & website optimization — fireultimatehq.com (branch `worktree/main`, pushes to `origin/main`) | Active — created December 20, 2026 evening (Chicago). Stage 1 on-site SEO is mostly live (commits e950ce9, 3d9161d, 6f11cd7). **Next is Step 1.6** (refresh sitemap dates), then Stage 2 Google Search Console and Bing (operator). A push to `origin/main` publishes the website. | Open beside chat: [seo-website-plan.canvas.tsx](/Users/jeremywichtner/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-worktree-main/canvases/seo-website-plan.canvas.tsx) | `seo-website-plan.canvas.tsx` |
| Shared foundations (branch `features/worktree-3`) | Planning — created December 17, 2026 evening (Chicago). File storage, superadmin console, mutual-aid department links used by the phone, Logistics, and dispatch audio plans. Next is 0.2 questions. | Open beside chat: [shared-foundations-plan.canvas.tsx](/Users/jeremywichtner/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-worktree3/canvases/shared-foundations-plan.canvas.tsx) | `shared-foundations-plan.canvas.tsx` |

## Meeting notes (source input for plans)

| Meeting | Status | File |
|---------|--------|------|
| FirstDue demo, December 17, 2026 | Part 1 recorded verbatim with screenshots; Part 2 pending; then question round, plan mapping, and prioritizing | [`docs/meetings/2026-12-17-firstdue-demo-notes.md`](../../meetings/2026-12-17-firstdue-demo-notes.md) |

When a plan step comes from meeting notes, cite the file and bullet so the exact wording can be pulled later.

## Archived from this folder (December 15, 2026)

| Plan | Now at |
|------|--------|
| NERIS report — EMS look and layout | `docs/completed/neris-ems-look-plan.canvas.tsx` |
| Scheduling — weekday 12-hour department test | `docs/completed/weekday-schedule-test-plan.canvas.tsx` |
| Secure sessions and access controls design (Steps 5–6) | `docs/completed/step-5-6-secure-sessions-design.canvas.tsx` |
| KANCOMM CAD parsing plan | `docs/completed/kancomm-cad-parsing-plan.canvas.tsx` (open leftovers on backlog plan) |
| Kelly Rotation and Vacation/Kelly year view | `docs/completed/kelly-vacation-plan.canvas.tsx` |
| Personnel Schedule — desktop visual mockup | `docs/completed/schedule-visual-mockup-plan.canvas.tsx` |
| Groups, Permissions & Messaging (archived December 17, 2026) | `docs/completed/groups-permissions-messaging-plan.canvas.tsx` (custom roles and Stage 12 production migration on backlog plan) |

## Rules for agents
See `.cursor/rules/planning-canvas.mdc`. In short: update the canvas whenever a step or decision changes, then copy the full source into this folder and commit it. When a plan is finished, move the repo copy to `docs/completed/`, add a row to `docs/completed/README.md`, and remove it from the active table above.
