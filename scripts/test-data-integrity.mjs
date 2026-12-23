import assert from "node:assert/strict";
import { AppStore, STORAGE_KEY, RECOVERY_KEY, STORAGE_LOCK_NAME } from "../store.js";
import { fromKilograms, toKilograms, createId, createWorkoutExercise } from "../workouts.js";

const originalConsoleError = console.error;
console.error = () => {}; // Storage/corruption error paths are asserted below; keep expected diagnostics quiet.

class MemoryStorage {
  constructor(entries = {}) { this.values = new Map(Object.entries(entries)); }
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

class QuotaStorage extends MemoryStorage {
  constructor(entries = {}) { super(entries); this.failWrites = true; }
  setItem(key, value) {
    if (key === STORAGE_KEY && this.failWrites) throw new DOMException("Storage quota exceeded", "QuotaExceededError");
    super.setItem(key, value);
  }
}

function createStore(storage, options = {}) {
  return new AppStore(storage, { channel: null, ...options });
}

// Successful updates persist a complete state document and clear the dirty flag.
{
  const storage = new MemoryStorage();
  const store = createStore(storage);
  assert.equal(await store.update(state => state.foods.push({ id: "food-1", name: "Oats" })), true);
  assert.equal(store.hasUnsavedChanges, false);
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).foods[0].name, "Oats");
  store.close();
}

// Storage exceptions never produce a false success and keep the edited state exportable.
{
  const original = JSON.stringify({ version: 1, settings: { unit: "lb" }, workouts: [], routines: [], foods: [], goals: [], activeWorkout: null });
  const storage = new QuotaStorage({ [STORAGE_KEY]: original });
  const store = createStore(storage);
  const saved = await store.update(state => state.foods.push({ id: "food-unsaved", name: "Greek yogurt" }));
  assert.equal(saved, false);
  assert.equal(store.hasUnsavedChanges, true);
  assert.equal(store.state.foods[0].name, "Greek yogurt", "failed storage writes retain the current tab's in-memory state");
  assert.equal(storage.getItem(STORAGE_KEY), original, "the previous saved document is not overwritten");
  assert.equal(store.getRecoveryExport().currentInMemoryState.foods[0].name, "Greek yogurt");
  storage.failWrites = false;
  assert.equal(await store.retrySave(), true, "a failed write can be retried after storage becomes writable");
  assert.equal(store.hasUnsavedChanges, false);
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).foods[0].name, "Greek yogurt");
  store.close();
}

// Unavailable storage is surfaced and the in-memory session remains exportable.
{
  const store = createStore(null);
  assert.equal(store.storageError instanceof Error, true);
  assert.equal(await store.update(state => state.foods.push({ id: "offline-food", name: "Apple" })), false);
  assert.equal(store.hasUnsavedChanges, true);
  assert.equal(store.getRecoveryExport().currentInMemoryState.foods[0].name, "Apple");
  store.close();
}

// Malformed JSON is copied verbatim and normal app writes are blocked until explicit recovery/reset.
{
  const corruptRaw = '{"version":1,"workouts":[BROKEN';
  const storage = new MemoryStorage({ [STORAGE_KEY]: corruptRaw });
  const store = createStore(storage);
  assert.equal(store.recoveryRequired, true);
  assert.equal(storage.getItem(RECOVERY_KEY), corruptRaw);
  assert.equal(await store.update(state => state.foods.push({ id: "blocked", name: "Blocked" })), false);
  assert.equal(storage.getItem(STORAGE_KEY), corruptRaw, "corrupt primary data remains untouched");
  assert.equal(store.getRecoveryExport().originalCorruptData, corruptRaw);
  assert.equal(await store.reset(), true, "an explicit reset is allowed to replace the damaged document");
  assert.equal(store.recoveryRequired, false);
  assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEY)).foods, []);
  store.close();
}

