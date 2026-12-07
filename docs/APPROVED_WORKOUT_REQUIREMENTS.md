# Approved workout requirements — implementation reference

This summary preserves the approved product decisions. The full authoritative handoff remains in the project conversation's `Pasted text.txt`.

- Active workout has a minimal header, all exercises in a vertical list, one expanded exercise at a time, and manual exercise selection. Completing an exercise never auto-advances.
- Exercise order is preserved; users manually reorder. Adding exercises appends them. Removing an exercise uses swipe-to-remove and Undo.
- Sets can be added without an artificial limit, removed with swipe-to-remove, edited after completion, and adapted to the exercise's tracking type (reps, weight, duration, distance).
- Rest timer automatically starts after set completion and supports pause/resume, +/-30 seconds, manual start, adjustable duration, minimized/expanded presentation, non-blocking expiration notification, and sound/vibration preferences.
- Finishing a workout uses smart confirmation. Incomplete sets remain incomplete. Completion summary has Overview, Exercises, and Performance sections. PR indicators remain subtle.
- Leaving the screen does not pause the workout. Manual pause stops workout and rest timers. Discard has confirmation. Accidental closure recovery is silent and contextual, with timestamp-based timer reconstruction.
- Autosave important changes immediately and periodically every 30–60 seconds.
- History has chronological and monthly calendar views, search by workout/routine/exercise, and filters for date range, workout type, routine, duration, and exercises. Do not add history summary statistics.
- Completed workouts can be edited and deleted with confirmation. Historical workout data is a snapshot and edits must not mutate routines or exercise catalog records.
- Workout details show overview then exercise breakdown. Historical exercise details use compact set rows and PR indicators, but no prior-workout comparisons or charts.
- Six PR categories: maximum weight, reps at a given weight, estimated 1RM, training volume, duration, and distance. Recalculate after historical edits and deletions.
- Detailed long-term charts and comparisons belong in Progress, not History or individual Workout Details.
