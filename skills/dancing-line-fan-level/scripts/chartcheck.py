#!/usr/bin/env python3
"""Checks a chart against the rulers in references/feel.md and prints each section's numbers.
Errors make the exit code 1; design rulers only warn (the maker may overrule them).

    python3 chartcheck.py chart.json [--start -2] [--end 288] [--hops "140.38-140.62,146.5-146.74"]

Chart (templates/chart.example.json): audio.bpm, audio.beats_per_bar, taps ([beat] or [{beat, burst, why}]; why: what the tap sits on, a syllable, a note, a drum),
optional: sections [{id, bars: [a, b], difficulty}], checkpoints [{beat, respawn_beat}], hops [[a, b]],
end_beat, start_beat (where the run starts; default 0), stop_beat (where the line comes to rest).
"""
import argparse
import json
import sys
from fractions import Fraction

ap = argparse.ArgumentParser()
ap.add_argument('chart')
ap.add_argument('--start', type=float)
ap.add_argument('--end', type=float)
ap.add_argument('--hops', default=None)
a = ap.parse_args()
C = json.load(open(a.chart, encoding='utf-8'))
au = C.get('audio', {})
bpm, bpb = float(au.get('bpm', C.get('bpm', 100))), int(au.get('beats_per_bar', 4))
spb = 60 / bpm
raw = [t if isinstance(t, dict) else {'beat': t} for t in C['taps']]
start = a.start if a.start is not None else float(C.get('start_beat', 0))
end = a.end if a.end is not None else float(C.get('end_beat', max(float(t['beat']) for t in raw) + 8))
taps = [dict(t, beat=float(t['beat'])) for t in raw if start <= float(t['beat']) < end]
hops = [(h['from'], h['to']) if isinstance(h, dict) else h for h in C.get('hops', [])]
if a.hops:
    hops = [[float(x) for x in h.split('-')] for h in a.hops.split(',')]
errors, warns = [], []
B = [t['beat'] for t in taps]

# every tap says what it sits on. No reason, no tap
mute = [t['beat'] for t in taps if not (t.get('why') or t.get('draft'))]
if not C.get('draft') and mute:
    warns.append(f'{len(mute)} of {len(taps)} taps do not say what they sit on ("why": a syllable, a note, a drum): beat {", ".join(f"{b:g}" for b in mute[:8])}{" ..." if len(mute) > 8 else ""}')

# order and gaps
for i in range(1, len(taps)):
    g = B[i] - B[i - 1]
    if g <= 1e-6:
        errors.append(f'beat {B[i]}: two taps at the same time (or out of order)')
    elif g < 0.25 - 1e-6 and not (taps[i].get('burst') and taps[i - 1].get('burst')):
        errors.append(f'beat {B[i]}: only {g:g} beats after the last tap (min 1/4, unless both are marked burst)')
# bursts: taps less than half a beat apart, one after another
runs, cur = [], [B[0]] if B else []
for i in range(1, len(B)):
    if B[i] - B[i - 1] < 0.5 - 1e-6:
        cur.append(B[i])
    else:
        if len(cur) > 1:
            runs.append(cur)
        cur = [B[i]]
if len(cur) > 1:
    runs.append(cur)
for r in runs:
    if len(r) > 4:
        warns.append(f'beat {r[0]:g}: a run of {len(r)} quick taps (a ruler says at most 4; 8 in a row is a known pitfall)')
if runs and len(runs[0]) > 2:
    warns.append(f'beat {runs[0][0]:g}: the first quick run has {len(runs[0])} taps; let the first one be a double, to teach it')
# air, run-ups, start, end
for h0, h1 in hops:
    for b in B:
        if h0 < b < h1:
            errors.append(f'beat {b:g}: a tap while the line is in the air ({h0:g}-{h1:g})')
for cp in C.get('checkpoints', []) + C.get('crowns', []) + C.get('saves', []):
    cb, rb = float(cp['beat']), float(cp.get('respawn_beat', float(cp['beat']) - bpb))
    if cb - rb < bpb - 1e-6:
        warns.append(f'checkpoint {cb}: the run-up is {cb - rb:g} beats (one bar = {bpb})')
    inrun = [b for b in B if rb < b < cb]
    if inrun:
        warns.append(f'checkpoint {cb:g}: {len(inrun)} taps in its run-up ({rb:g}-{cb:g}); after a revive the game must play that bar itself (the starter does)')
if B and (B[0] - start) * spb < 4:
    warns.append(f'the first tap comes {(B[0] - start) * spb:.1f} s after the run starts (a ruler says 4 s, to read the hint)')
if B and end - B[-1] < 4:
    errors.append(f'only {end - B[-1]:g} beats of straight after the last tap (at least 4)')
stop = C.get('stop_beat')
if stop is not None:
    stop = float(stop)
    late = [b for b in B if b > stop - 1.8]
    if late:
        errors.append(f'stop_beat {stop:g}: the line slows down from {stop - 0.8:g} on, but there is a tap at {late[-1]:g} (leave a beat of straight before that)')
    for k in ('gems', 'crowns', 'saves', 'hops'):
        for q in C.get(k, []):
            b = float(q.get('to', q.get('beat', 0)) if isinstance(q, dict) else q[1])
            if b > stop - 0.8:
                errors.append(f'stop_beat {stop:g}: {k} at {b:g} come where the line is already at rest')
    if stop > end + 10:
        warns.append(f'stop_beat {stop:g} is long after end_beat {end:g}: the result card covers it')

# sections
RATE = [(0.0, 1), (0.8, 2), (1.5, 3), (2.1, 4), (2.8, 5)]
GAP = {1: Fraction(1), 2: Fraction(1, 2), 3: Fraction(1, 4), 4: Fraction(1, 4), 5: Fraction(1, 4)}
print(f'{"section":10} {"bars":>7} {"taps":>5} {"per s":>6} {"min gap":>8} {"quick run":>9} {"level":>6} {"declared":>9}')
for s in C.get('sections', []):
    b0, b1 = s['bars']
    lo, hi = (b0 - 1) * bpb, b1 * bpb
    T = [b for b in B if lo <= b < hi]
    if not T:
        continue
    rate = len(T) / ((hi - lo) * spb)
    lvl = max(l for r, l in RATE if rate >= r)
    gaps = [T[i] - T[i - 1] for i in range(1, len(T))]
    mg = min(gaps) if gaps else None
    qr = max([len(r) for r in runs if lo <= r[0] < hi] or [1])
    d = s.get('difficulty')
    print(f'{s["id"][:10]:10} {f"{b0}-{b1}":>7} {len(T):>5} {rate:6.2f} {round(mg, 3) if mg is not None else "-":>8} {qr:>9} {lvl:>6} {d if d is not None else "-":>9}')
    if d is not None and abs(lvl - d) >= 2:
        warns.append(f'section {s["id"]}: {rate:.2f} taps a second reads as level {lvl}, declared {d}')
    if d is not None and mg is not None and Fraction(mg).limit_denominator(48) < GAP.get(d, Fraction(1, 4)):
        warns.append(f'section {s["id"]}: a gap of {mg:.3g} beats is short for difficulty {d}')
secs = (B[-1] - B[0]) * spb if len(B) > 1 else 0
print(f'\n{len(B)} taps over {secs:.0f} s ({len(B) / secs * 60:.0f} a minute)' if secs else f'\n{len(B)} taps')
for w in warns:
    print('design:', w)
for e in errors:
    print('ERROR:', e)
print(f'{len(errors)} errors, {len(warns)} design warnings')
sys.exit(1 if errors else 0)
