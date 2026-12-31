// The game: loading, the run, the judging, falling and going on, the camera, the frame. What stands in the level is in
// level/, how a level is put together in engine/world.js.
//
// For checking (scripts/README.md): ?mute no sound, ?auto plays itself (?auto=2: twice as fast), ?from=<bar> starts there, ?at=<beat> runs to that
// beat and holds, ?fixed never lowers the sharpness, ?guide shows the guide line, ?debug reports shader errors. window.__review is what the scripts read.
import * as THREE from 'three';
import { tick, tween, stopTweens, clamp, lerp } from 'models/core.js';
import { P, TAPS, START, END, SPB, BPM, BAR, LINE_W, LASTC, HOPS, posAt, yAt, hopAt, distToPath, pctAt, lineAt } from './engine/path.js';
import { CHART } from './engine/chart.js';
import { Steer, Judge, flip } from './engine/steer.js';
import { lineMat, piece, place, GHOST } from './engine/linelook.js';
import { OTHERS, lineColour } from './engine/two.js';
import { focusAt, poseAt, heroAt, heroPose, breath } from './engine/camera.js';
import { World } from './engine/world.js';
import { LATE } from './engine/solids.js';
import { Music } from './engine/audio.js';
import { Post } from './engine/post.js';
import { Guide } from './engine/guide.js';
import { LOOK, LOOKCFG, GRADE } from './engine/look.js';
import { Rewind } from './engine/rewind.js';
import { Culler } from './engine/cull.js';
import { Stream } from './engine/stream.js';
import { pack, strip } from './engine/pack.js';
import { compileAll, warmer, Unready } from './engine/warm.js';
import { within, breathe, drawn } from './engine/waits.js';
import * as ui from './engine/ui.js';
import { stage, fit } from './engine/stage.js';
import { LEVEL } from './level/level.js';
import { PLACES } from './level/places.js';

const Q = new URLSearchParams(location.search), num = (k) => Q.get(k) && isFinite(Q.get(k)) ? Number(Q.get(k)) : null;      // (an address that was passed on has things added to it: WeChat writes ?from=singlemessage)
const GUIDE = Q.has('guide');
const MUTE = Q.has('mute'), AT = num('at'), FROM = num('from') !== null ? Math.max(START, (num('from') - 1) * BAR - 4) : START;
const WINDOW = LATE / SPB, GRACE = 0.035 / SPB, TWICE = 0.05;      // beats early or late; how long a tap may still arrive; two taps closer than this (s) are one finger bouncing
// What ends a run is what is seen: the line touches something that is drawn (solids.js), or it is STRAY metres off the way, and it ends there and then.
// Nearer than that the right tap puts it on the way again. So whoever reaches the end has played well: a perfect clear is one unbroken run by hand with every
// crown and every gem, and nothing else is held against anybody afterwards
const STRAY = 2.5, HOLD = Q.has('fixed') ? 6e4 : 1e4;      // (HOLD, ms: the opening picture stands by then, ready or not: load)

