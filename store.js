import { isValidMetricValue, isValidTrackingConfig } from "./exercise-tracking.js";

/**
 * Local application data store.
 *
 * Writes are guarded by a browser-wide Web Lock when the API is available and
 * by a persisted-snapshot check in every browser. A stale tab is never allowed
 * to silently replace a newer saved document. localStorage does not provide an
 * atomic compare-and-swap operation, so the snapshot check is intentionally a
 * conservative conflict detector rather than a claim of transactional storage.
 */
export const STORAGE_KEY = "hustle-fitness:data:v1";
export const RECOVERY_KEY = `${STORAGE_KEY}:corrupt-backup`;
export const STORAGE_LOCK_NAME = `${STORAGE_KEY}:write-lock`;
export const STORAGE_CHANNEL_NAME = `${STORAGE_KEY}:changes`;

const emptyState = () => ({
  version: 1,
  settings: { unit: "lb", weightStorageVersion: 1, unitPreferences: { weight: "lb", distance: "mi", duration: "min", pace: "min/mi", speed: "mph", elevation: "ft" }, exerciseTrackingConfigs: {}, exerciseMetricSelections: {} },
  activeWorkout: null,
  workouts: [],
  routines: [],
  quarantinedRecords: [],
  foods: [],
  goals: []
});

function clone(value) {
  return structuredClone(value);
}

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isOptionalFiniteNumber(value) {
  return value === undefined || (value !== null && value !== "" && Number.isFinite(Number(value)));
}

function validateMetricMap(metrics) {
  return isRecord(metrics) && Object.entries(metrics).every(([key, value]) =>
    Boolean(key.trim()) && isValidMetricValue(key, value));
}

function validateMetricEntry(entry) {
  return isRecord(entry)
    && (entry.id === undefined || typeof entry.id === "string" || typeof entry.id === "number")
    && (entry.metrics === undefined || validateMetricMap(entry.metrics))
    && (entry.completed === undefined || typeof entry.completed === "boolean");
}

function validateSet(set) {
  return isRecord(set)
    && (set.id === undefined || typeof set.id === "string" || typeof set.id === "number")
    && isOptionalFiniteNumber(set.weight)
    && isOptionalFiniteNumber(set.reps)
    && (set.metrics === undefined || validateMetricMap(set.metrics))
    && (set.completed === undefined || typeof set.completed === "boolean")
    && (set.weightUnit === undefined || set.weightUnit === "kg" || set.weightUnit === "lb");
}

function validateWorkout(workout) {
  // Renderers rely on both nested arrays existing. An empty history entry is valid,
  // but a missing/string exercises or sets value is quarantined before UI code sees it.
  return isRecord(workout)
    && (workout.id === undefined || typeof workout.id === "string")
    && (workout.name === undefined || typeof workout.name === "string")
    && (workout.routineId === undefined || workout.routineId === null || typeof workout.routineId === "string")
    && (workout.workoutNotes === undefined || typeof workout.workoutNotes === "string")
    && (workout.sessionNote === undefined || typeof workout.sessionNote === "string")
    && Array.isArray(workout.exercises)
    && workout.exercises.every(exercise => isRecord(exercise)
      && (exercise.name === undefined || typeof exercise.name === "string")
      && (exercise.trackingConfig === undefined || isValidTrackingConfig(exercise.trackingConfig))
      && (exercise.entries === undefined || (Array.isArray(exercise.entries) && exercise.entries.every(validateMetricEntry)))
      && Array.isArray(exercise.sets)
      && exercise.sets.every(validateSet));
}

