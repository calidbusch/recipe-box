// Builds recipes.json from the Markdown files in recipes/.
// No dependencies: run with `node tools/build.mjs`.
// Exits non-zero (and names the file) if a recipe is malformed, so a bad
// recipe never reaches the site.

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "recipes");

// Frontmatter: `key: value` lines; `[a, b]` is a list; quotes are optional.
function parseFrontmatter(text, file) {
  const data = {};
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf(":");
    if (i < 1) throw new Error(`${file}: bad frontmatter line "${line}"`);
    const key = line.slice(0, i).trim();
    let value = line.slice(i + 1).trim();
    if (value.startsWith("[") && value.endsWith("]")) {
      value = value
        .slice(1, -1)
        .split(",")
        .map((s) => unquote(s.trim()))
        .filter(Boolean);
    } else {
      value = unquote(value);
      if (/^\d+(\.\d+)?$/.test(value)) value = Number(value);
    }
    data[key] = value;
  }
  return data;
}

function unquote(s) {
  return s.replace(/^(['"])(.*)\1$/, "$2");
}

// Body: an intro paragraph, then `## Ingredients`, `## Steps`, `## Notes`.
// `### Sub-heading` inside Ingredients starts a group (e.g. "Dressing").
function parseBody(text, file) {
  const sections = {};
  let current = "intro";
  sections[current] = [];
  for (const raw of text.split("\n")) {
    const h2 = raw.match(/^##\s+(.+?)\s*$/);
    if (h2) {
      current = h2[1].toLowerCase();
      sections[current] = [];
      continue;
    }
    sections[current].push(raw);
  }

  const ingredients = [];
  let group = null;
  for (const line of sections["ingredients"] || []) {
    const h3 = line.match(/^###\s+(.+?)\s*$/);
    if (h3) {
      group = h3[1];
      continue;
    }
    const item = line.match(/^\s*[-*]\s+(.+)$/);
    if (item) ingredients.push({ text: item[1].trim(), group });
  }

  const steps = [];
  for (const line of sections["steps"] || []) {
    const m = line.match(/^\s*(?:\d+[.)]|[-*])\s+(.+)$/);
    if (m) steps.push(m[1].trim());
    else if (line.trim() && steps.length) steps[steps.length - 1] += " " + line.trim();
  }

  const bullets = (lines) => (lines || []).map((l) => l.replace(/^\s*[-*]\s+/, "").trim()).filter(Boolean);
  const notes = bullets(sections["notes"]);
  const my_notes = bullets(sections["my notes"]);

  if (!ingredients.length) throw new Error(`${file}: no "## Ingredients" list`);
  if (!steps.length) throw new Error(`${file}: no "## Steps" list`);

  return {
    intro: (sections["intro"] || []).join("\n").trim(),
    ingredients,
    steps,
    notes,
    my_notes,
  };
}

// "30 min", "1 hr", "1 hr 15 min", "about 2 hr (1 hr rise)" -> minutes.
export function parseMinutes(time) {
  const t = String(time || "").replace(/\([^)]*\)/g, "").toLowerCase();
  const h = t.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/);
  const m = t.match(/(\d+)\s*(?:m|min|mins|minutes?)\b/);
  if (!h && !m) return null;
  return Math.round((h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0));
}

// A photo is photos/<slug>.jpg (or .jpeg, .png, .webp), or the file named by
// `photo:` in the frontmatter.
function findPhoto(slug, named, file) {
  if (named) {
    if (!existsSync(join(root, "photos", named))) throw new Error(`${file}: photo "photos/${named}" not found`);
    return `photos/${named}`;
  }
  for (const ext of ["jpg", "jpeg", "png", "webp"]) if (existsSync(join(root, "photos", `${slug}.${ext}`))) return `photos/${slug}.${ext}`;
  return "";
}

const recipes = [];
for (const name of readdirSync(dir).filter((f) => f.endsWith(".md")).sort()) {
  const file = join("recipes", name);
  const text = readFileSync(join(dir, name), "utf8").replace(/\r\n/g, "\n");
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error(`${file}: missing --- frontmatter ---`);
  const meta = parseFrontmatter(m[1], file);
  if (!meta.title) throw new Error(`${file}: missing title`);
  const slug = basename(name, ".md");
  recipes.push({
    slug,
    title: meta.title,
    source: meta.source || "",
    source_url: meta.source_url || "",
    servings: typeof meta.servings === "number" ? meta.servings : null,
    unit: meta.unit ? String(meta.unit) : "servings",
    time: meta.time ? String(meta.time) : "",
    minutes: parseMinutes(meta.time),
    photo: findPhoto(slug, meta.photo ? String(meta.photo) : "", file),
    tags: Array.isArray(meta.tags) ? meta.tags : meta.tags ? [String(meta.tags)] : [],
    rating: typeof meta.rating === "number" ? meta.rating : null,
    made: Array.isArray(meta.made) ? meta.made : meta.made ? [String(meta.made)] : [],
    added: meta.added ? String(meta.added) : "",
    ...parseBody(m[2], file),
  });
}

recipes.sort((a, b) => a.title.localeCompare(b.title));
writeFileSync(join(root, "recipes.json"), JSON.stringify(recipes, null, 1) + "\n");
console.log(`Built recipes.json with ${recipes.length} recipe(s).`);
