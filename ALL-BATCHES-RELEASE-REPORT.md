# Hustle Fitness v0.11.0 — All-Batches Release Report

**Release date:** December 23, 2026  
**Starting source:** User-supplied `Hustle-Fitness-v0.10.15.zip`  
**Scope:** Consolidated implementation of audit Batches 1–6, including the user's reported exercise-library freeze, full-card click target, and Progress graph requests.

## Executive summary

This release consolidates the six remediation batches into one source archive. The Exercise Library catalog no longer loads during initial module evaluation. It loads only when the Library is opened, caches its normalized data in memory, precomputes searchable text, debounces the search field, and renders 60 results at a time. Each exercise card has a full-surface button target. The Progress screen now has an interactive SVG line chart showing completed training volume by workout session, with selectable points and 1M / 3M / 6M / 1Y / All range filters. The individual exercise strength-history chart remains in Exercise Details.

## Batch completion matrix

| Batch | Scope | Implementation status |
|---|---|---|
| 1 | H01–H04 — failed-save reporting, corrupt-data recovery, stale-tab conflict protection, canonical weight units | Implemented in the carried-forward store and weight model; retained and covered by the data-integrity regression suite. |
| 2 | M01–M03, M07–M08, M15 — routine line appends, dialog cancel, decimal inputs, local date keys, display formatting, nested data validation | Implemented. Added conservative migration for recognizable legacy food dates while retaining the original string; malformed nested workout/routine records are quarantined and surfaced for recovery. |
| 3 | M04–M06, M12–M13, L01 — lazy catalog dependency, service-worker cache lifetime, safe update flow, manifest icons, install-path handling, navigation fallback | Implemented. M13 install instructions are intentionally not applicable to the planned native iOS/Android consumer release. |
| 4 | M09–M11, M14, L02–L06 — library responsiveness, modal accessibility, chart keyboard focus, server hardening, safe-area, ID fallback, pinned CI, docs, CSP | Implemented in source and regression coverage. |
| 5 | U01–U02 — Exercise Details navigation and Progress strength/progression graph request | Exercise Details can close with back/Close/Escape and restores focus; Progress gets an interactive training-volume line graph with range filters and selectable workout points. The exercise-specific strength chart is preserved. |
| 6 | Build, package, version, release verification | Versioned as 0.11.0; production build and regression checks are included in the package scripts. |

## Specific requested fixes

### Exercise Library freeze

- Removed catalog network fetch and catalog parsing from module evaluation.
- Catalog loading occurs on first Library navigation; a catalog failure is isolated to the Library and presents a retry action instead of blocking Home or Workouts.
- Search text is normalized once per exercise, rather than reassembled for each keystroke.
- Search is debounced and the DOM renders an initial 60 matches, with a Show More action for the rest.
- The catalog's normalized data is held in memory after the first successful load.

### Full exercise-card click/tap area

- The card's main button is an absolute full-card layer, not a small text-only target.
- Desktop hover and keyboard focus states remain visible; touch uses a manipulation hit target.
- Cards are single-action targets and do not contain nested buttons or other competing controls.

### Progress graph

- Adds a session-by-session SVG line graph of completed training volume, calculated from completed sets and canonical stored weights.
- Supports 1M / 3M / 6M / 1Y / All filters.
- Each point can be clicked or activated with Enter/Space. The selected point reveals the workout date, workout name, and training volume.
- Keyboard focus is restored to the replacement SVG point after selection.
- The Exercise Details strength graph remains independent and continues to display the selected exercise's heaviest completed set per workout.

## Other reliability and hardening work

- Explicitly non-submit dialog close control and decimal-friendly generic numeric fields.
- Stable local `YYYY-MM-DD` food date keys, with locale-aware conversion of recognizable legacy values and raw original date retention.
- Nested schema checks for workout exercises/sets and routine exercises; malformed records are retained in a quarantine collection and exposed through the Settings recovery panel.
- Accessible Exercise Details modal: Escape close, Tab/Shift+Tab focus containment, inert background, and focus restoration.
- Chart point keyboard focus retention for exercise and Progress graphs.
- Service-worker cache writes are attached to the fetch-event lifetime. Cached app shell is used for offline and HTTP 5xx navigations while genuine 404 responses remain visible.
- Service-worker updates wait for an explicit Apply update action and confirmation. Active workouts, open forms, focused inputs, unsaved changes, conflicts, and recovery states block reload.
- Adds 192×192 and 512×512 PNG manifest icons.
- Applies the iPhone top safe-area inset to the sticky header.
- Development server binds to loopback by default, serves only allowlisted file types, denies hidden files/folders, and rejects methods other than GET/HEAD.
- GitHub Actions references use full commit SHAs. A same-origin script CSP is declared; inline style attributes remain allowed because the current rendering uses dynamic style attributes, but `unsafe-eval` is not enabled.
- Corrected feature, database, deployment, README, and changelog content.

## Exercise database status

The bundled database has 887 imported source records, of which 872 are marked structurally complete candidates. That exceeds the 500 distinct-exercise quantity threshold. Structural checks are not professional exercise-content review: the strict expert-verified count is still 0. The release does not claim those 872 records have been validated by a qualified exercise professional.

## Files changed or added

- Runtime: `app.js`, `exercise-library.js`, `store.js`, `workouts.js`, `service-worker.js`, `styles.css`, `index.html`, `manifest.webmanifest`.
- Build and local server: `scripts/build.mjs`, `scripts/serve.mjs`.
- Automated tests: `scripts/test-batch2.mjs`, `scripts/test-data-integrity.mjs`, `scripts/test-release-metadata.mjs`, new `scripts/test-all-batches.mjs`, new `scripts/test-server-security.mjs`, and `package.json` test scripts.
- Release config: `VERSION`, `package.json`, `package-lock.json`, `.github/workflows/deploy.yml`, `deploy-workflow-reference.yml`.
- Icons: new `icon-192.png`, `icon-512.png`; manifest and build now publish both.
- Documentation: `README.md`, `CHANGELOG.md`, `docs/FEATURES.md`, `docs/DEPLOYMENT.md`, `docs/EXERCISE_DATABASE.md`, and this report.
- Generated deployment files: `dist/` is regenerated from the root source at build time.

## Verification boundary

The automated Node test suite and static source assertions cover the audit findings. The local HTTP server is exercised for asset delivery, hidden-file denial, and request-method restrictions. A local browser smoke test is also required before release handoff to check the rendered library, full-card interaction, modal close/focus behavior, and seeded Progress chart. The GitHub Pages deployment and physical iPhone Safari / Windows Chrome verification are outside this ZIP build; those cannot be marked complete until the user uploads and publishes this version and tests the deployed copy.

## Not included / future stage

- M13 iOS PWA install guidance is omitted because the user has specified native App Store distribution as the eventual direction.
- Native iOS/Android project creation, signing, packaging, store submission, and physical native-device QA are not part of this web release.
- Cloud accounts, backend synchronization, cloud backup, verified nutrition database, and future roadmap items remain outside the current architecture.
