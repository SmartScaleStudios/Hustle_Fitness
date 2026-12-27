import { getExerciseTrackingConfig, METRIC_DEFINITIONS } from "./exercise-tracking.js";

/**
 * Workout domain operations.
 * Keep calculations and data transitions here rather than inside DOM handlers.
 */
let fallbackIdCounter = 0;

/**
 * Generate an application record ID. Web Crypto UUIDs are preferred, but
 * randomUUID is unavailable in some older or non-secure browser contexts.
 * These IDs are identifiers, not security tokens, so a local fallback is safe.
 */
export function createId(cryptoProvider = globalThis.crypto) {
  try {
    const uuid = cryptoProvider?.randomUUID?.();
    if (typeof uuid === "string" && uuid.length > 0) return uuid;
  } catch (error) {
    // Fall through when a browser exposes randomUUID but refuses the call.
  }
  fallbackIdCounter += 1;
  return `hf-${Date.now().toString(36)}-${fallbackIdCounter.toString(36)}-${Math.random().toString(36).slice(2)}`;
}


/** Append one selected exercise as a real newline-delimited routine entry. */
export function appendRoutineExerciseLine(existingText, line) {
  const current = String(existingText ?? "").trim();
  const nextLine = String(line ?? "").trim();
  if (!nextLine) throw new TypeError("A routine exercise line is required.");
  return current ? `${current}\n${nextLine}` : nextLine;
}

/** Create the standard three-set record used when an exercise is added from the library. */
export function createWorkoutExercise(exercise, idFactory = createId) {
  if (!exercise || typeof exercise.name !== "string" || !exercise.name.trim()) {
    throw new TypeError("A valid exercise with a name is required.");
  }
  const trackingConfig = getExerciseTrackingConfig(exercise);
  const initialMetrics = Object.fromEntries(trackingConfig.primaryMetrics.map(metricId => {
    const unit = metricId === "weight" ? "kg" : metricId === "distance" ? "km" : metricId === "duration" ? "min" : METRIC_DEFINITIONS[metricId]?.canonicalUnit || metricId;
    const value = metricId === "reps" ? 10 : metricId === "weight" ? 0 : 0;
    return [metricId, { value, unit, source: "recorded" }];
  }));
  const entryCount = trackingConfig.supportsSets ? 3 : 1;
  return {
    id: idFactory(),
    exerciseId: exercise.exerciseId || exercise.id || null,
    name: exercise.name,
    muscle: exercise.muscle || "General",
    trackingConfig,
    expanded: true,
    sets: Array.from({ length: entryCount }, () => ({
      id: idFactory(), weight: 0, weightUnit: "kg", reps: 10,
      metrics: structuredClone(initialMetrics), completed: false
    }))
  };
}
/** Format a local calendar date as a stable storage key without UTC shifting. */
export function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Convert a legacy toLocaleDateString() value into a stable local calendar key.
 * The old release did not save the locale, so callers supply the current browser
 * locale and retain the original string whenever parsing cannot be validated.
 */
export function parseLocaleDateKey(value, locale = "en-US") {
  const input = String(value ?? "").trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    const parsed = new Date(Number(year), Number(month) - 1, Number(day));
    return parsed.getFullYear() === Number(year) && parsed.getMonth() === Number(month) - 1 && parsed.getDate() === Number(day)
      ? input : null;
  }

  const tokens = input.match(/\d+/g);
  if (!tokens || tokens.length !== 3) return null;
  try {
    const order = new Intl.DateTimeFormat(locale, { year: "numeric", month: "numeric", day: "numeric" })
      .formatToParts(new Date(2006, 10, 22))
      .filter(part => ["year", "month", "day"].includes(part.type))
      .map(part => part.type);
    if (order.length !== 3 || !order.includes("year") || !order.includes("month") || !order.includes("day")) return null;
    const components = Object.fromEntries(order.map((key, index) => [key, Number(tokens[index])]));
    const { year, month, day } = components;
    if (![year, month, day].every(Number.isInteger) || year < 1000 || month < 1 || month > 12 || day < 1 || day > 31) return null;
    const parsed = new Date(year, month - 1, day);
    if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) return null;
    return localDateKey(parsed);
  } catch {
    return null;
  }
}

export const POUNDS_PER_KILOGRAM = 2.2046226218;

/** Convert a user-facing weight to the app's canonical kilogram storage unit. */
export function toKilograms(value, unit = "lb") {
  const weight = Number(value);
  if (!Number.isFinite(weight)) throw new TypeError("Weight must be a finite number.");
  if (unit !== "lb" && unit !== "kg") throw new RangeError("Weight unit must be lb or kg.");
  return unit === "lb" ? weight / POUNDS_PER_KILOGRAM : weight;
}

