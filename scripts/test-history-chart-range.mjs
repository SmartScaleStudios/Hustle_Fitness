import assert from "node:assert/strict";
import { getHistoryChartView, getHistoryRangeStart } from "../history-chart-range.js";

const now = new Date(2026, 11, 31, 12, 0, 0);
const historicalSessions = [
  { id: "old", timestamp: new Date(2025, 11, 30, 12).getTime() },
  { id: "spring", timestamp: new Date(2026, 3, 30, 12).getTime() },
  { id: "summer", timestamp: new Date(2026, 6, 30, 12).getTime() },
  { id: "late-year-am", timestamp: new Date(2026, 11, 30, 9).getTime() },
  { id: "late-year-pm", timestamp: new Date(2026, 11, 30, 18).getTime() }
];

const expectedCutoffs = new Map([
  ["1w", new Date(2026, 11, 24, 12).getTime()],
  ["1m", new Date(2026, 10, 30, 12).getTime()],
  ["3m", new Date(2026, 8, 30, 12).getTime()],
  ["6m", new Date(2026, 5, 30, 12).getTime()],
  ["1y", new Date(2025, 11, 31, 12).getTime()],
  ["all", null]
]);

for (const [period, expectedCutoff] of expectedCutoffs) {
  const cutoff = getHistoryRangeStart(period, now);
  assert.equal(cutoff?.getTime() ?? null, expectedCutoff, `${period} uses the same calendar-clamped relative cutoff as Progress`);

  const exerciseView = getHistoryChartView(historicalSessions, period, now);
  const progressView = getHistoryChartView(historicalSessions, period, now);
  assert.deepEqual(exerciseView, progressView, `${period} must yield identical ranges and filtered records for both charts`);
  assert.equal(exerciseView.dateAxis.period, period);
  assert.equal(exerciseView.dateAxis.end.getTime(), now.getTime(), `${period} axis should extend through the current date`);
  assert.ok(exerciseView.sessions.every(session => expectedCutoff === null || session.timestamp >= expectedCutoff));
}

const sixMonth = getHistoryChartView(historicalSessions, "6m", now);
assert.deepEqual(sixMonth.sessions.map(session => session.id), ["summer", "late-year-am", "late-year-pm"]);
assert.equal(sixMonth.sessions.filter(session => new Date(session.timestamp).getDate() === 30 && new Date(session.timestamp).getMonth() === 11).length, 2,
  "multiple workouts on the same day must remain separate sessions");

const oneWeek = getHistoryChartView(historicalSessions, "1w", now);
assert.ok(oneWeek.sessions.every(session => session.timestamp >= new Date(2026, 11, 24, 12).getTime()));

const allTime = getHistoryChartView(historicalSessions, "all", now);
assert.equal(allTime.dateAxis.start.getTime(), historicalSessions[0].timestamp,
  "All should begin at the oldest session available to that chart");

const futureSessions = [...historicalSessions, { id: "future", timestamp: new Date(2027, 0, 2, 12).getTime() }];
const futureView = getHistoryChartView(futureSessions, "1m", now);
assert.equal(futureView.dateAxis.end.getTime(), futureSessions.at(-1).timestamp,
  "the date domain should retain the prior Progress behavior for future-dated sessions");

console.log("Shared Exercise Details / Progress relative-date range tests passed.");
