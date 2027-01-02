/**
 * Shared daily aggregation for the Progress dashboard and individual exercise
 * progression charts. This operates on chart-only copies and never mutates the
 * original workout/history records.
 */
const ADDITIVE_METRICS = new Set([
  "distance",
  "duration",
  "total_distance",
  "total_duration",
  "total_reps",
  "total_volume"
]);

function getLocalCalendarDay(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Reduce one chart's session records to exactly one point per local calendar day.
 * Peak metrics (including weight) use the highest value; additive metrics retain
 * their daily total across sessions. The selected source record supplies the
 * workout label, while the point ID is stable for that calendar day.
 *
 * @param {Array<object>} sessions Chronological or unordered chart-session copies.
 * @param {string} metricId Selected metric identifier.
 * @param {string} valueKey Numeric field containing the chart value.
 * @returns {Array<object>} Chronologically sorted daily chart points.
 */
export function aggregateDailyProgression(sessions, metricId, valueKey = "value") {
  if (!Array.isArray(sessions)) return [];

  const grouped = new Map();
  for (const session of sessions) {
    if (!session || !Number.isFinite(Number(session.timestamp))) continue;
    const timestamp = Number(session.timestamp);
    const date = session.date instanceof Date ? session.date : new Date(timestamp);
    if (!Number.isFinite(date.getTime())) continue;
    const value = Number(session[valueKey]);
    if (!Number.isFinite(value)) continue;

    const dateKey = getLocalCalendarDay(date);
    if (!grouped.has(dateKey)) grouped.set(dateKey, []);
    grouped.get(dateKey).push({ ...session, timestamp, date, [valueKey]: value });
  }

  const additive = ADDITIVE_METRICS.has(metricId);
  return [...grouped.entries()].map(([dateKey, daySessions]) => {
    const representative = daySessions.reduce((best, session) => {
      if (!best) return session;
      const currentValue = Number(session[valueKey]);
      const bestValue = Number(best[valueKey]);
      if (additive) return session.timestamp > best.timestamp ? session : best;
      return currentValue > bestValue || (currentValue === bestValue && session.timestamp > best.timestamp)
        ? session
        : best;
    }, null);

    const dailyValue = additive
      ? daySessions.reduce((sum, session) => sum + Number(session[valueKey]), 0)
      : Number(representative[valueKey]);
    const [year, month, day] = dateKey.split("-").map(Number);
    const latestTimestamp = Math.max(...daySessions.map(session => session.timestamp));

    return {
      ...representative,
      id: `day-${dateKey}`,
      date: new Date(year, month - 1, day, 12),
      timestamp: latestTimestamp,
      dateKey,
      sessionCount: daySessions.length,
      name: additive && daySessions.length > 1
        ? `${daySessions.length} workouts`
        : representative.name,
      [valueKey]: dailyValue
    };
  }).sort((left, right) => left.timestamp - right.timestamp);
}
