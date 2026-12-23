# Changelog

## v0.10.15 — Batch 2 workout and form hardening

- Made the workout-entry dialog close control an explicit non-submit button.
- Standardized local calendar date keys as `YYYY-MM-DD` for date-keyed entries.
- Added nested workout, exercise, set, and routine validation when loading saved data.
- Quarantined malformed workout records instead of allowing malformed nested values into workout rendering or silently discarding their contents.
- Preserved the v0.10.14 exercise-library naming and muscle-label formatting improvements.

## v0.10.14

- Standardized exercise titles and muscle-group display formatting across the exercise library.
