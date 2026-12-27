# Release report — v0.12.14

## Adaptive exercise tracking

- Added reusable characteristics-based automatic tracking classification for the full exercise catalog and future catalog records without per-exercise exception lists.
- Connected tracking configurations to workout logging and routine templates. Strength logging retains its legacy weight/repetition fields; other exercises store only their configured metrics.
- Added metric-aware exercise history and selectable progress charts, plus distance, duration, pace, and speed preferences.
- Preserved existing local workout and routine records without a destructive migration.
- Updated the shared chart flows and release cache version while retaining the existing chart range and keyboard/pointer interactions.

## Verification

- `npm test` — passed, including the production build and all configured regression groups.
- `npm run validate:exercises` — passed: 887 records, 859 active candidates, 13 retired, 15 incomplete, 887 tracking-configured, and zero tracking configuration issues.
- Local preview walkthrough — verified Plank shows duration only and treadmill running shows distance and duration.
- Physical iOS/Android and deployment walkthroughs were not performed.
