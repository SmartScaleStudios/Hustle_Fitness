# Changelog

## 0.7.0 — Simplified, root-served PWA and deployment

- Flattened the web runtime to the repository root so GitHub Pages can serve `service-worker.js` at the correct address without a Vite `public/` copy step.
- Replaced the Vite build with a dependency-free Node build script that copies the static app to `dist/`.
- Added a real `package-lock.json` so `npm ci` and GitHub Actions npm caching do not fail before the build.
- Kept the existing local-storage key to preserve browser data across this update.
- Improved update detection and update-button status handling.
- Updated app version, manifest, cache version, and deployment documentation.

## 0.6.2 and earlier

See the previous release notes preserved in the project history.
