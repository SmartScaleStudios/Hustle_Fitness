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

function startOfLocalDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function getDateTickGranularity(period, start, end) {
  if (period === "1m") return "weekly";
  if (period === "3m" || period === "6m") return "monthly";
  if (period === "1y") return "quarterly";

  const spanDays = Math.max(0, (end.getTime() - start.getTime()) / 86400000);
  if (spanDays >= 730) return "yearly";
  if (spanDays >= 365) return "quarterly";
  return "monthly";
}

function firstDateTick(start, granularity, includeStartBoundary = false) {
  const day = startOfLocalDay(start);
  if (granularity === "weekly") return day;

  if (granularity === "monthly") {
    const tick = new Date(day.getFullYear(), day.getMonth(), 1);
    if (tick < day && !includeStartBoundary) tick.setMonth(tick.getMonth() + 1);
    return tick;
  }

  if (granularity === "quarterly") {
    const quarterMonth = Math.floor(day.getMonth() / 3) * 3;
    const tick = new Date(day.getFullYear(), quarterMonth, 1);
    if (tick < day && !includeStartBoundary) tick.setMonth(tick.getMonth() + 3);
    return tick;
  }

  const tick = new Date(day.getFullYear(), 0, 1);
  if (tick < day && !includeStartBoundary) tick.setFullYear(tick.getFullYear() + 1);
  return tick;
}

function advanceDateTick(date, granularity) {
  const next = new Date(date);
  if (granularity === "weekly") next.setDate(next.getDate() + 7);
  else if (granularity === "monthly") next.setMonth(next.getMonth() + 1);
  else if (granularity === "quarterly") next.setMonth(next.getMonth() + 3);
  else next.setFullYear(next.getFullYear() + 1);
  return next;
}

function formatAdaptiveDateTick(date, granularity, start, end) {
  if (granularity === "weekly") {
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }
  if (granularity === "yearly") return String(date.getFullYear());

  const spansYears = start.getFullYear() !== end.getFullYear();
  return date.toLocaleDateString(undefined, spansYears
    ? { month: "short", year: "2-digit" }
    : { month: "short" });
}

