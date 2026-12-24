# Hustle Fitness v0.12.6 — Release report

## Purpose

This release resolves the chart mismatch between Exercise Details and the overall Progress page. Both screens now use one shared renderer instead of maintaining separate SVG markup, dimensions, and point-interaction implementations.

## Implementation

- Added `history-line-chart.js` as the single shared responsive line-chart renderer.
- Updated `renderExercisePerformanceChart` to provide exercise-specific top-weight data to the shared renderer.
- Updated `renderProgressChart` to provide overall workout-volume data to the same renderer.
- Unified y-axis scaling, plot dimensions, gridlines, red line, visible markers, transparent tap targets, date labels, selected-session details, click selection, keyboard activation, and focus restoration.
- Both charts fill their available content width and do not introduce a horizontal scrollbar.
- Retained independent 1M / 3M / 6M / 1Y / All filters and each screen's existing metric calculations.
- Removed the previous chart-specific point event handlers and Progress-only sizing overrides.
- Added the shared module to the production build and service-worker shell cache.

## Files changed

- `app.js`
- `history-line-chart.js` (new)
- `styles.css`
- `service-worker.js`
- `scripts/build.mjs`
- `scripts/test-exercise-chart-interaction.mjs`
- `scripts/test-history-line-chart.mjs` (new)
- `scripts/test-routine-builder.mjs`
- `scripts/test-release-metadata.mjs`
- `scripts/test-all-batches.mjs`
- `package.json`
- `package-lock.json`
- `VERSION`
- `index.html`
- `README.md`
- `docs/FEATURES.md`
- `CHANGELOG.md`

## Verification performed

- `npm ci` completed; no npm vulnerabilities were reported.
- `npm run build` passed and copied 13 public app files plus exercise data into `dist/`.
- `npm test` passed, including the new shared-renderer test for responsive viewBox sizing, one-point and multi-point graphs, visible selected markers, direct click/touch selection, keyboard activation, and focus restoration.
- `npm run validate:exercises` passed structural validation (887 imported records, 872 structurally complete candidates, zero duplicate IDs, and zero duplicate normalized names). This does not constitute expert content verification.
- An attempt to capture a local Chromium browser screenshot did not complete in the available environment, so rendered browser and physical-device visual verification remain outstanding.

## Explicitly preserved

- Exercise-specific strength data and its calculation.
- Overall workout training-volume calculation and historical records.
- Existing time filters and unit conversion.
- Exercise Details page content, statistics, tabs, and surrounding layout.
- Custom Workout Builder and unrelated application functionality.
- Existing localStorage schema and saved workout data.

No GitHub repository or live application was accessed or modified.
