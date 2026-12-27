/**
 * Reusable exercise tracking primitives.
 *
 * Exercise definitions carry their own trackingConfig. This module defines the
 * shared metric vocabulary, safe defaults for legacy/custom catalog records,
 * unit conversions, and derived calculations. UI code should consume these
 * definitions rather than branching on exercise names.
 */

export const TRACKING_CONFIG_VERSION = 1;
export const POUNDS_PER_KILOGRAM = 2.2046226218;
export const METERS_PER_MILE = 1609.344;

const metric = (label, canonicalUnit, units, direction, kind = "recorded") => Object.freeze({
  label,
  canonicalUnit,
  units: Object.freeze([...units]),
  direction,
  kind
});

/** Add a metric here to make it available to configurations and analytics. */
export const METRIC_DEFINITIONS = Object.freeze({
  weight: metric("Weight", "kg", ["kg", "lb"], "higher"),
  reps: metric("Repetitions", "reps", ["reps"], "higher"),
  sets: metric("Sets", "sets", ["sets"], "higher", "aggregate"),
  duration: metric("Duration", "s", ["s", "min", "h"], "higher"),
  distance: metric("Distance", "m", ["m", "km", "mi"], "higher"),
  pace: metric("Average pace", "sec/km", ["min/km", "min/mi"], "lower", "calculated"),
  speed: metric("Average speed", "m/s", ["km/h", "mph"], "higher", "calculated"),
  total_volume: metric("Total volume", "kg·reps", ["kg·reps", "lb·reps"], "higher", "calculated"),
  estimated_1rm: metric("Estimated one-rep max", "kg", ["kg", "lb"], "higher", "calculated"),
  total_reps: metric("Total repetitions", "reps", ["reps"], "higher", "calculated"),
  best_set: metric("Best set", "reps", ["reps"], "higher", "calculated"),
  total_duration: metric("Total duration", "s", ["s", "min", "h"], "higher", "calculated"),
  longest_hold: metric("Longest hold", "s", ["s", "min", "h"], "higher", "calculated"),
  heart_rate: metric("Heart rate", "bpm", ["bpm"], "contextual"),
  calories: metric("Calories", "kcal", ["kcal"], "contextual"),
  elevation: metric("Elevation", "m", ["m", "ft"], "higher"),
  cadence: metric("Cadence", "rpm", ["rpm"], "contextual"),
  power: metric("Power", "W", ["W"], "higher")
});

export const TRACKING_CATEGORIES = Object.freeze([
  "strength",
  "timed",
  "distance_time",
  "bodyweight",
  "timed_repetition"
]);

const SHARED_SUPPORTED_UNITS = Object.freeze({
  weight: ["kg", "lb"],
  distance: ["m", "km", "mi"],
  duration: ["s", "min", "h"],
  pace: ["min/km", "min/mi"],
  speed: ["km/h", "mph"],
  estimated_1rm: ["kg", "lb"],
  total_volume: ["kg·reps", "lb·reps"],
  elevation: ["m", "ft"]
});

const CATEGORY_PRESETS = Object.freeze({
  strength: {
    format: "sets",
    primaryMetrics: ["weight", "reps"],
    optionalMetrics: ["total_volume", "estimated_1rm"],
    requiredMetrics: ["weight", "reps"],
    defaultGraphMetric: "weight",
    supportsSets: true,
    supportsIntervals: false
  },
  timed: {
    format: "timed_sets",
    primaryMetrics: ["duration"],
    optionalMetrics: ["total_duration", "longest_hold"],
    requiredMetrics: ["duration"],
    defaultGraphMetric: "duration",
    supportsSets: true,
    supportsIntervals: true
  },
  distance_time: {
    format: "distance_time",
    primaryMetrics: ["distance", "duration"],
    optionalMetrics: ["pace", "speed"],
    requiredMetrics: ["distance", "duration"],
    defaultGraphMetric: "distance",
    supportsSets: false,
    supportsIntervals: true
  },
  bodyweight: {
    format: "sets",
    primaryMetrics: ["reps"],
    optionalMetrics: ["total_reps", "best_set"],
    requiredMetrics: ["reps"],
    defaultGraphMetric: "total_reps",
    supportsSets: true,
    supportsIntervals: false
  },
  timed_repetition: {
    format: "timed_repetitions",
    primaryMetrics: ["reps", "duration"],
    optionalMetrics: ["total_reps", "best_set", "total_duration"],
    requiredMetrics: ["reps"],
    defaultGraphMetric: "total_reps",
    supportsSets: true,
    supportsIntervals: true
  }
});

