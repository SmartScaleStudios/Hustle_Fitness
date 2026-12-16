/**
 * Local application data store.
 * This adapter deliberately isolates browser storage from feature logic.
 * A future developer can replace this module with an API-backed repository
 * without rewriting the screens that consume the store.
 */
const STORAGE_KEY = "hustle-fitness:data:v1";
const emptyState = () => ({ version: 1, settings: { unit: "lb" }, activeWorkout: null, workouts: [], routines: [], foods: [], goals: [] });

function normalizeState(value) {
  const base = emptyState();
  if (!value || typeof value !== "object") return base;
  return {
    ...base, ...value,
    settings: { ...base.settings, ...(value.settings || {}) },
    workouts: Array.isArray(value.workouts) ? value.workouts : [],
    foods: Array.isArray(value.foods) ? value.foods : [],
    goals: Array.isArray(value.goals) ? value.goals : [],
    routines: Array.isArray(value.routines) ? value.routines : [],
    activeWorkout: value.activeWorkout && typeof value.activeWorkout === "object" ? value.activeWorkout : null
  };
}

export class AppStore {
  constructor(storage = globalThis.localStorage) { this.storage = storage; this.state = this.load(); }
  load() {
    try { return normalizeState(JSON.parse(this.storage?.getItem(STORAGE_KEY) || "null")); }
    catch (error) { console.error("Could not load saved Hustle Fitness data.", error); return emptyState(); }
  }
  save() {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.state));
      document.dispatchEvent(new CustomEvent("hustle:saved"));
      return true;
    } catch (error) {
      console.error("Could not save Hustle Fitness data.", error);
      document.dispatchEvent(new CustomEvent("hustle:save-error"));
      return false;
    }
  }
  update(mutator) { mutator(this.state); return this.save(); }
  reset() { this.state = emptyState(); return this.save(); }
  getState() { return structuredClone(this.state); }
}
