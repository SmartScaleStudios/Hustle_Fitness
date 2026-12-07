/**
 * Small cache-first shell worker for the installable PWA.
 * Increment CACHE_VERSION when changing the app shell to invalidate old files.
 */
const CACHE_VERSION = "hustle-shell-v1";
const APP_SHELL = ["./","./index.html","./manifest.webmanifest","./src/css/styles.css","./src/js/app.js","./src/js/store.js","./src/js/workouts.js","./assets/icon.svg"];
self.addEventListener("install", event => event.waitUntil(caches.open(CACHE_VERSION).then(cache => cache.addAll(APP_SHELL))));
self.addEventListener("activate", event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_VERSION).map(key => caches.delete(key))))));
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
    if (response.ok) { const copy=response.clone(); caches.open(CACHE_VERSION).then(cache=>cache.put(event.request,copy)); }
    return response;
  }).catch(() => caches.match("./index.html"))));
});
