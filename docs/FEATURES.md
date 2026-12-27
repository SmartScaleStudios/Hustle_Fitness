# Features and implementation roadmap

## Implemented in v0.12.0

- Mobile-first PWA shell with Home, Workouts, Exercise Library, Nutrition, Progress, Goals, and Settings.
- Active workout foundation: start, starter session, exercise entry, editable sets, completion, elapsed timer, finish/discard, and local persistence.
- Custom routines: dedicated mobile-friendly builder for workout name and optional notes; browse/search the exercise library; add, remove, and reorder multiple exercise cards; edit individual reps and weights per set; add/remove sets; save, edit, delete, and start saved routines. Legacy routines with shared set defaults are converted into matching individual sets when edited.
- Workout template notes are saved on each routine, shown on saved-workout cards and every active performance, and can be added, edited, or cleared without rebuilding the routine. The active session stores the routine ID and a note snapshot so later template edits do not rewrite old session history.
- Individual session notes are separate from workout template notes. They autosave during an active workout, are stored on each unique session ID, and can be edited or cleared later from that session's workout-history details without changing other performances.
- Workout history rows open a session detail dialog with the saved workout-note snapshot, exercise/set results, and the independent session note. The Workouts history list can expand to all saved sessions.
- Exercise Library backed by 872 structurally complete candidate records from the source dataset; catalog fetch is lazy, parsed data is cached in memory, search is debounced, and 60 cards are rendered per page.
- Full exercise-card tap/click targets with desktop hover/focus feedback and touch-friendly hit areas.
- Exercise details with metadata, movement instructions, individual performance history, keyboard-accessible chart points, Escape close, focus trapping, and focus restoration.
- Exercise-specific strength progression line chart with clickable and keyboard-selectable session points, selected-session details, and 1M / 3M / 6M / 1Y / All filters.
- Exercise Details and overall Progress use the same shared responsive SVG line-chart renderer, including identical plot geometry, point markers, touch targets, selected-state behavior, date labels, and session-detail layout; only their underlying metrics differ.
- Progress overview with interactive per-workout completed training-volume line chart and the same time filters.
- Food journal with decimal nutrition inputs and local `YYYY-MM-DD` calendar keys, including conservative migration of recognizable legacy locale-formatted dates.
- Goals with categories, descriptions, current/target values, units, deadlines, progress check-ins, editing, deletion, and filters.
- Local data persistence protections: failed-write visibility, corrupt-data backup, recovery export, stale-tab conflict detection, canonical kg weight storage, and explicit legacy-unit migration.
- Nested workout/routine record validation with malformed record quarantine and recovery export.
- PWA app-shell precache, cache-write lifetime handling, selected server-error navigation fallback, deferred user-confirmed update activation, and 192/512 PNG manifest icons.
- Restrictive document Content Security Policy, hardened loopback-only development server, full-SHA-pinned GitHub Actions, and dependency-free GitHub Pages build.

## Not yet implemented

- Native iOS and Android projects, App Store / Google Play signing, packaging, and device release processes.
- Backend accounts, authentication, secure cloud data storage, cross-device sync, or cloud backups.
- Drag-and-drop exercise reordering, swipe-to-remove, and Undo.
- Rest timer controls and timer persistence/background behavior.
- Workout pause/resume and full recovery UX.
- Historical workout set editing/deletion, calendar/search/filter history, and advanced workout comparisons. Session details and session-note editing are implemented.
- Six personal-record categories and recalculation after edits/deletions.
- Nutrition targets, verified food database, barcode scanning, and meal plans.
- Advanced comparisons, body measurements, and additional progress analytics beyond the session-volume and exercise-strength charts.
- Expert review of the exercise catalog's anatomical classifications, instructions, and coaching content.

## Delivery rule

Every release must include the complete project, a version bump, updated service-worker cache version, current documentation, and verification of the production build. A feature is not considered device-verified until it has been exercised in the supported browser/device environments.