function validateRoutine(routine) {
  return isRecord(routine)
    && (routine.id === undefined || typeof routine.id === "string")
    && (routine.name === undefined || typeof routine.name === "string")
    && Array.isArray(routine.exercises)
    && routine.exercises.every(exercise => isRecord(exercise)
      && typeof exercise.name === "string" && exercise.name.trim().length > 0
      && ["sets", "reps", "weight"].every(key => isOptionalFiniteNumber(exercise[key]))
      && (exercise.weightUnit === undefined || exercise.weightUnit === "kg" || exercise.weightUnit === "lb")
      && (exercise.trackingConfig === undefined || isValidTrackingConfig(exercise.trackingConfig))
      && (exercise.entries === undefined || (Array.isArray(exercise.entries) && exercise.entries.every(validateMetricEntry)))
      && (exercise.setConfigurations === undefined || (Array.isArray(exercise.setConfigurations)
        && exercise.setConfigurations.length > 0 && exercise.setConfigurations.every(validateSet))))
    && (routine.notes === undefined || typeof routine.notes === "string")
    && (routine.description === undefined || typeof routine.description === "string");
}

function validateSimpleRecords(records, collection, quarantined) {
  return normalizeRecords(records, isRecord, collection, quarantined);
}

function normalizeRecords(records, validator, collection, quarantined) {
  if (!Array.isArray(records)) return [];
  return records.filter((record, index) => {
    if (validator(record)) return true;
    quarantined.push({ collection, index, reason: "Malformed nested record structure", record: clone(record) });
    return false;
  });
}

function normalizeState(value) {
  const base = emptyState();
  if (!isRecord(value)) return base;
  const quarantined = Array.isArray(value.quarantinedRecords) ? clone(value.quarantinedRecords) : [];
  const workouts = normalizeRecords(value.workouts, validateWorkout, "workouts", quarantined);
  const routines = normalizeRecords(value.routines, validateRoutine, "routines", quarantined);
  let activeWorkout = null;
  if (value.activeWorkout !== null && value.activeWorkout !== undefined) {
    if (validateWorkout(value.activeWorkout)) activeWorkout = value.activeWorkout;
    else quarantined.push({ collection: "activeWorkout", index: 0, reason: "Malformed active workout structure", record: clone(value.activeWorkout) });
  }
  return {
    ...base,
    ...value,
    settings: {
      ...base.settings,
      ...(isRecord(value.settings) ? value.settings : {}),
      unitPreferences: {
        ...base.settings.unitPreferences,
        ...(isRecord(value.settings?.unitPreferences) ? value.settings.unitPreferences : {})
      },
      exerciseTrackingConfigs: Object.fromEntries(Object.entries(isRecord(value.settings?.exerciseTrackingConfigs) ? value.settings.exerciseTrackingConfigs : {})
        .filter(([, config]) => isValidTrackingConfig(config)).map(([key, config]) => [key, clone(config)])),
      exerciseMetricSelections: isRecord(value.settings?.exerciseMetricSelections) ? clone(value.settings.exerciseMetricSelections) : {}
    },
    workouts,
    routines,
    quarantinedRecords: quarantined,
    foods: validateSimpleRecords(value.foods, "foods", quarantined),
    goals: validateSimpleRecords(value.goals, "goals", quarantined),
    activeWorkout
  };
}

function getDefaultStorage() {
  try { return globalThis.localStorage || null; }
  catch { return null; }
}

function hasUnmigratedWeights(state) {
  const records = [];
  let hasUnmigratedSummaryVolume = false;
  const addWorkout = (workout, isCompleted = false) => {
    if (!workout || !Array.isArray(workout.exercises)) return;
    let hasSetDetails = false;
    workout.exercises.forEach(exercise => {
      if (Array.isArray(exercise?.sets) && exercise.sets.length) {
        hasSetDetails = true;
        records.push(...exercise.sets);
      }
    });
    // Some old history rows may retain only their aggregate volume. Without
    // set details, that value still needs the same explicit legacy-unit choice.
    if (isCompleted && !hasSetDetails && Number.isFinite(Number(workout.volume)) && Number(workout.volume) !== 0) {
      hasUnmigratedSummaryVolume = true;
    }
  };
  addWorkout(state.activeWorkout);
  state.workouts.forEach(workout => addWorkout(workout, true));
  state.routines.forEach(routine => {
    if (Array.isArray(routine?.exercises)) records.push(...routine.exercises);
  });
  return hasUnmigratedSummaryVolume || records.some(record => record && typeof record === "object"
    && Object.hasOwn(record, "weight") && record.weightUnit !== "kg");
}

