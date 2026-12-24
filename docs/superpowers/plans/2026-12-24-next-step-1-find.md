# Step 1 of the new version: frame and Find

**Goal:** open the new version with the PIN, and browse the homes with large photos.

**Spec:** `docs/superpowers/specs/2026-12-24-next-version-design.md`

**Approach:** `next/index.html` loads the shared files of the current app, then its own files. `next/js/find.js` defines its own `render()`. It loads after `js/core/listings.js`, so it replaces the old one. No file of the current app changes.

## Rules for every task

- Plain HTML, CSS and JavaScript, one topic per file, comments for a beginner.
- The test is written first and seen failing.
- Never read or write `ds_mode`: the current app uses it and it can say "Companies".
- Status and "seen" stay in their current place in `reviews.json`.

## Review focus

1. A photo is missing or does not load: a tile with the commune takes its place.
2. Price or area is missing: it is left out, without "null" or "undefined".
3. A search without accents finds a name with accents ("chatelain" finds "Châtelain").
4. The current app was last left on Companies: the new version still opens on homes.
5. A title contains `<`: it is shown as text, not run as code.

## Tasks

- [x] **1. Search and order** (`next/js/find.js`, `next/js/find.test.mjs`): `matchesSearch(o, text)`, `homesToShow(text)`, `intoColumns(list)`
- [x] **2. Card** (same files): `photoOrTile(o, height)`, `cardFacts(o)`, `homeCard(o, i)`
- [x] **3. Frame** (`next/index.html`, `next/style.css`, `next/manifest.json`, `next/js/main.js`, `next/index.test.mjs`): PIN, settings, tabs, search, sorting, warnings
- [x] **4. First home panel** (`next/js/home-page.js`): photo, facts, why, watch out, status, link. Hearts, notes and next step come in step 2.
- [x] **5. Look at the screen** at 390 x 844 with invented homes and a simulated GitHub, then update `CLAUDE.md` and `README.md`

The bottom bar appears with the second tab, because a bar with one button helps nobody.
