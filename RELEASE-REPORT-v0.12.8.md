# Hustle Fitness v0.12.8 — Release report

## Scope

Apply the Progression Over Time chart's existing adaptive relative-date behavior to the Exercise Details strength-progression chart. No visual redesign or unrelated feature changes were requested.

## Comparison and root cause

Both views already used `renderHistoryLineChart`, but their callers did not provide the same date-axis inputs:

- Progress calculated its selected relative range, filtered sessions, and passed `{ period, start, end }` as `dateAxis`. This enabled calendar-aligned tick labels and timestamp-based horizontal positions.
- Exercise Details used the same renderer but only filtered its sessions. It omitted `dateAxis`, so the renderer fell back to labels for each workout and ordinal point spacing.

The shared renderer was therefore not at fault; the difference was in the inputs supplied by the two view renderers.

## Implementation

- Added `history-chart-range.js` with one shared `getHistoryChartView` calculation for the two graph callers.
- Both Progress and Exercise Details now use that helper for the same calendar-clamped 1M, 3M, 6M, and 1Y cutoffs, plus All-time behavior.
- Both pass the resulting `dateAxis` to `renderHistoryLineChart`, so both use identical adaptive calendar ticks and timestamp-based point placement.
- Existing per-chart metrics, selected-session detail text, interactions, filters, and styling remain unchanged.
- Added the module to the production build and service-worker app shell.

## Files changed

- `app.js`
- `history-chart-range.js` (new shared date-range helper)
- `history-line-chart.js` (unchanged)
- `scripts/build.mjs`
- `scripts/test-exercise-chart-interaction.mjs`
- `scripts/test-history-chart-range.mjs` (new)
- `scripts/test-release-metadata.mjs`
- `package.json`
- `package-lock.json`
- `VERSION`
- `index.html`
- `service-worker.js`
- `README.md`
- `CHANGELOG.md`
- `dist/` (regenerated production output)

## Verification performed

- `npm ci` — passed; no dependency vulnerabilities reported.
- `npm run build` — passed.
- `npm test` — passed, including existing workout, data-integrity, release, server-security, chart-rendering, chart-interaction, and all-batches regression tests, plus the new shared relative-date range tests.
- `npm run validate:exercises` — passed structural validation: 887 source records, 872 structurally complete candidates, 15 incomplete records, and no duplicate IDs or normalized names. This is not expert content verification.

The new range tests cover all five filter values, month-end clamping, the shared cutoff/date-domain calculation, same-day multiple sessions remaining separate, All-time start behavior, and future-dated session handling.

## Not verified

A rendered browser/device click-through was not performed in this environment. Automated tests verify the date-range helper, both chart integrations, shared renderer tick generation, and chart interactions; actual appearance and touch behavior still require browser/device confirmation.

GitHub and the live application were not accessed or modified.
