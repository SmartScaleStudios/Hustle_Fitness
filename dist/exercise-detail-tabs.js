/**
 * Bind tab controls locally to their exercise-details overlay. Keeping this
 * interaction on the overlay avoids depending on the app-wide click router.
 */
export function activateExerciseDetailTab(screen, selectedKey) {
  const tabs = [...screen.querySelectorAll("[data-detail-tab]")];
  const panels = [...screen.querySelectorAll("[data-detail-panel]")];
  if (!tabs.some(tab => tab.dataset.detailTab === selectedKey)) return false;

  tabs.forEach(tab => {
    const active = tab.dataset.detailTab === selectedKey;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  panels.forEach(panel => {
    const active = panel.dataset.detailPanel === selectedKey;
    panel.classList.toggle("active", active);
    panel.hidden = !active;
  });
  return true;
}

export function bindExerciseDetailTabs(screen) {
  screen.querySelectorAll("[data-detail-tab]").forEach(tab => {
    tab.addEventListener("click", event => {
      event.preventDefault();
      activateExerciseDetailTab(screen, tab.dataset.detailTab);
    });
  });
}
