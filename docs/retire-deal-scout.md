# How to retire Deal Scout

Deal Scout is the old app (`/deal_scout/`), Dream is the new one (`/deal_scout/dream/`). This is the list of what to move, change and delete when Dream replaces it.

**Nothing on this list has been done.** Each deletion needs a clear yes from Antoine first.

## What disappears for you

- **Companies**: Dream has no screen for them. The file `opportunities.json` stays in the private data repository, with the statuses and notes in `reviews.json`.
- **The all-in-one Simulator page**: Finance has all its figures, spread over six parts.
- **Small things on the homes**: the "Reviewed" switch, the filter by status in Shortlist, the coloured dot for the age of a listing, the yield on the card, the land area and the date of the last online check.

Homes, statuses, notes, hearts and works do not change: both apps read the same data.

**The figures you typed in the Simulator** are in Dream as "First simulation" and "Manual figures". Dream reads them from the records `_finance`, `_sim` and the record of each home, so keep those records. What you change in Dream is not in Deal Scout.

## To decide first

1. **Companies:** stop following them, or give them a page in Dream later? If you stop, the daily scout can also stop looking for them. That is a separate task to change.
2. **The address:** simplest is to keep Dream where it is, and let the old address send you there. `next/` already works like that.

## The steps, in this order

One commit per step. After each one: run the checks and open Dream.

1. **Try without it.** Use only Dream for a week or two. Write down each time you open Deal Scout, and why.
2. **Setup screen:** `js/core/lock.js` checks a new token by reading `opportunities.json`. Let it read `properties.json` instead.
3. **Old address:** replace the content of `index.html` by a page that only sends you to `dream/`, like `next/index.html`. The old icon on the iPhone should then open Dream. Check on the phone that it still opens full screen and knows your PIN, before going further.
4. **Delete the files that only Deal Scout uses** (about 1,750 lines):

   | File | Lines |
   |---|---|
   | `style.css` | 1,230 |
   | `js/main.js` | 107 |
   | `js/homes/simulator-page.js` | 179 |
   | `js/homes/home-detail.js` | 73 |
   | `js/companies/companies.js` | 49 |
   | `js/companies/company-detail.js` | 60 |
   | `js/core/corners.js` and its test | 55 |
   | `manifest.json` | the one in the main folder, not the one of Dream |
   | `icons/` | the one in the main folder, not `dream/icons/` |

5. **Remove what is then unused in the shared files:**
   - `js/core/listings.js`: `render()` and `detail()`, more than half of the file. The rules of the tabs (`TABS`, `inTab`, `tabOf`, `wasShortlisted`, `goneTitle`) stay.
   - `js/core/helpers.js`: `stFilter`, `simBuilt`, `items`, `col`, `stColor`, `ageDays`, `ageColor`, and what is about companies (`opps`, `updated`, `ds_mode`).
   - `js/homes/homes.js`: `homeChips`, `homeSubtitle`, `yld`.
   - `js/core/storage.js`: the companies in `loadData`.
   - `js/homes/simulator-inputs.js`: `simLinked`, `simChoices` and `saveSim`. Keep `simState` and `FIN_KEYS` in `simulator-math.js`: Dream needs them to read your earlier figures.
6. **Checks:** `index.test.mjs` looks at the old page. Remove those checks. The ones about the PDF stay. The icons of Dream have their own check in `dream/index.test.mjs`.
7. **Notes:** shorten `CLAUDE.md` and `README.md`: one app, one table of files.

**Keep:** everything else in `js/core/` and `js/homes/`.

## If something goes wrong

Git keeps every version. A deleted file can be brought back from the commit before, for example with `git revert` and the number of the commit. The data is in the other repository and is not touched by any of these steps.
