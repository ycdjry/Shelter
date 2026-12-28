// The world the line runs through: places, what stands in them, what answers a tap, and the change from one place to the
// next. It knows nothing about any one level: level/places.js lists the places, and each place is a builder that calls
// add(), onTap(), at(), each(). The game (main.js) calls build(), tap(), update(), hits().
import { Lamps } from './lamps.js';
import { offBed } from './way.js';
import { LINESUN } from './linelook.js';
import { Windows } from './windows.js';
import * as THREE from 'three';
import { held, known, tick, stopTweens, clamp, lerp, smooth, canvasTex } from 'models/core.js';
import { P, MPB, SPB, START, END, LINE_W, posAt, lineAt, yAt, distToPath, beatNear } from './path.js';
import { focusAt, heroPose, poseAt } from './camera.js';
import { lookScene, lookUpdate, setFinishes, finish } from './look.js';
import { Gems, Crowns, Pickups } from './pickups.js';
import { Signs } from './signs.js';
import { FilmSky, film } from './skies.js';
import { otherDist } from './two.js';
import { Solids } from './solids.js';

const S2 = Math.SQRT1_2;
// The front of a change of scene runs along (FX, FZ), a little off the diagonal like the view, from behind the camera out
// into the fog: 0.7 beats before the cut to 1 beat after it, reaching the line about on the cut's beat
const FL = Math.hypot(0.633, 0.774), FX = 0.633 / FL, FZ = 0.774 / FL, BEFORE = 0.7, AFTER = 1.0, BACK = 45, OUT = 90;      // (exactly 1 long: else a kilometre on, the old place stands 30 cm past the front, a pale bar on every tree)
// early: true in a place's row (or a number of beats, 1.6 for true): its front has gone all the way on the cut's own beat, so the first picture on the new phrase is the whole new place
// inward: true: the front comes the other way, from the sky line toward the camera: the new place shows its hills and its far ground first, the old one stays
// whole under the line until the end, and no half beat of the change has a bare field in it. For two places in the open, and out of a room

