// Offline support. App files are served cache-first; recipes.json is
// network-first so new recipes show up as soon as you're online. Photos are
// cached the first time they're seen.
// Bump VERSION when app files change so phones pick up the new version.
const VERSION = "v12";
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
    e.respondWith(recipesNetworkFirst(e.request));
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
  if (e.request.mode === "navigate") {
    e.respondWith(openPage(e.request));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});

// Opening the app: the newest page when online and signed in, else the saved
// one. A redirect (the sign-in has run out) or no network falls back to the
// saved page, which then offers a "Sign in" link, so the screen is never
// blank. Safari shows a blank page for a saved page marked as redirected, so
// the saved copy is always handed back as a fresh response.
async function openPage(req) {
  const saved = async () => {
    const hit = (await caches.match(req, { ignoreSearch: true })) || (await caches.match("./")) || (await caches.match("index.html"));
    return hit ? new Response(await hit.blob(), { status: 200, headers: hit.headers }) : null;
  };
  if (/[?&]signin=/.test(new URL(req.url).search)) return fetch(req);
  try {
    const res = await fetch(req, { redirect: "manual", cache: "no-cache" });
    if (res.ok && !res.redirected) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put("./", copy));
      return res;
    }
    return (await saved()) || res;
  } catch {
    return (await saved()) || Response.error();
  }
}

// recipes.json: fresh from the network when possible, else the saved copy.
// When the site is behind a sign-in (Vercel Authentication) and the sign-in
// has run out, the host answers with a redirect to its sign-in page or a 401.
// Then we keep showing the saved copy and add an x-rb-signin header so the
// app can offer a "Sign in" link, instead of failing or caching the sign-in
// page as if it were recipes.
async function recipesNetworkFirst(req) {
  let res;
  try {
    res = await fetch(req.url, { cache: "no-cache", credentials: "same-origin", redirect: "manual" });
  } catch {
    return (await caches.match(req)) || Response.error();
  }
  if (res.ok) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy));
    return res;
  }
  const signin = res.type === "opaqueredirect" || res.status === 401 || res.status === 403;
  const hit = await caches.match(req);
  if (!hit) return signin ? new Response("", { status: 401, headers: { "x-rb-signin": "1" } }) : res;
  const headers = new Headers(hit.headers);
  if (signin) headers.set("x-rb-signin", "1");
  return new Response(await hit.blob(), { status: 200, headers });
}
