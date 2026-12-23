import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { localDateKey } from "../workouts.js";
import { AppStore, STORAGE_KEY } from "../store.js";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
assert.match(html, /type="button" id="dialog-close"/, "dialog close control must not submit the form");
assert.match(app, /#dialog-close.*addEventListener\("click"/, "close control must close the dialog directly");
assert.match(app, /function todayKey\(\) \{ return localDateKey\(\); \}/, "date-keyed entries must use the stable local date helper");

// Date keys use the local calendar fields, not locale-dependent strings or UTC conversion.
const localDate = new Date(2026, 0, 5, 23, 45, 0);
assert.equal(localDateKey(localDate), "2026-01-05");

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
const validWorkout = {
  id: "workout-good", name: "Valid workout", exercises: [
    { id: "exercise-1", name: "Squat", sets: [{ id: "set-1", weight: 80, reps: 8, completed: false }] }
  ]
};
const storage = new MemoryStorage(JSON.stringify({ version: 1, workouts: [validWorkout, malformedWorkout], routines: [], foods: [], goals: [], activeWorkout: null }));
const store = new AppStore(storage, { channel: null, eventTarget: null, locks: null });
assert.equal(store.state.workouts.length, 1, "valid workout remains available");
assert.equal(store.state.workouts[0].id, "workout-good");
assert.equal(store.state.quarantinedRecords.length, 1, "malformed workout is quarantined individually");
assert.deepEqual(store.state.quarantinedRecords[0].record, malformedWorkout, "original malformed record is preserved for recovery");
store.close();

console.log("Batch 2 regression tests passed.");
