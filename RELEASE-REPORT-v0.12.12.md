# Hustle Fitness v0.12.12 — Exercise catalog preference correction

## Requested change

Restored **Stairmaster** to the active exercise library and retired **Step Mill** instead. This is a user-directed naming preference for the same step-climbing machine/cardio modality.

## Data handling

- Original source records remain in `data/exercises.json` with stable IDs and original metadata.
- `yuhonas-Stairmaster` is active again with its original instructions and classifications.
- `yuhonas-Step_Mill` is marked `retired_redundant` and links to `yuhonas-Stairmaster`.
- Active count remains 859; retired count remains 13; incomplete count remains 15.
- Existing exercise IDs and workout/history references are not rewritten.
- Machine-readable audit and catalog inventory were updated to reflect the user-directed decision.

## Verification performed

- `npm ci` — passed; zero vulnerabilities reported.
- `npm run build` — passed.
- `npm test` — all tests passed, including catalog cleanup, workout notes, exercise instructions, shared chart, data integrity, and regression suites.
- `npm run validate:exercises` — passed: 887 source records, 859 active, 13 retired, 15 incomplete, zero duplicate IDs/names, zero broken retirement links.
- Manual browser/device walkthrough was not performed.

## Scope

Only the exercise catalog records, cleanup audit/inventory, cleanup test expectation, and release metadata/documentation were changed. No GitHub repository or live application was accessed.