/** Convert a canonical kilogram weight to the selected display unit. */
export function fromKilograms(value, unit = "lb") {
  const weight = Number(value);
  if (!Number.isFinite(weight)) throw new TypeError("Weight must be a finite number.");
  if (unit !== "lb" && unit !== "kg") throw new RangeError("Weight unit must be lb or kg.");
  return unit === "lb" ? weight * POUNDS_PER_KILOGRAM : weight;
}

export const starterExercises = [
  { name: "Bench Press", muscle: "Chest", sets: 3, weight: 95, reps: 10 },
  { name: "Lat Pulldown", muscle: "Back", sets: 3, weight: 80, reps: 10 },
  { name: "Goblet Squat", muscle: "Legs", sets: 3, weight: 35, reps: 12 }
];
export function createWorkout(name = "Freestyle workout", exercises = []) {
  const now = new Date().toISOString();
  return { id: createId(), name, startedAt: now, pausedAt: null, pausedDurationMs: 0, status: "active",
    routineId: null, workoutNotes: "", sessionNote: "",
    exercises: exercises.map((exercise) => {
      const trackingConfig = getExerciseTrackingConfig(exercise);
      const sourceEntries = Array.isArray(exercise.setConfigurations) && exercise.setConfigurations.length
        ? exercise.setConfigurations
        : Array.isArray(exercise.entries) && exercise.entries.length
          ? exercise.entries
          : null;
      // Preserve a legacy template's explicitly saved entry count even when its
      // exercise is now configured for intervals rather than traditional sets.
      const entryCount = Math.max(1, Math.min(30, Number(exercise.sets) || (trackingConfig.supportsSets ? 3 : 1)));
      const configuredSets = sourceEntries
        ? sourceEntries.map(set => {
            const metrics = set.metrics && typeof set.metrics === "object" ? structuredClone(set.metrics) : {};
            const weight = set.weightUnit === "lb" ? toKilograms(Number(set.weight) || 0, "lb") : Number(set.weight ?? 0);
            const reps = Number(set.reps ?? 10);
            if (trackingConfig.primaryMetrics.includes("weight") && !metrics.weight) metrics.weight = { value: weight, unit: "kg", source: "recorded" };
            if (trackingConfig.primaryMetrics.includes("reps") && !metrics.reps) metrics.reps = { value: reps, unit: "reps", source: "recorded" };
            return { id: set.id || createId(), weight, weightUnit: "kg", reps,
              metrics, completed: false };
          })
        : Array.from({ length: entryCount }, () => {
            const metrics = Object.fromEntries(trackingConfig.primaryMetrics.map(metricId => {
              const units = { weight: "kg", reps: "reps", distance: "m", duration: "s", pace: "sec/km", speed: "m/s" };
              const value = metricId === "reps" ? Number(exercise.reps ?? 10) : metricId === "weight" ? Number(exercise.weight ?? 0) : 0;
              return [metricId, { value, unit: units[metricId] || METRIC_DEFINITIONS[metricId]?.canonicalUnit || metricId, source: "recorded" }];
            }));
            return { id: createId(), weight: Number(exercise.weight ?? 0), weightUnit: "kg", reps: Number(exercise.reps ?? 10), metrics, completed: false };
          });
      return {
        id: createId(),
        exerciseId: exercise.exerciseId || exercise.id || null,
        name: exercise.name,
        muscle: exercise.muscle || "General",
        trackingConfig,
        sets: configuredSets
      };
    }) };
}

/** Return the permanent note stored on a saved workout template. */
export function getWorkoutTemplateNote(routine) {
  return String(routine?.notes ?? routine?.description ?? "").trim();
}

/**
 * Attach the source template and a point-in-time copy of its permanent note to
 * a newly-created session. Session notes always start empty and remain scoped
 * to the newly generated session ID.
 */
export function attachWorkoutTemplate(workout, routine = null) {
  if (!workout || typeof workout !== "object" || typeof workout.id !== "string") {
    throw new TypeError("A valid active workout is required.");
  }
  return {
    ...workout,
    routineId: typeof routine?.id === "string" ? routine.id : null,
    workoutNotes: getWorkoutTemplateNote(routine),
    sessionNote: ""
  };
}

/** Update the saved template note and the currently active copy, if linked. */
export function updateWorkoutTemplateNote(state, routineId, note) {
  if (!state || !Array.isArray(state.routines) || typeof routineId !== "string") return false;
  const routine = state.routines.find(item => item.id === routineId);
  if (!routine) return false;
  const value = String(note ?? "").trim();
  routine.notes = value;
  // Keep the legacy description alias synchronized for older readers.
  routine.description = value;
  if (state.activeWorkout?.routineId === routineId) state.activeWorkout.workoutNotes = value;
  return true;
}

