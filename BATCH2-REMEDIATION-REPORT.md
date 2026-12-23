# Hustle Fitness v0.10.15 — Batch 2 Remediation Report

## Scope
This release applies the approved Batch 2 workout/form hardening changes to the v0.10.14 source baseline. It does not implement Batches 3–6.

## Changes

### M02 — Workout form close/cancel behavior
- Changed the dialog's top-right close control to `type="button"` with a dedicated ID.
- Bound it directly to `dialog.close()` so it cannot trigger the form submit handler.
- Kept the existing Cancel and Save controls unchanged.

### M07 — Stable local date keys
- Added `localDateKey()` in `workouts.js`.
- Date-keyed entries now use `YYYY-MM-DD` based on local calendar fields, avoiding locale-dependent strings and UTC date shifts.
- Existing display formatting for historical timestamps is unchanged.

### M15 — Nested workout/routine validation
- Added shape checks for loaded workout records, nested exercise arrays, set arrays, set fields, and routine exercise records.
- Invalid individual records are moved into `quarantinedRecords` with their original content and source collection/index retained.
- Valid records remain available; malformed nested values are prevented from entering normal workout rendering paths.
- Existing legacy summary-only workout records and partially populated historical records remain supported where their available fields are structurally safe.

## Preserved
- v0.10.14 exercise title and muscle-group formatting.
- Exercise-add workflow and workout tracking behavior.
- Weight storage/migration behavior.
- Existing exercise instructions, images, and performance history.

## Verification
- `npm test` — passed, including new Batch 2 regression tests.
- `npm run validate:exercises` — passed structural validation: 887 source records, 872 structurally complete candidates, 15 incomplete records, no duplicate IDs/names.
- `npm run build` — passed; generated `dist/` from source.
- `npm test` rerun after build — passed.
- Release metadata and source/dist copies checked for v0.10.15.

## Limitations / outstanding work
- No real interactive Safari or Chrome browser session was available for this build verification. The close behavior has source-level regression coverage, not a real-device click-through.
- M01 routine newline handling and M03 decimal weight input were already implemented in the v0.10.14 baseline and were retained; no unrelated changes were made.
- This release does not implement PWA reliability, performance/accessibility/security, Progress graph, or other later-batch work.
- Exercise catalog structural completeness is not expert verification: the validator reports 0 strictly expert-verified records.
