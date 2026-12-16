# Changelog

## 0.9.0 — Exercise database foundation
- Imported 887 metadata records from Free Exercise DB (Yuhonas), licensed under The Unlicense.
- Normalized records into `data/exercises.json`; source images excluded pending separate rights verification.
- Added structural completeness checks, incomplete-record inventory, duplicate detection, and category/equipment inventory.
- Exercise Library now loads from the structured JSON catalog rather than a hand-maintained 36-item array.
- 872 records pass structural completeness checks; this is not an expert-verified count.
- Strict expert verification count remains zero until qualified review is completed.
- Added `npm run validate:exercises` for repeatable validation.
