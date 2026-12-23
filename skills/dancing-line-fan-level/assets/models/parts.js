// The workshop for things built of many parts: playgrounds, toys, furniture, tools, houses (play.js and the files after it).
// A Parts collects parts, each with its own colour painted into the corners of the mesh, and bakes them into one mesh per
// kind of surface: a model of a hundred parts costs three or four draw calls, and a second one shares its memory.
// Wood, cloth, stone and sand carry a fine grey pattern laid along each part's own length. What is close to the ground is
// a little darker: that sets the thing down on it.
import * as THREE from 'three';
import { once, paint, canvasTex, model, tween, mesh } from './core.js';

export const { PI, sin, cos, abs, min, max, floor, round, hypot, sqrt, atan2, sign } = Math, TAU = PI * 2;
export const cl = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const rnd = (s) => { let d = (s * 9301 + 49297) % 2147483647 || 7; return () => (d = (d * 16807) % 2147483647) / 2147483647; };
export const geo = (k, f) => once('pt' + k, f);

// ---------------------------------------------------------------- shapes
export const sph = (s = 14) => geo('s' + s, () => new THREE.SphereGeometry(1, s, round(s * 0.7)));
export const cyl = (a, b, h, s = 12) => geo(`c${a},${b},${h},${s}`, () => new THREE.CylinderGeometry(a, b, h, s));
export const cap = (R, L, s = 8) => geo(`p${R},${L},${s}`, () => new THREE.CapsuleGeometry(R, L, 3, s));
export const tor = (R, q, a = TAU, rs = 6, ts = 20) => geo(`t${R},${q},${a},${rs},${ts}`, () => new THREE.TorusGeometry(R, q, rs, ts, a));
// turned on a lathe: the profile from the foot up its outside to the top; one written the other way about is turned round, so that its outside is outside
export const lathe = (k, pts, seg = 24) => geo('l' + k, () => { const q = [...pts, [0, pts[pts.length - 1][1]], [0, pts[0][1]]]; let a = 0; q.forEach(([x, y], i) => { const [u, v] = q[(i + 1) % q.length]; a += x * v - u * y; }); return new THREE.LatheGeometry((a < 0 ? [...pts].reverse() : pts).map(([x, y]) => new THREE.Vector2(x, y)), seg); });
export const crisp = (g) => { const q = g.toNonIndexed(); q.computeVertexNormals(); return q; };                      // only for small, few-sided things
// a box with its edges cut: 44 triangles
export const bx = (w, h, d, b = 0.02) => geo(`b${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${b}`, () => {
  const c = min(b, w * 0.45, h * 0.45, d * 0.45), H = [w / 2, h / 2, d / 2], p = [], n = [], ix = [];
  const face = (pts, N) => { const at = p.length / 3; const A = V(...pts[0]), B = V(...pts[1]), C = V(...pts[2]), k = B.sub(A).cross(C.sub(A)).dot(V(...N)) > 0; for (const q of pts) { p.push(...q); n.push(...N); } for (let i = 2; i < pts.length; i++) k ? ix.push(at, at + i - 1, at + i) : ix.push(at, at + i, at + i - 1); };
  for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3; for (const s of [-1, 1]) {
    const mk = (su, sv) => { const q = [0, 0, 0]; q[a] = s * H[a]; q[u] = su * (H[u] - c); q[v] = sv * (H[v] - c); return q; }, N = [0, 0, 0]; N[a] = s; face([mk(-1, -1), mk(1, -1), mk(1, 1), mk(-1, 1)], N);
    for (const t of [-1, 1]) { const e = (z) => { const q = [0, 0, 0]; q[a] = s * H[a]; q[u] = t * (H[u] - c); q[v] = z * (H[v] - c); return q; }, f = (z) => { const q = [0, 0, 0]; q[a] = s * (H[a] - c); q[u] = t * H[u]; q[v] = z * (H[v] - c); return q; }, M = [0, 0, 0]; M[a] = s * 0.7071; M[u] = t * 0.7071; face([e(-1), e(1), f(1), f(-1)], M); } } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) face([[x * H[0], y * (H[1] - c), z * (H[2] - c)], [x * (H[0] - c), y * H[1], z * (H[2] - c)], [x * (H[0] - c), y * (H[1] - c), z * H[2]]], [x * 0.577, y * 0.577, z * 0.577]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g; });
