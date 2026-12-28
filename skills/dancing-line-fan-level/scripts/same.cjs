#!/usr/bin/env node
// Is the level after a fall the same as before? It notes the state of everything in the scene at a starting point, plays
// on, goes back, and compares. Whatever differs is something the rewind did not know about: put it in held().
// Then the same with pictures: the whole level is drawn every few beats, put back, and drawn again. A level can be the same thing for thing and still
// stand in white glare after a fall (what is made only when it is first drawn, the rewind never heard of: make it while the level is built).
// Any picture that is one white, one black sheet is named as well.
//   node same.cjs --url URL [--at 12] [--play 30] [--every 6] [--out shots/same_ (the pairs that differ)]
// Needs __review.reset(beat): put the level back and stand at that beat.
const { flags, launch, openGame, advance, settle, ensureDir } = require('./common.cjs'), fs = require('fs');

// the picture just drawn, in 32 by 18 patches: what sways in the wind evens out, a wrong light does not
const patches = () => { window.__clock.free = false; window.__clock.step(0.01, true); const k = document.querySelector('canvas'), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 32; c.height = 18; g.imageSmoothingQuality = 'high'; g.drawImage(k, 0, 0, 32, 18); return { p: [...g.getImageData(0, 0, 32, 18).data].filter((_, i) => i % 4 < 3), url: k.toDataURL('image/jpeg', 0.8) }; };
async function twice(browser, f) {
  const { page } = await openGame(browser, f.url, { mute: true, auto: true, fixed: true, at: 0 }, { viewport: { width: 480, height: 270 }, adapter: f.adapter, clock: true }), { from, to } = await page.evaluate(() => ({ from: Math.max(0, window.__review.start ?? 0), to: window.__review.end })), B = [], runs = [[], []], says = []; for (let b = from; b < to; b += +f.every) B.push(b);
  for (const L of runs) { for (const b of B) { await page.evaluate(b => window.__review.hold(b), b); await advance(page, b); L.push(await page.evaluate(patches)); } if (L === runs[0]) { await page.evaluate(b => { window.__review.hold(b); window.__review.reset(b); }, from); const s = await page.evaluate(() => window.__review.state()); if (s !== 'play') { await page.keyboard.press('f'); await settle(page); } } } await page.close();
  B.forEach((b, i) => { const [a, z] = [runs[0][i], runs[1][i]], n = a.p.length / 3; let off = 0; for (let k = 0; k < n; k++) if ([0, 1, 2].reduce((s, c) => s + Math.abs(a.p[k * 3 + c] - z.p[k * 3 + c]), 0) > 45) off++; for (const [q, when] of [[a, ''], [z, ' after going back']]) { const lo = Math.min(...q.p), hi = Math.max(...q.p); if (hi < 14) says.push(`beat ${b}${when}: all black`); if (lo > 225) says.push(`beat ${b}${when}: all white`); }
    if (off / n > 0.06) { says.push(`beat ${b}: ${Math.round(off / n * 100)} % of the picture is different after going back`); if (f.out) { ensureDir(f.out); [a, z].forEach((q, j) => fs.writeFileSync(`${f.out}${b}_${j ? 'after' : 'before'}.jpg`, Buffer.from(q.url.split(',')[1], 'base64'))); } } });
  return { n: B.length, says };
}

(async () => {
  const f = flags(process.argv.slice(2), { at: '12', play: '30', every: '6' }); if (!f.url) { console.error('usage: node same.cjs --url URL [--at 12] [--play 30]'); process.exit(2); }
  const b = +f.at, browser = await launch(), pictures = twice(browser, f), { page, errors } = await openGame(browser, f.url, { mute: true, auto: true, fixed: true, from: Math.floor(b / 4) + 1 }, { viewport: { width: 480, height: 270 }, adapter: f.adapter, clock: true });
  await page.waitForFunction(() => window.__review.ready(), null, { timeout: 110000, polling: 100 });
  const dump = (b) => page.evaluate((b) => { window.__clock.free = false; const V = window.__review; V.reset(b); V.scene.updateMatrixWorld(true); const skip = new Set(); for (const o of V.ignore || []) o.traverse(x => skip.add(x)); const out = {}, r = (a) => Array.from(a, x => Math.round(x * 1000) / 1000).join();
    const hash = (a) => { let h = 7; for (let i = 0; i < a.length; i++) h = Math.imul(h ^ Math.round(a[i] * 1000), 16777619); return h; };
    V.scene.traverse(o => { if (skip.has(o)) return; let n = o, name = ''; while (n && !name) { name = n.name || (n.userData && n.userData.id) || ''; n = n.parent; }
      out[`${o.id} ${name || o.type}`] = [r(o.matrixWorld.elements), o.visible, o.isInstancedMesh ? hash(o.instanceMatrix.array) + '/' + o.count : '', [].concat(o.material || []).map(m => [m.opacity, m.emissiveIntensity, m.color && m.color.getHex(), m.emissive && m.emissive.getHex()].join('/')).join(';')]; }); return out; }, b);
  const first = await dump(b), again = await dump(b); await page.keyboard.press('f'); await settle(page); const g = await advance(page, b + +f.play); const after = await dump(b);
  const diff = (a, c) => Object.keys({ ...a, ...c }).filter(k => JSON.stringify(a[k]) !== JSON.stringify(c[k])), noise = new Set(diff(first, again)), bad = diff(first, after).filter(k => !noise.has(k)), seen = await pictures; await browser.close();
  console.log(`${Object.keys(first).length} things, played from ${b} to ${g.beat.toFixed(1)}, back at ${b}: ${bad.length} differ` + (noise.size ? ` (${noise.size} differ even without playing)` : '')); for (const k of bad.slice(0, 20)) { const i = first[k] && after[k] ? first[k].findIndex((v, i) => JSON.stringify(v) !== JSON.stringify(after[k][i])) : -1; console.log('  ', k, i < 0 ? (first[k] ? 'is gone' : 'is new') : ['place', 'visible', 'copies', 'material'][i]); }
  for (const s of seen.says) console.log('   ' + s); console.log(`${seen.n} pictures drawn, put back and drawn again: ${seen.says.length ? seen.says.length + ' things wrong' : 'the same'}`);
  if (errors.length) console.log(errors.slice(0, 4)); process.exit(bad.length || seen.says.length || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
