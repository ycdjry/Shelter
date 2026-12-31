// The level goes to the graphics card a little at a time. Sending all of it before the start makes a long wait, and a
// phone that runs out of memory closes the page. So:
//  - before the start only what the first bars show is sent (prime);
//  - as the line runs, what lies ahead goes over in small helpings, about 40 beats before the line gets there (tick);
//  - what is well behind the line, out of the picture, and not used again further on gives its memory back, but not what
//    a fall would bring back (floor: the beat of the place to go back to).
// It works from the balls cull.js keeps round each top-level thing, so a scene needs to do nothing for it. If a thing is
// shown that was not foreseen, three.js sends it when it is drawn, as always: at worst a hitch, never a hole.
import * as THREE from 'three';
import { posAt } from './path.js';

const REACH = 60, AHEAD = 40, BEHIND = 10;      // metres round the line; beats ahead that are sent; beats behind before a thing is given back
const BIG = 6e5;                                 // a picture of more dots than this could be felt as it goes over: sent before the start, and kept
const HELP = 320e3, MUCH = 1.5e6;               // bytes a frame: usually, and when something is needed soon

const geoBytes = (g) => { let n = g.index ? g.index.array.byteLength : 0; for (const k in g.attributes) { const a = g.attributes[k]; n += (a.isInterleavedBufferAttribute ? a.data.array : a.array).byteLength; } return n; };
const onCard = (g) => { const l = g._listeners && g._listeners.dispose; return !!(l && l.length); };        // (three.js listens for the end of every shape it has sent)
const texBytes = (t) => { const i = t.image; return i && i.width ? i.width * i.height * 4 : 0; };
function pictures(o, out, prop) {
  for (const m of [].concat(o.material || [], o.customDepthMaterial || [])) {
    for (const k in m) if (m[k] && m[k].isTexture) out.add(m[k]);
    // (once its program is there, the uniforms a material was given by its own hook are known too)
    const p = prop.has(m) ? prop.get(m).uniforms : null;
    for (const U of [m.uniforms, p]) if (U) for (const k in U) { const v = U[k] && U[k].value; if (v && v.isTexture && !v.isRenderTargetTexture && !v.isDepthTexture) out.add(v); }
  }
}

// a small scene of stand-ins: drawing it, none of their triangles, sends their buffers to the card
const STAND = new THREE.Scene(), EYE = new THREE.PerspectiveCamera(), NONE = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, fog: false }), DOT = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }), NOTHING = { start: 0, count: 0 };