// Two stale tabs cannot silently overwrite one another; the conflicting tab can reload the winner.
{
  const storage = new MemoryStorage();
  const tabA = createStore(storage);
  const tabB = createStore(storage);
  assert.equal(await tabA.update(state => state.workouts.push({ id: "workout-A", exercises: [] })), true);
  assert.equal(await tabB.update(state => state.foods.push({ id: "food-B" })), false);
  assert.equal(tabB.conflictDetected, true);
  assert.equal(tabB.hasUnsavedChanges, true);
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).workouts[0].id, "workout-A");
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).foods.length, 0, "stale tab B did not overwrite tab A");
  assert.equal(tabB.state.foods[0].id, "food-B", "the local attempted change remains exportable");
  assert.equal(await tabB.reloadLatest(), true);
  assert.equal(tabB.conflictDetected, false);
  assert.equal(tabB.state.workouts[0].id, "workout-A");
  assert.equal(tabB.state.foods.length, 0, "loading the saved version explicitly discards tab B's pending change");
  tabA.close(); tabB.close();
}

// The store uses Web Locks when the browser exposes them.
{
  const storage = new MemoryStorage();
  const calls = [];
  const locks = {
    async request(name, options, callback) {
      calls.push({ name, mode: options.mode });
      return callback();
    }
  };
  const store = createStore(storage, { locks });
  assert.equal(await store.update(state => state.goals.push({ id: "goal-1" })), true);
  assert.deepEqual(calls, [{ name: STORAGE_LOCK_NAME, mode: "exclusive" }]);
  store.close();
}

// Concurrent tabs sharing the Web Locks manager are serialized; only the first stale snapshot writes.
{
  const storage = new MemoryStorage();
  let queue = Promise.resolve();
  const locks = {
    async request(_name, _options, callback) {
      const previous = queue;
      let release;
      queue = new Promise(resolve => { release = resolve; });
      await previous;
      try { return await callback(); }
      finally { release(); }
    }
  };
  const tabA = createStore(storage, { locks });
  const tabB = createStore(storage, { locks });
  const results = await Promise.all([
    tabA.update(state => state.workouts.push({ id: "first-writer", exercises: [] })),
    tabB.update(state => state.foods.push({ id: "stale-writer" }))
  ]);
  assert.deepEqual(results, [true, false]);
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).workouts[0].id, "first-writer");
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).foods.length, 0);
  assert.equal(tabB.conflictDetected, true);
  tabA.close(); tabB.close();
}

// External changes refresh a clean tab, but a dirty tab is marked conflicted instead.
{
  const storage = new MemoryStorage();
  const cleanTab = createStore(storage);
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, settings: { unit: "lb" }, workouts: [], routines: [], foods: [{ id: "f1" }], goals: [], activeWorkout: null }));
  await cleanTab.checkForExternalChanges();
  assert.equal(cleanTab.state.foods[0].id, "f1");

  const dirtyTab = createStore(storage);
  dirtyTab.state.foods.push({ id: "local-draft" });
  dirtyTab.dirty = true; // Simulate an in-progress edit that has not been committed yet.
  storage.setItem(STORAGE_KEY, JSON.stringify({ ...JSON.parse(storage.getItem(STORAGE_KEY)), workouts: [{ id: "newer", exercises: [] }] }));
  dirtyTab.checkForExternalChanges();
  assert.equal(dirtyTab.conflictDetected, true);
  assert.equal(dirtyTab.state.foods[1].id, "local-draft");
  cleanTab.close(); dirtyTab.close();
}