export class World {
  // places: places.js PLACES. low: a weak device
  constructor(scene, places, { low = false } = {}) {
    this.scene = scene; this.places = places; this.low = low; this.root = new THREE.Group(); scene.add(this.root);
    this.events = []; this.answers = new Map(); this.updaters = []; this.movers = []; this.clips = new Set(); this.missed = []; this.pre = [];
    this.st = held({ ev: 0, beat: START, t: 0 }); known(() => this.answers);
    this.cur = places[0]; Object.defineProperty(this, 'solids', { value: new Solids() });      // (hidden from rewind.js: it never changes in play)
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = !low; const s = this.sun.shadow, c = s.camera; s.mapSize.setScalar(low ? 1024 : 2048); s.bias = -0.0006; s.normalBias = 0.02; s.radius = 4;
    c.left = c.bottom = -30; c.right = c.top = 30; c.near = 1; c.far = 110;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); this.root.add(this.sun, this.sun.target, this.hemi);
    scene.fog = new THREE.Fog(0xffffff, 30, 95); scene.background = new THREE.Color();
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { top: { value: new THREE.Color() }, low: { value: scene.background } },
      vertexShader: 'varying float h; void main() { h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying float h; uniform vec3 top, low; void main() { gl_FragColor = vec4(mix(low, top, smoothstep(0.0, 0.55, h)), 1.0); }' }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.root.add(this.sky);
    this.fronts = places.slice(1).map(q => { const p = posAt(q.from), w = q.inward ? -1 : 1; return { q, B: q.early ? (q.early === true ? 1.6 : q.early) : BEFORE, A: q.early ? 0 : AFTER, s0: FX * p.x + FZ * p.z, way: w, pNew: new THREE.Plane(new THREE.Vector3(-FX * w, 0, -FZ * w), -1e9), pOld: new THREE.Plane(new THREE.Vector3(FX * w, 0, FZ * w), 1e9) }; });
    this.look = { exposure: 1, fogCol: scene.background }; this.keys(); this.film = places.some(q => q.keys.some(k => k[1].film)) ? new FilmSky(this) : null;
  }

  // ---------------------------------------------------------------- building (level/*.js)
  // in steps, so that the page can move its loading bar and take a tap
  *build() {
    const n = this.places.length; let i = 0;
    for (const q of this.places) { this.cur = q; yield i++ / n; yield* q.build(this); }
    this.cur = null; this.gems = new Gems(this); this.crowns = new Crowns(this); this.pickups = new Pickups(this); this.signs = new Signs(this);
    this.lamps?.make(); this.windows?.make();
    this.solids.close(); this.events.sort((a, b) => a.beat - b.beat); this.cut(); yield 1; lookScene(this.root);
    const seam = canvasTex(64, 128, (g, w, h) => { const l = g.createLinearGradient(0, h, 0, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.3, 'rgba(255,255,255,.3)'); l.addColorStop(0.5, 'rgba(255,255,255,1)'); l.addColorStop(0.57, 'rgba(255,255,255,.45)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, w, h); });
    // a low band of light on the ground where the front stands. It goes on under the ground: where there is none (a cliff, a sea of cloud) it must not end in a hard edge. (Low: a tall curtain washes the whole picture pale as it passes the camera)
    this.seam = new THREE.Mesh(new THREE.PlaneGeometry(160, 9), new THREE.MeshBasicMaterial({ map: seam, color: 0xfff6ec, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.seam.rotation.y = Math.atan2(FX, FZ); this.seam.visible = false; this.seam.renderOrder = 6; this.root.add(this.seam);
  }
  // puts a thing into the place being built. solid: the line can crash into it, just as it is drawn (solids.js; it is moved
  // aside a little if it stands too near the way): true, or [width, depth] round its middle, for a tree that is solid only
  // at its trunk. ry turns it; it looks toward +z by itself. Whatever stands within 5 m of the way and looks hard must be solid
  add(o, x = 0, z = 0, { y = 0, ry = 0, solid = false } = {}) {
    o.position.set(x, y, z); o.rotation.y = ry; this.root.add(o); this.own(o);
    if (solid) this.solids.add(o, this.cur, { only: solid === true ? null : solid });
    if (o.userData.update) this.movers.push({ o, b: beatNear(x, z) });
    return o;
  }
  // The same thing set out many times, for what nobody touches: a wood on the hills, drifts of flowers. One draw per part
  // instead of one per thing. places: [[x, y, z, turn, scale], ...]
  many(o, places, { shadow = true } = {}) {
    o.updateMatrixWorld(true); const M = new THREE.Matrix4(), T = new THREE.Vector3(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), K = new THREE.Vector3(), out = [];
    if (places.length) o.traverse(m => { if (!m.isMesh) return; const k = m.isInstancedMesh ? m.count : 1, im = new THREE.InstancedMesh(m.geometry, m.material, places.length * k), I = new THREE.Matrix4(), c = new THREE.Color();
      places.forEach(([x, y, z, ry = 0, s = 1], i) => { M.compose(T.set(x, y, z), Q.setFromAxisAngle(up, ry), K.setScalar(s)).multiply(m.matrixWorld); for (let j = 0; j < k; j++) { if (k > 1) m.getMatrixAt(j, I); im.setMatrixAt(i * k + j, k > 1 ? I.premultiply(M) : M); if (m.instanceColor) { m.getColorAt(j, c); im.setColorAt(i * k + j, c); } } });
      im.name = o.name; for (const k of ['onBeforeShadow', 'onAfterShadow', 'onBeforeRender', 'onAfterRender']) if (Object.hasOwn(m, k)) im[k] = m[k];      // (a crown throws a lighter shadow: plants.js lightShade)
      im.castShadow = shadow && m.castShadow; im.receiveShadow = m.receiveShadow; im.computeBoundingSphere(); out.push(this.add(im)); });
    return out;
  }
  // a thing belongs to the place being built: it comes in with that place's front and goes with the next one's
  own(o) { const i = this.places.indexOf(this.cur), c = []; o.userData.place = i; if (i > 0) c.push(this.fronts[i - 1].pNew); if (i < this.fronts.length) c.push(this.fronts[i].pOld); if (c.length) { o.userData.clip = c; this.clips.add(o); } }
  // the answer to the tap at beat b (the chart's beat, or the nearest corner's): fn(beat). A thing with userData.react can be passed as it is
  onTap(b, fn) { let k = 1; for (let i = 1; i < P.length - 1; i++) if (Math.abs(P[i].beat - b) < Math.abs(P[k].beat - b)) k = i; const L = this.answers.get(k) || []; L.push(fn.isObject3D ? () => fn.userData.react('tap', 1) : fn); this.answers.set(k, L); }
  // something that happens when the line passes beat b, tapped or not
  at(b, fn) { this.events.push({ beat: b, fn }); }
  // a lamp that lights what stands round it (lamps.js): { light(seconds) }
  lamp(x, z, o) { if (!this.lamps) { this.lamps = new Lamps(this); this.before((r) => this.lamps.draw(r, this.seat, this.st.beat)); } return this.lamps.add(x, z, o); }
  // a window the sun comes in by, looking into the room along ry (windows.js). From the first one on, the sun of this place comes in by its windows only
  window(x, z, ry, o) { if (!this.windows) { this.windows = new Windows(this); this.before((r) => this.windows.draw(r, this.seat, this.st.beat)); } this.windows.add(x, z, ry, o); }
  // a picture the place needs before the real one is drawn (a mirror for wet ground, say): fn(renderer, camera, scene). Draw it
  // into a target of your own, at half size, put the renderer back as it was, and draw nothing that is not near
  before(fn) { this.pre.push(fn); }
  // something that moves all the time: fn(beat, dt, seconds, head)
  each(fn) { this.updaters.push(fn); }

  // ---------------------------------------------------------------- where to put things
  // f metres ahead of the line at beat b and r to its right, as the picture sees it (it looks along the diagonal)
  side(b, f, r) { const p = posAt(b); return { x: p.x + S2 * (f - r), z: p.z + S2 * (f + r) }; }
  // how far the nearest edge of the way is; in a place that has a wide road laid (way.js), that counts too
  gap(x, z) { return Math.min(distToPath(x, z, START, END), otherDist(x, z), this.cur?.road ? offBed(x, z) + 1.6 : 1e9) - LINE_W / 2; }
  // May a thing of half width hw, half depth hd and height H, turned by ry, stand at (x, z)? It must not come between the
  // camera and the line, nor hide the next three beats of the way, nor stand big and close in front of the camera: on a
  // wide screen and on an upright phone. Ask it for everything taller than about 1.1 m; what is lower hides nothing.
  // low: how high above the ground its lowest point hangs, for a string of lamps or of flags: one may look under it
  clear(x, z, { hw, hd = hw, H, ry = 0, y = 0, low = 0 }) {
    const C = this.cams || (this.cams = new Map()), bn = beatNear(x, z), co = Math.cos(ry), si = Math.sin(ry), top = y + H;
    const to = (px, pz) => { const dx = px - x, dz = pz - z; return [co * dx - si * dz, si * dx + co * dz]; };                       // into the thing's own axes
    for (const tall of [false, true]) for (let b = Math.max(START, Math.floor(bn) - 14); b <= bn + 6; b += 0.5) {
      const k = b + (tall ? 'p' : 'w'); let c = C.get(k); if (!c) C.set(k, c = heroPose(poseAt(focusAt(b, tall), yAt(b), b, tall), b, tall));
      const [cx, cz] = to(c.p[0], c.p[2]), away = Math.hypot(Math.max(0, Math.abs(cx) - hw), Math.max(0, Math.abs(cz) - hd)), front = (x - c.p[0]) * (c.t[0] - c.p[0]) + (z - c.p[2]) * (c.t[2] - c.p[2]) > 0;
      if (away < 1.5 && c.p[1] < top + 1 || front && H > 3 && away < 7 && c.p[1] < top + 7) return false;
      for (const a of [0, 1, 2, 3]) {                                                       // the part of the sight line that is lower than its top: does it go through?
        const s = lineAt(b + a), sy = yAt(b + a) + 0.4, [lx, lz] = to(s.x, s.z); let t0 = c.p[1] > top ? (c.p[1] - top) / Math.max(1e-6, c.p[1] - sy) : 0, t1 = low > 0 ? Math.min(0.985, (c.p[1] - y - low) / Math.max(1e-6, c.p[1] - sy)) : 0.985;
        for (const [p, q, h] of [[cx, lx, hw + 0.4], [cz, lz, hd + 0.4]]) { const d = q - p; if (Math.abs(d) < 1e-6) { if (Math.abs(p) > h) t1 = -1; continue; } const u = (-h - p) / d, v = (h - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
        if (t0 < t1) return false;
      }
    }
    return true;
  }

  // Puts a set of things down as one: things: [[object, x, z, ry, solid?], ...] in metres round the set's middle, looking
  // toward +z; asked for at side(b, f, r), turned by ry (or at `spot`). It looks for the nearest spot to that where every one of them is
  // off the way (room: metres), clear of what stands already, and, if it is tall, out of the camera's sight lines.
  // Returns the spot, or null when there is none within `reach` (then nothing is put down: move it or make it smaller;
  // it is noted in `missed`, which stills.cjs and playthrough.cjs report; not with
  // `maybe`, for the small things thrown in by the dozen, where a few less do no harm)
  group(things, b, f, r, { ry = 0, room = 0.7, reach = 6, y = null, spot = null, maybe = false } = {}) {
    const c = Math.cos(ry), s = Math.sin(ry), at = spot || this.side(b, f, r), L = things.map(([o, x, z, t = 0, solid = true]) => { const q = size(o); return { o, dx: c * x + s * z, dz: -s * x + c * z, ry: ry + t, solid, ...q }; });
    const T = this.taken || (this.taken = []); let best = null, bd = 1e9;
    for (let i = -reach; i <= reach; i += 0.5) for (let j = -reach; j <= reach; j += 0.5) { const d = i * i * 0.6 + j * j; if (d >= bd || d > reach * reach) continue; const X = at.x + S2 * (i - j), Z = at.z + S2 * (i + j); if (L.every(q => this.fits(q, X + q.dx, Z + q.dz, room, T))) { best = { x: X, z: Z }; bd = d; } }
    if (!best && maybe) return null; if (!best) { const m = { what: L.map(q => q.o.name || '?').join(' + '), beat: +(spot ? beatNear(spot.x, spot.z) : b).toFixed(1), side: +this.gap(at.x, at.z).toFixed(1), place: this.cur.id }; this.missed.push(m); console.info(`no room for ${m.what} at beat ${m.beat}`); return null; }
    for (const q of L) { const x = best.x + q.dx, z = best.z + q.dz; this.add(q.o, x, z, { ry: q.ry, solid: q.solid, y: y ? y(x, z) : 0 }); T.push({ x: q.o.position.x, z: q.o.position.z, c: Math.cos(q.ry), s: Math.sin(q.ry), hw: q.hw, hd: q.hd, H: q.H, low: q.low, place: this.cur, o: q.o }); }
    if (L.length === 1) best = { x: L[0].o.position.x, z: L[0].o.position.z };       // (it may have been moved aside: its light goes with it)
    return best;
  }
  fits(q, x, z, room, T) {
    const c = Math.cos(q.ry), s = Math.sin(q.ry), flat = q.H < 0.15; if (!flat) for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) { const px = x + c * u * q.hw + s * v * q.hd, pz = z - s * u * q.hw + c * v * q.hd; if (q.low < 1.7 && this.gap(px, pz) < room) return false; }
    // (two boxes seen from above are clear of each other if along one of their four sides there is a gap between them)
    if (!flat) for (const t of T) { if (t.place !== this.cur || t.H < 0.15 || t.low > q.H || q.low > t.H) continue; const dx = x - t.x, dz = z - t.z, m = Math.abs(c * t.c + s * t.s), n = Math.abs(s * t.c - c * t.s), g = 0.15;
      if (Math.abs(t.c * dx - t.s * dz) < t.hw + g + m * q.hw + n * q.hd && Math.abs(t.s * dx + t.c * dz) < t.hd + g + n * q.hw + m * q.hd && Math.abs(c * dx - s * dz) < q.hw + g + m * t.hw + n * t.hd && Math.abs(s * dx + c * dz) < q.hd + g + n * t.hw + m * t.hd) return false; }
    return q.H < 1.1 || this.clear(x, z, q);
  }

  // ---------------------------------------------------------------- the change of scene
  // each clipped thing's materials get its planes; a material that other things share is copied first, with its shader changes
  cut() {
    const ids = new Map(), key = (c) => c.map(p => { if (!ids.has(p)) ids.set(p, ids.size); return ids.get(p); }).join(), owner = new Map(), users = new Map(), copies = new Map();
    for (const o of this.clips) o.traverse(m => { if (m.material) owner.set(m, o.userData.clip); });
    this.scene.traverse(m => { if (m.material) for (const t of [].concat(m.material)) { if (!users.has(t)) users.set(t, new Set()); users.get(t).add(key(owner.get(m) || [])); } });
    for (const [m, c] of owner) {
      const k = key(c), one = (t) => {
        if (t.isShaderMaterial) { if (t.clipping) t.clippingPlanes = c; return t; }           // (a shader of your own: write the clipping chunks into it and set clipping)
        let q = t; if (users.get(t).size > 1) { q = copies.get(t.uuid + k); if (!q) { q = t.clone(); q.onBeforeCompile = t.onBeforeCompile; q.customProgramCacheKey = t.customProgramCacheKey; q.defines = t.defines; copies.set(t.uuid + k, q); } }
        q.clippingPlanes = c; q.clipShadows = true; return q; };
      m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material);
    }
  }
  sweep(beat, head) {
    let now = null;
    for (const F of this.fronts) {
      const t = (beat - F.q.from + F.B) / (F.B + F.A), w = F.way, k = w < 0 ? 1 - t : t, f = k <= 0 ? -1e9 : k >= 1 ? 1e9 : F.s0 + (w < 0 ? lerp(OUT, -BACK, smooth(t)) : lerp(-BACK, OUT, smooth(t))) + 330 * k ** (F.q.early ? 5 : 9);       // (at its far end it runs out to the horizon: far land must not pop)
      F.pNew.constant = f * w; F.pOld.constant = -f * w; if (t > 0 && t < 1) now = { F, t, f };
    }
    if (this.seam.visible !== !!now) this.seam.visible = !!now; if (!now) return null;
    const d = now.f - (FX * head.x + FZ * head.z); this.seam.position.set(head.x + FX * d, (head.y || 0) - 0.05, head.z + FZ * d); this.seam.material.opacity = 0.22 * Math.sin(Math.PI * now.t);
    const w = now.F.way, far = 330 * (w < 0 ? 1 - now.t : now.t) ** (now.F.q.early ? 5 : 9); return { dx: FX * w, dz: FZ * w, s0: w < 0 ? -now.F.s0 - OUT - far : now.F.s0 - BACK + far, run: BACK + OUT, k: now.t, secs: (now.F.B + now.F.A) * SPB, col: now.F.q.frontColour ?? 0xfff2e6 };
  }

  // ---------------------------------------------------------------- light
  // the places' lights and finishes as keys: held inside a place, going over while the front runs
  keys() {
    const K = this.K = [], col = (c) => new THREE.Color(c);
    this.places.forEach((q, i) => q.keys.forEach(([b, L, f], j) => {
      const at = Math.max(b, q.from), l = { ...L, sun: { ...L.sun, c: col(L.sun.colour) }, sky: col(L.sky), ground: col(L.ground), air: col(L.air).multiplyScalar(L.airK || 1), top: col(L.top ?? L.air), fog: L.fog || [30, 95], film: film({ hor: L.air, mid: L.top ?? L.air, zen: L.top ?? L.air, ...(L.film || { cum: 0, high: 0, disc: 0 }) }), con: L.con ?? 1 }, F = finish(f);
      if (i && !j) { const w = K[K.length - 1]; K.push([at - this.fronts[i - 1].B, w[1], w[2]], [at + this.fronts[i - 1].A, l, F]); } else K.push([i || j ? at : -1e9, l, F]);
    }));
    const e = K[K.length - 1]; K.push([1e9, e[1], e[2]]); setFinishes(K.map(k => [k[0], k[2]]));
  }
  light(beat, dt, head, front) {
    const K = this.K; let i = 0; while (i < K.length - 2 && K[i + 1][0] <= beat) i++;
    const a = K[i][1], b = K[i + 1][1], f = smooth((beat - K[i][0]) / (K[i + 1][0] - K[i][0])), { sun, hemi, scene, look } = this, mix = (k) => lerp(a[k], b[k], f);
    sun.color.copy(a.sun.c).lerp(b.sun.c, f); sun.intensity = lerp(a.sun.k, b.sun.k, f); LINESUN.value = lerp(a.sun.line ?? a.sun.k, b.sun.line ?? b.sun.k, f) / Math.max(0.01, sun.intensity); const sx = lerp(a.sun.x, b.sun.x, f), sz = lerp(a.sun.z, b.sun.z, f);
    const q = 60 / sun.shadow.mapSize.x * 4, hx = Math.round((head.x + 4) / q) * q, hz = Math.round((head.z + 4) / q) * q;        // (in whole steps of the shadow's grid, or its edges crawl)
    const sy = lerp(a.sun.y ?? 34, b.sun.y ?? 34, f), far = Math.max(1, 52 / Math.hypot(sx, sy, sz));                                  // (a low sun stands further off, or tall things would be behind it)
    sun.target.position.set(hx, 0, hz); sun.position.set(hx + sx * far, sy * far, hz + sz * far);
    hemi.color.copy(a.sky).lerp(b.sky, f); hemi.groundColor.copy(a.ground).lerp(b.ground, f); hemi.intensity = mix('hemi');
    scene.background.copy(a.air).lerp(b.air, f); scene.fog.color.copy(scene.background); scene.fog.near = lerp(a.fog[0], b.fog[0], f); scene.fog.far = lerp(a.fog[1], b.fog[1], f);
    if (this.film) this.film.set(a.film, b.film, f, sx, sz, 240 + beat * 1.4, head); else { this.sky.material.uniforms.top.value.copy(a.top).lerp(b.top, f); this.sky.position.set(head.x, 0, head.z); }
    for (const k of ['exposure', 'bloom', 'aces', 'sat', 'con']) look[k] = mix(k);
    this.sunX = sx * 34 / sy; this.sunZ = sz * 34 / sy;                  // (its slant, as if it stood at 34)
    lookUpdate(beat, this.st.t, scene.background, front, sun.color, this.sunX, this.sunZ);
  }

  // ---------------------------------------------------------------- playing
  tap(k) { for (const f of this.answers.get(k) || []) f(P[k].beat); }
  update(beat, dt, head) {
    const S = this.st; S.t += dt;
    while (S.ev < this.events.length && this.events[S.ev].beat <= beat) this.events[S.ev++].fn(beat);
    S.beat = beat; this.seat = head; for (const m of this.movers) if (Math.abs(m.b - beat) < 14) m.o.userData.update(dt, S.t);
    for (const f of this.updaters) f(beat, dt, S.t, head);
    this.gems.update(beat, S.t); this.crowns.update(beat, S.t); this.pickups.update(beat, dt, head); this.signs.update(beat);
    this.light(beat, dt, head, this.sweep(beat, head));
  }
  // starting further on: everything the line has passed by then has happened
  skipTo(b) {
    for (let k = 1; k < P.length - 1 && P[k].beat < b; k++) { this.tap(k); tick(20); }
    while (this.st.ev < this.events.length && this.events[this.st.ev].beat <= b) { this.events[this.st.ev++].fn(b); tick(20); } tick(20); stopTweens();
    this.gems.skipTo(b); this.crowns.skipTo(b);
  }
  // does the line, going on from (x0, z0) to (x, z), touch anything that is drawn? (solids.js)
  hits(x0, z0, x, z, beat) { return this.solids.hit(x0, z0, x, z, yAt(beat), this.placeAt(beat)); }
  placeAt(beat) { let q = this.places[0]; for (const o of this.places) if (o.from <= beat) q = o; return q; }
  // things that stand in the way on the beat: must be empty (scripts/tapcheck.cjs asks)
  // for layout.cjs: what lies flat on the ground (the crowns' marks, the percent signs) with a few points of each, [x, z]
  flats() {
    const L = this.pickups.marks.map(m => ({ what: 'crown mark', beat: m.cr.beat, y: m.g.position.y, pts: Array.from({ length: 13 }, (_, i) => i ? [m.g.position.x + m.R * Math.cos(i) , m.g.position.z + m.R * Math.sin(i)] : [m.g.position.x, m.g.position.z]) })), v = new THREE.Vector3();
    for (const s of this.signs.list) { s.g.updateMatrixWorld(); const p = s.g.geometry.attributes.position, pts = []; for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(s.g.matrixWorld); pts.push([v.x, v.z]); } L.push({ what: s.word + ' sign', beat: (s.from + s.to) / 2, y: s.g.position.y, pts }); }
    return L;
  }
  blocked() { const out = []; for (let b = START; b < END; b += 0.05) { if (yAt(b) > 0.5) continue; const p = lineAt(b), h = this.hits(p.x, p.z, p.x, p.z, b); if (h) out.push([+b.toFixed(2), h.o.name || h.o.userData.id]); } return out; }
}
// half its width and depth, and its height
const air = (m) => [].concat(m.material).every(t => t && (!t.depthWrite || t.blending === THREE.AdditiveBlending));       // (light drawn as a sheet takes no room)
function size(o) {
  o.updateMatrixWorld(true); const b = new THREE.Box3(), q = new THREE.Box3(); o.traverse(m => { if (!m.isMesh || air(m)) return; const g = m.isInstancedMesh ? m : m.geometry; if (!g.boundingBox) g.computeBoundingBox(); b.union(q.copy(g.boundingBox).applyMatrix4(m.matrixWorld)); }); if (b.isEmpty()) return { hw: 0, hd: 0, H: 0, low: 0 };
  return { hw: (b.max.x - b.min.x) / 2, hd: (b.max.z - b.min.z) / 2, H: b.max.y, low: Math.max(0, b.min.y) }; }