/** Update the permanent note from an active session, including its template. */
export function updateActiveWorkoutTemplateNote(state, workoutId, note) {
  const active = state?.activeWorkout;
  if (!active || active.id !== workoutId) return false;
  const value = String(note ?? "").trim();
  const routine = typeof active.routineId === "string"
    ? state.routines?.find(item => item.id === active.routineId)
    : null;
  if (routine) {
    routine.notes = value;
    routine.description = value;
  }
  active.workoutNotes = value;
  return true;
}

/** Save a note against exactly one active or completed workout session ID. */
export function updateWorkoutSessionNote(state, sessionId, note) {
  if (!state || typeof sessionId !== "string" || !sessionId) return false;
  const session = state.activeWorkout?.id === sessionId
    ? state.activeWorkout
    : state.workouts?.find(workout => workout.id === sessionId);
  if (!session) return false;
  session.sessionNote = String(note ?? "").trim();
  return true;
}

export function elapsedSeconds(workout, now = Date.now()) {
  if (!workout) return 0;
  const start = new Date(workout.startedAt).getTime();
  const end = workout.pausedAt ? new Date(workout.pausedAt).getTime() : now;
  return Math.max(0, Math.floor((end - start - (workout.pausedDurationMs || 0)) / 1000));
}
export function totalCompletedSets(workout) {
  return workout?.exercises?.reduce((sum, ex) => sum + ex.sets.filter((set) => set.completed).length, 0) || 0;
}
export function totalSets(workout) { return workout?.exercises?.reduce((sum, ex) => sum + ex.sets.length, 0) || 0; }
export function trainingVolume(workout) {
  return workout?.exercises?.reduce((sum, ex) => sum + ex.sets.filter(s => s.completed).reduce((v, s) => v + (Number(s.weight)||0)*(Number(s.reps)||0), 0), 0) || 0;
}
export function completeWorkout(workout) {
  return { ...workout, status: "completed", completedAt: new Date().toISOString(), durationSeconds: elapsedSeconds(workout), completedSets: totalCompletedSets(workout), totalSets: totalSets(workout), volume: trainingVolume(workout) };
}


/**
 * Estimate one-rep max with the Epley formula: weight × (1 + reps / 30).
 * Only completed, positively loaded sets are used for this strength estimate.
 */
export function estimateOneRepMax(weight, reps) {
  const load = Number(weight);
  const repetitions = Number(reps);
  if (!Number.isFinite(load) || load <= 0 || !Number.isFinite(repetitions) || repetitions <= 0) return null;
  return load * (1 + repetitions / 30);
}

function normalizeExerciseName(name) {
  return String(name || "").normalize("NFKC").trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

/**
 * Build per-session strength history from saved workouts for one exercise.
 * A session contributes only sets the user explicitly marked complete.
 */
export function buildExercisePerformance(workouts, exerciseName) {
  const targetName = normalizeExerciseName(exerciseName);
  if (!targetName || !Array.isArray(workouts)) {
    return { sessions: [], estimatedOneRepMax: null, heaviestWeight: null, lastSession: null };
  }

  const sessions = [];
  workouts.forEach((workout, workoutIndex) => {
    if (!workout || !Array.isArray(workout.exercises)) return;
    const timestamp = new Date(workout.completedAt || workout.date || workout.startedAt || NaN).getTime();
    if (!Number.isFinite(timestamp)) return;

    const matchingExercises = workout.exercises.filter(item =>
      normalizeExerciseName(item?.name) === targetName
    );
    if (!matchingExercises.length) return;

    const completedSets = matchingExercises.flatMap(item => item.sets || [])
      .filter(set => set?.completed === true)
      .map(set => ({ weight: Number(set.weight), reps: Number(set.reps) }))
      .filter(set => Number.isFinite(set.weight) && set.weight >= 0 && Number.isFinite(set.reps) && set.reps > 0);
    if (!completedSets.length) return;

    const heaviestSet = completedSets.reduce((best, set) =>
      set.weight > best.weight || (set.weight === best.weight && set.reps > best.reps) ? set : best
    , completedSets[0]);

    sessions.push({
      id: String(workout.id || `workout-${timestamp}-${workoutIndex}`),
      timestamp,
      date: new Date(timestamp),
      heaviestSet,
      completedSets
    });
  });

  sessions.sort((a, b) => a.timestamp - b.timestamp);
  const allSets = sessions.flatMap(session => session.completedSets);
  const oneRepMaxes = allSets.map(set => estimateOneRepMax(set.weight, set.reps)).filter(Number.isFinite);
  const heaviestWeight = allSets.length ? Math.max(...allSets.map(set => set.weight)) : null;

  return {
    sessions,
    estimatedOneRepMax: oneRepMaxes.length ? Math.max(...oneRepMaxes) : null,
    heaviestWeight,
    lastSession: sessions.at(-1) || null
  };
}