export class AppStore {
  constructor(storage = getDefaultStorage(), options = {}) {
    this.storage = storage;
    this.eventTarget = options.eventTarget ?? globalThis.document ?? null;
    this.locks = options.locks ?? globalThis.navigator?.locks ?? null;
    this.channel = Object.hasOwn(options, "channel") ? options.channel : this.#createChannel();
    this.instanceId = options.instanceId ?? `tab-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    this.rawSnapshot = null;
    this.recoveryRaw = null;
    this.recoveryRequired = false;
    this.conflictDetected = false;
    this.dirty = false;
    this.storageError = null;
    this.writeQueue = Promise.resolve();
    this.state = this.load();
    this.#subscribeToExternalChanges();
  }

  #createChannel() {
    try {
      return typeof globalThis.BroadcastChannel === "function"
        ? new BroadcastChannel(STORAGE_CHANNEL_NAME) : null;
    } catch { return null; }
  }

  #emit(name, detail = {}) {
    if (!this.eventTarget?.dispatchEvent || typeof globalThis.CustomEvent !== "function") return;
    this.eventTarget.dispatchEvent(new CustomEvent(`hustle:${name}`, { detail }));
  }

  #subscribeToExternalChanges() {
    if (this.channel) {
      this.channel.addEventListener?.("message", event => {
        if (event.data?.sender !== this.instanceId) this.checkForExternalChanges();
      });
    }
    globalThis.addEventListener?.("storage", event => {
      if (event.key === STORAGE_KEY || event.key === null) this.checkForExternalChanges();
    });
  }

  get hasUnsavedChanges() { return this.dirty; }
  get requiresWeightMigration() {
    return Number(this.state.settings?.weightStorageVersion || 1) < 2 && hasUnmigratedWeights(this.state);
  }

  load() {
    if (!this.storage) {
      this.storageError = new Error("Browser storage is unavailable.");
      this.#emit("storage-unavailable");
      return emptyState();
    }
    let raw;
    try { raw = this.storage.getItem(STORAGE_KEY); }
    catch (error) {
      this.storageError = error;
      this.#emit("storage-unavailable", { error });
      return emptyState();
    }
    this.rawSnapshot = raw;
    if (raw === null) return emptyState();
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Saved data is not a valid application object.");
      return normalizeState(parsed);
    } catch (error) {
      this.recoveryRequired = true;
      this.recoveryRaw = raw;
      this.#preserveCorruptData(raw);
      console.error("Saved Hustle Fitness data could not be read. The original data has been preserved for recovery.", error);
      this.#emit("recovery-needed", { error });
      return emptyState();
    }
  }

  #preserveCorruptData(raw) {
    if (!this.storage) return;
    try {
      // Keep the first recovery copy; never replace a previous backup silently.
      if (this.storage.getItem(RECOVERY_KEY) === null) this.storage.setItem(RECOVERY_KEY, raw);
    } catch (error) {
      console.error("Could not create a separate recovery copy. The original raw data remains in memory for export.", error);
    }
  }

  async #withWriteLock(callback) {
    if (typeof this.locks?.request === "function") {
      return this.locks.request(STORAGE_LOCK_NAME, { mode: "exclusive" }, callback);
    }
    return callback();
  }

  save(options = {}) {
    const task = this.writeQueue.then(
      () => this.#withWriteLock(() => this.#saveNow(options)),
      () => this.#withWriteLock(() => this.#saveNow(options))
    ).catch(error => this.#failSave(error));
    this.writeQueue = task.catch(() => false);
    return task;
  }

  async #saveNow({ allowRecoveryOverwrite = false, forceLatestSnapshot = false } = {}) {
    if (!this.storage) return this.#failSave(new Error("Browser storage is unavailable."));
    if (this.recoveryRequired && !allowRecoveryOverwrite) {
      return this.#failSave(new Error("Saved data needs recovery. Export the original data or explicitly reset it before saving new data."), "recovery");
    }
    if (this.conflictDetected && !forceLatestSnapshot) {
      return this.#failSave(new Error("Another tab saved a newer version. Reload that version before saving here."), "conflict");
    }

    try {
      const currentRaw = this.storage.getItem(STORAGE_KEY);
      if (!forceLatestSnapshot && currentRaw !== this.rawSnapshot) {
        this.conflictDetected = true;
        return this.#failSave(new Error("Saved data changed in another tab. This tab's changes have not overwritten it."), "conflict");
      }

      const serialized = JSON.stringify(this.state);
      this.storage.setItem(STORAGE_KEY, serialized);
      const verifiedRaw = this.storage.getItem(STORAGE_KEY);
      if (verifiedRaw !== serialized) {
        this.conflictDetected = true;
        return this.#failSave(new Error("The saved document changed during the write. This tab's data remains available for export."), "conflict");
      }

      this.rawSnapshot = serialized;
      this.dirty = false;
      this.recoveryRequired = false;
      this.recoveryRaw = null;
      this.conflictDetected = false;
      this.storageError = null;
      this.#emit("saved");
      try { this.channel?.postMessage({ type: "saved", sender: this.instanceId }); } catch (error) {
        console.warn("Could not broadcast the saved-data notification to other tabs.", error);
      }
      return true;
    } catch (error) {
      return this.#failSave(error);
    }
  }

  #failSave(error, reason = "storage") {
    this.dirty = true;
    this.storageError = error;
    if (reason === "conflict") this.conflictDetected = true;
    this.#emit("save-error", { error, reason, dirty: true });
    console.error("Could not save Hustle Fitness data. The current tab's changes remain in memory.", error);
    return false;
  }

  async update(mutator) {
    if (!this.stageUpdate(mutator)) return false;
    return this.save();
  }

  /**
   * Stage a small, immediately-visible state change and mark it dirty without
   * writing yet. Debounced editors use this so a rerender cannot discard the
   * latest keystrokes; callers must follow with save() or update().
   */
  stageUpdate(mutator) {
    if (this.conflictDetected || this.recoveryRequired) {
      this.#emit("save-error", {
        error: this.storageError || new Error("Resolve the current data warning before making more changes."),
        reason: this.conflictDetected ? "conflict" : "recovery",
        dirty: this.dirty
      });
      return false;
    }
    const draft = clone(this.state);
    mutator(draft);
    this.state = draft;
    this.dirty = true;
    return true;
  }

  async retrySave() {
    if (this.conflictDetected || this.recoveryRequired) return false;
    return this.save();
  }

  async reloadLatest() {
    if (!this.storage) return false;
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      this.rawSnapshot = raw;
      this.recoveryRaw = null;
      this.recoveryRequired = false;
      this.conflictDetected = false;
      this.storageError = null;
      if (raw === null) this.state = emptyState();
      else {
        try {
          const parsed = JSON.parse(raw);
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Saved data is not a valid application object.");
          this.state = normalizeState(parsed);
        } catch (error) {
          this.recoveryRequired = true;
          this.recoveryRaw = raw;
          this.#preserveCorruptData(raw);
          this.state = emptyState();
          this.storageError = error;
          this.#emit("recovery-needed", { error });
          return false;
        }
      }
      this.dirty = false;
      this.#emit("reloaded");
      return true;
    } catch (error) {
      this.storageError = error;
      this.#emit("save-error", { error, reason: "storage", dirty: this.dirty });
      return false;
    }
  }

  async reset() {
    // Reset is an explicit user-confirmed destructive action. It is the only
    // normal operation allowed to replace a corrupt or newer saved document.
    this.state = emptyState();
    this.dirty = true;
    this.conflictDetected = false;
    this.recoveryRequired = false;
    return this.save({ allowRecoveryOverwrite: true, forceLatestSnapshot: true });
  }

  async migrateLegacyWeights(legacyUnit, convertToKilograms) {
    if (!this.requiresWeightMigration) {
      return this.update(state => { state.settings.weightStorageVersion = 2; });
    }
    if (legacyUnit !== "lb" && legacyUnit !== "kg") return false;
    return this.update(state => {
      const migrateRecords = records => {
        records.forEach(record => {
          if (!record || typeof record !== "object") return;
          if (Object.hasOwn(record, "weight") && record.weightUnit !== "kg") {
            const sourceUnit = record.weightUnit === "lb" ? "lb" : legacyUnit;
            const value = Number(record.weight);
            record.weight = Number.isFinite(value) ? convertToKilograms(value, sourceUnit) : 0;
            record.weightUnit = "kg";
          }
        });
      };
      const migrateWorkout = workout => {
        if (!workout || !Array.isArray(workout.exercises)) return;
        workout.exercises.forEach(exercise => migrateRecords(Array.isArray(exercise?.sets) ? exercise.sets : []));
      };
      migrateWorkout(state.activeWorkout);
      state.workouts.forEach(workout => {
        const exercises = Array.isArray(workout?.exercises) ? workout.exercises : [];
        const hasSetRecords = exercises.some(exercise => Array.isArray(exercise?.sets) && exercise.sets.length > 0);
        migrateWorkout(workout);
        if (hasSetRecords) {
          workout.volume = exercises.reduce((total, exercise) => total
            + (Array.isArray(exercise?.sets) ? exercise.sets : []).reduce((sum, set) => sum
              + (set?.completed === true ? (Number(set.weight) || 0) * (Number(set.reps) || 0) : 0), 0), 0);
        } else if (Number.isFinite(Number(workout?.volume))) {
          // Older summaries may retain volume without the underlying set detail.
          // The user-confirmed legacy unit is the only available conversion basis.
          workout.volume = convertToKilograms(Number(workout.volume), legacyUnit);
        }
      });
      state.routines.forEach(routine => migrateRecords(Array.isArray(routine?.exercises) ? routine.exercises : []));
      // Keep the same visible numeric values after migration by making the
      // explicitly confirmed legacy unit the active display preference.
      state.settings.unit = legacyUnit;
      state.settings.weightStorageVersion = 2;
      state.settings.legacyWeightUnit = legacyUnit;
    });
  }

  getRecoveryExport() {
    return {
      format: "hustle-fitness-recovery",
      exportedAt: new Date().toISOString(),
      status: {
        recoveryRequired: this.recoveryRequired,
        conflictDetected: this.conflictDetected,
        hasUnsavedChanges: this.dirty
      },
      originalCorruptData: this.recoveryRaw,
      currentInMemoryState: clone(this.state)
    };
  }

  checkForExternalChanges() {
    if (!this.storage) return false;
    let currentRaw;
    try { currentRaw = this.storage.getItem(STORAGE_KEY); }
    catch (error) {
      this.storageError = error;
      this.#emit("save-error", { error, reason: "storage", dirty: this.dirty });
      return false;
    }
    if (currentRaw === this.rawSnapshot) return false;
    if (this.dirty || this.recoveryRequired || this.conflictDetected) {
      this.conflictDetected = true;
      this.#emit("conflict", { dirty: this.dirty });
      return false;
    }
    return this.reloadLatest();
  }

  getState() { return clone(this.state); }

  close() {
    this.channel?.close?.();
  }
}
