// Checks the service worker's recipes.json handling, including what happens
// when the site's sign-in has run out. Run: node tests/sw.test.mjs
import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const src = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const ORIGIN = "https://recipes.example";

function load(netResult) {
  const store = new Map();
  const listeners = {};
  const cache = {
    put: async (req, res) => { store.set(typeof req === "string" ? req : req.url, res); },
    addAll: async () => {},
  };
  const ctx = {
    self: { addEventListener: (t, f) => { listeners[t] = f; }, skipWaiting() {}, clients: { claim() {} } },
    location: new URL(ORIGIN + "/"),
    caches: {
      open: async () => cache,
      keys: async () => [],
      delete: async () => true,
      match: async (req) => store.get(typeof req === "string" ? req : req.url)?.clone(),
    },
    fetch: async () => { if (netResult instanceof Error) throw netResult; return netResult; },
    Response, Headers, URL, Promise,
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return { store, fire: (url) => new Promise((resolve) => {
    listeners.fetch({ request: { url, method: "GET" }, respondWith: (p) => resolve(p) });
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
console.log("sw tests passed");
