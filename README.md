# Deal Scout

Personal phone web app with three sections:

- **Homes:** track homes to buy in Brussels.
- **Simulator:** estimate the costs, loans and returns of buying a home, with a one-page PDF.
- **Companies:** track small companies for sale in Wallonia and Brussels.

It is plain HTML, CSS and JavaScript, with no build step: the files here are exactly what runs on the phone.

## Project map

| Where | What it does |
|---|---|
| `index.html` | The skeleton of the page. It loads all the other files. |
| `style.css` | How the app looks: colours, sizes, layout |
| `icons/` | Deal Scout's icons for the iPhone home screen (Dream's are in `dream/icons/`) |
| `js/core/` | What homes and companies share: memory, PIN, saving, tabs, list of cards, sliding panel |
| `js/homes/` | Only for homes: statuses, detail panel, simulator, PDF |
| `js/companies/` | Only for companies: statuses, detail panel |
| `dream/` | Dream, the new app, built next to the current one. It also uses files from `js/`. |
| `next/` | The old address of Dream: it only sends you to `dream/` |
| `docs/` | The design and the plans of Dream, and how to retire the current app |
| `js/main.js` | What happens when you tap, and how the app starts |
| `*.test.mjs` | Automatic checks, next to the code they check |
| `CLAUDE.md` | The rules to follow when changing the app |
| `manifest.json` | The app's name and icons when it is installed on the iPhone |
| `.prettierrc` | The layout rule for the code: lines of about 100 characters at most |
| `.prettierignore` | The files that Prettier (the tool that tidies the layout) must leave alone |
| `.github/` | Runs the checks on GitHub after every push |

**Why some files stay in the main folder:** GitHub, Claude and Prettier look for `index.html`, `README.md`, `CLAUDE.md`, `.github/` and the `.prettier…` files exactly there. Moving them would break the app or the checks. Names that start with a dot are settings files: you rarely need to open them.

**Where to start reading:** with Dream, because it will replace the current app.

1. `dream/index.html`: the boxes of the page, and the list of files at the bottom.
2. `dream/js/score.js`: short and simple, a good first JavaScript file.
3. `js/core/helpers.js`: the short names used everywhere are explained at the top.
4. `dream/js/pages.js`: `render()` draws the open page. It is the heart of the app.
5. `dream/js/main.js`: how a tap leads to a new screen.

Then follow one page from start to end, for example Home in `dream/js/overview.js`. Leave the calculations (`js/homes/simulator-math.js`) for last. Read them from top to bottom: the small steps come first.

**Run the checks** (needs [Node.js](https://nodejs.org)): `node --test`

## Data

This repository holds only the app code. The listings and notes live in a separate private repository and are loaded with a personal token, unlocked by a PIN on the phone.
