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
assert.equal(s("1/2 cup (55 grams) crumbled feta cheese", 2), "1 cup (110 grams) crumbled feta cheese");
assert.equal(s("1 1/4 cup (about 70 grams) breadcrumbs", 2), "2½ cup (about 140 grams) breadcrumbs");
assert.equal(s("1 28-ounce (795 grams) can of crushed tomatoes", 2), "2 28-ounce (795 grams) can of crushed tomatoes");
assert.equal(s("3 to 8 tablespoons water", 0.5), "1½ to 4 tablespoons water");
assert.equal(s("6 salmon fillets (4 oz. each)", 2/3), "4 salmon fillets (4 oz. each)");
assert.equal(s("1 pkg. (10 oz.) frozen corn, thawed", 2), "2 pkg. (10 oz.) frozen corn, thawed");
assert.equal(s("2 Tbsp. minced fresh tarragon or 2 tsp. dried tarragon", 0.5), "1 Tbsp. minced fresh tarragon or 1 tsp. dried tarragon");
console.log("scale tests passed");
