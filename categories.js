// Home-screen categories. Each one is a test on a recipe's tags (or time),
// so a recipe with several tags shows up in every category it fits.
// To put a recipe in a category, add the tag shown here to its `tags:` line.

const has = (r, ...tags) => tags.some((t) => r.tags.includes(t));

export const CATEGORIES = [
  { key: "healthy", label: "Healthy dinners", art: "art/healthy.svg", test: (r) => has(r, "healthy") && has(r, "dinner") },
  { key: "weekend", label: "Weekend dinners", art: "art/weekend.svg", test: (r) => has(r, "weekend") },
  { key: "lunch", label: "Lunch ideas", art: "art/lunch.svg", test: (r) => has(r, "lunch") },
  { key: "sweets", label: "Cookies & sweets", art: "art/cookies.svg", test: (r) => has(r, "dessert", "cookies") },
  { key: "quick", label: "30 minutes or less", art: "art/quick.svg", test: (r) => r.minutes != null && r.minutes <= 30 && !has(r, "dessert") },
  { key: "make-ahead", label: "Make ahead & freeze", art: "art/make-ahead.svg", test: (r) => has(r, "make-ahead", "freezer-friendly") },
  { key: "breads", label: "Breads & bakes", art: "art/breads.svg", test: (r) => has(r, "bread") || (has(r, "baking") && !has(r, "dessert")) },
];

export const categoryByKey = (key) => CATEGORIES.find((c) => c.key === key);
