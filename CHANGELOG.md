## 0.12.23 — Align chart guide with initial pointer press

- Position the temporary vertical progression-chart guide at the nearest data point immediately on pointer-down, before any drag movement occurs.
- Keep tap selection, touch/mouse dragging, post-release guide hiding, selected-point details, and chart calculations unchanged.
- Add regression coverage for an initial press near the first point and a direct press on a non-selected point.

## 0.12.22 — Hide inactive progression chart guide

- The shared progression chart's vertical dotted guide now starts hidden and appears only while a pointer is held down over the plot.
- The guide is hidden immediately on pointer release or cancellation, while the selected data point and its date/value details remain visible.
- Preserved tap selection, horizontal touch/mouse dragging, the selected-point highlight, daily chart aggregation, chart calculations, and mobile vertical scrolling.
- Added regression tests for initial hidden state, pressed state, tap release, drag release, and touch cancellation during vertical scrolling.

## 0.12.21 — Touch-and-drag progression chart interaction

- Added shared pointer-based horizontal scrubbing to the main Progress chart and individual Exercise Details charts.
- Users can start a drag anywhere inside the chart plot area; the nearest point by horizontal position is selected continuously while moving.
- The selected marker, vertical indicator line, date, and metric detail update during the gesture. The final selection is committed when the pointer is released.
- Preserved existing point taps and keyboard activation. Horizontal gesture recognition is separated from vertical movement, and `touch-action: pan-y` keeps normal mobile page scrolling available.
- Added regression coverage for touch dragging, desktop mouse dragging, live detail/marker/indicator updates, final selection retention, outside-plot gestures, vertical scrolling, and shared-chart parity.

## 0.12.20 — One progression point per calendar day

- Added one shared daily aggregation step for the Progress dashboard and individual exercise progression charts.
- Weight and other peak metrics now show the highest value recorded on each calendar day; additive metrics retain the daily total across workouts.
- Kept each exercise's history scoped to that exercise, and kept chart aggregation separate from saved workout records.
- Added regression tests for repeated same-day entries, daily maximum selection, additive metric totals, separate dates, chronological ordering, and source-record immutability.

## 0.12.19 — Optional exercise input fields and independent completion

- Made active workout entry completion depend only on the user's completion checkbox, not on whether configured metrics are present or positive.
- Preserved all recorded metric values when an entry is marked complete or incomplete, including zero values and partially filled metric combinations.
- Added a reusable workout-domain completion toggle and regression tests covering strength, distance/time, weight/duration, reps/duration, partial, zero-valued, and empty entries.
- Left exercise configurations, workout/template creation validation, input types, data schemas, and progress calculations unchanged.

## 0.12.18 — Leaner project package

- Removed the generated `dist/` output from the source ZIP because it duplicates the app modules and exercise data and is recreated by `npm run build` and GitHub Actions.
- Removed the redundant root-level deployment workflow reference; the authoritative `.github/workflows/deploy.yml` remains included.
- Preserved all application source, exercise records, data provenance, docs, regression tests, configuration, icons, and the working custom-workout start fix. No runtime feature code or localStorage schema was changed.

## 0.12.17 — Custom workout start fix

- Fixed starting saved custom workouts when their planned `sets` field is a numeric count.
- Made legacy set detection safely distinguish set arrays from numeric template counts.
- Preserved support for older templates with exercise-level weight/repetition targets and newer metric-based templates.
- Added regression coverage for legacy strength, per-set strength, distance/time, and timed template records.

## 0.12.14 — Adaptive exercise tracking

- Replaced per-record tracking exceptions with a reusable characteristics-based classifier for the full catalog and future exercises.
- Connected per-exercise configs to active logging, routine templates, history details, exercise metric charts, overall progress metric selection, and non-weight unit preferences.
- Kept legacy weight/repetition records and routines readable and editable without rewriting local storage.

## 0.12.13 — Adaptive exercise tracking foundation

