# Architecture

## Principles

- Keep the UI layer separate from domain operations and persistence.
- Keep business rules out of DOM event handlers where practical.
- Use descriptive names and small focused functions.
- Keep platform-specific behavior behind browser/PWA or Capacitor adapters.
- Prefer dependency-light browser APIs.

## Current structure

- `index.html`: semantic app shell, views, dialogs, and navigation.
- `src/css/styles.css`: design tokens, reusable components, responsive layouts, and accessibility preferences.
- `src/js/app.js`: UI rendering, navigation, forms, and event delegation.
- `src/js/workouts.js`: workout domain model and calculations.
- `src/js/store.js`: persistence adapter and normalized application state.
- `service-worker.js`: offline app-shell caching.
- `manifest.webmanifest`: install metadata.
- `capacitor.config.json`: future native wrapper identity and web build location.

## Data flow

1. User interaction is received by delegated event handlers in `app.js`.
2. Domain calculations and workout state creation are handled in `workouts.js`.
3. `AppStore` updates the in-memory state and persists a JSON snapshot.
4. UI views render from the state.

## Future migration

Replace `AppStore` with a repository that calls authenticated backend APIs. Preserve the public methods (`getState`, `update`, `save`, `reset`) or introduce domain-specific repositories. The UI should not need to know whether data is stored locally or remotely.

For a native build, Capacitor hosts the same web assets. Device features should be accessed through small adapters so browser behavior remains functional.
