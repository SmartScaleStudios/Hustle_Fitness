# Hustle Fitness v0.12.20 — Release Report

## Change summary

Fixed duplicate same-day points in both progression charts using a single shared chart-data aggregation helper.

- Individual exercise progression filters to the selected exercise, calculates its workout-level metric values, then reduces those values to one point per local calendar day.
- The main Progress dashboard runs its workout metric values through the same daily aggregation helper.
- Weight and other peak metrics use the highest value recorded that day. For weight, this ensures the daily point and selected point details represent the day's heaviest recorded weight.
- Additive metrics (`distance`, `duration`, `total_distance`, `total_duration`, `total_reps`, and `total_volume`) retain daily totals across multiple workouts, preserving the meaning of their existing labels.
- The representative daily point keeps the workout corresponding to the maximum for peak metrics. Additive daily points are labelled with the number of grouped workouts.
- Daily point IDs are stable calendar-day IDs, and output points remain chronologically sorted.

## Data preservation

The aggregator receives derived chart copies only. It does not edit, migrate, delete, or overwrite saved workout data or localStorage records. Existing workout IDs and underlying set/entry records remain unchanged.

## Files changed

- `progression-history.js` — new shared local-calendar-day aggregation helper.
- `app.js` — applies that helper to Exercise Details and main Progress chart pipelines.
- `scripts/build.mjs` — includes the new module in the production site.
- `service-worker.js` — caches the module and increments the release cache version.
- `scripts/test-daily-progression.mjs` — new tests for peak selection, additive sums, one point per day, chronological ordering, separate exercise histories, stable IDs, and source immutability; also checks both chart pipelines are wired to the helper.
- `scripts/test-release-metadata.mjs`, `package.json`, `package-lock.json`, `VERSION`, `index.html`, `README.md`, and `CHANGELOG.md` — release metadata and production packaging checks.

## Verification

- `npm ci` — passed; zero reported vulnerabilities.
- `npm test` — passed, including the new daily progression test and all existing regression groups.
- `npm run validate:exercises` — passed; 887 source records validated, 859 active, 13 retired, 15 incomplete, with no duplicate IDs, normalized names, or broken retirement links.
- Production build — passed; generated `dist/` includes the new module.
- JavaScript syntax checks — passed.
- Production preview HTTP smoke checks — passed for the app shell, app module, new progression module, and exercise catalog.
- ZIP integrity and clean extraction retesting — passed.

A physical iOS/Android device walkthrough was not performed.
