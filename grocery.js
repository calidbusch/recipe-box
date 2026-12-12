// Builds one shopping list from several recipes. Each ingredient line is matched
// to a grocery item and store section (aisles.js); lines for the same item are
// grouped, and their amounts added up where the units allow ("1 tbsp olive oil"
// + "2 tbsp olive oil" -> "Olive oil: 3 tbsp"). Every original line is kept with
// the item, so nothing is ever lost.

import { scaleIngredient, parseNumber, formatNumber, NUM_PATTERN } from "./scale.js";
import { SECTIONS, itemFor } from "./aisles.js";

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
  if (unit === "bunch") return qty > 1 ? "bunches" : unit;
  if (["cup", "clove", "can", "stick", "sprig", "package", "head", "sachet"].includes(unit)) return qty > 1 ? `${unit}s` : unit;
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
  // "2 cans beans", "3 sticks butter", "2 sprigs thyme": the word after the number is the unit.
  const counted = !unit && name.match(/^(cans?|sticks?|sprigs?|pkgs?|packages?|bunch(?:es)?|heads?|sachets?)\b\.?\s*(.*)$/i);
  if (counted) { unit = counted[1].toLowerCase().replace(/^pkgs?$|^packages?$/, "package").replace(/(?:es|s)$/, "").replace(/^bunch$/, "bunch"); name = counted[2] || name; }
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

// A line listing several garnishes ("Shredded cheese, sliced jalapeños, sour cream and
// chopped cilantro, for serving") is split so each lands in its own section.
function splitLine(text) {
  if (/^\s*[\d½⅓⅔¼¾⅛]/.test(text) || /such as/i.test(text)) return [text];
  const parts = text.split(/,\s*|\s+and\s+/).map((x) => x.trim()).filter(Boolean);
  if (parts.length < 3) return [text];
  const items = parts.map((x) => itemFor(x));
  const known = new Set(items.filter(Boolean).map((it) => it.name));
  if (known.size < 3) return [text];
  const tail = parts.filter((_, i) => !items[i]).join(", ").replace(/\s*\(([^)]*)\)/g, ", $1").replace(/\s+/g, " ").trim();
  return parts.filter((_, i) => items[i]).map((x) => (tail ? `${x}, ${tail}` : x));
}

// picks: [{ recipe, servings }]; servings may be null for recipes without a yield.
// Returns items in store order: { key, name, section, have, text, amount, lines: [{ text, recipe }], recipes }.
// `have` is true for things nobody shops for (water). `text` is the line to copy.
export function buildList(picks) {
  const groups = new Map();
  for (const { recipe, servings } of picks) {
    const factor = recipe.servings && servings ? servings / recipe.servings : 1;
    for (const ing of recipe.ingredients) {
      for (const part of splitLine(scaleIngredient(ing.text, factor))) {
        const p = parseLine(part);
        const item = itemFor(part);
        const key = item ? `item:${item.name}` : `line:${p.key}`;
        if (!groups.has(key)) groups.set(key, { key, name: item ? item.name : p.name || part, section: item ? item.section : "Other", have: !!(item && item.have), entries: [] });
        groups.get(key).entries.push({ ...p, recipe: recipe.title });
      }
    }
  }
  const out = [];
  for (const g of groups.values()) {
    const { entries } = g;
    const lines = entries.map((e) => ({ text: e.text, recipe: e.recipe }));
    const recipes = [...new Set(entries.map((e) => e.recipe))];
    let amount = "";
    const numeric = entries.filter((e) => e.qty != null);
    if (entries.length > 1 && numeric.length) {
      const buckets = new Map();
      for (const e of numeric) {
        const [dim, size] = DIMENSIONS[e.unit] || [`unit:${e.unit}`, 1];
        if (!buckets.has(dim)) buckets.set(dim, { total: 0, unit: e.unit });
        buckets.get(dim).total += e.qty * size;
      }
      amount = [...buckets].map(([dim, b]) => formatAmount(dim, b.total, b.unit)).join(" + ");
      if (numeric.length < entries.length) amount += " + more";
    }
    // Lines with the very same wording (two recipes both saying "salt and pepper") show once.
    const unique = [...new Set(lines.map((l) => l.text.toLowerCase()))];
    const single = unique.length === 1 && !amount;
    const text = entries.length === 1 || single ? entries[0].text : amount ? `${g.name}: ${amount}` : g.name;
    out.push({ key: g.key, name: g.name, section: g.section, have: g.have, text, amount, lines, recipes });
  }
  const order = (s) => { const i = SECTIONS.indexOf(s); return i < 0 ? SECTIONS.length : i; };
  return out.sort((a, b) => order(a.section) - order(b.section) || a.name.localeCompare(b.name));
}

export { SECTIONS };
