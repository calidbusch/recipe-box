// Checks the service worker's recipes.json handling and how it opens the
// app, including what happens when the site's sign-in has run out. Run: node tests/sw.test.mjs
import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const src = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const ORIGIN = "https://recipes.example";
const key = (req) => new URL(typeof req === "string" ? req : req.url, ORIGIN + "/").href;

function load(netResult) {
  const store = new Map();
  const listeners = {};
  const cache = {
    put: async (req, res) => { store.set(key(req), res); },
    addAll: async () => {},
  };
  const ctx = {
    self: { addEventListener: (t, f) => { listeners[t] = f; }, skipWaiting() {}, clients: { claim() {} } },
    location: new URL(ORIGIN + "/"),
    caches: {
      open: async () => cache,
      keys: async () => [],
      delete: async () => true,
      match: async (req, opts) => {
        const k = key(req);
        const hit = store.get(k) || (opts?.ignoreSearch ? store.get(k.split("?")[0]) : undefined);
        return hit?.clone();
      },
    },
    fetch: async () => { if (netResult instanceof Error) throw netResult; return netResult; },
    Response, Headers, URL, Promise,
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return { store, fire: (url, mode = "cors") => new Promise((resolve) => {
    listeners.fetch({ request: { url, method: "GET", mode }, respondWith: (p) => resolve(p) });
  }) };
}

const URL_JSON = ORIGIN + "/recipes.json";
const saved = () => new Response('[{"slug":"saved"}]', { headers: { "content-type": "application/json" } });

// 1. Online and signed in: fresh copy, and it gets saved.
{
  const sw = load(new Response('[{"slug":"fresh"}]'));
  const res = await sw.fire(URL_JSON);
  assert.equal((await res.json())[0].slug, "fresh");
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(sw.store.has(URL_JSON));
}
// 2. Offline: saved copy, no sign-in flag.
{
  const sw = load(new TypeError("offline"));
  sw.store.set(URL_JSON, saved());
  const res = await sw.fire(URL_JSON);
  assert.equal(res.headers.get("x-rb-signin"), null);
  assert.equal((await res.json())[0].slug, "saved");
}
// 3. Signed out (host redirects to its sign-in page): saved copy plus flag.
{
  const sw = load({ type: "opaqueredirect", ok: false, status: 0 });
  sw.store.set(URL_JSON, saved());
  const res = await sw.fire(URL_JSON);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-rb-signin"), "1");
  assert.equal((await res.json())[0].slug, "saved");
}
// 4. Signed out with a 401 and nothing saved: 401 with the flag.
{
  const sw = load(new Response("login", { status: 401 }));
  const res = await sw.fire(URL_JSON);
  assert.equal(res.status, 401);
  assert.equal(res.headers.get("x-rb-signin"), "1");
}
// 5. A sign-in page is never saved as recipes.
{
  const sw = load(new Response("login", { status: 401 }));
  sw.store.set(URL_JSON, saved());
  await sw.fire(URL_JSON);
  assert.equal((await sw.store.get(URL_JSON).json())[0].slug, "saved");
}
const PAGE = ORIGIN + "/";
const savedPage = () => new Response("<p>saved page</p>", { headers: { "content-type": "text/html" } });
// 6. Opening the app online and signed in: the newest page, and it gets saved.
{
  const sw = load(new Response("<p>new page</p>"));
  sw.store.set(PAGE, savedPage());
  const res = await sw.fire(PAGE, "navigate");
  assert.equal(await res.text(), "<p>new page</p>");
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(await sw.store.get(PAGE).clone().text(), "<p>new page</p>");
}
// 7. Opening the app signed out: the saved page, not a blank screen.
{
  const sw = load({ type: "opaqueredirect", ok: false, status: 0 });
  sw.store.set(PAGE, savedPage());
  const res = await sw.fire(PAGE + "?source=homescreen", "navigate");
  assert.equal(res.status, 200);
  assert.equal(res.redirected, false);
  assert.equal(await res.text(), "<p>saved page</p>");
}
// 8. Opening the app offline: the saved page.
{
  const sw = load(new TypeError("offline"));
  sw.store.set(PAGE, savedPage());
  const res = await sw.fire(PAGE, "navigate");
  assert.equal(await res.text(), "<p>saved page</p>");
}
console.log("sw tests passed");
