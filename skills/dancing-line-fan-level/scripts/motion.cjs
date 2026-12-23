#!/usr/bin/env node
// What moves. Two uses:
//  --beats 34,50     does the world move where there is no tap? The beat is held (line and camera stop), the world's own
//                    time goes on; two stills 0.8 s apart, and motiondiff.py says how much of the picture changed
//  --strip 22-24:0.1 a moment as a row of small frames (a tap's answer, a pickup, a change of scene): a still cannot show
//                    whether a movement is good, a strip can
//   node motion.cjs --url URL --beats 34,50 --out shots/mo_      node motion.cjs --url URL --strip 31-33.5:0.1 --out shots/front
//   options: --cols 6 (pictures in a row)  --keep (the single pictures of a strip; else only the sheet stays)  --size 960x540 (strip: 480x270)  --portrait  --gap 800 (ms)
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const { flags, beatList, size, launch, openGame, advance, wait, shoot, fromBar, ensureDir } = require('./common.cjs');

(async () => {
  const f = flags(process.argv.slice(2), { gap: '800' }); if (!f.url || !(f.beats || f.strip) || !f.out) { console.error('usage: node motion.cjs --url URL (--beats 34,50 | --strip 22-24:0.1) --out prefix'); process.exit(2); }
  ensureDir(f.out); const L = beatList(f.beats || f.strip), vp = f.size ? size(f.size) : f.portrait ? (f.strip ? size('195x422') : size('390x844')) : size(f.strip ? '480x270' : '960x540'), browser = await launch();
  const { page, errors } = await openGame(browser, f.url, { mute: true, auto: true, from: fromBar(L[0]), at: L[0], fixed: true }, { viewport: vp, adapter: f.adapter, clock: true }), files = [];
  for (const b of L) {
    await page.evaluate(b => window.__review.hold(b), b); await advance(page, b);
    if (f.strip) { files.push(`${f.out}_${b.toFixed(2).padStart(6, '0')}.jpg`); await shoot(page, files.at(-1)); continue; }
    await wait(page, 2000); const p = `${f.out}${b}_a.jpg`, q = `${f.out}${b}_b.jpg`; await shoot(page, p, 0.97); await wait(page, +f.gap); await shoot(page, q, 0.97); console.log(b, execFileSync('python3', [path.join(__dirname, 'motiondiff.py'), p, q], { encoding: 'utf8' }).trim());
  }
  await browser.close(); if (f.strip) { console.log(execFileSync('python3', [path.join(__dirname, 'sheet.py'), f.out + '.jpg', ...files, '--cols', f.cols || String((f.portrait ? [10, 9, 8, 7, 6] : [5, 6, 4]).find(n => files.length % n === 0) || (f.portrait ? 10 : 5))], { encoding: 'utf8' }).trim()); if (!f.keep) files.forEach(x => fs.unlinkSync(x)); } if (errors.length) console.log(errors.slice(0, 3));
})().catch(e => { console.error(e); process.exit(1); });
