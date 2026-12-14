// Recipe Box: a small, dependency-free single-page app.
// Data comes from recipes.json (built from recipes/*.md by tools/build.mjs).
// The grocery list and week plan live on this device (localStorage).

import { scaleIngredient, formatNumber } from "./scale.js";
import { buildList, SECTIONS } from "./grocery.js";
import { CATEGORIES, categoryByKey } from "./categories.js";
import { findTimes, formatClock, cookIngredients } from "./cook.js";

const state = { recipes: [], query: "", tag: "", quick: "" };
const $ = (sel, el = document) => el.querySelector(sel);
const app = $("#app");

// ---------- Saved on this device ----------

function load(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: keep going */ }
}

// Grocery picks: [{ slug, servings }]. Checked items: { [itemKey]: true }.
const groceries = {
  picks: () => load("rb-grocery", []).filter((p) => state.recipes.some((r) => r.slug === p.slug)),
  add(slug, servings) {
    const picks = load("rb-grocery", []).filter((p) => p.slug !== slug);
    picks.push({ slug, servings });
    save("rb-grocery", picks);
  },
  remove(slug) { save("rb-grocery", load("rb-grocery", []).filter((p) => p.slug !== slug)); },
  has: (slug) => load("rb-grocery", []).some((p) => p.slug === slug),
  checked: () => load("rb-grocery-checked", {}),
  toggle(key, on) {
    const c = load("rb-grocery-checked", {});
    if (on) c[key] = true; else delete c[key];
    save("rb-grocery-checked", c);
  },
  // Items she already has: { [itemKey]: true | false }. false overrides an item that starts as "have" (water).
  haveMap: () => load("rb-grocery-have", {}),
  setHave(key, on) {
    const h = load("rb-grocery-have", {});
    h[key] = on;
    save("rb-grocery-have", h);
  },
  clear() { save("rb-grocery", []); save("rb-grocery-checked", {}); save("rb-grocery-have", {}); },
};

// Week plan: { "YYYY-MM-DD": [slug, ...] }.
const today = () => new Date().toLocaleDateString("en-CA");
function days(n) {
  const out = [];
  const d = new Date();
  for (let i = 0; i < n; i++) {
    out.push(d.toLocaleDateString("en-CA"));
    d.setDate(d.getDate() + 1);
  }
  return out;
}
function dayLabel(iso) {
  if (iso === today()) return "Today";
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}
const plan = {
  get() {
    const p = load("rb-plan", {});
    for (const k of Object.keys(p)) if (k < today()) delete p[k];
    return p;
  },
  add(day, slug) {
    const p = plan.get();
    p[day] = [...(p[day] || []).filter((s) => s !== slug), slug];
    save("rb-plan", p);
  },
  remove(day, slug) {
    const p = plan.get();
    p[day] = (p[day] || []).filter((s) => s !== slug);
    if (!p[day].length) delete p[day];
    save("rb-plan", p);
  },
};

// ---------- Rendering helpers ----------

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function safeUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch {
    return "";
  }
}

const bySlug = (slug) => state.recipes.find((r) => r.slug === slug);

function nav(active) {
  const n = groceries.picks().length;
  return `
    <nav class="tabs" aria-label="Sections">
      <a href="#/" class="${active === "list" ? "on" : ""}">Recipes</a>
      <a href="#/plan" class="${active === "plan" ? "on" : ""}">Plan</a>
      <a href="#/groceries" class="${active === "groceries" ? "on" : ""}">Groceries${n ? ` <span class="badge">${n}</span>` : ""}</a>
    </nav>`;
}

const QUICK = {
  fast: { label: "30 min or less", test: (r) => r.minutes != null && r.minutes <= 30 },
  freezer: { label: "Freezer-friendly", test: (r) => r.tags.includes("freezer-friendly") },
};

function matches(r, q) {
  if (!q) return true;
  const hay = [r.title, r.source, r.intro, ...r.tags, ...r.ingredients.map((i) => i.text), ...r.notes, ...r.my_notes].join(" ").toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}

