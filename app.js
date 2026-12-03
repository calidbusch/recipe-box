// Recipe Box: a small, dependency-free single-page app.
// Data comes from recipes.json (built from recipes/*.md by tools/build.mjs).

import { scaleIngredient, formatNumber } from "./scale.js";

const state = { recipes: [], query: "", tag: "" };
const $ = (sel, el = document) => el.querySelector(sel);
const app = $("#app");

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

function matches(r, q) {
  if (!q) return true;
  const hay = [r.title, r.source, r.intro, ...r.tags, ...r.ingredients.map((i) => i.text), ...r.notes].join(" ").toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}

function allTags() {
  const counts = new Map();
  for (const r of state.recipes) for (const t of r.tags) counts.set(t, (counts.get(t) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
}

// ---------- Views ----------

function renderList() {
  document.title = "Recipe Box";
  const list = state.recipes.filter((r) => matches(r, state.query) && (!state.tag || r.tags.includes(state.tag)));
  app.innerHTML = `
    <header class="top">
      <h1>Recipe Box</h1>
      <p class="count">${state.recipes.length} recipe${state.recipes.length === 1 ? "" : "s"}</p>
    </header>
    <div class="search">
      <input id="q" type="search" placeholder="Search recipes or ingredients" value="${esc(state.query)}" autocomplete="off" aria-label="Search recipes">
    </div>
    <nav class="tags" aria-label="Filter by tag">
      <button class="chip ${state.tag ? "" : "on"}" data-tag="">All</button>
      ${allTags().map((t) => `<button class="chip ${state.tag === t ? "on" : ""}" data-tag="${esc(t)}">${esc(t)}</button>`).join("")}
    </nav>
    <ul class="cards">
      ${list.map((r) => `
        <li><a class="card" href="#/r/${encodeURIComponent(r.slug)}">
          <span class="card-title">${esc(r.title)}</span>
          <span class="card-meta">${[r.time, r.source, r.made.length ? `made ${r.made.length}×` : "", r.rating ? "★".repeat(r.rating) : ""].filter(Boolean).map(esc).join(" · ")}</span>
        </a></li>`).join("")}
    </ul>
    ${list.length ? "" : `<p class="empty">No recipes match${state.query ? ` “${esc(state.query)}”` : ""}.</p>`}
  `;
  const q = $("#q");
  q.addEventListener("input", () => {
    state.query = q.value;
    const pos = q.selectionStart;
    renderList();
    const again = $("#q");
    again.focus();
    again.setSelectionRange(pos, pos);
  });
  app.querySelectorAll(".chip").forEach((b) =>
    b.addEventListener("click", () => {
      state.tag = b.dataset.tag;
      renderList();
    })
  );
}

let wakeLock = null;
async function setWakeLock(on) {
  try {
    if (on && "wakeLock" in navigator) wakeLock = await navigator.wakeLock.request("screen");
    else if (wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { wakeLock = null; }
  return !!wakeLock;
}

function renderRecipe(slug) {
  const r = state.recipes.find((x) => x.slug === slug);
  if (!r) {
    app.innerHTML = `<p class="empty">That recipe isn't here. <a href="#/">Back to all recipes</a></p>`;
    return;
  }
  document.title = r.title;
  const base = r.servings || 1;
  let servings = base;
  const done = new Set();
  let currentStep = -1;

  const draw = () => {
    const factor = servings / base;
    let lastGroup = null;
    const ingredients = r.ingredients.map((ing, i) => {
      const head = ing.group && ing.group !== lastGroup ? `<li class="group">${esc(ing.group)}</li>` : "";
      lastGroup = ing.group;
      return `${head}<li><label class="${done.has(i) ? "done" : ""}"><input type="checkbox" data-i="${i}" ${done.has(i) ? "checked" : ""}> <span>${esc(scaleIngredient(ing.text, factor))}</span></label></li>`;
    }).join("");
    const url = safeUrl(r.source_url);
    app.innerHTML = `
      <a class="back" href="#/">‹ All recipes</a>
      <article class="recipe">
        <h1>${esc(r.title)}</h1>
        <p class="meta">${[r.time, r.made.length ? `made ${r.made.length}×` : "", r.rating ? "★".repeat(r.rating) : ""].filter(Boolean).map(esc).join(" · ")}</p>
        ${r.source ? `<p class="source">From ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(r.source)}</a>` : esc(r.source)}</p>` : ""}
        ${r.intro ? `<p class="intro">${esc(r.intro)}</p>` : ""}
        <div class="tools">
          ${r.servings ? `<div class="scaler" role="group" aria-label="Amount">
            <button data-s="-1" aria-label="Less">−</button>
            <span><strong>${formatNumber(servings)}</strong> ${esc(r.unit || "servings")}${servings !== base ? ` <button class="link" data-s="reset">reset</button>` : ""}</span>
            <button data-s="1" aria-label="More">+</button>
          </div>` : ""}
          ${"wakeLock" in navigator ? `<button class="chip ${wakeLock ? "on" : ""}" id="wake">${wakeLock ? "Screen stays on" : "Keep screen on"}</button>` : ""}
        </div>
        <h2>Ingredients</h2>
        <ul class="ingredients">${ingredients}</ul>
        <h2>Steps</h2>
        <ol class="steps">${r.steps.map((s, i) => `<li class="${i === currentStep ? "current" : ""}" data-step="${i}">${esc(s)}</li>`).join("")}</ol>
        ${r.notes.length ? `<h2>Notes</h2><ul class="notes">${r.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
        ${r.made.length ? `<h2>Made it</h2><p class="made">${r.made.map(esc).join(", ")}</p>` : ""}
        ${r.tags.length ? `<p class="tag-row">${r.tags.map((t) => `<a class="chip" href="#/" data-tag="${esc(t)}">${esc(t)}</a>`).join("")}</p>` : ""}
      </article>`;

    app.querySelectorAll("[data-s]").forEach((b) =>
      b.addEventListener("click", () => {
        const v = b.dataset.s;
        if (v === "reset") servings = base;
        else {
          const step = base >= 12 ? base / 4 : base >= 4 ? 1 : 0.5;
          servings = Math.max(step, servings + Number(v) * step);
        }
        draw();
      })
    );
    app.querySelectorAll(".ingredients input").forEach((c) =>
      c.addEventListener("change", () => {
        const i = Number(c.dataset.i);
        c.checked ? done.add(i) : done.delete(i);
        c.closest("label").classList.toggle("done", c.checked);
      })
    );
    app.querySelectorAll(".steps li").forEach((li) =>
      li.addEventListener("click", () => {
        const i = Number(li.dataset.step);
        currentStep = currentStep === i ? -1 : i;
        app.querySelectorAll(".steps li").forEach((x) => x.classList.toggle("current", Number(x.dataset.step) === currentStep));
      })
    );
    app.querySelectorAll(".tag-row .chip").forEach((a) =>
      a.addEventListener("click", () => {
        state.tag = a.dataset.tag;
        state.query = "";
      })
    );
    const wake = $("#wake");
    if (wake) wake.addEventListener("click", async () => { await setWakeLock(!wakeLock); draw(); });
  };
  draw();
  window.scrollTo(0, 0);
}

function route() {
  const m = location.hash.match(/^#\/r\/(.+)$/);
  if (m) renderRecipe(decodeURIComponent(m[1]));
  else renderList();
}

// ---------- Start ----------

async function start() {
  try {
    const res = await fetch("recipes.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(res.status);
    state.recipes = await res.json();
  } catch {
    app.innerHTML = `<p class="empty">Couldn't load your recipes. Check your connection and reload.</p>`;
    return;
  }
  window.addEventListener("hashchange", route);
  route();
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

start();

