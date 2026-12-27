# Data model and storage

## Current storage

The current application stores one JSON document in browser `localStorage` under `hustle-fitness:data:v1`. This storage is local to the browser profile; it is not a remote database or cloud backup.

## State shape

- `version`: local data schema version.
- `settings`: weight preference, unit preferences, per-exercise tracking overrides, and selected analytics metrics.
- `activeWorkout`: unfinished workout snapshot or `null`.
- `workouts`: completed workout snapshots.
- `routines`: saved workout templates and their configured exercise entries.
- `foods`: food entries associated with a local date.
- `goals`: user-defined targets and current progress.
- `quarantinedRecords`: preserved malformed records isolated from active rendering.

## Exercise tracking configuration

The catalog stores a `trackingConfig` separately from each workout record. The configuration defines its category, recording format, primary and optional metrics, required metrics, supported units, default analytics metric, set/interval support, and whether additional metrics can be recorded. User overrides live under `settings.exerciseTrackingConfigs` and selected analytics metrics under `settings.exerciseMetricSelections`.

## Workout and routine snapshots

Workout exercises retain an exercise identity, a point-in-time tracking configuration, and ordered sets or interval entries. New entries may store a generic `metrics` object containing recorded metric ID, value, canonical unit, and source. Legacy `weight`, `weightUnit`, `reps`, and `completed` properties remain supported. Completed workouts retain completion timestamp, duration, counts, and training volume. Saved routines preserve their exercise IDs, tracking configurations, and planned entry metrics.

## Derived analytics

Recorded values are kept separate from calculated values. Analytics derives pace, speed, training volume, estimated one-rep max, repetition totals/best set, and duration totals/longest hold from completed entries. User-facing conversions use canonical values and are not written back over historical metrics.

## Compatibility and migration

The localStorage key and document version are unchanged. Loading older records does not rewrite the stored document. The existing explicit legacy weight migration remains in place where old weight values do not identify their original unit. Missing historical metrics remain missing rather than being fabricated. New optional config/metric fields are validated while legacy records remain valid.

## Future remote database

A backend is not part of this version. Before connecting a provider, design authenticated user ownership, authorization, retention/deletion, import/export, schema migrations, and sync conflict handling. Keep the current local data export and recovery behavior available during any future transition.
