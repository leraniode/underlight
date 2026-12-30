"""The outlines behind "look inside": Sora at 600, with its curves as a type designer draws them. python3 sora.py <Sora.ttf> writes sora.json, which is kept as brand/fonts/outlines/Sora-600.json"""
import json, string, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.qu2cuPen import Qu2CuPen
font = TTFont(sys.argv[1])
if 'fvar' in font: font = instantiateVariableFont(font, {'wght': 600})
shapes, names, glyphs, wide = font.getGlyphSet(), font.getBestCmap(), {}, {' ': font['hmtx']['space'][0]}
for ch in string.ascii_letters + string.digits + '.,?!:;/@{}|+=#\'"()&-%’“”':
    if ord(ch) not in names: continue
    pen = DecomposingRecordingPen(shapes); shapes[names[ord(ch)]].draw(Qu2CuPen(pen, max_err=1.2, all_cubic=True)); contours, now = [], None
    for op, a in pen.value:   # a line is [x, y], a curve is [arm, arm, end]
        if op == 'moveTo': now = [[*a[0]]]
        elif op == 'lineTo': now.append([*a[0]])
        elif op == 'curveTo': now.append([v for p in a for v in p])
        elif op == 'closePath': contours.append([[round(v) for v in s] for s in now])
    glyphs[ch] = contours; wide[ch] = font['hmtx'][names[ord(ch)]][0]
json.dump({'em': font['head'].unitsPerEm, 'up': font['hhea'].ascent, 'down': -font['hhea'].descent, 'wide': wide, 'glyphs': glyphs}, open('sora.json', 'w'), separators=(',', ':'), ensure_ascii=False)
