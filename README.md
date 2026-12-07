# Hustle Fitness — Web Foundation v0.4.0

A mobile-first HTML, CSS, and JavaScript Progressive Web App (PWA). This is the new official application foundation. The same web application is intended to be packaged for iOS and Android using Capacitor after native testing and release preparation.

## Current implementation scope

- Responsive application shell and navigation for Home, Workouts, Nutrition, Progress, Goals, and Profile.
- Active workout session with starter workout, exercise add/remove, set add/remove, editable weight/reps, set completion, elapsed timer, finish/discard confirmation, and local autosave.
- Local food log with calories and macro totals.
- Goal creation, progress updates, and deletion.
- Basic training history and summary metrics.
- Installable PWA manifest and service worker.
- GitHub Actions deployment workflow and Vercel configuration.
- Capacitor configuration for a future native iOS/Android wrapper.

## Run locally

Requires Node.js 20 or newer.

```bash
npm install
npm run start
```

Open the local address printed by Vite. To create a production web build:

```bash
npm run build
npm run preview
```

## GitHub Pages

1. Put the contents of this project in the root of the `Hustle_Fitness` repository.
2. Set repository **Settings → Pages → Build and deployment → Source** to **GitHub Actions**.
3. Push/commit to `main` (or `master`).
4. Check the **Actions** tab. The Pages workflow must complete successfully before the website is considered deployed.
5. The configured repository base path is `/Hustle_Fitness/`. If the repository name changes, update `vite.config.js`.

## Vercel

Import the GitHub repository into Vercel. The included `vercel.json` uses `npm run build` and publishes `dist`.

## Capacitor native packaging (later release stage)

After the web build is verified and native capabilities are implemented/tested:

```bash
npm install
npm run build
npx cap add ios
npx cap add android
npx cap sync
```

iOS builds require macOS and Xcode. App Store submission also requires Apple Developer membership, signing, privacy disclosures, device testing, and App Review. The same applies to Android with Android Studio and Google Play release requirements.

## Data and privacy warning

This development build stores workout, nutrition, and goal information in the browser's local storage. It does **not** provide accounts, encrypted cloud storage, backup, or cross-device synchronization. Do not use it as a production personal-data service until a secure backend, authentication, authorization, data export/deletion, privacy policy, and security review are implemented.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Features and roadmap](docs/FEATURES.md)
- [Data model](docs/DATABASE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Changelog](CHANGELOG.md)
- [Approved workout requirements](docs/APPROVED_WORKOUT_REQUIREMENTS.md)

## Versioning

Semantic versioning is used. The `0.x` series is pre-release development and is not a public production release.
