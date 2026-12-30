# Draft

The code from the prototype. It works, and it isn't tidy. Each step of the [plan](../docs/PLAN.md) moves a piece into `src/` with types and tests, then deletes it here.

| File | What it does | Goes to |
|---|---|---|
| `film.js` | A sign becoming its mark, in folds of film (WebGL2) | `src/draw` |
| `ways.js` | How each sign is made where it stands: a slash is struck, a pipe stands up, a prompt blinks | `src/draw` |
| `grain.js` | Words that come apart into grains and settle as other words | `src/draw` |
| `swash.js` | The background, and the mark opening into it (WebGL2) | `src/draw` |
| `mark.js`, `whole.js` | Hand the mark's data to `swash.js` | gone, once `src/brand` reads it |
| `look.js`, `sora.json` | A heading as its outline and points | `src/draw` |
| `stage.js` | One clock. Draws what is on the screen, and stops when nothing changes | `src/page` |
| `backdrop.js` | The swash behind a page | `src/page` |
| `underlight.css` | Colours, type, crown, rail, scenes | `src/page` |
| `make/build.py` | Turns each product's lines into strips of film, and checks them against `mark.svg` | `tools/shape` |
| `make/geo.json` | The lines each mark is drawn with, for `build.py` | `tools/shape` |
| `make/whole.py` | Turns Leraniode's mark into two whole sheets | `tools/shape` |
| `make/sora.py` | Takes the letters' outlines out of the Sora font | `tools/shape` |

The Python needs `numpy`, `scipy`, `shapely`, `pillow`, `cairosvg` and `fonttools`. Run it from inside `make/`. Its results are already in `brand/`, so it's only needed for a new mark.

## Learned the hard way

- **Never cut the mark in two halves** to open it. The cut shows. It's two whole sheets lying on each other
- **Draw only what changed.** The first version drew behind a still page, and an old laptop never rested
- **A wheel moves in steps.** Folds follow the scroll a moment later, so the steps don't show
- **Set sizes from the CSS size, not the canvas size,** or drawings jump when the page is resized
- **Tips of lines are round brushes.** Pointed ones look lumpy once they fold