function allTags() {
  const counts = new Map();
  for (const r of state.recipes) for (const t of r.tags) counts.set(t, (counts.get(t) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
}

function meta(r, withSource) {
  return [r.time, withSource ? r.source : "", r.made.length ? `made ${r.made.length}×` : "", r.rating ? "★".repeat(r.rating) : ""].filter(Boolean).map(esc).join(" · ");
}

// ---------- Shared pieces ----------

function cardList(list) {
  return `<ul class="cards">
      ${list.map((r) => `
        <li><a class="card ${r.photo ? "has-photo" : ""}" href="#/r/${encodeURIComponent(r.slug)}">
          ${r.photo ? `<img class="thumb" src="${esc(r.photo)}" alt="" loading="lazy">` : ""}
          <span class="card-text">
            <span class="card-title">${esc(r.title)}</span>
            <span class="card-meta">${meta(r, true)}</span>
          </span>
        </a></li>`).join("")}
    </ul>`;
}

// Re-render on each keystroke but keep the cursor in the search box.
function wireSearch(rerender) {
  const q = $("#q");
  q.addEventListener("input", () => {
    state.query = q.value;
    const pos = q.selectionStart;
    rerender();
    const again = $("#q");
    again.focus();
    again.setSelectionRange(pos, pos);
  });
}

function searchBox(placeholder) {
  return `<div class="search">
      <input id="q" type="search" placeholder="${esc(placeholder)}" value="${esc(state.query)}" autocomplete="off" aria-label="Search recipes">
    </div>`;
}

// ---------- Home: search and category tiles ----------

function renderHome() {
  document.title = "Recipe Box";
  const q = state.query.trim();
  let body;
  if (q) {
    const list = state.recipes.filter((r) => matches(r, q));
    body = list.length
      ? `<p class="hint">${list.length} match${list.length === 1 ? "" : "es"}</p>${cardList(list)}`
      : `<p class="empty">No recipes match “${esc(q)}”.</p>`;
  } else {
    const tiles = CATEGORIES.map((c) => {
      const list = state.recipes.filter(c.test);
      if (!list.length) return "";
      // Your own photo of a dish in this category wins over the drawing.
      const photo = list.find((r) => r.photo)?.photo;
      return `<li><a class="tile" href="#/c/${c.key}">
          <img src="${esc(photo || c.art)}" alt="" loading="lazy" class="${photo ? "photo" : ""}">
          <span class="tile-label">${esc(c.label)}</span>
          <span class="tile-count">${list.length}</span>
        </a></li>`;
    }).join("");
    body = `<ul class="tiles">${tiles}
        <li><a class="tile see-all" href="#/all">
          <img src="art/everything.svg" alt="" loading="lazy">
          <span class="tile-label">See everything</span>
          <span class="tile-count">${state.recipes.length}</span>
        </a></li>
      </ul>`;
  }
  app.innerHTML = `
    ${nav("list")}
    <header class="home-top"><h1>What are we cooking?</h1></header>
    ${searchBox("Search recipes or ingredients")}
    ${body}`;
  wireSearch(renderHome);
}

// ---------- One category ----------

function renderCategory(key) {
  const c = categoryByKey(key);
  if (!c) { renderHome(); return; }
  document.title = `${c.label} · Recipe Box`;
  const list = state.recipes.filter(c.test);
  app.innerHTML = `
    ${nav("list")}
    <a class="back" href="#/">‹ Home</a>
    <header class="top"><h1>${esc(c.label)}</h1><p class="count">${list.length}</p></header>
    ${list.length ? cardList(list) : `<p class="empty">Nothing here yet.</p>`}`;
}

// ---------- Everything ----------

function renderList() {
  document.title = "All recipes · Recipe Box";
  const quick = Object.entries(QUICK).filter(([, q]) => state.recipes.some(q.test));
  const list = state.recipes.filter(
    (r) => matches(r, state.query) && (!state.tag || r.tags.includes(state.tag)) && (!state.quick || QUICK[state.quick].test(r))
  );
  app.innerHTML = `
    ${nav("list")}
    <a class="back" href="#/">‹ Home</a>
    <header class="top">
      <h1>Everything</h1>
      <p class="count">${state.recipes.length} recipe${state.recipes.length === 1 ? "" : "s"}</p>
    </header>
    ${searchBox("Search recipes or ingredients")}
    ${quick.length ? `<nav class="tags quick" aria-label="Quick filters">
      ${quick.map(([k, q]) => `<button class="chip ${state.quick === k ? "on" : ""}" data-quick="${k}">${esc(q.label)}</button>`).join("")}
    </nav>` : ""}
    <nav class="tags" aria-label="Filter by tag">
      <button class="chip ${state.tag ? "" : "on"}" data-tag="">All</button>
      ${allTags().map((t) => `<button class="chip ${state.tag === t ? "on" : ""}" data-tag="${esc(t)}">${esc(t)}</button>`).join("")}
    </nav>
    ${cardList(list)}
    ${list.length ? "" : `<p class="empty">No recipes match${state.query ? ` “${esc(state.query)}”` : ""}.</p>`}
  `;
  wireSearch(renderList);
  app.querySelectorAll("[data-tag]").forEach((b) =>
    b.addEventListener("click", () => { state.tag = b.dataset.tag; renderList(); })
  );
  app.querySelectorAll("[data-quick]").forEach((b) =>
    b.addEventListener("click", () => { state.quick = state.quick === b.dataset.quick ? "" : b.dataset.quick; renderList(); })
  );
}

// ---------- One recipe ----------

let wakeLock = null;
let wakeByCook = false; // cook mode turned the screen lock on, so it turns it off again
async function setWakeLock(on) {
  try {
    if (on && "wakeLock" in navigator) {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    } else if (wakeLock) { const w = wakeLock; wakeLock = null; await w.release(); }
  } catch { wakeLock = null; }
  return !!wakeLock;
}

// Servings, ticked ingredients and the cook-mode step, kept per recipe while the app is open,
// so the recipe page and cook mode share them.
const views = new Map();
function viewFor(r) {
  if (!views.has(r.slug)) views.set(r.slug, { servings: r.servings || 1, done: new Set(), cookStep: 0, cookIngr: false });
  return views.get(r.slug);
}

// `only`: list just these ingredient indexes, with no group headings (cook mode's
// "For this step").
function ingredientsHtml(r, factor, done, only = null) {
  let lastGroup = null;
  return r.ingredients.map((ing, i) => {
    if (only && !only.includes(i)) return "";
    const head = !only && ing.group && ing.group !== lastGroup ? `<li class="group">${esc(ing.group)}</li>` : "";
    lastGroup = ing.group;
    return `${head}<li><label class="${done.has(i) ? "done" : ""}"><input type="checkbox" data-i="${i}" ${done.has(i) ? "checked" : ""}> <span>${esc(scaleIngredient(ing.text, factor))}</span></label></li>`;
  }).join("");
}

function wireIngredients(done) {
  app.querySelectorAll(".ingredients input").forEach((c) =>
    c.addEventListener("change", () => {
      const i = Number(c.dataset.i);
      c.checked ? done.add(i) : done.delete(i);
      c.closest("label").classList.toggle("done", c.checked);
    })
  );
}

// ---------- Timers (started from a time in a cook-mode step) ----------

const timers = [];
let timerSeq = 0, timerTick = null, alarmCtx = null;

function startTimer(label, seconds) {
  // Sound needs to be unlocked by a tap on iPhone, so set it up now.
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    if (C) { alarmCtx = alarmCtx || new C(); alarmCtx.resume(); }
  } catch { alarmCtx = null; }
  timers.push({ id: ++timerSeq, label, end: Date.now() + seconds * 1000, done: false });
  if (!timerTick) timerTick = setInterval(tickTimers, 500);
}

function alarm() {
  try { navigator.vibrate && navigator.vibrate([400, 200, 400, 200, 400]); } catch {}
  try {
    if (!alarmCtx) return;
    for (const d of [0, 0.5, 1, 1.5]) {
      const o = alarmCtx.createOscillator(), g = alarmCtx.createGain();
      o.frequency.value = 880;
      g.gain.value = 0.25;
      o.connect(g).connect(alarmCtx.destination);
      o.start(alarmCtx.currentTime + d);
      o.stop(alarmCtx.currentTime + d + 0.3);
    }
  } catch {}
}

function tickTimers() {
  let running = false;
  for (const t of timers) {
    const left = (t.end - Date.now()) / 1000;
    if (!t.done && left <= 0) { t.done = true; alarm(); }
    if (!t.done) running = true;
    const box = document.querySelector(`.timer[data-id="${t.id}"]`);
    if (box) {
      box.querySelector(".t").textContent = t.done ? "Done" : formatClock(left);
      box.classList.toggle("done", t.done);
    }
  }
  if (!running) { clearInterval(timerTick); timerTick = null; }
}

function timersHtml() {
  if (!timers.length) return "";
  return `<div class="timers-bar" role="status">${timers.map((t) => `<div class="timer ${t.done ? "done" : ""}" data-id="${t.id}">
      <span>${esc(t.label)}</span> <strong class="t">${t.done ? "Done" : formatClock((t.end - Date.now()) / 1000)}</strong>
      <button class="x" data-cancel="${t.id}" aria-label="Clear timer">×</button></div>`).join("")}</div>`;
}

function wireTimers(redraw) {
  app.querySelectorAll("[data-cancel]").forEach((b) =>
    b.addEventListener("click", () => {
      const i = timers.findIndex((t) => t.id === Number(b.dataset.cancel));
      if (i >= 0) timers.splice(i, 1);
      redraw();
    })
  );
}

function renderRecipe(slug) {
  const r = bySlug(slug);
  if (!r) {
    app.innerHTML = `${nav("")}<p class="empty">That recipe isn't here. <a href="#/">Back to recipes</a></p>`;
    return;
  }
  document.title = r.title;
  const base = r.servings || 1;
  const v = viewFor(r);
  const done = v.done;
  let currentStep = -1;
  let flash = "";

  const draw = () => {
    const servings = v.servings;
    const factor = servings / base;
    const url = safeUrl(r.source_url);
    const inList = groceries.has(r.slug);
    app.innerHTML = `
      ${nav("")}
      ${timersHtml()}
      <article class="recipe">
        ${r.photo ? `<img class="hero" src="${esc(r.photo)}" alt="${esc(r.title)}">` : ""}
        <h1>${esc(r.title)}</h1>
        <p class="meta">${meta(r, false)}</p>
        ${r.source ? `<p class="source">From ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(r.source)}</a>` : esc(r.source)}</p>` : ""}
        ${r.intro ? `<p class="intro">${esc(r.intro)}</p>` : ""}
        ${r.my_notes.length ? `<section class="my-notes"><h2>My notes</h2><ul>${r.my_notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></section>` : ""}
        ${r.steps.length ? `<a class="cook-start" href="#/r/${encodeURIComponent(r.slug)}/cook">Start cook mode<span>One step at a time, big text, screen stays on</span></a>` : ""}
        <div class="tools">
          ${r.servings ? `<div class="scaler" role="group" aria-label="Amount">
            <button data-s="-1" aria-label="Less">−</button>
            <span><strong>${formatNumber(servings)}</strong> ${esc(r.unit || "servings")}${servings !== base ? ` <button class="link" data-s="reset">reset</button>` : ""}</span>
            <button data-s="1" aria-label="More">+</button>
          </div>` : ""}
          ${"wakeLock" in navigator ? `<button class="chip ${wakeLock ? "on" : ""}" id="wake">${wakeLock ? "Screen stays on" : "Keep screen on"}</button>` : ""}
        </div>
        <div class="tools">
          <button class="chip ${inList ? "on" : ""}" id="grocery">${inList ? "On grocery list ✓" : "Add to grocery list"}</button>
          <label class="plan-pick">
            <span class="sr">Plan for a day</span>
            <select id="plan">
              <option value="">Plan for…</option>
              ${days(14).map((d) => `<option value="${d}">${esc(dayLabel(d))}</option>`).join("")}
            </select>
          </label>
        </div>
        ${flash ? `<p class="flash">${esc(flash)}</p>` : ""}
        <h2>Ingredients</h2>
        <ul class="ingredients">${ingredientsHtml(r, factor, done)}</ul>
        <h2>Steps</h2>
        <ol class="steps">${r.steps.map((s, i) => `<li class="${i === currentStep ? "current" : ""}" data-step="${i}">${esc(s)}</li>`).join("")}</ol>
        ${r.notes.length ? `<h2>Notes</h2><ul class="notes">${r.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
        ${r.made.length ? `<h2>Made it</h2><p class="made">${r.made.map(esc).join(", ")}</p>` : ""}
        ${r.tags.length ? `<p class="tag-row">${r.tags.map((t) => `<a class="chip" href="#/all" data-tag="${esc(t)}">${esc(t)}</a>`).join("")}</p>` : ""}
      </article>`;

    app.querySelectorAll("[data-s]").forEach((b) =>
      b.addEventListener("click", () => {
        const val = b.dataset.s;
        if (val === "reset") v.servings = base;
        else {
          const step = base >= 12 ? base / 4 : base >= 4 ? 1 : 0.5;
          v.servings = Math.max(step, v.servings + Number(val) * step);
        }
        flash = "";
        draw();
      })
    );
    wireIngredients(done);
    wireTimers(draw);
    app.querySelectorAll(".steps li").forEach((li) =>
      li.addEventListener("click", () => {
        const i = Number(li.dataset.step);
        currentStep = currentStep === i ? -1 : i;
        app.querySelectorAll(".steps li").forEach((x) => x.classList.toggle("current", Number(x.dataset.step) === currentStep));
      })
    );
    app.querySelectorAll(".tag-row .chip").forEach((a) =>
      a.addEventListener("click", () => { state.tag = a.dataset.tag; state.query = ""; state.quick = ""; })
    );
    $("#grocery").addEventListener("click", () => {
      if (groceries.has(r.slug)) { groceries.remove(r.slug); flash = "Taken off the grocery list."; }
      else {
        groceries.add(r.slug, r.servings ? servings : null);
        flash = r.servings ? `Added for ${formatNumber(servings)} ${r.unit || "servings"}.` : "Added to the grocery list.";
      }
      draw();
    });
    $("#plan").addEventListener("change", (e) => {
      const day = e.target.value;
      if (!day) return;
      plan.add(day, r.slug);
      flash = `Planned for ${dayLabel(day)}.`;
      draw();
    });
    const wake = $("#wake");
    if (wake) wake.addEventListener("click", async () => { await setWakeLock(!wakeLock); wakeByCook = false; draw(); });
  };
  draw();
  window.scrollTo(0, 0);
}

