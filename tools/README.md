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

## make.ts

Makes a product's pictures and SVG files, in the places metabox keeps them. It writes only what is different. The link preview goes in `social/github`, beside the product's folder.

```sh
npm run make -- leritos --to ../metabox/leritos
npm run make -- wondertone --recipe release --version v0.7 --line "What changed." --to ../metabox/wondertone
```

It runs from GitHub too: Actions, **Make a set**, choose a product, and it opens a pull request on metabox. That needs a secret called `METABOX_TOKEN` in this repo: a fine-grained token for `leraniode/metabox` only, that may write contents and pull requests.

## check.ts

Says what's wrong with a folder of files, and changes nothing. [DESIGN.md](../docs/DESIGN.md#check) says what it goes by.

```sh
npm run check -- ../metabox
```

metabox runs it on every pull request with a workflow of its own:

```yaml
name: Check pictures
on: pull_request
permissions:
  contents: read
jobs:
  check:
    uses: leraniode/underlight/.github/workflows/check.yml@main
```

By hand: Actions, **Check pictures**, checks metabox as it is now.

## page.ts

Dresses a folder of plain HTML pages, and puts the styles, the script and the fonts beside them. [SITES.md](../docs/SITES.md) says how a page is written. `npm run pages` does it for `pages/scenes` and `pages/underlight`. A site that has installed Underlight runs the same thing as `npx underlight page`.

```sh
node tools/page.ts pages/scenes dist/scenes
```

## shape

Not here yet. It turns a drawn mark into strips of film. Today that is [`draft/make`](../draft/make).
