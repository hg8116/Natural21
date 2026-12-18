<p align="center"><img src="brand/natural21-horizontal-light.svg" alt="Natural 21" width="420"></p>

# Natural 21

Learn and play blackjack in the browser. It has a tutorial, a terms sheet, a strategy coach and card counting practice. Play money only, and it works offline.

Built with React and Vite.

## Run it

```
npm install
npm run dev
```

Then open the address it prints, usually http://localhost:5173.

| Command | Does |
| --- | --- |
| `npm run dev` | Starts the app and reloads as you edit |
| `npm run phone` | The same, and also prints an address for phones on your Wi-Fi |
| `npm run build` | Makes `dist/index.html`, one file with everything inside |
| `npm test` | Checks the rules, payouts, strategy, counting and tutorial hands |

`dist/index.html` needs no server or connection: double-click it, or put it on any web host.

## What's in it

- **Learn to play:** nine short lessons with quizzes and practice hands.
- **Memorize basic strategy:** the chart as short rules, with answers you can cover, and a drill that brings back the hands you miss. It follows your table's rules.
- **Learn card counting:** what to know first, then seven steps with drills, from card values to counting at the table.
- **Play:** 1 to 7 seats for people or computer players, 1 to 8 decks, and ten casino presets plus your own.
- **Coach:** advice before you act, only after mistakes, or not at all. Strategy and house edge are calculated for the rules you chose.
- **Counting:** Hi-Lo, Knock-Out (KO) and Omega II. Show the count, or hide it and test yourself.
- **Basic terms:** a searchable sheet, also available in the middle of a hand.

Keys at the table: Space deals. H, S, D, P and R hit, stand, double, split and surrender. Y and N answer insurance.

## Good to know

- Presets are typical rules, not any one casino's.
- Strategy averages are for a fresh shoe, and resplits are approximated. The house edge is accurate to a few hundredths of a percent.
- Count-based plays use the standard Hi-Lo numbers for multi-deck shoes, so they are less exact with one or two decks.
- Progress, settings and bankrolls are kept in your browser, separately for each address you open the app from. Reloading starts a fresh shoe.

## Code

| Folder | Holds |
| --- | --- |
| `src/engine` | The game itself, with no React: shoe, rules, strategy, counting, wording |
| `src/state` | The store that runs a round and saves progress, and the screen address |
| `src/screens` | Menu, table, tutorial and terms, with the lesson and term text |
| `src/components` | Cards, coach, settings, dialogs |
| `classic` | The first version, in plain JavaScript. Open `classic/index.html` |
