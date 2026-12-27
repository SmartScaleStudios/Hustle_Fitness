import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  METRIC_DEFINITIONS,
  TRACKING_CATEGORIES,
  calculateDerivedMetrics,
  convertMetricValue,
  createDefaultTrackingConfig,
  createTrackingConfig,
  getAvailableMetrics,
  getExerciseTrackingConfig,
  isMetricImprovement,
  isValidMetricValue,
  isValidTrackingConfig
} from "../exercise-tracking.js";
import { AppStore, STORAGE_KEY } from "../store.js";
import { createWorkout, createWorkoutExercise } from "../workouts.js";

const catalog = JSON.parse(await readFile(new URL("../data/exercises.json", import.meta.url), "utf8"));
const appSource = await readFile(new URL("../app.js", import.meta.url), "utf8");
const appHtml = await readFile(new URL("../index.html", import.meta.url), "utf8");
assert.equal(catalog.length, 887, "the complete source catalog remains present");
assert.ok(catalog.every(exercise => isValidTrackingConfig(exercise.trackingConfig)), "every source record has a valid explicit config");
assert.deepEqual(TRACKING_CATEGORIES, ["strength", "timed", "distance_time", "bodyweight", "timed_repetition"]);
for (const futureMetric of ["heart_rate", "calories", "elevation", "cadence", "power"]) {
  assert.ok(METRIC_DEFINITIONS[futureMetric], `${futureMetric} is registered for future configuration use`);
}

const find = name => catalog.find(exercise => exercise.name === name);
assert.equal(find("Plank").trackingConfig.category, "timed");
assert.equal(find("Burpees").trackingConfig.category, "timed_repetition");
assert.equal(find("Rope Jumping").trackingConfig.category, "timed_repetition");
assert.equal(find("Mountain Climbers").trackingConfig.category, "timed_repetition");
assert.equal(find("Running, Treadmill").trackingConfig.category, "distance_time");
assert.equal(find("Bicycling").trackingConfig.category, "distance_time");
assert.equal(find("Swimming, Freestyle").trackingConfig.category, "distance_time");
assert.equal(find("Bench Press - Powerlifting").trackingConfig.category, "strength");
assert.equal(find("Push-Up Wide").trackingConfig.category, "bodyweight");
assert.equal(find("Wide-Grip Rear Pull-Up").trackingConfig.category, "bodyweight");

// The same explicit configuration reaches the exercise-library UI adapter.
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => ({ ok: true, json: async () => catalog });
try {
  const { loadExerciseLibrary } = await import("../exercise-library.js?tracking-foundation-test");
  const library = await loadExerciseLibrary();
  assert.equal(library.find(exercise => exercise.name === "Plank").trackingConfig.category, "timed");
  assert.equal(library.find(exercise => exercise.name === "Running, Treadmill").trackingConfig.category, "distance_time");
} finally {
  globalThis.fetch = originalFetch;
}

// Defaults rely on structured metadata, not names; names are deliberately varied.
const metadataA = createDefaultTrackingConfig({ name: "anything", category: "strength", equipment: "body only" });
const metadataB = createDefaultTrackingConfig({ name: "a completely different label", category: "strength", equipment: "body only" });
assert.deepEqual(metadataA, metadataB);
assert.equal(metadataA.category, "bodyweight");
assert.equal(createDefaultTrackingConfig({ name: "Weighted Press", category: "strength", equipment: "barbell" }).category, "strength");
assert.equal(createDefaultTrackingConfig({ name: "A cardio movement", category: "cardio", equipment: "machine" }).category, "distance_time");
assert.equal(createDefaultTrackingConfig({ name: "Wall Sit", category: "strength", equipment: "body only", force: "static" }).category, "timed");
assert.equal(createDefaultTrackingConfig({ name: "Weighted Squats", category: "strength", equipment: "body only" }).category, "strength");
assert.equal(createDefaultTrackingConfig({ name: "Future Treadmill Run", category: "cardio", equipment: "machine" }).category, "distance_time");
assert.equal(createDefaultTrackingConfig({ name: "Future Exercise", category: "strength", equipment: "barbell" }).category, "strength");
assert.equal(createDefaultTrackingConfig({ name: "Unfamiliar Static Movement", category: "strength", equipment: "body only", instructions: ["Hold this position until the interval ends."] }).category, "timed");
const automaticPlank = createWorkoutExercise({ name: "Wall Sit", category: "strength", equipment: "body only", force: "static" });
assert.deepEqual(Object.keys(automaticPlank.sets[0].metrics), ["duration"], "timed exercises only receive their relevant recorded metric");
assert.equal(Object.hasOwn(automaticPlank.sets[0], "weight"), false, "generic timed sets do not carry irrelevant strength fields");
const automaticRun = createWorkoutExercise({ name: "Future Treadmill Run", category: "cardio", equipment: "machine" });
assert.deepEqual(Object.keys(automaticRun.sets[0].metrics), ["distance", "duration"], "distance workouts only receive distance and duration inputs");
const automaticStrength = createWorkoutExercise({ name: "Weighted Squats", category: "strength", equipment: "body only" });
assert.deepEqual([automaticStrength.sets[0].weight, automaticStrength.sets[0].reps], [0, 10], "weighted strength exercises keep legacy weight/reps data fields");

