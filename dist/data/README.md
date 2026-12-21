# Exercise catalog data

Source: Free Exercise DB (Yuhonas), https://github.com/yuhonas/free-exercise-db
License: Unlicense. The upstream LICENSE text is preserved in `source-license.txt`.

Only exercise metadata is imported. Upstream image files are intentionally excluded because their separate rights have not been independently verified.

`exercises.json` contains source records normalized into the Hustle Fitness schema. `recordStatus` and `qualityIssues` reflect structural checks only. `source_complete_candidate` is not the same as expert-verified. The strict verification gate remains closed until qualified human review confirms classifications and instructions.

Run `npm run validate:exercises` to regenerate validation output.