// ---------- Cook mode: one step at a time ----------

let cookKeys = null; // keyboard handlers while cook mode is on screen
let hashBeforeCook = "";

function stepHtml(text, stepNo) {
  let html = "", pos = 0;
  for (const t of findTimes(text)) {
    html += esc(text.slice(pos, t.start));
    html += `<button class="time" data-sec="${t.seconds}" data-label="Step ${stepNo} · ${esc(t.label)}">${esc(t.text)}</button>`;
    pos = t.end;
  }
  return html + esc(text.slice(pos));
}

function renderCook(slug) {
  const r = bySlug(slug);
  const recipeHash = `#/r/${encodeURIComponent(slug)}`;
  if (!r || !r.steps.length) { location.replace(recipeHash); return; }
  document.title = `Cooking: ${r.title}`;
  const base = r.servings || 1;
  const v = viewFor(r);
  if (v.cookStep >= r.steps.length) v.cookStep = 0;
  const perStep = cookIngredients(r);
  if (!wakeLock && "wakeLock" in navigator) setWakeLock(true).then((on) => { if (on) wakeByCook = true; });

  const exit = () => {
    if (hashBeforeCook === recipeHash) history.back();
    else location.replace(recipeHash);
  };
  const go = (d) => {
    const n = v.cookStep + d;
    if (n >= r.steps.length) return exit();
    if (n < 0) return;
    v.cookStep = n;
    v.cookIngr = false;
    draw();
  };

  const draw = () => {
    const i = v.cookStep, n = r.steps.length, last = i === n - 1;
    const hasTimes = findTimes(r.steps[i]).length > 0;
    const body = v.cookIngr
      ? `<h2>Ingredients${r.servings ? ` for ${formatNumber(v.servings)} ${esc(r.unit || "servings")}` : ""}</h2>
         <ul class="ingredients">${ingredientsHtml(r, v.servings / base, v.done)}</ul>`
      : `<p class="cook-step">${stepHtml(r.steps[i], i + 1)}</p>
         ${hasTimes ? `<p class="cook-hint">Tap a time to start a timer.</p>` : ""}
         ${perStep[i].length ? `<section class="cook-uses" aria-label="Ingredients for this step">
           <h3>For this step</h3>
           <ul class="ingredients">${ingredientsHtml(r, v.servings / base, v.done, perStep[i])}</ul>
         </section>` : ""}`;
    app.innerHTML = `
      <div class="cook" role="dialog" aria-label="Cook mode">
        <header class="cook-top">
          <button class="cook-exit" id="cook-exit" aria-label="Leave cook mode">×</button>
          <div class="cook-title"><b>${esc(r.title)}</b><span>Step ${i + 1} of ${n}</span></div>
          <button class="chip ${v.cookIngr ? "on" : ""}" id="cook-ingr">All ingredients</button>
        </header>
        <div class="cook-progress" aria-hidden="true"><span style="width:${((i + 1) / n) * 100}%"></span></div>
        ${timersHtml()}
        <div class="cook-body ${v.cookIngr ? "list" : ""}" id="cook-body">${body}</div>
        <footer class="cook-nav">
          ${v.cookIngr
            ? `<button class="primary wide" id="cook-ingr-back">Back to step ${i + 1}</button>`
            : `<button id="cook-back" ${i === 0 ? "disabled" : ""}>‹ Back</button>
               <button class="primary" id="cook-next">${last ? "Done" : "Next ›"}</button>`}
        </footer>
      </div>`;

    $("#cook-exit").addEventListener("click", exit);
    $("#cook-ingr").addEventListener("click", () => { v.cookIngr = !v.cookIngr; draw(); });
    const ib = $("#cook-ingr-back");
    if (ib) ib.addEventListener("click", () => { v.cookIngr = false; draw(); });
    const back = $("#cook-back"), next = $("#cook-next");
    if (back) back.addEventListener("click", () => go(-1));
    if (next) next.addEventListener("click", () => go(1));
    wireIngredients(v.done);
    wireTimers(draw);
    app.querySelectorAll(".time").forEach((b) =>
      b.addEventListener("click", () => { startTimer(b.dataset.label, Number(b.dataset.sec)); draw(); })
    );

    // Swipe left for the next step, right for the one before.
    const area = $("#cook-body");
    let sx = 0, sy = 0;
    area.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    area.addEventListener("touchend", (e) => {
      if (v.cookIngr) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
    });
  };
  cookKeys = { next: () => go(1), back: () => go(-1), exit };
  draw();
  window.scrollTo(0, 0);
}

