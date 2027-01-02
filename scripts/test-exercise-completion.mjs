import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { toggleSetCompletion } from "../workouts.js";
import { AppStore } from "../store.js";

const appSource = await readFile(new URL("../app.js", import.meta.url), "utf8");

const metricCombinations = [
  { weight: 0, weightUnit: "kg", reps: 0 },
  { metrics: { distance: { value: 0, unit: "m" }, duration: { value: 0, unit: "s" } } },
  { metrics: { weight: { value: 55, unit: "kg" }, duration: { value: 0, unit: "s" } } },
  { metrics: { reps: { value: 8, unit: "reps" }, duration: { value: 45, unit: "s" } } },
  { metrics: { distance: { value: 1200, unit: "m" }, duration: { value: 0, unit: "s" }, heart_rate: { value: 0, unit: "bpm" } } },
  { metrics: { distance: { value: 500, unit: "m" } } },
  { metrics: {} }
];

for (const [index, recordedMetrics] of metricCombinations.entries()) {
  const set = { id: `set-${index}`, completed: false, ...structuredClone(recordedMetrics) };
  const metricsBefore = structuredClone(recordedMetrics);

  assert.equal(toggleSetCompletion(set), true, `entry ${index} can be completed with optional or zero-valued metrics`);
  assert.equal(set.completed, true);
  assert.deepEqual(Object.fromEntries(Object.entries(set).filter(([key]) => key !== "completed")), { id: `set-${index}`, ...metricsBefore }, "completion must not modify recorded input data");

  assert.equal(toggleSetCompletion(set), false, `entry ${index} can be marked incomplete again`);
  assert.deepEqual(Object.fromEntries(Object.entries(set).filter(([key]) => key !== "completed")), { id: `set-${index}`, ...metricsBefore }, "toggling back must preserve recorded input data");
}

const emptySet = { id: "all-empty", completed: false };
assert.equal(toggleSetCompletion(emptySet), true, "an entry with every metric empty can be marked complete");
assert.equal(toggleSetCompletion({ id: "empty-object" }), true, "a set without a completed property can be completed");
assert.throws(() => toggleSetCompletion(null), TypeError, "invalid set references fail clearly");

// The active workout store must persist the completion flag and partial metrics
// together, then restore the same values on reload without normalizing them.
const savedValues = new Map();
const storage = {
  getItem(key) { return savedValues.has(key) ? savedValues.get(key) : null; },
  setItem(key, value) { savedValues.set(key, String(value)); }
};
const storeOptions = { channel: null, eventTarget: null, locks: null, instanceId: "optional-exercise-completion-test" };
const store = new AppStore(storage, storeOptions);
const persistedEntry = {
  id: "partial-distance-entry",
  completed: false,
  metrics: { distance: { value: 750, unit: "m" }, duration: { value: 0, unit: "s" } }
};
assert.equal(await store.update(state => {
  state.activeWorkout = { id: "active-session", exercises: [{ id: "run", name: "Running", sets: [persistedEntry] }] };
  toggleSetCompletion(state.activeWorkout.exercises[0].sets[0]);
}), true, "completion and partial values must save successfully");
const reloaded = new AppStore(storage, { ...storeOptions, instanceId: "optional-exercise-completion-reload-test" });
const restoredEntry = reloaded.state.activeWorkout.exercises[0].sets[0];
assert.equal(restoredEntry.completed, true);
assert.deepEqual(restoredEntry.metrics, persistedEntry.metrics, "partial metric values including zero must survive a storage reload");
store.close();
reloaded.close();

const toggleBranch = appSource.match(/if\(kind===\"toggle-set\"\)\{([\s\S]*?)\}\n  if\(kind===\"remove-exercise\"/);
assert.ok(toggleBranch, "the active-workout click handler must retain a toggle-set action");
assert.match(toggleBranch[1], /toggleSetCompletion\(set\)/, "the checkbox handler must use the metric-independent completion transition");
assert.doesNotMatch(toggleBranch[1], /requiredMetrics|metricFromSet|<=0|Enter the required/, "the checkbox handler must not gate completion on metric validation");

console.log("Exercise completion tests passed (optional, empty, zero, partial, and mixed metric entries).");
