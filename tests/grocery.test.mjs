import assert from "node:assert/strict";
import { parseLine, buildList } from "../grocery.js";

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
assert.ok(texts.includes("5 tbsp olive oil"), texts.join(" | "));
assert.ok(texts.includes("8 cloves garlic"), texts.join(" | "));
assert.equal(texts.filter((t) => t === "salt and pepper").length, 1);
assert.ok(texts.includes("1 cup + 200 g flour"), texts.join(" | "));
assert.deepEqual(list.find((x) => x.text === "5 tbsp olive oil").recipes, ["A", "B"]);
// A single line keeps its original wording.
assert.ok(buildList([{ recipe: a, servings: 4 }]).some((x) => x.text === "2 cloves garlic, minced"));
// Different spoon sizes add up; "garlic cloves" matches "cloves garlic".
const c = { title: "C", servings: 1, ingredients: [{ text: "1 Tbsp fish sauce" }, { text: "1 garlic clove, grated" }] };
const d = { title: "D", servings: 1, ingredients: [{ text: "1 tsp fish sauce" }, { text: "2 cloves garlic" }] };
const t2 = buildList([{ recipe: c, servings: 1 }, { recipe: d, servings: 1 }]).map((x) => x.text);
assert.ok(t2.includes("1⅓ tbsp fish sauce"), t2.join(" | "));
assert.ok(t2.includes("3 cloves garlic"), t2.join(" | "));
console.log("grocery tests passed");
