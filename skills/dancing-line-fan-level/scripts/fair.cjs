#!/usr/bin/env node
// Is a fall always fair? Every corner taken too early or too late by as much as still counts, the rest on time: the line
// must touch nothing. And every corner missed: what does it run into, and after how many metres? Where nothing hard
// stands (flowers are soft), it runs on until it has clearly left the way; better is something straight ahead to hit.
//   node fair.cjs --url URL [--ms 60,110,160]
// Needs __review.rules (main.js of the starter): the route, the line and world.hits, run dry, without a picture.
const { flags, launch, openGame } = require('./common.cjs');
(async () => {
  const f = flags(process.argv.slice(2), { ms: '60,110,160' }); if (!f.url) { console.error('usage: node fair.cjs --url URL [--ms 60,110,160]'); process.exit(2); }
  const browser = await launch(), { page } = await openGame(browser, f.url, { mute: true, fixed: true }, { viewport: { width: 320, height: 180 }, adapter: f.adapter, clock: true });
  const R = await page.evaluate((MS) => {
    const V = window.__review, { P, LASTC, Steer, hopAt, yAt, distToPath, STRAY } = V.rules, W = V.world, spb = 60 / V.bpm, name = (h) => h.o.name || 'something', out = { off: {}, miss: [], near: [] };
    const touch = (p, q, b) => hopAt(b) ? null : W.hits(p.x, p.z, q.x, q.z, b);
    const run = (k, e) => {
      const c = P[k].beat, S = new Steer(Math.max(P[0].beat, c - 1.2)); let b = Math.max(P[0].beat, c - 1.2), at = { ...S.head(b, {}) }, taps = []; for (let j = S.next; j <= LASTC && P[j].beat < c + 7; j++) taps.push(P[j].beat + (j === k ? e : 0)); for (let i = 1; i < taps.length; i++) taps[i] = Math.max(taps[i], taps[i - 1] + 0.02);
      while (b < Math.min(c + 6, V.end)) { const to = b + 0.05; while (taps.length && taps[0] <= to) { const t = taps.shift(), h = { ...S.head(t, {}) }, q = touch(at, h, t); if (q) return [name(q), t - c]; at = h; S.turn(t); } const h = { ...S.head(to, {}) }, q = touch(at, h, to); if (q) return [name(q), to - c]; at = h; b = to; }
      return null; };
    for (const ms of MS) for (const s of ms ? [-1, 1] : [1]) { const L = []; for (let k = 1; k <= LASTC; k++) { const r = run(k, s * ms / 1000 / spb); if (r) L.push(`beat ${P[k].beat}: ${r[0]}`); } out.off[s * ms] = L; }
    for (let k = 1; k <= LASTC; k++) { const c = P[k].beat, d = P[k - 1].dir; let at = { x: P[k].x, z: P[k].z }, r = null; for (let s = 0.2; s < 40 && !r; s += 0.2) { const q = { x: P[k].x + (d === 'A' ? s : 0), z: P[k].z + (d === 'B' ? s : 0) }, h = W.hits(at.x, at.z, q.x, q.z, c); if (h) r = [name(h), +s.toFixed(1)]; else if (distToPath(q.x, q.z, c - 6, c + 10) > STRAY) r = [null, +s.toFixed(1)]; at = q; } out.miss.push([c, ...(r || [null, 40])]); }
    out.near = W.solids.bodies.map(b => [b.near, name(b), +b.o.position.x.toFixed(0), +b.o.position.z.toFixed(0)]).sort((a, b) => a[0] - b[0]).slice(0, 6); out.solid = W.solids.bodies.length; return out;
  }, f.ms.split(',').map(Number));
  await browser.close(); let bad = 0; for (const k of Object.keys(R.off).sort((a, b) => a - b)) { bad += R.off[k].length; console.log(`${k} ms: ${R.off[k].length ? R.off[k].join('; ') : 'touches nothing'}`); }
  console.log(`${R.solid} solid things; nearest to the way: ${R.near.map(n => `${n[1]} ${n[0]} m (at ${n[2]}, ${n[3]})`).join(', ')}`);
  const none = R.miss.filter(m => !m[1]); console.log(`missed corners: ${R.miss.length - none.length} of ${R.miss.length} run into something, after ${Math.max(...R.miss.filter(m => m[1]).map(m => m[2]), 0)} m at most`); if (none.length) console.log(`nothing hard straight ahead of the corners at beats ${none.map(m => m[0]).join(', ')}`);
  console.log(`${bad} unfair falls, ${none.length} corners with nothing ahead`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
