# Exercise Library — Add to Workout Remediation

## Context

The exercise-add failure was present in v0.10.12 and was reported before this remediation. It is an existing release-blocking issue, not a regression introduced by Batch 1.

## Findings and corrections

- The custom-workout builder appended selected exercises using a literal `\\n` sequence rather than an actual line break. Multiple library selections could therefore be merged into one unparsable routine line. This now uses a shared, validated newline-append helper.
- The Exercise Details primary action previously depended on the document-level delegated click handler and a second lookup through a generated `data-id`. The action is now bound directly to the detail screen's button and closes over the exact selected exercise and the context from which details were opened.
- The add button now has a visible pending state, prevents duplicate clicks, and reports failures without silently dismissing the detail screen.
- Active-workout additions verify that the new exercise actually entered the in-memory workout before navigating away. Storage failures remain visible and preserve the in-memory recovery path; conflict/recovery blocks do not falsely report an addition.
- The shared exercise factory continues to generate one exercise and three independently identified sets.

The earlier report's claim that missing `crypto.randomUUID()` support was the root cause was not established and should not have been presented as the diagnosis. The UUID fallback remains a compatibility improvement, not the verified explanation for this reported interaction failure.

## Release metadata corrections

The app's visible version, `VERSION`, `package.json`, `package-lock.json`, README, changelog, and service-worker cache identifier now consistently identify the release as v0.10.13. The build regenerates `dist/` from the corrected root files.

## Verification completed

- `npm test` — performance-history, data-integrity, and exercise-add suites passed.
- `npm run build` — passed; deployment output regenerated from the root source files.
- `node --check app.js` and `node --check workouts.js` — passed.
- `npm run validate:exercises` — to be run as part of final package verification; its structural-candidate count is not a claim of expert verification.
- Root and `dist/` release version and service-worker cache identifiers were checked for consistency.

## Runtime verification limitation

A full interactive browser click-through could not be completed in this execution environment: Chromium's local HTTP navigation is blocked by the environment. Therefore, this package has passed source-level and automated tests, but the final live Safari/Chrome interaction still needs confirmation after deployment. No claim is made that the public GitHub Pages deployment has already been updated.
