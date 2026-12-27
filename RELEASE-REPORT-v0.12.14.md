# Release report — v0.12.14

## Stage 2: adaptive workout logging

- Active workout cards now render metric inputs from each exercise's tracking configuration instead of always showing Weight + Reps.
- Strength retains the existing Weight + Reps set layout and legacy storage fields.
- Timed exercises expose duration inputs; distance/time exercises expose distance and duration inputs; bodyweight exercises expose repetitions; timed-repetition exercises expose their configured repetitions and duration inputs.
- Distance/time exercises start with one entry; set-based exercises retain three starter sets. Users can add/remove entries and mark them complete using the existing controls.
- New generic values are stored per entry in `set.metrics` with value, unit, and source metadata. Existing records are not rewritten or migrated.
- New workout creation initializes metric values using canonical display defaults (kg, km, minutes, reps).

## Files changed

- `app.js` — configuration-driven active workout renderer and generic metric persistence.
- `workouts.js` — tracking-aware initial workout entries while retaining legacy weight/reps fields.
- `scripts/test-exercise-tracking.mjs` — new creation and compatibility assertions.
- `VERSION`, `package.json`, `package-lock.json`, `index.html`, `service-worker.js`, `README.md`, `CHANGELOG.md`, `scripts/test-release-metadata.mjs` — release metadata.
- `dist/` — rebuilt production output.

## Verification

- `npm ci` — passed; zero reported vulnerabilities.
- `npm test` — passed, including the expanded adaptive tracking test and all existing regression suites.
- `npm run validate:exercises` — passed; 887 tracking configurations, zero configuration issues.
- Production build — passed.

## Not yet implemented

- Adaptive logging in the saved workout-template editor (existing template builder remains on its prior set editor).
- Metric-aware history and graph selection.
- User-facing metric/imperial preferences beyond the existing weight preference.
- Specialized optional metrics and advanced exercise configuration editor.
- Physical-device/browser walkthrough was not performed. Automated tests and production build were performed.
