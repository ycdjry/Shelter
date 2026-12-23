#!/usr/bin/env node
// Does every tap get an answer? For each corner the beat is held just before it, and everything near the corner (place,
// turn, size, visibility, opacity, colour, glow; each copy of an instanced mesh by itself) is noted twice, a moment apart: that is what moves anyway (wind, breathing
// lights). Then the hold moves to just after the corner, the tap happens, and it is noted twice again: what moves now and
// did not before is the answer. (Something the beat itself sets going can pass for one: the check finds taps with no
// answer, it does not prove a good one. Answers drawn by a shader alone are not seen: look at those by eye.)
//   node tapcheck.cjs --url http://localhost:8765/game/ [--bars 1-8] [--radius 11] [--adapter a.js]
const { flags, launch, openGame, advance, wait, state, fromBar } = require('./common.cjs');

(async () => {
  const f = flags(process.argv.slice(2), { bars: '1-999', radius: '11', bpb: '4' }); if (!f.url) { console.error('usage: node tapcheck.cjs --url URL [--bars 1-8] [--adapter a.js]'); process.exit(2); }
  const [b0, b1] = f.bars.split('-').map(Number), lo = (b0 - 1) * +f.bpb, hi = (b1 || b0) * +f.bpb, browser = await launch(), at = Math.max(0, lo - 0.6);
  const { page, errors } = await openGame(browser, f.url, { mute: true, auto: true, from: fromBar(at + 2.5, +f.bpb), at, fixed: true }, { viewport: { width: 320, height: 180 }, adapter: f.adapter, clock: true });
  const taps = (await page.evaluate(() => window.__review.taps.slice())).filter(b => b >= lo && b < hi), rows = []; await advance(page, at);
  const near = (bt) => page.evaluate(({ bt, R }) => {
    const V = window.__review, { THREE, scene } = V, c = V.pathAt(bt), out = {}, m4 = new THREE.Matrix4(), ic = new THREE.Color(), p = new THREE.Vector3(), skip = new Set(), r3 = (a) => Array.from(a, x => Math.round(x * 200) / 200).join(); for (const o of V.ignore || []) if (o) o.traverse(x => skip.add(x)); scene.updateMatrixWorld();
    scene.traverse(o => { if (skip.has(o) || !(o.isMesh || o.isPoints || o.isSprite)) return; let q = o, name = ''; while (q && !name) { name = q.name || (q.userData && q.userData.id) || ''; q = q.parent; } const id = (name || o.type) + '#' + o.id;
      const look = [].concat(o.material || []).map(m => [m.opacity, m.emissiveIntensity, m.color && m.color.getHex(), m.emissive && m.emissive.getHex()].join('/')).join(';');
      if (o.isInstancedMesh && o.count <= 4000) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); p.setFromMatrixPosition(m4); if (Math.hypot(p.x - c.x, p.z - c.z) < R) out[id + ':' + i] = r3(m4.elements) + o.visible + look + (o.instanceColor ? (o.getColorAt(i, ic), r3(ic.toArray())) : ''); } return; }
      o.getWorldPosition(p); if (Math.hypot(p.x - c.x, p.z - c.z) < R) out[id] = r3(o.matrixWorld.elements) + o.visible + look; }); for (const [i, l] of ((V.world && V.world.lamps && V.world.lamps.L) || []).entries()) if (Math.hypot(l.x - c.x, l.z - c.z) < R) out['lamp light#' + i] = r3([l.st.k]); return out; }, { bt, R: +f.radius });
  const diff = (a, b) => Object.keys({ ...a, ...b }).filter(k => a[k] !== b[k]), hold = async (b) => { await page.evaluate(b => window.__review.hold(b), b); await advance(page, b); };
  for (const c of taps) {
    await hold(c - 0.04); await wait(page, 200); const a0 = await near(c); await wait(page, 200); const a1 = await near(c); await hold(c + 0.12); const e0 = await near(c); await wait(page, 200); const e1 = await near(c);
    const anyway = new Set(diff(a0, a1)), answer = diff(e0, e1).filter(k => !anyway.has(k)), s = (await state(page)).state; rows.push({ beat: c, n: answer.length, what: [...new Set(answer.map(k => k.split('#')[0]))].slice(0, 5) }); console.log(JSON.stringify(rows.at(-1))); if (s !== 'play') break;
  }
  await browser.close(); const none = rows.filter(r => !r.n); console.log(`\n${rows.length - none.length} of ${rows.length} taps answered` + (none.length ? `; look at these by eye: ${none.map(r => r.beat).join(', ')}` : '') + (errors.length ? `\npage errors: ${errors.slice(0, 3).join(' | ')}` : ''));
})().catch(e => { console.error(e); process.exit(1); });
