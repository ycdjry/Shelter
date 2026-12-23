#!/usr/bin/env python3
"""Frames from the source video at bars or beats, labelled with bar, beat and second, plus a contact sheet.
Picture only: the frames are taken with -an, nothing is ever played. Keep the output in a private study
folder (in .gitignore): source frames never go into the repo, the game or a page you share.

    python3 filmframes.py picture_only.mp4 --offset 12.5 --bpm 100 --bars 1-32 --out study/film/
    python3 filmframes.py picture_only.mp4 --offset 12.5 --bpm 100 --beats 30,31.5,32 --out study/cut9/
    options: --bpb 4  --beat-in-bar 0 (which beat of each bar)  --cols 6  --width 320  --no-sheet

Seconds = offset + beat * 60 / bpm; bar n starts at beat (n - 1) * bpb.
"""
import argparse
import os
import subprocess
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _font import font  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('video')
ap.add_argument('--offset', type=float, required=True, help='seconds of bar 1 beat 1 in the video')
ap.add_argument('--bpm', type=float, required=True)
ap.add_argument('--bpb', type=int, default=4)
ap.add_argument('--bars')
ap.add_argument('--beats')
ap.add_argument('--beat-in-bar', type=float, default=0)
ap.add_argument('--out', required=True)
ap.add_argument('--cols', type=int, default=6)
ap.add_argument('--width', type=int, default=320)
ap.add_argument('--no-sheet', action='store_true')
a = ap.parse_args()
spb = 60 / a.bpm
if a.bars:
    lo, hi = (int(x) for x in a.bars.split('-')) if '-' in a.bars else (int(a.bars), int(a.bars))
    beats = [(n - 1) * a.bpb + a.beat_in_bar for n in range(lo, hi + 1)]
elif a.beats:
    beats = [float(x) for x in a.beats.split(',')]
else:
    sys.exit('give --bars or --beats')
dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', a.video],
                           capture_output=True, text=True).stdout.strip() or 1e9)
os.makedirs(a.out, exist_ok=True)
shots = []
for b in beats:
    t = a.offset + b * spb
    if t < 0 or t >= dur:
        print(f'beat {b}: {t:.2f} s is outside the video, skipped')
        continue
    bar, inbar = int(b // a.bpb) + 1, b % a.bpb + 1
    f = os.path.join(a.out, f'bar{bar:03d}_{inbar:g}_t{t:07.2f}.jpg')
    subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-ss', f'{t:.3f}', '-i', a.video, '-frames:v', '1', '-an',
                    '-q:v', '3', '-y', f], check=True)
    shots.append((f, f'第 {bar} 小节第 {inbar:g} 拍 · {t:.2f} s'))
    print(f)
if shots and not a.no_sheet:
    ims = [Image.open(f).convert('RGB') for f, _ in shots]
    h = round(ims[0].height * a.width / ims[0].width)
    rows = (len(ims) + a.cols - 1) // a.cols
    S = Image.new('RGB', (a.cols * a.width, rows * (h + 24)), (20, 20, 24))
    d, F = ImageDraw.Draw(S), font(15)
    for i, (im, (_, lab)) in enumerate(zip(ims, shots)):
        x, y = (i % a.cols) * a.width, (i // a.cols) * (h + 24)
        S.paste(im.resize((a.width, h), Image.LANCZOS), (x, y + 24))
        d.text((x + 5, y + 3), lab, fill=(255, 236, 160), font=F)
    S.save(os.path.join(a.out, 'sheet.jpg'), quality=86)
    print(os.path.join(a.out, 'sheet.jpg'), S.size)
