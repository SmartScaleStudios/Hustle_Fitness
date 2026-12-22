import assert from "node:assert/strict";
import { buildExercisePerformance, estimateOneRepMax } from "../workouts.js";

const workouts = [
  {
    id: "workout-1",
    completedAt: "2026-01-10T10:00:00.000Z",
    exercises: [{ name: "Bench Press", sets: [
      { weight: 100, reps: 10, completed: true },
      { weight: 140, reps: 5, completed: false },
      { weight: 90, reps: 8, completed: true }
    ] }]
  },
  {
    id: "workout-2",
    completedAt: "2026-02-10T10:00:00.000Z",
    exercises: [{ name: " bench   press ", sets: [
      { weight: 120, reps: 8, completed: true },
      { weight: 125, reps: 4, completed: true }
    ] }]
  },
  {
    id: "workout-3",
    completedAt: "2026-03-10T10:00:00.000Z",
    exercises: [{ name: "Squat", sets: [{ weight: 200, reps: 5, completed: true }] }]
  },
  {
    id: "workout-4",
    completedAt: "2026-04-10T10:00:00.000Z",
    exercises: [{ name: "Bench Press", sets: [{ weight: 145, reps: 6, completed: false }] }]
  }
];

const history = buildExercisePerformance(workouts, "Bench Press");
assert.equal(history.sessions.length, 2, "only matching sessions with completed sets are included");
assert.equal(history.heaviestWeight, 125, "heaviest weight ignores uncompleted sets");
assert.equal(history.lastSession.id, "workout-2", "the latest matching session is selected");
assert.deepEqual(history.lastSession.heaviestSet, { weight: 125, reps: 4 });
assert.equal(history.estimatedOneRepMax, 152, "Epley estimate uses the strongest completed-set estimate");
assert.equal(estimateOneRepMax(100, 10), 100 * (1 + 10 / 30));
assert.equal(estimateOneRepMax(0, 10), null, "zero-load sets cannot produce a loaded 1RM estimate");

const emptyHistory = buildExercisePerformance([], "Bench Press");
assert.deepEqual(emptyHistory, {
  sessions: [],
  estimatedOneRepMax: null,
  heaviestWeight: null,
  lastSession: null
});

console.log("Exercise performance history tests passed.");