function unique(values) {
  return [...new Set(values)];
}

function clone(value) {
  return structuredClone(value);
}

/** Create a full exercise-owned config from a reusable category preset. */
export function createTrackingConfig(category, overrides = {}) {
  if (!Object.hasOwn(CATEGORY_PRESETS, category)) {
    throw new RangeError(`Unsupported exercise tracking category: ${category}`);
  }
  const preset = CATEGORY_PRESETS[category];
  const config = {
    version: TRACKING_CONFIG_VERSION,
    category,
    format: preset.format,
    primaryMetrics: [...preset.primaryMetrics],
    optionalMetrics: [...preset.optionalMetrics],
    requiredMetrics: [...preset.requiredMetrics],
    supportedUnits: clone(SHARED_SUPPORTED_UNITS),
    defaultGraphMetric: preset.defaultGraphMetric,
    supportsSets: preset.supportsSets,
    supportsIntervals: preset.supportsIntervals,
    allowAdditionalMetrics: true,
    ...clone(overrides)
  };
  config.primaryMetrics = unique(config.primaryMetrics || []);
  config.optionalMetrics = unique(config.optionalMetrics || []).filter(id => !config.primaryMetrics.includes(id));
  config.requiredMetrics = unique(config.requiredMetrics || []);
  config.supportedUnits = { ...clone(SHARED_SUPPORTED_UNITS), ...(config.supportedUnits || {}) };
  return config;
}

/**
 * Classify an exercise from its descriptive and structured characteristics.
 * The rules use movement concepts rather than an exercise-name allowlist, so
 * catalog additions receive a useful format automatically.
 */
export function createDefaultTrackingConfig(exercise = {}) {
  const name = String(exercise.name || "").toLowerCase();
  const descriptiveText = [exercise.description, exercise.purpose].filter(Boolean).join(" ").toLowerCase();
  const text = `${name} ${descriptiveText}`;
  const instructionText = (Array.isArray(exercise.instructions) ? exercise.instructions : [exercise.instructions]).filter(Boolean).join(" ").toLowerCase();
  const sourceCategory = String(exercise.category || "").toLowerCase();
  const equipment = String(exercise.equipment || "").toLowerCase();
  const matches = pattern => pattern.test(text);

  // Sustained static positions are most useful as duration records, even when
  // the source database labels them as strength movements.
  const staticHold = String(exercise.force || "").toLowerCase() === "static"
    || matches(/\b(plank|wall sit|isometric|static hold|stretch(?:ing)?)\b/)
    || /\b(hold|maintain) (this|that|the) position\b|\bas long as possible\b/.test(instructionText);
  const locomotion = matches(/\b(run(?:ning)?|jog(?:ging)?|walk(?:ing)?|cycl(?:e|ing)|stationary bike|exercise bike|bicycl(?:e|ing)|swim(?:ming)?|row(?:ing)?|ski(?:ing)?|elliptical|treadmill|stair(?:case|mill)|distance|lap|track)\b/);
  const cyclicalConditioning = matches(/\b(burpee|jump(?:ing)? jack|rope jump(?:ing)?|mountain climber|shadow box(?:ing)?|boxing drill|plyometric)s?\b/);
  const externalLoad = matches(/\b(weighted|dumbbell|barbell|kettlebell|cable|loaded|resistance band)\b/)
    || /^(barbell|dumbbell|kettlebells?|cable|machine|bands)$/i.test(equipment);
  const bodyOnly = /^(body only|bodyweight|none)$/i.test(equipment);

  let category;
  if (staticHold || sourceCategory === "stretching") category = "timed";
  else if (locomotion) category = "distance_time";
  else if (cyclicalConditioning || sourceCategory === "plyometrics") category = "timed_repetition";
  else if (sourceCategory === "cardio") category = "distance_time";
  else if (externalLoad) category = "strength";
  else if (bodyOnly) category = "bodyweight";
  else category = "strength";
  return createTrackingConfig(category);
}

/** Resolve an exercise's own config, falling back safely for legacy records. */
export function getExerciseTrackingConfig(exercise = {}) {
  const supplied = exercise?.trackingConfig;
  return isValidTrackingConfig(supplied) ? clone(supplied) : createDefaultTrackingConfig(exercise);
}

export function isValidMetricValue(metricId, value) {
  const definition = METRIC_DEFINITIONS[metricId];
  if (!definition) return false;
  if (typeof value === "number") return Number.isFinite(value);
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const numericValue = value.value;
  return numericValue !== undefined
    && numericValue !== null
    && numericValue !== ""
    && Number.isFinite(Number(numericValue))
    && (value.unit === undefined || definition.units.includes(value.unit) || value.unit === definition.canonicalUnit)
    && (value.source === undefined || value.source === "recorded" || value.source === "calculated");
}

