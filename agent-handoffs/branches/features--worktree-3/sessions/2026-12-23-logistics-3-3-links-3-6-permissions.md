# 2026-12-23 afternoon — Logistics 3.3 apparatus links + 3.6 committee permissions (no schema)

Operator: 1.3, 3.1, 3.2, 3.5 click-checks passed. Asked for: no Template row on reports; templates tied to apparatus with no picker for the crew; Hose/SCBA only on their own pages; separate rights for Equipment, Hose (Hose committee) and SCBA (SCBA committee). Decisions: no linked template = Default Engine Inspection; one template can cover several apparatus; Manage maintenance edits/links templates; permissions approved.

## Built
- Links: ChecklistAssignment rows (targetKind apparatus, frequency once) per template; each apparatus one template (linking moves it). `templateForUnit` picks the in-use linked template, else the default. Inspections take the template from the unit on the server (body.templateId ignored); a draft keeps its template while the unit is unchanged. E-Checks Checklists skips these rows.
- UI: form has no picker and title "Apparatus Inspection"; template reloads when the apparatus changes. Report and list lose the Template row/column. Templates list has an Apparatus column; editor has an Apparatus checklist showing "(on X)" / "(moves here from X)".
- Permissions: catalog adds equipment.manage, hose.manage, scba.manage (admin default, inherit maintenance.submit). Group by type (SCBA > Hose > Equipment). `/api/equipment` filters by the page view keys and checks the manage key on add/edit/delete. Equipment records: view key to see/comment/submit; manage key to close/reopen/delete/edit others'. Route map: equipment writes and record DELETE = maintenance.submit at the route (handler checks); compartment inventory stays maintenance.manage.
- Assets > Equipment hides Hose and SCBA. Menu edit keys: equipment/hose/scba.manage.

## Verified
- lint, build pass. npm test 389/391 (2 need local Postgres). New tests: committee rights (maintenance.test), apparatus links (inspections.test), Checklists ignores links (checklists.test), admin baseline (access.test).

## Staging click-check
1. E-Checks > Apparatus Inspections: list has no Template column; an old report has no Template row.
2. Templates: Apparatus column; Default Engine Inspection says "Every apparatus without its own template".
3. Edit Ambulance Inspection: tick M1 (or any unit) under Apparatus; Save. Apparatus column shows it.
4. New Inspection: no Template field. Pick that unit: Ambulance checklist and readings load. Pick another unit: Default Engine Inspection loads.
5. Edit another template and tick the same unit: it shows "(moves here from Ambulance Inspection)"; after Save the unit is only on the new template.
6. E-Checks > Checklists: no new assignments appeared from these links.
7. Assets > Equipment: no Hose or SCBA items. Assets > Hose / SCBA still list them.
8. Access Settings: new Manage Equipment / Manage Hose / Manage SCBA permissions. Give a test group Manage Hose and deny it Open Assets > SCBA.
9. As a member of that group (non-admin): Hose page has checkboxes and Add Hose; Equipment page has none; SCBA page is hidden; Equipment Maintenance shows no SCBA records.
10. As a non-admin with only Manage maintenance: can close apparatus records, cannot close or delete an equipment record.
