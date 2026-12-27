# Adaptive exercise tracking — v0.12.16

## Purpose and application architecture

The tracking system supports exercises whose performance is not measured by weight and repetitions alone. The implementation remains a static HTML/CSS/vanilla-JavaScript PWA and uses the existing `hustle-fitness:data:v1` localStorage document. No backend or remote database is needed for the current application architecture.

The same registry and configuration model drives workout logging, saved templates, history, calculations, and graphs. UI logic does not infer tracking behavior by comparing exercise names. Each catalog exercise carries a `trackingConfig`; a user can override that configuration for an exercise from Exercise Details or while editing a workout template.

## Categories and defaults

- `strength`: weight and repetitions; volume and estimated one-rep max are available as calculated metrics.
- `timed`: duration; accumulated duration and longest hold are available as calculated metrics.
- `distance_time`: distance and duration; pace and speed are calculated when both source values are available.
- `bodyweight`: repetitions; total repetitions and best set are available as calculated metrics.
- `timed_repetition`: repetitions and duration; total repetitions, best set, and total duration are available as calculated metrics.

Each exercise configuration declares `category`, `format`, `primaryMetrics`, `optionalMetrics`, `requiredMetrics`, `supportedUnits`, `defaultGraphMetric`, `supportsSets`, `supportsIntervals`, and `allowAdditionalMetrics`. The registry is extensible and currently includes heart rate, calories, elevation, cadence, and power.

Catalog defaults use structured exercise metadata during data preparation. Reviewed exceptions use stable exercise IDs. Runtime code reads the saved configuration rather than branching on the exercise name.

## Metric definitions and units

`exercise-tracking.js` owns metric definitions, canonical units, supported display units, category presets, configuration validation, unit conversion, and reusable derived calculations. The currently configured unit families include:

| Metric family | Canonical storage | Display units |
|---|---|---|
| Weight | kg | kg, lb |
| Distance | m | m, km, mi |
| Duration | s | s, min, h |
| Pace | sec/km | min/km, min/mi |
| Speed | m/s | km/h, mph |
| Elevation | m | m, ft |
| Heart rate | bpm | bpm |
| Calories | kcal | kcal |
| Cadence | rpm | rpm |
| Power | W | W |

User preferences are saved under `settings.unitPreferences`; weight also remains synchronized with the pre-existing `settings.unit` field. Metric entries store values in canonical units when they are recorded. Display conversions happen at the view boundary, so changing preferences never rewrites historical workout entries.

## Workout records and templates

A workout exercise stores its identity, a point-in-time tracking configuration, and a list of sets/interval entries. Each entry can retain legacy `weight`, `weightUnit`, `reps`, and `completed` fields while new metric values are stored in a generic `metrics` map. This allows old strength workouts and new metric combinations to coexist.

Active workout logging renders the recorded primary and optional metrics from the exercise configuration. Users can add/remove sets or entries, mark them complete, and enter supported decimal values. Required metrics are validated before an entry can be marked complete. Optional recorded metrics can be cleared without changing other entries.

The custom workout builder uses the same metric definitions and configurations. Saved templates retain exercise IDs, tracking configuration snapshots, and per-entry metric values. Editing a template rehydrates its entries; starting it creates a new session with the template's metrics and notes while keeping the session note independent.

## Calculated metrics

`calculateDerivedMetrics` reads completed entries and returns derived values separately from recorded inputs:

- Pace: total elapsed seconds divided by total distance, expressed as seconds per kilometer internally.
- Speed: total distance divided by total elapsed seconds, expressed as meters per second internally.
- Strength volume: the sum of canonical weight multiplied by repetitions across completed weighted sets.
- Estimated one-rep max: the highest available Epley estimate from completed weighted sets with positive weight and reps.
- Total repetitions and best set: sum and maximum of completed repetition entries.
- Total duration and longest hold: sum and maximum of completed duration entries.

Missing source data does not produce a derived value. Unit conversion is performed through canonical bases before aggregation.

## Exercise history and analytics

`exercise-analytics.js` adapts new metric maps and legacy records into chronological per-exercise sessions. It keeps raw stored workouts unchanged, produces canonical session values, and creates display values using the current unit preferences. The exercise details view exposes only the metrics enabled in that exercise's tracking configuration.

The metric selector updates the graph, y-axis label, unit, session summaries, and history values. Selected metric preferences are saved under `settings.exerciseMetricSelections`. The shared chart renderer supports point selection, keyboard interaction, date-axis ticks, and the 1W / 1M / 3M / 6M / 1Y / All ranges. Entries without the selected metric remain visible in the history list and can still be opened; they are not fabricated into chart points.

Historical records can be opened, individual entries edited, or entries deleted. Edits and deletions update the stored session and derived analytics on the next view render.

## Local data compatibility and safety

The storage key and local data schema version are unchanged. Loading legacy records does not automatically rewrite the localStorage document. Existing weight/repetition fields remain readable through the analytics adapter and old routine structures remain editable. New optional config and metric fields are validated by `store.js`; invalid configs are not accepted as active overrides. Existing store recovery, backup export, multi-tab conflict handling, and legacy weight migration remain in place.

There is no destructive migration for this feature. Older entries without distance, duration, heart rate, or other new measurements remain visible as historical entries, but the app does not invent those unavailable values.

## Verification

The automated suite covers all five tracking categories and named representative catalog exercises: Barbell Bench Press, Barbell Squat, Barbell Deadlift, Plank, Running, Bicycling, Swimming, push-ups, pull-ups, and Rope Jumping. It also covers unit conversions, pace/speed, strength volume and estimated 1RM, repetitions, duration aggregates, template compatibility, metric-aware history, old localStorage preservation, build output, and service-worker inclusion.

See `RELEASE-REPORT-v0.12.16.md` for the exact final commands and environment limitations.
