// Shared bits for the review scripts: a tiny flag parser, a headless browser that can draw WebGL
// without a GPU, opening the game with the review URL flags, and waiting for a beat.
const path = require('path');
const fs = require('fs');

function flags(argv, defaults = {}) {
  const out = { ...defaults, _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { out._.push(a); continue; }
    const k = a.slice(2), n = argv[i + 1];
    if (n === undefined || n.startsWith('--')) out[k] = true; else { out[k] = n; i++; }
  }
  return out;
}

// "12,40.5,96" or "12-20:2" (from 12 to 20 every 2)
function beatList(s) {
  const out = [];
  for (const part of String(s).split(',')) {
    const m = part.match(/^(-?[\d.]+)-(-?[\d.]+)(?::([\d.]+))?$/);
    if (m) { const a = +m[1], b = +m[2], st = +(m[3] || 1); for (let x = a; x <= b + 1e-9; x += st) out.push(+x.toFixed(4)); }
    else if (part.trim()) out.push(+part);
  }
  return out;
}

function size(s, fallback) { const m = String(s || fallback).match(/^(\d+)x(\d+)$/); return { width: +m[1], height: +m[2] }; }

async function launch() {
  const { chromium } = require('playwright');
  // SwiftShader: WebGL on a machine with no GPU. Slow to draw, so the scripts draw only what they look at
  return chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
}

// The page's own time, in our hands: performance.now, requestAnimationFrame, event times and long timers follow a clock
// that we step. Between two stills nothing is drawn, so a minute of play takes seconds, and every run is the same run.
//   __clock.free   it runs by itself (while loading)      __clock.step(ms, draw)   one frame
function clockScript(step) {
  let vt = 1000, q = [], id = 0, timers = []; const realST = window.setTimeout.bind(window), realCT = window.clearTimeout.bind(window), C = window.__clock = { free: true, draw: true, now: () => vt, set: (v) => { vt = v; } };
  performance.now = () => vt; window.requestAnimationFrame = (f) => { q.push([++id, f]); return id; }; window.cancelAnimationFrame = (i) => { q = q.filter(e => e[0] !== i); };
  window.setTimeout = (f, d = 0, ...a) => { if (d < 100) return realST(f, d, ...a); const i = 'v' + (++id); timers.push([vt + d, f, a, i]); return i; }; window.clearTimeout = (i) => { if (typeof i === 'string') timers = timers.filter(e => e[3] !== i); else realCT(i); };
  Object.defineProperty(Event.prototype, 'timeStamp', { get() { return vt; } });
  C.step = (d = step, draw = false) => { C.draw = draw; vt += d; const due = timers.filter(e => e[0] <= vt); timers = timers.filter(e => e[0] > vt); for (const e of due) e[1](...e[2]); const L = q; q = []; for (const e of L) e[1](vt); C.draw = true; };
  const ch = new MessageChannel(); ch.port1.onmessage = () => { if (C.free) C.step(step, true); realST(() => ch.port2.postMessage(0), 1); }; ch.port2.postMessage(0);
}
// plays on (nothing drawn) until the beat, or until the game stops playing; returns the last beat and state seen
async function advance(page, beat, step = 1000 / 30) {
  for (;;) {
    const g = await page.evaluate(({ beat, step }) => { const R = window.__review, C = window.__clock, st = () => R.state ? R.state() : 'play'; C.free = false; let n = 0; while (n++ < 60 && R.beat() < beat - 0.01 && ['play', 'starting'].includes(st())) C.step(step); return { beat: R.beat(), state: st() }; }, { beat, step });
    if (g.beat >= beat - 0.01 || !['play', 'starting'].includes(g.state)) return g;
  }
}
// draws one frame and keeps the picture (the canvas alone, without the screens on it)
async function shoot(page, file, quality = 0.9) {
  const url = await page.evaluate((k) => { window.__clock.free = false; const r = window.__review && window.__review.renderer; if (r) { r.info.autoReset = false; r.info.reset(); } window.__clock.step(0.01, true); return document.querySelector('canvas').toDataURL('image/jpeg', k); }, quality);
  fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
}

function withFlags(url, q) {
  const parts = Object.entries(q).filter(([, v]) => v !== undefined && v !== null && v !== false).map(([k, v]) => v === true ? k : `${k}=${v}`);
  return url + (url.includes('?') ? '&' : '?') + parts.join('&');
}

// how long a level may take to open, in ms (OPEN_MS=280000 for a big one while others load on the same machine)
const PATIENCE = +process.env.OPEN_MS || 110000;
// opens the game; resolves once window.__review is there (an adapter script, if given, builds it)
async function openGame(browser, url, q, o = {}) {
  const page = await browser.newPage({ viewport: o.viewport || { width: 1280, height: 720 }, deviceScaleFactor: o.scale || 1, ...(o.touch ? { hasTouch: true, isMobile: true } : {}) });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e.message).slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  if (o.clock) await page.addInitScript(clockScript, 1000 / 30);
  if (o.adapter) await page.addInitScript({ path: path.resolve(o.adapter) });
  // (an error while the level is built would else be waited for in silence)
  let broke; const broken = new Promise((_, no) => { broke = (e) => no(new Error('the page broke while loading: ' + (e.stack || e.message))); }); broken.catch(() => {}); page.on('pageerror', broke); const until = (p) => Promise.race([p, broken]);
  await page.goto(withFlags(url, q));
  await until(page.waitForFunction(() => window.__review && window.__review.scene && window.__review.camera, null, { timeout: o.timeout || PATIENCE, polling: 100 }));
  if (o.clock) {        // (no drawing between the pictures we want)
    await page.evaluate(() => { const R = window.__review.renderer; if (!R || R.__own) return; R.__own = R.render.bind(R); R.render = (...a) => { if (window.__clock.draw) R.__own(...a); }; });
    await until(page.waitForFunction(() => { const V = window.__review, s = V.state ? V.state() : 'play'; return s !== 'load' && s !== 'loading'; }, null, { timeout: PATIENCE, polling: 100 }));
  }
  page.off('pageerror', broke);
  return { page, errors };
}

// lets the world's own time go on by so many ms, nothing drawn (with the beat held: only wind, water and answers move)
const wait = (page, ms, step = 1000 / 30) => page.evaluate(({ ms, step }) => { window.__clock.free = false; for (let t = 0; t < ms; t += step) window.__clock.step(step); }, { ms, step });
// real time for the page's promises to run (a start waits for one)
const settle = (page) => page.evaluate(async () => { for (let i = 0; i < 6; i++) { await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); window.__clock.step(1); } });
const state = (page) => page.evaluate(() => { const R = window.__review; return { beat: +R.beat().toFixed(3), state: R.state ? R.state() : 'play', gems: R.gems ? R.gems() : null, crowns: R.crowns ? R.crowns() : null, fails: R.fails ? R.fails() : null }; });

const fromBar = (beat, bpb = 4, lead = 2.5) => Math.max(1, Math.floor((beat - lead) / bpb) + 1);

function ensureDir(prefix) { const d = prefix.endsWith('/') ? prefix : path.dirname(prefix); fs.mkdirSync(d, { recursive: true }); }

// what the level wanted to set out and could find no room for (world.js group)
const missed = async (page) => { const L = await page.evaluate(() => window.__review.missed ? window.__review.missed() : []); for (const m of L) console.log(`no room for ${m.what}: ${m.place}, beat ${m.beat}, ${m.side} m from the way. Move it, make it smaller, or give it more reach`); return L; };
module.exports = { flags, beatList, size, launch, withFlags, openGame, advance, shoot, wait, settle, state, fromBar, missed, ensureDir };
