#!/usr/bin/env node
// Plays by hand: taps with a person's error, falls where told, goes on from the last save point. And while it plays it
// watches the line: what has been drawn never moves, the head never slides sideways or back, and the camera never jerks.
//   node hand.cjs --url URL [--sd 35] [--bias 15] [--fall 20,45] [--from BAR] [--until BEAT] [--double 30]
//   sd, bias: how unsteady and how late the taps are, in ms (sd 35 is an ordinary player, 20 a good one)
//   fall: stop tapping there, let it fall, press the key again and go on.  double: a finger that bounces: two needless taps there, 80 ms apart
// Needs __review: renderer, camera, and line (the group whose meshes are the drawn line).
const { flags, beatList, launch, openGame, settle, state } = require('./common.cjs');

(async () => {
  const f = flags(process.argv.slice(2), { sd: '35', bias: '0', key: 'KeyF' }); if (!f.url) { console.error('usage: node hand.cjs --url URL [--sd 35] [--bias 15] [--fall 20,45]'); process.exit(2); }
  const browser = await launch(), { page, errors } = await openGame(browser, f.url, { mute: true, fixed: true, from: f.from }, { viewport: { width: 640, height: 360 }, adapter: f.adapter, clock: true });
  await page.waitForFunction(() => window.__review.ready(), null, { timeout: 110000, polling: 100 });
  await page.evaluate(({ sd, bias, falls, doubles, code }) => {
    const V = window.__review, C = window.__clock, spb = 60 / V.bpm, S = window.__hand = { sd, bias, falls, doubles, moved: 0, sideways: 0, back: 0, jump: 0, jerk: 0, jerkAt: 0, beside: 0, revived: [], seed: 5, tapped: -1e9 }; C.free = false;
    S.doubles = doubles.flatMap(b => { while (V.taps.some(t => t > b - 0.3 && t < b + 0.43)) b += 0.1; return [b, b + 0.13]; });   // never on a real tap: that would be a real mistake
    const rnd = () => { S.seed = S.seed * 16807 % 2147483647; return S.seed / 2147483647; }, gauss = () => (rnd() + rnd() + rnd() - 1.5) * 2; S.press = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', code }));
    const errs = new Map(), err = (t) => { if (!errs.has(t)) errs.set(t, (bias + Math.max(-110, Math.min(110, gauss() * sd))) / 1000 / spb); return errs.get(t); }, still = new Map(); let p = null, cp = null, cv = null, n = 0; S.clear = () => { p = cp = cv = null; n = 0; still.clear(); };
    S.frame = () => {
      const b = V.beat(), ms = 1000 / 60, next = V.taps.find(t => t + err(t) > S.tapped + 1e-6 && t + err(t) > b - 0.1), stop = S.falls[0];
      const at = next === undefined ? null : next + err(next), hit = (x) => x > b - 0.05 && x <= b + ms / 1000 / spb; let when = null;
      if (at !== null && hit(at) && !(stop !== undefined && at > stop)) when = at; else if (S.doubles.length && hit(S.doubles[0])) when = S.doubles.shift();
      if (when !== null) { S.tapped = when; const v = C.now(); C.set(v + Math.max(0, (when - b) * spb * 1000)); S.press(); C.set(v); }
      C.step(ms); if (V.state() !== 'play') { S.clear(); return; } const run = V.beat() !== b; if (!run) return; n++;
      const h = V.head(), q = V.pathAt(V.beat()); S.beside = Math.max(S.beside, Math.hypot(h.x - q.x, h.z - q.z));
      if (p) { const dx = h.x - p.x, dz = h.z - p.z; if (dx < -1e-6 || dz < -1e-6) S.back++; if (dx > 1e-6 && dz > 1e-6 && when === null && !V.taps.some(t => t > b && t <= V.beat())) S.sideways++; S.jump = Math.max(S.jump, Math.hypot(dx, dz)); } p = h;
      const c = V.camera.position; if (cp) { const v = [c.x - cp[0], c.y - cp[1], c.z - cp[2]]; if (cv) { const a = Math.hypot(v[0] - cv[0], v[1] - cv[1], v[2] - cv[2]); if (n > 40 && a > S.jerk) { S.jerk = a; S.jerkAt = +V.beat().toFixed(2); } } cv = v; } cp = [c.x, c.y, c.z];
      for (const m of V.line.children) { const k = [...m.position.toArray(), ...m.scale.toArray()].map(x => x.toFixed(5)).join(), w = still.get(m); if (!w || w[0] !== k) { if (w && w[1] > 3) S.moved++; still.set(m, [k, 0]); } else w[1]++; }
    };
  }, { sd: +f.sd, bias: +f.bias, falls: f.fall ? beatList(f.fall) : [], doubles: f.double ? beatList(f.double) : [], code: f.key });
  const press = async () => { await page.evaluate(() => window.__hand.press()); await settle(page); }; await press();
  const until = +f.until || 1e9; let g, tries = 0;
  for (;;) {
    g = await page.evaluate((until) => { const V = window.__review; for (let i = 0; i < 300 && V.state() === 'play' && V.beat() < until; i++) window.__hand.frame(); return { state: V.state(), beat: V.beat() }; }, until);
    if (g.state === 'play' && g.beat < until) continue; if (g.state === 'end' || g.beat >= until || tries++ > 12) break;
    const planned = await page.evaluate((b) => { const S = window.__hand; if (S.falls.length && b > S.falls[0] - 0.01) { S.falls.shift(); return true; } return false; }, g.beat); if (!planned) break;
    for (let i = 0; i < 40; i++) { await page.evaluate(() => { for (let k = 0; k < 6; k++) window.__clock.step(16.7); }); await settle(page); }      // (the fall, the card)
    await press(); await settle(page); const s = await state(page); await page.evaluate((b) => { window.__hand.revived.push(b); window.__hand.tapped = -1e9; window.__hand.clear(); }, s.beat);
  }
  const S = await page.evaluate(() => { const { moved, sideways, back, jump, jerk, jerkAt, beside, revived } = window.__hand; return { moved, sideways, back, jump: +jump.toFixed(3), jerk: +jerk.toFixed(4), jerkAt, beside: +beside.toFixed(2), revived }; }), e = await state(page); await browser.close();
  const ok = (e.state === 'end' || e.beat >= until) && !S.moved && !S.sideways && !S.back && !errors.length; console.log(JSON.stringify({ ...e, ...S, errors: errors.slice(0, 4) })); console.log(ok ? 'PASS' : 'FAIL'); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
