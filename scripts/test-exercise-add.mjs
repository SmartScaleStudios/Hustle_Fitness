import assert from "node:assert/strict";
import { appendRoutineExerciseLine, createWorkoutExercise, createWorkout } from "../workouts.js";

// Routine-builder selections must be separate parseable lines, not literal \\n text.
const first = "Bench Press | Chest | 3 | 10 | 0";
const second = "Lat Pulldown | Back | 3 | 10 | 0";
assert.equal(appendRoutineExerciseLine("", first), first);
assert.equal(appendRoutineExerciseLine(first, second), `${first}\n${second}`);
assert.deepEqual(appendRoutineExerciseLine(first, second).split("\n"), [first, second]);
assert.throws(() => appendRoutineExerciseLine(first, "  "), /required/);

// The active-workout path creates one exercise with three independently identified sets.
let nextId = 0;
const exercise = createWorkoutExercise({ name: "Bench Press", muscle: "Chest" }, () => `test-${++nextId}`);
assert.equal(exercise.name, "Bench Press");
assert.equal(exercise.muscle, "Chest");
assert.equal(exercise.sets.length, 3);
assert.equal(new Set([exercise.id, ...exercise.sets.map(set => set.id)]).size, 4);
assert.ok(exercise.sets.every(set => set.weight === 0 && set.weightUnit === "kg" && set.reps === 10 && set.completed === false));

// Saved routines can supply independent set configurations without falling back to shared defaults.
const configuredWorkout = createWorkout("Custom strength", [{
  name: "Bench Press",
  muscle: "Chest",
  setConfigurations: [
    { reps: 12, weight: 43.0912, weightUnit: "kg" },
    { reps: 10, weight: 52.1631, weightUnit: "kg" },
    { reps: 8, weight: 61.2349, weightUnit: "kg" },
    { reps: 6, weight: 65.7709, weightUnit: "kg" }
  ]
}]);
assert.deepEqual(configuredWorkout.exercises[0].sets.map(set => set.reps), [12, 10, 8, 6]);
assert.deepEqual(configuredWorkout.exercises[0].sets.map(set => set.weight), [43.0912, 52.1631, 61.2349, 65.7709]);
assert.ok(configuredWorkout.exercises[0].sets.every(set => set.weightUnit === "kg" && set.completed === false));

console.log("Exercise-add tests passed.");
