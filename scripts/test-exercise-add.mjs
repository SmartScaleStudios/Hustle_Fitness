import assert from "node:assert/strict";
import { appendRoutineExerciseLine, createWorkoutExercise } from "../workouts.js";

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

console.log("Exercise-add tests passed.");
