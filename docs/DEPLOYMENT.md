# Deployment

## GitHub Pages (current static deployment)

- `index.html` and `service-worker.js` are at the site root so the worker scope matches the published application path.
- `npm run build` copies the public app modules and the complete `data/` directory into `dist/`. The generated directory is not stored in the source ZIP; it is recreated for every build and by GitHub Actions before deployment.
- The GitHub Actions workflow builds `dist/`, uploads it as the Pages artifact, and deploys it.
- Workflow actions are pinned to reviewed full commit SHAs. Refresh those pins through a documented review process rather than switching back to movable tags.
- Set repository **Settings → Pages → Build and deployment → Source** to **GitHub Actions**.
- Confirm the deployment workflow is green before testing the published app.

## PWA updates and offline behavior

- The service worker is deployed alongside `index.html` and its cache version increments with each app release.
- The worker precaches the application shell and exercise dataset, keeps cache writes alive with `event.waitUntil()`, uses the cached shell for offline navigation and server-side 5xx failures, and preserves genuine 404 responses.
- The app checks for updates at startup and when returning to the foreground. Settings includes a manual update check.
- A new worker is not activated automatically. The user must choose **Apply update**, confirm the reload, and be in a safe state: no active workout, open entry form, focused edit field, unsaved write, recovery state, or data conflict.
- M13 install instructions are intentionally not expanded here; the product roadmap targets native iOS and Android distribution rather than relying on PWA installation as the final consumer release.

## Security and local development

- `index.html` declares a same-origin script policy and restrictive document CSP. Inline styles remain allowed because the current UI emits carefully constrained dynamic style attributes; `unsafe-eval` is not permitted.
- The Node development server binds to `127.0.0.1` by default, accepts only GET/HEAD, serves a restricted public-file extension set, and denies dotfiles and hidden directories. Set `HOST` explicitly only when network exposure is intended.
- This development server is not a production host. Hosting-provider response headers may require separate configuration; the HTML CSP meta policy is the in-document baseline.

## Local commands

```bash
npm ci
npm test
npm run validate:exercises
npm run build
npm start
```

The server opens at `http://127.0.0.1:4173`. To preview generated files, use `npm run preview`.

## Vercel

Use `npm run build` as the build command and `dist` as the output directory.

## Capacitor / native app

`capacitor.config.json` preserves the intended future native app identity and points to `dist`. Capacitor packages and native iOS/Android projects are not included in this dependency-free web release. Native project creation, signing, permissions, packaging, and device testing remain separate work before App Store or Google Play submission.
