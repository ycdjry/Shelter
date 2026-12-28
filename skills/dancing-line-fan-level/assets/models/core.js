// The toolkit every model in this folder is made with. It imports nothing but three.
//
//   Kit         put a thing together from parts; the whole becomes ONE mesh with one material, so a chest of sixty parts
//               costs one draw. Every part keeps its colour, what it is made of and which way its grain runs
//   box, lathe, ball, tube, sheet, blade, puff    the shapes nearly everything is built from
//   mat, mesh, rbox, glow, canvasTex              for things that need more than one material
//   model(...)  wraps a builder into makeXxx({ seed, scale, colors, ... })
//   tick(dt)    call it once a frame: it runs the answers to the taps
//   held, known what changes while the level plays is kept in these, so a revive can put it back without building again
//   setWind     marks a material as one that sways; the game's shared look reads the mark (userData.wind)
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const place = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(sx, sy, sz));
// numbers from a seed: the same seed gives the same thing, always. Never Math.random() in a model
export const rngOf = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const rng = rngOf;
export const pick = (r, list) => list[Math.floor(r() * list.length)];

// ---------------------------------------------------------------- what a revive has to put back
export const HELD = [], KNOWN = [];
export const held = (o) => { HELD.push(o); return o; };
export const known = (f) => { KNOWN.push(f); };