- Added a reusable metric registry and per-exercise tracking configuration schema for strength, timed, distance/time, bodyweight, and timed-repetition activities.
- Added tracking configurations for all 887 exercise catalog records, using structured exercise metadata and a reusable movement-characteristics classifier.
- Added shared metric unit conversion for kg/lb, m/km/mi, seconds/minutes/hours, min/km/min/mi, and km/h/mph, plus registry entries for future heart rate, calories, elevation, cadence, and power metrics.
- Added reusable derived calculations for running/cycling pace and speed, strength training volume and estimated one-rep max, total/best repetitions, and accumulated/longest duration.
- Carried exercise tracking configurations through library selection, workout creation, and saved workout templates while preserving legacy weight/repetition records.
- Extended local data validation to preserve and validate optional tracking configurations and generic metric entries. Added default non-weight unit preferences without changing the existing weight preference.
- Preserved all existing saved localStorage data and legacy record formats; no data reset or destructive migration was introduced.
- Added dedicated regression coverage for configurations, conversions, derived calculations, compatibility, and storage round-trips.

## 0.12.12 — Retain Stairmaster, retire Step Mill

Per user direction, Stairmaster is restored to the active exercise library and Step Mill is retired as its equivalent generic label. All source records and stable IDs remain preserved.

## 0.12.11 — Conservative exercise catalog cleanup
- Audited the 872 source-complete library candidates and retired 13 high-confidence duplicate or minor naming/grip-only records from the active library.
- Preserved all 887 imported source rows and every stable ID; retired entries remain archived with full original metadata/instructions and canonical consolidation references.
- Standardized two medium-grip barbell bench titles to their canonical names while retaining original source names as provenance.
- Kept equipment-specific, machine, isolation, rehabilitation, unilateral, and meaningful range/difficulty variations. Ambiguous groups remain active and are listed for manual review.
- Added a machine-readable audit, updated active catalog inventory and documentation, and added regression tests for the active-library filter, retired target links, and diversity safeguards.

# Changelog

## 0.12.10 — Persistent workout template notes and independent session notes
- Kept permanent workout notes on saved custom-workout templates and copied a note snapshot plus template ID into each started session.
- Added workout-note visibility on saved workout cards and active sessions, plus direct add/edit/clear controls that update the template without changing completed history.
- Added a distinct Today's Session Notes editor during workouts with debounced autosave, and retained each session's own note on its unique workout session ID.
- Added workout-history details with the template-note snapshot, exercise/set details, and independently editable/clearable session notes; expanded workout history on demand so older sessions remain accessible.
- Extended stored workout validation for optional template/session note fields while preserving compatibility with older workout records that do not contain them.
- Added targeted tests for multiple performances of one routine, session note isolation, template-note snapshots, clear/edit behavior, store reload persistence, and legacy records.

## 0.12.9 — Restore Exercise Details How To instructions
- Preserved exercise instruction steps as structured arrays from the catalog through the Exercise Details renderer instead of flattening and reparsing them through an escaped delimiter string.
- Added one normalization path for catalog arrays and legacy strings, preserving each exercise's own steps and line breaks.
- Bound Summary / How To tab switching directly to the active Exercise Details overlay rather than relying on the app-wide click router.
- Added regression coverage across all 872 source-complete candidate records, per-exercise instruction identity, legacy formatting, and both tab-switch directions.

## 0.12.8 — Exercise Details relative-date filter parity
- Compared Exercise Details and Progress chart implementations and identified that only Progress passed the selected timeframe and relative calendar domain to the shared renderer.
- Added one shared history range helper used by both charts for identical 1M / 3M / 6M / 1Y / All filtering and matching X-axis date domains.
- Applied Progress adaptive calendar ticks and timestamp-based point placement to Exercise Details without changing its metric, chart appearance, point interactions, or selected-session details.
- Added regression tests for the shared range helper, corresponding filter windows, same-day sessions, and both chart integrations.

## 0.12.7 — Adaptive Progress chart date axis
- Added calendar-based X-axis ticks that adapt to the active Progress timeframe: weekly for 1M, monthly for 3M and 6M, quarterly for 1Y, and monthly/quarterly/yearly intervals for All based on history length.
- Positioned Progress workout points using their actual completion timestamps rather than evenly spacing sessions by array index.
- Kept multiple workouts on the same date as separate selectable data points while generating date labels independently of workout count, preventing duplicate labels.
- Preserved Exercise Details chart labeling, shared chart styling/interactions, timeframe filters, training-volume calculations, and stored workout history.