export function isValidTrackingConfig(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) return false;
  if (config.version !== TRACKING_CONFIG_VERSION || !TRACKING_CATEGORIES.includes(config.category)) return false;
  if (typeof config.format !== "string" || !config.format.trim()) return false;
  if (!["primaryMetrics", "optionalMetrics", "requiredMetrics"].every(key => Array.isArray(config[key]))) return false;
  const available = unique([...config.primaryMetrics, ...config.optionalMetrics]);
  if (!available.length || available.some(id => !Object.hasOwn(METRIC_DEFINITIONS, id))) return false;
  if (config.requiredMetrics.some(id => !available.includes(id))) return false;
  if (!available.includes(config.defaultGraphMetric)) return false;
  if (typeof config.supportsSets !== "boolean" || typeof config.supportsIntervals !== "boolean") return false;
  if (typeof config.allowAdditionalMetrics !== "boolean") return false;
  if (!config.supportedUnits || typeof config.supportedUnits !== "object" || Array.isArray(config.supportedUnits)) return false;
  return Object.entries(config.supportedUnits).every(([metricId, units]) =>
    Object.hasOwn(METRIC_DEFINITIONS, metricId)
    && Array.isArray(units)
    && units.every(unit => METRIC_DEFINITIONS[metricId].units.includes(unit))
  );
}

const UNIT_FACTORS = Object.freeze({
  weight: { kg: 1, lb: 1 / POUNDS_PER_KILOGRAM },
  distance: { m: 1, km: 1000, mi: METERS_PER_MILE },
  duration: { s: 1, min: 60, h: 3600 },
  speed: { "m/s": 1, "km/h": 1 / 3.6, mph: 0.44704 },
  total_volume: { "kg·reps": 1, "lb·reps": 1 / POUNDS_PER_KILOGRAM },
  estimated_1rm: { kg: 1, lb: 1 / POUNDS_PER_KILOGRAM },
  elevation: { m: 1, ft: 0.3048 }
});

/** Convert supported metric values through a stable canonical base unit. */
export function convertMetricValue(metricId, value, fromUnit, toUnit) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) throw new TypeError("Metric value must be a finite number.");
  const definition = METRIC_DEFINITIONS[metricId];
  if (!definition) throw new RangeError(`Unknown metric: ${metricId}`);
  const isSupportedUnit = unit => definition.units.includes(unit) || unit === definition.canonicalUnit;
  if (!isSupportedUnit(fromUnit) || !isSupportedUnit(toUnit)) {
    throw new RangeError(`Unsupported ${metricId} unit conversion: ${fromUnit} to ${toUnit}`);
  }
  if (fromUnit === toUnit) return amount;

  if (metricId === "pace") {
    const secondsPerKm = fromUnit === "sec/km"
      ? amount
      : fromUnit === "min/km"
        ? amount * 60
        : amount * 60 / 1.609344;
    if (toUnit === "sec/km") return secondsPerKm;
    return toUnit === "min/km"
      ? secondsPerKm / 60
      : secondsPerKm * 1.609344 / 60;
  }
  const factors = UNIT_FACTORS[metricId];
  if (!factors) return amount;
  return amount * factors[fromUnit] / factors[toUnit];
}

function metricValue(value, defaultUnit) {
  if (value === undefined || value === null || value === "") return null;
  const parsed = typeof value === "object" && !Array.isArray(value)
    ? { value: Number(value.value), unit: value.unit || defaultUnit }
    : { value: Number(value), unit: defaultUnit };
  return Number.isFinite(parsed.value) && parsed.value >= 0 ? parsed : null;
}

function recordsForCalculation(record) {
  if (Array.isArray(record?.entries) && record.entries.length) return record.entries;
  if (Array.isArray(record?.sets)) return record.sets;
  return [];
}

function readEntryMetric(entry, metricId, fallbackUnit) {
  const source = entry?.metrics && Object.hasOwn(entry.metrics, metricId)
    ? entry.metrics[metricId]
    : entry?.[metricId];
  const unitField = `${metricId}Unit`;
  const legacyUnit = entry?.[unitField]
    || (metricId === "weight" ? (entry?.weightUnit || "kg") : fallbackUnit);
  return metricValue(source, legacyUnit);
}

function toBase(metricId, value, unit) {
  const definition = METRIC_DEFINITIONS[metricId];
  if (!definition) return null;
  return convertMetricValue(metricId, value, unit || definition.canonicalUnit, definition.canonicalUnit);
}

