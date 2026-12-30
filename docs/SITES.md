# Building a site on Underlight

Every Leraniode site is Underlight, plus what that site has to say. This is how the two fit. Dressing a page and installing Underlight work today. No site is built on it yet.

## Who brings what

| Underlight brings | The site brings |
|---|---|
| Colours, type, spacing, dark ground | Its words |
| The film, the swash, the marks | Which product it's about |
| The crown at the top, the rail on the right, scenes | Its pages, and their order |
| The six moves, and See inside | The tool itself, running, with real output |
| Less motion, keyboard, contrast, slow laptops | |
| The tab icon and link preview | |

A site never brings its own colour, font or move. If it needs one, it's added here first, and every site gets it.

## One word dresses a page

```html
<html data-product="wondertone">
```

That gives the page Wondertone's duet, name, mark, tab icon and link preview, all from `brand/products/wondertone`. The crown shows the product's name, with a way back to Leraniode. Without the word, the page is Leraniode's own, in Paragon.

So a new product's site starts with a folder in `brand/products`, one word and an empty page. It already looks right.

A product's preview is its README header from metabox, until metabox has the link previews the kit makes.

## Words a page can use

A page is plain HTML with a `<main>`. These are the only extra words:

| Write | Get |
|---|---|
| `<nav>` first in `<body>` | The site's pages, in the crown. On a phone they open over the whole screen |
| `class="scene"` with `data-title` | A scene, named in the crown and on the rail |
| `class="scene prelude" data-move="unfold"` | The first scene, with the film behind it |
| `<footer class="scene endcap" data-move="unfold">` | The ending: the film folds back into the mark |
| `<canvas data-film="onix">` | A product's mark in film |
| ...with `data-move="arrive"`, `"become"` or both | Its sign is made, or turns into its mark. Inside a `<button>`, pressing turns it back |
| `<canvas data-move="dance">` | Leraniode's two ribbons. Not on a product's page |
| `<h2 data-move="look">` | The heading's outline first, then its ink |
| `<div data-move="say">` with two lines or more | Lines that take each other's place as you scroll |
| `class="note"` | A line that only shows in See inside |
| `<canvas data-film="strip" data-duet="ember">` | One straight strip of film in a duet |
| `data-duet="ember"` | Another duet for one part of a page |

`pages/scenes` and `pages/underlight` use every one of them except the last.

## When a page needs more than words

Two files may lie beside the pages, and neither is copied to the site:

| File | What it's for |
|---|---|
| `facts.ts` | Things the page says that are written in `brand/`. It exports `facts`, a list of functions that take the brand and answer with HTML. `<!-- facts: name -->` in a page is where one goes |
| `main.ts` | A script of its own, for every page in the folder. It calls `start()` from `underlight/page` first, and gets the film, the headings and the opening back, to play them |

[`pages/underlight`](../pages/underlight) has both. Everything else in the folder is copied as it is.

## Two kinds of site

**Leraniode's own**, at `leraniode.org`: what we make, releases, journal, press, about, and Underlight's page. Every product has a page here, from the day it has a mark.

**A product's**, at `name.leraniode.org`: for people who are going to use it.

| Page | What's on it |
|---|---|
| Home | What it does, and the tool running on the page |
| Docs | Written in the product's own repo, next to its code |
| Releases | From its changelog |
| Where it stops | What it gets wrong, and what it isn't for |

**A product gets its own address when somebody can use it,** which means a first release and docs. Until then its page on `leraniode.org` is enough, and later that page points to the new address.

## Where sites live

One repo holds them all, with a folder for each address:

```
site/
  leraniode/      leraniode.org
  wondertone/     wondertone.leraniode.org
  imnetia/        imnetia.leraniode.org
  shared/         what two sites both need, until Underlight takes it
```

One change to Underlight then reaches every site in one pull request, and they can't drift apart. A site leaves for its own repo only when it has become an app of its own.

## Getting Underlight

```sh
npm install github:leraniode/underlight#v0.6.0
```

```sh
npx underlight page pages dist
```

That dresses every page in `pages` and writes the finished site to `dist`.

A site picks a version and stays on it until it moves on purpose. Underlight follows its version numbers: before 1.0, a new middle number may change how a page is written, and the changelog says how.

Files are copied into the site when it's built, so no page loads anything from somebody else's server.
