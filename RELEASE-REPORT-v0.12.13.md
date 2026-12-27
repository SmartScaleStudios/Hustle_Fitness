# Release report — v0.12.13

## Implemented in this stage

1. **Reusable tracking configuration:** Added a versioned schema and category presets for strength, timed, distance/time, bodyweight, and timed-repetition exercises. All 887 catalog rows now carry an explicit configuration. Defaults use structured catalog metadata; a small group of reviewed cases uses stable source IDs. Runtime behavior does not branch on exercise names.
2. **Metric registry, units, and calculations:** Added metric metadata and canonical-unit conversion for weight, distance, duration, pace, speed, and total volume, plus extension entries for heart rate, calories, elevation, cadence, and power. Added reusable calculations for pace, speed, strength volume, estimated one-rep max, total/best repetitions, accumulated duration, and longest hold.
3. **Backward-compatible configuration flow:** Library selections, new workout exercises, saved workout templates, and started workouts retain exercise tracking configurations. Store validation accepts the optional tracking config and generic metric entry shapes while retaining old Weight + Reps records. New unit preferences are defaulted without rewriting localStorage during load.

## Files added

- `exercise-tracking.js`
- `scripts/apply-exercise-tracking-configs.mjs`
- `scripts/test-exercise-tracking.mjs`
- `docs/EXERCISE_TRACKING.md`

## Main files modified

- `data/exercises.json`, `data/catalog-inventory.json`, `data/validation-latest.json`
- `exercise-library.js`, `workouts.js`, `app.js`, `store.js`
- `scripts/build.mjs`, `scripts/validate-exercises.mjs`, `scripts/test-release-metadata.mjs`
- `package.json`, `package-lock.json`, `VERSION`, `index.html`, `service-worker.js`
- `README.md`, `CHANGELOG.md`

The `dist/` production output was rebuilt with the new module and catalog.

## Verification performed

- `npm ci` — passed; zero reported vulnerabilities.
- `npm test` — passed, including the new exercise tracking tests and all existing regression suites.
- `npm run validate:exercises` — passed: 887 source rows, 859 active candidates, 13 retired rows, 15 incomplete rows, zero duplicate IDs/names, zero retirement-link issues, 887 valid tracking configurations, zero tracking configuration issues.
- `npm run build` — passed; 17 public files plus exercise data copied into `dist/`.
- Local HTTP smoke test on port 4174 — home page, tracking module, and exercise catalog returned HTTP 200; catalog contained 887 records and 887 tracking configurations.
- The production module is included in the service-worker app shell and release metadata tests.
- `unzip -t` and fresh-extraction checks are performed when packaging below.

## Not yet implemented in this stage

The workout logger still displays its existing Weight + Reps fields. Dynamic metric-specific logging, entry/interval editing, metric selection on history/graphs, adaptive history details, user-facing unit controls, and exercise configuration editing are intentionally deferred to subsequent stages. No live deployment or physical-device/browser interaction test was performed. GitHub and the live application were not accessed.
