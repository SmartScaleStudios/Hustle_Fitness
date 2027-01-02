# Hustle Fitness v0.12.22 — Release Report

## Change

Fixed the progression chart's vertical dotted indicator so it is visible only while the user is pressing or dragging on the chart. It starts hidden and is hidden on pointer release or cancellation.

The selected point, its highlight, and its selected date/value details remain visible after release. Existing point taps and touch/mouse drag selection are preserved.

## Scope

- `history-line-chart.js`: indicator starts hidden, appears on valid plot pointer-down, and hides on pointer-up/pointer-cancel.
- `scripts/test-history-line-chart.mjs`: regression coverage for initial hidden state, pressed state, tap release, drag release, persistent selected details, and cancellation during vertical scrolling.
- Release metadata, README, changelog, and this report updated.

No chart calculations, history records, localStorage structures, workout flows, or chart styling were changed.

## Verification

- `npm ci`: passed; zero reported vulnerabilities.
- `npm test`: passed; complete regression suite, including chart touch/mouse behavior, chart parity, daily aggregation, optional exercise completion, custom workout builder, data integrity, notes, exercise instructions, and cleanup audits.
- `npm run validate:exercises`: passed; 887 configured records, zero duplicate IDs/names, zero retirement-link issues, and zero tracking configuration issues.
- `node --check history-line-chart.js` and `node --check app.js`: passed.
- Production preview HTTP smoke checks: HTTP 200 for `/`, `/history-line-chart.js`, `/app.js`, `/styles.css`, `/data/exercises.json`, and `/service-worker.js`.
- Fresh ZIP extraction and full test rerun: passed.
- ZIP integrity check: passed.

A physical iPhone/Android walkthrough was not performed; touch behavior is covered by automated pointer-event regression tests.
