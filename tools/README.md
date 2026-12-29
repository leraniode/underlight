# Tools

Run by hand, when something in `brand/` has to be made again.

## colour

Takes the tones and duets out of [Glitter](https://github.com/leraniode/glitter) and writes `brand/colour.json`. Glitter's newest release doesn't have all nine duets yet, so it's pinned to a commit.

```sh
cd tools/colour
GOPRIVATE='github.com/leraniode/*' go run . > ../../brand/colour.json
```

## shape

Not here yet. It turns a drawn mark into strips of film. Today that is [`draft/make`](../draft/make).
