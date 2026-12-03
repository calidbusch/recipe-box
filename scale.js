// Scales ingredient quantities, e.g. "1 1/2 tbsp sugar" x2 -> "3 tbsp sugar".
// Handles whole numbers, decimals, fractions, mixed numbers, unicode
// fractions (½) and ranges (2-3). Only the leading quantity and later
// quantities followed by a unit ("or 1/4 tsp cayenne", "(55 grams)") change;
// a package or piece size in parentheses like "2 (14 oz) cans" or
// "6 fillets (4 oz. each)" is left alone.

const UNICODE_FRACTIONS = { "½": 0.5, "⅓": 1 / 3, "⅔": 2 / 3, "¼": 0.25, "¾": 0.75, "⅛": 0.125, "⅜": 0.375, "⅝": 0.625, "⅞": 0.875 };
const UNITS = "tsp|teaspoons?|tbsp|tablespoons?|cups?|c|oz|ounces?|lbs?|pounds?|g|grams?|kg|ml|l|liters?|litres?|cloves?|cans?|sticks?|pinch(?:es)?|quarts?|qt|pints?|pt";
const NUM = "(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d*\\.?\\d+\\s*[½⅓⅔¼¾⅛⅜⅝⅞]|[½⅓⅔¼¾⅛⅜⅝⅞]|\\d*\\.\\d+|\\d+)";
export const NUM_PATTERN = NUM;
const RANGE = `${NUM}(?:\\s*(?:-|–|to)\\s*${NUM})?`;
const LEADING = new RegExp(`^${RANGE}`);
const WITH_UNIT = new RegExp(`([\\s(])(${RANGE})(?=\\s*(?:${UNITS})\\b)`, "gi");
const PACKAGE = /\b(?:cans?|jars?|packages?|pkgs?|box(?:es)?|bags?|cartons?|bottles?)\b|\beach\)/i;

export function parseNumber(s) {
  s = s.trim();
  let m;
  if ((m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/))) return +m[1] + +m[2] / +m[3];
  if ((m = s.match(/^(\d+)\/(\d+)$/))) return +m[1] / +m[2];
  if ((m = s.match(/^(\d*\.?\d*)\s*([½⅓⅔¼¾⅛⅜⅝⅞])$/))) return (m[1] ? +m[1] : 0) + UNICODE_FRACTIONS[m[2]];
  return parseFloat(s);
}

const NICE = [[0, ""], [0.125, "⅛"], [0.25, "¼"], [1 / 3, "⅓"], [0.375, "⅜"], [0.5, "½"], [0.625, "⅝"], [2 / 3, "⅔"], [0.75, "¾"], [0.875, "⅞"], [1, ""]];

export function formatNumber(n) {
  if (n >= 20) return String(Math.round(n));
  if (n >= 10) return String(Math.round(n * 2) / 2).replace(".5", "½");
  let whole = Math.floor(n);
  const frac = n - whole;
  let best = NICE[0];
  for (const pair of NICE) if (Math.abs(pair[0] - frac) < Math.abs(best[0] - frac)) best = pair;
  if (best[0] === 1) { whole += 1; best = NICE[0]; }
  if (whole === 0 && !best[1]) return String(Math.round(n * 100) / 100);
  return `${whole || ""}${best[1]}`;
}

function scaleRange(text, factor) {
  return text.replace(new RegExp(NUM, "g"), (n) => formatNumber(parseNumber(n) * factor));
}

export function scaleIngredient(text, factor) {
  if (factor === 1) return text;
  const lead = text.match(LEADING);
  const head = lead ? scaleRange(lead[0], factor) : "";
  const isPackage = PACKAGE.test(text);
  const tail = text
    .slice(lead ? lead[0].length : 0)
    .replace(WITH_UNIT, (m, pre, q) => (pre === "(" && isPackage ? m : pre + scaleRange(q, factor)));
  return head + tail;
}
