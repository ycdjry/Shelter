#!/usr/bin/env node
// Two runs of the whole level (or from a bar), on our own clock, so a five-minute level takes well under a minute:
//  1. auto: it must reach the end with no fails, every gem taken and no errors;
//  2. no taps: started with one key press and then left alone, it must fail soon after the first corner
//     (if it doesn't, the level can be "played" without playing).
//   node playthrough.cjs --url http://localhost:8765/game/ [--from 1] [--out shots/run_ --every 20 (beats)]
//   options: --size 640x360  --key f  --adapter a.js  --skip-notap
const { flags, size, launch, openGame, advance, settle, state, shoot, missed, ensureDir } = require('./common.cjs');

(async () => {
  const f = flags(process.argv.slice(2), { size: '640x360', key: 'f' });
  if (!f.url) { console.error('usage: node playthrough.cjs --url URL [--from BAR] [--out prefix] [--adapter a.js]'); process.exit(2); }
  const vp = size(f.size), out = f.out || null; if (out) ensureDir(out);
  const browser = await launch(), from = f.from ? (+f.from - 1) * 4 : -1e9, ready = (page) => page.waitForFunction(() => { const R = window.__review; return R.ready ? R.ready() : R.state() === 'title'; }, null, { timeout: 110000, polling: 100 });
  const go = async (q) => { const o = await openGame(browser, f.url, { mute: true, fixed: true, from: f.from, ...q }, { viewport: vp, adapter: f.adapter, clock: true }); await ready(o.page); await o.page.evaluate(() => { window.__clock.free = false; }); await o.page.keyboard.press(f.key); await settle(o.page); return o; };
  let auto, none = { ok: true };
  { const t0 = Date.now(), { page, errors } = await go({ auto: true }), taps = await page.evaluate(() => window.__review.taps), last = taps[taps.length - 1];
    let g = await state(page), n = g.beat; while (['play', 'starting'].includes(g.state) && n < last + 400) { n = Math.max(n, g.beat) + (+f.every || 20); await advance(page, n); g = await state(page); if (out && g.state === 'play') await shoot(page, `${out}${n}.jpg`); }
    auto = { ok: g.state === 'end' && !g.fails && (!g.gems || g.gems.got === g.gems.total) && !errors.length, ...g, seconds: Math.round((Date.now() - t0) / 1000), errors: errors.slice(0, 6) }; console.log('auto  ', JSON.stringify(auto)); await missed(page); await page.close(); }
  if (!f['skip-notap']) { const { page, errors } = await go({}), first = await page.evaluate((b) => window.__review.taps.find(t => t > b), from); await advance(page, first + 3); const g = await state(page), after = +(g.beat - first).toFixed(2);
    none = { ok: g.state !== 'play' && g.state !== 'end' && after <= 1, ...g, firstCorner: first, failedAfterCorner: after, errors: errors.slice(0, 6) }; console.log('no-tap', JSON.stringify(none)); await page.close(); }
  await browser.close(); console.log(`\nauto ${auto.ok ? 'PASS' : 'FAIL'}` + (f['skip-notap'] ? '' : `, no-tap ${none.ok ? 'PASS' : 'FAIL'}`)); process.exit(auto.ok && none.ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
