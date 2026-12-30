# Underlight: the plan

From what we have to a first release, in seven steps. The [design](DESIGN.md) says what each part is.

**One step is one branch and one pull request.** It ends with something you can open. Nothing from the next step is started inside it.

**Why the page comes before the kit:** every product already has its full set in metabox, so nothing is waiting for the kit. The site is waiting for the page.

`draft/` holds the code from the prototype. It works and it isn't tidy. Each step moves a piece of it into `src/` with types and tests, and deletes that piece from `draft/`. When `draft/` is empty, we're out of the prototype.

## 1. Ground

The project itself, and the facts with types.

- [ ] `package.json`, `tsconfig.json`, and checks that run on every pull request
- [ ] `src/brand`: load the facts, with types. A wrong or missing value fails with the file and the name
- [ ] Write the CSS variables from `brand/`, in place of the ones typed in `draft/underlight.css`
- [ ] A test that stops imports going the wrong way between parts
- [ ] A test that `brand/colour.json` is what `tools/colour` makes

**Done when** changing one value in `brand/` changes the CSS, and a made-up duet name is refused.

## 2. Draw

The drawing pieces, each a function of one number.

- [ ] Film, from `draft/film.js`, with the ways each sign is made, from `draft/ways.js`
- [ ] Grains, from `draft/grain.js`: words that become other words
- [ ] Swash, from `draft/swash.js`. The mark is `brand/leraniode/sheet.json`: two whole sheets, never cut in halves
- [ ] Letters, from `draft/look.js` and `draft/sora.json`
- [ ] Marks as flat shapes, for SVG
- [ ] Picture tests at 0, 0.25, 0.5, 0.75 and 1, for every product
- [ ] The truth test: a mark drawn from strips against its `mark.svg`

**Done when** one page shows all ten products at any number you drag to, and the pictures are the same twice.

## 3. Page

- [ ] The clock, from `draft/stage.js`: draws what's on the screen, stops when still
- [ ] Scene, prelude, endcap, crown and rail, from `draft/underlight.css` and `draft/backdrop.js`
- [ ] The six moves. Unfold, Look inside, Arrive and Become work in the prototype. Say and Dance only exist in the films
- [ ] See inside, on everything
- [ ] `data-product` on a page: one word gives it that product's duet, name, mark, tab icon and link preview. See [SITES.md](SITES.md)
- [ ] Less motion, no WebGL, keyboard, contrast

**Done when** a new page takes only HTML, and draws 0 frames when you stop scrolling.

## 4. Underlight's own page

- [ ] `pages/underlight`: how Leraniode looks, moves, sounds and appears, with every part running
- [ ] The sliders for the film. What they set is saved as a change to `brand/`
- [ ] Open it on a real phone and a real old laptop, not only in tests

**Done when** the page opens from a link and does everything the prototype's does.

**Release v0.6.0 here.** The site can start.

## 5. Kit

- [ ] Recipes and templates, opened and photographed at exact size
- [ ] Remake Leritos's set, and compare it with the one in metabox
- [ ] Then the other nine
- [ ] Run it from GitHub, so it needs no strong laptop: choose a product, get a pull request on metabox

**Done when** changing Leritos's line in `product.json` and running one command gives a correct new README header. **Release v0.7.0.**

## 6. Check

- [ ] The rules in the design, each with a file that breaks it as its test
- [ ] Run it on metabox by hand, and fix what it finds
- [ ] Run it on every metabox pull request

**Done when** a pull request with a wrong colour in it fails, and says which file, which colour and which duet. **Release v0.8.0.**

## 7. More to make

Only once something real needs it: posts, release covers, clips of a move, sound, `tools/shape` tidied for the next new mark.
