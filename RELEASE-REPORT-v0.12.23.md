# Hustle Fitness v0.12.23 — Release Report

## Change

Fixed the progression chart's temporary vertical guide so it is positioned at the nearest data point immediately on pointer-down. Previously, the guide became visible using the previously selected point's X coordinate and did not move to the point under the initial press until a subsequent pointer-move event.

The shared chart renderer now updates the guide's X coordinate from the initial pointer-down position before making it visible. The same renderer is used by the main Progress chart and individual exercise progression charts.

## Preserved behavior

- The guide remains hidden when no pointer is pressed and is hidden on pointer release or cancellation.
- Touch and mouse dragging continue to update the selected point and its details.
- A tap on a dot continues to use the existing click-to-select behavior.
- The selected dot and date/value detail remain visible after release.
- Vertical page scrolling behavior is unchanged.
- Chart calculations, date filters, daily aggregation, styling, workout history, and localStorage data are unchanged.

## Files changed

- `history-line-chart.js`: extracted shared indicator positioning and call it on pointer-down as well as selection changes.
- `scripts/test-history-line-chart.mjs`: assert the guide immediately aligns with the nearest point on pointer-down, including a direct press on a non-selected dot, and continues tracking the selected point during drag.
- Release metadata, README, changelog, service-worker cache version, and this report updated for v0.12.23.

## Verification

- `npm ci`: passed; zero reported vulnerabilities.
- `npm test`: passed; full regression suite, including direct pointer-down positioning, touch/mouse dragging, chart parity, daily aggregation, optional exercise completion, custom workout builder, data integrity, notes, exercise instructions, and cleanup audits.
- `npm run validate:exercises`: passed; 887 configured records, zero duplicate IDs/names, zero retirement-link issues, and zero tracking configuration issues.
- `node --check history-line-chart.js` and `node --check app.js`: passed.
- Production preview HTTP smoke checks: HTTP 200 for `/`, `/history-line-chart.js`, `/app.js`, `/styles.css`, `/data/exercises.json`, and `/service-worker.js`.
- Fresh ZIP extraction followed by `npm ci`, `npm test`, and `npm run validate:exercises`: passed.
- ZIP integrity check: passed; the archive contains the complete source project and deployment workflow. The generated `dist/` directory is intentionally omitted and recreated by `npm run build` and the existing deployment workflow.

A physical iPhone/Android walkthrough was not performed; pointer behavior is covered by automated pointer-event regression tests.