// ---------------------------------------------------------------- time
export const ease = {
  out: (k) => 1 - Math.pow(1 - k, 3), inOut: (k) => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2,
  back: (k) => { const c = 2.2; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
};
const TWEENS = [];
export const tween = (dur, fn, delay = 0) => { TWEENS.push({ t: -delay, dur, fn }); };
export function tick(dt) { for (let i = TWEENS.length - 1; i >= 0; i--) { const w = TWEENS[i]; w.t += dt; if (w.t < 0) continue; const k = Math.min(1, w.t / w.dur); w.fn(k); if (k >= 1) TWEENS.splice(i, 1); } }
export const stopTweens = () => { TWEENS.length = 0; };

// ---------------------------------------------------------------- repainting
// A model names its colours: colors: { cloth: [0xb9707f, 0xcf8c98, 0x9a5768] } (the main one, then its lighter and darker
// kin). makeArmchair({ colors: { cloth: 0x5f7f9a } }) swaps the main one; the kin follow with the same steps between them.
let SWAP = null, SIG = '';
export const paint = (c) => SWAP && SWAP.has(c) ? SWAP.get(c) : c;
export const css = (c) => '#' + new THREE.Color(paint(c)).getHexString();        // the same for a colour drawn on a canvas
export const sig = () => SIG;
const _h = { h: 0, s: 0, l: 0 }, _g = { h: 0, s: 0, l: 0 }, _o = { h: 0, s: 0, l: 0 };
function swapOf(names, over) {
  const m = new Map(); for (const k in over) { const L = names && names[k]; if (!L) continue; const list = [].concat(L), to = [].concat(over[k]), a = new THREE.Color(list[0]).getHSL(_h), b = new THREE.Color(to[0]).getHSL(_g);
    list.forEach((c, i) => { if (to[i] !== undefined) { m.set(c, new THREE.Color(to[i]).getHex()); return; } const q = new THREE.Color(c).getHSL(_o); m.set(c, new THREE.Color().setHSL((b.h + q.h - a.h + 1) % 1, clamp(a.s > 0.02 ? b.s * q.s / a.s : b.s), clamp(b.l + q.l - a.l, 0.02, 0.98)).getHex()); }); }
  return m;
}
// what has been built once is kept (a second chest costs no memory); a repainted one is kept apart
const ONCE = new Map();
export const once = (k, f) => { k = SIG + k; let v = ONCE.get(k); if (v === undefined) ONCE.set(k, v = f()); return v; };

// ---------------------------------------------------------------- the wrapper round every builder
// build(opts, r) returns an Object3D, or { g, react(kind, strength), update(dt, t) }. What comes out stands on y = 0, looks
// toward +z, is in metres (the line is 0.8 wide), and carries userData.react where a tap has something to say
export function model(id, meta, build) {
  const make = (opts = {}) => {
    if (opts.seed !== undefined) opts = { ...opts, seed: Math.abs(Math.round(opts.seed)) || 0 };      // 0, -3 and 2.7 are seeds too: makers count with them
    const r = rngOf((opts.seed ?? 1) * 7919 + 17), was = [SWAP, SIG]; let p;
    if (opts.colors) { SWAP = swapOf(meta.colors, opts.colors); SIG = [...SWAP].join('/') + '|'; }
    try { p = build(opts, r); } finally { [SWAP, SIG] = was; }
    const o = new THREE.Group(); const g = p.isObject3D ? p : p.g; o.name = id; o.add(g); Object.assign(o.userData, g.userData, { id }); if (opts.scale) o.scale.setScalar(opts.scale);
    if (p.react) o.userData.react = (kind = 'tap', strength = 1) => p.react(kind, strength);
    if (p.update) o.userData.update = (dt, t) => p.update(dt, t);
    return o;
  };
  make.id = id; make.meta = meta; return make;
}

// ---------------------------------------------------------------- the material of a Kit
export const PAINT = 0, WOOD = 1, CLOTH = 2, METAL = 3, GLAZE = 4, PAPER = 5, LEAF = 6;
const _m = new THREE.Matrix4(), _l = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _n3 = new THREE.Matrix3();
const CRAFT = new Map();
export function craftMat(o = {}) {
  const key = JSON.stringify(o); if (CRAFT.has(key)) return CRAFT.get(key);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: o.flat ? THREE.FrontSide : THREE.DoubleSide, color: o.color ?? 0xffffff });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aG; varying vec4 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vG = aG;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vG;
      float cH(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float cN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(cH(i), cH(i + vec2(1, 0)), f.x), mix(cH(i + vec2(0, 1)), cH(i + vec2(1, 1)), f.x), f.y); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      float cK = floor(vG.w + 0.5), cRf = 0.62, cMt = 0.0;
      if (cK > 0.5 && cK < 1.5) {                   // wood: long figure, fine pores along the grain
        vec2 q = vec2(vG.y * 0.8 + vG.z * 1.1, vG.x); float w = cN(vec2(q.x * 1.6, q.y * 0.28)), rg = fract(q.x * 2.4 + w * 2.6);
        float fig = smoothstep(0.0, 0.6, rg) * (1.0 - smoothstep(0.74, 1.0, rg)), fd = 1.0 - smoothstep(0.35, 1.2, fwidth(q.x) * 46.0);
        diffuseColor.rgb *= 0.80 + 0.26 * fig + 0.22 * (cN(vec2(q.x * 46.0, q.y * 1.7)) - 0.5) * fd + 0.14 * (cN(q * vec2(0.9, 0.22) + 9.0) - 0.5); cRf = 0.58 + 0.12 * (1.0 - fig);
      } else if (cK > 1.5 && cK < 2.5) {            // cloth: the weave close to, soft mottling
        vec2 q = vec2(vG.x, vG.y + vG.z) * 15.0; float fd = 1.0 - smoothstep(0.25, 0.7, max(fwidth(q.x), fwidth(q.y)));
        diffuseColor.rgb *= 0.97 + 0.11 * fd * (abs(fract(q.x) - 0.5) + abs(fract(q.y) - 0.5) - 0.5) + 0.12 * (cN(q * 0.11) - 0.5); cRf = 0.95;
      } else if (cK > 2.5 && cK < 3.5) { cRf = 0.3 + 0.15 * cN(vG.xy * 6.0); cMt = 0.7; }
      else if (cK > 3.5 && cK < 4.5) { cRf = 0.24; diffuseColor.rgb *= 0.97 + 0.06 * cN(vG.xy * 3.0 + vG.z); }
      else if (cK > 4.5 && cK < 5.5) { float fd = 1.0 - smoothstep(0.2, 0.8, fwidth(vG.y) * 40.0); diffuseColor.rgb *= 1.0 - 0.16 * fd * step(0.62, fract(vG.y * 40.0 + 0.3 * cN(vG.xz * 3.0))); cRf = 0.9; }
      else if (cK > 5.5) { cRf = 0.5; diffuseColor.rgb *= 0.9 + 0.2 * cN(vG.xy * 2.0); }
      else { diffuseColor.rgb *= 0.975 + 0.05 * cN(vG.xy * 2.2 + vG.z * 1.7); }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = cRf;')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = cMt;'); };
  m.customProgramCacheKey = () => 'craft'; CRAFT.set(key, m); return m;
}

