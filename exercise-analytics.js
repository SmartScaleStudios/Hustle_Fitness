import {
  METRIC_DEFINITIONS,
  calculateDerivedMetrics,
  convertMetricValue,
  getAvailableMetrics,
  getExerciseTrackingConfig
} from "./exercise-tracking.js";

export const DEFAULT_UNIT_PREFERENCES = Object.freeze({
  weight: "lb",
  distance: "mi",
  duration: "min",
  pace: "min/mi",
  speed: "mph",
  elevation: "ft"
});

export function getUnitPreferences(settings = {}) {
  return { ...DEFAULT_UNIT_PREFERENCES, ...(settings.unitPreferences || {}), weight: settings.unit === "kg" ? "kg" : "lb" };
}

export function getMetricUnit(metricId, preferences = DEFAULT_UNIT_PREFERENCES, supportedUnits = null) {
  const definition = METRIC_DEFINITIONS[metricId];
  if (!definition) return "";
  const supported = Array.isArray(supportedUnits?.[metricId]) && supportedUnits[metricId].length
    ? supportedUnits[metricId] : definition.units;
  const preferenceKey = metricId === "estimated_1rm" ? "weight"
    : metricId === "total_volume" ? "weight"
      : metricId === "total_duration" || metricId === "longest_hold" ? "duration"
        : null;
  const preferred = metricId === "total_volume"
    ? (preferences.weight === "lb" ? "lb·reps" : "kg·reps")
    : preferenceKey ? preferences[preferenceKey] || definition.canonicalUnit
      : preferences[metricId] || definition.canonicalUnit;
  return supported.includes(preferred) ? preferred : (supported[0] || definition.canonicalUnit);
}

function canonicalUnit(metricId) {
  return METRIC_DEFINITIONS[metricId]?.canonicalUnit || "";
}

function normalizedRecordValue(metricId, raw, fallbackUnit = null) {
  if (raw === undefined || raw === null || raw === "") return null;
  const value = typeof raw === "object" ? Number(raw.value) : Number(raw);
  const unit = typeof raw === "object" ? (raw.unit || fallbackUnit || canonicalUnit(metricId)) : (fallbackUnit || canonicalUnit(metricId));
  if (!Number.isFinite(value) || value < 0) return null;
  try {
    return { value: convertMetricValue(metricId, value, unit, canonicalUnit(metricId)), unit: canonicalUnit(metricId) };
  } catch {
    return null;
  }
}

function readEntry(entry, metricId) {
  const metricsValue = entry?.metrics?.[metricId];
  if (metricsValue !== undefined) return normalizedRecordValue(metricId, metricsValue);
  const legacyValue = entry?.[metricId];
  const legacyUnit = metricId === "weight" ? (entry?.weightUnit || "kg") : entry?.[`${metricId}Unit`];
  return normalizedRecordValue(metricId, legacyValue, legacyUnit);
}

function aggregateMetric(metricId, entries, derived) {
  if (derived[metricId]) return derived[metricId];
  const values = entries.map(entry => readEntry(entry, metricId)).filter(Boolean);
  if (!values.length) return null;
  const numeric = values.map(item => item.value);
  const mode = metricId === "heart_rate" || metricId === "cadence" || metricId === "power"
    ? "average"
    : metricId === "calories" || metricId === "total_volume" || metricId === "total_reps" || metricId === "distance" || metricId === "duration" || metricId === "elevation"
      ? "sum" : "max";
  const value = mode === "sum" ? numeric.reduce((sum, item) => sum + item, 0)
    : mode === "average" ? numeric.reduce((sum, item) => sum + item, 0) / numeric.length
      : Math.max(...numeric);
  return { value, unit: canonicalUnit(metricId), source: "recorded" };
}

function getCompletedEntries(exerciseRecord) {
  const collection = Array.isArray(exerciseRecord?.entries) && exerciseRecord.entries.length
    ? exerciseRecord.entries : (Array.isArray(exerciseRecord?.sets) ? exerciseRecord.sets : []);
  return collection.filter(entry => entry?.completed === true);
}

