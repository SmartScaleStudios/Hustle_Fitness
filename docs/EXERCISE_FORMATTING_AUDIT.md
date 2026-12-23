# Exercise Library Naming and Muscle Formatting Audit — v0.10.14

## Scope

This change standardizes the display of all catalog-backed exercise names and muscle labels without rewriting the canonical source identifiers, instructions, classifications, equipment values, or muscle mappings.

## Display rules

- Exercise names are normalized by the shared `exercise-formatting.js` utility before they enter the exercise-library UI.
- Common connector words use consistent title case; hyphenated title words are capitalized consistently.
- A trailing parenthetical is removed only when it exactly repeats equipment already named in the main title. Parentheticals describing grip, stance, style, response, or movement variations remain in place.
- Primary and secondary muscle names use title capitalization while canonical lowercase values remain unchanged for filters and classification.
- Exercise search cards, detail headers, detail titles, and routine selection all use the normalized adapter values.
- The redundant “Muscles worked” heading is removed. The “Muscle Focus” eyebrow and Primary/Secondary labels remain.

## Automated catalog audit

The formatting test reads every record in `data/exercises.json`, including records excluded from the current user-facing catalog, then checks title normalization, normalization idempotence, and primary/secondary muscle-label formatting.

Current catalog counts:

- 887 total source records audited.
- 872 source-complete candidate exercises available to the current library.
- 15 incomplete source records retained in the catalog but excluded from the current user-facing library.
- 73 titles receive presentation normalization (including consistent title casing).
- 888 primary muscle assignments and 1,752 secondary muscle assignments checked.
- 0 duplicate normalized exercise names and 0 duplicate source IDs in the separate structural validator.

Run `npm run test:exercise-formatting` for the presentation audit and `npm run validate:exercises` for structural catalog validation. New records inherit display formatting through the `exercise-library.js` adapter.

## Preservation

Exercise instructions and How To content, images/demonstrations, exercise IDs, source provenance, equipment data, muscle classifications, set/rep/weight tracking, and performance-history calculations are not rewritten by this change.
