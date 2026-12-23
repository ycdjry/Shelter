#!/usr/bin/env node
// Stills at chosen beats, each with numbers (line width, head position, beats of the way in sight, what hides it, a rough
// count of things in view). Things the level could
// find no room for are listed too: a picture does not show what is not there. The game plays itself from a bar or two before the first beat to the last, on our own clock,
// and only the beats asked for are drawn: twenty stills take about as long as one.
//
//   node stills.cjs --url http://localhost:8765/game/ --beats 12,40.5,96 --out shots/r5_
//   node stills.cjs --url ... --beats 0-32:4 --out shots/r5_ --portrait
//   options: --size 1280x720  --portrait (390x844)  --scale 2  --bpb 4  --each (a fresh page for every beat, for a game
//            whose ?at cannot be moved on with __review.hold)  --cam "x,y,z,lx,ly,lz,fov" (look at one thing up close)
//            --adapter my-adapter.js (builds window.__review for a game that has none)
const fs = require('fs');
const path = require('path');
const { flags, beatList, size, launch, openGame, advance, shoot, fromBar, missed, ensureDir } = require('./common.cjs');

(async () => {
  const f = flags(process.argv.slice(2), { size: '1280x720', bpb: '4' });
  if (!f.url || !f.beats || !f.out) { console.error('usage: node stills.cjs --url URL --beats 12,40.5 --out prefix [--portrait] [--adapter a.js]'); process.exit(2); }
  const beats = beatList(f.beats).sort((a, b) => a - b), vp = f.portrait ? size('390x844') : size(f.size), tag = f.portrait ? '_p' : ''; ensureDir(f.out);
  const browser = await launch(), all = [];
  const groups = f.each ? beats.map(b => [b]) : [beats]; for (const group of groups) {
    const { page, errors } = await openGame(browser, f.url, { mute: true, auto: true, debug: true, from: fromBar(group[0], +f.bpb), at: group[0], fixed: true }, { viewport: vp, scale: +f.scale || 1, adapter: f.adapter, clock: true });
    await page.addScriptTag({ path: path.join(__dirname, 'metrics.js') });
    if (f.cam) await page.evaluate((c) => window.__review.camOverride({ pos: c.slice(0, 3), look: c.slice(3, 6), fov: c[6] }), f.cam.split(',').map(Number));
    for (const bt of group) {
      await page.evaluate(b => window.__review.hold && window.__review.hold(b), bt); await advance(page, bt);
      const file = `${f.out}${bt}${tag}.jpg`; await shoot(page, file);
      const m = await page.evaluate(() => { const i = window.__review.renderer && window.__review.renderer.info.render; try { return { ...window.__reviewMetrics(), ...(i ? { triangles: i.triangles } : {}) }; } catch (e) { return { error: e.message }; } });
      const row = { at: bt, file, ...m, errors: errors.splice(0) }; all.push(row); console.log(JSON.stringify(row));
    }
    if (group === groups[0]) await missed(page); await page.close();
  }
  await browser.close();
  fs.writeFileSync(`${f.out}metrics${tag}.json`, JSON.stringify(all, null, 1));
  const broke = [...new Set(all.flatMap(r => r.errors))]; if (broke.length) console.log(`\npage and shader errors:\n${broke.join('\n')}`);
  const bad = all.filter(r => !r.error && (r.lwPct < 4 || r.lwPct > 9 || r.head[1] < 0.45 || r.head[1] > 0.65 || (r.aheadS !== null ? r.aheadS < 2 : r.ahead < 3) || r.headHiddenBy || r.hidden2 > 0));      // (what the numbers should be: README.md)
  console.log(`\n${all.length} stills, ${bad.length} outside the line/head/ahead thresholds` + (bad.length ? ': ' + bad.map(r => r.at).join(', ') : ''));
})().catch(e => { console.error(e); process.exit(1); });