// ---------------------------------------------------------------- the kit
export class Kit {
  constructor(seed = 7) { this.r = rngOf(seed); this.P = []; this.N = []; this.C = []; this.G = []; this.I = []; this.m = new THREE.Matrix4(); }
  at(x, y, z, o, fn) { const old = this.m.clone(); this.m.multiply(_l.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), _s.setScalar(o.s || 1))); fn(this); this.m.copy(old); return this; }
  // o: rx ry rz, s or sx sy sz, g: the grain's axis (0 x, 1 y, 2 z; else the longest), v: how far its shade may differ, tint(x, y, z) -> factor
  add(g, col, kind = PAINT, x = 0, y = 0, z = 0, o = {}) {
    const sx = o.sx ?? o.s ?? 1, sy = o.sy ?? o.s ?? 1, sz = o.sz ?? o.s ?? 1, p = g.attributes.position, n = g.attributes.normal, base = this.P.length / 3;
    _m.multiplyMatrices(this.m, _l.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), _s.set(sx, sy, sz))); _n3.getNormalMatrix(_m);
    if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, d = [(b.max.x - b.min.x) * sx, (b.max.y - b.min.y) * sy, (b.max.z - b.min.z) * sz], ax = o.g ?? d.indexOf(Math.max(...d));
    const sd = kind === PAPER ? 0 : this.r() * 40, vr = 1 + (this.r() - 0.5) * (o.v ?? (kind === WOOD ? 0.16 : 0.04)), L = [0, 0, 0]; _c.set(paint(col));
    for (let i = 0; i < p.count; i++) {
      L[0] = p.getX(i) * sx; L[1] = p.getY(i) * sy; L[2] = p.getZ(i) * sz; const t = o.tint ? o.tint(p.getX(i), p.getY(i), p.getZ(i)) * vr : vr;
      this.G.push(L[ax] + sd, (kind === PAPER ? L[1] : L[(ax + 1) % 3]) + sd * 0.37, L[(ax + 2) % 3] + sd * 0.71, kind);
      _v.fromBufferAttribute(p, i).applyMatrix4(_m); this.P.push(_v.x, _v.y, _v.z); _v.fromBufferAttribute(n, i).applyMatrix3(_n3).normalize(); this.N.push(_v.x, _v.y, _v.z);
      this.C.push(_c.r * t, _c.g * t, _c.b * t); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.I.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.I.push(base + i);
    return this;
  }
  // ao: how much darker it is at the floor, and up to what height
  geo(ao = 0.3, h = 0.7) {
    if (ao) for (let i = 0; i < this.P.length; i += 3) { const k = 1 - ao * (1 - smooth(this.P[i + 1] / h)); this.C[i] *= k; this.C[i + 1] *= k; this.C[i + 2] *= k; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('aG', new THREE.Float32BufferAttribute(this.G, 4)); g.setIndex(this.I); g.computeBoundingSphere(); return g;
  }
}
export const craft = (g, o) => { const m = new THREE.Mesh(g, craftMat(o)); m.castShadow = m.receiveShadow = true; return m; };

