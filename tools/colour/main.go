// Command colour writes brand/colour.json from Glitter, so no colour in
// Underlight is typed by hand.
//
//	go run . > ../../brand/colour.json
//
// The file follows the Design Tokens format, 2025.10.
package main

import (
	"encoding/json"
	"fmt"
	"math"
	"runtime/debug"
	"strings"

	"github.com/leraniode/glitter/duets"
	"github.com/leraniode/glitter/palettes"
	"github.com/leraniode/wondertone/tone"
)

type value struct {
	ColorSpace string     `json:"colorSpace"`
	Components [3]float64 `json:"components"`
	Hex        string     `json:"hex"`
}

type recipe struct {
	Light    float64 `json:"light"`
	Vibrancy float64 `json:"vibrancy"`
	Hue      float64 `json:"hue"`
	Energy   float64 `json:"energy"`
}

type token struct {
	Type        string            `json:"$type"`
	Value       any               `json:"$value"`
	Description string            `json:"$description,omitempty"`
	Extensions  map[string]recipe `json:"$extensions,omitempty"`
}

type stop struct {
	Color    string `json:"color"`
	Position int    `json:"position"`
}

// oklch works the numbers out from the hex. Glitter's own OKLCH text describes
// the tone before it is fitted to what a screen can show, so for some tones it
// isn't quite the colour of the hex. The hex is the one everybody sees.
func oklch(hex string) [3]float64 {
	var n [3]int
	if _, err := fmt.Sscanf(hex, "#%02x%02x%02x", &n[0], &n[1], &n[2]); err != nil {
		panic(fmt.Sprintf("not a colour: %q", hex))
	}
	var v [3]float64
	for i, c := range n {
		f := float64(c) / 255
		if f <= 0.04045 {
			v[i] = f / 12.92
		} else {
			v[i] = math.Pow((f+0.055)/1.055, 2.4)
		}
	}
	l := math.Cbrt(0.4122214708*v[0] + 0.5363325363*v[1] + 0.0514459929*v[2])
	m := math.Cbrt(0.2119034982*v[0] + 0.6806995451*v[1] + 0.1073969566*v[2])
	s := math.Cbrt(0.0883024619*v[0] + 0.2817188376*v[1] + 0.6299787005*v[2])
	light := 0.2104542553*l + 0.7936177850*m - 0.0040720468*s
	x := 1.9779984951*l - 2.4285922050*m + 0.4505937099*s
	y := 0.0259040371*l + 0.7827717662*m - 0.8086757660*s
	chroma, hue := math.Hypot(x, y), math.Atan2(y, x)*180/math.Pi
	if hue < 0 {
		hue += 360
	}
	if chroma < 0.0005 {
		chroma, hue = 0, 0
	}
	round := func(f, by float64) float64 { return math.Round(f*by) / by }
	return [3]float64{round(light, 1e4), round(chroma, 1e4), round(hue, 10)}
}

func colour(t tone.Tone, about string) token {
	return token{
		Type:        "color",
		Value:       value{"oklch", oklch(t.Hex()), t.Hex()},
		Description: about,
		Extensions:  map[string]recipe{"org.leraniode.wondertone": {t.Light(), t.Vibrancy(), t.Hue(), t.Energy()}},
	}
}

// group keeps its tokens in the order they were added.
type group struct {
	names  []string
	tokens map[string]any
}

func (g *group) add(name string, v any) {
	if g.tokens == nil {
		g.tokens = map[string]any{}
	}
	g.names = append(g.names, name)
	g.tokens[name] = v
}

func (g group) MarshalJSON() ([]byte, error) {
	var b strings.Builder
	b.WriteByte('{')
	for i, n := range g.names {
		if i > 0 {
			b.WriteByte(',')
		}
		k, _ := json.Marshal(n)
		v, err := json.Marshal(g.tokens[n])
		if err != nil {
			return nil, err
		}
		b.Write(k)
		b.WriteByte(':')
		b.Write(v)
	}
	b.WriteByte('}')
	return []byte(b.String()), nil
}

func main() {
	short := func(t tone.Tone) string { n := t.Name(); return n[strings.LastIndex(n, ".")+1:] }

	tones, seen := group{}, map[string]bool{}
	arc := append(palettes.Spectrum.All(), palettes.ProductTones...)
	for _, t := range arc {
		if n := short(t); !seen[n] {
			seen[n] = true
			tones.add(n, colour(t, ""))
		}
	}

	pairs := group{}
	for _, d := range duets.All() {
		first, second := short(d.Lead()), short(d.Trail())
		// Glitter still names Paragon pink first. Decided: violet, then pink.
		if d.Name() == "paragon" {
			first, second = "violet", "pink"
		}
		pairs.add(d.Name(), token{Type: "gradient", Value: []stop{{"{tone." + first + "}", 0}, {"{tone." + second + "}", 1}}})
	}

	// For what takes no duet, such as leraniode/x.
	pairs.add("neutral", token{Type: "gradient", Value: []stop{{"{neutral.primary}", 0}, {"{neutral.secondary}", 1}}})

	neutrals := group{}
	use := map[string]string{
		"page": "The ground, everywhere", "panel": "One step up", "surface": "Raised areas",
		"border": "Lines, not text", "muted": "Large labels only", "secondary": "Captions, descriptions", "primary": "Text",
	}
	for _, t := range palettes.Leraniode.All() {
		if about, ok := use[short(t)]; ok {
			neutrals.add(short(t), colour(t, about))
			delete(use, short(t))
		}
	}
	if len(use) > 0 {
		panic(fmt.Sprintf("Glitter has no tone for: %v", use))
	}

	version := ""
	if info, ok := debug.ReadBuildInfo(); ok {
		for _, m := range info.Deps {
			if m.Path == "github.com/leraniode/glitter" {
				version = m.Version
			}
		}
	}
	out := group{}
	out.add("$description", "Made by tools/colour from github.com/leraniode/glitter "+version+". Don't edit by hand. A duet runs from top left to bottom right.")
	out.add("tone", tones)
	out.add("duet", pairs)
	out.add("neutral", neutrals)
	b, err := json.MarshalIndent(out, "", "  ")
	if err != nil {
		panic(err)
	}
	fmt.Println(string(b))
}
