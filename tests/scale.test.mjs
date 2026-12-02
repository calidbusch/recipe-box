// Run with: node tests/scale.test.mjs
import assert from "node:assert/strict";
import { scaleIngredient as s, formatNumber, parseNumber } from "../scale.js";

assert.equal(parseNumber("1 1/2"), 1.5);
assert.equal(parseNumber("¾"), 0.75);
assert.equal(parseNumber("1½"), 1.5);
assert.equal(formatNumber(0.5), "½");
assert.equal(formatNumber(2.25), "2¼");
assert.equal(formatNumber(0.99), "1");
assert.equal(formatNumber(12.5), "12½");

assert.equal(s("1 1/2 tbsp sugar", 2), "3 tbsp sugar");
assert.equal(s("1 lb carrots", 0.5), "½ lb carrots");
assert.equal(s("2-3 cloves garlic", 2), "4-6 cloves garlic");
assert.equal(s("½ cup milk", 3), "1½ cup milk");
assert.equal(s("1/2 tbsp gochugaru (or 1/4 tsp cayenne plus 1 tsp paprika)", 2), "1 tbsp gochugaru (or ½ tsp cayenne plus 2 tsp paprika)");
assert.equal(s("2 (14 oz) cans tomatoes", 2), "4 (14 oz) cans tomatoes");
assert.equal(s("Salt to taste", 2), "Salt to taste");
assert.equal(s("3 tbsp oil", 1), "3 tbsp oil");
console.log("scale tests passed");
