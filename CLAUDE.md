# CLAUDE.md — Recipe Box

Cali's recipe app. The repo is **public** and the site is served by GitHub Pages from `main`. So: copy ingredient lines as written, always rewrite steps in your own words, credit the source, and never commit photos or scans of cookbook or magazine pages (keep those outside the repo).

## Adding recipes

- One file per recipe: `recipes/<kebab-case-slug>.md`. The slug is the filename and becomes the URL, so don't rename existing files.
- Check for an existing recipe first (search titles and sources) and update it rather than adding a duplicate.
- Format (see `recipes/_template.md.txt`):
  - Frontmatter between `---` lines, `key: value` per line. `title` is required. Optional: `source`, `source_url`, `servings` (a number, enables scaling), `unit` (what servings counts, e.g. `meatballs`, `tortillas`; default servings), `time`, `tags: [a, b]`, `rating` (1 to 5), `made: [2026-12-01, ...]`, `added` (date).
  - An optional intro paragraph.
  - `## Ingredients` as a bulleted list, quantity first ("1 1/2 tbsp sugar"). `### Group` sub-headings for parts like "Dressing".
  - `## Steps` as a numbered list.
  - `## Notes` as a bulleted list (optional).
- `## My notes` holds Cali's own tweaks; the app shows them in their own box. Only write there what Cali says, in her words. Keep the original recipe as it was.
- Save the whole recipe, never just a link: Cali wants it kept even if the site disappears. Copy ingredient lines exactly; write steps in your own words, keeping every quantity, temperature, time and technique. Credit the source with `source` and `source_url`.
- Transcribe faithfully from the source. If part of a photo or screenshot is unreadable or cut off, say so to Cali and leave a note in `## Notes`; never invent a quantity or step.
- Tags: lowercase, short, reuse existing tags (`grep -h '^tags' recipes/*.md`).
- After any recipe change, run `node tools/build.mjs` and commit `recipes.json` with it. The build fails loudly on a malformed recipe; fix it before committing.

## Changing the app

- No dependencies or build tools beyond Node. Keep it that way unless Cali asks.
- Bump `VERSION` in `sw.js` whenever app files change.
- Run `node tests/scale.test.mjs` after touching `scale.js`.

## Home screen categories

- The home screen shows a search bar, picture tiles from `categories.js`, and "See everything" (`#/all`, the full list with tag chips).
- Tiles are tests on tags, so a recipe can sit in several: `healthy` + `dinner` = Healthy dinners, `weekend` = Weekend dinners, `lunch` = Lunch ideas, `dessert`/`cookies` = Cookies & sweets, time ≤ 30 min = 30 minutes or less, `make-ahead`/`freezer-friendly` = Make ahead & freeze, `bread` or non-dessert `baking` = Breads & bakes.
- Tile pictures are drawings in `art/`. A tile uses one of Cali's own recipe photos instead once a recipe in it has one.

## Cook mode

- Every recipe with steps has a "Start cook mode" button: `#/r/<slug>/cook` shows one step at a time in big text, with Back/Next buttons, swipe and arrow keys, a "For this step" list under each step (the ingredients that step uses, with amounts at the current servings), an "All ingredients" toggle (ticks shared with the recipe page), and the screen kept on.
- "For this step" comes from `cookIngredients()` in cook.js, which finds each ingredient's name in the step's words (steps are in our own words, so name the ingredients plainly, as the list does). A step that says "whisk the dressing" or "for the frosting" gets that whole part the first time. Check new recipes' steps in cook mode; `tests/cook.test.mjs` covers the tricky cases.
- Times in a step ("10 minutes", "25 to 35 minutes", "1 hour") become buttons that start a timer (`cook.js`, lower number of a range). Write step times as digits plus minutes/hours so this keeps working. Run `node tests/cook.test.mjs` after changing `cook.js`.

## Photos

- Only Cali's own photos of dishes. Never copy photos from recipe sites, cookbooks or magazines: the repo is public.
- Save as `photos/<slug>.jpg`; the build picks it up automatically (or name another file with `photo:` in the frontmatter).
- Before committing, fix rotation, shrink to at most 1200 px on the long side, save as JPEG quality about 80, and strip all metadata, so no location data goes into the public repo. In Python: `ImageOps.exif_transpose(img)`, then `img.convert("RGB").save(path, "JPEG", quality=80)` without passing `exif`.

## Grocery list and plan

They live in the browser on each device (localStorage), not in the repo.
- `grocery.js` builds the list: each ingredient line is matched to a grocery item and store section from `aisles.js` (the pattern that appears earliest in the line wins; ties go to the item listed first, so specific items like "chicken broth" sit above "chicken"). Lines for the same item are grouped and their amounts added where units allow (tsp/tbsp/cup, oz/lb, g/kg, counts, cans); the original lines always show under the item. Unknown lines go under Other with their own wording. When a new recipe brings an ingredient that lands in Other, add it to `aisles.js`.
- A garnish line that lists three or more known items ("cheese, avocado, sour cream and cilantro, for serving") is split so each lands in its section.
- "Have it" moves an item to the collapsed Already have list (kept until the list is cleared); water starts there. Ticking an item is for crossing it off in the store.
- Run `node tests/grocery.test.mjs` after changing `grocery.js` or `aisles.js`.

## Hosting (moving to Vercel, Dec 2026)

- Plan: Vercel project imported from this repo (framework "Other", no build command; recipes.json is committed), with Vercel Authentication on for **All Deployments**, so only Cali's signed-in Vercel account can open it. Then this repo goes private and GitHub Pages is turned off. Until both are done and checked, the rules above for a public repo still hold: no photos from recipe sites, cookbooks or scans.
- All app paths are relative, so the site works at a domain root (Vercel) and under `/recipe-box/` (GitHub Pages).
- `index.html` loads the manifest with `crossorigin="use-credentials"` so the sign-in cookie is sent with it.
- `sw.js` fetches recipes.json with `redirect: "manual"`. A redirect, 401 or 403 means the sign-in ran out: it serves the saved copy with an `x-rb-signin` header and never saves the sign-in page. The app then shows a "Sign in" bar linking to `./?signin=1` (`?signin=` is passed straight to the network, so it reaches Vercel's sign-in). Test: `node tests/sw.test.mjs`.
- Opening the app (navigations) is network-first with `redirect: "manual"`: a fresh page when signed in, the saved page when offline or signed out. The saved page is always handed back as a new Response, because Safari shows a blank screen for a service-worker response marked as redirected.
- `index.html` has a small inline script: if the app hasn't started after 15 s or a script error stops it, it shows "The app didn't finish loading" with a "Reset and reload" button that clears caches and service workers.
