# Hustle Fitness v0.12.21 — Release Report

## Change summary

Improved the shared progression chart interaction for mobile touch and desktop pointer input. Both the main Progress chart and individual Exercise Details chart use the same `renderHistoryLineChart` renderer, so the interaction is implemented once and behaves consistently in both locations.

- Users can begin a horizontal drag anywhere inside the plot area, not only on a dot.
- Pointer movement selects the nearest point by horizontal chart coordinate.
- The selected dot highlight, vertical indicator line, accessible selected state, title, date, and metric details update in-place while dragging.
- The application selection callback is committed once when the gesture finishes, avoiding repeated chart re-renders and preserving pointer capture during movement.
- Existing tap-on-dot selection and keyboard activation remain available.
- Horizontal gesture recognition requires horizontal movement to dominate vertical movement. The SVG retains `touch-action: pan-y`, allowing normal vertical page scrolling over the chart and elsewhere on the page.
- The shared renderer is used by both charts; no progression calculations, daily aggregation, chart styling, filters, or saved workout data were changed.

## Files changed

- `history-line-chart.js` — shared pointer handling, live in-place selection updates, nearest-point selection, and vertical selection indicator.
- `styles.css` — chart touch-action behavior, text-selection prevention during gestures, and indicator styling.
- `scripts/test-history-line-chart.mjs` — tests for touch and mouse drag, live details, selected marker and indicator, final selection, outside-plot input, and vertical-scroll gestures.
- `scripts/test-exercise-chart-interaction.mjs` — shared chart wiring, pointer handling, indicator, and vertical scrolling parity assertions.
- `package.json`, `package-lock.json`, `VERSION`, `index.html`, `README.md`, `CHANGELOG.md`, `service-worker.js`, and this report — release metadata and cache version.

## Data preservation

This change only affects chart rendering and interaction. It does not modify exercise history, workout records, localStorage keys, metric values, chart aggregation, date filters, or progression calculations.

## Verification

- `npm ci` — passed; zero vulnerabilities.
- `npm test` — passed, all existing regression groups plus the expanded chart interaction tests.
- `npm run validate:exercises` — passed; all 887 catalog records validated with no catalog integrity issues.
- JavaScript syntax checks — passed for changed JavaScript modules and test scripts.
- Production build — passed.
- Production preview HTTP checks — passed for the app shell, chart module, style sheet, and exercise catalog.
- ZIP integrity — passed.
- Fresh ZIP extraction and complete test rerun — passed.

A physical iOS/Android device walkthrough was not performed. Touch behavior was exercised through deterministic pointer-event tests and CSS touch-action assertions, but actual device/browser verification remains outstanding.
