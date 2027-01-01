# Underlight: the design

Written December 29, 2026. All of it is decided, here or in the brand book. A line marked **(proposed)** would still need a yes, and there are none right now.

## 1. What it is

Underlight is Leraniode's brand: how Leraniode looks, moves, sounds and appears.

A brand book says what is right. Underlight is where it runs. The colour in a page, the fold in a film and the picture on top of a README all come from here, so they can't disagree.

It isn't a product, and it isn't a kit for making any website. It makes Leraniode's things. The code is open because we make tools you can see inside, and this is one of them.

## 2. Five rules

1. **One fact, one place.** A colour, a curve or a name is written once, in `brand/`. Everything else reads it.
2. **Drawn once, used everywhere.** A page, a picture and a film use the same drawing. Nothing is drawn again by hand for another size.
3. **You can look inside.** Everything drawn can show the lines it's made of, and everything made can say what it was made from.
4. **When nothing changes, nothing runs.** No loop behind a still page. An old laptop gets the same page.
5. **It repeats, it doesn't decide.** Underlight can make a set again perfectly. It can't choose a mark, a colour or a layout.

## 3. The idea the code stands on

**Everything drawn is a function of one number.**

A sign turns into its mark as that number goes from 0 to 1. The swash opens the same way, and so does a heading showing its outline. The drawing never asks what time it is. Whoever uses it says how far along it is:

| Who | Gives it |
|---|---|
| A page | how far you have scrolled, or a move that is playing |
| A picture | one number, once |
| A film | the frame |
| A test | the same number every time, so the picture is always the same |

That's what makes rule 2 possible. It was already the thesis of Underlight 0.5, where a page was a function of its position. Now it holds for every piece.

## 4. The parts

```mermaid
flowchart TD
  G[Glitter: tones and duets] --> B
  B["<b>brand</b><br/>facts: colour, type, motion, sound, words,<br/>fonts, marks, every product"]
  B --> D["<b>draw</b><br/>film, swash, letters, marks<br/>a function of one number"]
  D --> P["<b>page</b><br/>scenes, crown, rail, moves, See inside"]
  D --> K["<b>kit</b><br/>makes a product's files"]
  B --> C["<b>check</b><br/>says what's wrong with a file"]
  P --> S[the site]
  K --> M[metabox]
  C --> M
```

An arrow means "is read by", and arrows only go down. `draw` doesn't know a page exists. `page` and `kit` don't know about each other.

```
underlight/
  brand/        the facts, as plain files. No code
  src/
    brand/      reads brand/ and gives it types
    draw/       film, swash, canvas, letters, marks
    page/       styles, scenes, crown, rail, moves, See inside
    kit/        recipes and templates
    check/      the rules, as code
  tools/        run by hand, now and then
    colour/     Go. Takes the colours out of Glitter
    shape/      Python. Turns a new mark into strips of film
  pages/        Underlight's own page, which is also its test
  tests/
  docs/
```

### brand

