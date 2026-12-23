#!/usr/bin/env python3
"""Where does the song change? A new place should come in on one of these beats.
  python3 phrases.py song.wav chart.json [--places 16,32,40] [--bars 1]
Reads the beats from chart.json (audio.bpm + offset_s, or audio.map [[beat, second], ...]). For each start of a bar the four bars
before it are set against the four after it: loudness, how bright the sound is, how thick the drums are. The list has the strongest
changes first; with --places each of your changes of place gets its rank, and the nearest better beat if there is one.
Needs numpy and ffmpeg. It hears no words: the ear has the last word."""
import argparse, json, subprocess, sys
import numpy as np
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('song'); p.add_argument('chart'); p.add_argument('--places', default=''); p.add_argument('--bars', type=int, default=1); a = p.parse_args()
C = json.load(open(a.chart, encoding='utf8')); A = C['audio']; bar = A.get('beats_per_bar', 4) * a.bars; SR = 22050; H = 512
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', a.song, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], stdout=subprocess.PIPE, check=True).stdout, np.float32)
M = A.get('map'); sec = (lambda b: float(np.interp(b, [m[0] for m in M], [m[1] for m in M]))) if M else (lambda b: (A.get('offset_s') or 0) + b * 60 / A['bpm'])
n = (len(x) - 2048) // H; w = np.hanning(2048).astype(np.float32); f = np.fft.rfftfreq(2048, 1 / SR); edges = [0, 120, 250, 500, 1000, 2000, 4000, 8000, 11025]; B = np.empty((n, 9), np.float32); last = None
for i in range(n):
    s = np.abs(np.fft.rfft(x[i * H:i * H + 2048] * w)); B[i, :8] = [np.log1p(20 * s[(f >= l) & (f < h)].mean()) for l, h in zip(edges, edges[1:])]; B[i, 8] = 0 if last is None else np.maximum(0, s - last).sum() / 400; last = s
B = (B - B.mean(0)) / (B.std(0) + 1e-6); at = lambda s: int(np.clip(s * SR / H, 0, n))
end = C.get('end_beat', 0); beats = [b for b in np.arange(0, end + 1, bar) if sec(b) < len(x) / SR]; R = []
for b in beats:
    q = []
    for k in (2, 4):                                     # two and four bars on either side: a short breath counts, a long change counts more
        u, v = B[at(sec(max(0, b - k * bar))):at(sec(b))], B[at(sec(b)):at(sec(min(end, b + k * bar)))]; q.append(np.linalg.norm(v.mean(0) - u.mean(0)) if len(u) > 8 and len(v) > 8 else 0)
    R.append(sum(q) / 2)
R = np.array(R); order = list(np.argsort(-R)); top = [i for i in order if all(R[i] >= R[j] for j in (i - 1, i + 1) if 0 <= j < len(R))]
print('strongest changes:'); [print(f'  beat {beats[i]:6g}   {int(sec(beats[i]) // 60)}:{sec(beats[i]) % 60:04.1f}   {R[i]:.2f}') for i in top[:12]]
good = [beats[i] for i in top[:max(6, len(beats) // 4)]]; bad = 0
for q in [float(v) for v in a.places.split(',') if v]:
    i = int(np.argmin([abs(b - q) for b in beats])); near = min(good, key=lambda b: abs(b - q)); ok = near == beats[i] and abs(q - beats[i]) < 0.6; bad += not ok
    print(f'place at beat {q:g}: rank {order.index(i) + 1} of {len(beats)}' + ('' if ok else f'; the song changes more at beat {near:g}'))
sys.exit(1 if bad else 0)