/**
 * Derive session-level analytics from generic metric entries or legacy sets.
 * Incomplete explicitly-uncompleted sets are ignored. Legacy records remain
 * readable because weight/reps are adapted without rewriting their saved data.
 */
export function calculateDerivedMetrics(record = {}) {
  const records = recordsForCalculation(record);
  const completedRecords = records.filter(entry => entry?.completed !== false);
  const sourceRecords = completedRecords.length ? completedRecords : [];
  const distanceValues = sourceRecords.map(entry => readEntryMetric(entry, "distance", "m")).filter(Boolean);
  const durationValues = sourceRecords.map(entry => readEntryMetric(entry, "duration", "s")).filter(Boolean);
  const repValues = sourceRecords.map(entry => readEntryMetric(entry, "reps", "reps")).filter(Boolean);
  const weightRepPairs = sourceRecords.map(entry => ({
    weight: readEntryMetric(entry, "weight", "kg"),
    reps: readEntryMetric(entry, "reps", "reps")
  })).filter(pair => pair.weight && pair.reps && pair.weight.value > 0 && pair.reps.value > 0);

  // Direct session-level metric records are supported for single-entry activities.
  if (!records.length && record.metrics && typeof record.metrics === "object") {
    const distance = readEntryMetric(record, "distance", "m");
    const duration = readEntryMetric(record, "duration", "s");
    if (distance) distanceValues.push(distance);
    if (duration) durationValues.push(duration);
    const reps = readEntryMetric(record, "reps", "reps");
    if (reps) repValues.push(reps);
  }

  const result = {};
  const distancesM = distanceValues.map(value => toBase("distance", value.value, value.unit)).filter(Number.isFinite);
  const durationsS = durationValues.map(value => toBase("duration", value.value, value.unit)).filter(Number.isFinite);
  const totalDistanceM = distancesM.reduce((sum, value) => sum + value, 0);
  const totalDurationS = durationsS.reduce((sum, value) => sum + value, 0);

  if (distancesM.length && durationsS.length && totalDistanceM > 0 && totalDurationS > 0) {
    result.pace = { value: totalDurationS / (totalDistanceM / 1000), unit: "sec/km", source: "calculated" };
    result.speed = { value: totalDistanceM / totalDurationS, unit: "m/s", source: "calculated" };
  }
  if (distancesM.length) result.total_distance = { value: totalDistanceM, unit: "m", source: "calculated" };

  if (weightRepPairs.length) {
    const volumes = weightRepPairs.map(pair => toBase("weight", pair.weight.value, pair.weight.unit) * pair.reps.value);
    result.total_volume = { value: volumes.reduce((sum, value) => sum + value, 0), unit: "kg·reps", source: "calculated" };
    const estimates = weightRepPairs.map(pair => toBase("weight", pair.weight.value, pair.weight.unit) * (1 + pair.reps.value / 30));
    result.estimated_1rm = { value: Math.max(...estimates), unit: "kg", source: "calculated" };
  }

  const totalReps = repValues.reduce((sum, item) => sum + item.value, 0);
  if (repValues.length) {
    result.total_reps = { value: totalReps, unit: "reps", source: "calculated" };
    result.best_set = { value: Math.max(...repValues.map(item => item.value)), unit: "reps", source: "calculated" };
  }

  if (durationsS.length) {
    result.total_duration = { value: totalDurationS, unit: "s", source: "calculated" };
    result.longest_hold = { value: Math.max(...durationsS), unit: "s", source: "calculated" };
  }
  if (records.length) {
    result.sets = { value: sourceRecords.length, unit: "sets", source: "calculated" };
  }
  return result;
}

/** Return whether a higher/lower value indicates improvement; null is contextual. */
export function isMetricImprovement(metricId, currentValue, previousValue) {
  const definition = METRIC_DEFINITIONS[metricId];
  const current = Number(currentValue);
  const previous = Number(previousValue);
  if (!definition || !Number.isFinite(current) || !Number.isFinite(previous)) return null;
  if (definition.direction === "higher") return current > previous;
  if (definition.direction === "lower") return current < previous;
  return null;
}

/** List metrics in their intended selector order for an exercise. */
export function getAvailableMetrics(exerciseOrConfig) {
  const config = exerciseOrConfig?.primaryMetrics
    ? exerciseOrConfig
    : getExerciseTrackingConfig(exerciseOrConfig);
  return unique([...(config.primaryMetrics || []), ...(config.optionalMetrics || [])])
    .filter(id => Object.hasOwn(METRIC_DEFINITIONS, id));
}
