# Hustle Fitness — PWA v0.12.15

A mobile-first fitness Progressive Web App built with HTML, CSS, vanilla JavaScript modules, browser storage, and a static exercise catalog. This release completes the adaptive exercise-tracking upgrade while keeping the existing localStorage architecture and previously saved workout records.

## Included application areas

- Home dashboard, workout management, active workout logging, custom workout templates, nutrition, progress, goals, and settings.
- Adaptive exercise logging driven by each exercise's stored tracking configuration. Strength, timed, distance/time, bodyweight/repetition, and timed-repetition exercises receive the appropriate fields, units, entry/set controls, and required-field validation.
- Saved workout templates can be created, edited, started, and reused across all configured exercise categories. Each exercise retains its tracking configuration and planned metric entries.
- Exercise-specific performance history with selectable relevant metrics, best/latest/average summaries, chronological session details, metric-aware editing/deletion, and 1W / 1M / 3M / 6M / 1Y / All filters.
- Shared responsive line-chart rendering for Exercise Details and the overall Progress dashboard. Exercise charts plot the selected metric and display the correct unit, date, and performance direction.
- Reusable metric registry, per-exercise configurations, configurable primary/optional/required metrics, supported units, default graph metric, sets/interval flags, and additional-metric support.
- Calculated pace, speed, strength volume, Epley estimated one-rep max, total repetitions, best set, accumulated duration, and longest hold.
- Metric and imperial preferences for weight, distance, duration, pace, speed, and elevation. Raw recorded metrics are stored in canonical units and converted for display without rewriting historical records.
- Exercise Library with **859 retained active exercise candidates** from 887 imported source records. Thirteen high-confidence redundant entries remain archived with stable IDs and consolidation links. Instructions, muscle information, and exercise detail navigation remain available.
- Persistent workout-template notes, independent per-session notes, workout history, data recovery/export, local date handling, and guarded PWA updates.

## Adaptive tracking architecture

`data/exercises.json` contains a tracking configuration on every imported exercise record. `exercise-tracking.js` defines the reusable metric vocabulary, categories, configuration validation, units, conversions, and calculations. `workouts.js` carries these configurations and metric records into active workouts and saved templates. `exercise-analytics.js` reads new metric maps and legacy weight/repetition records to construct exercise-specific histories. `app.js` connects the same definitions to logging, configuration, history editing, selectors, and chart rendering.

The registry already includes extension definitions for heart rate, calories, elevation, cadence, and power. New metrics can be registered with canonical units and display units, then enabled for individual exercises through the tracking configuration editor.

## Exercise database audit

The original library exposed 872 structurally complete candidate records. The conservative audit retires 13 high-confidence duplicates or minor naming/grip-only variants, leaving **859 active candidates**. Another 15 imported records remain excluded because they were incomplete before the audit. Retired records are not physically deleted: they retain stable IDs, original metadata, and instruction text in `data/exercises.json`, with canonical consolidation links. Ambiguous or potentially meaningful variants remain active and are documented in `data/exercise-cleanup-audit.json`.

This is a catalog deduplication, not professional anatomical or coaching verification. The strict expert-verified count remains zero.

## Release package and deployment

The ZIP contains the complete source project, exercise data and provenance, audit files, documentation, regression tests, deployment workflow, icons, and generated `dist/` output. The build copies the app's public modules (including `exercise-analytics.js`) and the `data/` directory into `dist/`.

1. Extract the ZIP and open the `Hustle-Fitness-v0.12.15` folder.
2. Upload the **contents inside that folder** to the root of the existing repository. Do not upload the outer folder as a nested directory.
3. Preserve `.github/workflows/deploy.yml` and use GitHub Actions as the Pages deployment source.
4. Confirm the workflow completes successfully before opening the deployed app.

After deployment, confirm the app displays **0.12.15** and `data/exercises.json` loads. An installed older copy can be refreshed from Settings after any active workout is finished.

## Local commands

Requires Node.js 20 or newer. No third-party npm runtime dependencies are needed.

```bash
npm ci
npm test
npm run validate:exercises
npm run build
npm start
```

## Data and privacy

Workout, nutrition, goal, configuration, and preference data remains in this browser under the existing `hustle-fitness:data:v1` localStorage key. No data reset, destructive migration, backend, account service, cloud backup, or cross-device synchronization is introduced by this feature. Existing weight/repetition records continue to be read in their legacy shape; new metric records are stored in canonical units and converted only for display. Unit preference changes do not rewrite historical values.