const customized = createTrackingConfig("distance_time", { defaultGraphMetric: "speed" });
assert.equal(isValidTrackingConfig(customized), true);
assert.deepEqual(getAvailableMetrics(customized), ["distance", "duration", "pace", "speed"]);
assert.equal(getExerciseTrackingConfig({ trackingConfig: customized }).defaultGraphMetric, "speed");
assert.equal(isValidTrackingConfig({ ...customized, defaultGraphMetric: "weight" }), false);

// Unit conversion uses canonical base units and preserves decimal precision.
assert.ok(Math.abs(convertMetricValue("weight", 100, "lb", "kg") - 45.359237) < 1e-6);
assert.equal(convertMetricValue("distance", 5, "km", "m"), 5000);
assert.equal(convertMetricValue("distance", 1, "mi", "km"), 1.609344);
assert.equal(convertMetricValue("duration", 2, "min", "s"), 120);
assert.equal(convertMetricValue("speed", 36, "km/h", "m/s"), 10);
assert.ok(Math.abs(convertMetricValue("pace", 8, "min/mi", "min/km") - 4.9709695379) < 1e-8);
assert.throws(() => convertMetricValue("distance", 5, "km", "lbs"), /Unsupported/);
assert.throws(() => convertMetricValue("weight", "invalid", "kg", "lb"), /finite number/);

// Running/cycling pace and speed are calculated from raw distance and duration.
const running = calculateDerivedMetrics({ entries: [{
  id: "run-1", completed: true,
  metrics: { distance: { value: 5, unit: "km" }, duration: { value: 25, unit: "min" } }
}] });
assert.equal(running.pace.value, 300, "5 km in 25 minutes is 300 seconds per kilometer");
assert.ok(Math.abs(running.speed.value - (10 / 3)) < 1e-12, "5 km in 25 minutes is 12 km/h in m/s");
assert.ok(Math.abs(convertMetricValue("speed", running.speed.value, "m/s", "km/h") - 12) < 1e-10);
const cycling = calculateDerivedMetrics({
  metrics: { distance: { value: 40, unit: "km" }, duration: { value: 1, unit: "h" } }
});
assert.ok(Math.abs(convertMetricValue("speed", cycling.speed.value, "m/s", "km/h") - 40) < 1e-10);
assert.equal(calculateDerivedMetrics({ metrics: { distance: { value: 5, unit: "km" } } }).pace, undefined,
  "pace is not fabricated when duration is missing");

// Legacy weight/repetition sets and generic metric sets share the same calculator.
const strength = calculateDerivedMetrics({ sets: [
  { weight: 60, weightUnit: "kg", reps: 10, completed: true },
  { weight: 70, weightUnit: "kg", reps: 6, completed: true },
  { weight: 100, weightUnit: "kg", reps: 1, completed: false }
] });
assert.equal(strength.total_volume.value, 1020);
assert.equal(strength.estimated_1rm.value, 84);
assert.equal(strength.total_reps.value, 16);
assert.equal(strength.best_set.value, 10);
assert.equal(strength.sets.value, 2);
const bodyweight = calculateDerivedMetrics({ entries: [
  { metrics: { reps: { value: 20, unit: "reps" } }, completed: true },
  { metrics: { reps: { value: 15, unit: "reps" } }, completed: true }
] });
assert.equal(bodyweight.total_reps.value, 35);
assert.equal(bodyweight.best_set.value, 20);
const timed = calculateDerivedMetrics({ sets: [
  { duration: 45, durationUnit: "s", completed: true },
  { duration: 1.1666666666666667, durationUnit: "min", completed: true }
] });
assert.equal(timed.total_duration.value, 115);
assert.equal(timed.longest_hold.value, 70);

assert.equal(isMetricImprovement("pace", 4.8, 5.0), true, "lower pace is an improvement");
assert.equal(isMetricImprovement("weight", 105, 100), true, "higher lifted weight is an improvement");
assert.equal(isMetricImprovement("heart_rate", 120, 130), null, "contextual metrics do not claim a universal direction");
assert.equal(isValidMetricValue("heart_rate", { value: 120, unit: "bpm" }), true);
assert.equal(isValidMetricValue("distance", { unit: "km" }), false);
assert.equal(isValidMetricValue("distance", { value: 5, unit: "lbs" }), false);

