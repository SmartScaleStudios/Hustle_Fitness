# Data model and storage

## Current storage

The current development version stores one JSON document in browser `localStorage` under `hustle-fitness:data:v1`. This is local to the browser profile and is not a secure cloud database.

## State shape

- `version`: local data schema version.
- `settings`: measurement unit preference.
- `activeWorkout`: unfinished workout snapshot or `null`.
- `workouts`: completed workout snapshots.
- `foods`: food entries, each associated with a local date.
- `goals`: user-defined targets and current progress.

## Workout snapshot

A workout includes an ID, name, start timestamp, pause metadata, status, and ordered exercises. Each exercise contains an ID, name, muscle group, and ordered sets. Each set contains an ID, weight, repetitions, and completion state. Completed workouts add completion timestamp, duration, completed-set count, total-set count, and calculated training volume.

## Planned production database

The production schema must be designed before connecting a provider. Recommended logical entities:

- users and profiles
- user_preferences
- workout_sessions
- workout_exercises (historical snapshot fields)
- workout_sets
- exercise_catalog
- routines and routine_exercises
- food_entries and food_catalog references
- nutrition_targets
- goals and goal_progress
- personal_records

Use user ownership on every personal record, enforce authorization in the backend, define retention/deletion behavior, and use migrations. Never rely on client-side checks for access control.
