#!/usr/bin/env node
// Is the level after a fall the same as before? It notes the state of everything in the scene at a starting point, plays
// on, goes back, and compares. Whatever differs is something the rewind did not know about: put it in held().
//   node same.cjs --url URL [--at 12] [--play 30]
// Needs __review.reset(beat): put the level back and stand at that beat.
const { flags, launch, openGame, advance, settle } = require('./common.cjs');

(async () => {
  const f = flags(process.argv.slice(2), { at: '12', play: '30' }); if (!f.url) { console.error('usage: node same.cjs --url URL [--at 12] [--play 30]'); process.exit(2); }
  const b = +f.at, browser = await launch(), { page, errors } = await openGame(browser, f.url, { mute: true, auto: true, fixed: true, from: Math.floor(b / 4) + 1 }, { viewport: { width: 480, height: 270 }, adapter: f.adapter, clock: true });
  await page.waitForFunction(() => window.__review.ready(), null, { timeout: 110000, polling: 100 });
  const dump = (b) => page.evaluate((b) => { window.__clock.free = false; const V = window.__review; V.reset(b); V.scene.updateMatrixWorld(true); const skip = new Set(); for (const o of V.ignore || []) o.traverse(x => skip.add(x)); const out = {}, r = (a) => Array.from(a, x => Math.round(x * 1000) / 1000).join();
    const hash = (a) => { let h = 7; for (let i = 0; i < a.length; i++) h = Math.imul(h ^ Math.round(a[i] * 1000), 16777619); return h; };
    V.scene.traverse(o => { if (skip.has(o)) return; let n = o, name = ''; while (n && !name) { name = n.name || (n.userData && n.userData.id) || ''; n = n.parent; }
      out[`${o.id} ${name || o.type}`] = [r(o.matrixWorld.elements), o.visible, o.isInstancedMesh ? hash(o.instanceMatrix.array) + '/' + o.count : '', [].concat(o.material || []).map(m => [m.opacity, m.emissiveIntensity, m.color && m.color.getHex(), m.emissive && m.emissive.getHex()].join('/')).join(';')]; }); return out; }, b);
  const first = await dump(b), again = await dump(b); await page.keyboard.press('f'); await settle(page); const g = await advance(page, b + +f.play); const after = await dump(b);
  const diff = (a, c) => Object.keys({ ...a, ...c }).filter(k => JSON.stringify(a[k]) !== JSON.stringify(c[k])), noise = new Set(diff(first, again)), bad = diff(first, after).filter(k => !noise.has(k)); await browser.close();
  console.log(`${Object.keys(first).length} things, played from ${b} to ${g.beat.toFixed(1)}, back at ${b}: ${bad.length} differ` + (noise.size ? ` (${noise.size} differ even without playing)` : '')); for (const k of bad.slice(0, 20)) { const i = first[k] && after[k] ? first[k].findIndex((v, i) => JSON.stringify(v) !== JSON.stringify(after[k][i])) : -1; console.log('  ', k, i < 0 ? (first[k] ? 'is gone' : 'is new') : ['place', 'visible', 'copies', 'material'][i]); }
  if (errors.length) console.log(errors.slice(0, 4)); process.exit(bad.length || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
