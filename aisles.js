// Store sections and the grocery items the list knows about. Each ingredient line
// is matched to the item whose pattern appears earliest in the line (ties go to the
// item listed first, so put specific items like "chicken broth" before "chicken").
// Lines that match nothing go under "Other" with their own wording.

export const SECTIONS = [
  "Produce",
  "Meat & seafood",
  "Dairy & eggs",
  "Bread & tortillas",
  "Canned & jarred",
  "Oils, sauces & condiments",
  "Spices & seasonings",
  "Baking & dry goods",
  "Frozen",
  "Wine & spirits",
  "Other",
];

const P = "Produce", M = "Meat & seafood", D = "Dairy & eggs", B = "Bread & tortillas", C = "Canned & jarred",
  O = "Oils, sauces & condiments", S = "Spices & seasonings", K = "Baking & dry goods", F = "Frozen", W = "Wine & spirits";

// [item name, section, pattern]. Patterns run on the line in lower case, without
// accents and without anything in parentheses.
const ITEMS = [
  // Things you don't buy: start out under "Already have".
  ["Water", "Other", String.raw`\bwater\b(?! chestnut)`, { have: true }],

  // Spices and powders first, so "garlic powder" isn't garlic and "ground ginger" isn't fresh ginger.
  ["Garlic powder", S, String.raw`garlic powder`],
  ["Onion powder", S, String.raw`onion powder`],
  ["Ground ginger", S, String.raw`ground ginger`],
  ["Ground cinnamon", S, String.raw`(?:ground )?cinnamon`],
  ["Ground cloves", S, String.raw`(?:pinch(?:es)?(?: of)? cloves\b|ground cloves)`],
  ["Ground cumin", S, String.raw`(?:ground )?cumin`],
  ["Chili powder", S, String.raw`chili powder`],
  ["Smoked paprika", S, String.raw`smoked paprika`],
  ["Paprika", S, String.raw`(?:sweet )?paprika`],
  ["Cayenne pepper", S, String.raw`cayenne`],
  ["Red pepper flakes", S, String.raw`(?:crushed )?red (?:hot chili )?pepper flakes|chili (?:pepper )?flakes`],
  ["Dried oregano", S, String.raw`dried oregano`],
  ["Gochugaru", S, String.raw`gochugaru`],
  ["Sumac", S, String.raw`\bsumac`],
  ["Bay leaves", S, String.raw`bay lea(?:f|ves)`],
  ["Seafood seasoning", S, String.raw`seafood seasoning`],
  ["All-purpose seasoning", S, String.raw`all[ -]purpose seasoning`],
  ["Flaky sea salt", S, String.raw`(?:flaky )?sea salt`],
  ["Vanilla salt", S, String.raw`vanilla salt`],
  ["Kosher salt", S, String.raw`kosher salt`],
  ["Salt", S, String.raw`(?:table )?\bsalt\b`],
  ["Black pepper", S, String.raw`black pepper|\bpepper\b(?! flakes)`],
  ["Citric acid", S, String.raw`citric acid`],

  // Produce
  ["Kaffir lime leaves", P, String.raw`(?:kaffir|makrut) limes? leaves`],
  ["Avocado oil spray", O, String.raw`avocado oil spray`],
  ["Avocado oil", O, String.raw`avocado oil`],
  ["Avocados", P, String.raw`avocados?`],
  ["Green onions", P, String.raw`green onions?|scallions?`],
  ["Pickled red onions", C, String.raw`(?:quick )?pickled red onions?|escabeche`],
  ["Pickled jalapeños", C, String.raw`pickled jalapenos?`],
  ["Jalapeño ranch", O, String.raw`jalapeno ranch|\branch\b`],
  ["Jalapeños", P, String.raw`jalapenos?`],
  ["Red onions", P, String.raw`red onions?`],
  ["Shallots", P, String.raw`shallots?`],
  ["Onions", P, String.raw`(?:yellow )?onions?\b`],
  ["Garlic", P, String.raw`garlic`],
  ["Fresh ginger", P, String.raw`(?:fresh )?ginger`],
  ["Lemons", P, String.raw`lemons?\b`],
  ["Limes", P, String.raw`limes?\b`],
  ["Oranges", P, String.raw`(?:blood |mandarin )?oranges?\b`],
  ["Bell peppers", P, String.raw`(?:sweet |bell )?(?:red|yellow|green|orange) (?:bell )?peppers?\b|bell peppers?`],
  ["Green cabbage", P, String.raw`green cabbage`],
  ["Red cabbage", P, String.raw`red cabbage`],
  ["Cabbage", P, String.raw`cabbage`],
  ["Carrots", P, String.raw`carrots?`],
  ["Zucchini", P, String.raw`zucchini`],
  ["Mushrooms", P, String.raw`(?:crimini |white |baby portobello )?mushrooms?`],
  ["Cherry tomatoes", P, String.raw`cherry tomatoes`],
  ["Frozen spinach", F, String.raw`frozen spinach`],
  ["Spinach", P, String.raw`(?:fresh )?(?:baby )?spinach`],
  ["Potatoes", P, String.raw`potato(?:es)?`],
  ["Asparagus", P, String.raw`asparagus`],
  ["Fresh herbs", P, String.raw`\bherbs\b`],
  ["Cilantro", P, String.raw`cilantro`],
  ["Parsley", P, String.raw`parsley`],
  ["Basil", P, String.raw`\bbasil\b`],
  ["Mint", P, String.raw`\bmint\b`],
  ["Dill", P, String.raw`\bdill\b`],
  ["Tarragon", P, String.raw`tarragon`],
  ["Thyme", P, String.raw`thyme`],
  ["Rosemary", P, String.raw`rosemary`],

  // Meat and seafood
  ["Chicken broth", C, String.raw`chicken (?:broth|stock)`],
  ["Beef broth", C, String.raw`beef (?:broth|stock)`],
  ["Cooked chicken (rotisserie)", M, String.raw`rotisserie chicken|(?:cooked,? )?shredded,? cooked chicken|cooked (?:shredded )?chicken|shredded chicken`],
  ["Chicken", M, String.raw`chicken`],
  ["Ground turkey", M, String.raw`ground turkeys?`],
  ["Ground beef", M, String.raw`ground beef`],
  ["Ground lamb", M, String.raw`ground lamb`],
  ["Ham", M, String.raw`\bham\b`],
  ["Shrimp", M, String.raw`shrimp`],
  ["Salmon", M, String.raw`salmon`],

  // Dairy and eggs
  ["Cream cheese", D, String.raw`cream cheese`],
  ["Sour cream", D, String.raw`sour cream`],
  ["Heavy cream", D, String.raw`heavy cream`],
  ["Butter", D, String.raw`butter\b`],
  ["Eggs", D, String.raw`\beggs?\b`],
  ["Coconut milk", C, String.raw`coconut milk`],
  ["Milk", D, String.raw`\bmilk\b`],
  ["Yogurt", D, String.raw`yogh?urt`],
  ["Feta", D, String.raw`feta`],
  ["Mozzarella", D, String.raw`mozzarella`],
  ["Swiss cheese", D, String.raw`swiss cheese`],
  ["Parmesan", D, String.raw`parmesan`],
  ["Cotija", D, String.raw`cotija`],
  ["Shredded Mexican cheese", D, String.raw`mexican cheese`],
  ["Cheddar or Monterey Jack", D, String.raw`cheddar|monterey jack`],

  // Bread and tortillas
  ["Tortilla chips", B, String.raw`tortilla chips`],
  ["Corn tortillas", B, String.raw`corn tortillas?`],
  ["Flour tortillas", B, String.raw`flour tortillas?`],
  ["Pie crust", B, String.raw`pie crust`],
  ["Breadcrumbs", B, String.raw`breadcrumbs|panko`],

  // Canned and jarred
  ["Fire-roasted corn (canned)", C, String.raw`fire-roasted corn|cans? (?:of )?corn`],
  ["Tomato paste", C, String.raw`tomato paste`],
  ["Crushed tomatoes", C, String.raw`(?:crushed|pureed) (?:or (?:crushed|pureed) )?tomatoes`],
  ["Sun-dried tomatoes", C, String.raw`sun-dried tomatoes`],
  ["Cannellini beans", C, String.raw`cannellini beans`],
  ["Green chiles", C, String.raw`green chiles`],
  ["Kalamata olives", C, String.raw`olives`],
  ["Green salsa", C, String.raw`green salsa|salsa verde`],
  ["Red curry paste", C, String.raw`curry paste`],

  // Oils, sauces and condiments
  ["Cooking spray", O, String.raw`cooking spray`],
  ["Sesame oil", O, String.raw`sesame oil`],
  ["Olive oil", O, String.raw`olive oil`],
  ["Vegetable oil", O, String.raw`(?:vegetable|neutral) oil`],
  ["Mayonnaise", O, String.raw`mayonnaise|\bmayo\b`],
  ["Dijon mustard", O, String.raw`dijon`],
  ["Whole grain mustard", O, String.raw`whole grain mustard`],
  ["Fish sauce", O, String.raw`fish sauce`],
  ["Worcestershire sauce", O, String.raw`worcestershire`],
  ["Vinegar", O, String.raw`vinegar`],
  ["Maple syrup", O, String.raw`maple syrup`],
  ["Caramel sauce", O, String.raw`caramel sauce`],
  ["Molasses", K, String.raw`molasses`],

  // Baking and dry goods
  ["Cake flour", K, String.raw`cake flour`],
  ["All-purpose flour", K, String.raw`(?:all[ -]purpose )?flour\b`],
  ["Brown sugar", K, String.raw`brown sugar`],
  ["Powdered sugar", K, String.raw`powdered sugar|confectioners'? sugar`],
  ["Sugar", K, String.raw`(?:granulated )?sugar`],
  ["Baking soda", K, String.raw`baking soda`],
  ["Baking powder", K, String.raw`baking powder`],
  ["Cornstarch", K, String.raw`cornstarch`],
  ["Yeast", K, String.raw`yeast`],
  ["Vanilla", K, String.raw`vanilla (?:bean powder|extract)`],
  ["Almond extract", K, String.raw`almond extract`],
  ["Sprinkles", K, String.raw`sprinkles`],
  ["Vegetable shortening", K, String.raw`shortening`],
  ["Orzo", K, String.raw`orzo`],
  ["Pumpkin seeds", K, String.raw`pumpkin seeds|pepitas`],

  // Frozen
  ["Corn", F, String.raw`(?:frozen )?\bcorn\b`],

  // Wine and spirits
  ["Marsala wine", W, String.raw`marsala`],
  ["Dry white wine", W, String.raw`white wine`],
  ["Red wine or vermouth", W, String.raw`red wine|vermouth`],
  ["Madeira or ruby port", W, String.raw`madeira|ruby port`],
  ["Dark rum", W, String.raw`\brum\b`],
  ["Hazelnut liqueur", W, String.raw`hazelnut (?:liquor|liqueur)`],
].map(([name, section, src, opts = {}]) => ({ name, section, re: new RegExp(src), ...opts }));

export function normalizeLine(text) {
  return text
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// The grocery item an ingredient line is for, or null if it isn't one we know.
export function itemFor(text) {
  const line = normalizeLine(text);
  let best = null, bestPos = Infinity;
  for (const item of ITEMS) {
    const m = line.match(item.re);
    if (m && m.index < bestPos) { best = item; bestPos = m.index; }
  }
  return best;
}
