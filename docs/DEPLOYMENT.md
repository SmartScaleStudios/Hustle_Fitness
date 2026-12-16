# Deployment

## GitHub Pages (recommended for the current repository)

- The app entry point and `service-worker.js` are located at the repository root.
- `package.json` has no third-party dependencies. `package-lock.json` is committed so `npm ci` and npm caching work in GitHub Actions.
- `npm run build` copies the eight deployable files into `dist/`.
- `.github/workflows/deploy.yml` installs the project, builds `dist/`, uploads the Pages artifact, and deploys it.
- When using `actions/deploy-pages`, set repository **Settings → Pages → Build and deployment → Source** to **GitHub Actions**.
- Confirm the workflow is green before testing the live site.

## Static branch deployment

The app files are also directly available at the repository root, so they can be served from a branch-root Pages configuration. The recommended current setup is the Actions workflow, not two competing deployment methods.

## PWA updates

- `service-worker.js` is deployed at `/Hustle_Fitness/service-worker.js`, at the same level as `index.html`.
- Every release increments `CACHE_VERSION` in `service-worker.js`.
- The worker precaches the root app shell, activates updates, deletes older Hustle Fitness caches, and claims open clients.
- The app checks for updates at startup and when returning to the foreground. Settings includes a manual check.
- An update can only be installed after the hosting provider has successfully published it.

## Local commands

```bash
npm ci
npm run build
npm start
```

No build-time network download or bundler is required.

## Vercel

Use `npm run build` as the build command and `dist` as the output directory.

## Capacitor

`capacitor.config.json` preserves the intended future native app identity and points to `dist`. Capacitor packages/native projects are not part of this dependency-free web release. Native setup must be added and tested when the project enters the iOS/Android phase.