// Weight values are canonicalized to kilograms and legacy values are migrated only after explicit unit selection.
{
  assert.equal(toKilograms(220.46226218, "lb"), 100);
  assert.equal(fromKilograms(100, "lb"), 220.46226218);
  assert.equal(toKilograms(100, "kg"), 100);
  assert.throws(() => toKilograms(10, "stone"), /unit must be lb or kg/);

  const summaryOnlyStorage = new MemoryStorage({ [STORAGE_KEY]: JSON.stringify({
    version: 1, settings: { unit: "lb" }, activeWorkout: null,
    workouts: [{ id: "summary-only", exercises: [], volume: 1000 }],
    routines: [], foods: [], goals: []
  }) });
  const summaryOnlyStore = createStore(summaryOnlyStorage);
  assert.equal(summaryOnlyStore.requiresWeightMigration, true, "aggregate-only history also requires legacy-unit confirmation");
  assert.equal(await summaryOnlyStore.migrateLegacyWeights("lb", toKilograms), true);
  assert.ok(Math.abs(summaryOnlyStore.state.workouts[0].volume - toKilograms(1000, "lb")) < 1e-9);
  summaryOnlyStore.close();

  const originalState = {
    version: 1,
    settings: { unit: "lb" },
    activeWorkout: { exercises: [{ sets: [{ id: "active-set", weight: 100, reps: 5, completed: true }] }] },
    workouts: [
      { id: "past", exercises: [{ sets: [{ id: "past-set", weight: 200, reps: 3, completed: true }] }], volume: 600 },
      { id: "summary-only", exercises: [], volume: 1000 }
    ],
    routines: [{ id: "routine", exercises: [{ name: "Press", weight: 50 }, { name: "Tagged press", weight: 10, weightUnit: "lb" }] }],
    foods: [], goals: []
  };
  const storage = new MemoryStorage({ [STORAGE_KEY]: JSON.stringify(originalState) });
  const store = createStore(storage);
  assert.equal(store.requiresWeightMigration, true);
  assert.equal(store.state.activeWorkout.exercises[0].sets[0].weight, 100, "legacy visible value stays unchanged before confirmation");
  assert.equal(await store.migrateLegacyWeights("lb", toKilograms), true);
  assert.equal(store.requiresWeightMigration, false);
  assert.equal(store.state.settings.unit, "lb", "migration retains the explicitly confirmed unit for display");
  assert.equal(store.state.activeWorkout.exercises[0].sets[0].weightUnit, "kg");
  assert.ok(Math.abs(store.state.activeWorkout.exercises[0].sets[0].weight - toKilograms(100, "lb")) < 1e-10);
  assert.ok(Math.abs(store.state.workouts[0].volume - toKilograms(200, "lb") * 3) < 1e-9);
  assert.ok(Math.abs(store.state.workouts[1].volume - toKilograms(1000, "lb")) < 1e-9, "summary-only legacy volume follows the explicitly confirmed unit");
  assert.ok(Math.abs(fromKilograms(store.state.routines[0].exercises[0].weight, "lb") - 50) < 1e-10);
  assert.ok(Math.abs(store.state.routines[0].exercises[1].weight - toKilograms(10, "lb")) < 1e-10, "explicitly tagged legacy pounds are converted regardless of the overall unit selection");
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).settings.weightStorageVersion, 2);
  store.close();
}

console.error = originalConsoleError;
console.log("Data integrity, recovery, conflict, and weight migration tests passed.");

// Library exercise creation works when Web Crypto UUID generation is unavailable.
{
  const generated = [];
  const idFactory = () => { const id = `test-id-${generated.length + 1}`; generated.push(id); return id; };
  const exercise = createWorkoutExercise({ name: "Bench Press", muscle: "Chest" }, idFactory);
  assert.equal(exercise.name, "Bench Press");
  assert.equal(exercise.muscle, "Chest");
  assert.equal(exercise.sets.length, 3);
  assert.equal(generated.length, 4, "the exercise and each set receive an ID");
  assert.equal(new Set(generated).size, 4, "all generated IDs are unique");
  assert.notEqual(createId({}), createId({}), "fallback IDs should not repeat");
  assert.match(createId({ randomUUID() { throw new Error("UUID unavailable"); } }), /^hf-/);
  assert.throws(() => createWorkoutExercise({ name: " " }), /valid exercise/);
}
