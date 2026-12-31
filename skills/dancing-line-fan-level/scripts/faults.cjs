#!/usr/bin/env node
// Breaks the opening on purpose, one fault at a time, each in a fresh browser: does the opening picture still come, and does one tap still begin the
// song? A level that opens on every healthy machine may stand at 99 % for ever on a phone, and nobody will tell you why.
//   node faults.cjs --url URL [--only song,card] [--limit 25]
// limit: seconds to the opening picture. The level aims at 10; a machine without a graphics card needs longer to draw and build.
// Real time, so run it alone. Written for the starter (its #title, #anew and __review); a new thing that is waited for gets a new line in FAULTS.
const { flags, launch, withFlags } = require('./common.cjs');
const wav = () => { const n = 44100 * 50, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(44100, 24); b.writeUInt32LE(88200, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b; };
const song = async (p, answer) => { await p.route('**/chart.json', async r => { const a = await r.fetch(), j = await a.json(); j.audio = { ...j.audio, file: 'fault.wav' }; await r.fulfill({ response: a, json: j }); }); let n = 0; await p.route('**/fault.wav', r => answer(r, ++n)); };
const lose = () => document.getElementById('cv').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
const FAULTS = {
  none: { say: 'nothing is wrong' },
  link: { say: 'the address was passed on and has things added to it', q: { from: 'singlemessage', fbclid: 'x1', at: 'x' } },
  song: { say: 'the song never comes', set: (p) => song(p, () => {}) },
  late: { say: 'the song stalls and comes at the second try, after the tap', q: { auto: true }, set: (p) => song(p, async (r, n) => { if (n < 2) return; await p.waitForFunction(() => window.__review && __review.state() === 'play', null, { timeout: 60000 }); r.fulfill({ body: wav(), contentType: 'audio/wav' }); }), then: async (p) => p.evaluate(async () => { const m = __review.music, at = () => m.beatAt(performance.now()), t = performance.now(); let b = at(), n = t, most = 0; for (let after = 0; after < 5 && performance.now() - t < 20000;) { await new Promise(r => setTimeout(r, 10)); const c = at(), k = performance.now(); most = Math.max(most, Math.abs(c - b - (k - n) / 60000 * __review.bpm)); b = c; n = k; if (m.src) after++; } return !m.src ? 'the song never joined in' : most > 0.15 ? `the line jumped ${most.toFixed(2)} beats when the song joined in` : null; }) },
  sound: { say: 'the browser never lets the sound begin', set: (p) => p.addInitScript(() => { AudioContext.prototype.resume = () => new Promise(() => {}); }) },
  card: { say: 'the graphics card never says that a program is ready', set: (p) => p.addInitScript(() => { const P = WebGL2RenderingContext.prototype, was = P.getProgramParameter; P.getProgramParameter = function (g, k) { return k === 0x91B1 ? false : was.call(this, g, k); }; const x = P.getExtension; P.getExtension = function (n) { return x.call(this, n) || (n === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: 0x91B1 } : null); }; }) },
  lost: { say: 'the card is taken away while the level loads', after: async (p) => { await p.waitForFunction(() => window.__review && __review.renderer.info.programs.length > 20, null, { timeout: 60000 }); await p.evaluate(lose); await p.waitForEvent('load'); } },
  lost2: { say: 'the card is taken away on the title', ready: async (p) => { await p.evaluate(lose); await p.waitForEvent('load'); } },
  file: { say: 'one script fails once', set: async (p) => { let n = 0; await p.route('**/engine/world.js', r => n++ ? r.continue() : r.abort()); } },
  gone: { say: 'one script never works: the player gets a button', set: (p) => p.route('**/engine/world.js', r => r.abort()), button: true },
};
(async () => {
  const f = flags(process.argv.slice(2), { limit: '25' }); if (!f.url) { console.error('usage: node faults.cjs --url URL [--only song,card] [--limit 25]'); process.exit(2); }
  let bad = 0; for (const k of f.only ? f.only.split(',') : Object.keys(FAULTS)) {
    const F = FAULTS[k], b = await launch(), p = await b.newPage({ viewport: { width: 480, height: 270 } }), say = [], up = () => p.waitForSelector('#title.ready', { timeout: 120000 }); let wrong = null, secs, t0 = Date.now();
    try {
      if (F.set) await F.set(p); await p.goto(withFlags(f.url, F.q || {}), { waitUntil: 'commit' }); if (F.after) await F.after(p);
      if (F.button) { await p.waitForSelector('#anew:not([hidden])', { timeout: 60000 }); say.push('the button is there'); }
      else {
        await up(); if (F.ready) { await F.ready(p); t0 = Date.now(); await up(); } secs = (Date.now() - t0) / 1000; say.push(`opening picture after ${secs.toFixed(1)} s, ${await p.evaluate(() => __review.left())} things left to do behind it`); if (secs > +f.limit) wrong = 'too late'; await p.waitForTimeout(300);
        const ms = await p.evaluate(async () => { const t = performance.now(), b = __review.beat(); document.getElementById('cv').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' })); while (!(__review.beat() > b) && performance.now() - t < 20000) await new Promise(r => setTimeout(r, 5)); return __review.beat() > b ? performance.now() - t : null; });
        say.push(ms === null ? 'the tap did not begin it' : `the line runs ${Math.round(ms)} ms after the tap`); if (ms === null || ms > 1500) wrong = wrong || 'the tap was a second wait';
        if (F.then && !wrong) wrong = await F.then(p);
      }
    } catch (e) { wrong = String(e.message).split('\n')[0]; }
    if (wrong) bad++; console.log(`${wrong ? 'WRONG' : 'ok   '} ${k}: ${F.say}: ${say.join('; ')}${wrong ? ' | ' + wrong : ''}`); await b.close();
  }
  console.log(`${bad} faults the level does not get over`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
