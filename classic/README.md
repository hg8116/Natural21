# Blackjack Table

An offline blackjack table for learning basic strategy and card counting. Play money only.

## Start it

Open `index.html` in a browser. There is nothing to install or build, and it works without a connection.

If you'd rather use a local address, run `npm start` and open http://localhost:8000.

## Keys

| Key | Does |
| --- | --- |
| Space | Deal |
| H / S / D / P / R | Hit / stand / double / split / surrender |
| Y / N | Take or decline insurance |

## What it does

- **Table:** 1 to 7 seats, each empty, a person or a computer player. Computer players can play basic strategy, count cards, never risk busting, or play hunches.
- **Shoe:** 1 to 8 decks, an adjustable cut card, a burn card and a discard tray. The shoe shows what's left as you play.
- **Rules:** blackjack payout (2:1, 3:2, 7:5, 6:5, 1:1), soft 17, hole card, doubling, splitting, surrender, insurance and limits. Ten presets cover typical casinos, and you can save your own.
- **Advice:** shown before you act, only after mistakes, or not at all. Strategy and house edge are calculated for the rules you chose.
- **Counting:** Hi-Lo, Knock-Out (KO) and Omega II. Show the count, or hide it and test yourself. With Hi-Lo, advice also says when the count changes the best play.

Presets are typical rules, not any one casino's. Check the sign on the table and adjust.

## Good to know

- Strategy averages are for a fresh shoe. Resplits are approximated, and the house edge is accurate to a few hundredths of a percent.
- Count-based plays use the standard Hi-Lo numbers for multi-deck shoes, so they are less exact with one or two decks.
- Settings, bankrolls and results are kept in your browser. Reloading starts a fresh shoe.

## Code

| File | Holds |
| --- | --- |
| `js/shoe.js` | Cards, shuffling, cut card |
| `js/strategy.js` | Strategy and house edge calculator |
| `js/counting.js` | Counting systems, count-based plays |
| `js/game.js` | Dealing, turns, payouts (no page code) |
| `js/presets.js` | Casino presets and payouts |
| `js/settings.js`, `js/app.js` | Settings dialog, table and coach |

Run the tests with `npm test` (Node 22 or newer).
