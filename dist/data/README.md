# Exercise catalog data

Source: Free Exercise DB (Yuhonas), https://github.com/yuhonas/free-exercise-db  
License: Unlicense. The upstream LICENSE text is preserved in `source-license.txt`.

Only exercise metadata is imported. Upstream image files are excluded because their separate rights have not been independently verified.

`exercises.json` is the canonical catalog. `recordStatus: "source_complete_candidate"` means the record is active and structurally complete; `recordStatus: "retired_redundant"` means it is archived with a stable ID, original metadata/instructions, and a canonical consolidation link but excluded from new library searches; incomplete source records remain excluded as before. The loader uses the existing status filter and needs no special-case aliases.

`exercise-cleanup-audit.json` contains the cleanup decisions, canonical mappings, reasons, and manual-review groups. The strict expert-verification gate remains closed until qualified human review confirms exercise classifications and instructions.

Run `npm run validate:exercises` to regenerate validation output and confirm that every retired entry points to an active canonical exercise.
