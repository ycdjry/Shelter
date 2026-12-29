// The screens: title, play, pause, result, settings. They only show and ask; what happens is main.js's business (init).
// One look: thin white letters, one thin line in the line's own colour that is the loading, the best run and the result
// alike, one ring for what comes next, words for the rest. Nothing on the picture while playing but the pause sign.
import { t, apply, setLang, LANG } from './i18n.js';
import { load, save, saveFile } from './store.js';
import { canFill, fill, hold } from './stage.js';
import { pctAt, beatOf } from './path.js';
import { CHART } from './chart.js';

const $ = (id) => document.getElementById(id), coarse = matchMedia('(pointer: coarse)').matches;
const CROWN = '<svg viewBox="0 0 24 24"><path d="M4.5 18 3 7.5l5 4 4-6.5 4 6.5 5-4L19.5 18Z"/></svg>';
export const SET = { view: load('view', 'wide'), quality: load('quality', 'auto'), guide: load('guide', false), auto: load('auto', 0), calm: load('calm', matchMedia('(prefers-reduced-motion: reduce)').matches) };
let on = {}, back = 'title', now = 'title';

export function init(calls, music) {
  on = calls; apply(); $('hint').textContent = t(coarse ? 'touch' : 'key');
  const go = (id, f) => { $(id).onclick = (e) => { e.stopPropagation(); e.currentTarget.blur(); f(); }; };
  go('pauseBtn', () => on.pause()); go('goOn', () => on.resume()); go('pAgain', () => on.again()); go('pHome', () => on.home()); go('pSet', () => show('settings'));
  go('main', () => on.next()); go('cAgain', () => on.again()); go('cHome', () => on.home()); go('tSet', () => show('settings')); go('sBack', () => show(back)); $('fullBtn').hidden = !canFill; go('fullBtn', () => fill(SET.view));
  const seg = (id, get, set) => { const L = [...$(id).children], mark = () => L.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === get()))); L.forEach(b => { b.onclick = () => { set(b.dataset.v); mark(); }; }); mark(); };
  seg('lang', () => LANG, (v) => { setLang(v); $('hint').textContent = t(coarse ? 'touch' : 'key'); title(); songSay(); });
  $('viewRow').hidden = !coarse; seg('view', () => SET.view, (v) => { SET.view = v; save('view', v); on.resize(); hold(v); });
  seg('quality', () => SET.quality, (v) => { SET.quality = v; save('quality', v); on.quality(); });
  const plays = () => document.body.classList.toggle('auto', !!SET.auto); seg('auto', () => String(SET.auto), (v) => { SET.auto = +v; save('auto', +v); plays(); on.auto(); }); plays();
  { const e = $('seek'); e.onpointerdown = () => { seeking = true; }; e.oninput = () => { seeking = true; e.style.setProperty('--p', e.value / 1000); }; e.onchange = () => { seeking = false; e.blur(); on.leap(beatOf(e.value / 10)); }; }
  for (const k of ['guide', 'calm']) { const b = $(k), mark = () => b.setAttribute('aria-pressed', String(SET[k])); b.onclick = () => { SET[k] = !SET[k]; save(k, SET[k]); mark(); }; mark(); }
  const range = (id, v, f, unit) => { const e = $(id), out = $(id + 'V'), put = () => { out.textContent = e.value + unit; e.style.setProperty('--p', (e.value - e.min) / (e.max - e.min)); }; e.value = v; put(); e.oninput = () => { f(+e.value); put(); }; return (x) => { e.value = x; put(); }; };
  range('vol', Math.round(music.vol * 100), (v) => music.setVolume(v / 100), '');
  const setLat = range('lat', Math.round(music.latency * 1000), (v) => music.setLatency(v), ' ms');
  songPick(music);
  measure(music, (ms) => { music.setLatency(ms); setLat(ms); });
  title();
}
// the song: chosen once by the player from their own files, kept in this browser (chart.json audio.ask: true)
function songPick(music) {
  const f = $('songFile'), b = $('song'); if (!CHART.audio.ask) return; b.hidden = $('songNote').hidden = false; const say = () => { b.textContent = t(music.own ? 'songOn' : 'song'); $('songNote').textContent = music.own ? '' : t('songNote'); }; songSay = say; say();
  b.onclick = (e) => { e.stopPropagation(); f.click(); };
  f.onchange = async () => { const q = f.files[0]; f.value = ''; if (!q) return; b.textContent = t('songRead'); const bytes = await q.arrayBuffer(), keep = bytes.slice(0); if (await music.use(bytes)) { saveFile(keep); say(); } else { b.textContent = t('song'); $('songNote').textContent = t('songNo'); } };
}
let songSay = () => {}, seeking = false;
// the bar under a level that plays itself: there when the mouse comes to the lower edge, and while it is paused; dragged, it goes to that place
export function where(b) { if (!SET.auto || seeking) return; const v = Math.round(pctAt(b) * 10), e = $('seek'); if (+e.value !== v) { e.value = v; e.style.setProperty('--p', v / 1000); } }
// how far you came, on the title
function title() {
  const b = load('best', null), e = $('bestRow'); e.innerHTML = ''; if (!b || !b.pct) return;
  const l = document.createElement('div'), p = document.createElement('p'); p.textContent = t('best', { p: b.pct }); e.append(l, p); run(l, b.pct, b.crowns);
}
// the thin line with its crowns: filled up to pct, the crowns you took lit
function run(e, pct, got, grow = false) {
  e.className = 'run'; e.innerHTML = '<div class="fill"></div>' + (CHART.crowns || []).map((c, i) => `<i class="${i < got ? 'got' : ''}" style="left:${pctAt(c.beat)}%">${CROWN}</i>`).join('');
  const f = e.firstChild; if (grow) { f.style.width = 0; requestAnimationFrame(() => requestAnimationFrame(() => { f.style.width = pct + '%'; })); } else { f.style.transition = 'none'; f.style.width = pct + '%'; }
}
// Loading: k is how much is really done. What is shown never stands still and never jumps: it runs after k at the pace this device needed last time,
// at most a little ahead of it (then slower and slower, but on), and it only comes to 100 when all is there. The light that runs along the
// bar is moved by the browser itself, so it goes on also while the page is busy.
const LOAD = { k: 0, p: 0, t: 0, t0: performance.now(), secs: load('loadSecs', coarse ? 16 : 8) };
export function loading(k) {
  if (k > LOAD.k) LOAD.k = k; if (!LOAD.t) { LOAD.t = performance.now(); requestAnimationFrame(creep); }
  if (k >= 1) { save('loadSecs', Math.min(60, Math.max(2, (performance.now() - LOAD.t0) / 1000))); LOAD.p = 1; put(); $('title').classList.add('ready'); }
}
const put = () => { $('loadFill').style.transform = `scaleX(${LOAD.p})`; $('loadPct').textContent = Math.floor(LOAD.p * 100) + '%'; };
function creep(now) {
  if (LOAD.p >= 1) return; const dt = Math.min(0.25, Math.max(0, now - LOAD.t) / 1000), pace = 1 / LOAD.secs, ahead = LOAD.p - LOAD.k; LOAD.t = now;
  LOAD.p = Math.min(0.99, LOAD.p + dt * (ahead < 0 ? pace * Math.min(4, 1 - ahead * 12) : pace * Math.max(0.12, 0.8 - ahead * 6) * Math.min(1, (1 - LOAD.p) * 4))); put(); requestAnimationFrame(creep);
}
export function show(name) {
  if (name === 'settings') back = now; now = name; document.body.dataset.ui = name;
  for (const id of ['title', 'pause', 'card', 'settings']) { const e = $(id), hide = id !== name; e.classList.toggle('off', hide); e.inert = hide; } if (name === 'title') title(); songSay();
}
export const at = () => now;
// r: { pct, crowns, gems, allGems, end, why, revive, counts }: why: the word for how it went; counts: may it be the best run
export function card(r) {
  $('num').textContent = r.pct + '%'; run($('cRun'), r.pct, r.crowns, true); $('cWord').textContent = r.end ? t(r.why) : '';
  $('cGems').textContent = r.allGems ? `◆ ${r.gems} / ${r.allGems}` : ''; $('mainT').textContent = t(r.revive ? 'revive' : 'retry'); $('cAgain').hidden = !r.revive;
  const b = load('best', { pct: 0, crowns: 0 }); if (r.counts) save('best', { pct: Math.max(b.pct, r.pct), crowns: Math.max(b.crowns, r.crowns) }); show('card');
}
export const pauseAt = (pct) => { $('pWhere').textContent = pct + '%'; };

