# Hustle Fitness v0.12.15 — Release report

## Release outcome

This release completes the adaptive exercise-tracking upgrade in the existing vanilla JavaScript PWA and localStorage architecture. No backend, remote database, runtime framework, or third-party runtime dependency was added.

## Implemented functionality

### Exercise tracking and logging

- All 887 catalog records have an exercise-owned configuration from the five supported categories: strength, timed, distance/time, bodyweight, and timed repetitions.
- Active workout logging displays configured recorded primary and optional metrics, with supported units and decimal steps. Users can add/remove entries or sets, mark entries completed, and edit or clear optional recorded metrics.
- Required metrics are validated before completion. Distance, duration, and repetitions must be positive when required; other numeric metrics may be zero.
- The custom workout builder uses the same configuration and metric registry. It can create/edit/reorder templates with category-specific planned entries and retains exercise ID/configuration snapshots when starting workouts.
- Exercise tracking can be configured from Exercise Details or a template. The editor supports category, metric roles, required fields, units, default graph metric, set/interval support, and additional metric registration from the shared registry.

### Analytics, history, and charts

- `exercise-analytics.js` adapts new metric maps and legacy weight/repetition records into chronological session history without mutating source workouts.
- Exercise Details lists only metrics enabled by the exercise configuration, remembers metric selection, and updates its statistics, chart, units, and session context when the metric changes.
- Historical entries can be opened, edited, and deleted. Changes feed back into future analytics renders.
- The existing shared chart renderer now supports exercise-specific metric histories, proper units, metric direction labels, point selection, and 1W / 1M / 3M / 6M / 1Y / All date filtering. The overall Progress dashboard retains its established total-workout-volume metric and shared graph behavior.

### Calculations and units

- Pace and speed are calculated from completed distance/time entries.
- Strength total volume and Epley estimated one-rep max are derived from completed weighted sets.
- Total repetitions, best set, accumulated duration, and longest hold are calculated from completed entries.
- Weight, distance, duration, pace, speed, and elevation preferences support metric/imperial/custom choices. Stored metric values use canonical units; preferences only affect display conversions.
- The registry includes future extension definitions for heart rate, calories, elevation, cadence, and power.

### Data compatibility

- The existing `hustle-fitness:data:v1` localStorage key and document version are unchanged.
- Legacy `weight`, `weightUnit`, `reps`, and completion fields remain readable and valid. Existing routines can be edited and started; new templates retain per-exercise configurations and planned metric entries.
- Loading a legacy localStorage document does not itself write or transform its saved content. No data reset or destructive migration is introduced.
- Historical entries without new metric values remain visible in history; the app does not fabricate distance/time or other missing values.
- Existing workout/session notes, instructions, nutrition, goals, exercise catalog audit, store recovery/export, multi-tab conflict protection, and existing Progress total-volume graph remain in place.

## Main files added or updated

New:
- `exercise-analytics.js`
- `scripts/test-exercise-analytics.mjs`
- `docs/EXERCISE_TRACKING.md`
- `RELEASE-REPORT-v0.12.15.md`

Updated, among others:
- `app.js`, `exercise-tracking.js`, `workouts.js`, `store.js`
- `history-chart-range.js`, `history-line-chart.js`, `styles.css`, `index.html`
- `data/exercises.json` and catalog configuration/validation scripts
- `scripts/build.mjs`, `service-worker.js`
- `package.json`, `package-lock.json`, `VERSION`, `README.md`, `CHANGELOG.md`
- `docs/DATABASE.md`

## Validation commands

The final automated run completed successfully:

- `npm ci` — passed; 0 vulnerabilities reported.
- `npm test` — passed. This command rebuilt `dist/` and ran all 17 registered regression/feature test suites, including adaptive tracking, analytics, workout/template behavior, storage integrity/recovery, graph interactions/date ranges, instructions, notes, cleanup, and server security.
- `npm run validate:exercises` — passed: 887 tracking configurations, 0 configuration issues, 0 duplicate IDs, 0 duplicate normalized names, and 0 retirement-link issues.
- `node --check` — passed for all application/domain modules and every `scripts/*.mjs` file.
- Production preview HTTP smoke check — passed: `/`, `/exercise-analytics.js`, `/exercise-tracking.js`, and `/data/exercises.json` all returned HTTP 200 with the expected content types. Security headers (`nosniff`, `X-Frame-Options: DENY`, strict referrer policy, and restrictive permissions policy) were present.
- The build produced the 18 application shell files and copied the exercise catalog/data into `dist/`.

## Environment limitation

A physical iOS/Android device walkthrough was not possible in this environment. A headless Chromium attempt hangs before page navigation, so the release is not represented as having completed a visual browser/device walkthrough. Automated tests, production build, static module checks, and local HTTP serving are used for the verifications reported below.

## Final test results

_To be completed after the final regression/build/package run._
