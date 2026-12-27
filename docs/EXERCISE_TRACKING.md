# Exercise tracking architecture

## Scope in v0.12.13

This release establishes the data and calculation foundation for adaptive exercise tracking. It deliberately keeps the existing workout logger and graph screens unchanged while preserving a path to replace the fixed Weight + Reps interface in later stages.

The app remains a static HTML/CSS/vanilla-JavaScript PWA using the existing `hustle-fitness:data:v1` localStorage document. No backend, remote database, or destructive data migration was added.

## Exercise-owned configuration

Every row in `data/exercises.json` now carries a `trackingConfig` object. Its fields are:

- `version`: tracking configuration schema version.
- `category`: `strength`, `timed`, `distance_time`, `bodyweight`, or `timed_repetition`.
- `format`: preferred logging shape identifier.
- `primaryMetrics`, `optionalMetrics`, and `requiredMetrics`: metric IDs from the shared registry.
- `supportedUnits`: unit choices available for each configured metric.
- `defaultGraphMetric`: initial analytics metric for the exercise.
- `supportsSets` and `supportsIntervals`: supported recording structures.
- `allowAdditionalMetrics`: permits future metric extensions.

Default configs are created using structured source metadata such as category and equipment. A small set of reviewed catalog exceptions is assigned by stable source ID at data-preparation time. Runtime tracking logic reads the stored config and does not make decisions from exercise names.

## Metric registry and calculations

`exercise-tracking.js` is the shared domain module. It contains metric definitions and their canonical units, configuration creation/validation, supported unit conversions, metric-direction metadata, and derived calculations.

Current conversions include weight (kg/lb), distance (m/km/mi), duration (s/min/h), pace (min/km/min/mi), and speed (km/h/mph). The registry also contains extension points for heart rate, calories, elevation, cadence, and power.

Derived values include:

- Pace and speed from distance plus duration.
- Strength total volume and Epley estimated one-rep max from completed weighted sets.
- Total repetitions and best set.
- Accumulated duration and longest hold.

Calculated values are returned separately from recorded values with `source: "calculated"`. Missing source data does not produce fabricated derived metrics.

## Storage compatibility

Legacy workout sets continue to use their original `weight`, `weightUnit`, `reps`, and `completed` fields. The loader does not rewrite localStorage during normalization. New optional exercise records may include `trackingConfig`, generic `entries`, or per-set `metrics`; the store validates these optional fields while continuing to accept legacy records that do not contain them.

The existing weight preference remains in `settings.unit`. New non-weight preferences are initialized under `settings.unitPreferences` (`distance`, `duration`, `pace`, and `speed`). The settings interface for editing these preferences is part of a later implementation stage.

## Planned remaining stages

1. Dynamic workout logging with metric-specific fields, intervals, set/entry editing, and validation.
2. Metric-aware exercise history and graph selection, including date ranges and improvement direction.
3. User-facing unit preference controls and exercise configuration editing, with end-to-end compatibility checks and UI verification.

The v0.12.13 foundation is not the final adaptive tracking feature. The visible logger, history tables, and graphs still use their prior strength-oriented presentation until those later stages are implemented.
