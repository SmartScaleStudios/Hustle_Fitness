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
  return {
    id: idFactory(),
    name: exercise.name,
    muscle: exercise.muscle || "General",
    expanded: true,
    sets: Array.from({ length: 3 }, () => ({
      id: idFactory(), weight: 0, weightUnit: "kg", reps: 10, completed: false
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
    exercises: exercises.map((exercise) => ({ id: createId(), name: exercise.name, muscle: exercise.muscle || "General",
      sets: Array.from({ length: exercise.sets || 3 }, () => ({ id: createId(), weight: Number(exercise.weight ?? 0), weightUnit: "kg", reps: exercise.reps ?? 10, completed: false })) })) };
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
