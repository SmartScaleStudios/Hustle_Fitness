# Architecture

## Current application

- `index.html`: responsive app shell and all primary views.
- `styles.css`: design tokens, reusable components, and responsive layouts.
- `app.js`: navigation, view rendering, forms, workout UI, and PWA update controls.
- `workouts.js`: workout domain operations and calculations.
- `store.js`: browser local-storage adapter and normalized state.
- `service-worker.js`: root-scoped offline app-shell cache and update lifecycle.
- `manifest.webmanifest`: install metadata.
- `icon.svg`: app icon.
- `scripts/build.mjs`: copies the static app into `dist/` for deployment.

## Build and hosting

The app intentionally uses no runtime or build dependencies. Source files are served directly from the repository root for simple static hosting. The build script copies only the public runtime files into `dist/`, which lets the existing GitHub Actions workflow publish the same root-relative site.

## Data flow

1. User interaction is received by delegated handlers in `app.js`.
2. Workout state creation and calculations are handled in `workouts.js`.
3. `AppStore` updates in-memory state and persists it under `hustle-fitness:data:v1`.
4. Views render from the saved state.

## Future migration

Replace the local storage adapter with an authenticated backend repository when accounts and cross-device sync are prioritized. Preserve the data ownership, authorization, deletion, and export requirements described in `docs/DATABASE.md`.
