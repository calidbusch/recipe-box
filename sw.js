// Offline support. App files are served cache-first; recipes.json is
// network-first so new recipes show up as soon as you're online. Photos are
// cached the first time they're seen.
// Bump VERSION when app files change so phones pick up the new version.
const VERSION = "v8";
const CACHE = `recipe-box-${VERSION}`;
const APP_FILES = ["./", "index.html", "app.js", "scale.js", "grocery.js", "aisles.js", "categories.js", "cook.js", "styles.css", "manifest.webmanifest", "icons/icon.svg", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png",
  "art/healthy.svg", "art/weekend.svg", "art/lunch.svg", "art/cookies.svg", "art/quick.svg", "art/make-ahead.svg", "art/breads.svg", "art/everything.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("recipe-box-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.endsWith("/recipes.json")) {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (res.ok) caches.open(CACHE).then((c) => c.put(e.request, res.clone()));
          return res;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }
  // Recipe photos: kept once seen, so they show offline too.
  if (url.pathname.includes("/photos/")) {
    e.respondWith(
      caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
        return res;
      }))
    );
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
