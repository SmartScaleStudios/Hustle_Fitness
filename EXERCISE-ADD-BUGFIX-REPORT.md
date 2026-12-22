# Exercise Library — Add to Workout Bug Fix

## Context

The Add to workout failure was already present in v0.10.12 and was one of the reasons for the original audit. It is therefore an existing release-blocking defect, not a regression introduced by Batch 1.

## Source finding

The exercise-library add path created the exercise ID and each set ID by calling `crypto.randomUUID()` directly in `app.js`. Unlike the workout factory in `workouts.js`, this path had no fallback when Web Crypto UUID generation was unavailable (for example, in a browser context that does not expose `crypto.randomUUID`). An exception at this point prevents the exercise from being appended to the active workout.

## Changes made

- Added a shared `createId()` helper in `workouts.js`, preferring `crypto.randomUUID()` and falling back to a locally generated application ID if the API is unavailable or throws.
- Added `createWorkoutExercise()` so library additions consistently create one exercise record and three initial sets.
- Updated the exercise-library Add to workout path to use the shared exercise factory.
- Replaced remaining direct `crypto.randomUUID()` calls in `app.js` with the shared ID helper so the same compatibility issue does not affect other record-creation actions.
- Added regression tests for the exercise record shape, unique fallback IDs, unavailable UUID support, and a throwing UUID implementation.

## Verification

Passed:
- `node --check app.js`
- `node --check workouts.js`
- `npm test` (performance-history and data-integrity suites)
- `npm run validate:exercises`
- `npm run build`

The exercise validator reports 872 structurally complete candidates and 0 strict expert-verified records. Structural validation is not expert verification.

## Remaining verification

A real browser click-through has not been completed in this environment. The fix is source- and automated-test-verified, but the actual Add to workout interaction still needs runtime verification in Safari and Chrome. If the user's current deployed v0.10.12 app is served over HTTPS and has a modern Web Crypto implementation, the missing UUID fallback may not be the only contributing cause; the browser interaction must be checked before calling the issue fully resolved.
