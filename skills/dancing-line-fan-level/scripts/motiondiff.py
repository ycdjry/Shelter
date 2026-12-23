#!/usr/bin/env python3
"""How much of the picture changed between two stills (taken 0.8 s apart with the beat held: motion.cjs).

    python3 motiondiff.py a.png b.png [threshold]

A pixel counts as changed when its grey level moved by more than the threshold (default 8 of 255).
Measured on our level: a windy meadow about 8 %, a rocky canyon about 0.2 %. Near 0, nothing moves between taps:
look for what should (wind, light, water).
Don't raise the number with things that twitch: a quiet wind beats a busy jiggle.
"""
import sys

import numpy as np
from PIL import Image

a = np.asarray(Image.open(sys.argv[1]).convert('L'), dtype=np.int16)
b = np.asarray(Image.open(sys.argv[2]).convert('L'), dtype=np.int16)
thr = int(sys.argv[3]) if len(sys.argv) > 3 else 8
d = np.abs(a - b)
h = a.shape[0]
print(f'changed {100 * (d > thr).mean():.2f}% (top half {100 * (d[:h // 2] > thr).mean():.2f}%, '
      f'bottom half {100 * (d[h // 2:] > thr).mean():.2f}%), mean change {d.mean():.2f}')
