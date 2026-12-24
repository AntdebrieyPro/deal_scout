# Dream: design of the first release

Dream is the new app that grows out of Deal Scout. It was first called "the new version".

Status: **approved by Antoine on 24 December 2026.**

## Why

Deal Scout already has most of the information needed to choose a house. The problem is how it is shown: it is tiring to use, hard to compare and hard to share. The final choice will partly be a "coup de coeur", so the app must show the feeling and the facts next to each other.

A second goal is learning: Antoine wants to understand how the app is built.

## Goals

1. The app is pleasant to use every day, with large photos (design A, "Gallery").
2. Two or three homes can be compared on one screen, on a few key lines.
3. A home can be sent to family or friends in a few taps, without private finances.
4. The search needs are set in the app, not hidden in the scout's instructions.
5. The homes can be seen on a map.
6. The works of a home can be estimated line by line before making an offer.
7. The base can grow: works payments, contacts, purchase steps, and one day other users.

## Not in this release

- Invoices and planning of the works (the Works page started with the estimate; quotes and payments were added after step 9)
- Contacts and documents
- Following a purchase after the offer
- Companies (they stay in the current app)
- Accounts, a database or an App Store version
- Changes to the daily scout or to `properties.json`

## What would make it a failure

- The current app stops working, or loses a status or a note.
- One overall score hides why a home is good or bad.
- A shared message shows cash, loans or family money.
- The code becomes too complex for a beginner to read.

## Approaches

| Approach | Good | Less good |
|---|---|---|
| **Side by side (chosen by Antoine)** | The current app stays safe; calculations exist once | Two versions for a while |
| Restyle the current app | One app | Every step changes the app used every day |
| Separate project | Cleanest start | Calculations copied, so fixes made twice |

## The screens

Four tabs at the bottom, in this order: **Home, Find, Finance, Works** (chosen by Antoine).

- The **map** is a view inside Find.
- **Compare** opens from the Shortlist in Find, and from Home.
- **My search** opens with a button at the top of Find.
- Contacts come in a later release.

### Home

The page that opens first. It answers "where am I, and what should I do next?"

- **Ending soon:** shortlisted auctions that end within 7 days, with the date. Always at the top, so none is missed; hidden when there are none.
- **My shortlist:** the shortlisted homes with a large photo, their status and their next step. The most advanced comes first: Offer made, then Visit planned, then Shortlisted.
- **New to review:** how many homes wait, with the three best scores. Tapping it opens Find.
- **Compare my shortlist:** a button, shown from two shortlisted homes.
- Nothing shortlisted yet: the page shows the homes to review and a button to Find.
- **Later, after buying:** the bought home comes first, with its stage and works budget, as in the mockup.

### Find

- The tabs stay **To review, Shortlist, Passed, Gone**, with the same rules as today (`tabOf`).
- Two columns of photos. On each card: photo, street or title, price, area, score, and "Fits 5 of 6" once needs are set.
- A home without a photo gets a plain tile with its commune, not an empty space.
- Search by street or commune. Sort by best score or newest.
- A **Photos / Map** switch at the top. Both views use the same tab, search and filters, so they always show the same homes.

#### Map view in Find

- A real street map that can be moved and zoomed, with one pin per home.
- It shows the homes of the open tab, for example only the Shortlist.
- The pin shows the price. Shortlisted homes are black, homes to review are white, passed and gone homes are gray.
- Tapping a pin shows a small card with the photo, price and score. Tapping the card opens the home.
- **Exact or approximate:** many listings hide the address. The home is then placed in its neighbourhood or commune with the existing `placeOf` rule, and the pin has a dashed border and the text "Approximate place".
- Homes at the same place move slightly apart, so each one can be tapped. A home that cannot be placed is counted above the map: "14 homes · 1 without a location".
- "See on the map" on the page of a home opens the map with that home in the middle.
- Once My search exists (step 5), its chosen communes are lightly outlined. Chosen neighbourhoods get a small label, because the app knows their centre but not their borders.

### One home

From top to bottom: large photo, price and key facts, coup de coeur (1 to 5 hearts), needs met or not, why it fits and what to watch out for, status, notes, then Finance, Works, see on the map, Compare, Share and the original listing.

