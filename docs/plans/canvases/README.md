# Canvas plans

Canvas plans are the standard planning format for FireUltimate (decided 2026-10-29). Each plan is a Cursor canvas that shows stages, steps, status, decisions, and data-safety rules. This folder keeps a **repo copy** of each **active or parked** canvas so the plan is versioned with the code.

The canvas link is the live view. The `.canvas.tsx` file here is a backup copy. It only displays inside Cursor and is not part of the app build (it is excluded from lint and TypeScript).

Completed canvas plans live in [`docs/completed/`](../../completed/README.md) — do not keep finished plans in this folder.

| Plan | Status | Canvas | Repo copy |
|------|--------|--------|-----------|
| Fire Ultimate — Beginner Repair Plan (Fire Recovery, then CAD) | Active | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/3b7445ce-b395-4e16-b948-f84dab1ca136) | `repair-plan.canvas.tsx` |
| Fire Ultimate — backlog integration execution plan | Active — updated December 21, 2026 (Chicago). Shift Board overlap now points at Shared foundations Stage 11. FirstDue meeting added 2.5 (live CAD feed research) and Stage 7 (NERIS 1.5 check). Stage 5 click-check passed Dec 18. Holds custom roles (old Groups Stages 13–14) and the Stage 12 production migration on the "Parked from other plans" tab. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/f0c37ac5-609e-4a27-af2b-c337ad901635) | `backlog-integration-plan.canvas.tsx` |
| NEMSIS 3.5.1 and Illinois IDPH compliance (branch `NEMSIS/compliance`) | Active — updated December 22, 2026 (Chicago). Product version 2.1.2; NEMSIS identity is Fire Ultimate HQ / Fire Ultimate / 2.1.2 (staging click-check passed). 13.10–13.12 and lock click-checks passed. Next: 14.1 EMS\|MC research (wait for go). Also planned: 14b.1 Physio cloud. Stages 15 and 16 stay planning only. Production still needs the Stage 12/13 migration. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/77b8c064-648c-40e1-bfac-4b9b9482dee7) | `nemsis-compliance-plan.canvas.tsx` |
| Personnel Schedule — phone layout | Parked — do not start until asked | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/4b3667e4-f460-44f7-8e46-fc54974065fb) | `schedule-mobile-plan.canvas.tsx` |
| Logistics module (PSTrax-style readiness) (branch `features/worktree-3`) | Active — updated December 22, 2026 (Chicago). Stage 1.1 click-check passed: Assets, E-Checks, and Maintenance menus. **Next is Stage 1.2** (link items to an apparatus; schema approval if needed). PIN waits for auth approval. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/cfae4239-7169-4719-999c-6851c6faab5c) | `logistics-plan.canvas.tsx` |
| Phone response app (branch `features/worktree-3`) | Planning — updated December 20, 2026 (Chicago). FirstDue: 5.4 Command 360 entry, 5.5 quick add pre-plan, 5.6 unit narrative, 5.7 time off added. Crescent first. Capacitor app. Stage 1 is Apple/Google store preapproval plus Critical Alerts request (Next: 1.1 enroll Apple Developer as Fire Ultimate HQ). Every step lists files, checks, and gate. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/26828530-0bb1-4f85-ab76-5ed77d44821b) | `mobile-response-plan.canvas.tsx` |
| Payroll (branch `features/worktree-3`) | Planning — updated December 21, 2026 (Chicago). Shift Board points at Shared foundations 11. Open-seat sign-up reminders stay separate from OT callouts. Next is 0.3 pay rules. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/7de403c0-2bb7-406d-a5f6-065df3dca8ee) | `payroll-plan.canvas.tsx` |
| Analytics (branch `features/worktree-3`) | Planning — updated December 20, 2026 (Chicago). FirstDue: Stages 3–6 added (dashboards, report builder and pivots, scheduled reports, score card and forecaster). Stages 0–2: page, templates, print, sign-ins, pull log. Next is 0.2 definitions and council list. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/b58994c9-4df3-4db8-aa02-54f4182d2706) | `analytics-plan.canvas.tsx` |
| Dispatch audio (branch `features/worktree-3`) | Planning — updated December 17, 2026 evening (Chicago). Own Pi recorder (no TwoToneDetect/IaR code); version 1 is 30-second clips, replay, tone alerts. Next is 0.3 station hardware. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/bbe759ce-0867-4ecb-b22d-81785f878143) | `dispatch-audio-plan.canvas.tsx` |
| SEO & website optimization — fireultimatehq.com (branch `worktree/main`, pushes to `origin/main`) | Active — created December 20, 2026 evening (Chicago). Stage 1 on-site SEO is mostly live (commits e950ce9, 3d9161d, 6f11cd7). **Next is Step 1.6** (refresh sitemap dates), then Stage 2 Google Search Console and Bing (operator). A push to `origin/main` publishes the website. | Open beside chat: [seo-website-plan.canvas.tsx](/Users/jeremywichtner/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-worktree-main/canvases/seo-website-plan.canvas.tsx) | `seo-website-plan.canvas.tsx` |
| Shared foundations (branch `feature/demo-modules`) | Planning — updated December 22, 2026 (Chicago). **Work several plans need; do first.** Amazon S3 chosen. Superadmin reserved for Fire Ultimate HQ. Next is the mutual-aid question, then Stage 5.1 person-field table. Stage 1 waits on the operator creating the S3 bucket. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/a312ce1c-798b-43e1-8220-9ced9d20c1c8) | `shared-foundations-plan.canvas.tsx` |
| FirstDue meeting intake and priorities (branch `feature/demo-modules`) | Planning — updated December 22, 2026 (Chicago). Amazon S3 recorded for Shared foundations Stage 1. **Next is 1.2 order and lanes.** | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/4695b09a-79d0-41bf-83e1-b7fea8a114fd) | `firstdue-intake-plan.canvas.tsx` |
| Command 360 (command board) | Planning — updated December 21, 2026 (Chicago). Command 360 menu switch noted (Shared foundations Stage 4). Next is 0.2 dry-erase board photos and questions. Waits on phone app sign-in and statuses. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/c8ca0a6e-0728-462c-8fc5-575cfecdca61) | `command-360-plan.canvas.tsx` |
| Fire Prevention and pre-plans | Planning — updated December 21, 2026 (Chicago). Quick pre-plan and Fire Prevention pages use SuperAdmin menu switches. Next is 0.2 questions. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/3863ce93-091e-4670-a720-d60f2f1f67cc) | `fire-prevention-plan.canvas.tsx` |
| Personnel and scheduling revamp | Planning — updated December 21, 2026 (Chicago). Seat qualifications for every department. Shift Board lives on Shared foundations 11. OT callouts stay separate from sign-up reminders. Next is 0.2 FirstDue screens. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/8e0bf65d-ad29-466f-a66a-1924fdec91de) | `personnel-scheduling-plan.canvas.tsx` |
| AI assistant | Planning — updated December 21, 2026 (Chicago). AI is later. Vendor comparison kept on Shared foundations 9.1. Next is 0.2 when AI work starts. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/2592619d-3d94-447a-90bb-7d085809af07) | `ai-assistant-plan.canvas.tsx` |
| Exposures and health and wellness | Planning — updated December 21, 2026 (Chicago). Types and read rule recorded. Next waits on Shared foundations 6.1. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/832eefdd-6a72-49ca-bc5d-d1db4c531072) | `health-wellness-plan.canvas.tsx` |

## Meeting notes (source input for plans)

| Meeting | Status | File |
|---------|--------|------|
| FirstDue demo, December 17, 2026 | Complete. Part 1 (December 18) and Part 2 (December 20) recorded verbatim with screenshots. Every note is mapped to a plan on the FirstDue intake canvas. Next: operator answers and prioritizing. | [`docs/meetings/2026-12-17-firstdue-demo-notes.md`](../../meetings/2026-12-17-firstdue-demo-notes.md) |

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
See `.cursor/rules/planning-canvas.mdc`. In short: merge staging before plan edits and stop if Git reports a conflict; update the canvas whenever a step or decision changes; republish the same Cursor weblink; then copy the full source into this folder and commit it. When a plan is finished, move the repo copy to `docs/completed/`, add a row to `docs/completed/README.md`, and remove it from the active table above.