export class Stream {
  constructor(renderer, culler, start, end) {
    this.renderer = renderer; this.culler = culler; this.at = 0; this.look = 0; this.hot = []; this.queue = []; this.sent = 0; this.given = 0; this.start = start;
    const way = []; for (let b = start; b <= end; b += 1) { const p = posAt(b); way.push([b, p.x, p.z]); }
    const items = this.items = [], geos = new Map(); this.up = new Set();   /* fields of instances that were sent */ this.floor = start;        // (geos: the last beat each is needed at, and by whom)
    const use = this.use = (map, k, it) => { let u = map.get(k); if (!u) map.set(k, u = { b: -1e9, its: [] }); if (it.b1 > u.b) u.b = it.b1; u.its.push(it); };
    for (const q of culler.rec.values()) {
      const it = { q, b0: start, b1: Infinity, done: false, geos: [], inst: [], texs: [] };
      if (q.r !== Infinity) {
        const R = (q.r + REACH) ** 2; let a = -1, z = -1;
        for (const [b, x, y] of way) if ((x - q.x) ** 2 + (y - q.z) ** 2 < R) { if (a < 0) a = b; z = b; }
        it.b0 = a < 0 ? Infinity : a; it.b1 = a < 0 ? -Infinity : z;     // (never near the line, in this run: only if the camera comes to look its way)
      }
      q.o.traverse(o => {
        if (!o.geometry) return;
        const strips = o === q.o && culler.drawn(o);
        if (strips) { it.geos.push(...strips.map(s => s.geometry)); it.inst.push(...strips); use(geos, o.geometry, it); (this.cuts || (this.cuts = new Map())).set(o.geometry, [...(this.cuts.get(o.geometry) || []), ...strips]); }
        else { it.geos.push(o.geometry); if (o.isInstancedMesh) it.inst.push(o); use(geos, o.geometry, it); }
      });
      q.item = it; items.push(it);
    }
    items.sort((a, b) => a.b0 - b.b0);
    // what can be given back, in the order it will be
    this.done = [];
    for (const [g, u] of geos) if (u.b < 1e8) this.done.push({ b: u.b, its: u.its, g, strips: this.cuts && this.cuts.get(g) });
  }
  // the beat a thing is first needed at (what stands in no list, the line, the sky, is needed from the start)
  first(o) { for (let p = o; p; p = p.parent) { const q = this.culler.rec.get(p); if (q && q.item) return q.item.b0; } return -Infinity; }
  // the pictures of everything, once the programs are built
  learn() {
    const texs = this.pics = new Map(), prop = this.renderer.properties;
    for (const it of this.items) { const T = new Set(); it.q.o.traverse(o => { if (o.material) pictures(o, T, prop); }); it.texs = [...T]; for (const t of T) this.use(texs, t, it); }
    this.big = [...texs.keys()].filter(t => texBytes(t) > BIG * 4);
    for (const [t, u] of texs) if (u.b < 1e8 && texBytes(t) <= BIG * 4) this.done.push({ b: u.b, its: u.its, t });
    this.all = this.done.filter(d => d.b > -1e8).sort((a, b) => a.b - b.b); for (const d of this.all) { d.end = d.b; d.from = Math.min(...d.its.map(it => it.b0)); } this.done = this.all.slice();
  }
  // the line starts again at b, in the same level (rewind.js). What is on the card stays there, but for what lies far
  // ahead of the new place: on a long way back that would be held twice over.
  back(b) {
    this.hot = []; this.queue = []; this.at = 0; this.look = 0; for (const it of this.items) it.done = false;
    for (const d of this.all) { d.b = d.end; if (d.from > b + AHEAD + 20 && this.has(d)) this.give(d); }
    this.done = this.all.slice(); this.start = b; this.advance(b, 14);
  }
  has(d) { return d.g ? onCard(d.g) || !!(d.strips && d.strips.some(s => onCard(s.geometry))) : this.renderer.properties.has(d.t); }
  give(d) {
    if (d.t) { d.t.dispose(); return; }
    this.given += geoBytes(d.g); if (d.strips) for (const s of d.strips) { this.up.delete(s); s.geometry.dispose(); s.dispose(); } d.g.dispose(); for (const it of d.its) for (const s of it.inst) if (s.geometry === d.g) { this.up.delete(s); s.dispose(); }
  }
  want(it, soon) { if (it.done) return; it.done = true; const add = (e) => { (soon ? this.hot : this.queue).push(e); };        // (first asked, first sent)
    const by = new Map(); for (const s of it.inst) by.set(s.geometry, [...(by.get(s.geometry) || []), s]);
    for (const g of new Set(it.geos)) add({ g, inst: by.get(g) || null });
    for (const t of it.texs) add({ t }); }
  // send up to so many bytes; true while there is more
  send(max) {
    let n = 0, pics = 0; const kids = [];
    while (this.hot.length || this.queue.length) {
      const L = this.hot.length ? this.hot : this.queue, e = L[0];
      if (e.t) {
        if (!this.renderer.properties.has(e.t) && e.t.version > 0 && !e.t.isRenderTargetTexture) {
          const by = texBytes(e.t); if (n && n + by > max * 4) break;
          this.renderer.initTexture(e.t); n += by; pics++; }
        L.shift(); if (pics) break; continue;                    // (a picture costs more than its bytes: one a frame)
      }
      if (onCard(e.g) && !(e.inst && e.inst.some(s => !this.up.has(s)))) { L.shift(); continue; }          // (there already: it was not given back since)
      const by = geoBytes(e.g) + (e.inst ? e.inst.reduce((a, s) => a + s.instanceMatrix.array.byteLength, 0) : 0);
      if (n && n + by > max) break;
      if (e.inst) for (const s of e.inst) { const d = new THREE.InstancedMesh(e.g, NONE, 0); d.instanceMatrix = s.instanceMatrix; d.instanceColor = s.instanceColor; d.count = 1; kids.push(d); }
      else kids.push(new THREE.Mesh(e.g, NONE));
      n += by; if (e.inst) for (const s of e.inst) this.up.add(s); L.shift(); if (n >= max || kids.length > 60) break;
    }
    if (kids.length) {
      const r = this.renderer, prev = r.getRenderTarget(), auto = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate, S = STAND;
      const was = kids.map(k => k.geometry.drawRange); for (const k of kids) { k.frustumCulled = false; k.matrixAutoUpdate = false; k.geometry.drawRange = NOTHING; }
      S.children = kids; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.setRenderTarget(DOT); r.render(S, EYE); r.setRenderTarget(prev); r.shadowMap.autoUpdate = auto; r.shadowMap.needsUpdate = need; S.children = [];
      for (let i = kids.length - 1; i >= 0; i--) kids[i].geometry.drawRange = was[i];
    }
    this.sent += n; return this.hot.length + this.queue.length > 0;
  }
  // the drawing of samples (warm.js) sends their pictures too, from all over the level: those not needed yet go back
  trim(b) { for (const [t, u] of this.pics) if (texBytes(t) <= BIG * 4 && !u.its.some(it => it.done || it.b0 <= b + 14)) t.dispose(); }
  // everything the first bars show, before the start; the title or the card is up, so the helpings are larger
  prime(b, onStep = null) {
    this.trim(b); this.advance(b, 14); for (const t of this.big) this.queue.push({ t }); return this.flush(onStep); }
  flush(onStep = null) {
    const all = Math.max(1, this.queue.length + this.hot.length);
    return new Promise(done => { const step = () => { const t = performance.now(); let more = true; while (more && performance.now() - t < 14) more = this.send(4e6);
      if (onStep) onStep(1 - (this.queue.length + this.hot.length) / all); if (more) setTimeout(step, 0); else done(); }; step(); });
  }
  advance(b, ahead) { while (this.at < this.items.length && this.items[this.at].b0 <= b + ahead) { const it = this.items[this.at++]; if (it.b1 >= this.start - BEHIND) this.want(it, false); } }      // (long behind the place this try starts from: only if the camera comes to look its way)
  // once a frame, just after a picture is drawn (the culler's view is this picture's)
  tick(b) {
    if (!this.pics) return;          // (its programs are still being built)
    this.advance(b, AHEAD);
    // the camera may look further than that (the sky shots, the high views): whatever is nearly in the picture is wanted at once
    const I = this.items, C = this.culler, on = C.shadeOn; C.shadeOn = false;
    for (let n = Math.min(I.length, 1 + (I.length >> 4)); n > 0; n--) { const it = I[this.look = (this.look + 1) % I.length], q = it.q; if (!it.done && q.o.visible && C.sees(q.x, q.y, q.z, q.r + 40)) this.want(it, !(q.clip && C.gone(q.clip, q.x, q.y, q.z, q.r))); }
    if (this.hot.length || this.queue.length) this.send(this.hot.length ? MUCH : HELP);
    else for (let n = 0; n < 6 && this.done.length && this.done[0].b + BEHIND < Math.min(b, this.floor); n++) {
      const d = this.done.shift();
      if (!this.has(d)) continue;
      if (d.its.some(it => C.sees(it.q.x, it.q.y, it.q.z, it.q.r + 20))) { d.b = b - BEHIND + 4; const i = this.done.findIndex(e => e.b > d.b); this.done.splice(i < 0 ? this.done.length : i, 0, d); continue; }   // (still in the picture: asked again in a while)
      this.give(d);
    }
    C.shadeOn = on;
  }
}
