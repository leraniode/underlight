# Brand

The facts. Every colour, curve, name and shape is written here once, and everything else reads it.

| File | What it holds | Change it by |
|---|---|---|
| `colour.json` | Ten tones, nine duets, the neutrals | running [`tools/colour`](../tools/colour). Never by hand |
| `type.json` | The fonts, what each is for, the sizes | hand |
| `motion.json` | Two curves and the times | hand |
| `film.json` | How all film looks: its folds, their light, their lean. Leraniode's two ribbons have folds of their own. Also how far folds travel and how long a sign takes | hand, or with the sliders on [Underlight's page](../pages/underlight) |
| `moves.json` | The six moves, and what each one says | hand |
| `sound.json` | The notes of each duet, and the rules. No recordings yet | hand |
| `words.json` | The lines Leraniode says about itself | hand |
| `set.json` | The files every product has in metabox. The kit makes them, and the check looks for them | hand |
| `limits.json` | Where something stops being good enough: contrast, and how much of its shape a mark may lose | hand |
| `leraniode/` | The mark and the word, the mark as an outline and as two sheets, and the duet Leraniode wears | drawing. The duet by hand |
| `products/` | One folder for each product | hand and drawing |
| `fonts/` | `whole` for making pictures, `web` for pages, `outlines` for showing how letters are drawn, `licences` | replacing the file |

Colours, sizes, curves and times follow the [Design Tokens format](https://www.designtokens.org/TR/2025.10/).

## A product

| File | |
|---|---|
| `product.json` | Name, duet, line, the sign it starts as and how that is made, how it becomes its mark, and where the mark goes in its pictures |
| `mark.svg` | The shape. This is the truth |
| `mark-small.svg` | Only when the mark needs a simpler one at small sizes |
| `strips.json` | The same shape as strips of film. Made from the mark, never by hand |

Some of these products aren't built yet. Being here means a product has a mark, not that you can use it. A `line` of `null` means it has none.

## Fonts

- **Leraniode Word** is only for the word leraniode. It's Syne's letters with a leaf on the last `e`
- **IBM Plex Sans** in `web/` is IBM's own Latin file. A home-made subset may not be called Plex, so don't make one