For a shortlisted home, one line shows the next step (from design C):

| Status | Next step shown |
|---|---|
| Shortlisted | Plan a visit |
| Visit planned | Visit, then give your coup de coeur |
| Offer made | Wait for the seller's answer |

### Compare

- Choose two or three homes from the shortlist, in Find or from Home.
- **Lines:** coup de coeur, fits my needs, score, price, price per m², total project cost, bank payment per month, Yearly ROI on cash.
- Tapping a line shows what it means.
- The best value of a line is in bold. There is **no overall winner**, so the choice stays Antoine's.
- **Missing works or rent:** without a works amount, total project cost is marked "without works". Without a rent, Yearly ROI on cash shows "Add rent". A return based on missing figures would mislead.

### Finance

The same inputs, calculations, names and one-page PDF as the current simulator, in the new look. The rules in `CLAUDE.md` still apply, including the pinned "Monthly payments" summary, the warnings and the ⓘ texts. The simulator can still be used without a linked home.

Chosen by Antoine after using it: the page stays as clean as the mockup. A tap on a line opens a small form to change it. The black card has a switch No rent / With rent. Each part shows its main lines, the others are behind "More details". Whether the loan is affordable is said only in Loan. To show the figures to family or the bank, the one-page PDF is enough.

**Saved simulations** (asked by Antoine after using it): Finance opens with an empty simulation. You fill it in, give it a name, and link it to a home if you want. Started from the page of a home, it takes the price and the type of sale of the listing, nothing else. Each simulation has its own cash and loan. The bank rate is the average of Belgium (European Central Bank), or typed by hand. A home can have several simulations: Compare uses the main one. Works has its own saved simulations, in the same way.

### Works

An estimate for one home, to use **before** making an offer.

- Add lines, then give the simulation a name and link it to a home. Each line has a name, an amount and an optional note. Amounts include VAT, as in the simulator.
- **Suggested lines**, without any amount: roof and insulation, façade, windows, electricity, plumbing and heating, kitchen, bathroom, floors and paint, splitting into units, architect and permits. The app never invents a price.
- Each line is marked **rough guess** or **from a professional**, so it is clear how solid the total is.
- At the bottom: total of the lines, contingency (the % from Finance) and the total with contingency.
- **One total, not two:** once saved and linked to a home, the total of the lines is used in every Finance simulation of that home, which adds the contingency itself. Without works for that home, you type an amount in Finance.
- **Later, after buying:** each line also gets its signed quote and what was paid, as in the mockup. The lines are stored so that these can be added without redoing the estimate.

### My search

Each need can be switched on or off:

- highest price
- places: communes, or neighbourhoods from the existing list, such as Châtelain or Plasky
- type: house, rental building, mixed-use
- smallest living area
- fewest bedrooms
- at least two units, to live in one and rent out the rest

**How "Fits my needs" counts:** each active need is met, not met or unknown. A missing figure is unknown, never "not met". Example: 4 met, 1 not met, 1 unknown gives "Fits 4 of 6, 1 unknown".

During an auction, a price below the limit is unknown too, because the bids can still go up. A neighbourhood counts when the listing names it, or within 500 m of its centre.

In this release the screen does not change what the scout looks for, and it says so. No home is hidden.

### Share

- A message with the address, price, area, bedrooms, "why it fits" and an optional comment, with the listing link. The iPhone share sheet sends it by WhatsApp or another app.
- Before sending, a preview shows exactly what leaves the phone. Finances, scores, private notes and status are never included.
- **Photo:** we first test whether the listing sites allow the app to copy a photo. If not, the message relies on the link, for which WhatsApp often shows a photo itself.
  - Result on 24 December 2026: the one picture tested (Immoweb) does not allow copying, and two other sites refuse automated visits. The message therefore relies on the link.

## How it is built

