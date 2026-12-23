import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { localDateKey, parseLocaleDateKey } from "../workouts.js";
import { AppStore, STORAGE_KEY } from "../store.js";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
assert.match(html, /type="button" id="dialog-close"/, "dialog close control must not submit the form");
assert.match(app, /#dialog-close.*addEventListener\("click"/, "close control must close the dialog directly");
assert.match(app, /function todayKey\(\) \{ return localDateKey\(\); \}/, "date-keyed entries must use the stable local date helper");

// Date keys use the local calendar fields, not locale-dependent strings or UTC conversion.
const localDate = new Date(2026, 0, 5, 23, 45, 0);
assert.equal(localDateKey(localDate), "2026-01-05");
assert.equal(parseLocaleDateKey("12/23/2026", "en-US"), "2026-12-23");
assert.equal(parseLocaleDateKey("23/12/2026", "en-GB"), "2026-12-23");
assert.equal(parseLocaleDateKey("2026-02-30", "en-US"), null, "invalid legacy dates are not normalized to a different day");
assert.equal(parseLocaleDateKey("unrecognized date", "en-US"), null, "unparseable legacy dates remain available for recovery");

class MemoryStorage {
  constructor(value) { this.value = value; }
  getItem(key) { return key === STORAGE_KEY ? this.value : null; }
  setItem(key, value) { if (key === STORAGE_KEY) this.value = String(value); }
}
const malformedWorkout = {
  id: "workout-bad", name: "Damaged workout", exercises: [
    { id: "exercise-good", name: "Bench Press", sets: [{ id: "set-good", weight: 100, reps: 5, completed: true }] },
    { id: "exercise-bad", name: "Broken row", sets: "not-an-array" }
  ]
};
const malformedRoutine = { id: "routine-bad", name: "Damaged routine", exercises: "not-an-array" };
const malformedActiveWorkout = { id: "active-bad", name: "Broken active session", exercises: null };
const validWorkout = {
  id: "workout-good", name: "Valid workout", exercises: [
    { id: "exercise-1", name: "Squat", sets: [{ id: "set-1", weight: 80, reps: 8, completed: false }] }
  ]
};
const storage = new MemoryStorage(JSON.stringify({ version: 1, workouts: [validWorkout, malformedWorkout, { id: "missing-exercises" }], routines: [malformedRoutine], foods: [null], goals: [], activeWorkout: malformedActiveWorkout }));
const store = new AppStore(storage, { channel: null, eventTarget: null, locks: null });
assert.equal(store.state.workouts.length, 1, "valid workout remains available");
assert.equal(store.state.workouts[0].id, "workout-good");
assert.equal(store.state.quarantinedRecords.length, 5, "malformed nested and top-level records are quarantined individually");
assert.deepEqual(store.state.quarantinedRecords[0].record, malformedWorkout, "original malformed record is preserved for recovery");
assert.equal(store.state.activeWorkout, null, "a malformed active workout cannot reach the workout renderer");
assert.equal(store.state.routines.length, 0, "malformed routines cannot reach routine rendering");
assert.equal(store.state.foods.length, 0, "non-object food records are isolated");
assert.equal(store.state.quarantinedRecords.some(item => item.collection === "activeWorkout"), true);
assert.equal(store.state.quarantinedRecords.some(item => item.collection === "routines"), true);
assert.equal(store.state.quarantinedRecords.some(item => item.collection === "workouts" && item.record.id === "missing-exercises"), true);
store.close();

console.log("Batch 2 regression tests passed.");
