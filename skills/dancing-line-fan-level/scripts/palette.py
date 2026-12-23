#!/usr/bin/env python3
"""The main colours of each still (k-means), as hex with their share, plus a strip image to compare
scenes with the source's colours.

    python3 palette.py strip.png shot1.jpg shot2.jpg ... [--k 6]
"""
import argparse
import os

import numpy as np
from PIL import Image, ImageDraw

from _font import font

ap = argparse.ArgumentParser()
ap.add_argument('out')
ap.add_argument('files', nargs='+')
ap.add_argument('--k', type=int, default=6)
a = ap.parse_args()


def kmeans(px, k, it=12):
    rng = np.random.default_rng(7)
    c = px[rng.choice(len(px), 1)]
    for _ in range(1, k):            # k-means++ start
        d = ((px[:, None, :] - c[None]) ** 2).sum(-1).min(1)
        c = np.vstack([c, px[rng.choice(len(px), 1, p=d / d.sum())]])
    for _ in range(it):
        lab = ((px[:, None, :] - c[None]) ** 2).sum(-1).argmin(1)
        c = np.array([px[lab == i].mean(0) if (lab == i).any() else c[i] for i in range(k)])
    return c, np.bincount(lab, minlength=k) / len(px)


W, RH = 720, 54
S = Image.new('RGB', (W, RH * len(a.files)), (255, 255, 255))
d, F = ImageDraw.Draw(S), font(14)
for row, f in enumerate(a.files):
    im = Image.open(f).convert('RGB')
    im.thumbnail((128, 128))
    px = np.asarray(im, dtype=np.float32).reshape(-1, 3)
    c, share = kmeans(px, a.k)
    order = np.argsort(-share)
    x = 160
    d.text((6, row * RH + 18), os.path.basename(f)[:22], fill=(40, 40, 40), font=F)
    out = []
    for i in order:
        w = max(1, round(share[i] * (W - 160)))
        col = tuple(int(v) for v in c[i])
        d.rectangle([x, row * RH + 4, x + w, row * RH + RH - 4], fill=col)
        x += w
        out.append(f'#{col[0]:02x}{col[1]:02x}{col[2]:02x} {share[i] * 100:.0f}%')
    print(f'{os.path.basename(f)}: ' + ', '.join(out))
S.save(a.out)
print(a.out)
