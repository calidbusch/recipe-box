// Builds one shopping list from several recipes. Lines with the same unit and
// the same ingredient name are added together ("1 tbsp olive oil" + "2 tbsp
// olive oil" -> "3 tbsp olive oil"). Anything it can't safely add up (ranges,
// different units) stays on its own line, so nothing is ever lost.

import { scaleIngredient, parseNumber, formatNumber, NUM_PATTERN } from "./scale.js";

const UNIT_ALIASES = [
  ["tsp", /^(?:tsps?|teaspoons?)$/i],
  ["tbsp", /^(?:tbsps?|tbs|tb|tablespoons?)$/i],
  ["cup", /^(?:cups?|c)$/i],
  ["oz", /^(?:oz|ounces?)$/i],
  ["lb", /^(?:lbs?|pounds?)$/i],
  ["g", /^(?:g|grams?)$/i],
  ["kg", /^(?:kg|kilograms?)$/i],
  ["ml", /^(?:ml|milliliters?|millilitres?)$/i],
  ["clove", /^(?:cloves?)$/i],
];
const UNIT_WORD = "(tsp|teaspoons?|tbsp|tbsps|tbs|tb|tablespoons?|T|cups?|c|oz|ounces?|lbs?|pounds?|g|grams?|kg|kilograms?|ml|milliliters?|millilitres?|cloves?)\\.?(?![\\w])";
const LINE = new RegExp(`^(${NUM_PATTERN}(?:\\s*(?:-|–|to)\\s*${NUM_PATTERN})?)\\s*(?:${UNIT_WORD})?\\s*(.*)$`, "i");

function normalUnit(u) {
  if (!u) return "";
  if (u === "t") return "tsp";
  if (u === "T") return "tbsp";
  for (const [name, re] of UNIT_ALIASES) if (re.test(u)) return name;
  return u.toLowerCase();
}

function cleanName(rest) {
  return rest
    .replace(/^\([^)]*\)\s*/, "")
    .replace(/^of\s+/i, "")
    .split(/,|\s\(|\s-\s|\s–\s/)[0]
    .trim();
}

function nameKey(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length > 3 ? w.replace(/(?:es|s)$/, "") : w))
    .join(" ");
}

function showUnit(unit, qty) {
  if (!unit) return "";
  if (unit === "cup" || unit === "clove") return qty > 1 ? `${unit}s` : unit;
  return unit;
}

export function parseLine(text) {
  const m = text.match(LINE);
  if (!m) return { qty: null, unit: "", name: text.trim(), key: nameKey(text), text };
  const [, amount, unitWord, rest] = m;
  const isRange = /-|–|\bto\b/.test(amount.trim().replace(/^\d+\s+\d+\/\d+$/, ""));
  let unit = normalUnit(unitWord);
  let name = cleanName(rest) || rest.trim();
  // "2 garlic cloves" reads the same as "2 cloves garlic".
  const cloves = !unit && name.match(/^(.*\S)\s+cloves?$/i);
  if (cloves) { unit = "clove"; name = cloves[1]; }
  return { qty: isRange ? null : parseNumber(amount), unit, name, key: nameKey(name), text };
}

// Units that can be added together, measured in a base unit.
const DIMENSIONS = {
  tsp: ["volume", 1], tbsp: ["volume", 3], cup: ["volume", 48],
  oz: ["weight", 1], lb: ["weight", 16],
  g: ["metric", 1], kg: ["metric", 1000],
};

function formatAmount(dim, total, unit) {
  const n = (x) => formatNumber(x);
  if (dim === "volume") {
    if (total >= 24) return `${n(total / 48)} ${total / 48 > 1 ? "cups" : "cup"}`;
    if (total >= 3) return `${n(total / 3)} tbsp`;
    return `${n(total)} tsp`;
  }
  if (dim === "weight") return total >= 16 ? `${n(total / 16)} lb` : `${n(total)} oz`;
  if (dim === "metric") return total >= 1000 ? `${n(total / 1000)} kg` : `${n(total)} g`;
  return `${n(total)}${showUnit(unit, total) ? " " + showUnit(unit, total) : ""}`;
}

// picks: [{ recipe, servings }]; servings may be null for recipes without a yield.
export function buildList(picks) {
  const groups = new Map();
  for (const { recipe, servings } of picks) {
    const factor = recipe.servings && servings ? servings / recipe.servings : 1;
    for (const ing of recipe.ingredients) {
      const p = parseLine(scaleIngredient(ing.text, factor));
      if (!groups.has(p.key)) groups.set(p.key, []);
      groups.get(p.key).push({ ...p, recipe: recipe.title });
    }
  }
  const out = [];
  for (const [key, entries] of groups) {
    const recipesOf = (list) => [...new Set(list.map((e) => e.recipe))];
    if (entries.length === 1) {
      out.push({ key, text: entries[0].text, recipes: [entries[0].recipe], sort: key });
      continue;
    }
    const numeric = entries.filter((e) => e.qty != null);
    const other = entries.filter((e) => e.qty == null);
    if (numeric.length) {
      const buckets = new Map();
      for (const e of numeric) {
        const [dim, size] = DIMENSIONS[e.unit] || [`unit:${e.unit}`, 1];
        if (!buckets.has(dim)) buckets.set(dim, { total: 0, unit: e.unit });
        buckets.get(dim).total += e.qty * size;
      }
      const amounts = [...buckets].map(([dim, b]) => formatAmount(dim, b.total, b.unit));
      out.push({
        key,
        text: numeric.length === 1 ? numeric[0].text : `${amounts.join(" + ")} ${numeric[0].name}`,
        recipes: recipesOf(numeric),
        sort: key,
      });
    }
    // Lines without a plain amount: identical wording shows once, the rest as written.
    const seen = new Map();
    for (const e of other) {
      const k = e.text.toLowerCase();
      if (!seen.has(k)) seen.set(k, []);
      seen.get(k).push(e);
    }
    let i = 0;
    for (const list of seen.values()) out.push({ key: `${key}#${i++}`, text: list[0].text, recipes: recipesOf(list), sort: key });
  }
  return out.sort((a, b) => a.sort.localeCompare(b.sort) || a.key.localeCompare(b.key));
}