// something stuffed: a ball pushed out towards a box (e: 1 a ball, 0.3 nearly a box)
export const puff = (e = 0.5, s = 18) => geo(`puff${e},${s}`, () => { const g = new THREE.SphereGeometry(1, s, round(s * 0.7)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = (v) => sign(v) * Math.pow(abs(v), e); p.setXYZ(i, f(p.getX(i)), f(p.getY(i)), f(p.getZ(i))); } g.computeVertexNormals(); return g; });
export const tube = (pts, q, seg = 16, rs = 6, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), closed, 'catmullrom', 0.5), seg, q, rs, closed);
// a flat figure given some thickness
export const plate = (pts, t, bev = 0) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 1, curveSegments: 4 }); };
export const starPts = (R, q = 0.5, n = 5) => Array.from({ length: n * 2 }, (_, i) => { const a = i / (n * 2) * TAU + PI / 2, k = i % 2 ? R * q : R; return [cos(a) * k, sin(a) * k]; });
export const heartPts = (R) => Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return [R * Math.pow(sin(a), 3), R * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) / 16]; });
// a section (x, y) carried along a way in the plane of y and z
export const sweep = (sec, way) => { const n = sec.length, p = [], ix = []; way.forEach(([y, z], i) => { const a = way[max(0, i - 1)], b = way[min(way.length - 1, i + 1)], L = hypot(b[0] - a[0], b[1] - a[1]) || 1, ny = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
    for (const [sx, sy] of sec) p.push(sx, y + sy * ny, z + sy * nz); if (i) for (let k = 0; k < n; k++) { const q = (k + 1) % n, A = (i - 1) * n; ix.push(A + k, A + n + k, A + q, A + q, A + n + k, A + n + q); } });
  for (const [at, f] of [[0, 1], [(way.length - 1) * n, 0]]) for (let k = 1; k < n - 1; k++) f ? ix.push(at, at + k, at + k + 1) : ix.push(at, at + k + 1, at + k);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };

