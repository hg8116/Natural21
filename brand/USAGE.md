# Natural 21 logo: how to use it

The logo is the "Held hand": the jack of hearts and the ace of spades, fanned the way you hold them. A jack and an ace is a natural, the hand the app is named after. The wordmark is Besley ExtraBold (800), the same face as the title on the app's menu, and the cards follow the app's own card style (Barlow Bold ranks, red #c4202f hearts, ink #17232e spades).

## Files

| File | Use it for |
| --- | --- |
| `natural21-icon.svg` | The main symbol on its blue tile. App icon, avatars, social profiles |
| `natural21-icon-small.svg` | Simplified cut with bigger letters and no corner spade. Use below 48 px |
| `natural21-symbol.svg` | Just the cards, no tile. Only on the felt blue or another dark background |
| `natural21-horizontal-felt.svg` | Cards and name on a felt-blue band. Headers, banners, video end cards |
| `natural21-horizontal-dark.svg` | Same, transparent, for placing on the felt or any dark background |
| `natural21-horizontal-light.svg` | Tile plus dark name, for white or light backgrounds (docs, README) |
| `natural21-stacked-felt.svg` | Cards above the name, for square spaces and posters |
| `png/` | The same artwork as PNG: icon at 180/192/512/1024 px, lockups 1600 px wide |
| `web/` | `favicon.ico`, `favicon.svg`, `favicon-16/32/48.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` |

## Colours (from `src/styles.css`)

| Name | Hex | Role |
| --- | --- | --- |
| Felt | `#17587a` | Tile and background |
| Felt deep | `#0f425e` | Darker backgrounds |
| Print gold | `#f3d98f` | The name on blue |
| Ink | `#17232e` | The name on white, spades |
| Card red | `#c4202f` | Hearts |
| Card white | `#ffffff` | Cards |

## Rules

- **Clear space:** keep at least the width of one card's corner letter (about a quarter of the card's width) empty around the logo.
- **Minimum size:** symbol 48 px, below that use `natural21-icon-small.svg`. Horizontal lockup 120 px wide.
- **Backgrounds:** the white cards need a dark background. On white, always use the tile version (`natural21-horizontal-light.svg`).
- **Don't:** recolour the cards, swap the jack or ace for other cards, change the tilt, add effects, or set the name in another font.

## Adding it to the app (optional)

Copy the `web/` files into `public/` and add to `index.html` inside `<head>`:

```html
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#17587a">
```

## Notes

- All text is converted to outlines, so no fonts are needed to open the files. Besley and Barlow are under the SIL Open Font License, which allows logo use.
- The front card's shadow is a 22% ink overlay. In single-colour printing (embroidery, stamps), drop the shadow and leave a thin gap between the cards instead.
- I can't check trademarks. Do a search before using the name and logo publicly.
