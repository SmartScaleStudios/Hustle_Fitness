/**
 * Shared relative-date filtering and X-axis domain for Exercise Details and
 * Progress. Keeping this calculation in one place prevents the two charts'
 * 1M / 3M / 6M / 1Y / All filters from drifting apart.
 */
export function getHistoryRangeStart(period, now = new Date()) {
  if (period === "1w") {
    const cutoff = new Date(now);
    cutoff.setDate(cutoff.getDate() - 7);
    return cutoff;
  }
  const monthsByPeriod = { "1m": 1, "3m": 3, "6m": 6, "1y": 12 };
  const months = monthsByPeriod[period];
  if (!months) return null;

  // Clamp the day after moving back a calendar month (e.g. March 31 -> February 28).
  const cutoff = new Date(now);
  const originalDay = cutoff.getDate();
  cutoff.setDate(1);
  cutoff.setMonth(cutoff.getMonth() - months);
  const finalDay = new Date(cutoff.getFullYear(), cutoff.getMonth() + 1, 0).getDate();
  cutoff.setDate(Math.min(originalDay, finalDay));
  return cutoff;
}

/**
 * Return the filtered sessions and matching calendar domain for either chart.
 * Callers provide chronologically sorted sessions, as both existing history
 * builders already do. The end boundary matches Progress' prior behavior by
 * extending through today, or through the latest session if it is future-dated.
 */
export function getHistoryChartView(history, period, now = new Date()) {
  const records = Array.isArray(history) ? history : [];
  const rangeStart = getHistoryRangeStart(period, now);
  const sessions = records.filter(session =>
    session && Number.isFinite(Number(session.timestamp)) &&
    (!rangeStart || Number(session.timestamp) >= rangeStart.getTime())
  );
  const firstTimestamp = records[0]?.timestamp;
  const lastTimestamp = records.at(-1)?.timestamp;
  const axisStart = rangeStart || new Date(firstTimestamp ?? now.getTime());
  const axisEnd = new Date(Math.max(now.getTime(), lastTimestamp ?? now.getTime()));

  return {
    sessions,
    dateAxis: { period, start: axisStart, end: axisEnd }
  };
}
