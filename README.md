# Hustle Fitness — PWA v0.12.23

A mobile-first fitness Progressive Web App built with HTML, CSS, vanilla JavaScript modules, browser storage, and a static exercise catalog. This release establishes the backward-compatible exercise tracking configuration and metric foundation while preserving existing workout records and interfaces.

## Included application areas

- Home dashboard and navigation.
- Workout sessions, starter workout, and a dedicated custom-workout builder with permanent template-level workout notes, per-session notes with autosave, library search, multiple exercise cards, reorder controls, per-set reps/weights, editing, and local workout history. Workout notes repeat with each template performance; each session note stays attached only to its own workout-session ID.
- Workout history details for individual completed sessions, including the workout-note snapshot, exercise/set details, and the ability to edit or clear that session's note independently. The Workouts screen can expand beyond the six most recent sessions to access older history entries.
- Exercise Library with **859 retained active exercise candidates** from 887 imported source records. Thirteen high-confidence redundant naming/grip variations are retired from the active library; all original rows and IDs remain archived with canonical consolidation links. The library retains lazy loading, search, filters, pagination, full-card tap targets, details, and source-backed How To instructions.
- Individual exercise history and the Progress dashboard use one shared responsive line-chart renderer, ensuring consistent SVG layout, point markers, hit targets, selected states, session details, keyboard activation, and touch/mouse horizontal drag selection with a vertical indicator shown only while a pointer is pressed or dragging. Both charts use the same relative-date range calculation, adaptive calendar ticks, and daily aggregation: one point per local calendar day, with the highest daily value for weight/peak metrics and daily sums for additive metrics.
- Reusable exercise tracking configurations and metric definitions for strength, timed, distance/time, bodyweight, and timed-repetition activity; common unit conversions; and derived pace, speed, strength-volume, one-rep-max, repetition, and duration calculations. The existing weight/repetition logger remains unchanged in this foundation release.
- Food journal with decimal macro values and locale-independent local date keys.
- Goals, settings, local recovery/export controls, canonical kg weight storage, and guarded PWA update handling.

## Exercise database audit

The original library exposed 872 structurally complete candidate records. The v0.12.11 conservative audit retires 13 high-confidence duplicates or minor naming/grip-only variants, leaving **859 active candidates**. Another 15 imported records remain excluded because they were incomplete before this audit. The 13 retired records are not physically deleted: they retain their stable IDs, source metadata, and instruction text in `data/exercises.json`, marked `retired_redundant` and linked to canonical exercise IDs. This protects references in previously saved routines and history. Ambiguous or potentially meaningful variants remain active and are listed in `data/exercise-cleanup-audit.json` for manual review.

This is a catalog deduplication, not professional anatomical or coaching verification. The strict expert-verified count remains zero. No exercise was removed solely because it is uncommon or shares a muscle group. Equipment distinctions (including barbell, dumbbell, and Smith machine presses), machine/isolation exercises, rehabilitation movements, and useful range/difficulty options are retained.

## Release package and deployment

The ZIP contains the complete source project, exercise data and provenance, audit files, documentation, regression tests, the GitHub deployment workflow, and icons. The generated `dist/` directory is intentionally not packaged because it duplicates source files and exercise data; `npm run build` recreates it whenever needed, and the GitHub Actions workflow builds it automatically before deployment.

1. Extract this ZIP and open the `Hustle-Fitness-v0.12.23` folder.
2. Upload the **contents inside that folder** to the root of your existing repository, replacing files with the same names. Do not upload the outer folder as a nested directory.
3. Preserve `.github/workflows/deploy.yml` and use GitHub Actions as the Pages deployment source. No prebuilt `dist/` folder is needed in the repository; the workflow generates it during deployment.
4. Confirm the workflow completes successfully before opening the deployed app.

After deployment, confirm the app displays **0.12.21** and `data/exercises.json` loads. If an older installed copy remains, use Settings to check for an update and apply only after finishing active work.

## Local commands

Requires Node.js 20 or newer. No third-party npm runtime dependencies are needed. The generated `dist/` folder is excluded from the source package to avoid storing a second copy of the application and exercise catalog.

```bash
npm ci
npm test
npm run validate:exercises
npm run build
npm start
```

## Data and privacy

Workout, nutrition, goal, and preference data remains stored locally in this browser using the existing `hustle-fitness:data:v1` key. This release adds explicit tracking configuration metadata to the exercise catalog and carries those configurations into newly created workout/routine records. Existing local workout, routine, and history records remain compatible; the app does not reset or rewrite saved localStorage data. There is no account system, cloud backup, or cross-device synchronization.