// ---------------------------------------------------------------- surfaces
const CLS = { m: [0.88, 0], s: [0.5, 0], g: [0.22, 0], k: [0.34, 0.75], p: [0.42, 0.25], w: [0.72, 0, 'wood', 0.55, 2.6], c: [0.96, 0, 'cloth', 3, 3], t: [0.94, 0, 'stone', 0.9, 0.9], n: [1, 0, 'sand', 0.8, 0.8], d0: [0.45, 0, 'dots', 1.7, 1.7], d1: [0.45, 0, 'bars', 1.7, 1.7], d2: [0.45, 0, 'stars', 1.7, 1.7], b: [0.55, 0, null, 0, 0, true], e: [] };
const SURF = new Map(), DRAW = {
  wood: (g, W, R) => { g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, W, W); for (let i = 0; i < 150; i++) { const y = R() * W, a = 0.05 + R() * 0.13; g.strokeStyle = `rgba(60,40,30,${a})`; g.lineWidth = 0.6 + R() * 1.8; for (const o of [-W, 0, W]) { g.beginPath(); for (let x = 0; x <= W; x += 16) g.lineTo(x, y + o + sin(x / W * TAU + i) * 2.5); g.stroke(); } }
    for (let i = 0; i < 3; i++) { const x = 40 + R() * (W - 80), y = 30 + R() * (W - 60); for (let k = 5; k > 0; k--) { g.strokeStyle = 'rgba(60,36,24,.2)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(x, y, k * 4.5, k * 1.9, 0, 0, TAU); g.stroke(); } } },
  cloth: (g, W, R) => { g.fillStyle = '#eee'; g.fillRect(0, 0, W, W); for (let y = 0; y < W; y += 8) for (let x = 0; x < W; x += 8) { const v = 214 + R() * 40; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + ((y / 8) % 2) * 4, y, 6, 6); } },
  stone: (g, W, R) => { g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, W, W); for (let i = 0; i < 60; i++) { const v = R() < 0.5 ? 0 : 255, q = 14 + R() * 34, x = R() * W, y = R() * W; for (const ox of [-W, 0, W]) for (const oy of [-W, 0, W]) { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); gr.addColorStop(0, `rgba(${v},${v},${v},.1)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.fillRect(x + ox - q, y + oy - q, q * 2, q * 2); } }
    for (let i = 0; i < 2600; i++) { const v = R() < 0.6 ? 90 : 255; g.fillStyle = `rgba(${v},${v},${v},${0.12 + R() * 0.3})`; g.fillRect(R() * W, R() * W, 1 + R() * 2, 1 + R() * 2); } },
  sand: (g, W, R) => { g.fillStyle = '#ececec'; g.fillRect(0, 0, W, W); for (let i = 0; i < 7000; i++) { const v = R() < 0.55 ? 120 : 255; g.fillStyle = `rgba(${v},${v},${v},${0.12 + R() * 0.28})`; g.fillRect(R() * W, R() * W, 1.6, 1.6); } },
  dots: (g, W) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, W); g.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.beginPath(); g.arc((x + (y % 2) * 0.5 + 0.25) * W / 4, (y + 0.5) * W / 4, W * 0.055, 0, TAU); g.fill(); } },
  bars: (g, W) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, W); for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(i * W / 4, 0, W / 9, W); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(i * W / 4 + W / 6.6, 0, W / 40, W); } },
  stars: (g, W) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, W); g.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { g.beginPath(); for (const [a, b] of starPts(W * 0.09, 0.45)) g.lineTo((x + (y % 2) * 0.5 + 0.25) * W / 3 + a, (y + 0.5) * W / 3 - b); g.fill(); } },
};
export const surf = (c) => { let m = SURF.get(c); if (m) return m; const [r, me, tx, , , two] = CLS[c];
  if (c === 'e') m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  else { m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: me, side: two ? THREE.DoubleSide : THREE.FrontSide });
    if (tx) { const t = canvasTex(256, 256, (g, W) => DRAW[tx](g, W, rnd(tx.length * 31))); t.wrapS = t.wrapT = THREE.RepeatWrapping; m.map = t; } }
  SURF.set(c, m); return m; };

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _n = new THREE.Matrix3(), _v = V(0, 0, 0), _c = new THREE.Color(), _d = new THREE.Color();
export class Parts {
  constructor(ao = 0.3) { this.B = new Map(); this.ao = ao; this.id = 0; }
  // cls the surface, g the shape, col its colour; at (x, y, z), turned, scaled; moss: how much green lies on what faces up
  add(cls, g, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, moss = 0) { return this.m4(cls, g, col, _m.compose(V(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), V(sx, sy, sz)).clone(), moss); }
  m4(cls, g, col, M, moss = 0) {
    let b = this.B.get(cls); if (!b) this.B.set(cls, b = { p: [], n: [], c: [], u: [], i: [] });
    const P = g.attributes.position, N = g.attributes.normal, own = g.attributes.color, at = b.p.length / 3, T = CLS[cls], id = ++this.id; _n.getNormalMatrix(M); _c.set(paint(col)); const flip = M.determinant() < 0;
    let L = 0, S = null; if (T[2]) { g.computeBoundingBox(); const q = g.boundingBox.getSize(V(0, 0, 0)); S = V(0, 0, 0).setFromMatrixScale(M); q.multiply(S); L = q.x >= q.y && q.x >= q.z ? 0 : q.y >= q.z ? 1 : 2; }
    for (let i = 0; i < P.count; i++) {
      const lx = P.getX(i), ly = P.getY(i), lz = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      _v.set(lx, ly, lz).applyMatrix4(M); const X = _v.x, Y = _v.y, Z = _v.z; b.p.push(X, Y, Z); _v.set(nx, ny, nz).applyMatrix3(_n).normalize(); b.n.push(_v.x, _v.y, _v.z);
      let k = this.ao ? lerp(0.72, 1, sst(0, this.ao, Y)) : 1; if (cls === 'e') k = 1; _d.copy(_c); if (own) _d.multiply(new THREE.Color(own.getX(i), own.getY(i), own.getZ(i)));
      if (moss) _d.lerp(MOSS, cl(moss * sst(0.35, 0.8, _v.y + 0.3 * sin(X * 9 + id) * sin(Z * 11 + Y * 7)))); b.c.push(_d.r * k, _d.g * k, _d.b * k);
      if (T[2]) { const l = [lx * S.x, ly * S.y, lz * S.z], a = abs(nx) > abs(ny) && abs(nx) > abs(nz) ? 0 : abs(ny) >= abs(nz) ? 1 : 2; let A = (a + 1) % 3, D = (a + 2) % 3; if (D === L) [A, D] = [D, A]; b.u.push(l[A] * T[3] + id * 0.317, l[D] * T[4] + id * 0.619); }
    }
    const I = g.index, n = I ? I.count : P.count; for (let i = 0; i < n; i += 3) { const a = at + (I ? I.getX(i) : i), c = at + (I ? I.getX(i + 1) : i + 1), d = at + (I ? I.getX(i + 2) : i + 2); flip ? b.i.push(a, d, c) : b.i.push(a, c, d); }
    return this;
  }
  // a bar from a to c
  bar(cls, col, a, c, q, s = 8, q2 = q) { const A = V(...a), C = V(...c), L = A.distanceTo(C); _q.setFromUnitVectors(V(0, 1, 0), C.clone().sub(A).normalize()); return this.m4(cls, geo(`cy${s},${(q2 / q).toFixed(3)}`, () => new THREE.CylinderGeometry(q2 / q, 1, 1, s)), col, _m.compose(A.add(C).multiplyScalar(0.5), _q, V(q, L, q)).clone()); }
  box(cls, col, w, h, d, x, y, z, ry = 0, b = 0.015, rx = 0, rz = 0) { return this.add(cls, bx(w, h, d, b), col, x, y, z, rx, ry, rz); }
  group() { const g = new THREE.Group(); for (const [k, b] of this.B) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); if (b.u.length) q.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); q.setIndex(b.i);
      const m = new THREE.Mesh(q, surf(k)); m.castShadow = k !== 'e'; m.receiveShadow = k !== 'e'; g.add(m); } return g; }
}
const MOSS = new THREE.Color(0x6f8f3a);
// what `fill` puts together under this name: baked once, handed out as copies that share it
export const kit = (key, fill, ao) => once('kit' + key, () => { const k = new Parts(ao); fill(k); return k.group(); }).clone();
export const shade = (c, k) => new THREE.Color(paint(c)).multiplyScalar(k).getHex();
// earth worn bare: a soft-edged patch on the ground, for where feet land
export const patch = (col, w, d, op = 0.8) => { const m = once('patch' + col + op, () => new THREE.MeshStandardMaterial({ map: once('patchT', () => canvasTex(128, 128, (g, W) => { const R = rnd(5), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.55, 'rgba(255,255,255,.75)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, W, W);
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { const a = R() * TAU, r = 30 + R() * 34; g.fillStyle = `rgba(0,0,0,${R() * 0.7})`; g.beginPath(); g.arc(64 + cos(a) * r, 64 + sin(a) * r, 1 + R() * 3, 0, TAU); g.fill(); } })), color: paint(col), transparent: true, opacity: op, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const o = mesh(geo('patch', () => new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2)), m, 0, 0.012, 0, false); o.scale.set(w, 1, d); return o; };
// model() with a size of its own: what follows is drawn at life size and stood in the level `big` times as large (an adult
// would be about 1.7 * big tall). build(opts, r) returns { g, react, update }
export const prop = (id, big, meta, build) => model(id, { ...meta, big }, (o, r) => { const p = build(o, r), g = new THREE.Group(); g.add(p.g); g.scale.setScalar(big); Object.assign(g.userData, p.g.userData); return { ...p, g }; });
// something that rocks and comes to rest
export const rock = (o, axis, turns, much, dur = 0.9) => tween(dur, k => { o.rotation[axis] = sin(k * PI * turns) * much * (1 - k); });
