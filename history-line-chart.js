/**
 * Shared renderer for Hustle Fitness' selectable time-series charts.
 *
 * Exercise Details and Progress pass different metrics and detail labels, but use
 * this exact SVG geometry, responsive sizing, marker treatment, and interaction
 * behavior so the graphs stay visually and functionally consistent.
 */
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

export function renderHistoryLineChart(target, {
  sessions,
  selectedSessionId,
  axisTitle,
  ariaLabel,
  pointDescription,
  selectedDetails,
  formatValue = value => String(value),
  onSelect,
  restorePointFocus = false
}) {
  if (!target || !Array.isArray(sessions) || sessions.length === 0) return;

  const validSessions = sessions.filter(session =>
    session && session.id != null && session.date instanceof Date &&
    Number.isFinite(session.date.getTime()) && Number.isFinite(Number(session.chartValue))
  );
  if (!validSessions.length) return;

  const selected = validSessions.find(session => String(session.id) === String(selectedSessionId)) || validSessions.at(-1);
  const maximumValue = Math.max(0, ...validSessions.map(session => Number(session.chartValue)));
  const magnitude = maximumValue > 0 ? 10 ** Math.floor(Math.log10(maximumValue)) : 1;
  const axisStep = magnitude / 5;
  const axisMaximum = maximumValue > 0 ? Math.ceil(maximumValue / axisStep) * axisStep : 1;
  const middleTick = axisMaximum / 2;

  // Measure the rendered chart container, not a fixed point-count width. Both
  // charts therefore use the same full-width layout on phones and desktops.
  const availableWidth = Math.max(320, Math.floor(
    target.clientWidth || target.parentElement?.clientWidth || 360
  ));
  const chartWidth = Math.max(240, availableWidth - 38);
  const chartHeight = 180;
  const plotLeft = 42;
  const plotRight = chartWidth - 18;
  const plotTop = 14;
  const plotBottom = 144;
  const xFor = index => validSessions.length === 1
    ? (plotLeft + plotRight) / 2
    : plotLeft + index * (plotRight - plotLeft) / (validSessions.length - 1);
  const yFor = value => plotBottom - (Number(value) / axisMaximum) * (plotBottom - plotTop);
  const points = validSessions.map((session, index) => ({
    session,
    x: xFor(index),
    y: yFor(session.chartValue)
  }));
  const linePath = points.map((point, index) =>
    `${index ? "L" : "M"} ${point.x} ${point.y}`
  ).join(" ");
  const fullDate = date => date.toLocaleDateString(undefined, {
    year: "numeric", month: "long", day: "numeric"
  });
  const shortDate = date => date.toLocaleDateString(undefined, {
    month: "short", day: "numeric"
  });
  const detailRows = typeof selectedDetails === "function" ? selectedDetails(selected) : [];

  target.innerHTML = `
    <div class="exercise-history-chart-axis-title">${escapeHTML(axisTitle)}</div>
    <div class="exercise-history-line-chart-scroll" aria-label="${escapeHTML(ariaLabel)}">
      <div class="exercise-history-line-chart">
        <div class="exercise-history-line-y-axis" aria-hidden="true">
          <span>${escapeHTML(formatValue(axisMaximum))}</span>
          <span>${escapeHTML(formatValue(middleTick))}</span>
          <span>0</span>
        </div>
        <svg class="exercise-history-line-svg" viewBox="0 0 ${chartWidth} ${chartHeight}" role="group" aria-label="${escapeHTML(ariaLabel)}">
          <line x1="${plotLeft}" y1="${plotTop}" x2="${plotRight}" y2="${plotTop}" class="exercise-history-line-grid"/>
          <line x1="${plotLeft}" y1="${(plotTop + plotBottom) / 2}" x2="${plotRight}" y2="${(plotTop + plotBottom) / 2}" class="exercise-history-line-grid"/>
          <line x1="${plotLeft}" y1="${plotBottom}" x2="${plotRight}" y2="${plotBottom}" class="exercise-history-line-grid"/>
          <path d="${linePath}" class="exercise-history-line-path"/>
          ${points.map(({ session, x, y }) => {
            const isSelected = String(session.id) === String(selected.id);
            const description = pointDescription(session, fullDate, formatValue);
            return `<circle class="exercise-history-line-point" cx="${x}" cy="${y}" r="13" data-line-session-id="${escapeHTML(session.id)}" role="button" tabindex="0" aria-pressed="${isSelected}" aria-label="${escapeHTML(description)}"><title>${escapeHTML(description)}</title></circle><circle class="exercise-history-line-point-visual ${isSelected ? "selected" : ""}" cx="${x}" cy="${y}" r="${isSelected ? 6 : 4.5}" aria-hidden="true"/>`;
          }).join("")}
        </svg>
        <div class="exercise-history-line-dates">
          ${points.map(({ session }) => `<time datetime="${session.date.toISOString()}">${escapeHTML(shortDate(session.date))}</time>`).join("")}
        </div>
      </div>
    </div>
    <div class="exercise-history-axis-caption">Workout Date</div>
    <div class="exercise-history-selected" aria-live="polite">
      ${detailRows.map(row => `<div><span>${escapeHTML(row.label)}</span><strong>${escapeHTML(row.value)}</strong></div>`).join("")}
    </div>`;

  // Use the same large transparent hit target and direct handlers in both charts.
  target.querySelectorAll("[data-line-session-id]").forEach(point => {
    const selectPoint = event => {
      event.preventDefault();
      event.stopPropagation();
      onSelect?.(point.dataset.lineSessionId);
    };
    point.addEventListener("click", selectPoint);
    point.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      selectPoint(event);
    });
  });

  const selectedPoint = target.querySelector('[data-line-session-id][aria-pressed="true"]');
  if (selectedPoint && restorePointFocus) selectedPoint.focus({ preventScroll: true });
}
