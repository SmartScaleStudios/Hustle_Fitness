# Hustle Fitness — PWA v0.12.10

A mobile-first fitness Progressive Web App built with HTML, CSS, vanilla JavaScript modules, browser storage, and a static exercise catalog. This release consolidates the audited remediation batches while keeping the current dependency-free architecture.

## Included application areas

- Home dashboard and navigation.
- Workout sessions, starter workout, and a dedicated custom-workout builder with permanent template-level workout notes, per-session notes with autosave, library search, multiple exercise cards, reorder controls, per-set reps/weights, editing, and local workout history. Workout notes repeat with each template performance; each session note stays attached only to its own workout-session ID.
- Workout history details for individual completed sessions, including the workout-note snapshot, exercise/set details, and the ability to edit or clear that session's note independently. The Workouts screen can expand beyond the six most recent sessions to access older history entries.
- Exercise Library with 872 structurally complete candidate records (887 imported source records), lazy catalog loading, search, filters, paginated results, full-card tap targets, exercise details, and source-backed How To instructions.
- Individual exercise history and the Progress dashboard use one shared responsive line-chart renderer, ensuring consistent SVG layout, point markers, hit targets, selected states, session details, and keyboard/touch interactions. Both charts use the same relative-date range calculation and adaptive calendar ticks (weekly for 1M, monthly for 3M/6M, quarterly for 1Y, and history-length-based monthly/quarterly/yearly ticks for All). Each chart retains its own metric (exercise top weight or overall training volume) and timeframe filters.
- Food journal with decimal macro values and locale-independent local date keys. Unambiguous legacy date values are migrated while their original strings are retained.
- Goals, settings, local recovery/export controls, canonical kg weight storage, and guarded PWA update handling.

## Release package

The ZIP contains the complete source project, exercise data and provenance, documentation, regression tests, deployment workflow, icons, and generated `dist/` output. The build copies the public app modules plus the `data/` directory into `dist/`.

## Publish to your existing GitHub repository

1. Extract this ZIP and open the `Hustle-Fitness-v0.12.10` folder.
2. Upload the **contents inside that folder** to the root of your existing `Hustle_Fitness` repository, replacing files with the same names. Do not upload the outer folder as a nested directory.
3. Preserve the included `.github/workflows/deploy.yml`. If your upload method omits hidden folders, keep the existing repository workflow or add the included workflow through GitHub's repository editor.
4. In GitHub, set Pages to use **GitHub Actions** as its deployment source.
5. Confirm the `Build and publish Hustle Fitness PWA` workflow completes successfully before opening the deployed app.

The workflow actions are pinned to reviewed full commit SHAs. The visible `deploy-workflow-reference.yml` mirrors the executable workflow for reference; GitHub runs the file under `.github/workflows/`.

## Verify the deployment

After the Pages workflow succeeds, confirm the app displays **0.12.10** and these resources load:

- `https://smartscalestudios.github.io/Hustle_Fitness/`
- `https://smartscalestudios.github.io/Hustle_Fitness/service-worker.js`
- `https://smartscalestudios.github.io/Hustle_Fitness/manifest.webmanifest`
- `https://smartscalestudios.github.io/Hustle_Fitness/data/exercises.json`

If an older installed copy still appears, open Settings, check for updates, and apply the new version only after finishing the current workout and closing open forms. The app no longer forces an update reload automatically.

## Local commands

Requires Node.js 20 or newer. No third-party npm runtime dependencies are needed.

```bash
npm ci
npm test
npm run validate:exercises
npm run build
npm start
```

Open `http://127.0.0.1:4173`. To preview the generated artifact, run `npm run preview`.

## Data, privacy, and limitations

Workout, nutrition, goal, and preference data is stored locally in this browser using the existing `hustle-fitness:data:v1` key. Existing user data is not intentionally reset by this release. There is no account system, cloud backup, cross-device synchronization, verified food database, barcode scanning, or native App Store / Google Play package in this ZIP.

The exercise catalog contains 872 structurally complete candidates from 887 imported source records. Automated structural validation is not expert review: the strict expert-verified count remains zero until qualified review is completed. The 500-exercise completeness requirement is met by distinct structurally complete records; professional exercise-content verification remains a separate release gate.

The PWA install guidance is not expanded in this release because the intended consumer product is a native iOS/Android app. Native projects and Capacitor platform dependencies still need to be created and tested in the separate native-app phase.

See `ALL-BATCHES-RELEASE-REPORT.md` for the finding-by-finding status, files changed, tests performed, and items that still require device or deployment verification.
