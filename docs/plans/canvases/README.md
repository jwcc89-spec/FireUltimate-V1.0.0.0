# Canvas plans

Canvas plans are the standard planning format for FireUltimate (decided 2026-10-29). Each plan is a Cursor canvas that shows stages, steps, status, decisions, and data-safety rules. This folder keeps a **repo copy** of each **active or parked** canvas so the plan is versioned with the code.

The canvas link is the live view. The `.canvas.tsx` file here is a backup copy. It only displays inside Cursor and is not part of the app build (it is excluded from lint and TypeScript).

Completed canvas plans live in [`docs/completed/`](../../completed/README.md) — do not keep finished plans in this folder.

| Plan | Status | Canvas | Repo copy |
|------|--------|--------|-----------|
| Fire Ultimate — Beginner Repair Plan (Fire Recovery, then CAD) | Active | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/3b7445ce-b395-4e16-b948-f84dab1ca136) | `repair-plan.canvas.tsx` |
| Fire Ultimate — backlog integration execution plan | Active | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/f0c37ac5-609e-4a27-af2b-c337ad901635) | `backlog-integration-plan.canvas.tsx` |
| NEMSIS 3.5.1 and Illinois IDPH compliance (branch `NEMSIS/compliance`) | Active — updated December 16, 2026 (Chicago). Batch A/B/C Done on staging; operator reported Batch C click checks complete. Next is 13.7: QM list as one row per call. Then 12.4 Edit Fields on Vitals, 13.8 Clinical summary, 13.9 Clinical-only reviewer (needs access OK), 14.1 EMS\|MC research. Production still needs the Stage 12/13 migration before Batch C goes live. | Open beside chat: [nemsis-compliance-plan.canvas.tsx](/Users/jeremywichtner/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/nemsis-compliance-plan.canvas.tsx) | `nemsis-compliance-plan.canvas.tsx` |
| Groups, Permissions & Messaging (branch `feature/demo-modules`) | **Next = Stage 12** (`assignedTo` user id); then 13–14 (User Types / Access). Item 10 settings keys → backlog. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/455fa742-ef44-4e50-a9a9-99185c4761a6) | `groups-permissions-messaging-plan.canvas.tsx` |
| Personnel Schedule — phone layout | Parked — do not start until asked | Repo copy (open beside chat) | `schedule-mobile-plan.canvas.tsx` |
| Logistics module (PSTrax-style readiness) (branch `features/worktree-3`) | Active — created December 16, 2026 (Chicago). Stage 0 plan setup done. Next is Stage 1.1: Logistics menu group, permission keys, move Checklists. Schema and PIN wait for approval. | Open beside chat: [logistics-plan.canvas.tsx](/Users/jeremywichtner/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-worktree3/canvases/logistics-plan.canvas.tsx) | `logistics-plan.canvas.tsx` |

## Archived from this folder (December 15, 2026)

| Plan | Now at |
|------|--------|
| NERIS report — EMS look and layout | `docs/completed/neris-ems-look-plan.canvas.tsx` |
| Scheduling — weekday 12-hour department test | `docs/completed/weekday-schedule-test-plan.canvas.tsx` |
| Secure sessions and access controls design (Steps 5–6) | `docs/completed/step-5-6-secure-sessions-design.canvas.tsx` |
| KANCOMM CAD parsing plan | `docs/completed/kancomm-cad-parsing-plan.canvas.tsx` (open leftovers on backlog plan) |
| Kelly Rotation and Vacation/Kelly year view | `docs/completed/kelly-vacation-plan.canvas.tsx` |
| Personnel Schedule — desktop visual mockup | `docs/completed/schedule-visual-mockup-plan.canvas.tsx` |

## Rules for agents
See `.cursor/rules/planning-canvas.mdc`. In short: update the canvas whenever a step or decision changes, then copy the full source into this folder and commit it. When a plan is finished, move the repo copy to `docs/completed/`, add a row to `docs/completed/README.md`, and remove it from the active table above.