document.addEventListener("keydown", (e) => {
  if (!cookKeys || e.target.closest?.("input, select, textarea")) return;
  if (e.key === "ArrowRight") cookKeys.next();
  else if (e.key === "ArrowLeft") cookKeys.back();
  else if (e.key === "Escape") cookKeys.exit();
});

// The phone drops the screen lock when the app goes to the background; take it back in cook mode.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && cookKeys && !wakeLock) setWakeLock(true).then((on) => { if (on) wakeByCook = true; });
});

// ---------- Week plan ----------

function renderPlan() {
  document.title = "Plan · Recipe Box";
  let flash = "";
  const draw = () => {
    const p = plan.get();
    const window14 = days(14);
    const weekSlugs = [...new Set(window14.slice(0, 7).flatMap((d) => p[d] || []))].filter(bySlug);
    app.innerHTML = `
      ${nav("plan")}
      <header class="top"><h1>Plan</h1></header>
      <p class="hint">Pick “Plan for…” on any recipe to put it on a day.</p>
      ${weekSlugs.length ? `<button class="chip" id="week-groceries">Add the next 7 days to groceries</button>` : ""}
      ${flash ? `<p class="flash">${esc(flash)}</p>` : ""}
      <ul class="days">
        ${window14.map((d) => {
          const items = (p[d] || []).map(bySlug).filter(Boolean);
          return `<li class="day ${items.length ? "" : "empty-day"}">
            <h2>${esc(dayLabel(d))}</h2>
            ${items.length ? `<ul class="planned">${items.map((r) => `
              <li><a href="#/r/${encodeURIComponent(r.slug)}">${esc(r.title)}</a>
              <button class="x" data-day="${d}" data-slug="${esc(r.slug)}" aria-label="Remove ${esc(r.title)}">×</button></li>`).join("")}</ul>` : ""}
          </li>`;
        }).join("")}
      </ul>`;
    app.querySelectorAll(".x").forEach((b) =>
      b.addEventListener("click", () => { plan.remove(b.dataset.day, b.dataset.slug); flash = ""; draw(); })
    );
    const wg = $("#week-groceries");
    if (wg) wg.addEventListener("click", () => {
      for (const slug of weekSlugs) if (!groceries.has(slug)) groceries.add(slug, bySlug(slug).servings);
      flash = `Added ${weekSlugs.length} recipe${weekSlugs.length === 1 ? "" : "s"} to the grocery list.`;
      draw();
    });
  };
  draw();
}

