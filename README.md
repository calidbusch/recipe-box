# Recipe Box

Cali's private recipe collection: a small website that also installs on a phone like an app. No frameworks, no dependencies, no cost.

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

## Adding a recipe

Easiest: send Claude a screenshot (NYT Cooking, an Instagram caption), a photo of a cookbook page, or a link, and ask to add it. Claude writes the file, runs the build and pushes.

By hand: copy `recipes/_template.md.txt` to `recipes/<short-name>.md`, fill it in, run `node tools/build.mjs`, commit both the recipe and `recipes.json`.

Recipes copied from cookbooks or paid sites stay in this private repo for personal use. Keep the repo private.

## Hosting privately

Free GitHub Pages needs a public repo, and even on paid plans a Pages site is open to anyone with the link unless you're on GitHub Enterprise. So the plan is:

1. **Cloudflare Pages** (free) builds and serves the site straight from this private repo.
   - Create a Cloudflare account, then Workers & Pages → Create → Pages → Connect to Git → pick `recipe-box`.
   - Framework preset: None. Build command: `node tools/build.mjs`. Build output directory: `/`.
   - Production branch: `main`.
2. **Cloudflare Access** (Zero Trust free plan, up to 50 users) puts a login in front of the site.
   - Zero Trust → Access → Applications → Add → Self-hosted, domain = the `*.pages.dev` address.
   - Policy: Allow, Emails = your address (and Tony's if you want).
   - Login method: one-time PIN by email (default) or Google.
   - Also protect preview deployments, or turn previews off, so branch builds aren't public.

## Installing on a phone

- **iPhone:** open the site in Safari → Share → Add to Home Screen.
- **Android:** open in Chrome → menu → Install app (or Add to Home screen).

## Updating the app

When `app.js`, `scale.js`, `styles.css` or `index.html` change, bump `VERSION` in `sw.js` so installed copies pick up the change.

## Tests

`node tests/scale.test.mjs` checks the servings scaler.