// New workout records carry config while retaining the familiar legacy strength sets.
const created = createWorkoutExercise({ name: "Bench Press", category: "strength", equipment: "barbell" }, () => "fixed-id");
assert.equal(created.trackingConfig.category, "strength");
assert.equal(created.sets.length, 3);
assert.ok(created.sets.every(set => set.weight === 0 && set.reps === 10));
const workout = createWorkout("Template", [{
  name: "Running", category: "cardio", equipment: "machine",
  trackingConfig: find("Running, Treadmill").trackingConfig
}]);
assert.equal(workout.exercises[0].trackingConfig.category, "distance_time");
assert.equal(workout.exercises[0].sets.length, 1, "distance/time exercises start with one interval entry");
assert.deepEqual(Object.keys(workout.exercises[0].sets[0].metrics), ["distance", "duration"], "distance/time entries store only configured recorded metrics");
const startedRoutine = createWorkout("Run day", [{
  name: "Running, Treadmill",
  trackingConfig: find("Running, Treadmill").trackingConfig,
  setConfigurations: [{ metrics: { distance: { value: 5000, unit: "m" }, duration: { value: 1500, unit: "s" } } }]
}]);
assert.deepEqual(startedRoutine.exercises[0].sets[0].metrics.distance, { value: 5000, unit: "m" }, "generic template metrics transfer into active workouts");
assert.match(appSource, /data-metric-field=/, "active workout inputs are generated from configured metrics");
assert.match(appSource, /data-detail-history-metric/, "exercise history exposes metric selection");
assert.match(appSource, /data-progress-metric/, "overall progress exposes metric selection");
for (const metricId of ["distance", "duration", "pace", "speed"]) assert.match(appHtml, new RegExp(`id=\\"unit-preference-${metricId}\\"`), `${metricId} has a settings control`);

// Store validation round-trips the new config/metric records and legacy workout data.
class MemoryStorage {
  constructor(initial) { this.values = new Map(initial ? [[STORAGE_KEY, initial]] : []); }
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
}
const legacyState = {
  version: 1,
  settings: { unit: "lb" },
  activeWorkout: null,
  workouts: [{ id: "legacy-session", completedAt: "2026-01-01T12:00:00.000Z", exercises: [{
    name: "Bench Press", sets: [{ id: "legacy-set", weight: 100, weightUnit: "kg", reps: 5, completed: true }]
  }] }],
  routines: [], foods: [], goals: []
};
const originalText = JSON.stringify(legacyState);
const storage = new MemoryStorage(originalText);
const store = new AppStore(storage, { channel: null, eventTarget: null, locks: null, instanceId: "tracking-test" });
assert.equal(store.state.workouts[0].exercises[0].sets[0].weight, 100, "legacy data loads without conversion or mutation");
assert.equal(store.state.settings.unitPreferences.distance, "mi", "new unit preferences receive safe defaults");
assert.equal(storage.getItem(STORAGE_KEY), originalText, "loading legacy data does not rewrite localStorage");
const saved = await store.update(state => {
  state.workouts[0].exercises[0].trackingConfig = find("Bench Press - Powerlifting").trackingConfig;
  state.workouts[0].exercises[0].entries = [{
    id: "metric-entry", completed: true,
    metrics: { reps: { value: 5, unit: "reps" }, heart_rate: { value: 120, unit: "bpm" } }
  }];
  state.routines.push({
    id: "tracking-routine", name: "Run day",
    exercises: [{
      id: "tracking-routine-exercise",
      name: "Running, Treadmill",
      sets: 1,
      reps: 1,
      weight: 0,
      weightUnit: "kg",
      trackingConfig: find("Running, Treadmill").trackingConfig,
      setConfigurations: [{ id: "legacy-set-config", metrics: { distance: { value: 5000, unit: "m" }, duration: { value: 1500, unit: "s" } } }]
    }]
  });
});
assert.equal(saved, true);
const reloaded = new AppStore(storage, { channel: null, eventTarget: null, locks: null, instanceId: "tracking-reload-test" });
assert.equal(reloaded.state.workouts[0].exercises[0].trackingConfig.category, "strength");
assert.equal(reloaded.state.workouts[0].exercises[0].entries[0].metrics.heart_rate.value, 120);
assert.equal(reloaded.state.routines[0].exercises[0].trackingConfig.category, "distance_time", "saved routine config survives a storage reload");
assert.equal(reloaded.state.routines[0].exercises[0].setConfigurations[0].metrics.distance.value, 5000, "generic routine metrics survive a storage reload");
assert.equal(reloaded.state.workouts[0].exercises[0].sets[0].weight, 100, "old historical values remain byte-value compatible");
store.close();
reloaded.close();

console.log("Adaptive exercise tracking foundation tests passed.");