- Plain HTML, CSS and JavaScript, without a framework or build step.
- New files go in `dream/`, so the address is `https://antdebrieypro.github.io/deal_scout/dream/`.
- `dream/index.html` loads these shared files from the current app: helpers, storage, PIN, panel, home rules, simulator calculations, map places and PDF. The calculations therefore exist only once.
- New files, one topic each: `overview.js` (the Home tab), `find.js`, `home-page.js` (one home), `map.js`, `works.js`, `compare.js`, `finance.js`, `needs.js`, `share.js`, `errors.js` and `main.js`, plus their own `style.css`.
- Dream has its own `render()` and always starts on the Home tab, with the listing rules of homes. It must not reuse the `ds_mode` value saved by the current app, because that can be "Companies".
- **The map** uses Leaflet, a small free map tool, with streets from OpenStreetMap. It is loaded from the internet when the map view opens, like the PDF tool today, with a fixed version and the required "© OpenStreetMap contributors" line.
- **Privacy of the map:** the map service sees the phone's internet address and which area is looked at. It never receives the homes, prices, notes or status.
- An App Store version would need another map service, because the free OpenStreetMap server is only meant for light use. Only `map.js` would change.
- **For later:** needs and Brussels tax rules stay apart from the screens, and only the storage file talks to GitHub.

### Data

- `properties.json` is only read. Status, notes, "seen" and simulator inputs stay in their current place in `reviews.json`, so both versions show the same ones.
- New information goes in `reviews.json` under **separate keys**: `dream:needs` for the needs and `dream:<home id>` for the coup de coeur and the works lines.
- **Why separate keys:** when two devices change the same record, the newest whole record wins. An old open screen of the current app could otherwise erase a coup de coeur. The current app keeps keys it does not know.
- Quotes and payments are saved inside their line of works (added after step 9, at Antoine's request). A private file of their own was planned, but the works of one home need only a few dozen of them. To move them later, only `quotes.js` and `works.js` would change.

### Things to know

- On the iPhone, a second home-screen app has its own memory, so the GitHub token must be entered once more, by Antoine.
- In the same browser, both versions share the saved token. "Change token or PIN" in one also applies to the other.
- Work happens on the branch `feature/dream`. GitHub publishes only `main`, so a step reaches the phone when it is merged there.

## If something goes wrong

- Loading or saving fails: the same warning as today, always visible.
- The street map does not load (no internet): the commune borders already in the app are drawn instead, with the pins. If the map tool itself cannot load, a message says so, and tapping Map tries again.
- A photo does not load: the plain tile replaces it.
- A compared home is gone: it stays visible, marked "Gone".
- The phone cannot open the share sheet: a "Copy text" button is shown.

## Checks

- The existing checks must keep passing.
- New checks, written before the code: the order and next steps on the Home tab, counting needs (including unknown figures), choosing homes to compare, missing works or rent, the place of a home on the map (exact, approximate or unknown), the total of the works lines and its copy to Finance, and a shared message that contains no private figure.
- A check that every file loaded by `dream/index.html` exists, with one version number.
- Screenshots at 390 x 844 with invented homes and a simulated GitHub. Antoine checks swipes, sharing and the home-screen app on his iPhone.

## Order of work

Each step can be used and explained on its own.

1. **Frame and Find:** PIN, bottom bar, new look, and the homes with photos
2. **One home:** page, status, notes, next step and coup de coeur
3. **Home tab:** shortlist, next steps, ending soon, new to review
4. **Map view** in Find
5. **My search:** needs and "Fits my needs"
6. **Finance** in the new look
7. **Works:** the estimate, linked to Finance
8. **Compare**, which then uses real works figures
9. **Share**

A tab or button appears only once it works. Until step 3, the app opens on Find.

After each step, Antoine gets a short explanation of what changed and one small edit he can try himself.

The current app is replaced only when Antoine says so.

## Choices made by Claude, to confirm

- What the Home tab shows, and its order
- Compare opens from the Shortlist and from Home; My search opens from Find
- Works starts as an estimate; quotes and payments come after buying
- A real street map from OpenStreetMap, instead of the simple drawn map of the PDF
- Hearts from 1 to 5 for the coup de coeur
- The six needs listed above
- No overall winner in Compare
- Sharing a message with a link, instead of the photo page suggested earlier, because copying photos may not be allowed
