#!/usr/bin/env node
// Can the way be read in time, and does nothing spoil it? Five questions, from runs without sound, wide and upright:
//   node way.cjs --url URL [--from 0 --to 80] [--every 4] [--adapter a.js] [--only seen,colour,turn,signs,flash] [--most 8]
// seen     how many seconds before its tap a corner comes into the picture and stays in it: at least 1. (What stands before it is not looked at: stills.cjs says that)
// colour   the way against the ground 1.6 m beside it, for the next half to three beats, as the distance of two colours (CIE Lab): 5 can hardly be told
//          apart, under 20 is too faint, a good one has 25 to 60
// turn     how fast the camera turns: at most 45 degrees a second while there is something to tap
// signs    each percent sign lies whole in the picture for 1.2 seconds or more
// flash    the road must not change when it is tapped: played twice, once with every answer taken out; more than --most (8 %) brighter or darker is a flash
// Needs __review: pathAt, taps, camera, hold (and world.answers for flash, world.flats for signs). It ends with 1 if any of them is wrong.
const C = require('./common.cjs');
const page$ = {
  // a second of the run: which corners within eight beats are in the picture, and where the camera looks
  run: ({ to }) => {
    const R = window.__review, K = window.__clock, cam = R.camera, V = new R.THREE.Vector3(), T = R.taps.map(t => t.beat ?? t), S = window.__seen || (window.__seen = T.map(() => null)), dirs = [], W = window.__signs || (window.__signs = R.world?.flats ? R.world.flats().filter(s => / sign$/.test(s.what)).map(s => ({ ...s, n: 0 })) : []); K.free = false;
    for (let n = 0; n < 60 && R.beat() < to - 0.01; n++) { K.step(1000 / 30); cam.updateMatrixWorld(); const b = R.beat(); cam.getWorldDirection(V); dirs.push([b, V.x, V.y, V.z]); T.forEach((t, i) => { if (t < b || t > b + 8) return; const p = R.pathAt(t); V.set(p.x, p.y, p.z).project(cam); if (Math.abs(V.x) < 1 && Math.abs(V.y) < 1 && V.z < 1) { S[i] ??= b; } else S[i] = null; }); for (const s of W) if (Math.abs(s.beat - b) < 12 && s.pts.every(([x, z]) => { V.set(x, s.y, z).project(cam); return Math.abs(V.x) < 1 && Math.abs(V.y) < 1 && V.z < 1; })) s.n += 1 / 30; }
    return { beat: R.beat(), bpm: R.bpm, dirs, taps: T.map((t, i) => [t, S[i]]), signs: W.map(s => [s.what, s.beat, s.n]) };
  },
  // the picture that has just been drawn: the way against what lies beside it
  colour: () => {
    const R = window.__review, cam = R.camera, V = new R.THREE.Vector3(), k = document.querySelector('canvas'); window.__clock.step(0.01, true); const t = document.createElement('canvas'), g = t.getContext('2d'); t.width = k.width; t.height = k.height; g.drawImage(k, 0, 0);
    const I = g.getImageData(0, 0, t.width, t.height).data, lin = v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4, f = v => v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;
    const lab = (x, y, z) => { V.set(x, y, z).project(cam); if (Math.abs(V.x) > 0.98 || Math.abs(V.y) > 0.98 || V.z > 1) return null; const i = (Math.round((1 - V.y) / 2 * t.height) * t.width + Math.round((V.x + 1) / 2 * t.width)) * 4, [r, q, b] = [0, 1, 2].map(c => lin(I[i + c])), X = f((0.4124 * r + 0.3576 * q + 0.1805 * b) / 0.95047), Y = f(0.2126 * r + 0.7152 * q + 0.0722 * b), Z = f((0.0193 * r + 0.1192 * q + 0.9505 * b) / 1.08883); return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; };
    const b0 = R.beat(), out = []; for (let d = 0.5; d <= 3; d += 0.05) { const p = R.pathAt(b0 + d), q = R.pathAt(b0 + d + 0.02), n = Math.hypot(q.x - p.x, q.z - p.z); if (n < 1e-4) continue; const a = lab(p.x, p.y, p.z); if (a) for (const s of [1.6, -1.6]) { const e = lab(p.x - (q.z - p.z) / n * s, p.y, p.z + (q.x - p.x) / n * s); if (e) out.push(Math.hypot(a[0] - e[0], a[1] - e[1], a[2] - e[2])); } }
    out.sort((x, y) => x - y); return out.length ? out[out.length >> 1] : null;
  },
  // how bright the road is, every tenth of a beat for three beats ahead
  bright: (at) => {
    const R = window.__review, k = document.querySelector('canvas'); window.__clock.free = false; window.__clock.step(0.01, true); const c = document.createElement('canvas'), w = c.width = k.width, h = c.height = k.height, g = c.getContext('2d', { willReadFrequently: true }), v = new R.THREE.Vector3(), out = []; g.drawImage(k, 0, 0);
    for (let d = 0.2; d < 3; d += 0.1) { const p = R.pathAt(at + d); v.set(p.x, p.y + 0.03, p.z).project(R.camera); const x = (v.x + 1) / 2 * w | 0, y = (1 - v.y) / 2 * h | 0; if (v.z > 1 || x < 3 || y < 3 || x > w - 4 || y > h - 4) { out.push(null); continue; } const q = g.getImageData(x - 2, y - 2, 5, 5).data; let s = 0; for (let i = 0; i < q.length; i += 4) s += q[i] * 0.3 + q[i + 1] * 0.59 + q[i + 2] * 0.11; out.push(s / 25); } return out;
  },
};
(async () => {
  const f = C.flags(process.argv.slice(2), { every: '4', bpb: '4', only: 'seen,colour,turn,signs,flash', most: '8' }); if (!f.url) { console.error('usage: node way.cjs --url URL [--from 0 --to 80] [--every 4] [--only seen,colour,turn,signs,flash]'); process.exit(2); }
  const want = new Set(String(f.only).split(',')), br = await C.launch(), size = (tall) => tall ? { width: 292, height: 633 } : { width: 640, height: 360 }, n = (b) => +b.toFixed(1), says = []; let bad = 0;
  const open = async (from, tall) => (await C.openGame(br, f.url, { mute: true, auto: true, fixed: true, from: C.fromBar(from, +f.bpb), at: from }, { viewport: size(tall), adapter: f.adapter, clock: true })).page;
  const probe = await open(0, false), { start, end } = await probe.evaluate(() => ({ start: window.__review.start ?? 0, end: window.__review.end })), from = f.from === undefined ? Math.max(0, start) : +f.from, to = f.to === undefined ? end : +f.to, taps = (await probe.evaluate(() => window.__review.taps.map(t => t.beat ?? t))).filter(t => t >= from && t <= to), answers = await probe.evaluate(() => !!window.__review.world?.answers?.clear); await probe.close();
  const goto = async (p, b) => { await p.evaluate(b => window.__review.hold(b), b); await C.advance(p, b); };
  const say = (ok, name, tall, text) => { if (!ok) bad++; says.push(`${ok ? 'ok   ' : 'WRONG'} ${name.padEnd(6)} ${tall ? 'upright' : 'wide   '}  ${text}`); };
  await Promise.all([false, true].map(async (tall) => {
    if (['seen', 'turn', 'signs'].some(q => want.has(q))) {
      const p = await open(from, tall); let r, D = []; await p.evaluate(b => window.__review.hold(b), to); do { const was = r ? r.beat : -1e9; r = await p.evaluate(page$.run, { to }); D.push(...r.dirs); if (r.beat <= was) break; } while (r.beat < to - 0.02); await p.close();
      const T = r.taps.filter(([t]) => t > from + 3 && t <= to), late = T.map(([t, s]) => [t, s === null ? 0 : (t - s) * 60 / r.bpm]).filter(([, s]) => s < 1);        // (the first beats have no time before them)
      if (want.has('seen')) say(!late.length, 'seen', tall, late.length ? 'corners in the picture for less than 1 s: ' + late.map(([t, s]) => `${n(t)} (${s.toFixed(2)} s)`).join(', ') : `all ${T.length} corners a second or more ahead`);
      const S = r.signs.filter(s => s[1] >= from && s[1] <= to), short = S.filter(s => s[2] < 1.2); if (want.has('signs') && S.length) say(!short.length, 'signs', tall, short.length ? 'too short to read: ' + short.map(s => `${s[0]} at ${n(s[1])} (${s[2].toFixed(1)} s)`).join(', ') : `${S.length}, each ${Math.min(...S.map(s => s[2])).toFixed(1)} s or longer`);
      const deg = (a, b) => Math.acos(Math.min(1, a[1] * b[1] + a[2] * b[2] + a[3] * b[3])) * 180 / Math.PI, fast = []; let q = null, most = 0;
      for (let i = 3; i < D.length; i++) { const a = D[i - 3], b = D[i], dt = (b[0] - a[0]) * 60 / r.bpm; if (dt <= 0 || b[0] < from + 1 || !taps.some(t => t > a[0] - 1 && t < b[0] + 2)) continue; const v = deg(a, b) / dt; most = Math.max(most, v); if (v > 45) { if (!q) fast.push(q = { a: a[0], v: 0 }); q.b = b[0]; q.v = Math.max(q.v, v); } else q = null; }
      if (want.has('turn')) say(!fast.length, 'turn', tall, fast.length ? 'too fast at ' + fast.map(q => `${n(q.a)}-${n(q.b)} (${q.v.toFixed(0)} deg/s)`).join(', ') : `at most ${most.toFixed(0)} deg/s`);
    }
    if (want.has('colour')) { const p = await open(from, tall), faint = [], all = []; for (let b = from; b <= to; b += +f.every) { await goto(p, b); await C.wait(p, 100); const d = await p.evaluate(page$.colour); if (d === null) continue; all.push(d); if (d < 20) faint.push(`${b} (${d.toFixed(0)})`); } await p.close(); all.sort((a, b) => a - b); say(!faint.length, 'colour', tall, faint.length ? 'hard to tell from the ground at ' + faint.join(', ') : `faintest ${all[0]?.toFixed(0)}, middle ${all[all.length >> 1]?.toFixed(0)}`); }
  }));
  if (want.has('flash') && answers) {
    const each = taps.filter((_, i) => i % Math.max(1, Math.round(taps.length / 10)) === 0), P = await Promise.all([0, 1].map(async (bare) => { const p = await open(each[0] - 0.1, false); if (bare) await p.evaluate(() => window.__review.world.answers.clear()); return p; })), hit = [];      // (two pages, not one wound back: what moves by the clock must stand in the same place)
    for (const at of each.flatMap(t => [t + 0.1, t + 0.33]).sort((a, b) => a - b)) { const [a, z] = await Promise.all(P.map(async p => { await goto(p, at); return p.evaluate(page$.bright, at); })), D = a.map((v, i) => v === null || z[i] === null ? 0 : (v - z[i]) / Math.max(20, z[i]) * 100).sort((u, v) => Math.abs(v) - Math.abs(u)); if (Math.abs(D[1]) > +f.most) hit.push(`${at.toFixed(2)} (${D[1].toFixed(0)} %)`); }      // (the second largest: one spot may be a petal passing)
    say(!hit.length, 'flash', false, hit.length ? 'the road changes at a tap: ' + hit.join(', ') : `the road never changes (${each.length} taps)`);
  }
  await br.close(); console.log(says.sort((a, b) => a.slice(6).localeCompare(b.slice(6))).join('\n')); console.log(bad ? `the way: ${bad} of ${says.length} wrong` : 'the way can be read'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