// the sound's delay, measured: eight clicks, a tap on each; the middle one of how late the taps were
function measure(music, done) {
  const b = $('measure'); let T = null, L = [];
  const stop = () => { const d = L.sort((a, c) => a - c); T = null; b.classList.remove('live'); const mid = d[d.length >> 1]; if (d.length < 5 || d[d.length - 2] - d[1] > 0.12) { b.textContent = t('few'); return; } const ms = Math.max(-100, Math.min(400, Math.round(mid * 1000 / 5) * 5)); b.textContent = t('measured', { v: ms }); done(ms); };
  b.onpointerdown = async (e) => { e.stopPropagation(); if (T) { const x = e.timeStamp / 1000, n = T.reduce((a, c) => Math.abs(c - x) < Math.abs(a - x) ? c : a); if (Math.abs(n - x) < 0.35) L.push(x - n); return; }
    const c = music.open(); if (!c) return; await c.resume(); b.classList.add('live'); b.textContent = t('measuring'); L = []; const t0 = c.currentTime + 0.8, p0 = performance.now() / 1000 + 0.8; T = [];
    for (let i = 0; i < 8; i++) { music.click(t0 + i * 0.6); T.push(p0 + i * 0.6); } setTimeout(stop, 8 * 600 + 1000); };
}
