# Hustle Fitness — PWA v0.10.15

A mobile-first fitness Progressive Web App. This release keeps the application files in the repository root so GitHub Pages can serve the site and service worker directly, without requiring Vite or another bundler. A tiny Node.js build script also creates `dist/` for the existing GitHub Actions Pages workflow.

## Included application areas

- Home dashboard and navigation.
- Workout sessions, starter workout, custom routine creation/editing/deletion, editable sets, completion, and local workout history.
- Food journal with user-entered calories and macro totals.
- Progress summary and recent workout history.
- Goals with categories, descriptions, progress, target, units, deadlines, check-ins, and filters.
- Settings, measurement units, local data reset, and manual/automatic PWA update checks.

## Publish to your existing GitHub repository

1. Extract this ZIP. Open the `hustle-fitness-v0.10.15` folder.
2. Upload the **contents inside that folder** to the root of your existing `Hustle_Fitness` repository, replacing files with the same names. Do not upload the outer folder as a nested folder.
3. Keep your existing `.github/workflows/deploy.yml` workflow in the repository. The included `package-lock.json` and dependency-free `npm run build` are designed to work with the existing workflow even when it runs `npm ci` and enables npm caching.
4. In GitHub, Pages should use **GitHub Actions** as its deployment source if you are using the included `deploy-pages` workflow.
5. Wait for the custom `Build and publish Hustle Fitness PWA` workflow to complete successfully.

The app files are also present at the repository root. This means a branch-root Pages deployment will serve the app files directly, including `service-worker.js`, but the recommended setup for this repository is the GitHub Actions workflow above.

### Important about the `.github` folder

The ZIP includes `.github/workflows/deploy.yml` for a complete project copy. Some browser upload flows omit dot-prefixed folders. Your existing repository already has this workflow from the previous setup, so you do not need to upload the hidden folder again to update the visible application files. The visible `deploy-workflow-reference.yml` is a readable copy of the workflow for reference only; GitHub does not execute it from the repository root.

## Verify the deployment

After Actions succeeds, these addresses should return content (not 404):

- `https://smartscalestudios.github.io/Hustle_Fitness/`
- `https://smartscalestudios.github.io/Hustle_Fitness/service-worker.js`
- `https://smartscalestudios.github.io/Hustle_Fitness/manifest.webmanifest`

The service worker is at the **published site root**, not under a `public/` directory. `scripts/build.mjs` copies it into `dist/service-worker.js` for the Pages artifact.

## Local test

Requires Node.js 20 or newer; no external packages are needed.

```bash
npm ci
npm run build
npm start
```

Open `http://localhost:4173`. To preview the generated artifact, run `npm run preview` and open the same address.

## Data and privacy

Workout, nutrition, goal, and preference data is stored in this browser's local storage using the existing `hustle-fitness:data:v1` key. This release preserves that key so existing browser data is not intentionally reset. Data does not sync across devices and is not backed up to a cloud account.

## Current limitations

This is a development PWA, not a production fitness service. There is no account system, secure backend, cloud backup, verified food database, barcode scanning, or native App Store/Play Store package. The full approved workout roadmap is documented in `docs/APPROVED_WORKOUT_REQUIREMENTS.md`; not every item in that roadmap is implemented yet.


Exercise data: see `docs/EXERCISE_DATABASE.md` for provenance, licensing, validation counts, and strict expert-verification status. Library display rules and the v0.10.15 catalog audit are documented in `docs/EXERCISE_FORMATTING_AUDIT.md`. Run `npm run test:exercise-formatting` to verify presentation rules across the complete catalog.
