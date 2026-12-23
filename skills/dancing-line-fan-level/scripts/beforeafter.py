#!/usr/bin/env python3
"""Before and after, side by side, row by row: the same beats from the last build and this one.

    python3 beforeafter.py out.jpg before/r7_ after/r8_ "12:bedroom,80:canyon" [--width 560]
            [--left "before (round 7)"] [--right "after (round 8)"] [--ext jpg]

Each row reads <prefix><beat>.<ext> from both sides (stills.cjs writes them like that).
"""
import argparse

from PIL import Image, ImageDraw

from _font import font

ap = argparse.ArgumentParser()
ap.add_argument('out')
ap.add_argument('before')
ap.add_argument('after')
ap.add_argument('rows', help='"beat:label,beat:label"')
ap.add_argument('--width', type=int, default=560)
ap.add_argument('--left', default='改前')
ap.add_argument('--right', default='改后')
ap.add_argument('--ext', default='jpg')
a = ap.parse_args()
rows = [r.split(':', 1) if ':' in r else (r, '') for r in a.rows.split(',')]
pairs = []
for beat, label in rows:
    x = Image.open(f'{a.before}{beat}.{a.ext}').convert('RGB')
    y = Image.open(f'{a.after}{beat}.{a.ext}').convert('RGB')
    ch = round(x.height * a.width / x.width)
    pairs.append((beat, label, x.resize((a.width, ch), Image.LANCZOS), y.resize((a.width, round(y.height * a.width / y.width)), Image.LANCZOS)))
gap, head, lab = 10, 40, 30
ch = max(max(p[2].height, p[3].height) for p in pairs)
S = Image.new('RGB', (a.width * 2 + gap * 3, head + len(pairs) * (ch + lab + gap) + gap), (250, 248, 245))
d, F, f2 = ImageDraw.Draw(S), font(22), font(17)
d.text((gap, 8), a.left, fill=(90, 80, 80), font=F)
d.text((gap * 2 + a.width, 8), a.right, fill=(90, 80, 80), font=F)
y = head
for beat, label, p, q in pairs:
    d.text((gap, y + 5), f'{label}  beat {beat}'.strip(), fill=(60, 50, 60), font=f2)
    y += lab
    S.paste(p, (gap, y))
    S.paste(q, (gap * 2 + a.width, y))
    y += ch + gap
S.save(a.out, quality=86)
print(a.out, S.size)