// ---------------------------------------------------------------- the shapes
export function box(w, h, d, r = 0.03) {
  r = Math.min(r, w * 0.49, h * 0.49, d * 0.49); return once(`b${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${r.toFixed(3)}`, () => {
    const X = w / 2, Y = h / 2, Z = d / 2, P = [], N = [], I = [], id = {};
    for (const a of [0, 1, 2]) for (const s of [-1, 1]) for (const u of [-1, 1]) for (const v of [-1, 1]) { const q = [0, 0, 0], n = [0, 0, 0], H = [X, Y, Z]; q[a] = s * H[a]; q[(a + 1) % 3] = u * (H[(a + 1) % 3] - r); q[(a + 2) % 3] = v * (H[(a + 2) % 3] - r); n[a] = s; id[[a, s, u, v]] = P.length / 3; P.push(...q); N.push(...n); }
    const tri = (a, b, c) => { const g = (i) => V3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), A = g(a), n = g(b).sub(A).cross(g(c).sub(A)); if (n.dot(A.add(g(b)).add(g(c))) < 0) I.push(a, c, b); else I.push(a, b, c); };
    const K = (a, sg) => { const s = sg[a], u = sg[(a + 1) % 3], v = sg[(a + 2) % 3]; return id[[a, s, u, v]]; };
    for (const a of [0, 1, 2]) for (const s of [-1, 1]) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => id[[a, s, u, v]]); tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); }
    for (const a of [0, 1, 2]) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const s of [-1, 1]) for (const t of [-1, 1]) { const S = (e) => { const g = [0, 0, 0]; g[a] = s; g[b] = t; g[c] = e; return g; }; const p = K(a, S(-1)), q = K(a, S(1)), u = K(b, S(1)), v = K(b, S(-1)); tri(p, q, u); tri(p, u, v); } }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(K(0, [x, y, z]), K(1, [x, y, z]), K(2, [x, y, z]));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g; });
}
export const lathe = (pts, seg = 18) => once('l' + seg + pts.join(';'), () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y)), seg));
export const TOR = () => once('tor', () => new THREE.TorusGeometry(1, 0.05, 6, 40).rotateX(Math.PI / 2));
export const ball = (seg = 12) => once('s' + seg, () => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)));
export const tube = (pts, r, seg = 16, rad = 6, closed = false) => once('t' + [r, seg, rad, closed] + pts.map(p => p.map(q => q.toFixed(3))).join(';'), () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p)), closed), seg, r, rad, closed));
export const rod = (k, a, b, r, col, kind = METAL) => { const A = V3(...a), D = V3(...b).sub(A), L = D.length(); _q.setFromUnitVectors(V3(0, 1, 0), D.normalize()); const e = new THREE.Euler().setFromQuaternion(_q, 'YXZ'); return k.add(once('rod', () => new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0)), col, kind, ...a, { sx: r, sy: L, sz: r, rx: e.x, ry: e.y, rz: e.z, g: 1 }); };
// a surface: f(u, v) -> [x, y, z], u and v 0..1
export function sheet(key, nu, nv, f, wrap = false) {
  return once('f' + key, () => { const P = [], U = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { P.push(...f(i / nu, j / nv)); U.push(i / nu, j / nv); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    if (wrap) { const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j, b = nu * (nv + 1) + j; _v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, _v.x, _v.y, _v.z); n.setXYZ(b, _v.x, _v.y, _v.z); } }
    return g; });
}
// a blade: pointed, folded along the middle, arching over
export const blade = (len, wid, droop = 0.4, fold = 0.3, nv = 7) => sheet(`bl${len},${wid},${droop},${fold},${nv}`, 2, nv, (u, v) => { const w = Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, 0.04 + v * 0.96))), 0.75) * (1 - 0.25 * v), x = (u - 0.5) * wid * w; return [x, v * len * (1 - 0.18 * v * droop), Math.abs(u - 0.5) * wid * fold * w - v * v * len * droop]; });
// cloth folded into a flat pile: the folds round in front, the edges open at the back
export const folded = (k, w, h, d, col, x, y, z, o = {}) => { const n = o.n || 3; for (let i = 0; i < n; i++) k.add(box(w * (1 - 0.02 * (i % 2)), h / n * 1.06, d * (1 - 0.015 * i), h / n * 0.45), col, CLOTH, x + (k.r() - 0.5) * 0.03, y + h / n * (i + 0.5), z + (k.r() - 0.5) * 0.03, { ry: (o.ry || 0) + (k.r() - 0.5) * 0.04, v: 0.09 }); };
// a brass bail pull, for drawers
export const pull = (k, x, y, z, w = 0.34) => { k.add(box(w, 0.1, 0.02, 0.01), 0xc79a4c, METAL, x, y, z); k.add(tube([[-w * 0.36, 0, 0], [-w * 0.34, -0.07, 0.07], [0, -0.1, 0.09], [w * 0.34, -0.07, 0.07], [w * 0.36, 0, 0]], 0.022, 12, 6), 0xe0b45e, METAL, x, y, z + 0.01); };
// a book lying flat; a book of paper and cloth for the desks and shelves
export const kitBook = (k, w, h, d, col, x, y, z, o = {}) => k.at(x, y, z, o, () => { const t = Math.min(0.03, h * 0.16); k.add(box(w, t, d, 0.01), col, CLOTH, 0, t / 2, 0); k.add(box(w, t, d, 0.01), col, CLOTH, 0, h - t / 2, 0); k.add(box(w, h, 0.05, 0.02), col, CLOTH, 0, h / 2, -d / 2 + 0.01, { v: 0.12 });
  k.add(box(w - 0.07, h - t * 2, d - 0.06, 0.008), 0xf3e8d2, PAPER, 0, h / 2, 0.0); });


