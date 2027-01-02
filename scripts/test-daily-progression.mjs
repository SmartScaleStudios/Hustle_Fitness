import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { aggregateDailyProgression } from "../progression-history.js";

function session(id, date, value, extras = {}) {
  const parsed = new Date(date);
  return {
    id,
    timestamp: parsed.getTime(),
    date: parsed,
    name: id,
    ...extras,
    value
  };
}

// The individual exercise chart receives records for one selected exercise.
// Several workouts on one calendar day must collapse to the day's highest load.
const exerciseHistory = [
  session("jan-1-100", "2027-01-01T08:00:00", 100),
  session("jan-1-115", "2027-01-01T10:00:00", 115),
  session("jan-1-110", "2027-01-01T13:00:00", 110),
  session("jan-1-125", "2027-01-01T19:00:00", 125),
  session("jan-2-130", "2027-01-02T09:00:00", 130)
];
const originalExerciseHistory = structuredClone(exerciseHistory);
const exerciseDaily = aggregateDailyProgression(exerciseHistory, "weight", "value");
assert.equal(exerciseDaily.length, 2, "individual exercise history contains one point per calendar day");
assert.deepEqual(exerciseDaily.map(point => point.value), [125, 130], "each day displays its highest recorded weight");
assert.deepEqual(exerciseDaily.map(point => point.sessionCount), [4, 1], "same-day workout count is retained as chart metadata");
assert.equal(exerciseDaily[0].name, "jan-1-125", "the daily maximum's source workout supplies the point details");
assert.ok(exerciseDaily[0].id.startsWith("day-2027-01-01"), "daily chart point has a stable calendar-day identity");
assert.deepEqual(exerciseHistory, originalExerciseHistory, "chart aggregation never mutates original workout records");

// The main Progress graph uses the same aggregator with its own metric-value field.
const progressHistory = [
  { ...session("morning", "2027-01-01T07:00:00", undefined), metricValue: 100, value: undefined },
  { ...session("midday", "2027-01-01T12:00:00", undefined), metricValue: 125, value: undefined },
  { ...session("evening", "2027-01-01T19:00:00", undefined), metricValue: 110, value: undefined },
  { ...session("next-day", "2027-01-02T07:00:00", undefined), metricValue: 135, value: undefined }
];
const progressDaily = aggregateDailyProgression(progressHistory, "weight", "metricValue");
assert.equal(progressDaily.length, 2, "main Progress history contains one point per calendar day");
assert.deepEqual(progressDaily.map(point => point.metricValue), [125, 135], "main Progress history selects the highest daily weight");
assert.equal(progressDaily[0].name, "midday", "main Progress daily maximum retains matching workout detail");

// Additive performance metrics remain meaningful when multiple workouts happen
// on the same day: daily volume, distance, repetitions, and duration are summed.
const dailyVolume = aggregateDailyProgression([
  { ...session("volume-a", "2027-01-03T08:00:00", 1250), metricValue: 1250 },
  { ...session("volume-b", "2027-01-03T18:00:00", 2100), metricValue: 2100 }
], "total_volume", "metricValue");
assert.equal(dailyVolume.length, 1);
assert.equal(dailyVolume[0].metricValue, 3350, "daily training volume sums all sessions");
assert.equal(dailyVolume[0].name, "2 workouts", "daily additive tooltip identifies grouped sessions");

const dailyDistance = aggregateDailyProgression([
  session("distance-a", "2027-01-04T08:00:00", 2.5),
  session("distance-b", "2027-01-04T18:00:00", 3.25)
], "distance", "value");
assert.equal(dailyDistance[0].value, 5.75, "daily distance totals multiple workouts");

// Input may arrive out of order; the resulting line-chart points are chronological.
const reordered = aggregateDailyProgression([
  session("later", "2027-01-06T11:00:00", 150),
  session("earlier", "2027-01-05T11:00:00", 140)
], "weight", "value");
assert.deepEqual(reordered.map(point => point.dateKey), ["2027-01-05", "2027-01-06"]);

// Same exercise names are already filtered by the exercise-history builder;
// separate invocations must not leak values into one another.
const otherExerciseDaily = aggregateDailyProgression([
  session("other-exercise", "2027-01-01T12:00:00", 250)
], "weight", "value");
assert.equal(otherExerciseDaily[0].value, 250);
assert.equal(exerciseDaily[0].value, 125, "separate exercise histories remain isolated");

const appSource = await readFile(new URL("../app.js", import.meta.url), "utf8");
assert.match(appSource, /aggregateDailyProgression\(sessions, metricId, "value"\)/,
  "individual exercise history must pass through the shared daily aggregator");
assert.match(appSource, /aggregateDailyProgression\(store\.state\.workouts[\s\S]*?metricId, "metricValue"\)/,
  "the main Progress chart must pass through the same daily aggregator");

console.log("Daily progression aggregation tests passed for both wired chart paths, peak weights, additive metrics, sorting, and data immutability.");
