#!/usr/bin/env node
// Things that lie in the same plane and shimmer as the camera moves: the card cannot tell which is on top, and decides anew in every picture. A still hides it.
//   node fight.cjs --url URL [--from 0 --to 40] [--step 4] [--portrait] [--least 12] [--out shots/fight_]
// At every `step` beats the world is drawn several times from the very same eye, only with the near end of its sight moved a little: that changes nothing in the picture but
// how finely distance is counted. A dot that comes out different was a toss-up. Listed: beat, how many dots, and which two things are at it.
// least: how many of them close together (24 by 24 dots) count; single ones along an edge cannot be seen. Pictures (--out): the toss-ups are red.
// The cure: one of the two 3 cm back, or stuckOn(material) (models/core.js) for what is printed or stuck on the other.
const fs = require('fs'), C = require('./common.cjs');

const inPage = ({ w, h, least }) => {
  const V = window.__review, r = V.renderer, T = V.THREE, own = r.__own || r.render.bind(r), direct = r.renderBufferDirect, gl = r.getContext();
  const rt = new T.WebGLRenderTarget(w, h, { samples: 0 }), one = new Uint8Array(4), buf = () => new Uint8Array(w * h * 4); let want = false, got = null, log = null, dot = null;
  const nameOf = (o) => { let n = ''; for (let q = o; q && q !== V.scene && !n; q = q.parent) n = q.name; const p = o.getWorldPosition(new T.Vector3()); return `${n || o.type} #${o.id} (${p.x.toFixed(1)} ${p.y.toFixed(3)} ${p.z.toFixed(1)})`; };
  r.renderBufferDirect = function (cam, scene, g, m, o, group) {
    direct.call(this, cam, scene, g, m, o, group); if (!log || scene !== V.scene || r.getRenderTarget() !== rt) return;
    const was = [...one]; gl.readPixels(dot[0], dot[1], 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); if (was.some((v, i) => v !== one[i])) log.push(nameOf(o));
  };
  const draw = (S, c, k) => { const near = c.near; c.near = near * k; c.updateProjectionMatrix(); r.setRenderTarget(rt); r.clear(); own(S, c); c.near = near; c.updateProjectionMatrix(); };
  r.render = (S, c) => {
    if (!window.__clock.draw) return; const t = r.getRenderTarget(); own(S, c); if (!want || S !== V.scene || c !== V.camera || !t) return; want = false;
    const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; const K = [1, 0.93, 0.86, 0.79, 0.71], base = buf(), next = buf(), hit = new Uint8Array(w * h); draw(S, c, 1); r.readRenderTargetPixels(rt, 0, 0, w, h, base);
    for (const k of K.slice(1)) { draw(S, c, k); r.readRenderTargetPixels(rt, 0, 0, w, h, next); for (let i = 0; i < w * h; i++) { const j = i * 4; if (Math.abs(base[j] - next[j]) + Math.abs(base[j + 1] - next[j + 1]) + Math.abs(base[j + 2] - next[j + 2]) > 9) hit[i]++; } }
    // the dots in heaps of 24 by 24; the three fullest are asked who is there
    const heaps = new Map(); let n = 0; for (let i = 0; i < w * h; i++) if (hit[i]) { n++; const x = i % w, y = i / w | 0, q = (x / 24 | 0) + ',' + (y / 24 | 0), e = heaps.get(q) || { n: 0, x, y, k: 0 }; e.n++; if (hit[i] > e.k) { e.k = hit[i]; e.x = x; e.y = y; } heaps.set(q, e); }
    const who = [], view = gl.getParameter(gl.VIEWPORT); for (const e of [...heaps.values()].filter((e) => e.n >= least).sort((a, b) => b.n - a.n).slice(0, 3)) { dot = [e.x, e.y]; const L = []; for (const k of K) { log = []; one.fill(0); rt.scissorTest = true; rt.scissor.set(e.x, e.y, 1, 1); draw(S, c, k); L.push(log); log = null; } rt.scissorTest = false; rt.scissor.set(0, 0, w, h); who.push({ at: [e.x, h - 1 - e.y], n: e.n, top: [...new Set(L.map((q) => q.at(-1)))], all: [...new Set(L.flat())].slice(-4) }); }
    r.shadowMap.autoUpdate = auto; r.setRenderTarget(t); gl.viewport(...view); got = { n, who, base, hit };
  };
  window.__fight = (pic) => {
    want = true; got = null; window.__clock.step(0.0001, true); if (!got) return { n: -1, who: [] }; let url = null;
    if (pic && got.n) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), I = g.createImageData(w, h); for (let i = 0; i < w * h; i++) { const x = i % w, y = h - 1 - (i / w | 0), j = (y * w + x) * 4, q = got.hit[i]; for (let u = 0; u < 3; u++) I.data[j + u] = q ? (u ? 0 : 255) : 255 * (got.base[i * 4 + u] / 255) ** 0.45; I.data[j + 3] = 255; } g.putImageData(I, 0, 0); url = c.toDataURL('image/jpeg', 0.85); }
    return { n: got.n, who: got.who, url };
  };
};

(async () => {
  const f = C.flags(process.argv.slice(2), { step: '4', least: '12', out: '' }); if (!f.url) { console.error('usage: node fight.cjs --url URL [--from 0 --to 40] [--step 4] [--portrait] [--least 12] [--out shots/fight_]'); process.exit(2); } const from = +(f.from ?? 0);
  const v = f.portrait ? { width: 390, height: 844 } : { width: 960, height: 540 }, b = await C.launch(), { page, errors } = await C.openGame(b, f.url, { mute: true, auto: true, fixed: true, from: C.fromBar(from), at: from }, { viewport: v, clock: true, adapter: f.adapter }), to = f.to !== undefined ? +f.to : await page.evaluate(() => window.__review.end);
  await page.evaluate(inPage, { w: v.width, h: v.height, least: +f.least }); if (f.out) C.ensureDir(f.out); let found = 0;
  for (let beat = from; beat <= to + 1e-6; beat += +f.step) {
    await page.evaluate((v) => window.__review.hold(v), beat); await C.advance(page, beat); const r = await page.evaluate((p) => window.__fight(p), !!f.out); if (r.n < 0) { console.log(`beat ${beat}: nothing was drawn`); continue; } if (!r.who.length) continue; found++;
    console.log(`beat ${beat.toFixed(2)}: ${r.n} dots`); for (const e of r.who) console.log(`   ${e.n} at ${e.at}  on top by turns: ${e.top.join(' | ')}${e.top.length < 2 ? `  (there: ${e.all.join(' | ')})` : ''}`);
    if (r.url) fs.writeFileSync(`${f.out}${beat}${f.portrait ? '_p' : ''}.jpg`, Buffer.from(r.url.split(',')[1], 'base64'));
  }
  if (errors?.length) console.log(errors.slice(0, 3)); console.log(found ? `${found} pictures with toss-ups` : 'nothing found'); await b.close(); process.exit(found ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
