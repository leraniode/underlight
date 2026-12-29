# Building a site on Underlight

Every Leraniode site is Underlight, plus what that site has to say. This is how the two fit. Nothing here is built yet: the [plan](PLAN.md) gets there at step 4.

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

A site picks a version and stays on it until it moves on purpose. Underlight follows its version numbers: before 1.0, a new middle number may change how a page is written, and the changelog says how.

Files are copied into the site when it's built, so no page loads anything from somebody else's server.