// ---------------------------------------------------------------- the picture
const SET = ui.SET; if (Q.has('auto') || AT !== null) SET.auto = +Q.get('auto') || SET.auto || 1;      // (SET.auto: 0, or the speed at which the level plays itself. Never locked: people want to watch, and so do you)
fit(SET.view); const coarse = matchMedia('(pointer: coarse)').matches, low = () => SET.quality === 'low' || (SET.quality === 'auto' && coarse && (navigator.deviceMemory || 8) <= 3);
const canvas = document.getElementById('cv'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.localClippingEnabled = true; renderer.shadowMap.enabled = !low(); renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;             // (engine/post.js does both)
if (!Q.has('debug')) renderer.debug.checkShaderErrors = false;                                                 // (asking makes the browser wait for each program)
const post = new Post(renderer), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(44, 1, 0.5, 500); LOOKCFG.low = low(); post.useAO = !low() && !(coarse && SET.quality === 'auto');
// sharpness, in dots for each unit of the page: 2 on a computer, 2.5 on a phone, less on very big windows; the keeper (govern)
// may take some of it away. What is on a phone's screen is always as fine as the screen itself: post.js enlarges and sharpens
const STEPS = [1, 0.85, 0.72, 0.6, 0.5], E60 = 1000 / 60, E30 = 1000 / 30, phone = coarse && Math.min(innerWidth, innerHeight) < 500, most = (n) => Math.sqrt(n / Math.max(1, stage.w * stage.h));
const GOV = { on: !Q.has('fixed') && AT === null, i: 0, cap: 0, ts: [], good: 0, skip: 40, trial: null, shut: false, top: 0 }, turned = { gaps: [], T: E60, last: 0 };
function resize() {
  still = 0; fit(SET.view); const w = stage.w, h = stage.h, q = SET.quality, want = q === 'low' || low() ? (phone ? 1.25 : 1) : q === 'high' ? (phone ? 3.5 : 2) : Math.min(phone ? 2.5 : 2, most(phone ? 2.4e6 : 5e6));
  const pr = Math.min(devicePixelRatio, want) * STEPS[GOV.i], out = phone ? Math.max(pr, Math.min(devicePixelRatio, most(4.8e6))) : pr;
  if (renderer.getPixelRatio() !== out) renderer.setPixelRatio(out); if (canvas.width !== Math.floor(w * out) || canvas.height !== Math.floor(h * out)) renderer.setSize(w, h, false);        // (setting it empties the screen: only when it changes)
  post.resize(Math.round(w * pr), Math.round(h * pr), canvas.width, canvas.height); cam.aspect = w / h; cam.updateProjectionMatrix();
}
// An even step looks smoother than a high average: a picture shown for one turn of the screen, then two, then one is felt as
// a stutter, at 90 a second as much as at 45. So pictures are drawn at every turn of the screen, or at every second, third,
// and at no mixture (due; GOV.cap: the step wanted, in ms: about 60 a second). govern counts the pictures that came late:
// too many, fewer dots; if that did not help it was not the dots, and they come back; more
// than half late even so, an even 30. It never steps back up while the line runs, only at the start of a run, and once
const turns = () => Math.max(1, Math.round(GOV.cap / turned.T - 0.2));
function due(now) {
  const g = now - turned.last; turned.last = now;
  if (g > 3 && g < 60) { turned.gaps.push(g); if (turned.gaps.length >= 48) { const q = turned.gaps.sort((a, b) => a - b); turned.T = clamp(q[10], 4, 34); turned.gaps = []; } }
  return GOV.cap === 0 || now - seen >= turned.T * (turns() - 0.5);
}
// (an even 60 from the first beat on; the player who asks for the best picture gets every turn of the screen)
const pace = () => { GOV.cap = GOV.on && SET.quality === 'auto' ? E60 : 0; }; pace();
function dots(i) { GOV.i = i; GOV.skip = 24; GOV.ts.length = 0; resize(); }
function govern(ms) {
  if (!GOV.on || SET.quality !== 'auto' || state !== 'play') { GOV.ts.length = 0; GOV.skip = 40; return; } if (GOV.skip > 0) { GOV.skip--; return; }
  if (ms < 250) GOV.ts.push(ms); if (GOV.ts.length < (ms > 24 ? 45 : 80)) return;
  const want = clamp(turned.T * turns(), 8, GOV.cap === E30 ? 36 : 18), late = GOV.ts.filter(x => x > want * 1.3).length / GOV.ts.length, T = GOV.trial; GOV.ts.length = 0; GOV.trial = null;
  if (late < 0.04) GOV.good++; else if (late > 0.12) GOV.good = 0; if (late <= 0.12) return;
  if (T && T.up) GOV.top = GOV.i + 1;                                                       // (the step up was too much: not again)
  if (T && T.down && late > T.late * 0.7) { if (GOV.i < STEPS.length - 1) { dots(STEPS.length - 1); GOV.trial = T; } else { GOV.shut = true; dots(T.from); } return; }
  if (GOV.i < STEPS.length - 1 && !GOV.shut) { const from = GOV.i; dots(Math.min(STEPS.length - 1, from + (late > 0.6 ? 2 : 1))); GOV.trial = { down: true, late, from }; } else if (late > 0.5 && GOV.cap < E30) { GOV.cap = E30; GOV.skip = 12; }
}
function freshRun() { GOV.shut = false; if (GOV.on && GOV.good >= 5 && GOV.i > GOV.top) { dots(GOV.i - 1); GOV.trial = { up: true }; } GOV.good = 0; GOV.ts.length = 0; GOV.skip = 40; }

// ---------------------------------------------------------------- the line
const LINE = lineMat(LEVEL.who || LEVEL.line), lineGroup = new THREE.Group(), live = piece(LINE); lineGroup.add(live); scene.add(lineGroup);
let bars = [];
function drawLine() {
  const L = R.steer.pts, n = L.length, h = R.head;
  while (bars.length < n - 1) { const i = bars.length, a = L[i], b = L[i + 1], m = piece(LINE); if (b.gap) m.visible = false; else place(m, a.x, a.z, b.x, b.z, a.y, i > 0 && !a.gap); lineGroup.add(m); bars.push(m); }
  const a = L[n - 1]; if (hopAt(R.beat) && R.alive) place(live, h.x, h.z, h.x, h.z, h.y); else place(live, a.x, a.z, h.x, h.z, a.y, n > 1 && !a.gap);
}
// the other line (two.js), a hair higher, where they cross
const OTHER = OTHERS.map(L => { const m = lineMat(LEVEL.who || LEVEL.line, true), g = new THREE.Group(); g.visible = false; g.userData.keep = true; for (let i = 1; i < L.pts.length; i++) g.add(piece(m)); scene.add(g); return { ...L, g }; });
function drawOther(b) {
  for (const L of OTHER) {
    const on = b > L.from && b < L.gone; if (L.g.visible !== on) L.g.visible = on; if (!on) continue; GHOST.value = L.k * clamp((b - L.from) / L.fade) * (1 - clamp((b - L.to - 0.2) / Math.max(0.1, L.gone - L.to - 0.2)));
    for (let i = 0; i < L.g.children.length; i++) { const p = L.pts[i], q = L.pts[i + 1], m = L.g.children[i], e = Math.min(b, L.to, q.beat); if (e <= p.beat || q.beat < b - 9) { m.visible = false; continue; } m.visible = true; const k = (e - p.beat) / (q.beat - p.beat); place(m, p.x, p.z, p.x + (q.x - p.x) * k, p.z + (q.z - p.z) * k, 0.012, i > 0); m.scale.y += 0.012; }
  }
}
// a fall: the head breaks into a few small blocks of the line's own colour
function burst({ x, y, z }) {
  for (let i = 0; i < 14; i++) { const m = piece(LINE), s = 0.2 + Math.random() * 0.25, vx = (Math.random() - 0.5) * 9, vz = (Math.random() - 0.5) * 9, vy = 3 + Math.random() * 6; m.scale.setScalar(s); lineGroup.add(m);
    tween(1.1, k => { const t = k * 1.1; m.position.set(x + vx * t, Math.max(s / 2, y + LINE_W / 2 + vy * t - 9.8 * t * t), z + vz * t); m.rotation.x = t * 6; if (k >= 1) lineGroup.remove(m); }); }
}
const guide = new Guide(scene, P, yAt, LINE_W), CLEAN = 0.06 / SPB;      // the guide line (settings; ?guide in the address): engine/guide.js. A corner within CLEAN of its beat lights the yellow square

// ---------------------------------------------------------------- the run
const music = new Music({ mute: MUTE }), judge = new Judge(WINDOW, SPB), world = new World(scene, PLACES, { low: low() }); let state = 'load', since = 0, rewind, culler, stream, R, holdAt = AT, fails = 0, busy = null, holdB = null;
const SAVES = [...(CHART.saves || CHART.checkpoints || []).map(s => ({ ...s })), ...(CHART.crowns || []).map(c => ({ ...c, crown: true }))].sort((a, b) => a.beat - b.beat);
// cp: where to start from: { b, own, crowns, gems } (own: from this beat on the player plays): what had been taken by then stays taken
const fresh = () => ({ b: AT !== null ? Math.max(START, AT - 8) : FROM, crowns: 0, gems: 0, first: true });
function newRun(cp) {
  R = { cp, steer: new Steer(cp.b), head: {}, beat: cp.b, alive: true, hop: 0, crowns: cp.crowns, gems: cp.gems, save: SAVES.findIndex(s => s.beat > cp.b), last: null, tapped: -9, own: cp.own ?? -1e9, revived: !cp.first, jump: !!cp.jump, auto: false };
  if (R.save < 0) R.save = SAVES.length; while (R.hop < HOPS.length && HOPS[R.hop].b <= cp.b) R.hop++;
  for (const c of [...lineGroup.children]) if (c !== live) lineGroup.remove(c); bars = []; R.steer.head(cp.b, R.head);
}
// Back to a starting point, without building again (engine/rewind.js): a blink. All of it behind the result card
function reset(cp) {
  stopTweens(); for (const _ of rewind.back()); culler.back(); newRun(cp); if (cp.b > START) world.skipTo(cp.b);
  C.f = null; for (let i = 0; i < 2; i++) { world.update(cp.b, 0, R.head); aim(cp.b, 1); } culler.again(); stream.back(cp.b); stream.floor = cp.b; renderer.shadowMap.needsUpdate = true;
}
const set = (s) => { state = s; since = performance.now(); };
// After a fall the screen stays where it was: the place to go on from is put together behind the kept picture, which gives way
// to it, softly, only when the player asks to go on
let held = false, veil = 0, still = 0;
const hold = () => { if (!held && state !== 'load') { post.keep(); held = true; still = 0; } }, release = () => { if (held) { held = false; veil = 1; } };
function lift(dt) { if (veil <= 0) return; veil = Math.max(0, veil - dt / 0.35); if (veil > 0) post.show(post.kept, veil * veil * (3 - 2 * veil)); else post.drop(); }
async function play() { set('starting'); holdB = null; ui.show('play'); await music.start(R.cp.b); set('play'); }
function pause() { if (state !== 'play') return; holdB = R.beat; music.stop(0.12); set('pause'); ui.pauseAt(Math.round(pctAt(R.beat))); ui.show('pause'); }
async function resume() { if (state !== 'pause') return; const b = holdB; set('starting'); ui.show('play'); await music.start(b - 2); holdB = b; set('play'); }     // (the music comes in two beats early, the line waits for its place)
function fall() {
  if (!R.alive) return; R.alive = false; fails++; music.stop(0.6, true); burst(R.head); set('dead'); const pct = Math.floor(pctAt(R.beat)), run = R;
  busy = new Promise(done => setTimeout(() => { if (R !== run) return done(); result(pct, false); setTimeout(() => { if (R === run && state === 'card') { hold(); reset(run.last || fresh()); } done(); }, 350); }, 700));
}
function result(pct, end) {
  set('card'); const all = (CHART.gems || []).length, crowns = (CHART.crowns || []).length; R.next = end ? fresh() : R.last || fresh();
  const why = R.auto ? 'shown' : R.jump || R.revived || R.gems < all || R.crowns < crowns ? 'done' : 'perfect';
  ui.card({ pct, end, crowns: R.crowns, gems: R.gems, allGems: all, why, revive: !!(R.last && !end), counts: !R.auto && !R.jump });
}
// Auto play switched on, off or to another speed, also in the middle of the song. A line that has left the way is put back on it
function auto() {
  if (SET.auto && R && R.alive && R.steer.free && (state === 'play' || state === 'pause')) { const { last, crowns, gems, revived } = R, b = R.beat, h = holdB; hold(); reset({ b, crowns, gems, first: !revived }); R.last = last; holdB = h; release(); }
  music.setRate(SET.auto || 1);
}
// to another place of the song (the bar under a level that plays itself): it stands there as if one had come all the way
function leap(b) { if (state === 'starting' || state === 'load') return; music.stop(0.05); hold(); reset({ b: Math.max(START, Math.min(END - 1, b)), crowns: 0, gems: 0, jump: true }); release(); play(); }
async function begin(cp) { if (state === 'starting') return; if (busy) { const w = busy; busy = null; set('starting'); await w; } if (R.cp !== cp || R.beat !== cp.b || !R.alive) { hold(); reset(cp); } release(); freshRun(); play(); }
const again = () => begin(fresh()), next = () => begin(R.next || R.last || R.cp);
function home() { music.stop(0.3); hold(); reset(fresh()); release(); set('title'); ui.show('title'); }

// ---------------------------------------------------------------- the tap
// A tap is judged at the moment the finger came down (the event's own time), against what was heard then, not at the next
// frame. It turns the line there and then, early or late: see engine/steer.js
function tapAt(bt) {
  if (!R.alive || hopAt(bt) || bt < R.own - WINDOW || (bt - R.tapped) * SPB < TWICE) return; const S = R.steer, c = P[S.next]; R.tapped = bt;
  if (!S.free && S.next <= LASTC && judge.hit(bt, c.beat)) { judge.learn(bt, c.beat); turn(bt); return; }
  if (S.free) {                           // beside the way: a tap that turns it the way the route goes there puts it back on it
    let n = 1; while (n <= LASTC && P[n].beat <= bt) n++; const h = S.head(bt, {}), dir = flip(h.dir); if (P[n - 1].dir !== dir && n <= LASTC && P[n].beat - bt <= WINDOW) n++;      // (or a little before the next corner)
    if (P[n - 1].dir === dir && Math.abs(h.y - yAt(bt)) < 0.3 && distToPath(h.x, h.z, bt - 6, bt + 6) <= STRAY) { S.join(bt, n); return; }
  }
  S.leave(bt, true);
}
function turn(b) { const k = R.steer.turn(b), p = R.steer.pts.at(-1); world.tap(k); guide.hit(k, p.x, p.y, p.z, Math.abs(b - P[k].beat) < CLEAN); }
function stepLine(b) {
  const S = R.steer, x0 = R.head.x, z0 = R.head.z, b0 = R.beat; if (!R.alive) return;
  while (R.hop < HOPS.length && HOPS[R.hop].a <= b) { const h = HOPS[R.hop]; if (!R.up) { S.bend(h.a, false); R.up = true; } if (h.b > b) break; S.bend(h.b, true); R.up = false; R.hop++; }
  if (SET.auto) R.auto = true; if (SET.auto || b < R.own + 1) while (S.next <= LASTC && P[S.next].beat <= b && (SET.auto || P[S.next].beat < R.own - 1e-3)) turn(P[S.next].beat);      // (after a revive the run-up plays itself)
  if (!SET.auto && !S.free && S.next <= LASTC && judge.over(b, P[S.next].beat, GRACE)) S.leave(P[S.next].beat, false);
  S.head(b, R.head); R.beat = b; const h = R.head; if (SET.auto || b > END) return;
  const c = S.pts.at(-1), round = c.b > b0 && c.b < b;      // (since the last picture it may have come round a corner)
  if ((S.free && distToPath(h.x, h.z, b - 8, b + 8) > STRAY) || (!hopAt(b) && (round ? world.hits(x0, z0, c.x, c.z, b) || world.hits(c.x, c.z, h.x, h.z, b) : world.hits(x0, z0, h.x, h.z, b)))) fall();
}
// what a revive starts with: what was taken before the beat it goes back to; the rest stands there again
const taken = (list, had, to) => had + (list || []).filter(q => q.beat > R.cp.b && q.beat <= to).length;
// alive and past its beat: that is all a gem, a crown or a save point asks for
function collect(b) {
  for (const g of world.gems.pass(b)) { R.gems++; world.pickups.gem(g); } for (const c of world.crowns.pass(b)) { R.crowns++; world.pickups.crown(c); }
  while (R.save < SAVES.length && SAVES[R.save].beat <= b) { const s = SAVES[R.save++]; R.last = { b: s.respawn_beat, own: s.beat, crowns: taken(CHART.crowns, R.cp.crowns, s.respawn_beat), gems: taken(CHART.gems, R.cp.gems, s.respawn_beat) }; stream.floor = s.respawn_beat; }
}

// ---------------------------------------------------------------- the camera (engine/camera.js says where)
const C = { f: null, y: 0, hero: 1, pose: { p: [0, 0, 0], t: [0, 0, 0], fov: 44 }, over: null }, _f = {};
function aim(b, dt) {
  const tall = stage.h > stage.w, o = C.pose; focusAt(b, tall, _f); if (!C.f) { C.f = { ..._f }; C.y = R.head.y || 0; }
  if (R.alive) { C.f.x = _f.x; C.f.z = _f.z; } else { const k = 1 - Math.exp(-dt * 2), s = 2.4; C.f.x += (R.head.x + s - C.f.x) * k; C.f.z += (R.head.z + s - C.f.z) * k; }
  C.y += ((hopAt(b) ? C.y : R.head.y || 0) - C.y) * (1 - Math.exp(-dt * 6)); poseAt(C.f, C.y, b, tall, o);
  C.hero = heroAt(b); if (C.hero > 0) { const t = SET.calm ? 0 : performance.now() / 1000; heroPose(o, b, tall, [Math.sin(t * 0.23) * 0.2, Math.sin(t * 0.17) * 0.1, Math.cos(t * 0.2) * 0.25]); }
  let fov = o.fov + (state === 'play' && !SET.calm && AT === null ? breath(b, BAR) : 0); const v = C.over; if (v) { o.p = [...v.pos]; o.t = [...v.look]; fov = v.fov || fov; }
  cam.position.fromArray(o.p); cam.lookAt(...o.t); if (Math.abs(cam.fov - fov) > 0.005) { cam.fov = fov; cam.updateProjectionMatrix(); }
}

// ---------------------------------------------------------------- the frame
let seen = performance.now(), fpsN = 0, fpsT = 0, fps = 0; const sunV = new THREE.Vector3();
const beatNow = (now) => { let b = music.beatAt(now) - music.latency * music.rate / SPB; if (holdB !== null) { if (b < holdB) return holdB; holdB = null; } b = Math.max(R.cp.b, b); return holdAt !== null ? Math.min(b, holdAt) : b; };
function draw(b, dt) {
  const L = world.look; L.vig = 0.24; L.fail = 0; L.grade = GRADE.k; L.gradeS = GRADE.shade; L.gradeL = GRADE.light; L.leak = GRADE.leak; L.leakC = GRADE.leakC; L.grain = 0.004;
  cam.updateMatrixWorld(); sunV.set(world.sunX, 34, world.sunZ).transformDirection(cam.matrixWorldInverse); const l = Math.hypot(sunV.x, sunV.y) || 1; L.leakD = _leak.set(sunV.x / l, sunV.y / l, world.st.t);      // (which side of the picture the sun is on)
  renderer.shadowMap.needsUpdate = culler.shadowNow = true; for (const f of world.pre) f(renderer, cam, scene); culler.begin(cam); try { post.render(scene, cam, L); } finally { culler.end(); }
}
const _leak = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame); if (!due(now)) return; const gap = now - seen; seen = now; const dt = Math.min(0.1, Math.max(0, gap / 1000)) * music.rate; fpsN++; if (now - fpsT > 1000) { fps = fpsN * 1000 / (now - fpsT); fpsN = 0; fpsT = now; }
  if (state === 'load') return; if (held) { if (still++ < 4 || still % 30 === 0) post.show(post.kept); return; }      // (fallen: nothing moves, and the device rests)
  if (state === 'play' && gap > 700 && !SET.auto) { pause(); return; }                // (the page was away: nobody can have played that)
  music.sync(now); let b = R.beat; if (state === 'play') { b = beatNow(now); stepLine(b); if (R.alive) collect(b); if (b >= END && R.alive && !R.ended) { R.ended = true; set('end'); } }
  else if (state === 'end') { if (!R.told && beatNow(now) >= END + 3) { R.told = true; result(100, true); set('end'); }      // (the last picture is the player's for a moment, then come the numbers)
    b = Math.min(END + 9, Math.max(R.beat, beatNow(now))); R.steer.head(b, R.head); R.beat = b; }
  if (state !== 'pause') { LOOK.uLkHead.value.set(R.head.x, R.head.z); LOOK.uLkLine.value.set(lineColour(b)); world.update(b, dt, R.head); tick(dt); }
  guide.update(b, (SET.guide || GUIDE) && state !== 'title', dt, R.head);
  if (behind) goOn(); drawLine(); drawOther(b); aim(b, dt); draw(b, dt); lift(dt); guide.look(renderer, post, cam, now, R.head); stream.tick(b); govern(gap); ui.where(b);
}

