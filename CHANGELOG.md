# Changelog

## 0.9.0 — Exercise database foundation
- Imported 887 metadata records from Free Exercise DB (Yuhonas), licensed under The Unlicense.
- Normalized records into `data/exercises.json`; source images excluded pending separate rights verification.
- Added structural completeness checks, incomplete-record inventory, duplicate detection, and category/equipment inventory.
- Exercise Library now loads from the structured JSON catalog rather than a hand-maintained 36-item array.
- 872 records pass structural completeness checks; this is not an expert-verified count.
- Strict expert verification count remains zero until qualified review is completed.
- Added `npm run validate:exercises` for repeatable validation.

## 0.9.1 — Mobile interaction polish
- Added a one-tap Exercise Library reset control that restores muscle, equipment, and type filters to All and refreshes the results.
- Improved mobile touch feedback, focus visibility, screen-entry motion, safe-area spacing, and reduced-motion handling without adding a framework or dependencies.
- Fixed an existing escaped newline in the service-worker asset list that prevented the service worker from parsing.

## 0.10.0 — Whole-app mobile UI/UX refinement
- Established a consistent visual system across Home, Workouts, Active Workout, Exercise Library, Nutrition, Progress, Goals, and Settings.
- Refined typography, card surfaces, spacing, buttons, form controls, dialogs, feedback states, and navigation hierarchy.
- Improved mobile layouts, touch target sizing, safe-area spacing, and the active workout footer behavior.
- Added restrained motion and hover feedback while respecting reduced-motion preferences.
- Preserved the existing vanilla JavaScript/PWA architecture, local data model, and app workflows.
