# Hustle Fitness v0.12.9 — Exercise Details How To restoration

## Scope

Restore the existing How To tab in Exercise Details without changing its visual design, instruction source, summary tab, exercise performance chart, or other app features.

## Investigation and root-cause findings

The v0.12.7 and v0.12.8 source comparison showed that the recent chart/date-range work did not change the How To panel markup, exercise catalog adapter, or the tab handler. Those code paths were already present before the v0.12.8 chart update, so the chart change itself was not the cause.

The existing How To path had two fragile dependencies:

1. `exercise-library.js` converted the catalog's structured `instructions` array into one string joined with an escaped `\\n` delimiter. `showExerciseDetails()` then had to decode that string and split it back into steps. This unnecessary serialization made the instruction contract implicit and vulnerable to newline/escaping mismatches.
2. Summary / How To switching was handled by the app-wide document click router, even though the tabs belong to a short-lived exercise-details overlay. That coupled a local modal interaction to global navigation/event routing.

The repair removes both weak points. Instruction steps remain arrays from catalog adaptation through rendering, with a normalizer that accepts both arrays and legacy strings. Tab events are now bound directly to each newly created details overlay, and the existing selected/hidden/active states are updated together.

## Changes

- Added `exercise-instructions.js` to normalize catalog arrays and legacy strings into trimmed, independent instruction steps.
- Updated `exercise-library.js` to preserve `instructions` as a normalized array instead of flattening steps into a delimiter string.
- Updated `showExerciseDetails()` to render instructions from the selected exercise record and show an explicit source-data unavailable message only when that record genuinely has no steps.
- Added `exercise-detail-tabs.js` to bind and update Summary / How To tabs locally to their overlay.
- Removed the redundant How To tab branch from the global document click router.
- Added both new modules to the production build and service-worker app shell; bumped the app/cache version to 0.12.9.
- Added tests for instruction normalization, legacy newline formats, per-exercise instruction identity, tab activation in both directions, and all source-complete catalog records.

## Files changed

- `app.js`
- `exercise-library.js`
- `exercise-instructions.js` (new)
- `exercise-detail-tabs.js` (new)
- `scripts/test-exercise-instructions.mjs` (new)
- `scripts/build.mjs`
- `service-worker.js`
- `scripts/test-release-metadata.mjs`
- `scripts/test-all-batches.mjs`
- `package.json`
- `package-lock.json`
- `VERSION`
- `index.html`
- `README.md`
- `CHANGELOG.md`
- `dist/` (regenerated production output)

## Verification performed

- `npm ci` — passed; no dependency vulnerabilities reported.
- `npm run build` — passed; production build includes both new modules.
- `npm test` — passed, including all existing regression suites and the new How To tests.
- `npm run validate:exercises` — passed structural checks: 887 source records, 872 source-complete candidates, 15 incomplete records, no duplicate IDs or normalized names. This is structural validation, not expert exercise-content verification.
- New How To tests checked all 872 source-complete candidate exercises for non-empty, normalized steps; explicitly checked two different exercise records to ensure their instructions remain distinct; tested legacy string/newline handling; and simulated clicks between Summary and How To to confirm selected states and panel visibility.
- Production build was regenerated after the changes.

## Not verified

A full manual click-through in a rendered browser/device was not completed. Chromium in this environment was blocked from opening the local development URL. Automated tests cover the instruction data pipeline, both tab-switch directions, and the regression suite, but final visual/touch confirmation remains outstanding.

GitHub and the live application were not accessed or modified.
