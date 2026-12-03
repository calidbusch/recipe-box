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
- Save the whole recipe, never just a link: Cali wants it kept even if the site disappears. Copy ingredient lines exactly; write steps in your own words, keeping every quantity, temperature, time and technique. Credit the source with `source` and `source_url`.
- Transcribe faithfully from the source. If part of a photo or screenshot is unreadable or cut off, say so to Cali and leave a note in `## Notes`; never invent a quantity or step.
- Tags: lowercase, short, reuse existing tags (`grep -h '^tags' recipes/*.md`).
- After any recipe change, run `node tools/build.mjs` and commit `recipes.json` with it. The build fails loudly on a malformed recipe; fix it before committing.

## Changing the app

- No dependencies or build tools beyond Node. Keep it that way unless Cali asks.
- Bump `VERSION` in `sw.js` whenever app files change.
- Run `node tests/scale.test.mjs` after touching `scale.js`.