// ---------- Grocery list ----------

function renderGroceries() {
  document.title = "Groceries · Recipe Box";
  let flash = "";
  let showHave = false;
  const draw = () => {
    const picks = groceries.picks();
    const items = buildList(picks.map((p) => ({ recipe: bySlug(p.slug), servings: p.servings })));
    const checked = groceries.checked();
    const haveMap = groceries.haveMap();
    const isHave = (it) => (it.key in haveMap ? haveMap[it.key] : it.have);
    const toBuy = items.filter((it) => !isHave(it));
    const have = items.filter(isHave);
    const left = toBuy.filter((it) => !checked[it.key]).length;
    const many = picks.length > 1;
    const row = (it, owned) => {
      const multi = it.lines.length > 1 && it.text !== it.lines[0].text;
      const head = multi
        ? `<strong>${esc(it.name)}</strong>${it.amount ? ` <span class="amt">${esc(it.amount)}</span>` : ""}`
        : `${esc(it.text)}${many ? `<small>${esc(it.recipes.join(", "))}</small>` : ""}`;
      const detail = multi ? `<ul class="from">${it.lines.map((l) => `<li>${esc(l.text)}${many ? ` <em>· ${esc(l.recipe)}</em>` : ""}</li>`).join("")}</ul>` : "";
      const btn = owned
        ? `<button class="have-btn" data-back="${esc(it.key)}" aria-label="Put ${esc(it.name)} back on the list">Put back</button>`
        : `<button class="have-btn" data-have="${esc(it.key)}" aria-label="I already have ${esc(it.name)}">Have it</button>`;
      return `<li class="g-item">${owned
        ? `<span class="g-text">${head}${detail}</span>`
        : `<label class="${checked[it.key] ? "done" : ""}"><input type="checkbox" data-key="${esc(it.key)}" ${checked[it.key] ? "checked" : ""}><span class="g-text">${head}${detail}</span></label>`}${btn}</li>`;
    };
    const sections = SECTIONS.map((sec) => [sec, toBuy.filter((it) => it.section === sec)]).filter(([, list]) => list.length);
    app.innerHTML = `
      ${nav("groceries")}
      <header class="top"><h1>Groceries</h1>${items.length ? `<p class="count">${left} left</p>` : ""}</header>
      ${picks.length ? `
        <ul class="picks">${picks.map((p) => {
          const r = bySlug(p.slug);
          return `<li><a href="#/r/${encodeURIComponent(r.slug)}">${esc(r.title)}</a>${p.servings ? ` <span class="muted">(${formatNumber(p.servings)} ${esc(r.unit || "servings")})</span>` : ""}
            <button class="x" data-slug="${esc(r.slug)}" aria-label="Remove ${esc(r.title)}">×</button></li>`;
        }).join("")}</ul>
        <div class="tools">
          <button class="chip" id="copy">Copy list</button>
          <button class="chip" id="clear">Clear list</button>
        </div>
        <p class="hint">Tick things off as you shop. Tap “Have it” for anything you already have at home.</p>
        ${flash ? `<p class="flash">${esc(flash)}</p>` : ""}
        ${sections.map(([sec, list]) => `
          <h2 class="aisle">${esc(sec)}</h2>
          <ul class="ingredients groceries">${list.map((it) => row(it, false)).join("")}</ul>`).join("")}
        ${have.length ? `
          <button class="have-toggle" id="have-toggle" aria-expanded="${showHave}">Already have (${have.length}) ${showHave ? "▴" : "▾"}</button>
          ${showHave ? `<ul class="ingredients groceries owned">${have.map((it) => row(it, true)).join("")}</ul>` : ""}` : ""}
      ` : `<p class="empty">Nothing here yet. Tap “Add to grocery list” on a recipe, or add a week from Plan.</p>`}
    `;
    app.querySelectorAll(".picks .x").forEach((b) =>
      b.addEventListener("click", () => { groceries.remove(b.dataset.slug); flash = ""; draw(); })
    );
    app.querySelectorAll(".groceries input").forEach((c) =>
      c.addEventListener("change", () => {
        groceries.toggle(c.dataset.key, c.checked);
        c.closest("label").classList.toggle("done", c.checked);
        const now = groceries.checked();
        const n = app.querySelector(".top .count");
        if (n) n.textContent = `${toBuy.filter((it) => !now[it.key]).length} left`;
      })
    );
    app.querySelectorAll("[data-have]").forEach((b) =>
      b.addEventListener("click", () => {
        const it = items.find((x) => x.key === b.dataset.have);
        groceries.setHave(b.dataset.have, true);
        flash = `Moved ${it ? it.name.toLowerCase() : "that"} to Already have.`;
        draw();
      })
    );
    app.querySelectorAll("[data-back]").forEach((b) =>
      b.addEventListener("click", () => { groceries.setHave(b.dataset.back, false); flash = ""; draw(); })
    );
    const ht = $("#have-toggle");
    if (ht) ht.addEventListener("click", () => { showHave = !showHave; draw(); });
    const copy = $("#copy");
    if (copy) copy.addEventListener("click", async () => {
      const now = groceries.checked();
      const text = sections
        .map(([sec, list]) => [sec, list.filter((it) => !now[it.key])])
        .filter(([, list]) => list.length)
        .map(([sec, list]) => `${sec}\n${list.map((it) => `- ${it.text}`).join("\n")}`)
        .join("\n\n");
      try { await navigator.clipboard.writeText(text); flash = "Copied. Paste it into Notes or Reminders."; }
      catch { flash = "Couldn't copy on this phone."; }
      draw();
    });
    const clear = $("#clear");
    if (clear) clear.addEventListener("click", () => {
      if (confirm("Clear the whole grocery list?")) { groceries.clear(); flash = ""; draw(); }
    });
  };
  draw();
}

