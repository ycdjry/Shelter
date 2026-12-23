#!/usr/bin/env python3
"""Air: the far part of the picture (top quarter, minus the top 8 % where the HUD sits) should be soft and
take the sky's colour; the near part (bottom quarter) is where the contrast lives. Cliff edges and the
horizon make the top hard in many good pictures too, so compare: with the last build (a change must not
make the top harder or wash it out) and with stills of the official levels you study.

    python3 aircheck.py shot1.jpg shot2.jpg ...                       numbers for each still
    python3 aircheck.py --before old/r7_ --after new/r8_ --beats 12,80  the same beats, before and after

Numbers: contrast = std of grey (0-255) in the top and bottom quarter; top mean = mean grey of the top.
"""
import argparse

import numpy as np
from PIL import Image


def measure(f):
    a = np.asarray(Image.open(f).convert('L'), dtype=np.float32)
    h = a.shape[0]
    top, bot = a[int(h * 0.08):h // 4], a[3 * h // 4:]
    return top.std(), bot.std(), top.mean()


ap = argparse.ArgumentParser()
ap.add_argument('files', nargs='*')
ap.add_argument('--before')
ap.add_argument('--after')
ap.add_argument('--beats')
ap.add_argument('--ext', default='jpg')
a = ap.parse_args()
if a.before and a.after and a.beats:
    print(f'{"beat":>7}   before: top/bottom, top mean   after: top/bottom, top mean')
    for b in a.beats.split(','):
        t0, b0, m0 = measure(f'{a.before}{b}.{a.ext}')
        t1, b1, m1 = measure(f'{a.after}{b}.{a.ext}')
        word = []
        if t1 > t0 * 1.1 + 1:
            word.append('the far part got harder')
        if m1 > 215 and t1 < 18:
            word.append('washed out')
        print(f'{b:>7}   {t0:6.1f}/{b0:6.1f}, {m0:6.1f}       {t1:6.1f}/{b1:6.1f}, {m1:6.1f}   {"; ".join(word) or "ok"}')
else:
    print(f'{"file":40} top/bottom contrast  top mean')
    for f in a.files:
        t, b, m = measure(f)
        word = 'washed out' if m > 215 and t < 18 else ''
        print(f'{f[-40:]:40} {t:6.1f} / {b:6.1f}     {m:6.1f}  {word}')
