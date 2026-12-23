# Changelog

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
