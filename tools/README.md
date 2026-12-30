# Tools

Run by hand, when something is made from `brand/`, or something in it has to be made again.

## colour

Takes the tones and duets out of [Glitter](https://github.com/leraniode/glitter) and writes `brand/colour.json`. Glitter's newest release doesn't have all nine duets yet, so it's pinned to a commit.

```sh
cd tools/colour
GOPRIVATE='github.com/leraniode/*' go run . > ../../brand/colour.json
```

## css.ts

Writes the facts in `brand/` as CSS variables, to `dist/brand.css`. That file isn't kept in git, so it can't fall behind.

```sh
npm run css
```

## draw.ts

Makes the page in `pages/draw`, with every drawing on it, as one file: `dist/draw.html`.

```sh
npm run draw
```

## page.ts

Dresses a folder of plain HTML pages, and puts the styles, the script and the fonts beside them. [SITES.md](../docs/SITES.md) says how a page is written. `npm run pages` does it for `pages/scenes` and `pages/underlight`. A site that has installed Underlight runs the same thing as `npx underlight page`.

```sh
node tools/page.ts pages/scenes dist/scenes
```

## shape

Not here yet. It turns a drawn mark into strips of film. Today that is [`draft/make`](../draft/make).
