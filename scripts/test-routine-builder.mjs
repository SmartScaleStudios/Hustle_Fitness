import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { AppStore } from "../store.js";
import { createWorkout, hasLegacySetValues } from "../workouts.js";

const read = name => readFile(new URL(`../${name}`, import.meta.url), "utf8");
const [app, html, css, historyChart] = await Promise.all([read("app.js"), read("index.html"), read("styles.css"), read("history-line-chart.js")]);

// Dedicated creation page has only the requested workout-level fields and no focus selector.
assert.match(html, /id="view-routine-builder"/);
assert.match(html, /id="routine-builder-name"[^>]*required/);
assert.match(html, /id="routine-builder-notes"[^>]*rows="3"/);
assert.match(html, /data-action="builder-add-exercise"/);
assert.match(html, /data-action="builder-save"/);
assert.doesNotMatch(app, /label:"Workout focus"/i);
assert.doesNotMatch(app, /routine-exercise-editor/);

// The builder exposes per-set editing, set management, exercise removal, and reordering.
for (const marker of ["data-builder-field", "builder-add-set", "builder-remove-set", "builder-remove-exercise", "builder-move-exercise", "setConfigurations"]) {
  assert.ok(app.includes(marker), `Expected builder behavior: ${marker}`);
}
assert.match(css, /\.routine-builder-footer\{position:sticky/);
assert.match(css, /@media\(max-width:650px\)/);

// Store round-trip validates and retains the new per-set routine records and optional notes.
const memory = new Map();
const storage = {
  getItem(key) { return memory.has(key) ? memory.get(key) : null; },
  setItem(key, value) { memory.set(key, String(value)); }
};
const options = { channel: null, eventTarget: null, locks: null, instanceId: "routine-builder-test" };
const store = new AppStore(storage, options);
const routine = {
  id: "routine-test",
  name: "Upper body",
  notes: "Pause for two seconds on each rep.",
  description: "Pause for two seconds on each rep.",
  exercises: [{
    id: "exercise-test",
    name: "Bench Press",
    muscle: "Chest",
    sets: 3,
    reps: 12,
    weight: 43.0912,
    weightUnit: "kg",
    setConfigurations: [
      { id: "set-1", reps: 12, weight: 43.0912, weightUnit: "kg" },
      { id: "set-2", reps: 10, weight: 52.1631, weightUnit: "kg" },
      { id: "set-3", reps: 8, weight: 61.2349, weightUnit: "kg" }
    ]
  }]
};
const legacyRoutine = {
  id: "legacy-routine",
  name: "Legacy push day",
  category: "Push",
  description: "An older routine that used one shared set target.",
  exercises: [{ name: "Incline Press", muscle: "Chest", sets: 2, reps: 8, weight: 40, weightUnit: "kg" }]
};
assert.equal(await store.update(state => state.routines.push(routine, legacyRoutine)), true);
const reloaded = new AppStore(storage, options);
assert.equal(reloaded.state.routines.length, 2);
assert.equal(reloaded.state.routines[0].notes, routine.notes);
assert.deepEqual(reloaded.state.routines[0].exercises[0].setConfigurations.map(set => [set.reps, set.weight]), [
  [12, 43.0912], [10, 52.1631], [8, 61.2349]
]);

// Saved templates store `sets` as a numeric planned-set count. Starting one must
// not treat that number as an array (the previous implementation threw on .some()).
assert.equal(hasLegacySetValues(reloaded.state.routines[0].exercises[0]), true);
assert.equal(hasLegacySetValues(reloaded.state.routines[1].exercises[0]), true);
assert.equal(hasLegacySetValues({ name: "Running", sets: 1, trackingConfig: { category: "distance_time" }, setConfigurations: [{ id: "run-set", metrics: { distance: { value: 500, unit: "m" }, duration: { value: 120, unit: "s" } } }] }), false);
assert.equal(hasLegacySetValues({ name: "Plank", sets: 3, trackingConfig: { category: "timed" }, setConfigurations: [{ id: "hold", metrics: { duration: { value: 60, unit: "s" } } }] }), false);

// Starting the saved routine creates active workout sets with the same individual targets.
const started = createWorkout(routine.name, reloaded.state.routines[0].exercises);
assert.deepEqual(started.exercises[0].sets.map(set => [set.reps, set.weight]), [
  [12, 43.0912], [10, 52.1631], [8, 61.2349]
]);
const legacyStarted = createWorkout(legacyRoutine.name, reloaded.state.routines[1].exercises);
assert.deepEqual(legacyStarted.exercises[0].sets.map(set => [set.reps, set.weight]), [[8, 40], [8, 40]]);

// Both chart screens use one renderer so point selection and focus behavior cannot drift.
assert.match(app, /renderHistoryLineChart\(target/);
assert.match(historyChart, /point\.addEventListener\("click"/);
assert.match(historyChart, /point\.addEventListener\("keydown"/);

console.log("Custom workout builder tests passed.");
