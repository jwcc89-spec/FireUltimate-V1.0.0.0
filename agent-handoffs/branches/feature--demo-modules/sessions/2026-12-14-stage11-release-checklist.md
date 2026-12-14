# 2026-12-14 — Stage 11 Release checklist started

## Decisions (operator)
- `message.new` stays defaulted to all channels (bell, email, text).
- No groups + named people in one conversation (parked).

## Delivered
- `docs/procedures/GROUPS_MESSAGING_STAGE11_RELEASE_CHECKLIST.md` (sections A–H).
- Canvas Stage 11 = Next; Decided rows + Parked groups+people; README row.
- Docs: `integrations.md`, `data_model.md` §14, `system_architecture.md` messaging modules.
- ACTIVE_CONTEXT Next = checklist section C (staging smoke).

## Next
1. Operator: staging smoke on kankakee (checklist C).
2. Production D–G only after written yes (backup → migrate including conversations → MESSAGING_MODE=log → merge → smoke → optional live).
