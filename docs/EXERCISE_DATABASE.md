# Exercise Database — v0.9.0

## Source and rights
- Source: Free Exercise DB (Yuhonas), https://github.com/yuhonas/free-exercise-db
- License: Unlicense. The upstream LICENSE text is retained in `data/source-license.txt`.
- Only metadata is imported. Source images are excluded because their separate licensing has not been independently verified.

## Data model
`data/exercises.json` is the canonical importable dataset. Each record retains a stable source-derived ID, name, primary/secondary muscles, equipment, difficulty, mechanics, force, category, instructions, source attribution, structural status, and quality issues.

## Current inventory
- Imported source records: 887
- Structurally complete candidates: 872
- Incomplete records: 15
- Duplicate normalized names: 0
- Duplicate IDs: 0
- Records with complete instruction steps (structural criterion): 872
- Records with primary muscle fields: 887
- Records with equipment fields: 887
- Demonstration media included: 0
- Strict expert-verified records: 0

## Important verification boundary
The source is licensed for redistribution, but its records have not been independently reviewed by a qualified exercise professional. Automated validation checks data completeness and exact normalized-name duplicates; it does not establish anatomical accuracy, biomechanical correctness, or coaching safety. Under the user's strict rule, none of the records count toward the 500 expert-verified exercise release gate yet.

## Repeatable validation
Run `npm run validate:exercises`. The script writes `data/validation-latest.json`.
