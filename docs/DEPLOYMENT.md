# Deployment

## GitHub Pages

- Repository must contain the project root files (not a nested ZIP folder).
- Pages source must be **GitHub Actions**.
- The workflow installs dependencies, builds `dist`, uploads the Pages artifact, and deploys it.
- Inspect the Actions run before assuming deployment succeeded.
- Vite uses `/Hustle_Fitness/` as its base path when the workflow runs in GitHub Actions.

## Vercel

- Build command: `npm run build`
- Output directory: `dist`
- The included `vercel.json` supplies these settings.

## PWA install

Serve the site over HTTPS. Browser installability varies by browser and operating system. The browser may offer an install control or an Add to Home Screen action. Service workers do not operate from `file://`.

## Capacitor

A native project must be generated and tested on the platform toolchain. iOS requires macOS/Xcode. Store submission needs native app icons, screenshots, privacy disclosures, signing, review, and platform testing. A successful website deployment does not establish App Store readiness.
