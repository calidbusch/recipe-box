// Run with: node tests/cook.test.mjs
import assert from "node:assert/strict";
import { findTimes, formatClock, cookIngredients } from "../cook.js";
import { readFileSync } from "node:fs";

const pick = (t) => findTimes(t).map((x) => [x.text, x.seconds, x.label]);

assert.deepEqual(pick("Cook the onion about 6 minutes, until soft."), [["6 minutes", 360, "6 min"]]);
assert.deepEqual(pick("Bake 25 to 35 minutes, until set."), [["25 to 35 minutes", 1500, "25 min"]]);
assert.deepEqual(pick("flip and bake 3 to 5 more minutes"), [["3 to 5 more minutes", 180, "3 min"]]);
assert.deepEqual(pick("Let it rise 1 hour, then bake 10 mins."), [["1 hour", 3600, "1 hr"], ["10 mins", 600, "10 min"]]);
assert.deepEqual(pick("Cook 1 minute more."), [["1 minute", 60, "1 min"]]);
assert.deepEqual(pick("Heat the oven to 425°F."), []);
assert.deepEqual(pick("Cut into 1/2 inch cubes."), []);
assert.deepEqual(pick("Keeps 2 days in the fridge."), []);
assert.deepEqual(pick("5-8 minutes"), [["5-8 minutes", 300, "5 min"]]);

assert.equal(formatClock(75), "1:15");
assert.equal(formatClock(600), "10:00");
assert.equal(formatClock(3725), "1:02:05");
assert.equal(formatClock(-3), "0:00");

// Which ingredients each step uses (cook mode's "For this step").
const recipes = JSON.parse(readFileSync(new URL("../recipes.json", import.meta.url)));
const uses = (slug, step) => {
  const r = recipes.find((x) => x.slug === slug);
  return cookIngredients(r)[step - 1].map((i) => r.ingredients[i].text);
};
const has = (list, word) => list.some((t) => t.toLowerCase().includes(word));

let s1 = uses("mexican-coleslaw-with-chicken", 1);
assert.ok(has(s1, "chicken") && has(s1, "cabbage") && has(s1, "green onions"));
assert.ok(!has(s1, "mayonnaise"), "dressing waits for its own step");
let s2 = uses("mexican-coleslaw-with-chicken", 2);
assert.ok(has(s2, "mayonnaise") && has(s2, "cumin"), "'whisk the dressing' gets the dressing");
assert.ok(!has(s2, "cabbage"));
assert.deepEqual(uses("mexican-coleslaw-with-chicken", 4), ["1/4 cup pumpkin seeds"]);

const t1 = uses("shrimp-tostadas", 1);
assert.ok(has(t1, "oil spray") && !has(t1, "tablespoons avocado oil"), "the tostadas' oil, not the shrimp's");
assert.ok(has(uses("shrimp-tostadas", 5), "cotija"));

const c4 = uses("white-chicken-chili", 4);
assert.ok(has(c4, "cayenne") && has(c4, "black pepper") && has(c4, "corn"));
assert.ok(!has(c4, "jalapeño") && !has(c4, "paprika"), "'pepper' is black pepper; 'the chili' isn't chili powder");
assert.ok(!has(uses("white-chicken-chili", 2), "lime"));

const f5 = uses("slice-n-bake-vanilla-bean-sugar-cookies", 5);
assert.ok(has(f5, "powdered sugar") && !has(f5, "brown sugar"), "'light and fluffy' isn't light brown sugar");
assert.ok(!has(f5, "1 1/2 cups"), "the frosting's butter, not the dough's");

// Every recipe works through, and no step lists an ingredient twice.
for (const r of recipes) {
  const per = cookIngredients(r);
  assert.equal(per.length, r.steps.length);
  for (const idx of per) assert.equal(new Set(idx).size, idx.length);
}

console.log("cook tests passed");
