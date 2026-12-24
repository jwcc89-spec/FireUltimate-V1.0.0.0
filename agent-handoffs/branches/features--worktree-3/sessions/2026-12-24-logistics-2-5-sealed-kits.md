# 2026-12-24 — Logistics 2.5 sealed kits (built, waiting for click-check)

Operator asked for kit settings, Open and Reseal, and the expiration list and warnings as one batch. Expiration warning is one department number (option 1); per-kit override parked.

No schema, no migration, no auth change. Permission mappings added for the new `/api/kit-seals/*` routes (reads: `page.kits.view`; reseal: `inventory.complete`, plus `controlled.sign` for each drug-box signer).

## What was built
- Kit dialog (Assets > Kits): Seal (None / Tag seal) and Signers When Opened (1 or 2; locked at 2 for a drug box). Saved in `Kit.detailsJson`.
- Assets > Kits now has tabs Kits, Seals, Expirations (`src/pages/kits/KitSealTabs.tsx`).
- Open and Reseal screen (`src/pages/kits/KitResealScreen.tsx`): reason, seal found (or missing), every item's used / count / earliest expiration, controlled given / wasted / restocked and blind count for a drug box, new seal, explanations when something does not match, one or two PIN signers. Also opened from the drug box card in Controlled Substances.
- Server `server/modules/kitSeals.mjs`: overview, form, signers, reseal, history. Reseals are `ControlledEvent` rows type `reseal`, `CS-` for drug boxes and `KIT-` for other kits.
- Rig checks: a sealed kit shows one Seal row (`kitSeal`). Compared with the last seal only on submit; a mismatch or missing seal is Repair Needed with a flag, never a work order, and alerts (`controlled.discrepancy` for drug boxes, new `kit.sealProblem` otherwise).
- Expirations: latest reseal or rig check per item, plus controlled lots in drug boxes. Hourly job `kitExpirationScan` sends new alert `kit.expiring` once per kit per earliest date.
- Tests: `server/modules/kitSeals.test.mjs`; test fake moved to `server/modules/controlledTestKit.mjs`.

## Click-check on https://cifpdil.staging.fireultimate.app (no migration needed)
Kit settings
1. Sign in as an admin. Open Assets > Kits. Tabs Kits, Seals, Expirations show; the table has a Seal column.
2. Click Amb1 Drug Box. Signers When Opened shows 2 people, greyed, with "A drug box always needs two signers." Set Seal to Tag seal, make sure at least one item has Expires ticked, Save. Seal column: "Tag seal · 2 signers".
3. Click (or add) Amb1 Jump Bag, Location Amb1, two or three items, one with Expires. Seal Tag seal, Signers 1 person, Save. Seal column: "Tag seal · 1 signer".

Open and Reseal, one signer
4. Seals tab: both kits listed; the jump bag says "Not sealed yet".
5. Jump bag > Open and Reseal. Click Sign and Reseal with nothing filled: "Pick why the kit was opened."
6. Reason Used a medication or item. Seal Found Red 100. Fill Used and Count Now for each item; put one item under par; give the expiring item a date about 10 days out. New Seal Green 200. Only Your PIN shows. Sign and Reseal.
7. Green message "Amb1 Jump Bag resealed as KIT-26-0001. Restock or replace: …" lists the short and expiring items. Last Sealed shows a 24-hour time and KIT-26-0001; Next Expiration is yellow.
8. Open and Reseal again: Seal Found Green 200, New Seal Green 200, sign: "Apply a new seal: that number is the seal that was on the kit." Cancel.
9. History on the jump bag: KIT-26-0001 with reason, seal found, new seal, every item, flags, and who signed.

Seal row on the daily rig check
10. E-Checks > Daily Rig Checks > New Rig Check > Amb1. Kit: Amb1 Jump Bag and Kit: Amb1 Drug Box each show one Seal row only (no medication list): color buttons, Seal number, Seal missing or broken, Last sealed time, and a yellow warning for the expiring jump bag item. The expected seal is not shown.
11. Submit with the seals blank: the "items have no result yet" message mentions kit seals.
12. Jump bag Green 200. Drug box: right color, wrong number (for example 9999). Finish the rest and Submit.
13. Report: jump bag Seal OK, "Found Green 200 · last applied Green 200". Drug box Seal is Repair Needed with "Seal does not match: found …, last applied …". No work order link, and no new work order in Maintenance.
14. Alerts (if turned on in Admin Functions > Notifications): "Seal problem: Amb1 Drug Box" through the Controlled Substances > Controlled-substance discrepancy alert. A jump bag mismatch uses the new Kits > Kit seal problem alert.

Open and Reseal, drug box (two signers)
15. E-Checks > Controlled Substances > Drug Boxes. Amb1 Drug Box card has Open and Reseal, Count, Log Event. Note the seal and on-hand numbers on the card.
16. Open and Reseal: header says Two signers. Reason Used a medication or item, Incident 26-0001. Seal Found = the seal on the card. Each item's count and expiration. Controlled Drugs > Given to a Patient > Add Line, pick a lot, 1. Count Each Drug Now: on hand minus 1 for that drug, the rest as on hand. New seal with a new number. Your PIN, Second Signer, their PIN. Sign and Reseal.
17. Card: message "resealed as CS-26-…", on hand down by 1, new seal shown, status Counted.
18. Event Log: the event type is Open and Reseal. Its detail shows Opened for and Seal found, a Change column (-1) with Expected and Counted lines, and a Kit Item table. No Correct button. No KIT- events in this log.
19. Open and Reseal again with one count off by 1: "Something does not match. Both signers must explain before signing." Both explain, sign; saved "and flagged for review".

Expirations
20. Assets > Kits > Expirations. The hint shows the warning days (30 by default). Needs attention lists the jump bag item in yellow. All items also lists drug box items from the reseal and controlled lots (Type Controlled). Kit filter and Export CSV work.
21. Controlled Substances > Setup: the label reads "Warn About Expirations (days ahead, all kits and drug boxes)". Set 5 and save; the 10-day item is now OK and leaves Needs attention. Set it back.
22. Admin Functions > Notifications: turn on Kits > Kit item expiring for your group. Within about an hour "Expiring soon in Amb1 Jump Bag" arrives once; its link opens the Expirations tab filtered to that kit.

Access and isolation
23. As a member without the Complete checklists permission, the Seals tab has no Open and Reseal button. Another department's Kits > Seals shows only its own kits.
