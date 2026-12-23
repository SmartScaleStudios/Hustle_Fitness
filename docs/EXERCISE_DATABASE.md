# Exercise Database — v0.12.0

## Source and rights
- Source: Free Exercise DB (Yuhonas), https://github.com/yuhonas/free-exercise-db
- License: Unlicense. The upstream LICENSE text is preserved in `data/source-license.txt`.
- Only metadata is imported. Upstream image files are excluded because their separate rights have not been independently verified.

## Data model
`data/exercises.json` is the canonical imported dataset. Each record retains a stable source-derived ID, name, primary/secondary muscles, equipment, difficulty, mechanics, force, category, instructions, source attribution, structural status, and quality issues.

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

The Library displays the 872 structurally complete candidate records. This satisfies the distinct-exercise quantity threshold, but source completeness is not proof that an exercise name, muscle classification, or coaching instruction has been independently validated. Under the strict review gate, zero records are currently counted as professionally verified.

## Validation
Run `npm run validate:exercises`. Structural validation must pass after any catalog update. Review `data/validation-latest.json` and `data/catalog-inventory.json` for the latest totals and issue inventory.

## Exercise naming and muscle-label display standard

The catalog retains canonical source names and muscle identifiers. The app applies shared display formatting through `exercise-formatting.js`:

- Exercise titles use consistent title casing and whitespace. Common connector words remain lowercase except when they begin a title; compound words after hyphens are capitalized.
- A trailing parenthetical is removed only when it repeats the equipment already named in the title. Grip, stance, style, response, and movement variations remain.
- Primary and secondary muscle labels use title capitalization, while canonical values remain unchanged for filters and classification.
- Library cards, detail screens, and routine-library selection use shared normalized display fields.

Run `npm run test:exercise-formatting` to audit presentation rules across the source catalog.