// ---------------------------------------------------------------- hands
// A tap anywhere starts the level and turns the line. After a pause, a fall or the end only the buttons (or their keys) go on:
// a hand that is still tapping must not decide that.
function press(e, key = false) {
  if (state === 'play') { if (SET.auto) pause(); else tapAt(music.beatAt(e.timeStamp > 0 && Math.abs(e.timeStamp - performance.now()) < 500 ? e.timeStamp : performance.now()) - music.latency / SPB); return; }
  if (ui.at() === 'settings') return; if (state === 'title') begin(R.cp); else if (!key) return; else if (state === 'card' && performance.now() - since > 250) next(); else if (state === 'end' && R.told && performance.now() - since > 1200) again();
}
addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('button, input, #sheet, #bar')) return; if (e.pointerType === 'mouse' && e.button) return; press(e); });
addEventListener('keydown', (e) => {
  if (e.repeat) return; const k = e.code; if (k === 'Escape' || k === 'KeyP') { if (ui.at() === 'settings') document.getElementById('sBack').click(); else if (state === 'play') pause(); else if (state === 'pause') resume(); return; }
  if (k === 'KeyF' || k === 'Space' || k === 'ArrowUp' || (k === 'Enter' && document.activeElement === document.body)) { if (k === 'Space' && document.activeElement !== document.body && state !== 'play') return; e.preventDefault(); press(e, true); }
});
addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('blur', () => { if (!SET.auto) pause(); }); addEventListener('pagehide', pause); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('resize', resize);

