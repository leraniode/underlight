<p align="left">
    <a href="https://github.com/leraniode/underlight">
        <img src="https://raw.githubusercontent.com/leraniode/metabox/main/readme/underlight-header-3200x1280.png" width="1024" alt="Underlight, by Leraniode. How Leraniode looks, moves, sounds and appears." />
    </a>
</p>

# Underlight

Leraniode's brand: how it looks, moves, sounds and appears.

A brand book says what is right. Underlight is where it runs. The colour in a page, the fold in a film and the picture on top of a README all come from here, so they can't disagree.

> [!NOTE]
> The facts are here: colours, type, motion, notes, fonts, marks and every product. The code that reads them is in `src/brand`, the code that draws is in `src/draw`, `src/page` turns plain HTML into a finished page, `src/kit` makes a product's pictures, and `src/check` says what's wrong with one.

| | |
|---|---|
| [`brand/`](brand) | The facts, as plain files. Start here |
| [`docs/DESIGN.md`](docs/DESIGN.md) | What Underlight is and how it's put together |
| [`docs/SITES.md`](docs/SITES.md) | How a site is built on it |
| [`docs/PLAN.md`](docs/PLAN.md) | The steps to a first release |
| [`pages/`](pages) | Underlight's own page, and the ones the tests look at |
| [`src/`](src) | The code. It reads the facts, writes them as CSS, draws, dresses pages, makes pictures and checks them |
| [`draft/`](draft) | What is left of the prototype: the scripts that shape a new mark |
| [`tools/`](tools) | Run by hand, when a colour or a mark changes |

To work on it, you need Node 22.18 or newer, and Go for one of the tests.

```sh
npm install
npm test
npm run css
npm run draw
npm run pages
npm run make -- leritos --to dist/leritos
npm run check -- dist
```

`npm run draw` makes `dist/draw.html`, a page with every drawing on it and one number to drag. `npm run pages` makes `dist/underlight/index.html`, which is Underlight's own page, and two smaller ones in `dist/scenes`. `npm run make` makes a product's logos, lockups, README header and link preview. `npm run check` says what's wrong with a folder of files, such as metabox. The tests compare each drawing with a picture in `tests/pictures`. When a drawing should change, run `npm run pictures` and look at each picture before you commit it.

Finished pictures and logos are in [metabox](https://github.com/leraniode/metabox).

It makes Leraniode's things, so it isn't a kit for other websites. The code is open so you can see how it's done.

## License

The code is [MIT](LICENSE). Marks, pictures and fonts have their own licences, and [LICENSES.md](LICENSES.md) says which.

---

[![part of leraniode](https://raw.githubusercontent.com/leraniode/metabox/main/badges/part-of-leraniode.svg)](https://github.com/leraniode)

<p align="center">
    <br/>
    <a href="https://github.com/leraniode">
        <img src="https://raw.githubusercontent.com/leraniode/metabox/main/readme/leraniode-footer-3200x560.png" width="1024" alt="Leraniode, deliberate edge of software" />
    </a>
</p>
