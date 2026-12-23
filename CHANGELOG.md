# Changelog

## 0.10.14
- Standardized exercise-title presentation across the library and removed equipment suffixes that merely repeat equipment already named in the title.
- Applied consistent title capitalization to primary and secondary muscle labels in exercise details, library cards, and routine selection.
- Removed the redundant “Muscles worked” heading while retaining the Muscle Focus eyebrow and Primary/Secondary labels.
- Added shared formatting helpers and whole-catalog formatting tests so future catalog records follow the same display rules.


## 0.10.13
- Corrected release metadata across the app, package files, documentation, and service-worker cache so deployed builds identify as v0.10.13.
- Bound the Exercise Details “Add to workout” action directly to its selected exercise and captured the originating workout context, with an explicit pending state and visible error handling.
- Fixed custom-workout exercise insertion to use real newline separators so each selected exercise remains a separate valid routine entry.
- Added focused automated tests for routine line insertion and active-workout exercise record creation.

## 0.10.12
- Replaced the exercise strength-history vertical bar chart with a horizontal, selectable line graph.
- Added keyboard selection support for individual workout data points.
- Bound both Exercise Details close controls directly to a reliable close action so the back arrow and footer Close button dismiss the overlay.

# Changelog

## 0.10.11
- Rebuilt exercise-specific Performance History from completed sets in the user's saved workout history.
- Added Epley estimated 1RM, all-time heaviest completed weight, and most recent session top-set statistics.
- Added a selectable session bar chart with 1-month, 3-month, 6-month, 1-year, and all-time ranges.
- Added selected-session date, heaviest weight, and reps details, plus an empty state when no matching workout history exists.

# Changelog

## 0.10.10
- Show Barbell, Dumbbell, or Cables in parentheses beside exercise names in the library and details view.
- Suppress the entire Secondary muscle section when no secondary muscles are supplied.
- Capitalize visible exercise type, equipment, and muscle labels consistently.
- Display Body Only equipment as Bodyweight in the equipment filter.

# Changelog

## 0.10.9
- Capitalized the visible labels in the equipment and exercise-type filters while preserving their underlying filter values.
- Replaced the generic exercise-detail header with the exercise name and a Barbell, Dumbbell, or Cables variant when applicable.
- Avoided repeating the equipment variant when it is already included in the exercise name.

## 0.10.8
- Renamed the Exercise Details header label to “Exercise Dashboard.”
- Displayed “Bodyweight” instead of “Body Only” in exercise details.
- Hid the Secondary muscle section entirely when no secondary muscles are provided.

## 0.10.7
- Simplified Exercise Library heading and cards by removing the movement eyebrow, subtitle, and equipment/type subline.
- Reorganized Exercise Details into Summary and How To tabs, with primary and secondary muscle groups clearly labeled.
- Normalized literal escaped newlines in exercise instructions for readable step formatting.

# Changelog

## 0.10.6 — Remove exercise artwork and corner controls
- Removed all exercise-card artwork/image presentation; cards are now text-only.
- Removed the bottom-corner plus button from every exercise-library card.
- Removed the favorite star from the Exercise Details header.
- Removed the unused demonstration placeholder panel from Exercise Details.
- Exercise selection still opens details; adding remains available from the details footer.


## 0.10.5 — Remove exercise card artwork
- Removed the generated anatomical-style illustrations from every exercise-library card.
- Rebalanced exercise cards into a clean, text-first layout while preserving exercise details and add controls.
- Kept the exercise catalog and exercise detail experience unchanged.


## 0.10.4 — Exercise details experience
- Replaced the generic exercise details dialog with a dedicated full-screen mobile reference screen.
- Added exercise overview, equipment and muscle tags, step-by-step instructions, muscle focus, and per-exercise workout history.
- Added a persistent Add to Workout action and accessible close controls.
- Preserved the existing exercise catalog and deferred exercise demonstration imagery rather than showing unapproved placeholder artwork.