Plain files, readable without any code. Colours, sizes and times follow the [Design Tokens format](https://www.designtokens.org/TR/2025.10/), so other tools can read them too.

A product is one folder: `product.json` (name, duet, line, the sign it starts as, how it becomes its mark), `mark.svg` (the shape, which is the truth) and `strips.json` (the same shape as strips of film, made from the mark).

Adding a product is adding a folder. No code changes.

### draw

| Piece | What it draws | Now in |
|---|---|---|
| film | A sign being made in its own way, then becoming its mark, in folds of film | `src/draw/film.ts`, `ways.ts` |
| grains | Words coming apart and settling as other words | `src/draw/grains.ts` |
| swash | The background, and Leraniode's mark opening into it | `src/draw/swash.ts` |
| dance | Leraniode's two ribbons closing into a ring | `src/draw/dance.ts` |
| canvas | The same film as a whole surface | `src/draw/canvas.ts` |
| letters | A heading as its outline and points, then filled | `src/draw/letters.ts` |
| marks | Any mark as clean flat shapes, for SVG | `src/draw/flat.ts` |

One way to call them all:

```ts
const piece = film(product(brand, "leritos"));
piece.draw(surface, { at: 0.5, x, y, size, inside: 0 });
```

`at` is the one number. `inside` goes from 0, the film, to 1, the lines it's made of. The surface is an ordinary 2D canvas.

A sign being made and a sign becoming its mark are two pieces, `made` and `film`. Each goes from 0 to 1, and the end of the first is the start of the second.

### page

HTML first. A page is written as ordinary HTML and reads fine with no script at all. The script adds the film.

```html
<section class="scene" data-title="Leritos" data-duet="ember">
  <canvas data-film="leritos" data-move="arrive become"></canvas>
  <h2 data-move="look">Leritos</h2>
  <p>An augmented terminal desktop.</p>
</section>
```

When a site is built, `dress` reads each page and adds what every page has: the crown, the switch, the tab icon, the link preview, the ending, and a picture in place of each drawing until the script runs. It refuses a product, a duet or a move that doesn't exist. [SITES.md](SITES.md) has the whole list of words a page can use.

- **Scene:** one thing at a time. The first is the **prelude**, the last is the **endcap**. The film behind the prelude gives way at once when its words rise, comes back softly, and reaches only as far as they leave room for, so words never sit on it
- **Crown:** the top of the page. It says where you are
- **Rail:** the lines on the right, one for each scene
- **Moves:** the six in `brand/moves.json`, by their first word. A move not on that list isn't used. A move plays once, when it's in view, and ends finished. In Say, the scroll picks the line and the move plays to it, so it never stops halfway
- **See inside:** a switch on every page. Headings show their points, film shows its lines, and notes say where things come from. What you were reading stays where it was. It grew out of the old layers mode, which was only for developers

One clock runs the page. It wakes when something changes, draws what is on the screen, and stops. Folds drift with the scroll, never by themselves: a film that moves on a still page never lets a laptop rest.

Leraniode's mark only opens in its own duet. A product's page starts with the corners already open in the product's colours, and ends by folding back into Leraniode's mark in Paragon.

### kit

One command makes a product's whole set:

```
npm run make -- leritos --to ../metabox/leritos
```

![Four README headers and two link previews the kit made](kit.jpg)

A **recipe** is a list of files with their sizes. A **template** is an empty page with the brand's colours and fonts and what `draw` makes, opened at exactly the size of the picture and photographed. It doesn't use `page`: a picture has no crown, no rail and no scroll. The SVG files come from the same drawings, with every letter as an outline.

It runs from this repo, by hand or from GitHub, and not from the installed package. It needs a browser, and a site never makes a set.

What can't be worked out is written in `product.json` under `pictures`: which folds the mark is cut from, where it goes, and how much it grows in the link preview. A product without it gets the usual places. Only files that are different are written, so a new version of Underlight alone changes nothing.

| Recipe | Makes |
|---|---|
| product | mark in colour, white and black, logo tile, animated mark, two lockups, README header, and a link preview in the header's look |
| release | cover and the square one, with the version cut out of film |
| post | a statement, a number, a piece of code, news **(later)** |
| clip | a few seconds of one move, as video **(later)** |

On a release, the number is the news. The mark was there before and will be there next time, so it stays off, and no fold is dark enough to hide a part of the number.

Link previews are all in one folder in metabox, `social/github`, beside the product's own. The rest goes in the product's folder.

Every file it makes says what made it: the version of Underlight and the recipe.

metabox's files were made by hand before the kit. Leritos's are the same again. The folds of Loafini and x couldn't be found again, so those two headers have new ones in the same style.

### check

The same facts, used to say what's wrong.

```
npm run check -- ../metabox
```

It reports a missing file, a colour that isn't in the product's duet, a retired font, text in an SVG that isn't outlined, a mark that was redrawn or ends on a different shape than its file, words too faint to read, and a mark that falls apart at 16 px. Each report names the file, what was found and what was expected. It never fixes anything by itself.

What it goes by:

- **Files** are listed in `brand/set.json`, which the kit reads too. A link to a file that's gone counts as missing
- **Colours** may be a tone, the mix of a duet's two tones, or a tone mixed with light or with the ground, the way film is. Leraniode's own duet may be beside a product's when the file names Leraniode. In a picture without text, such as a PNG, it goes by the hue
- **Fonts** are the ones in `brand/type.json`. Any other is out, so nobody has to keep a list of retired ones
- **Marks** are drawn, and set beside the one in `brand/`. Edges a hair to the side are let go
- **Words** are measured on a web page as it looks, against what is behind them. Words drawn as outlines or inside a PNG can't be found, so nobody checks those
- **Limits** are in `brand/limits.json`

It runs on every metabox pull request, from `.github/workflows/check.yml` here.

## 5. What belongs where

| Place | Owns | Underlight |
|---|---|---|
| Glitter | How each tone is made | reads it, through `tools/colour` |
| Underlight | The facts, and the code that draws them | |
| metabox | The finished files READMEs and pages link to | fills it with `kit`, tests it with `check` |
| The brand book | What is decided, and why | follows it |
| The site | What Leraniode says | gives it its look |
| Alolyte, when it exists | Composing motion | gives it the brand, and shows what it makes |

Marks are the one move here. Until now their true files were in metabox. Now they are true here, and metabox gets copies made by `kit`. Paths in metabox stay the same, so no README breaks.

## 6. How it's built

- **TypeScript**, one package, no framework
- **Node 22.18 or newer.** It runs TypeScript as it is, so tools and tests need no build. Only the code sent to a browser is bundled, with esbuild
- **Python only in `tools/shape`,** where a new mark is worked out. Its results are saved in `brand/`, so nobody needs Python to use Underlight
- **Go only in `tools/colour`,** because that is what Glitter is written in
- Commands are npm scripts. No Makefile, no shell scripts

**Why one package.** Three ways were weighed:

| | Good | Bad |
|---|---|---|
| **One package, folders with a direction** | One version, one place to look. A test stops an import that goes the wrong way | A page has to import only what it uses |
| Several packages | Each part can be used alone | Versions to keep in step, and only we use them |
| Plain JavaScript, no build | What runs is what you read | No types, and the pieces have grown past the size where that is comfortable |

## 7. What it holds itself to

| | |
|---|---|
| Weight | Under 100 KB, compressed, for a page with the swash and one product. Fonts are extra |
| Rest | No frames drawn when nothing moves |
| Slow machines | The film is drawn smaller while it moves, never slower. At rest it is always sharp |
| Less motion | Everything is there, finished and still |
| No WebGL | Flat shapes instead of folds, and every word stays |
| Keyboard | Every control, in an order that makes sense |
| Reading | Text at 4.5 to 1 or better. Words never sit on a moving fold |
| Browsers | Current Firefox, Chrome and Safari, on a phone and a desktop |

## 8. How we know it works

- **Pictures.** Each piece is drawn at fixed numbers and compared with a saved picture. A change that moves something shows as a picture you can look at
- **Truth.** A finished mark drawn from strips must match `mark.svg` to within 1%. All ten are within 0.75%, as film and as flat shapes
- **The set.** The kit makes Leritos's set again, and it must match the one in metabox
- **Rest.** A test counts the frames drawn on a still page. The answer has to be 0
- **Care.** Less motion, no WebGL, keyboard only, and contrast, on every page

## 9. Words

New words: **sign** (what people already type, where a product starts), **strip** (a line of film with two edges), **film**, **fold**, **recipe**.

Kept from 0.5: scene, prelude, endcap, crown, rail, duet.

Gone: plate, under, cut, exhibit, corner flow and the halftone field. The swash and film took their place. Layers mode became See inside.

## 10. Not in it

- Full films. A clip of one move is as far as the kit goes
- A gallery of buttons and forms. A piece is added when a real page needs it
- Light mode
- Accounts, analytics, content

## 11. Known gaps

- Glitter's newest release doesn't have the nine duets yet, so `tools/colour` is pinned to a commit. Glitter also still calls Paragon pink first
- Glitter's OKLCH text isn't quite the colour of its hex for some tones. We go by the hex
- None of the three fonts has a `♯`. A page that names notes has to draw it or write "sharp"
- Underlight has no mark. Its sign is `_`
- Which instruments play Leraniode's sounds is still being chosen, so `brand/sound.json` has the notes and no recordings

## 12. Decided on December 29, 2026

1. Marks are true here, and metabox gets copies. Its paths stay the same.
2. The page comes first, then the kit. The [plan](PLAN.md) says why.
3. The code is TypeScript, in one package. Python only shapes new marks.
4. The code is MIT. Marks and pictures keep metabox's licence. [LICENSES.md](../LICENSES.md) has the whole list.

How a site is made from all this is in [SITES.md](SITES.md).
