/*
 * Root-scoped service worker for Hustle Fitness.
 * Increment CACHE_VERSION for every release; old Hustle caches are removed on activation.
 */
const CACHE_VERSION = "hustle-fitness-shell-v0.12.21";
const CACHE_PREFIX = "hustle-fitness-shell-";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./store.js",
  "./workouts.js",
  "./exercise-tracking.js",
  "./exercise-library.js",
  "./exercise-instructions.js",
  "./exercise-detail-tabs.js",
  "./exercise-formatting.js",
  "./history-line-chart.js",
  "./history-chart-range.js",
  "./progression-history.js",
  "./data/exercises.json",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => cache.addAll(APP_SHELL))
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_VERSION)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cachedShell = await caches.match("./index.html");
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cacheWrite = caches.open(CACHE_VERSION)
            .then(cache => cache.put("./index.html", response.clone()));
          event.waitUntil(cacheWrite.catch(error => console.warn("Navigation cache update failed.", error)));
        }
        // Preserve genuine 404 responses, but use the app shell during server-side outages.
        if (response.status >= 500 && cachedShell) return cachedShell;
        return response;
      } catch {
        if (cachedShell) return cachedShell;
        throw new Error("The app shell is not cached and the network is unavailable.");
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) {
      const cacheWrite = caches.open(CACHE_VERSION)
        .then(cache => cache.put(request, response.clone()));
      event.waitUntil(cacheWrite.catch(error => console.warn("Asset cache update failed.", error)));
    }
    return response;
  })());
});
