import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  METRIC_DEFINITIONS,
  calculateDerivedMetrics,
  convertMetricValue,
  createTrackingConfig,
  getInputMetrics,
  isValidTrackingConfig
} from "../exercise-tracking.js";
import {
  buildExerciseMetricHistory,
  DEFAULT_UNIT_PREFERENCES,
  getMetricUnit,
  getUnitPreferences,
  formatMetricValue
} from "../exercise-analytics.js";
import { createWorkout, createWorkoutExercise } from "../workouts.js";
import { AppStore, STORAGE_KEY } from "../store.js";

const approx = (actual, expected, tolerance = 1e-6) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} was not within ${tolerance} of ${expected}`);
const catalog = JSON.parse(await readFile(new URL("../data/exercises.json", import.meta.url), "utf8"));

// Unit conversions use stable canonical units and preserve precision.
approx(convertMetricValue("distance", 5, "km", "mi"), 3.1068559612, 1e-8);
approx(convertMetricValue("duration", 30, "min", "s"), 1800);
approx(convertMetricValue("pace", 6, "min/km", "min/mi"), 9.656064);
approx(convertMetricValue("speed", 16.09344, "km/h", "mph"), 10);
approx(convertMetricValue("weight", 100, "lb", "kg"), 45.359237);

const imperial = getUnitPreferences({ unit: "lb", unitPreferences: { distance: "mi", pace: "min/mi", speed: "mph" } });
const metric = getUnitPreferences({ unit: "kg", unitPreferences: { distance: "km", pace: "min/km", speed: "km/h" } });
assert.equal(getMetricUnit("estimated_1rm", imperial), "lb");
assert.equal(getMetricUnit("total_volume", imperial), "lb·reps");
assert.equal(getMetricUnit("total_duration", metric), "min");
assert.equal(getMetricUnit("speed", metric), "km/h");
assert.equal(getMetricUnit("distance", DEFAULT_UNIT_PREFERENCES), "mi");
assert.equal(formatMetricValue(4.999, "pace", "min/km"), "5:00 min/km", "Pace formatting must carry rounded 60 seconds into the next minute.");

// Running distance/time sessions derive pace and speed and display in the user's units.
const runningConfig = createTrackingConfig("distance_time");
assert.equal(isValidTrackingConfig(runningConfig), true);
const strengthWithOptionalVitals = createTrackingConfig("strength", {
  optionalMetrics: ["heart_rate", "calories", "total_volume", "estimated_1rm"]
});
assert.deepEqual(getInputMetrics(strengthWithOptionalVitals), ["weight", "reps", "heart_rate", "calories"]);
assert.equal(getInputMetrics(runningConfig).includes("pace"), false, "Calculated pace must not be a manual input.");
const vitalsConfig = createTrackingConfig("strength", {
  primaryMetrics: ["weight", "reps", "heart_rate"],
  optionalMetrics: ["calories", "total_volume"],
  requiredMetrics: ["weight", "reps"],
  defaultGraphMetric: "weight"
});
const vitalsExercise = createWorkoutExercise({ id: "custom-vitals", name: "Loaded carry", trackingConfig: vitalsConfig });
assert.equal(vitalsExercise.sets[0].metrics.heart_rate.unit, "bpm");
const run = {
  id: "run-1", name: "Treadmill", completedAt: "2026-01-02T12:00:00.000Z",
  exercises: [{
    exerciseId: "running-treadmill", name: "Running, Treadmill", trackingConfig: runningConfig,
    sets: [{ id: "run-entry", completed: true, metrics: {
      distance: { value: 5000, unit: "m", source: "recorded" },
      duration: { value: 1800, unit: "s", source: "recorded" }
    } }]
  }]
};
const runSnapshot = JSON.stringify(run);
const runHistory = buildExerciseMetricHistory([run], { id: "running-treadmill", name: "Running, Treadmill", trackingConfig: runningConfig }, metric);
assert.equal(runHistory.sessions.length, 1);
approx(runHistory.sessions[0].values.pace, 360);
approx(runHistory.sessions[0].values.speed, 5000 / 1800);
approx(runHistory.sessions[0].displayValues.distance.value, 5);
approx(runHistory.sessions[0].displayValues.pace.value, 6);
approx(runHistory.sessions[0].displayValues.speed.value, 10);
assert.equal(JSON.stringify(run), runSnapshot, "Analytics must not mutate stored workout records.");

// Pace/speed must not be derived from incomplete distance/time intervals.
const incompleteIntervals = calculateDerivedMetrics({ sets: [
  { completed: true, metrics: { distance: { value: 1000, unit: "m" }, duration: { value: 300, unit: "s" } } },
  { completed: true, metrics: { distance: { value: 500, unit: "m" } } }
] });
assert.equal(incompleteIntervals.pace, undefined, "Pace must be withheld when any completed interval lacks duration.");
assert.equal(incompleteIntervals.speed, undefined, "Speed must be withheld when any completed interval lacks duration.");
const mismatchedIntervals = calculateDerivedMetrics({ sets: [
  { completed: true, metrics: { distance: { value: 1000, unit: "m" } } },
  { completed: true, metrics: { duration: { value: 300, unit: "s" } } }
] });
assert.equal(mismatchedIntervals.pace, undefined, "Distance from one interval must not be paired with another interval's duration.");
assert.equal(mismatchedIntervals.speed, undefined, "Mismatched source metrics must not produce average speed.");

// Strength history reads legacy weight/repetition records and derives volume and Epley 1RM.
const strengthConfig = createTrackingConfig("strength");
// Explicit exercise IDs take precedence over same-name legacy/forked exercises.
const sameNameHistory = buildExerciseMetricHistory([
  { id: "variant-session", completedAt: "2026-01-06T12:00:00.000Z", exercises: [
    { exerciseId: "bench-variant-b", name: "Bench Press", sets: [{ completed: true, weight: 250, weightUnit: "lb", reps: 1 }] },
    { exerciseId: "bench-press", name: "Bench Press", sets: [{ completed: true, weight: 100, weightUnit: "lb", reps: 8 }] }
  ] }
], { id: "bench-press", name: "Bench Press", trackingConfig: strengthConfig }, imperial);
assert.equal(sameNameHistory.sessions.length, 1);
approx(sameNameHistory.sessions[0].values.weight, 100 / 2.2046226218);
assert.equal(sameNameHistory.sessions[0].entries.length, 1, "Same-name exercise variants must not be merged when explicit IDs differ.");
const bench = {
  id: "bench-1", name: "Push day", completedAt: "2026-01-03T12:00:00.000Z",
  exercises: [{ id: "bench-ex", exerciseId: "bench-press", name: "Bench Press", trackingConfig: strengthConfig, sets: [
    { id: "b1", completed: true, weight: 100, weightUnit: "lb", reps: 10 },
    { id: "b2", completed: true, weight: 110, weightUnit: "lb", reps: 8 }
  ] }]
};
const benchHistory = buildExerciseMetricHistory([bench], { id: "bench-press", name: "Bench Press", trackingConfig: strengthConfig }, imperial);
approx(benchHistory.sessions[0].values.total_volume, (100 * 10 + 110 * 8) / 2.2046226218);
approx(benchHistory.sessions[0].displayValues.total_volume.value, 1880);
approx(benchHistory.sessions[0].displayValues.estimated_1rm.value, 110 * (1 + 8 / 30));
approx(benchHistory.sessions[0].values.weight, 100 / 2.2046226218 === 0 ? 0 : 110 / 2.2046226218);


// Configurable optional manual metrics remain editable and queryable without category-specific UI branches.
const vitalsHistory = buildExerciseMetricHistory([{
  id: "vitals-1", completedAt: "2026-01-05T12:00:00.000Z",
  exercises: [{ exerciseId: "custom-vitals", name: "Loaded carry", trackingConfig: vitalsConfig, sets: [
    { completed: true, metrics: { weight: { value: 20, unit: "kg" }, reps: { value: 10, unit: "reps" }, heart_rate: { value: 120, unit: "bpm" }, calories: { value: 80, unit: "kcal" } } },
    { completed: true, metrics: { weight: { value: 20, unit: "kg" }, reps: { value: 10, unit: "reps" }, heart_rate: { value: 140, unit: "bpm" }, calories: { value: 90, unit: "kcal" } } }
  ] }]
}], { id: "custom-vitals", name: "Loaded carry", trackingConfig: vitalsConfig }, metric);
assert.equal(vitalsHistory.sessions[0].values.heart_rate, 130);
assert.equal(vitalsHistory.sessions[0].values.calories, 170);

// Legacy cardio records remain visible to history even though old weight/reps values cannot be charted as distance/time.
const legacyCardio = buildExerciseMetricHistory([{
  id: "legacy-run", completedAt: "2025-10-01T12:00:00.000Z",
  exercises: [{ name: "Running, Treadmill", sets: [{ id: "legacy-run-set", weight: 0, weightUnit: "kg", reps: 10, completed: true }] }]
}], { id: "running-treadmill", name: "Running, Treadmill", trackingConfig: runningConfig }, metric);
assert.equal(legacyCardio.sessions.length, 1);
assert.equal(legacyCardio.sessions[0].values.distance, undefined);
assert.equal(legacyCardio.sessions[0].entries[0].reps, 10);

// Timed and repetition categories aggregate multiple completed sets accurately.
const plankConfig = createTrackingConfig("timed");
const plankDerived = calculateDerivedMetrics({ sets: [
  { completed: true, metrics: { duration: { value: 60, unit: "s" } } },
  { completed: true, metrics: { duration: { value: 45, unit: "s" } } }
] });
assert.equal(plankDerived.total_duration.value, 105);
assert.equal(plankDerived.longest_hold.value, 60);
const plankHistory = buildExerciseMetricHistory([{
  id: "plank-1", completedAt: "2026-01-04T12:00:00.000Z",
  exercises: [{ exerciseId: "plank", name: "Plank", trackingConfig: plankConfig, sets: [
    { completed: true, metrics: { duration: { value: 60, unit: "s" } } },
    { completed: true, metrics: { duration: { value: 45, unit: "s" } } }
  ] }]
}], { id: "plank", name: "Plank", trackingConfig: plankConfig }, metric);
assert.equal(plankHistory.sessions[0].values.duration, 105);
assert.equal(plankHistory.sessions[0].values.longest_hold, 60);

const bodyweightConfig = createTrackingConfig("bodyweight");
const pushups = calculateDerivedMetrics({ sets: [
  { completed: true, metrics: { reps: { value: 15, unit: "reps" } } },
  { completed: true, metrics: { reps: { value: 20, unit: "reps" } } }
] });
assert.equal(pushups.total_reps.value, 35);
assert.equal(pushups.best_set.value, 20);

// Starting a saved distance/time template retains exercise identity, config, entries and canonical metrics.
const templateWorkout = createWorkout("Cardio intervals", [{
  exerciseId: "running-treadmill", name: "Running, Treadmill", trackingConfig: runningConfig,
  setConfigurations: [
    { id: "interval-1", metrics: { distance: { value: 1000, unit: "m", source: "recorded" }, duration: { value: 360, unit: "s", source: "recorded" } } },
    { id: "interval-2", metrics: { distance: { value: 500, unit: "m", source: "recorded" }, duration: { value: 180, unit: "s", source: "recorded" } } }
  ]
}]);
assert.equal(templateWorkout.exercises[0].exerciseId, "running-treadmill");
assert.equal(templateWorkout.exercises[0].trackingConfig.category, "distance_time");
assert.equal(templateWorkout.exercises[0].sets.length, 2);
assert.equal(templateWorkout.exercises[0].sets[1].metrics.distance.value, 500);
// Older templates that used three generic set rows retain all rows when their
// new catalog tracking configuration is interval-based.
const legacyCardioTemplate = createWorkout("Legacy cardio template", [{
  name: "Old treadmill plan", sets: 3, reps: 10, weight: 0,
  trackingConfig: runningConfig
}]);
assert.equal(legacyCardioTemplate.exercises[0].sets.length, 3);
const vitalsWorkout = createWorkout("Vitals workout", [{ id: "custom-vitals", name: "Loaded carry", trackingConfig: vitalsConfig }]);
assert.equal(vitalsWorkout.exercises[0].sets[0].metrics.heart_rate.unit, "bpm");


// The original requested exercise examples retain the expected flexible category configuration.
const exampleExercises = [
  ["Barbell Bench Press", "strength", ["weight", "reps"]],
  ["Barbell Squat", "strength", ["weight", "reps"]],
  ["Barbell Deadlift", "strength", ["weight", "reps"]],
  ["Plank", "timed", ["duration"]],
  ["Running, Treadmill", "distance_time", ["distance", "duration"]],
  ["Bicycling", "distance_time", ["distance", "duration"]],
  ["Swimming, Freestyle", "distance_time", ["distance", "duration"]],
  ["Push-Ups - Close Triceps Position", "bodyweight", ["reps"]],
  ["Wide-Grip Rear Pull-Up", "bodyweight", ["reps"]],
  ["Rope Jumping", "timed_repetition", ["reps", "duration"]]
];
for (const [name, expectedCategory, expectedMetrics] of exampleExercises) {
  const exercise = catalog.find(item => item.name === name && item.recordStatus !== "retired_redundant");
  assert.ok(exercise, `Expected catalog exercise ${name} to exist`);
  assert.equal(exercise.trackingConfig.category, expectedCategory, `${name} should use ${expectedCategory}`);
  assert.deepEqual(getInputMetrics(exercise.trackingConfig), expectedMetrics, `${name} should render its configured recorded metrics`);
  const workoutExercise = createWorkoutExercise(exercise);
  assert.equal(workoutExercise.trackingConfig.category, expectedCategory);
  assert.ok(workoutExercise.sets.length >= 1);
  for (const metricId of expectedMetrics) assert.ok(Object.hasOwn(workoutExercise.sets[0].metrics, metricId), `${name} should initialize ${metricId}`);
}

// App wiring checks keep the reusable model connected to logging, history and editable configuration.
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const build = await readFile(new URL("../scripts/build.mjs", import.meta.url), "utf8");
const serviceWorker = await readFile(new URL("../service-worker.js", import.meta.url), "utf8");
assert.match(app, /getInputMetrics\(config\)/);
assert.match(app, /data-metric-field=/);
assert.match(app, /buildExerciseMetricHistory\(/);
assert.match(app, /onSelect: id => renderExercisePerformanceChart\(screen, screen\.dataset\.historyPeriod \|\| period, id, true\)/, "Exercise graph points must select the matching history session.");
assert.match(app, /selectedDetails: session => \[\s*\{ label: "SESSION DATE"/, "Exercise graph must show the selected session's exact date and metric value.");
assert.match(build, /"exercise-analytics\.js"/);
assert.match(serviceWorker, /"\.\/exercise-analytics\.js"/);
assert.match(app, /data-history-metric-field=/);
assert.match(app, /data-config-role=/);
assert.match(app, /requiredMetrics\.includes\(metricField\)/, "Required exercise metrics cannot be cleared in active or historical records.");
assert.match(app, /delete set\.metrics\[metricField\]/, "Optional active metrics can be cleared safely.");
assert.match(app, /exerciseTrackingConfigs/);
assert.match(app, /exerciseMetricSelections/);
assert.match(app, /data-history-period="1w"/);
assert.match(app, /data-add-exercise-metric=/, "Active workout logging must allow adding optional recorded metrics.");
assert.match(app, /data-builder-add-metric=/, "Saved workout templates must allow adding optional recorded metrics.");
assert.match(app, /exercise\.sets\.length >= 30/, "Active interval/set creation must enforce the entry safety limit.");
assert.match(app, /refreshExerciseDetailsHistory\(\)/, "Historical edits/deletions must refresh the currently open exercise analytics.");
assert.match(app, /if \(currentRoute === "progress"\) renderProgress\(\)/, "Historical metric edits must refresh Progress analytics too.");
assert.match(app, /\.\.\.priorRoutine/, "Editing a saved template must preserve unrecognized legacy metadata.");
for (const id of ["unit-system-setting", "distance-unit-setting", "duration-unit-setting", "pace-unit-setting", "speed-unit-setting", "elevation-unit-setting"]) {
  assert.ok(html.includes(`id="${id}"`), `Missing unit preference control ${id}`);
}
assert.ok(Object.hasOwn(METRIC_DEFINITIONS, "heart_rate") && Object.hasOwn(METRIC_DEFINITIONS, "power"), "Metric registry should remain extensible.");


// Loading an older localStorage document must not rewrite or discard existing workouts/templates.
const oldWorkout = {
  id: "legacy-workout", name: "Old push day", completedAt: "2025-11-01T10:00:00.000Z",
  exercises: [{ name: "Bench Press", sets: [{ id: "old-set", weight: 100, reps: 8, completed: true }] }]
};
const oldRoutine = { id: "legacy-template", name: "Old template", exercises: [{ name: "Bench Press", sets: 3, reps: 8, weight: 100 }] };
const oldDocument = { version: 1, settings: { unit: "lb" }, workouts: [oldWorkout], routines: [oldRoutine], foods: [], goals: [] };
const oldRaw = JSON.stringify(oldDocument);
const memoryStorage = new Map([[STORAGE_KEY, oldRaw]]);
const storage = {
  getItem(key) { return memoryStorage.has(key) ? memoryStorage.get(key) : null; },
  setItem(key, value) { memoryStorage.set(key, String(value)); }
};
const compatibleStore = new AppStore(storage, { channel: null, eventTarget: null, locks: null, instanceId: "analytics-compat-test" });
assert.equal(storage.getItem(STORAGE_KEY), oldRaw, "Loading must not rewrite legacy localStorage data.");
assert.deepEqual(compatibleStore.state.workouts, [oldWorkout]);
assert.deepEqual(compatibleStore.state.routines, [oldRoutine]);
assert.equal(compatibleStore.state.settings.unitPreferences.distance, "mi");
assert.equal(await compatibleStore.update(state => { state.settings.unitPreferences.distance = "km"; }), true);
const reloadedStore = new AppStore(storage, { channel: null, eventTarget: null, locks: null, instanceId: "analytics-compat-reload" });
assert.deepEqual(reloadedStore.state.workouts, [oldWorkout]);
assert.deepEqual(reloadedStore.state.routines, [oldRoutine]);
assert.equal(reloadedStore.state.settings.unitPreferences.distance, "km");

console.log("Adaptive exercise analytics, calculation, unit conversion, template compatibility, legacy storage preservation and UI wiring tests passed.");
