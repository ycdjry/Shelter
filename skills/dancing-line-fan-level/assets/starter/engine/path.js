// The route, and nothing else: corners from the chart's tap beats. No Three.js, no DOM, no audio, so a port to another
// engine only rewrites this file. The line runs at one speed, starts toward A (+X), and every tap turns it 90 degrees
// (A <-> B, B is +Z). Everything in the level is placed by asking "where is the line at beat b".
import { CHART } from './chart.js';

export const BPM = CHART.audio.bpm, SPB = 60 / BPM, BAR = CHART.audio.beats_per_bar || 4;
export const SPEED = CHART.line.speed_mps, MPB = SPEED * SPB;          // metres a second, metres a beat
export const LINE_W = CHART.line.width_m || 0.8;                       // the line is a LINE_W x LINE_W block
export const START = CHART.start_beat ?? -4, END = CHART.end_beat;
// audio.map [[beat, second], ...]: for a song that was played by people and not by a clock. Between two of its rows the beat is
// even; before the first and after the last it goes on as it was
const MAP = CHART.audio.map || null;
const along = (x, i, j) => { let k = 1; while (k < MAP.length - 1 && MAP[k][i] <= x) k++; const a = MAP[k - 1], b = MAP[k]; return a[j] + (x - a[i]) * (b[j] - a[j]) / (b[i] - a[i]); };
export const secAt = (b) => MAP ? along(b, 0, 1) : (CHART.audio.offset_s || 0) + b * SPB;       // the second of the file at which beat b falls
export const beatAtSec = (s) => MAP ? along(s, 1, 0) : (s - (CHART.audio.offset_s || 0)) / SPB;
export const TAPS = CHART.taps.map(t => +(t.beat ?? t)).filter(b => b > START && b < END).sort((a, b) => a - b);

// [{beat, x, z, dir}]: dir is the direction AFTER this point; the first is the start, the last the end, the rest are corners
export function buildPath(taps, b0, b1) {
  let x = 0, z = 0, d = CHART.line.start_dir || 'A', last = b0; const pts = [{ beat: b0, x, z, dir: d }];
  const go = (b) => { const L = (b - last) * MPB; if (d === 'A') x += L; else z += L; last = b; };
  for (const b of taps) { go(b); d = d === 'A' ? 'B' : 'A'; pts.push({ beat: b, x, z, dir: d }); }
  go(b1); pts.push({ beat: b1, x, z, dir: d, end: true }); return pts;
}
// chart.stop_beat: the line comes to rest there (at a door, at the edge of something) and stays while the beats go on,
// slowing down over its last 0.8 beats. Without it the line runs on for ten beats under the result card
export const STOP = CHART.stop_beat ?? null;
export const rest = (b) => STOP === null || b < STOP - 0.8 ? b : STOP - 0.8 * Math.exp(-(b - STOP + 0.8) / 0.8);
export const P = buildPath(TAPS, START, STOP ?? END + 10);
export const LASTC = P.length - 2;                                    // P[1..LASTC] are the corners

// Up and down happens only in a hop: the head alone flies an arc over a gap, half a beat or more from any tap, and lands
// flat, `rise` higher or lower than it left. The line is never sloped and never bent.
export const HOPS = (CHART.hops || []).map(h => ({ a: h.from, b: h.to, rise: h.rise || 0, arc: h.arc ?? 0.8 }));
export const hopAt = (beat) => HOPS.find(h => beat > h.a && beat < h.b) || null;
export const BENDS = HOPS.flatMap(h => [h.a, h.b]);                   // where the drawn line stops and goes on
export function yAt(beat) {                                           // the height the line runs at
  let y = 0;
  for (const h of HOPS) { if (beat <= h.a) break; if (beat >= h.b) { y += h.rise; continue; } const t = (beat - h.a) / (h.b - h.a); y += h.rise * t + h.arc * 4 * t * (1 - t); }
  return y;
}

// the piece that holds `beat` (piece i goes from P[i] to P[i + 1])
export function segAt(beat) { let lo = 0, hi = P.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (P[m].beat <= beat) lo = m; else hi = m - 1; } return lo; }
// where the route is at a beat; past stop_beat it runs straight on, so that scenery can be placed behind the door
export function posAt(beat) {
  const p = P[segAt(beat)], s = Math.max(0, beat - p.beat) * MPB;
  return p.dir === 'A' ? { x: p.x + s, z: p.z, dir: 'A' } : { x: p.x, z: p.z + s, dir: 'B' };
}
export const lineAt = (b) => posAt(rest(b));                          // where the line itself is

// how far (x, z) is from the route between two beats. (It only ever goes toward +x and +z: from the piece nearest along
// x + z the search stops, each way, once the pieces are further off than the best so far. Building a level asks often.)
export function distToPath(x, z, b0 = -1e9, b1 = 1e9, square = false) {   // square: the larger of the two directions, not the straight way
  const n = P.length - 1, u = x + z; let best = 1e9, lo = 0, hi = n - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (P[m].x + P[m].z <= u) lo = m; else hi = m - 1; }
  const look = (i) => { const a = P[i], b = P[i + 1]; if (b.beat < b0 || a.beat > b1) return; const dx = Math.max(a.x - x, 0, x - b.x), dz = Math.max(a.z - z, 0, z - b.z); best = Math.min(best, square ? Math.max(dx, dz) : Math.hypot(dx, dz)); };
  for (let i = lo; i < n; i++) { if (P[i].x - x > best || P[i].z - z > best) break; look(i); }
  for (let i = lo - 1; i >= 0; i--) { if (x - P[i + 1].x > best || z - P[i + 1].z > best) break; look(i); }
  return best;
}
// the beat at which the line is nearest to (x, z): which part of the level a spot belongs to
export function beatNear(x, z) {
  let best = 1e9, beat = 0;
  for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], cx = Math.min(Math.max(x, a.x), b.x), cz = Math.min(Math.max(z, a.z), b.z), d = Math.hypot(x - cx, z - cz);
    if (d < best) { best = d; beat = a.beat + (cx - a.x + cz - a.z) / MPB; } }
  return beat;
}
// how far through the level a beat is, in percent, and back (the result card, the top line, the signs)
export const pctAt = (b) => Math.min(100, Math.max(0, (b - START) / (END - START) * 100));
export const beatOf = (pct) => START + (END - START) * pct / 100;
