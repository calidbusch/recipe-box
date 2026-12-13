// Helpers for cook mode: find cooking times in a step so they can become timers.

// "6 minutes", "25 to 35 minutes", "3 to 5 more minutes", "1 hour", "1 hr", "10 mins".
const TIME = /(\d+)(?:\s*(?:to|-|–)\s*(\d+))?\s+(?:more\s+)?(minutes?|mins?|hours?|hrs?)\b/gi;

// Returns [{ start, end, text, seconds, label }] for each time in the text.
// A range starts the timer at its low end, the time to start checking.
export function findTimes(text) {
  const out = [];
  for (const m of text.matchAll(TIME)) {
    const n = Number(m[1]);
    const hours = /^h/i.test(m[3]);
    const seconds = n * (hours ? 3600 : 60);
    if (!seconds) continue;
    out.push({ start: m.index, end: m.index + m[0].length, text: m[0], seconds, label: `${n} ${hours ? "hr" : "min"}` });
  }
  return out;
}

// 75 -> "1:15", 3725 -> "1:02:05"
export function formatClock(total) {
  const s = Math.max(0, Math.ceil(total));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const pad = (x) => String(x).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

// ---------- Which ingredients a step uses ----------
// Steps are written in our own words, so we look for each ingredient's name in
// the step: its last two words ("green onions"), its main word ("onions"), or
// another telling word ("cotija" in "Cotija cheese"). Where two ingredients
// claim the same words, the closer match wins, so "green onions" doesn't also
// pull in "red onion". A step that names no ingredient but names one group
// ("Whisk the dressing ingredients") gets that group's ingredients.

const plain = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/[’‘]/g, "'").replace(/\([^)]*\)/g, " ");

const UNITS = new Set(("cup cups c tablespoon tablespoons tbsp tbs tbsps teaspoon teaspoons tsp tsps pound pounds lb lbs " +
  "ounce ounces oz g gram grams kg ml l liter liters quart quarts pint pints can cans jar jars package packages pkg " +
  "stick sticks clove cloves pinch pinches dash dashes handful handfuls bunch bunches head heads sprig sprigs " +
  "slice slices piece pieces inch inches sachet sachets box boxes bag bags container containers").split(" "));
const PREP = new Set(("chopped diced sliced minced shredded grated crumbled cubed halved quartered drained rinsed juiced " +
  "zested peeled deveined trimmed softened melted beaten divided packed sifted thawed cooked toasted removed seeded " +
  "cored torn smashed crushed patted dried optional taste serving garnish needed more about plus room temperature " +
  "finely roughly thinly coarsely freshly cracked lightly well into to for of and the a an at in on with as such like " +
  "tails skin bone bones cut").split(" "));
const GENERIC = new Set(("fresh large medium small ground raw whole boneless skinless quick pickled red green white " +
  "black yellow orange purple dried extra virgin kosher sea fine flaky unsalted salted light dark plain frozen canned " +
  "hot sweet low sodium reduced fat full juice zest oil sauce powder cheese leaves seeds baby young mild spicy " +
  "store bought homemade good quality best baking cooking warm cold heavy all purpose").split(" "));

const stem = (w) => (/ies$/.test(w) ? w.slice(0, -3) + "y" : /oes$/.test(w) ? w.slice(0, -2) :
  /[^s]s$/.test(w) && w.length > 3 ? w.slice(0, -1) : w);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordRe = (w) => String.raw`\b${esc(stem(w))}(?:s|es)?\b`.replace("y(?:s|es)?", "(?:y|ies)");

