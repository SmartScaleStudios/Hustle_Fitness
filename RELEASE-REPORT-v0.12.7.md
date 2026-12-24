# Hustle Fitness v0.12.7 — Release report

## Purpose

Fix duplicate and overcrowded X-axis date labels on the overall Progression over Time chart without changing the graph's visual design or underlying workout metrics.

## Root cause

The shared line-chart renderer previously generated one X-axis date label for every workout session and distributed each data point evenly by its array index. Multiple workouts on the same date therefore produced repeated date labels, and the horizontal placement did not reflect the actual elapsed time between workout dates.

## Implementation

- Added an adaptive calendar tick generator for the Progress chart.
- 1M uses weekly date markers; 3M and 6M use monthly markers; 1Y uses quarterly markers.
- All automatically uses monthly markers for shorter histories, quarterly markers for histories of approximately one to two years, and year markers for histories of two years or longer.
- Progress data points are positioned from each workout's actual completion timestamp within the selected timeframe's date domain. The training-volume values and session records are not modified.
- X-axis labels are generated from calendar ticks rather than from workout records, so multiple workouts on one day remain separate selectable points without repeating the date label.
- Labels crossing a year boundary include the year where needed to remain unique.
- Exercise Details keeps its established per-session date labels and shared chart appearance/interaction behavior.
- No localStorage schema, workout-history records, training-volume calculations, filter semantics, or chart styling were changed beyond the adaptive X-axis label layout.

## Files changed

- `app.js` — passes the active Progress timeframe and its date domain into the shared chart renderer.
- `history-line-chart.js` — adds calendar tick selection, unique tick formatting, and timestamp-based X positioning when the Progress date axis is enabled.
- `styles.css` — positions adaptive date ticks at their corresponding chart coordinates.
- `scripts/test-history-line-chart.mjs` — adds coverage for 1M, 3M, 6M, 1Y, All, unique labels, chronological tick positions, and multiple same-day sessions.
- `scripts/test-exercise-chart-interaction.mjs` — confirms only Progress opts into the adaptive date axis.
- Release metadata, README, changelog, service-worker cache version, and generated `dist/` output updated to v0.12.7.

## Verification

- `npm test` passed, including all existing regression suites and the new adaptive date-axis cases.
- `npm run validate:exercises` passed structural validation: 887 imported records, 872 structurally complete candidates, 15 incomplete records, zero duplicate IDs, and zero duplicate normalized names. This is not expert content verification.
- `npm run build` passed and refreshed the production `dist/` output.
- A local headless Chromium visual-preview attempt timed out during browser initialization, so no rendered screenshot or physical-device verification was completed.

## Preserved

- The shared line-chart renderer's styling, dimensions, red line, point markers, tap targets, selected-point behavior, session details, keyboard access, and filters.
- Exercise Details chart's existing date-label behavior.
- Progress training-volume calculations, historical workout data, and localStorage compatibility.
- Existing project architecture and deployment workflow.

No GitHub repository or live application was accessed or modified.
