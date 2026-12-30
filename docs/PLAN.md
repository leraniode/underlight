# Underlight: the plan

From what we have to a first release, in seven steps. The [design](DESIGN.md) says what each part is.

**One step is one branch and one pull request.** It ends with something you can open. Nothing from the next step is started inside it.

**Why the page comes before the kit:** every product already has its full set in metabox, so nothing is waiting for the kit. The site is waiting for the page.

`draft/` holds the code from the prototype. It works and it isn't tidy. Each step moves a piece of it into `src/` with types and tests, and deletes that piece from `draft/`. When `draft/` is empty, we're out of the prototype.

## 1. Ground

The project itself, and the facts with types.

- [x] `package.json`, `tsconfig.json`, and checks that run on every pull request
- [x] `src/brand`: load the facts, with types. A wrong or missing value fails with the file and the name
- [x] Write the CSS variables from `brand/`, in place of the ones typed in `draft/underlight.css`
- [x] A test that stops imports going the wrong way between parts
- [x] A test that `brand/colour.json` is what `tools/colour` makes

**Done when** changing one value in `brand/` changes the CSS, and a made-up duet name is refused.

## 2. Draw

The drawing pieces, each a function of one number.

- [x] Film, and the ways each sign is made
- [x] Grains: words that become other words
- [x] Swash. The mark is `brand/leraniode/sheet.json`: two whole sheets, never cut in halves
- [x] Letters, from outline to filled
- [x] Marks as flat shapes, for SVG
- [x] Picture tests at 0, 0.25, 0.5, 0.75 and 1, for every product
- [x] The truth test: a mark drawn from strips against its `mark.svg`

**Done when** one page shows all ten products at any number you drag to, and the pictures are the same twice.

## 3. Page

- [x] The clock: draws what's on the screen, stops when still
- [x] Scene, prelude, endcap, crown and rail
- [x] The six moves
- [x] See inside, on everything
- [x] `data-product` on a page: one word gives it that product's duet, name, mark, tab icon and link preview. See [SITES.md](SITES.md)
- [x] Less motion, no WebGL, keyboard, contrast

**Done when** a new page takes only HTML, and draws 0 frames when you stop scrolling.

## 4. Underlight's own page

- [x] `pages/underlight`: how Leraniode looks, moves, sounds and appears, with every part running
- [x] The sliders for the film. What they set is saved as a change to `brand/`
- [ ] Open it on a real phone and a real old laptop, not only in tests

**Done when** the page opens from a link and does everything the prototype's does.

**Release v0.6.0 here.** The site can start.

## 5. Kit

- [x] Recipes and templates, opened and photographed at exact size
- [x] Remake Leritos's set, and compare it with the one in metabox
- [x] Then the other nine
- [ ] Run it from GitHub, so it needs no strong laptop: choose a product, get a pull request on metabox. Written, and ticked once it has run: it needs the `METABOX_TOKEN` secret

**Done when** changing Leritos's line in `product.json` and running one command gives a correct new README header. **Release v0.7.0.**

## 6. Check

- [x] The rules in the design, each with a file that breaks it as its test
- [ ] Run it on metabox by hand, and fix what it finds. It has run and found 11 things. Ticked once the fixes are merged there
- [ ] Run it on every metabox pull request. The workflow is written, and ticked once metabox calls it

**Done when** a pull request with a wrong colour in it fails, and says which file, which colour and which duet. **Release v0.8.0.**

## 7. More to make

Only once something real needs it: posts, clips of a move, sound, `tools/shape` tidied for the next new mark.