function metricForSession(metricId, entries, derived) {
  const aggregate = aggregateMetric(metricId, entries, derived);
  return aggregate ? aggregate.value : null;
}

/**
 * Build metric-aware session history for one exercise. Values are canonical
 * internally; display conversion happens at the UI boundary. Old weight/reps
 * sets are read through the same adapter without modifying stored records.
 */
export function buildExerciseMetricHistory(workouts, exercise, preferences = DEFAULT_UNIT_PREFERENCES) {
  const config = getExerciseTrackingConfig(exercise);
  const availableMetrics = getAvailableMetrics(config);
  const exerciseId = String(exercise?.id || exercise?.exerciseId || "");
  const exerciseName = String(exercise?.name || "").trim().toLocaleLowerCase();
  const sessions = [];

  (Array.isArray(workouts) ? workouts : []).forEach((workout, index) => {
    const timestamp = new Date(workout?.completedAt || workout?.date || workout?.startedAt || NaN).getTime();
    if (!Number.isFinite(timestamp) || !Array.isArray(workout?.exercises)) return;
    const matching = workout.exercises.filter(item => {
      const itemExerciseId = String(item?.exerciseId || item?.sourceExerciseId || "");
      // An explicit ID is authoritative. Name fallback is reserved for older
      // workouts that predate exercise IDs, preventing same-name variants
      // from leaking into one another's performance history.
      if (exerciseId && itemExerciseId) return itemExerciseId === exerciseId;
      return String(item?.name || "").trim().toLocaleLowerCase() === exerciseName;
    });
    if (!matching.length) return;

    const allEntries = matching.flatMap(item => getCompletedEntries(item));
    if (!allEntries.length) return;
    const derived = calculateDerivedMetrics({ sets: allEntries });
    const values = {};
    for (const metricId of availableMetrics) {
      const value = metricForSession(metricId, allEntries, derived);
      if (Number.isFinite(value)) values[metricId] = value;
    }
    // Retain completed legacy sessions even when their old fields do not map
    // to the exercise's new metric set; the history list can still open them.
    const displayValues = Object.fromEntries(Object.entries(values).map(([metricId, value]) => {
      const unit = getMetricUnit(metricId, preferences, config.supportedUnits);
      try {
        return [metricId, { value: convertMetricValue(metricId, value, canonicalUnit(metricId), unit), unit, canonicalValue: value }];
      } catch {
        return [metricId, { value, unit: canonicalUnit(metricId), canonicalValue: value }];
      }
    }));
    sessions.push({
      id: String(workout.id || `session-${timestamp}-${index}`),
      workoutId: String(workout.id || ""),
      timestamp,
      date: new Date(timestamp),
      name: String(workout.name || "Workout"),
      entries: structuredClone(allEntries),
      values,
      displayValues,
      derived
    });
  });

  sessions.sort((a, b) => a.timestamp - b.timestamp);
  const statistics = {};
  for (const metricId of availableMetrics) {
    const points = sessions.map(session => session.values[metricId]).filter(Number.isFinite);
    if (points.length) {
      const definition = METRIC_DEFINITIONS[metricId];
      statistics[metricId] = {
        best: definition.direction === "lower" ? Math.min(...points) : Math.max(...points),
        latest: points.at(-1),
        average: points.reduce((sum, value) => sum + value, 0) / points.length,
        count: points.length
      };
    }
  }

  return { exerciseId, exerciseName, config, availableMetrics, sessions, statistics, lastSession: sessions.at(-1) || null };
}

export function formatMetricValue(value, metricId, unit = null, options = {}) {
  if (!Number.isFinite(Number(value))) return "—";
  const metricUnit = unit || canonicalUnit(metricId);
  const amount = Number(value);
  const digits = options.maximumFractionDigits ?? (metricId === "duration" || metricId === "total_duration" ? 1 : 2);
  if (metricId === "pace") {
    const totalSeconds = Math.round(amount * 60);
    const wholeMinutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${wholeMinutes}:${String(seconds).padStart(2, "0")} ${metricUnit}`;
  }
  return `${amount.toLocaleString(undefined, { maximumFractionDigits: digits })} ${metricUnit}`;
}