// ---------- Routing ----------

let lastHash = "";
function route() {
  const m = location.hash.match(/^#\/r\/([^/]+)(\/cook)?$/);
  const c = location.hash.match(/^#\/c\/(.+)$/);
  const cooking = !!(m && m[2]);
  if (!cooking) {
    cookKeys = null;
    document.body.classList.remove("cooking");
    if (wakeByCook) { wakeByCook = false; setWakeLock(false); }
  }
  if (cooking) { hashBeforeCook = lastHash; document.body.classList.add("cooking"); renderCook(decodeURIComponent(m[1])); }
  else if (m) renderRecipe(decodeURIComponent(m[1]));
  else if (c) renderCategory(decodeURIComponent(c[1]));
  else if (location.hash === "#/all") renderList();
  else if (location.hash === "#/plan") renderPlan();
  else if (location.hash === "#/groceries") renderGroceries();
  else renderHome();
  if (!m) window.scrollTo(0, 0);
  lastHash = location.hash;
}

// ---------- Start ----------

async function start() {
  // Coming back from signing in: tidy the address.
  if (/[?&](signin|fresh)=/.test(location.search)) history.replaceState(null, "", location.pathname + location.hash);
  let signin = false;
  try {
    const res = await fetch("recipes.json", { cache: "no-cache" });
    signin = !!res.headers.get("x-rb-signin") || res.status === 401 || res.status === 403;
    if (!res.ok) throw new Error(res.status);
    state.recipes = (await res.json()).map((r) => ({ my_notes: [], photo: "", minutes: null, ...r }));
  } catch {
    window.__rbStarted = true;
    app.innerHTML = signin
      ? `<p class="empty">You're signed out. <a href="./?signin=1">Sign in</a> to see your recipes.</p>`
      : `<p class="empty">Couldn't load your recipes. Check your connection and reload.</p>`;
    return;
  }
  if (signin) showSigninBar();
  window.addEventListener("hashchange", route);
  route();
  window.__rbStarted = true;
}

// Shown when the site's sign-in has run out but saved recipes still load.
function showSigninBar() {
  if (document.querySelector(".signin-bar")) return;
  const bar = document.createElement("p");
  bar.className = "signin-bar";
  bar.innerHTML = `You're signed out, so new recipes won't show. <a href="./?signin=1">Sign in</a>`;
  document.body.insertBefore(bar, app);
}

if ("serviceWorker" in navigator) {
  // When a new version takes over, reload once so it shows right away.
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").then((reg) => {
      // Check for a new version whenever the app comes back to the screen.
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") reg.update().catch(() => {});
      });
    }).catch(() => {});
  });
}

start();