// ---------------------------------------------------------------- loading
// Each piece of the work is short, so that the number and the bar can go on moving in between. What the opening needs comes first. HOLD after the page was
// opened the opening picture stands, ready or not, and one tap begins: until that tap the rest is done behind the picture, and after it singly, between the
// pictures of the play. No wait here is without an end: a card that never answers, a song that never comes must not keep the player at 99 % (scripts/faults.cjs)
const late = () => performance.now() > HOLD, unready = new Unready(renderer, scene); let behind = null;
function goOn() { behind.step(state === 'title' ? 6 : 1); if (!behind.left()) { behind = null; unready.on = false; } }
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); music.stop(0.1); anew(); });      // (the card was taken away: another page gets a new one)
async function load() {
  ui.init({ pause, resume, again, home, next, auto, leap, quality: () => { GOV.i = 0; pace(); resize(); }, resize }, music); resize(); ui.show('title'); const tune = music.prepare();
  let t = performance.now(); for (const k of world.build()) if (performance.now() - t > 24) { ui.loading(0.5 * k); await breathe(); t = performance.now(); }
  for (const _ of pack(world.root)) await breathe();
  world.update(START, 0, { x: 0, y: 0, z: 0 }); rewind = new Rewind([world], [renderer, scene, lineGroup, guide.g, post]); culler = new Culler(scene, world.root, world.sun); for (const _ of rewind.take()) await breathe(); culler.mark();
  stream = new Stream(renderer, culler, START, END); newRun(fresh()); scene.updateMatrixWorld();
  const first = (o) => stream.first(o); await compileAll(renderer, scene, cam, culler, (k) => ui.loading(0.5 + 0.3 * k), first, START + 14, late); strip(renderer, (f) => culler.shapes(f)); stream.learn();
  const W = warmer(renderer, scene, culler, first), all = W.left(); while (W.left() && !late()) { W.step(12); ui.loading(0.8 + 0.1 * (1 - W.left() / all)); await breathe(); }
  if (R.cp.b > START) reset(R.cp); else { world.update(START, 0, R.head); aim(START, 1); } await stream.prime(R.cp.b, (k) => ui.loading(0.9 + 0.08 * k)); await within(tune, Math.max(1000, HOLD - performance.now()));      // (a song that comes later joins in: audio.js)
  if (W.left()) { behind = W; unready.on = true; }
  drawLine(); draw(R.beat, 0); await drawn(renderer.getContext(), 3000);      // (the first picture is the slowest: it is drawn before anybody is asked to tap)
  music.setRate(SET.auto || 1); set('title'); ui.loading(1); canvas.classList.add('on'); requestAnimationFrame(frame); if (SET.auto && (AT !== null || Q.has('go'))) play();
}

window.__review = {
  THREE, scene, camera: cam, stage, renderer, world, music, lineWidth: LINE_W, bpm: BPM, taps: TAPS, start: START, end: END, line: lineGroup, ignore: [lineGroup, guide.g, world.sky, ...OTHER.map(o => o.g)],
  beat: () => R ? R.beat : START, state: () => state === 'dead' ? 'fail' : state === 'card' ? 'fail' : state, head: () => ({ ...R.head }), pathAt: (b) => { const p = lineAt(b); return { x: p.x, y: yAt(b), z: p.z }; },
  hold: (b) => { holdAt = b; }, gems: () => ({ got: R.gems, total: (CHART.gems || []).length }), crowns: () => R.crowns, fails: () => fails, auto: () => R.auto, left: () => behind ? behind.left() : 0, leap, fps: () => fps, ready: () => state === 'title', camOverride: (v) => { C.over = v; },
  run: () => R, guide: () => guide, reset: (b) => { reset({ b, crowns: 0, gems: 0 }); }, points: () => R.steer.pts, tapAt, rewind: () => rewind, missed: () => world.missed, rules: { P, LASTC, Steer, hopAt, yAt, distToPath, STRAY },
};
load().catch((e) => { anew(); throw e; });