function buildAdaptiveDateTicks(dateAxis, chartWidth, plotLeft, plotRight) {
  const start = new Date(dateAxis.start);
  const end = new Date(dateAxis.end);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end < start) return [];

  const granularity = getDateTickGranularity(dateAxis.period, start, end);
  const domainSpan = end.getTime() - start.getTime();
  const ticks = [];
  let tick = firstDateTick(start, granularity, dateAxis.period === "all");

  // Calendar-based intervals keep labels meaningful as the user changes filters.
  // The guard also protects against malformed dates or unexpectedly long histories.
  for (let count = 0; tick <= end && count < 120; count += 1) {
    const ratio = domainSpan === 0 ? 0.5 : (tick.getTime() - start.getTime()) / domainSpan;
    const x = plotLeft + Math.max(0, Math.min(1, ratio)) * (plotRight - plotLeft);
    ticks.push({ date: new Date(tick), x, label: formatAdaptiveDateTick(tick, granularity, start, end) });
    tick = advanceDateTick(tick, granularity);
  }

  // Very short all-time histories can fall between calendar boundaries. Show
  // their actual endpoints instead of leaving the date axis blank.
  if (!ticks.length) {
    const fallbackDates = domainSpan === 0 ? [start] : [start, end];
    fallbackDates.forEach(date => {
      const label = domainSpan <= 31 * 86400000
        ? date.toLocaleDateString(undefined, { month: "short", day: "numeric" })
        : date.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
      const ratio = domainSpan === 0 ? 0.5 : (date.getTime() - start.getTime()) / domainSpan;
      ticks.push({
        date: new Date(date),
        x: plotLeft + ratio * (plotRight - plotLeft),
        label
      });
    });
  }

  // A label should identify a unique calendar position, even across a year boundary.
  const labelCounts = new Map();
  ticks.forEach(item => labelCounts.set(item.label, (labelCounts.get(item.label) || 0) + 1));
  ticks.forEach(item => {
    if (labelCounts.get(item.label) > 1) {
      item.label = item.date.toLocaleDateString(undefined, {
        month: "short", day: granularity === "weekly" ? "numeric" : undefined, year: "2-digit"
      });
    }
  });

  return ticks.filter((item, index, all) =>
    all.findIndex(candidate => candidate.date.getTime() === item.date.getTime()) === index
  ).map(item => ({
    ...item,
    position: chartWidth > 0 ? (item.x / chartWidth) * 100 : 0
  }));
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
  restorePointFocus = false,
  dateAxis = null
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
  const dateAxisStart = dateAxis ? new Date(dateAxis.start).getTime() : NaN;
  const dateAxisEnd = dateAxis ? new Date(dateAxis.end).getTime() : NaN;
  const hasDateAxis = Boolean(dateAxis && Number.isFinite(dateAxisStart) &&
    Number.isFinite(dateAxisEnd) && dateAxisEnd >= dateAxisStart);
  const dateAxisSpan = dateAxisEnd - dateAxisStart;
  const xForIndex = index => validSessions.length === 1
    ? (plotLeft + plotRight) / 2
    : plotLeft + index * (plotRight - plotLeft) / (validSessions.length - 1);
  const xForDate = session => {
    const timestamp = Number.isFinite(Number(session.timestamp))
      ? Number(session.timestamp)
      : session.date.getTime();
    const ratio = dateAxisSpan === 0 ? 0.5 : (timestamp - dateAxisStart) / dateAxisSpan;
    return plotLeft + Math.max(0, Math.min(1, ratio)) * (plotRight - plotLeft);
  };
  const yFor = value => plotBottom - (Number(value) / axisMaximum) * (plotBottom - plotTop);
  const points = validSessions.map((session, index) => ({
    session,
    x: hasDateAxis ? xForDate(session) : xForIndex(index),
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
  const adaptiveTicks = hasDateAxis
    ? buildAdaptiveDateTicks(dateAxis, chartWidth, plotLeft, plotRight)
    : [];
  const dateLabelsMarkup = hasDateAxis
    ? `<div class="exercise-history-line-dates is-adaptive" aria-label="Date markers for selected timeframe">
        ${adaptiveTicks.map((tick, index) => {
          const alignment = adaptiveTicks.length > 1 && index === 0 ? "tick-start"
            : adaptiveTicks.length > 1 && index === adaptiveTicks.length - 1 ? "tick-end" : "";
          return `<time class="${alignment}" datetime="${tick.date.toISOString()}" style="left:${tick.position.toFixed(3)}%">${escapeHTML(tick.label)}</time>`;
        }).join("")}
      </div>`
    : `<div class="exercise-history-line-dates">
        ${points.map(({ session }) => `<time datetime="${session.date.toISOString()}">${escapeHTML(shortDate(session.date))}</time>`).join("")}
      </div>`;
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
          <rect class="exercise-history-line-interaction-surface" x="${plotLeft}" y="${plotTop}" width="${plotRight - plotLeft}" height="${plotBottom - plotTop}"/>
          <line x1="${plotLeft}" y1="${plotTop}" x2="${plotRight}" y2="${plotTop}" class="exercise-history-line-grid"/>
          <line x1="${plotLeft}" y1="${(plotTop + plotBottom) / 2}" x2="${plotRight}" y2="${(plotTop + plotBottom) / 2}" class="exercise-history-line-grid"/>
          <line x1="${plotLeft}" y1="${plotBottom}" x2="${plotRight}" y2="${plotBottom}" class="exercise-history-line-grid"/>
          <line class="exercise-history-line-indicator" data-line-indicator visibility="hidden" x1="${selected.x}" y1="${plotTop}" x2="${selected.x}" y2="${plotBottom}" aria-hidden="true"/>
          <path d="${linePath}" class="exercise-history-line-path"/>
          ${points.map(({ session, x, y }) => {
            const isSelected = String(session.id) === String(selected.id);
            const description = pointDescription(session, fullDate, formatValue);
            return `<circle class="exercise-history-line-point" cx="${x}" cy="${y}" r="13" data-chart-x="${x}" data-line-session-id="${escapeHTML(session.id)}" role="button" tabindex="0" aria-pressed="${isSelected}" aria-label="${escapeHTML(description)}"><title>${escapeHTML(description)}</title></circle><circle class="exercise-history-line-point-visual ${isSelected ? "selected" : ""}" data-line-point-visual-id="${escapeHTML(session.id)}" cx="${x}" cy="${y}" r="${isSelected ? 6 : 4.5}" aria-hidden="true"/>`;
          }).join("")}
        </svg>
        ${dateLabelsMarkup}
      </div>
    </div>
    <div class="exercise-history-axis-caption">Workout Date</div>
    <div class="exercise-history-selected" aria-live="polite">
      ${detailRows.map(row => `<div><span>${escapeHTML(row.label)}</span><strong>${escapeHTML(row.value)}</strong></div>`).join("")}
    </div>`;

  // Update selection in-place while dragging. Calling onSelect for every move would
  // rebuild the SVG and interrupt pointer capture, so the app callback is committed
  // once when the gesture ends.
  const svg = target.querySelector(".exercise-history-line-svg");
  const selectedDetailsElement = target.querySelector(".exercise-history-selected");
  let activeSession = selected;
  let suppressNextPointerClick = false;
  let activePointer = null;

  const renderDetailRows = session => {
    const rows = typeof selectedDetails === "function" ? selectedDetails(session) : [];
    return rows.map(row => `<div><span>${escapeHTML(row.label)}</span><strong>${escapeHTML(row.value)}</strong></div>`).join("");
  };

  const updateIndicatorPosition = session => {
    if (!session) return;
    const indicator = svg?.querySelector("[data-line-indicator]");
    const selectedPoint = points.find(point => String(point.session.id) === String(session.id));
    if (!indicator || !selectedPoint) return;
    indicator.setAttribute("x1", String(selectedPoint.x));
    indicator.setAttribute("x2", String(selectedPoint.x));
  };

  const updateLocalSelection = session => {
    if (!session) return;
    activeSession = session;
    const selectedId = String(session.id);
    svg?.querySelectorAll("[data-line-session-id]").forEach(point => {
      const isSelected = String(point.dataset.lineSessionId) === selectedId;
      point.setAttribute("aria-pressed", String(isSelected));
      const description = pointDescription(sessionById.get(String(point.dataset.lineSessionId)), fullDate, formatValue);
      point.setAttribute("aria-label", description);
      const title = point.querySelector("title");
      if (title) title.textContent = description;
    });
    svg?.querySelectorAll("[data-line-point-visual-id]").forEach(marker => {
      const isSelected = String(marker.dataset.linePointVisualId) === selectedId;
      marker.classList.toggle("selected", isSelected);
      marker.setAttribute("r", isSelected ? "6" : "4.5");
    });
    updateIndicatorPosition(session);
    if (selectedDetailsElement) selectedDetailsElement.innerHTML = renderDetailRows(session);
  };

  const pointForPointer = (event, allowOutsideY = false) => {
    const rect = svg?.getBoundingClientRect?.();
    if (!rect || !rect.width || !rect.height) return null;
    const chartX = ((event.clientX - rect.left) / rect.width) * chartWidth;
    const chartY = ((event.clientY - rect.top) / rect.height) * chartHeight;
    if (!allowOutsideY && (chartX < plotLeft || chartX > plotRight || chartY < plotTop || chartY > plotBottom)) return null;
    const clampedX = Math.max(plotLeft, Math.min(plotRight, chartX));
    return points.reduce((nearest, point) =>
      !nearest || Math.abs(point.x - clampedX) < Math.abs(nearest.x - clampedX) ? point : nearest, null);
  };

  const beginPointer = event => {
    if (event.isPrimary === false || (event.button != null && event.button !== 0)) return;
    const point = pointForPointer(event);
    if (!point) return;
    activePointer = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      didDrag: false
    };
    // Position the guide from this pointer-down immediately. Otherwise the first
    // frame can briefly show the previously selected point's X position until a
    // drag event arrives. Selection itself remains committed by the normal click
    // handler on tap, or by the drag handler once horizontal movement begins.
    updateIndicatorPosition(point.session);
    // The guide is a temporary interaction aid: show it only while a pointer is
    // held over the plot. The selected marker and detail card remain persistent.
    svg?.querySelector("[data-line-indicator]")?.setAttribute("visibility", "visible");
    // Capture on the original target so a simple tap on a dot still produces its
    // normal click. Once movement starts, pointer events remain routed to the chart.
    try { event.target?.setPointerCapture?.(event.pointerId); } catch { /* capture is optional */ }
  };

  const movePointer = event => {
    if (!activePointer || (activePointer.id != null && event.pointerId !== activePointer.id)) return;
    const horizontalMovement = Math.abs(event.clientX - activePointer.startX);
    const verticalMovement = Math.abs(event.clientY - activePointer.startY);
    // Prefer true horizontal gestures. This leaves vertical finger movement to
    // the browser's pan-y behavior so the page can still scroll over the chart.
    if (horizontalMovement >= 5 && horizontalMovement > verticalMovement * 1.15) {
      activePointer.didDrag = true;
    }
    if (!activePointer.didDrag) return;
    const point = pointForPointer(event, true);
    if (!point) return;
    if (String(point.session.id) !== String(activeSession.id)) updateLocalSelection(point.session);
  };

  const finishPointer = (event, cancelled = false) => {
    if (!activePointer || (activePointer.id != null && event.pointerId !== activePointer.id)) return;
    if (!cancelled && activePointer.didDrag) movePointer(event);
    const gesture = activePointer;
    activePointer = null;
    // Hide the guide on release/cancel without changing the selected dot or its
    // displayed details, which intentionally remain selected after the gesture.
    svg?.querySelector("[data-line-indicator]")?.setAttribute("visibility", "hidden");
    if (gesture.didDrag) {
      if (!cancelled) {
        suppressNextPointerClick = true;
        // A pointer-generated click follows pointerup. Suppress only that click so
        // dragging does not trigger a second render; keyboard clicks remain untouched.
        setTimeout(() => { suppressNextPointerClick = false; }, 0);
      }
      onSelect?.(activeSession.id);
    }
    if (!cancelled) {
      try { event.target?.releasePointerCapture?.(event.pointerId); } catch { /* already released */ }
    }
  };

  if (svg) {
    svg.addEventListener("pointerdown", beginPointer);
    svg.addEventListener("pointermove", movePointer);
    svg.addEventListener("pointerup", event => finishPointer(event));
    svg.addEventListener("pointercancel", event => finishPointer(event, true));
    svg.addEventListener("click", event => {
      if (!suppressNextPointerClick) return;
      event.preventDefault();
      event.stopPropagation();
      suppressNextPointerClick = false;
    }, true);
  }

  // Use the same large transparent hit target and direct handlers in both charts.
  const sessionById = new Map(validSessions.map(session => [String(session.id), session]));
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
