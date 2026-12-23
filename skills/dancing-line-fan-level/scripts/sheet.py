#!/usr/bin/env python3
"""A contact sheet: many stills in a grid, each labelled (its file name, or --labels).

    python3 sheet.py out.jpg img1.jpg img2.jpg ... [--cols 4] [--width 480] [--labels "a,b,c"]

Put your stills next to the reference ones (the source, official levels) in one sheet and look at them
cell by cell. Sheets with source or official frames stay in your private study folder.
"""
import argparse
import os

from PIL import Image, ImageDraw

from _font import font

ap = argparse.ArgumentParser()
ap.add_argument('out')
ap.add_argument('files', nargs='+')
ap.add_argument('--cols', type=int, default=4)
ap.add_argument('--width', type=int, default=480)
ap.add_argument('--labels', default=None)
a = ap.parse_args()
labels = a.labels.split(',') if a.labels else [os.path.basename(f) for f in a.files]
ims = [Image.open(f).convert('RGB') for f in a.files]
h = max(round(im.height * a.width / im.width) for im in ims)
rows = (len(ims) + a.cols - 1) // a.cols
S = Image.new('RGB', (a.cols * a.width, rows * (h + 26)), (24, 22, 26))
d, F = ImageDraw.Draw(S), font(16)
for i, (im, lab) in enumerate(zip(ims, labels)):
    x, y = (i % a.cols) * a.width, (i // a.cols) * (h + 26)
    S.paste(im.resize((a.width, round(im.height * a.width / im.width)), Image.LANCZOS), (x, y + 26))
    d.text((x + 6, y + 4), lab, fill=(255, 236, 160), font=F)
S.save(a.out, quality=88)
print(a.out, S.size)