// The words that name an ingredient line, most telling first: [{ re, score }].
export function ingredientKeys(text) {
  const core = plain(text).split(",")[0];
  const keys = [];
  const alts = core.split(/\b(?:or|and)\b/);
  for (const alt of alts) {
    const seq = (alt.match(/[a-z][a-z'-]*/g) || []).filter((w) => !UNITS.has(w) && !PREP.has(w));
    // "light or dark brown sugar": "light" alone isn't an ingredient.
    if (!seq.length || (alts.length > 1 && seq.length === 1 && GENERIC.has(seq[0]))) continue;
    const head = seq[seq.length - 1];
    if (seq.length > 1) keys.push({ re: `\\b${esc(seq[seq.length - 2])}[ -]${wordRe(head).slice(2)}`, score: 3 });
    // A plain head ("oil", "cheese", "sauce") says little next to a telling word:
    // "Cotija cheese" is known by "cotija", and "the sauce" isn't the fish sauce.
    const telling = seq.slice(0, -1).filter((w) => !GENERIC.has(w) && w.length > 2);
    const plainHead = GENERIC.has(head) && telling.length;
    keys.push({ re: wordRe(head), score: plainHead ? 1 : 2, head: true });
    for (const w of telling) keys.push({ re: wordRe(w), score: plainHead ? 2 : 1 });
  }
  return keys;
}

// Indexes into `ingredients` ([{ text, group }]) that the step uses, in list order.
// `title` is the recipe's title: its last word names the dish, so "the chili"
// in a step doesn't pull in chili powder.
export function stepIngredients(step, ingredients, title = "", usedBefore = new Set()) {
  const s = plain(step);
  const dish = (plain(title).match(/[a-z]+/g) || []).pop() || "";
  const serving = /\bserv|\bgarnish/.test(s);
  const info = ingredients.map((ing) => {
    const all = ingredientKeys(ing.text);
    const kept = all.filter((k) => k.head || k.score > 2 || !dish || k.re !== wordRe(dish));
    const keys = kept.length ? kept : all;
    return { keys, plainName: !keys.some((k) => k.score === 1), forServing: /for (?:serving|garnish)/.test(plain(ing.text)) };
  });
  const hits = [];
  info.forEach(({ keys, forServing }, i) => {
    if (forServing && !serving) return;
    for (const k of keys) {
      for (const m of s.matchAll(new RegExp(k.re, "g"))) hits.push({ i, score: k.score, a: m.index, b: m.index + m[0].length });
    }
  });
  const overlaps = (h, o) => o.i !== h.i && o.a < h.b && h.a < o.b;
  // 1. A closer match wins: "green onions" beats "onion".
  let live = hits.filter((h) => !hits.some((o) => overlaps(h, o) && o.score > h.score));
  // 2. On a tie for the same words, an ingredient known only by that word wins over
  //    one with its own telling word ("pepper" is black pepper, not jalapeño pepper).
  live = live.filter((h) => !(info[h.i].keys.some((k) => k.score === 1)) ||
    !live.some((o) => overlaps(h, o) && o.score === h.score && info[o.i].plainName));
  // 3. Still tied: keep the one whose group the step uses most.
  const used = new Set(live.map((h) => h.i));
  const groupUse = (i) => [...used].filter((j) => j !== i && ingredients[j].group && ingredients[j].group === ingredients[i].group).length;
  live = live.filter((h) => !live.some((o) => overlaps(h, o) && o.score === h.score &&
    (groupUse(o.i) > groupUse(h.i) || (groupUse(o.i) === groupUse(h.i) && o.i < h.i))));
  const keep = new Set(live.map((h) => h.i));
  // 4. A loose match from another part of the recipe gives way when this step is
  //    plainly about one part that has the same word ("spray with oil" means the
  //    tostadas' oil spray, not the shrimp's 2 tablespoons of oil).
  const groupCount = (g) => [...keep].filter((j) => ingredients[j].group === g).length;
  for (const i of [...keep]) {
    const g = ingredients[i].group;
    if (!g || groupCount(g) > 1) continue;
    const mine = live.filter((h) => h.i === i);
    if (mine.some((h) => h.score > 2)) continue;
    const words = mine.map((h) => s.slice(h.a, h.b));
    const shared = [...keep].some((j) => j !== i && ingredients[j].group && ingredients[j].group !== g &&
      groupCount(ingredients[j].group) > 1 && words.some((w) => plain(ingredients[j].text).includes(w)));
    if (shared) keep.delete(i);
  }
  // A step that names a part of the recipe ("whisk the dressing", "mix the
  // meatball ingredients") gets that whole part the first time it comes up, unless
  // the part is named for an ingredient ("For the shrimp"). Later, "pour in the
  // sauce" means the finished sauce, so loose matches on that word are dropped.
  const groups = [...new Set(ingredients.map((g) => g.group).filter(Boolean))];
  for (const g of groups) {
    const words = (plain(g).match(/[a-z]+/g) || []).filter((w) => !PREP.has(w));
    const last = words[words.length - 1];
    if (!last) continue;
    const re = new RegExp(wordRe(last));
    const sentence = s.split(/(?<=[.;:!?])\s+/).find((x) => re.test(x));
    if (!sentence) continue;
    const isIngredient = info.some(({ keys }) => keys.some((k) => k.score > 1 && k.re === wordRe(last)));
    if (isIngredient) continue;
    for (const h of live) if (h.score === 1 && re.test(s.slice(h.a, h.b)) && !live.some((o) => o.i === h.i && o.score > 1)) keep.delete(h.i);
    const members = ingredients.map((ing, i) => (ing.group === g ? i : -1)).filter((i) => i >= 0);
    const makesIt = /\b(?:ingredients?|mix|whisk|stir|make|combine|beat|for the)\b/.test(sentence);
    if (!makesIt || members.some((i) => usedBefore.has(i))) continue;
    members.forEach((i) => keep.add(i));
    // Words this part covers ("butter" in a frosting step) mean this part's butter.
    const memberText = members.map((i) => plain(ingredients[i].text)).join(" | ");
    for (const j of [...keep]) {
      if (members.includes(j)) continue;
      const mine = live.filter((h) => h.i === j);
      if (mine.length && mine.every((h) => memberText.includes(s.slice(h.a, h.b)))) keep.delete(j);
    }
  }
  return [...keep].sort((x, y) => x - y);
}

// The ingredients each step of a recipe uses: an array of index arrays, one per step.
export function cookIngredients(recipe) {
  const used = new Set();
  return recipe.steps.map((step) => {
    const idx = stepIngredients(step, recipe.ingredients, recipe.title, used);
    idx.forEach((i) => used.add(i));
    return idx;
  });
}
