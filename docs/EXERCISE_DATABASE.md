# Exercise Database — v0.12.11

## Source and rights
- Source: Free Exercise DB (Yuhonas), https://github.com/yuhonas/free-exercise-db
- License: Unlicense. The upstream LICENSE text is preserved in `data/source-license.txt`.
- Only metadata is imported. Upstream image files are excluded because their separate rights have not been independently verified.

## Data model and preservation
`data/exercises.json` remains the canonical catalog. Each record keeps its stable source-derived ID, name, primary/secondary muscles, equipment, difficulty, mechanics, force, category, instructions, source attribution, structural status, and quality issues. Records retired from the active library are retained in the file with `recordStatus: "retired_redundant"` and a `retirement` object containing the canonical exercise ID(s) and a reason. The library adapter already filters on `recordStatus === "source_complete_candidate"`, so retired records no longer appear in new library searches without deleting their source data or changing existing local workout/history records.

## Current inventory
- Imported source records: **887**
- Original structurally complete library candidates: **872**
- Retained active library candidates: **859**
- Retired from active library: **13 records** (high-confidence redundant entries)
- Incomplete source records already excluded from the library: **15**
- Duplicate IDs: **0**
- Duplicate normalized names across the full archived catalog: **0**
- Records with complete instruction steps (active + retired): **872**
- Strict expert-verified records: **0**

The active Library displays 859 structurally complete candidates. The retired 13 remain archived in the same JSON with their stable IDs and full source metadata. The separate `data/exercise-cleanup-audit.json` contains the exact removal/consolidation list, renamed standard entries, review groups, and rationale. This distinction preserves references for workouts or templates already saved by a user.

## Audit method and limitations
The audit screened all 872 complete candidates using names, equipment, primary and secondary muscles, movement mechanics, categories, and instruction similarity. Only same-movement high-confidence duplicates or minor naming/grip variants were retired. Meaningful equipment, movement-pattern, muscle-emphasis, unilateral/bilateral, rehabilitation, isolation, machine, and useful difficulty/range distinctions were preserved. Questionable pairs and unusual metadata were not deleted; they remain active and are identified in the audit JSON for manual review.

This is conservative catalog deduplication, not expert anatomical, medical, or coaching verification. Source-complete does not mean professionally validated. Strict expert-verified count remains zero. No exercise was retired solely because it is uncommon or targets a muscle already covered by other exercises.

## Validation
Run `npm run validate:exercises`. The validator checks source totals, active/retired/incomplete counts, duplicate IDs/names, instruction structure, and every retirement's canonical target. Review `data/validation-latest.json` and `data/catalog-inventory.json` for current totals.

## Exercise naming and muscle-label display standard
The catalog retains standard exercise names and muscle identifiers. The app applies shared display formatting through `exercise-formatting.js`. Historical source names for the two standardized barbell bench entries are preserved in `source.originalName`; their stable IDs are unchanged.
