# Deal Scout and Dream — notes for Claude

Antoine's personal phone app to track **homes to buy in Brussels**, simulate **how to finance them**, and track **companies to acquire** in Wallonia & Brussels. He uses it as a home-screen web app on his iPhone.

## How the project is built

- **No framework and no build step:** plain HTML, CSS and JavaScript. What is in the repo is exactly what runs on the phone. `manifest.json` and the icons make it installable on the iPhone home screen.
- **The files:**

  | File | What it holds |
  |---|---|
  | `index.html` | The page skeleton, and the links to all the other files |
  | `style.css` | Colours, sizes and layout |
  | `icons/` | Deal Scout's icons for the iPhone home screen (named in `index.html` and `manifest.json`) |
  | **`js/core/`** | **Shared by homes and companies** |
  | `js/core/helpers.js` | The app's memory, tabs, scores, dates and small tools; the empty `MODES` that each section fills |
  | `js/core/storage.js` | PIN encryption, reading and saving on GitHub |
  | `js/core/panel.js` | The sliding panel: open, close, swipe |
  | `js/core/corners.js` | The round corners of the white panel, straight at the top of the screen |
  | `js/core/lock.js` | PIN screen, first-time setup and the Settings panel |
  | `js/core/listings.js` | Tabs and the list of cards |
  | **`js/homes/`** | **Only for homes** |
  | `js/homes/homes.js` | Home statuses, sub-scores, figures on the card, price per m², yield, sale dates |
  | `js/homes/home-detail.js` | Home detail panel |
  | `js/homes/simulator-math.js` | The simulator's calculations, tables and ⓘ texts |
  | `js/homes/simulator-inputs.js` | The simulator's fields: titles, reading and saving (Deal Scout and Dream) |
  | `js/homes/finance-parts.js` | The parts of Finance (Costs, Cash, Bank…), their lines and their dashes, for the Finance tab of Dream and the PDF |
  | `js/homes/attention-points.js` | The main points of a simulation, in short sentences, for both PDFs |
  | `js/homes/simulator-page.js` | The Simulator tab |
  | `js/homes/pdf.js` | The one-page PDF, and the drawing tools of both PDFs (`pdfTools`) |
  | `js/homes/pdf-pages.js` | Shows the pages of a PDF inside the home-screen app |
  | `js/homes/brussels-map.js` | Commune borders and landmarks for the map in the gone homes report |
  | `js/homes/places.js` | Where a home goes on a map (exact, neighbourhood or commune), and keeping dots apart |
  | `js/homes/gone-math.js` | The figures of the gone homes report |
  | `js/homes/gone-pdf.js` | The gone homes report (PDF) |
  | **`js/companies/`** | **Only for companies** |
  | `js/companies/companies.js` | Company statuses, sub-scores and figures on the card |
  | `js/companies/company-detail.js` | Company detail panel |
  | **`js/main.js`** | Button clicks and app start (always loaded last) |
  | **Tests** (not loaded by the app) | |
  | `index.test.mjs` | Checks on the whole app: files loaded, version numbers, icons, old labels |
  | `js/core/helpers.test.mjs` | Checks that a tool from the internet is loaded only once |
  | `js/core/listings.test.mjs` | Checks that each listing is in the right tab |
  | `js/core/corners.test.mjs` | Checks on the roundness of the white panel |
  | `js/core/storage.test.mjs` | Checks on the warnings about loading and saving |
  | `js/homes/attention-points.test.mjs` | Checks on the main points of a simulation |
  | `js/homes/places.test.mjs` | Checks on where a home goes on a map |
  | `js/homes/pdf.test.mjs` | Checks on what both PDFs write, and that it fits on the page |
  | `js/homes/gone-math.test.mjs` | Checks on the figures of the gone homes report |
  | `js/homes/simulator-inputs.test.mjs` | Checks on reading and saving the simulator's fields |
  | `js/homes/simulator-math.test.mjs` | Checks on the simulator's calculations |

  Dream, the new app, has its own files (see "Dream, the new app" below):

  | File | What it holds |
  |---|---|
  | `dream/index.html` | The page skeleton of Dream, and the links to its files and the shared ones |
  | `dream/style.css` | Its colours, sizes and layout |
  | `dream/manifest.json` | Its name and icons on the iPhone home screen |
  | `dream/icons/` | Its logo: `icon.svg` is the drawing, the two PNG files are made from it |
  | `dream/js/errors.js` | The message when a file is missing or the code makes a mistake (loaded first) |
  | `dream/js/tools.js` | Building blocks for all the pages: `setHtml`, `onTap`, `showChosen`, fields and switches |
  | `dream/js/pages.js` | The bar at the bottom, the open page and `render()` |
  | `dream/js/swipe.js` | Slides a line sideways to show its buttons, like in a mailbox (only the movement) |
  | `dream/js/agenda.js` | "To do" on the Home tab and on the page of a home: the strip of days, your actions, and their form |
  | `dream/js/overview.js` | The Home tab: auctions ending soon (always first), agenda, shortlist, new homes |
  | `dream/js/score.js` | The bubble with the four scores, opened by a tap on the score |
  | `dream/js/find.js` | The Find page: search, tabs, sorting, photos |
  | `dream/js/needs.js` | Compares a home with your needs: met, not met or unknown |
  | `dream/js/my-search.js` | The panel My search, where the needs are chosen |
  | `dream/js/map.js` | The map in Find: pins, street map, card of a pin |
  | `dream/js/home-map.js` | "See on the map": the map of one home, full screen, with a cross |
  | `dream/js/rates.js` | The average bank rate, from the European Central Bank |
  | `dream/js/simulations.js` | The saved simulations of Finance and Works: records and rules |
  | `dream/js/sim-panels.js` | What you see of them: the name at the top, the list, saving, linking a home |
  | `dream/js/suggestions.js` | The figures that a form of Finance suggests, until you agree |
  | `dream/js/finance.js` | The Finance tab: the black card, the lines of each part, and the form behind each line |
  | `dream/js/quotes.js` | Quotes and payments of the works, and the budget: signed, paid, forecast |
  | `dream/js/sub-works.js` | The sub-categories of a line of works: the ready names, their sum, and the amount that counts |
  | `dream/js/works.js` | The Works tab: the budget line by line |
  | `dream/js/compare.js` | The panel Compare: two or three homes of one tab side by side: Shortlist, To review or Passed |
  | `dream/js/compare-sims.js` | Two or three simulations side by side, in the panel My simulations |
  | `dream/js/compare-sims-pdf.js` | The PDF of that comparison: all the lines of Finance, with the photo of the home |
  | `dream/js/share.js` | The panel Share: the message, its preview, and sending or copying it |
  | `dream/js/home-page.js` | The panel of one home: figures, next step, coup de coeur, status, notes |
  | `dream/js/profile.js` | Your picture at the top right of Home, and its panel: photo, name, language, app and security |
  | `dream/js/bell.js` | The bell on Home: the news, its number and its panel |
  | `dream/js/visits.js` | Back to where you were: the cross of a page or panel opened from another one |
  | `dream/js/main.js` | Button clicks and start (always loaded last) |
  | `dream/index.test.mjs`, `dream/js/agenda.test.mjs`, `dream/js/bell.test.mjs`, `dream/js/compare.test.mjs`, `dream/js/compare-sims.test.mjs`, `dream/js/compare-sims-pdf.test.mjs`, `dream/js/errors.test.mjs`, `dream/js/find.test.mjs`, `dream/js/finance.test.mjs`, `dream/js/home-page.test.mjs`, `dream/js/map.test.mjs`, `dream/js/needs.test.mjs`, `dream/js/overview.test.mjs`, `dream/js/pages.test.mjs`, `dream/js/profile.test.mjs`, `dream/js/quotes.test.mjs`, `dream/js/rates.test.mjs`, `dream/js/score.test.mjs`, `dream/js/share.test.mjs`, `dream/js/sim-panels.test.mjs`, `dream/js/simulations.test.mjs`, `dream/js/sub-works.test.mjs`, `dream/js/suggestions.test.mjs`, `dream/js/swipe.test.mjs`, `dream/js/tools.test.mjs`, `dream/js/visits.test.mjs`, `dream/js/works.test.mjs` | Its checks |

  The app's files are loaded in this order and share their functions and variables (no `import`/`export`).
