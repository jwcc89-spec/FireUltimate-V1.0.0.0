# Canvas plans

Canvas plans are the standard planning format for FireUltimate (decided 2026-10-29). Each plan is a Cursor canvas that shows stages, steps, status, decisions, and data-safety rules. This folder keeps a copy of each canvas's source so the plan is versioned with the code.

The canvas link is the live view. The `.canvas.tsx` file here is a backup copy. It only displays inside Cursor and is not part of the app build (it is excluded from lint and TypeScript).

| Plan | Status | Canvas | Repo copy |
|------|--------|--------|-----------|
| Fire Ultimate — Beginner Repair Plan (Fire Recovery, then CAD) | Wave 7 sandbox bill was accepted on staging on 2026-11-02. Wave 8 waits for Fire Recovery USA to answer the November 1 email. Production is not updated. The live canvas was not republished; trust the repo copy. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/3b7445ce-b395-4e16-b948-f84dab1ca136) | `repair-plan.canvas.tsx` |
| Fire Ultimate — Secure sessions and access controls design (Steps 5–6) | Older design. Steps 5 and 6 are included in the 2026-11-01 staging deploy. This canvas was not republished. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/a9d0e635-88a9-45c5-89c8-ab93873f7618) | `step-5-6-secure-sessions-design.canvas.tsx` |
| Scheduling — weekday 12-hour department test (branch `cursor/watseka-scheduling-plan`) | Active — updated November 4, 2026, afternoon Chicago. Step 4 passed. Step 7 is the Watseka staging trial. Production is not updated | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/07bcb2d0-f8d5-448e-9b16-a5473b749ecc) (canvas id `07bcb2d0-f8d5-448e-9b16-a5473b749ecc`) | `weekday-schedule-test-plan.canvas.tsx` |
| Personnel Schedule — phone layout (separate, not started) | Parked November 5, 2026. Do not start until asked. The desktop visual plan is complete and archived in `docs/completed/schedule-visual-mockup-plan.canvas.tsx` | Open beside chat: [schedule-mobile-plan.canvas.tsx](/Users/jeremywichtner/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/schedule-mobile-plan.canvas.tsx) | `schedule-mobile-plan.canvas.tsx` |
| Fire Ultimate — backlog integration execution plan | Active planning-only handoff created Dec 6, 2026. Organizes scheduling, roles, CAD parsing, calendar/events, mapping, apparatus maintenance, and typo/copy fixes with file-level implementation touchpoints. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/f0c37ac5-609e-4a27-af2b-c337ad901635) | `backlog-integration-plan.canvas.tsx` |
| Fire Ultimate — KANCOMM CAD parsing plan (branch `cursor/kancomm-cad-b8ef`) | Active — created Dec 7, 2026 from operator answers + three R&R samples. Implements backlog Stage 2 (BI-2.1–BI-2.4) for Kankakee without changing Crescent/ICOMM. Next: Stage A1 fixtures. | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/42f715d8-72cf-45af-a613-41b7572a4481) | `kancomm-cad-parsing-plan.canvas.tsx` |

| Groups, Permissions & Messaging (branch `feature/demo-modules`) | Active — updated December 7, 2026 night (Chicago). Stages 0–6b passed on staging. Next is Stage 7 notifications, which needs migration approval first. Live canvas may lag; trust the repo copy. Production is not updated | [Open canvas](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/eb11eb44-feb6-44ea-befc-ffbaad8e3130) (canvas id `eb11eb44-feb6-44ea-befc-ffbaad8e3130`) | `groups-permissions-messaging-plan.canvas.tsx` |

## Rules for agents
See `.cursor/rules/planning-canvas.mdc`. In short: update the canvas whenever a step or decision changes, then copy the full source into this folder and commit it.
