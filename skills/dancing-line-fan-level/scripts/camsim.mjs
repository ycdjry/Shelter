#!/usr/bin/env node
// The everyday camera over the whole level in a second, without a browser: where the head sits in the
// picture, how wide the line is, and how much of the way ahead is in the picture (occlusion is not
// tested here: use stills.cjs for that). Write the camera as a pure function of the beat first.
//
//   node camsim.mjs my-camera-model.mjs [--runs] [--min 3] [--step 0.05]
//
// The model module exports:
//   export const lineWidth = 0.8;                 metres
//   export const range = [0, 288];                beats to look at
//   export function route(beat)                   -> { x, y, z } where the line is (y: the surface)
//   export function camera(beat, portrait)        -> { pos: [x, y, z], look: [x, y, z], fov }   (vertical fov, degrees)
//   export const skip = [[121.2, 127.9]];         optional: special shots, left out of the numbers
//   export const bpm = 100;                        optional: to give seconds too
import path from 'path';
import { pathToFileURL } from 'url';

const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
if (!argv[0] || argv[0].startsWith('--')) { console.error('usage: node camsim.mjs model.mjs [--runs] [--min 3]'); process.exit(2); }
const M = await import(pathToFileURL(path.resolve(argv[0])).href);
const LW = M.lineWidth || 0.8, [B0, B1] = M.range, STEP = +opt('step', 0.05), MIN = +opt('min', 3), skip = M.skip || [];
const SCREENS = [{ name: 'landscape 1280x720', W: 1280, H: 720, portrait: false }, { name: 'portrait 390x844', W: 390, H: 844, portrait: true }];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
function projector(C, W, H) {
  const f = norm(sub(C.look, C.pos)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), t = Math.tan(C.fov * Math.PI / 360), asp = W / H;
  return (p) => { const d = sub(p, C.pos), z = dot(d, f); return { x: (dot(d, r) / (z * t * asp) + 1) / 2 * W, y: (1 - dot(d, u) / (z * t)) / 2 * H, inn: z > 0.1 && Math.abs(dot(d, r) / (z * t * asp)) <= 0.97 && Math.abs(dot(d, u) / (z * t)) <= 0.97 }; };
}
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))]; };
for (const S of SCREENS) {
  const rows = [];
  for (let b = B0; b <= B1; b += STEP) {
    if (skip.some(([a, c]) => b > a - 0.3 && b < c + 0.3)) continue;
    const C = M.camera(b, S.portrait), P = projector(C, S.W, S.H), h = M.route(b), h2 = M.route(b + 0.1);
    let dx = h2.x - h.x, dz = h2.z - h.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    const hy = (h.y || 0) + LW / 2, hp = P([h.x, hy, h.z]), fw = P([h.x + dx, hy, h.z + dz]);
    let ux = fw.x - hp.x, uy = fw.y - hp.y; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
    let lo = 1e9, hi = -1e9;
    for (const sx of [-1, 1]) for (const sy of [0, 1]) for (const sz of [-1, 1]) {
      const c = P([h.x - dz * sx * LW / 2 + dx * sz * LW / 2, (h.y || 0) + sy * LW, h.z + dx * sx * LW / 2 + dz * sz * LW / 2]);
      const d = (c.x - hp.x) * -uy + (c.y - hp.y) * ux; lo = Math.min(lo, d); hi = Math.max(hi, d);
    }
    let ahead = 0;
    for (let t = 0.25; t <= 8.0001; t += 0.25) { const p = M.route(b + t); if (!P([p.x, (p.y || 0) + 0.1, p.z]).inn) break; ahead = t; }
    rows.push({ b, hx: hp.x / S.W, hy: hp.y / S.H, lw: (hi - lo) / Math.min(S.W, S.H) * 100, ahead });
  }
  const A = rows.map(r => r.ahead), low = A.filter(a => a < MIN).length / A.length;
  const out = {
    samples: rows.length,
    headHeight: [q(rows.map(r => r.hy), 0.02), q(rows.map(r => r.hy), 0.5), q(rows.map(r => r.hy), 0.98)].map(v => +v.toFixed(2)),
    headAcross: [q(rows.map(r => r.hx), 0.02), q(rows.map(r => r.hx), 0.98)].map(v => +v.toFixed(2)),
    lineWidthPct: [q(rows.map(r => r.lw), 0.02), q(rows.map(r => r.lw), 0.98)].map(v => +v.toFixed(1)),
    aheadBeats: { p5: q(A, 0.05), median: q(A, 0.5) }, ['timeUnder' + MIN + 'Beats']: +(low * 100).toFixed(1) + '%',
  };
  console.log(S.name, JSON.stringify(out));
  if (argv.includes('--runs')) {
    const runs = []; let cur = null;
    for (const r of rows) if (r.ahead < MIN) { if (!cur || r.b - cur.b1 > STEP * 1.5) runs.push(cur = { b0: r.b, b1: r.b, min: r.ahead }); else { cur.b1 = r.b; cur.min = Math.min(cur.min, r.ahead); } }
    console.log('  under ' + MIN + ' beats at: ' + (runs.map(x => `${x.b0.toFixed(1)}-${x.b1.toFixed(1)} (${x.min})`).join(', ') || 'never'));
  }
}
