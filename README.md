# Recipe Box

Cali's recipe collection: a small website that also installs on a phone like an app. No frameworks, no dependencies, no cost.

- `recipes/` — one Markdown file per recipe (the real data).
- `recipes.json` — built from `recipes/` by `node tools/build.mjs`. Committed, so any static host can serve the site as-is.
- `index.html`, `app.js`, `scale.js`, `styles.css` — the app.
- `manifest.webmanifest`, `sw.js`, `icons/` — phone install and offline use.

## What the app does

- Search across titles, ingredients, notes and tags; filter by tag.
- Scale servings up or down (fractions, mixed numbers and ranges scale; can sizes like "(14 oz)" don't).
- Tick off ingredients as you go; tap a step to highlight where you are.
- "Keep screen on" while cooking (where the phone supports it).
- Light and dark themes follow the phone. Works offline once opened.
- Photos: a thumbnail in the list and a big photo on the recipe, from `photos/<recipe>.jpg`.
- "My notes": your own tweaks, in their own box apart from the original recipe.
- Quick filters: 30 minutes or less, freezer-friendly.
- Grocery list: add recipes (at the amount you scaled to) and get one combined list to tick off or copy into Notes.
- Plan: put recipes on the next 14 days, then send the next 7 days to the grocery list.
- The grocery list and plan are saved on each phone, not shared between devices.

## Adding a recipe

Easiest: send Claude a screenshot (NYT Cooking, an Instagram caption), a photo of a cookbook page, or a link, and ask to add it. Claude writes the file, runs the build and pushes.

By hand: copy `recipes/_template.md.txt` to `recipes/<short-name>.md`, fill it in, run `node tools/build.mjs`, commit both the recipe and `recipes.json`.

This repo and site are public. Ingredient lists are copied as written; steps are always rewritten in our own words, with the source credited. Don't commit photos or scans of cookbook or magazine pages.

## Hosting

The site runs on free GitHub Pages from the `main` branch, folder `/`. `.nojekyll` makes Pages serve the files as they are. Every push to `main` republishes it within a minute or two.

## Installing on a phone

- **iPhone:** open the site in Safari → Share → Add to Home Screen.
- **Android:** open in Chrome → menu → Install app (or Add to Home screen).

## Updating the app

When `app.js`, `scale.js`, `grocery.js`, `styles.css` or `index.html` change, bump `VERSION` in `sw.js` so installed copies pick up the change.

## Tests

`node tests/scale.test.mjs` checks the servings scaler; `node tests/grocery.test.mjs` checks the grocery list.
