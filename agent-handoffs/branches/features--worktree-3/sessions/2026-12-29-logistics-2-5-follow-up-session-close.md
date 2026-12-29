# 2026-12-29 - Logistics 2.5 follow-up and session close

Work done December 24 evening, after the 2.5 build (see `2026-12-24-logistics-2-5-sealed-kits.md`). No schema, migration or auth change.

## Changed
- Open and Reseal: the reason "Seal found broken or missing" marks the seal missing and hides the color and number. The server applies the same rule. It still needs an explanation and saves flagged.
- Kit dialog (Assets > Kits): Drug box checkbox, shown to people with Manage controlled substances. Ticking it sets two signers.
- Test added for the broken-seal reason.

## Verified December 24
- Lint and build passed. Tests 470 of 472; the two failures are the known local ones ("server sign-in passes", "fake vendor proves one bill per incident").
- Neither change was clicked through in a browser by the agent.

## Known gap
- The Drug box checkbox saves in a second request after the kit saves. If that second request fails on a new kit, the kit already exists, so saving again would add a duplicate. Fix with the next 2.5 changes.

## Operator feedback
- The flow does not match how most departments work. The operator will try it more and send changes before the final click-check.

## December 29
- Handoff only: ACTIVE_CONTEXT shortened, archive file created. Plan canvas unchanged since the December 24 publish.
