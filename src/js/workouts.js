/**
 * Workout domain operations.
 * Keep calculations and data transitions here rather than inside DOM handlers.
 */
const makeId = () => globalThis.crypto?.randomUUID?.() || `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
export const starterExercises = [
  { name: "Bench Press", muscle: "Chest", sets: 3, weight: 95, reps: 10 },
  { name: "Lat Pulldown", muscle: "Back", sets: 3, weight: 80, reps: 10 },
  { name: "Goblet Squat", muscle: "Legs", sets: 3, weight: 35, reps: 12 }
];
export function createWorkout(name = "Freestyle workout", exercises = []) {
  const now = new Date().toISOString();
  return { id: makeId(), name, startedAt: now, pausedAt: null, pausedDurationMs: 0, status: "active",
    exercises: exercises.map((exercise) => ({ id: makeId(), name: exercise.name, muscle: exercise.muscle || "General",
      sets: Array.from({ length: exercise.sets || 3 }, () => ({ id: makeId(), weight: exercise.weight ?? 0, reps: exercise.reps ?? 10, completed: false })) })) };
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
