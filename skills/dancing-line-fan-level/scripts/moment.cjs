#!/usr/bin/env node
// Does a big moment land? A strip of pictures from 8 beats before it to 8 after, with what can be measured:
//   node moment.cjs --url URL --out shots/moment_ --at 72:bowl,120        beat, or beat:name of the thing that is the event
//   calm    how much less goes on in the picture before it than on the beat (1: just as much). Over 0.85: clear the 8 beats before it
//   light   how far the lightness of the whole picture goes from before to the beat. Calm and light both small: nothing opens
//   share   the thing's part of the picture on the beat, %, and where its middle is (0 left, 1 right). Under 8 %, or outside
//           0.25 to 0.75: it goes by at the side, and is scenery however large it was built
//   first   the first beat of the strip it can be seen on: a corner of it early makes one look forward to it
// The thing is found by its object's name; what is drawn by a shader (a comet in the sky) has none: look at the strip.
// Two or three a level. The numbers say what is missing, never that it is beautiful.
const { flags, size, launch, openGame, advance, fromBar, ensureDir } = require('./common.cjs'), fs = require('fs');
const inPage = ({ name, W }) => {
  const V = window.__review, cv = V.renderer.domElement, H = Math.round(W * innerHeight / innerWidth), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
  const shot = () => { window.__clock.step(0.01, true); g.drawImage(cv, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; }, A = shot(), url = c.toDataURL('image/jpeg', 0.9), L = new Float32Array(W * H); let mean = 0, busy = 0;
  for (let i = 0; i < W * H; i++) { L[i] = (0.2126 * A[i * 4] + 0.7152 * A[i * 4 + 1] + 0.0722 * A[i * 4 + 2]) / 255; mean += L[i] / W / H; } for (let y = 2; y < H; y++) for (let x = 2; x < W; x++) { const i = y * W + x; busy += (Math.abs(L[i] - L[i - 2]) + Math.abs(L[i] - L[i - 2 * W])) / W / H; }
  let share = null, mid = null; if (name) { const own = [], root = V.scene; root.traverse(o => { if (o.name === name && o.visible) own.push(o); }); share = 0; if (own.length) { own.forEach(o => { o.visible = false; }); const B = shot(); own.forEach(o => { o.visible = true; }); let n = 0, sx = 0; for (let i = 0; i < W * H; i++) if (Math.abs(A[i * 4] - B[i * 4]) + Math.abs(A[i * 4 + 1] - B[i * 4 + 1]) + Math.abs(A[i * 4 + 2] - B[i * 4 + 2]) > 30) { n++; sx += i % W; } share = +(n / W / H * 100).toFixed(1); mid = n ? +(sx / n / W).toFixed(2) : null; } }
  return { mean, busy, share, mid, url, W, H };
};
(async () => {
  const f = flags(process.argv.slice(2), { bpb: '4' }); if (!f.url || !f.out || !f.at) { console.error('usage: node moment.cjs --url URL --out prefix --at 72:name,120 [--portrait] [--adapter a.js]'); process.exit(2); }
  ensureDir(f.out); const list = f.at.split(',').map(s => { const [b, ...n] = s.split(':'); return { at: +b, name: n.join(':') || null }; }).sort((a, b) => a.at - b.at), browser = await launch(), STEP = [-8, -6, -4, -2, 0, 2, 4, 8], first = Math.max(0, list[0].at - 8), rows = []; let weak = 0;
  const open = () => openGame(browser, f.url, { mute: true, auto: true, fixed: true, from: fromBar(first, +f.bpb), at: first }, { viewport: f.portrait ? size('292x633') : size('640x360'), adapter: f.adapter, clock: true });
  const { page } = await open(), W = f.portrait ? 130 : 240, seen = new Map(), all = [...new Set(list.flatMap(m => STEP.map(s => m.at + s)))].filter(b => b >= 0).sort((a, b) => a - b);
  for (const b of all) { await page.evaluate(b => window.__review.hold && window.__review.hold(b), b); await advance(page, b); for (const m of list) if (STEP.includes(b - m.at)) seen.set(m.at + '|' + (b - m.at), await page.evaluate(inPage, { name: m.name, W })); }
  for (const m of list) {
    const P = STEP.map(s => ({ s, ...(seen.get(m.at + '|' + s) || {}) })).filter(p => p.url), on = P.find(p => p.s === 0), before = P.filter(p => p.s < 0); if (!on) continue; const avg = (k) => before.reduce((a, p) => a + p[k], 0) / Math.max(1, before.length), calm = avg('busy') / on.busy, light = Math.abs(on.mean - avg('mean')), says = [];
    if (before.length && calm > 0.85 && light < 0.12) says.push('nothing opens: as much goes on before it as on it'); if (m.name) { const best = P.filter(p => p.s >= 0 && p.s <= 4).reduce((a, p) => (p.share > a.share ? p : a), on), from = P.find(p => p.share > 0.3); if (best.share < 8) says.push('small in the picture'); if (best.mid !== null && (best.mid < 0.25 || best.mid > 0.75)) says.push('beside the way, not in front'); m.text = `share ${best.share} % at ${best.mid}, first seen ${from ? from.s : '-'} beats`; }
    weak += says.length > 0; rows.push(P); console.log(`beat ${m.at}${m.name ? ' ' + m.name : ''}: calm ${calm.toFixed(2)}, light ${light.toFixed(2)}${m.text ? ', ' + m.text : ''}${says.length ? '   LOOK: ' + says.join('; ') : ''}`);
  }
  const url = await page.evaluate(async (rows) => { const { W: w, H: h } = rows[0][0], c = document.createElement('canvas'); c.width = 8 * (w + 4); c.height = rows.length * (h + 18); const g = c.getContext('2d'); g.fillStyle = '#16161a'; g.fillRect(0, 0, c.width, c.height); g.font = '12px sans-serif'; for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) { const p = rows[j][i], im = new Image(); im.src = p.url; await im.decode(); g.drawImage(im, i * (w + 4), j * (h + 18) + 16); g.fillStyle = p.s ? '#cfd2d8' : '#ffb0cc'; g.fillText((p.s > 0 ? '+' : '') + p.s, i * (w + 4) + 3, j * (h + 18) + 12); } return c.toDataURL('image/jpeg', 0.9); }, rows);
  await browser.close(); const file = `${f.out}${f.portrait ? 'p_' : ''}strip.jpg`; fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log(`${rows.length} moments, ${weak} to look at; ${file}`);
})().catch(e => { console.error(e); process.exit(2); });