## 0.12.6 — Shared line chart for all progression views
- Replaced the separate Exercise Details and Progress SVG implementations with one shared line-chart renderer.
- Both graphs now use the exact same responsive chart geometry, y-axis, gridlines, red line, visible point markers, transparent touch targets, date labels, selected-session panel, and click/keyboard behavior.
- Kept the underlying metrics separate: Exercise Details plots the selected exercise's heaviest completed set; Progress plots total completed training volume per workout.
- Removed the old chart-specific event handlers and progress-only CSS sizing overrides so the shared component controls the complete experience.
- Added the new renderer to the production build and service-worker app shell.

## 0.12.5 — Progress chart fits the screen
- Removed horizontal scrolling from the overall Progress chart.
- Scales the chart SVG to the available card width and distributes all session points across the visible plot area.
- Preserved the working Exercise Details chart, Progress point selection, filters, and training-volume calculations.

## 0.12.4 — Progress chart layout correction
- Fixed the overall Progress chart rendering at a narrow, fixed width when only a few workout sessions are present.
- The Progress chart now expands to the available card width, while retaining horizontal scrolling when history contains more sessions than fit.
- Preserved the working Exercise Details graph and its compact sizing, point interaction, selection, and history calculations.

## v0.12.2 — Progress graph interaction parity

- Updated the Progress page graph to use the same large transparent point hit areas, visible selected markers, direct click handlers, and keyboard activation as the working Exercise Details graph.
- Preserved Progress-specific training-volume data, filters, labels, and selected-session details.
- Added regression assertions for interaction parity.

## v0.12.1 — Exercise Details chart interaction fix

- Fixed Exercise Details graph point selection by binding click and keyboard handlers directly to each dynamically rendered point.
- Increased invisible point hit areas for reliable mobile tapping while preserving the existing visible chart style.
- Ensured selecting a point updates the session detail panel, selected-point styling, and keyboard focus just like the Progress chart.
- Added automated regression coverage for direct point interaction, keyboard activation, hit areas, and selected-state styling.

## v0.12.0 — Custom workout builder and exercise history interaction

- Replaced the custom-workout popup and multiline exercise syntax with a dedicated builder screen that keeps the existing Hustle Fitness theme and components.
- Limited workout details to a required name and optional multiline notes; removed Workout Focus/category selection from the builder and custom workout cards.
- Added exercise-library browsing/search from the builder, multiple exercise cards, removal, and up/down reordering.
- Added per-set editable reps and weights, set addition/removal, and mobile-friendly set rows.
- Saved per-set configurations in a backward-compatible routine shape and expanded saved routines into their exact configured sets when a workout starts; legacy routines continue to load and edit.
- Kept Exercise Details strength-history points synchronized with the Progress chart's click and keyboard focus behavior.

## v0.11.0 — All audited remediation batches consolidated

- Completed the previously identified local data persistence, corrupt-data recovery, multi-tab conflict, and canonical weight-unit protections.
- Hardened routine input, dialog cancellation, decimal number fields, local date keys, and nested record validation/quarantine.
- Made exercise catalog loading lazy, cached, debounced, searchable, and paginated to reduce startup and typing freezes.
- Expanded each exercise card's clickable/tappable surface to the full card.
- Added the Progress screen's interactive training-volume line chart with date/session selection and 1M / 3M / 6M / 1Y / All filters; preserved the exercise-specific strength chart.
- Improved Exercise Details modal keyboard handling, Escape close, focus containment/restoration, and chart point focus retention.
- Improved service-worker cache durability, offline/server-error navigation fallback, and update safety so active work is not interrupted by automatic reloads.
- Added 192×192 and 512×512 PNG icons, top safe-area support, a document CSP, restricted local dev server, and pinned CI action SHAs.
- Refreshed release documentation and expanded automated regression coverage.

## v0.10.15 — Batch 2 baseline

- Fixed the dialog close control, standardized local date keys, and introduced nested workout/routine record quarantine.

## v0.10.14

- Standardized exercise titles and muscle-group display formatting.
