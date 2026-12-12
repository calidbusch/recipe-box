import assert from "node:assert/strict";
import { parseLine, buildList, SECTIONS } from "../grocery.js";
import { itemFor } from "../aisles.js";

const p = parseLine("2 Tbsps basil, finely chopped");
assert.equal(p.qty, 2); assert.equal(p.unit, "tbsp"); assert.equal(p.name, "basil");
assert.equal(parseLine("1 1/2 cups coconut milk, light (canned)").qty, 1.5);
assert.equal(parseLine("5 - 6 kaffir limes leaves (optional)").qty, null);
assert.equal(parseLine("1 tsp. seafood seasoning").unit, "tsp");
assert.equal(parseLine("2 garlic cloves, grated").unit, "clove");
assert.equal(parseLine("4 Tb unsalted butter, melted").unit, "tbsp");

const a = { title: "A", servings: 4, ingredients: [{ text: "1 tablespoon olive oil" }, { text: "2 cloves garlic, minced" }, { text: "salt and pepper" }, { text: "1 cup flour" }] };
const b = { title: "B", servings: 2, ingredients: [{ text: "2 tbsp olive oil" }, { text: "3 cloves garlic" }, { text: "salt and pepper" }, { text: "100 g flour" }] };
const list = buildList([{ recipe: a, servings: 4 }, { recipe: b, servings: 4 }]);
const texts = list.map((x) => x.text);
assert.ok(texts.includes("Olive oil: 5 tbsp"), texts.join(" | "));
assert.ok(texts.includes("Garlic: 8 cloves"), texts.join(" | "));
assert.equal(texts.filter((t) => /salt/i.test(t)).length, 1, texts.join(" | "));
assert.ok(texts.includes("salt and pepper"), texts.join(" | "));
assert.ok(texts.includes("All-purpose flour: 1 cup + 200 g"), texts.join(" | "));
const oil = list.find((x) => x.name === "Olive oil");
assert.deepEqual(oil.recipes, ["A", "B"]);
assert.deepEqual(oil.lines.map((l) => l.text), ["1 tablespoon olive oil", "4 tbsp olive oil"]); // original lines kept (B doubled)
// A single line keeps its original wording.
assert.ok(buildList([{ recipe: a, servings: 4 }]).some((x) => x.text === "2 cloves garlic, minced"));
// Different spoon sizes add up; "garlic cloves" matches "cloves garlic".
const c = { title: "C", servings: 1, ingredients: [{ text: "1 Tbsp fish sauce" }, { text: "1 garlic clove, grated" }] };
const d = { title: "D", servings: 1, ingredients: [{ text: "1 tsp fish sauce" }, { text: "2 cloves garlic" }] };
const t2 = buildList([{ recipe: c, servings: 1 }, { recipe: d, servings: 1 }]).map((x) => x.text);
assert.ok(t2.includes("Fish sauce: 1⅓ tbsp"), t2.join(" | "));
assert.ok(t2.includes("Garlic: 3 cloves"), t2.join(" | "));

// Items and store sections.
const sec = (t) => itemFor(t)?.section;
const name = (t) => itemFor(t)?.name;
assert.equal(name("1/2 teaspoon garlic powder"), "Garlic powder");
assert.equal(name("2 cloves garlic minced"), "Garlic");
assert.equal(name("4 cups low-sodium chicken broth"), "Chicken broth");
assert.equal(name("1 lb rotisserie chicken shredded"), "Cooked chicken (rotisserie)");
assert.equal(name("1 pound boneless, skinless chicken breasts or small thighs"), "Chicken");
assert.equal(name("Pinch of red pepper flakes"), "Red pepper flakes");
assert.equal(name("1/2 red pepper - diced"), "Bell peppers");
assert.equal(name("1 large jalapeño pepper, seeds and ribs removed"), "Jalapeños");
assert.equal(name("Jalapeño ranch, for drizzling"), "Jalapeño ranch");
assert.equal(name("1/2 cup quick pickled red onion or Escabeche"), "Pickled red onions");
assert.equal(name("1/2 medium red onion - diced"), "Red onions");
assert.equal(name("8 scallions, green parts only"), "Green onions");
assert.equal(name("2 tablespoons avocado oil or olive oil"), "Avocado oil");
assert.equal(name("10 small flour tortillas"), "Flour tortillas");
assert.equal(name("4 1/2 cups all purpose flour"), "All-purpose flour");
assert.equal(name("8 corn tortillas"), "Corn tortillas");
assert.equal(name("1 cup fresh or frozen corn kernels"), "Corn");
assert.equal(name("2 teaspoons Dijon mustard"), "Dijon mustard");
assert.equal(name("1 1/2 cups coconut milk, light (canned)"), "Coconut milk");
assert.equal(name("Pinch cloves"), "Ground cloves");
assert.equal(name("1 Tablespoon fresh lime juice"), "Limes");
assert.equal(sec("2 avocados"), "Produce");
assert.equal(sec("1 cup mayonnaise"), "Oils, sauces & condiments");
assert.equal(sec("2 (15-ounce) cans cannellini beans, rinsed and drained"), "Canned & jarred");
assert.equal(itemFor("3/4 cup warm water").have, true);
assert.equal(itemFor("1 cup unicorn tears"), null);
assert.equal(parseLine("2 (15-ounce) cans cannellini beans").unit, "can");
assert.equal(parseLine("3 sticks (1 1/2 cups) salted butter").unit, "stick");

// A garnish line listing several things is split into its sections, keeping the "for serving" note.
const chili = { title: "Chili", servings: 4, ingredients: [{ text: "Shredded Cheddar or Monterey Jack cheese, pickled jalapeño slices, diced avocado, sour cream, chopped fresh cilantro and crushed tortilla chips, for serving (optional)" }] };
const g = buildList([{ recipe: chili, servings: 4 }]);
assert.equal(g.length, 6, g.map((x) => x.text).join(" | "));
assert.ok(g.some((x) => x.name === "Avocados" && x.text === "diced avocado, for serving, optional"), g.map((x) => x.text).join(" | "));
// Lines with "such as" stay whole.
assert.equal(buildList([{ recipe: { title: "S", ingredients: [{ text: "2 cups herbs, such as parsley, cilantro, dill and tarragon" }] }, servings: null }]).length, 1);
// Store order: produce first, unknown last.
const mixed = buildList([{ recipe: { title: "M", ingredients: [{ text: "1 cup unicorn tears" }, { text: "1 cup mayonnaise" }, { text: "2 avocados" }] }, servings: null }]);
assert.deepEqual(mixed.map((x) => x.section), ["Produce", "Oils, sauces & condiments", "Other"]);
assert.ok(SECTIONS.includes("Produce"));
console.log("grocery tests passed");
