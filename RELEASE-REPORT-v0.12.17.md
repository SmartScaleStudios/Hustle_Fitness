# Hustle Fitness v0.12.17 — Custom workout start fix

## Scope

This is a targeted fix based on the user-supplied v0.12.14 project. No unrelated application features were intentionally changed.

## Root cause

Saved custom workout template exercises store `sets` as a numeric planned-set count, while active workout exercises store `sets` as an array. The app's legacy-strength detection used `(exercise.sets || exercise.setConfigurations || []).some(...)`. For saved templates, the numeric `sets` value was truthy, so `.some()` was called on a number and threw before the workout could start.

## Fix

- Moved the legacy-set detection helper into `workouts.js` and exported it for direct regression testing.
- The helper now checks `sets` only when it is an array, otherwise checks `setConfigurations` only when it is an array.
- Preserved detection of legacy exercise-level `weight`/`reps` targets when older templates have no set array.
- Updated `app.js` to use the shared safe helper. The existing start-routine flow, template mapping, and workout creation remain unchanged.

## Tests

- `npm ci`: passed; zero vulnerabilities reported.
- `npm test`: passed all 17 test groups, including the production build and custom workout builder regression suite.
- Added regression cases for per-set strength templates, older shared-target templates, distance/time templates, and timed templates.
- JavaScript syntax checks passed for changed modules and test file.

## Limitations

No physical-device walkthrough was performed. Existing localStorage data is not migrated, reset, or rewritten by this fix.
