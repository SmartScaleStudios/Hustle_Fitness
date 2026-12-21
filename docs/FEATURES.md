# Features and implementation roadmap

## Implemented in this development build

- Mobile-first PWA shell with Home, Workouts, Nutrition, Progress, Goals, and Settings.
- Active workout foundation: start, starter session, exercise entry, editable sets, completion, elapsed timer, finish/discard, and local persistence.
- Custom routines: create, edit, delete, and start saved routines.
- Food journal with user-entered calories and macro totals.
- Goals with categories, descriptions, current/target values, units, deadlines, progress check-ins, editing, deletion, and filters.
- Basic workout history and summary metrics.
- Installable PWA manifest, root-scoped service worker, offline app shell, automatic update checks, and manual update control.
- Dependency-free GitHub Pages build output.

## Not yet implemented

- Full searchable exercise library with licensed demonstrations.
- Drag-and-drop exercise reordering, swipe-to-remove, and Undo.
- Rest timer controls and timer persistence/background behavior.
- Workout pause/resume and complete recovery UX.
- Historical workout editing/deletion, calendar/search/filter history, and detailed workout summaries.
- Six personal-record categories and recalculation after edits/deletions.
- Nutrition targets, verified food database, barcode scanning, and meal plans.
- Advanced Progress charts and comparisons.
- Accounts, secure backend, cloud sync, and backups.
- Production security/privacy/accessibility audit and native-device QA.

## Delivery rule

Every release must include the complete project, a version bump, updated service-worker cache version, and verification of the deployment output. Do not mark a feature complete until it has been implemented and tested.


## Exercise Library (v0.8.0)
- Built-in catalog of 36 movements.
- Live text search across exercise name, primary/secondary muscles, equipment, and type.
- Filters for primary muscle group, equipment, and exercise type.
- Exercise details include coaching instructions and muscle/equipment metadata.
- Select an exercise into an active workout or into a custom workout draft.
- Catalog is bundled locally; no external API or account is required.
\n\n## Exercise database (v0.9.0)\nThe library reads canonical records from `data/exercises.json`. Source records are structurally screened and quality issues are tracked separately. Structural checks do not replace expert verification; the 500 verified-exercise release gate remains closed until expert review records are added.\n