// ---------------------------------------------------------------- things made of several materials
export const mesh = (g, m, x = 0, y = 0, z = 0, shadow = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; return o; };
// what is printed or stuck on something (a sign, a label, a pane) lies a hair in front of it: said to the card, or far off the two are on
// top by turns and shimmer (scripts/fight.cjs). k 1.5: on something that is stuck on itself
export const stuckOn = (m, k = 1) => { m.polygonOffset = true; m.polygonOffsetFactor = -k; m.polygonOffsetUnits = -2 * k; return m; };
// o: r roughness, m metalness, e emissive, ei its strength, op opacity, side, map, vc vertex colours, unique a material of its own (whatever a tap lights up needs one)
export function mat(color, o = {}) {
  color = paint(color); const make = () => new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.8, metalness: o.m ?? 0, emissive: o.e === undefined ? 0x000000 : paint(o.e), emissiveIntensity: o.ei ?? 1, transparent: o.op !== undefined, opacity: o.op ?? 1,
    side: o.side ?? THREE.FrontSide, depthWrite: o.dw ?? true, map: o.map ?? null, vertexColors: !!o.vc, flatShading: !!o.flat });
  return o.unique ? make() : once('mat' + JSON.stringify([color, o.map ? { ...o, map: o.map.uuid } : o]), make);
}
export const sphere = (seg = 18) => once('sph' + seg, () => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)));
export const cyl = (rt, rb, h, seg = 20, open = false) => once(`cyl${rt},${rb},${h},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
// a box whose edges are truly round (rboxLite: one step of rounding, for small or many pieces)
const rounded = (w, h, d, r, n) => { r = Math.max(0.01, Math.min(r, w / 2 - 0.005, h / 2 - 0.005, d / 2 - 0.005)); return once(`rb${n},${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${r.toFixed(3)}`, () => {
  const g = new THREE.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, q = g.attributes.normal, v = V3(), c = V3(), m = V3(), e = 1 / n, H = [w / 2 - r, h / 2 - r, d / 2 - r];
  const at = (t, k) => { const a = Math.abs(t); return a <= e + 1e-6 ? t / e * H[k] : Math.sign(t) * (H[k] + r * (a - e) / (0.5 - e)); };
  for (let i = 0; i < p.count; i++) { v.set(at(p.getX(i), 0), at(p.getY(i), 1), at(p.getZ(i), 2)); c.set(clamp(v.x, -H[0], H[0]), clamp(v.y, -H[1], H[1]), clamp(v.z, -H[2], H[2])); m.copy(v).sub(c); if (m.lengthSq() < 1e-10) m.set(q.getX(i), q.getY(i), q.getZ(i)); m.normalize(); v.copy(c).addScaledVector(m, r); p.setXYZ(i, v.x, v.y, v.z); q.setXYZ(i, m.x, m.y, m.z); }
  return g; }); };
export const rboxLite = (w, h, d, r = 0.08) => rounded(w, h, d, r, 4);
export const rbox = (w, h, d, r = 0.12) => rounded(w, h, d, r, r <= 0.025 ? 4 : 8);
// something stuffed: a ball pushed out toward a box (e: 1 a ball, 0.3 nearly a box)
export const puff = (e = 0.5, s = 18) => once(`puff${e},${s}`, () => { const g = new THREE.SphereGeometry(1, s, Math.round(s * 0.7)), p = g.attributes.position, f = (v) => Math.sign(v) * Math.pow(Math.abs(v), e); for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)), f(p.getY(i)), f(p.getZ(i))); g.computeVertexNormals(); return g; });
// several placed shapes as one: [geometry, matrix, [r, g, b]]
export function bake(parts, col = false) {
  const P = [], N = [], U = [], C = [], I = [], v = V3(), nm = new THREE.Matrix3();
  for (const [g, m = new THREE.Matrix4(), c = null] of parts) { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, k = g.attributes.color, b = P.length / 3; nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); U.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      if (col) { const q = c || [1, 1, 1]; C.push(q[0] * (k ? k.getX(i) : 1), q[1] * (k ? k.getY(i) : 1), q[2] * (k ? k.getZ(i) : 1)); } }
    const n3 = g.index ? g.index.count : p.count, at = (i) => b + (g.index ? g.index.getX(i) : i), f = m.determinant() < 0 ? 1 : 0; for (let i = 0; i < n3; i += 3) I.push(at(i), at(i + 1 + f), at(i + 2 - f)); }      // (a mirrored part: its triangles turned round again)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}

// many small meshes as few: whatever shares a material (and stands still) becomes one mesh. Name what must keep moving: it is left alone
export function fuse(root) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), L = new Map(), out = [];
  const walk = (o) => { if ((o.name && o !== root) || o.isSprite) return; for (const c of [...o.children]) walk(c); if (!o.isMesh || o.isInstancedMesh) return; const k = o.material.uuid + o.castShadow + !!o.geometry.attributes.color; (L.get(k) || L.set(k, []).get(k)).push(o); };
  walk(root); for (const S of L.values()) if (S.length > 1) { const m = mesh(bake(S.map(o => [o.geometry, inv.clone().multiply(o.matrixWorld)]), !!S[0].geometry.attributes.color), S[0].material, 0, 0, 0, S[0].castShadow); out.push(m); for (const o of S) { if (o.children.length) throw new Error('fuse: a mesh with children'); o.removeFromParent(); } }
  if (out.length) root.add(...out); return root;
}

// darker at the foot, lighter where it faces up: light baked into the corners of a plain shape
export function shadeGeo(g, lo = 0.6, hi = 1.05, sky = 0.2) {
  g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, n = g.attributes.normal, H = Math.max(1e-6, b.max.y - b.min.y), c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = (lo + (hi - lo) * Math.sqrt((p.getY(i) - b.min.y) / H)) * (1 - sky + sky * (0.5 + 0.5 * n.getY(i)));
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
// thin things in vertex colours: grass, petals, stalks. strip(points, width(t), side, colour at the foot, colour at the tip, up: how far its light leans to the sky)
export class Strips {
  constructor() { this.P = []; this.N = []; this.C = []; this.I = []; }
  strip(pts, w, side, c0, c1, up = 0.6) {
    const a = new THREE.Color(paint(c0)), b = new THREE.Color(paint(c1)), n = pts.length - 1, d = V3(), q = V3(), s = V3(...(side.isVector3 ? side.toArray() : side)).normalize(), base = this.P.length / 3;
    for (let i = 0; i <= n; i++) { const p = pts[i], t = i / n, W = typeof w === 'function' ? w(t) : w; d.set(...pts[Math.min(n, i + 1)]).sub(V3(...pts[Math.max(0, i - 1)])); q.crossVectors(d, s).normalize(); if (q.y < 0) q.negate(); q.multiplyScalar(1 - up); q.y += up; q.normalize(); _c.copy(a).lerp(b, t);
      for (const k of [-1, 1]) { this.P.push(p[0] + s.x * W * k, p[1] + s.y * W * k, p[2] + s.z * W * k); this.N.push(q.x, q.y, q.z); this.C.push(_c.r, _c.g, _c.b); } }
    for (let i = 0; i < n; i++) { const o = base + i * 2; this.I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } return this;
  }
  // a whole shape in one colour (tint(x, y, z) may shade it)
  add(g, col, m = new THREE.Matrix4(), tint = null) { const p = g.attributes.position, n = g.attributes.normal, k = g.attributes.color, b = this.P.length / 3, v = V3(); _c.set(paint(col)); _n3.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { const f = tint ? tint(p.getX(i), p.getY(i), p.getZ(i)) : 1; v.fromBufferAttribute(p, i).applyMatrix4(m); this.P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(_n3).normalize(); this.N.push(v.x, v.y, v.z); this.C.push(_c.r * f * (k ? k.getX(i) : 1), _c.g * f * (k ? k.getY(i) : 1), _c.b * f * (k ? k.getZ(i) : 1)); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.I.push(b + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.I.push(b + i); return this; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setIndex(this.I); g.computeBoundingSphere(); return g; }
}
// a blade has no back: both its sides are lit as the side that faces the sky (three would turn the back one's normal round, and half the grass would go black)
export const bothSides = (m) => { m.side = THREE.DoubleSide; m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')); }; m.customProgramCacheKey = () => 'bothSides'; return m; };
export const strips = (wind = [0.06, 0.8], r = 0.8) => once('strips' + wind + r, () => setWind(bothSides(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r })), wind[0], 2, wind[1]));

// ---------------------------------------------------------------- pictures and light
export function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
export const tileTex = (w, h, draw) => { const t = canvasTex(w, h, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
export const glowTex = () => once('glowTex', () => canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(0.6, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }));
// a soft halo round a light. It is the one thing here that is not a MeshStandardMaterial: light is added, not lit
export function glow(color, size, opacity = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: paint(color), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.set(size, size, 1); s.renderOrder = 5; return s; }

// ---------------------------------------------------------------- wind
// a: how far the top goes, in metres. mode 0: by the height in the shape itself (0..1); 1: all of it alike; 2: by the height above the ground, fully at href metres.
// Nothing moves by itself: the level's shared look (one hook on every material) reads userData.wind and bends them all in one gust
export function setWind(m, a, mode = 0, href = 1) { m.userData.wind = { a, mode, href }; return m; }