- **Hosting:** GitHub Pages from this public repo (`AntdebrieyPro/deal_scout`). **Pushing to `main` publishes the app** within a few minutes. iPhones may keep the old version for up to ~10 minutes: close and reopen the app.
- **Data is private and separate:** the private repo `AntdebrieyPro/deal_scout_data` holds `properties.json` (homes), `opportunities.json` (companies) `reviews.json` (Antoine's statuses, notes, "seen" flags and simulator inputs) and `profile.json` (his name and photo, only for Dream). The app reads and writes them through the GitHub API with a token that is encrypted on the phone with his PIN.
  - A daily scheduled task (the "scout") adds new listings to `properties.json` and `opportunities.json` every morning. **Don't change the format of these files** without updating that task too.
  - Never put personal data or the token in this public repo.

## Keep the code readable for a beginner

Antoine reads this code in VS Code to learn. Every change must keep it readable:

- **One step per line.** One variable per `const` or `let`. Format with `npx prettier@3 --write .`.
- **Every file and every function starts with a short comment** in simple English: what it does, what goes in, what comes out. Calculations explain **why**, with an example in figures.
- **Clear names for new code.** Existing short names are explained at the top of each file. See the naming rules below.
- **Update the comments when the code changes.** A wrong comment is worse than no comment.
- **Never rename the simulator inputs in `SIM0`** (`fam`, `famY`, …) or the field names of the data files: Antoine's saved data uses the same names.
- **This repo is public:** no personal information in comments.

## Keep the structure

Every change follows these rules:

- **Right folder.** Ask "who uses this code?":
  - only homes, the simulator or the PDF: `js/homes/`;
  - only companies: `js/companies/`;
  - both: `js/core/`. Code moves to `core/` when both really use it, not "just in case".
- **`js/core/` stays neutral.** Statuses, sub-scores and card figures go in `homes.js` or `companies.js`, not in `core/`. Core may call them only when it draws the screen, never while the files are loading, because core loads first.
- **`js/main.js`** only holds the taps on the main screen and the app start.
- **One topic per file.** If a file starts to cover two topics, propose a split to Antoine first.
- **Clear names.** Files: small letters and hyphens (`home-detail.js`). Functions: say what they do or give (`homeSubtitle`, `openSheet`). Lists that belong to one section start with its name (`COMPANY_STATUSES`). No new one-letter names, except the ones explained at the top of the files.
- **Comments explain why**, not only what. Example: "noon avoids landing on the wrong day because of time zones".
- **Tests sit next to what they test**, with the same name: `simulator-math.js` and `simulator-math.test.mjs`. Checks about the whole app go in `index.test.mjs`. `node --test` finds them all by itself.
- **Test first, then the code.** For a new calculation, a new behaviour or a bug:
  1. write the check from the expected result (Antoine's rule, or a figure worked out by hand), with invented example figures because the repo is public;
  2. run it and **see it fail** for the right reason;
  3. write the code until it passes.

  Why: a test written afterwards tends to copy what the code does, mistakes included. Never change the expected result just to make a check pass: if it looks wrong, ask Antoine. When code is only moved, the existing checks must pass before and after.
- **New, moved or deleted file:** update `index.html`, the table above and, if a folder changes, the project map in `README.md`.
- **Move or change, not both.** Moving code and changing what it does go in separate commits, so mistakes are easy to find.

## Look at the screen

For every visible change, passing tests are not enough: look at the result.

- **Before coding,** write down what should be visible (for example "the button fits on one line").
- **Take screenshots before and after** (small change: only after, see "Match the testing to the change") in Chrome at iPhone size (390 x 844), open them and compare them with that list. Check the screens that changed, and the PDF if it changed.
- **Use invented listings and a simulated GitHub.** Never ask for Antoine's PIN or token, and never show his real data in a screenshot. Claude in Chrome runs in his own browser: use it only if he asks.
- **Say what was not seen.** Chrome is not Safari on an iPhone: Antoine checks swipes, the home-screen app and sharing on his phone.

## Match the testing to the change

Antoine's choice, to get small changes faster. When in doubt, it is a big change.

- **Small change** (a text, a colour, a size, the place of a button): `node --test`, Prettier and one screenshot of the screen that changed. No test of the other screens, no Safari engine, no comparison of the two apps. If a shared file changed, also take one screenshot in the other app.
- **Big change** (a calculation, saved data, the PIN or loading, a new or rebuilt screen, the PDF): the full round. Checks written first, browser scripts, Safari engine, screenshots before and after, and both apps compared if a shared file changed.
- **Always, also for a small change:** increase `?v=`, and check after publishing that the new version is online.
- **Say which round was done** in the answer, and what was not checked.

## Dream, the new app (folder `dream/`)

Dream is the name of the new app. It is built next to the current app, Deal Scout, step by step. Design and order of work: `docs/superpowers/specs/2026-12-24-dream-design.md`. Address: `/deal_scout/dream/`.
- **The current app must keep working** until Antoine says Dream replaces it.
- **Deal Scout will be retired:** what to move and delete is in `docs/retire-deal-scout.md`. Nothing on that list is deleted without a clear yes from Antoine. Until then, leave the files that only Deal Scout uses alone.
- **Shared files:** `dream/index.html` also loads files from `js/`. A change in one of them changes both apps: check both, and increase `?v=` in **both** `index.html` files.
- **Names:** the new app is always "Dream", the current one "Deal Scout". In shared files, never write a name: use `appName()`, which reads the title of the page.
- **The logo** (chosen by Antoine): a black D with a white house cut out of it, on white. To change it, change `dream/icons/icon.svg`, then make both PNG files again (180 and 512 pixels, full square, no transparency). The iPhone rounds the corners itself.
- **The folder `next/`** only sends the old address to `dream/`. The first hearts were saved under `next:<home id>`, so `heartsOf` still reads them.
- **`render()` exists twice:** `dream/js/pages.js` replaces the one of `js/core/listings.js` because it loads later.
- **The tab Properties** was called Find until 25 December 2026 (Antoine's choice). In the code, and in these notes, it is still "Find": page id `find`, file `find.js`. On the screen, always write "Properties".
- **A new page** is one line in `PAGES` (`dream/js/pages.js`) and one empty box with the same id in `dream/index.html`. It gets its place in the bar only once it works.
- **Photos, Listings and Map** in Find (Antoine's order) always show the same homes (`homesToShow`). A line of Listings (`listingLine`) shows the same things as a photo card, plus the commune.
- **The map:** Leaflet is loaded only when the map opens, with a fixed version and its fingerprint (`integrity`): change both together. The line "© OpenStreetMap contributors" must stay visible, and nothing about the homes may be sent to the map service.
- **The bar at the bottom** is floating frosted glass with a highlight that slides (Antoine's choice, version A). The names always stay visible. 66% white, not less: they must stay readable above a black photo. Its place comes from `--under-bar` and `--bar-top` in `dream/style.css`: use `--bar-top` for anything that must stay above it. Real Liquid Glass (bent edges) does not exist for web apps in Safari. Glass is for this bar only, not for cards or figures. Playwright's WebKit does not draw the blur in its pictures: check it in the iPhone simulator.
- **Buttons in Find:** Compare (To review, Shortlist and Passed) and "Sold report PDF" (Gone) are small, on the line of Photos, Listings and Map. The sorting is on the line of the number of homes.
- **Status buttons in Dream:** never "New". A passed home has the button "To review" instead (`reviewAgain`): it also switches off `reviewed`, otherwise the home would stay in Passed. In the data the status is still "New", for both apps and the scout.
- **Colours** (Antoine's choice, very subtle): a colour always means something, and buttons, titles and the bar stay black and white. Violet = Shortlisted, soft blue = Visit planned and visits, green = Offer made, a need that is met, and paid or signed works, orange = a deadline or a problem. They are at the top of `dream/style.css`; `statusLook`, `todoLook`, `dayLook` and `fitLook` choose them. In the calendar, the whole day has a soft colour with a dot (`data-look`): the auction first, then the visit, white for the rest. PEB has a pale patch per letter, only when the letter is certain (`pebLetter`). **No colours on the score** (it would look like a verdict) and no more in Finance: its orange warnings must stand out. Exception asked by Antoine: on the black card, what you pay is a soft orange (`.out`), rent left over is green (`.in`).
- **Bright blue buttons** (`.btn.pdf`) are only for opening a PDF.
- **Source on the photo** (Immoweb, Zimmo, Biddit…): only in To review. The names come from `site()` in `js/core/helpers.js`, shared by both apps.
- **"See on the map"** opens above the page of the home (`home-map.js`), so the cross goes back to the same place. An approximate place is always said.
- **A button never loses your place** (`visits.js`): a button that leads to Finance or Works opens it on top (`visitPage`), with a line "Back to …" and a cross, and without the bar at the bottom. A panel opened from another panel uses `openOver`. Closing goes back one step: same page, same scroll, same panel. A panel to come back to has `data-panel`. Only the bar and "See all in Properties" change the page for good.
- **Agenda** (`agenda.js`, "To do" on Home, before the shortlist): your own actions are records `dream:todo-<id>` = `{ title, date, time, home, doneOn }`. The ends of auctions, the unpaid payments of the works and the next step of each shortlisted home are read from their own place, never copied. A visit with a date changes the status Shortlisted to Visit planned; no other action changes a status. A finished action stays visible until the end of the day. A deleted one leaves an empty record with `isDeleted`. The app cannot send reminders.
- **Swipe a line of "To do" on Home** (both directions, `swipe.js`): Update and Delete, then "Undo" for 6 seconds instead of a question. Delete on a next step only hides it: `hiddenStep` in `dream:<home id>` holds its title, so another step of that home shows again, and the black box on the page of the home keeps it. A payment has only Update (deleting it would change the works budget), the end of an auction has neither.
- **"+ Add action" is in three more places** (Antoine's choice): the page of a home (part "To do" under the next step, with its own actions to tick), each line of works in Quotes ("Ask for a quote: Roof", or "Works: Roof" once a quote is signed), and Bank in Finance ("See the bank"). The home is filled in, and nothing is saved before Save. The black box "Next step" opens the visit to plan or already planned (`visitToPlan`). A gone home shows its actions but has no button. **Not** on the cards, Compare, Share or the maps, and no floating +.
- **My search** (`dream:needs`): an empty need is off. A missing figure is "unknown", never "not met". While an auction is open, a price below the limit is also unknown, because the bids can still go up. A neighbourhood counts when the listing names it, or within 500 m of its centre (`AREA_METRES`). The needs never hide a home, never change its score, and never change what the scout looks for.
- **Finance** calculates nothing itself: figures, warnings and boxes come from `simulator-math.js`, fields from `simulator-inputs.js`, the parts and their lines from `finance-parts.js`, the PDF from `pdf.js`. A new field or rule goes there, so that both apps change together. The rules of "The simulator" below apply, with a black summary instead of a blue one.
- **Saved simulations** (Finance and Works each have their own list): records `dream:sim-<id>` = `{ name, home, sim, isAverage, worksId, area }` and `dream:works-<id>` = `{ name, home, works }`. The page starts **empty** each time the app opens. A tap on Finance or Works in the bar always opens a blank one (`openTab`), Antoine's choice. Coming back with a cross (`visits.js`) keeps it too. Nothing is recorded until something is typed: then it is a draft (`isDraft`, "Not saved") until it gets a name.
- **The box "My simulations"** is the first thing on Finance and Works. A tap opens the list: create a new one, open one, or delete one with its bin. Creating asks the name and the home at once (`createSim`). Deleting always asks first (`askDelete`).
- **Compare in "My simulations"** (Finance only, from two simulations, `compare-sims.js`): the button is next to New simulation, at Antoine's request. Two or three simulations side by side, first the open one with the others of its home. The choice is not saved. The 2nd and 3rd column say "€20,000 more" or "less" than the first, and lines that are the same are gray. **No best on purpose:** a lower payment often only means more own cash. A new line needs its name in `finance-parts.js` (`figure`), so that it shows a dash at the same moment as Finance.
- **The PDF of that comparison** (`compare-sims-pdf.js`, "Open PDF" in Compare): all the lines of Finance from `finance-parts.js`, "Also used", and the situation after 10 and 20 years, on two pages (three with three simulations or many points). The main points of each simulation are above the figures. The small figure is the difference with the first column, with its sign. The photo of each home is at the top. Immoweb, Zimmo and Biddit do not allow an app to copy their photos (tested), so a job in the private data repo (`.github/workflows/photos.yml`) keeps small copies on its branch `photos` as `<home id>.jpg`, each time `data/properties.json` changes; `report.txt` there says what failed. It never changes `data/`, and never removes a photo, also when the home is gone (Antoine's choice: he wants to keep track of all gone listings). Without any photo there is no empty place. Never send the photos through another website.
- **Profile** (`profile.js`, replaces Settings in Dream): your picture at the top right of Home, only there. Name and photo are in `data/profile.json` of the private repo, never in `reviews.json` (the scout reads that one) and never in this public repo. The app makes a small square copy of the photo, without the place where it was taken. Until there is a photo: the initial, or a drawing. Reload, Change token or PIN (asks first) and Lock now are the functions of `lock.js`, shared with the Settings of Deal Scout. **Language and Bank limit calculator** are lines marked "Coming later", not buttons, at Antoine's request. When they are built: ask him first where income and loans are kept, and check the rules of the banks.
- **The bell** (`bell.js`, next to the picture, only on Home): auctions of the shortlist that end within 7 days (news again the day before), actions and payments of today or late, shortlisted homes found gone in the last 14 days, and new homes of the last 7 days not opened yet (more than 3 = one line). The number counts what was not seen in the panel: orange when something cannot wait, otherwise black. Only the keys of what was seen are saved (`dream:bell`). It works inside the app only: no messages to a closed phone. No price drops: the scout keeps only the latest price.
- **The violet ring** around the picture was asked by Antoine. It has no meaning, unlike the other colours.
- **Top right icon:** the bell and the picture only on Home. Finance and Works have a save icon there (`tapSave`), pale while the page is empty. It opens the panel with the name, the home, "Make a copy" and the main one, also for a saved simulation. Next to it, reset (`tapReset`) always asks first, then puts the open simulation back to how a new one starts: its name and home stay, works lose their lines, quotes and payments. Find has none. The buttons Edit, New and Link a home under the box were removed on purpose.
- **Empty is not 0:** an empty input is `null`. It counts as 0 (`forMath`), and the page says so. A figure shows a dash until it has what it needs (`FIGURE_NEEDS`): a new figure that needs more than the price gets a line there. The button "Fill in" and the forms follow the order of `FINANCE_FORMS`.
- **The 11 steps of "Fill in the figures"** (order asked by Antoine): price and living area, duties, notary, works, own cash, family loan, bank loan (with your limit), mortgage deed (a % of the loan, so after it), rent, tax & insurance, growth & stock market. "Back" is next to "Agree and continue" and saves no suggestion; the cross closes. One box per line, title on the left. A box that depends on another one (`DEPENDS_ON`: contingency without works, length without a family loan, vacancy without rent) is hidden until it matters, and its suggestion is not saved while hidden. The figures at the top of a step leave out what is not known yet.
- **Suggestions in the forms** (`suggestions.js`): works, contingency, grants, duration, energy and rent start at 0. Cash, loan, taxes and rates come from the latest simulation, or the usual figure. The price and the type of sale are never suggested. A suggestion is highlighted and counted in the form, but saved only by "Agree and continue": "Back" and the cross leave it out. What is typed always wins.
- **Recorded only from a home:** the price and the type of sale of the listing, nothing else. Linking a home later never replaces what was typed.
- **Every simulation has its own cash, loan and rate.** Bank rate: Average (follows `rates.js`) or Manual (never changes by itself).
- **The average rate** is the official monthly one (new home loans, fixed for more than 10 years), about two months behind. The website of Immotheker Finotheker refuses the computers of GitHub (403): do not try to get around that. The last known rate stays on the phone; `FIRST_RATE` is for a phone that never got an answer.
- **Works in Finance:** a saved works simulation of the same home with an amount **always** replaces the amount typed in Finance. With several, the first one, or the one chosen (`worksId`). Without a home, only when chosen. The works form of Finance has a button to Works; coming back with the cross uses the total of the works that were open (`useOpenWorks`), then opens the form again. Works without a name are used only in the simulation they were planned from.
- **Several simulations per home:** Compare uses the main one (`mainSim` in `dream:<home id>`), otherwise the first.
- **Deleting** a simulation leaves an empty record with `isDeleted`: without it, another phone would bring it back.
- **The figures of before** (`_finance`, `<home id>.sim`, `_sim.sim`, also used by Deal Scout, and `works` in `dream:<home id>`) are shown as "First simulation", "Manual figures" and "First works" (`oldSims`, `worksSims`). Dream never writes in the ones of Deal Scout. **Do not delete them** when Deal Scout is retired.
- **Look of Finance and Works:** mockup A, chosen by Antoine. The name of the simulation and its home are under the title. Finance has six parts (Costs, Cash, Bank, Rent, Index, Return), each with one large figure and its lines. Cash starts with the own cash and the family loan, with their total. Bank starts with "Total to pay back" (amount borrowed + interest, without the deed costs, which are already in the project cost), then the amount borrowed, the rate, the interest, the deed costs and the limit. Index holds the value growth and the rent and cost indexation; they are not repeated in Return. "Open PDF" (once the price and the loan are known) and + are at the top of the page.
- **Finance, Antoine's choices:** no fields on the page: a tap on a line with an arrow opens its form (`FINANCE_FORMS`), with the figures that follow while you type. All the lines are visible: no "More details". The % you chose is next to the title of its line (`LINE_PERCENT`). The black card stays pinned, with a switch No rent / With rent, and without the ROI line: ROI on investment is the large figure of Return, with the 20-year table below. The page says if the loan is affordable only in Bank; the "Allowance cliff" warning is in Costs.
- **Living area and prices per m²** (`areaFigures` in `finance.js`): next to the total project cost, only the total per m² of the simulation ("all-in", or "without works" while the works are empty), because that is the one Antoine cares about. The living area and the listed price per m² ("Current bid" for an open auction) are lines of Costs, under the price. The living area is a box of the step Price, filled in with the listing (`areaOf`), and optional. A typed one is `area` in the simulation; an emptied field follows the listing again. It never changes the listing, nor the price per m² in Compare and on the page of the home. Unknown: a dash. All of it is in the PDF too.
- **Removed from Finance at Antoine's request, don't bring back:** Price + costs and Maximum bid (Costs); You pay / year, Cash in and My cash in after 10 years (Cash); all the lines of Return between the large figure and the 20-year table. They are the list `REMOVED` in `finance.test.mjs`. The stock market % is in Index, because its form must stay reachable: the ⓘ of ROI on investment and the PDF use it.
- **No figure may be lost in Finance:** a check compares its six parts with `simGroups` and `simBoxes`. A new figure there must also be added to `FINANCE_LINES`, and a new input to one form of `FINANCE_FORMS` (a check finds both).
- **Quotes and payments** are saved inside the line of works: `quotes` = `{ id, name, amount, signed }`, `payments` = `{ id, name, amount, date, paid }`. Forecast of a line = its signed quotes, or its budget while nothing is signed, and never less than what is paid. Finance uses the budget, not the forecast.
- **Planning and contacts** of the mockup are not built yet: no empty tab for them.
- **Works:** the lines are `works` in the record of the works simulation: `{ id, name, amount, source, note }`, with `source` = `guess` or `pro` and `amount` = null when unknown. The `id` of a line never changes. Changing a line keeps the fields it does not know.
- **Sub-categories** (`sub-works.js`): `subs` in the line = `{ id, name, amount, isOwn }`. Antoine's rule: a total typed in the line (`amount`) counts; without one, the sum counts. So always read the amount of a line with `lineAmount(line)`, never `line.amount`. The form says what is not detailed yet, or is above the total. The form shows only the ones Antoine chose: "+ Add sub-category" opens the names of `SUB_IDEAS`, always with Workforce and a free "Other". A chosen one is saved at once, also without an amount, until its bin is tapped. Do not list them all in advance: he asked to remove that. Quotes, payments, note and source stay on the whole line.
- **Contingency:** Finance uses the total of the works **without** it, because Finance adds it itself. The app never suggests a price for works.
- **Compare** (`dream:compare` = `{ homes: [ids] }`): two or three homes of the shortlist. Also from Find in To review and Passed (`compareFrom`), with the homes of that tab only, those that match the search first; that choice is not saved, and a home you decide on in between stays in it. The costs come from the main simulation of each home and `simulator-math.js`, never calculated again here. A home without a simulation shows "Add one", never costs from the listing alone. The bank payment and the return have a best only when the cash and the loans are the same. **No overall winner.** The best value of a line is bold only when **every** home has a figure that can be compared: not without works, without rent, with an unknown need, or for an open auction calculated at the current bid or lower. The reason is written under the figure. A gone home stays, marked "Sold / gone".
- **Share:** `shareText` reads only the listing, never `reviews`: no finances, works, hearts, needs, notes, status or score, and no rent or "watch out". What the preview shows is exactly what is sent. The buttons are at the top of the panel, at Antoine's request. "Why it fits" is written for Antoine, so it starts switched off when it contains a word about money or the score (`PRIVATE_WORDS`). No photo: the site tested does not allow copying.
- **Draw a page with `setHtml`** (`tools.js`), not with `innerHTML`: a page that did not change is left alone, so its photos are not made again and no tap is lost when you come back to the app. Only the photos that failed are asked for again (`retryPhotos`).
- **A date or time field** is always `dateField` + `connectDate` (`tools.js`), never a value written in the HTML: "Reset" in the calendar of an iPhone goes back to the value of the HTML, so the date could not be emptied. Emptying the date of an action also empties its time.
- **Before writing the same thing twice,** look in `tools.js` (Dream), `helpers.js` and `pdfTools` (both apps), and in "Shapes used on several pages" of `dream/style.css`. A tool from the internet is always loaded with `loadTool`.
- **No dead buttons:** write the whole page as text first, put it on the screen, then connect its buttons at once with `onTap`. An error then never leaves a page that looks good but does not react. Look for elements inside their own page (`$("works").querySelector(".homeChoice")`): all pages stay in the document, so an id used in two pages finds only the first. `errors.js` shows what went wrong, with a Reload button.
- **Before your data is loaded, nothing may be saved** (`isLoaded()` in `pages.js`): an empty record saved at that moment would be the newest, and would erase the real one.
- **No name twice:** all files share their names, so two files must never declare the same function or variable (a check finds them). Only `render()` is replaced on purpose.
- **The gone homes report** is the same file in both apps (`gone-math.js`, `gone-pdf.js`): a change shows in both. In Dream it opens from Find, Gone.
- **Kept from Deal Scout at Antoine's request:** the two groups in Gone, the four scores (in a bubble when the score is tapped, never on the page of the home), Google Maps next to "See on the map" when the address is known, the agency and the date added.
- **Not in Dream:** companies (their file is not downloaded: `MODES.biz` does not exist there), "Reviewed" switch, status filter, age dot, large photo, rent, yield, land area, last online check. When a screen is rebuilt, tell Antoine what is left out **before** publishing.
- **Never use `ds_mode`** in Dream: it belongs to the current app and can say "Companies".
- **New data** goes in `reviews.json` under keys that start with `dream:`, so the current app cannot overwrite it. The coup de coeur is `hearts` (1 to 5, 0 = none) in `dream:<home id>`. Status and notes stay in the home's own record, shared by both apps.
- The rules below about screens and colours are for the current app. The calculation rules are for both.

## The three tabs

1. **Homes**: property listings, scored 1–5. Statuses: New, Shortlisted, Visit planned, Offer made, Passed, Sold / gone.
2. **Simulator**: the loan and return simulator (see below). It can be linked to one home listing or used with manual figures.
3. **Companies**: acquisition targets. Statuses: New, Shortlisted, Contacted, …

Listing tabs are **To review · Shortlist · Passed · Gone**. Each listing is in exactly one tab, so the four numbers add up to all the listings.
- **Passed**: Passed, Unverified, and listings switched to "Reviewed" while still New.
- **Gone**: every gone listing, whatever Antoine's status (`isGone`: marked gone by the scout or by him, or a finished Biddit auction). Two groups: "Shortlisted, then gone" and "Passed, then gone" (also without a decision).
- Tapping "Sold / gone" keeps the earlier status in `before_gone` (reviews.json), so the listing stays in the right group.
- **Blue header:** title, settings and the three sections only. The counters (tracked, to review, score) and "Synced with…" were removed on purpose. A line appears only if loading or saving fails.
- **NEW** badge: shown until the listing has been opened once (`seen` in reviews).
- **Dot** on unreviewed listings, coloured by days since `added_on`: green < 3, orange 3–10, red > 10.
- **Shortlist** has a status filter (centered). It resets when the tab or section changes.
- Cards are faded only in **Passed**.

## The simulator: rules we agreed on

**Order of the page:**
1. linked listing;
2. blue **"Monthly payments"** summary, pinned at the top while scrolling, with columns **Bank / Family / Costs**, rows **No rent** and **With rent**, the total under each row label, and an italic note **"\* ROI on investment"**;
3. Open listing / Open PDF buttons;
4. This property;
5. Works & running costs;
6. Your finances;
7. **Executive summary** (sections 1. Acquisition costs, 2. Works, 3. Rent & returns, 4. Financing, 5. 20-year view).

**Calculations:**
- **Purchase costs:** Biddit uses the notary's fixed fee scale (art. 25 of the Brussels sale conditions), with the first-home allowance (€200k exempt, only if the total price is ≤ €600k, all or nothing). A private sale uses 12.5% registration duties plus a notary %. Both percentages are editable.
- **Rent with vacancy:** the full rent pays the **bank first, then the family loan, then the costs**. Costs = property tax + insurance + vacancy (plus energy during works). Money you pay shows in orange with a minus sign; rent left over shows in green with a plus sign.
- **Total project cost** = bid + duties + notary + works all-in + mortgage deed. Use this one name everywhere.
- **Value of the house** starts at price + works all-in. Antoine's rule: works must add at least their cost. The ⓘ explains the sensitivity.
- **Rent & cost indexation** applies yearly in the projection. Loans are not indexed.

**Returns: exactly three, with these names everywhere** (app, PDF, ⓘ, tables):
- **ROI 10 years**: what all the cash really put in (own cash + parents' loan + everything paid out of pocket) becomes after 10 years, as a total %. The bank loan is leverage: its interest is a cost, the borrowed amount is not our cash.
- **ROI on investment** (called "Yearly ROI on cash" before; new name chosen by Antoine): the same, as a yearly rate (IRR), so always written with "/y" when it stands alone. This is the one to compare with the stock market.
- **Yearly ROI on my cash**: the same, for Antoine's money only. The parents' loan is a cost to him.
- **Net rental yield** also exists (rent only), as a separate idea.

**Removed on purpose — don't bring these back:** gross rental yield, average monthly cash out, maximum bid in the summary, bid ladder, max bid by works budget, the "€10 becomes €X" example, the architect % field (architect costs are included in works), "rent before works", one-year snapshot returns, worst-case urbanism scenario.

**The PDF** ("Open PDF") is built on the phone with jsPDF and must stay **one A4 page**. It is a summary of the Finance tab, in the look of Dream (white, black, light gray, a few soft colours), at Antoine's request:
- **Order:** address and name of the simulation; two gray boxes (Total project cost with the total per m², ROI on investment); the black "Monthly payments" card with No rent and With rent; the "Main points"; the "Where the money goes" bar; the parts Costs, Cash, Index, Bank, Rent; "Also used" (inputs that the app shows only in its forms); Return (the 20-year table).
- **Main points** (`attention-points.js`, also in the comparison PDF): for someone who sees the simulation for the first time. Orange = needs attention, green = strong point, gray = what it is based on. The warnings of the app are in it, shorter: both use the rules of `simProblems`. Never a verdict such as "good deal", and one line per point.
- **Colours in both PDFs** (`figureColor`): orange = you pay, negative or above the limit; green = left over or within the limit. Not for grants and loans left, whose minus is not bad news. The box of ROI on investment is green or orange next to the stock market. The blue and violet of "Where the money goes" only tell the parts apart.
- **Same list as the app:** the parts, their names, lines and dashes come from `finance-parts.js`. Never write a second list in `pdf.js`. What is removed from Finance is removed from the PDF too.
- **Text rules:** use the € sign. Avoid characters the PDF font can't print, such as arrows (→). `printable` replaces the long minus and the tick.
- **Checks:** `pdf.test.mjs` draws on a fake paper: every line of the app is there, and the longest case still fits on the page.
- **Opening:** opens in a new tab in a browser, or full screen inside the app with a Share button. Inside the app, every page is drawn by `pdf-pages.js` (never an `<iframe>`: an iPhone shows only its first page). Never use the share sheet directly.

**ⓘ info buttons:** small, in the top-right corner of each box. The card closes only with its ✕.

## The gone homes report: rules we agreed on

"Open PDF" in the Gone tab of Homes. Two pages, more if the list is long.
- **Assumption, written on every page:** the last asking price is the sale price. For an auction: the last bid seen.
- **Gone** = marked gone by the scout (sold, under option, removed), marked "Sold / gone" by Antoine, or a Biddit auction whose bidding period is finished. The Gone tab uses the same rule, so both show the same homes.
- **Two groups:** "Shortlisted, then gone" (Shortlisted, Visit planned, Offer made; black dots) and "Passed, then gone" (all the others, also without a decision; gray dots). Same names as in the Gone tab, same look as the simulation PDF.
- **List of gone homes:** grouped by commune from A to Z, the most expensive first. The numbers on the map follow this order.
- **Landmarks on the map:** Cinquantenaire, Grand-Place, Palais de Justice, Place du Châtelain, the ponds of Ixelles (instead of Place Flagey), Square Ambiorix, Place Stéphanie, Place Saint-Antoine, Square Plasky, Place Brugmann, Place Saint-Boniface and the ULB (Solbosch), each drawn with its real shape in its own colour (small ones are enlarged) and explained in a legend under the map. No names on the map, no plain squares.
- **Every gone home is on the map.** Without `lat` and `lng`, it goes to the neighbourhood named in `area` or the title (rule in `places.js`, list in `brussels-map.js`), otherwise to its commune, with a hollow dot ("Approximate place"). Dots that cover each other move slightly apart but stay inside the map, and the map grows if a home is further out.
- **Fewer than 5 homes** = pale or gray: too few to conclude.
- **Left out on purpose:** rental yield (too few rents), negotiation margin (always 0% with the assumption).
- **Data written by the scout for this report:** `gone_on`, `gone_reason`, `lat`, `lng`. In the tables, a missing value is shown as a dash, never guessed.

## Before every change

1. `git pull` first. **Only one session should work on the app at a time**: a parallel session once added a duplicate row.
2. Write the check first and see it fail, then make the change (see "Keep the structure"). For a visible change, also follow "Look at the screen".
3. Run the checks: `node --test` (example figures, e.g. €600k on Biddit = €56,000 of fees, and checks on the whole app) and `npx prettier@3 --check .`. They also run on GitHub on every push ("App checks").
4. **Increase the version number** `?v=` on **all** the links in `index.html` (for example `?v=1` becomes `?v=2` everywhere). Otherwise an iPhone could mix old and new files. A check fails if the numbers differ, but it cannot see that you forgot to increase them.
5. Commit with a clear message, then push to `main`.

## How to work with Antoine

- **Language:** the app's interface is in **English**. Antoine writes in French or English: answer in the language he uses.
- **Be straight:** if an idea isn't good or a label would be misleading (e.g. "monthly" on a yearly figure), say so, explain why, and propose a better option.
- **Publishing:** when a change is finished and checked, publish it directly, also for the PDF or a new layout. Do not ask first, unless Antoine said beforehand not to publish.
- **Ambiguous requests:** when a request could mean two things (e.g. "delete the line"), ask which one before changing it.
- **Explaining:** use plain words and real examples with his figures. He is learning to code, so explain what changed and why.
- **Don't make up rules or numbers:** Belgian figures (taxes, allowances, bank rules) can change. Say when something should be checked with the notary, bank or architect.
