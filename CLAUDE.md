# Working on Underlight

Underlight is Leraniode's brand: how it looks, moves, sounds and appears. Read `docs/DESIGN.md` first, then the step you're on in `docs/PLAN.md`.

## How we work

- One step of the plan is one branch and one pull request. Don't start the next step inside it
- Never push to `main`. DominionDev merges
- Small commits, `feat:`, `fix:`, `docs:`, `test:`, `chore:`. Each one works on its own
- Write the test first. When a drawing changes, look at the picture yourself before saying it's right
- Tick the step's boxes in `docs/PLAN.md` in the same pull request
- If the design turns out wrong, change `docs/DESIGN.md` in the same pull request and say so in the first line of its description
- A line marked **(proposed)** in the design may still change. Ask before building something large on one
- He reads on a phone. Keep pull request descriptions short: what it does, what to look at, one picture

## This repo is public

Write nothing here that isn't already public: no unannounced products, no private plans, no notes from private repos. If you're not sure, leave it out and ask.

## The parts

`brand` → `draw` → `page` and `kit`. `brand` → `check`. An import only goes that way. `page` and `kit` never import each other.

- A colour, curve, size or name typed into code is a mistake. Read it from `brand/`
- A drawing takes one number from 0 to 1. It never reads the clock or the scroll
- Nothing draws when nothing changed

## Look

- Dark only. Ground is `#020202`
- Duets go from the top left to the bottom right, in the order written in `colour.json`. They are mixed on the way, not split
- Sora for headings, IBM Plex Sans for reading, Martian Mono for labels and code. Leraniode Word only for the word leraniode, always lowercase
- No boxes around things, no glow, no bounce
- Words never sit on a moving fold
- No sideways scrolling
- Phone and desktop are laid out separately
- A mark is never redrawn, stretched or recoloured. Use `brand/`

## Words

Plain and short. No hype, no exclamation marks, no emoji. Say what a thing does and where it stops. Don't claim something works if it isn't built.

## Tools

- Node 22.18 or newer, TypeScript, npm scripts. No Makefile and no shell scripts
- Ask before adding a dependency that ships to a page
- Python only for shaping marks, Go only for `tools/colour`
- Everything must run in Claude Code in the cloud. Never ask him to run something heavy on his laptop
