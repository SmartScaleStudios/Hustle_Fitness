# Hustle Fitness v0.12.16 — Release report

## Release outcome

This release completes the adaptive exercise-tracking upgrade within the existing vanilla JavaScript PWA and localStorage architecture. It also hardens two analytics correctness edge cases discovered during final review. No backend, remote database, runtime framework, or third-party runtime dependency was added.

## Implemented functionality

### Adaptive exercise logging and configuration

- All 887 catalog records have validated, exercise-owned tracking configurations in the five supported categories: strength, timed, distance/time, bodyweight, and timed repetitions.
- Active workout logging renders the recorded fields from each exercise's configuration. Strength retains weight/repetition sets; timed activities use duration; distance/time activities use distance and duration; bodyweight uses repetitions; timed-repetition uses repetitions and duration.
- Users can add and remove sets/intervals, complete entries, record optional registered metrics, and edit/delete historical entries. Required values are validated before completion.
- The saved workout builder creates and edits templates with the same configuration/metric model, including multiple planned entries, exercise ordering, and configuration edits.
- Tracking configuration is editable per exercise: category, primary/optional/required metric roles, supported units, default graph metric, set/interval support, and whether additional registered metrics are allowed.

### Exercise-specific history and performance graphs

- Exercise history is assembled per exercise ID and shown chronologically; legacy records without IDs retain safe name-based lookup.
- When both records contain exercise IDs, IDs are authoritative. Same-name variants cannot be merged into one exercise's history.
- Exercise Details offers a metric selector containing only the configured metrics. Selecting a metric updates the chart, units, summary statistics, and historical values without leaving the screen.
- The shared chart supports date-range filters, selectable points, exact session details, and higher/lower improvement direction labels. The overall Progress dashboard's existing workout-volume chart remains intact.
- Historical session details allow recorded values to be edited and individual entries deleted. Analytics refresh after edits/deletions.

### Calculations and units

- Pace and speed are calculated from paired distance/time entries. Final hardening ensures a calculated average is withheld if any completed interval in that exercise session is missing either side of the pair.
- Strength volume and Epley estimated one-rep max, total repetitions, best set, accumulated duration, and longest hold are calculated from completed entries.
- Metric definitions and calculation units use canonical storage values; display preferences support metric, imperial, and custom unit combinations for weight, distance, duration, pace, speed, and elevation.
- The registry already includes extension points for heart rate, calories, elevation, cadence, and power.

### Backward compatibility and data protection

- The existing `hustle-fitness:data:v1` localStorage key and document version are unchanged.
- Legacy weight/repetition workout records remain readable in the new history, with no fabricated distance/time data.
- Legacy workout templates can still be edited and started. New templates retain per-exercise tracking configuration and canonical metric values.
- Merely loading a legacy localStorage document does not rewrite it. No data reset or destructive migration is introduced by this upgrade.
- Existing notes, instructions, nutrition, goals, recovery/export, multi-tab conflict protection, exercise cleanup, and Progress total-volume history are retained.

## Correctness fixes added in v0.12.16

1. Pace/speed calculations now require complete distance-and-duration pairs for every completed entry in the session. Partial or mismatched values no longer produce misleading averages.
2. Exercise-specific history now prioritizes explicit exercise IDs and falls back to names only for older records that have no exercise ID.
3. Added regression cases for both issues.

## Main files added or updated

New in the adaptive tracking feature:
- `exercise-analytics.js`
- `scripts/test-exercise-analytics.mjs`
- `docs/EXERCISE_TRACKING.md`

Updated in this hardening release:
- `exercise-tracking.js`
- `exercise-analytics.js`
- `scripts/test-exercise-analytics.mjs`
- `package.json`, `package-lock.json`, `VERSION`
- `scripts/test-release-metadata.mjs`
- `index.html`, `service-worker.js`, `README.md`, `CHANGELOG.md`

The production `dist/` directory is rebuilt from the source before packaging.

## Verification performed

- `npm ci` — passed; zero vulnerabilities reported.
- `npm test` — passed; production build and all 17 registered regression/feature test groups passed.
- `npm run validate:exercises` — passed: 887 tracking configurations, zero configuration errors, zero duplicate IDs, zero duplicate normalized names, and zero retirement-link issues.
- `node --check` on application/domain modules and all `scripts/*.mjs` — passed.
- Production preview HTTP smoke checks — passed for the application shell, tracking/analytics modules, and exercise catalog; security headers were present.
- ZIP integrity and fresh extraction verification — passed. Tests were rerun from the extracted release archive.

## Verification boundary

Automated behavior, domain calculations, data compatibility, build output, and local HTTP asset delivery were tested. A physical iOS/Android device walkthrough was not possible. A headless Chromium attempt was blocked by the environment's browser network policy before page navigation, so this report does not claim visual browser/device confirmation or deployed-app confirmation. GitHub and the live application were not accessed.
