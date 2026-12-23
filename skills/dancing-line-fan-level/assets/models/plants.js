// Plants, made the way a painter would: a real branching skeleton (a trunk that flares at the foot and leans,
// limbs that fork into twigs, bark on them) and a crown of soft lumpy masses with drawn sprigs of leaves lying over them.
// The masses give the crown its body, the sprigs its leaves and its broken edge; every normal leans out from the middle of
// the crown, so the whole of it shades as one soft form, light on top, dark inside and underneath. Nothing is a ball, and
// no card is seen as a card.
// Shapes come from a seed and are kept: five seeds of one tree make a wood, and cost five trees.
import * as THREE from 'three';
import { mesh, mat, once, canvasTex, tileTex, tween, ease, held, model, paint, setWind, Strips, strips, bothSides, clamp, lerp, smooth, V3, TAU, rngOf, pick, place, lathe, bake, rboxLite, craft, Kit, GLAZE, PAINT, METAL } from './core.js';

const { sin, cos, PI, floor, round, max, min, sqrt, abs } = Math, cl = (v, a, b) => max(a, min(b, v));
const key = (cols) => cols.map(paint).join(',');

// ---------------------------------------------------------------- textures, drawn once
function shade(c, k) { const o = new THREE.Color(paint(c)); o.offsetHSL(0, 0, k); return '#' + o.getHexString(); }
// one leaf: a pointed oval on a curved stalk, base to tip along `ang`, lighter toward the tip, a darker midrib
function leaf(g, x, y, len, wid, ang, base, tip, rib = true) {
  g.save(); g.translate(x, y); g.rotate(ang);
  const gr = g.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, base); gr.addColorStop(1, tip); g.fillStyle = gr;
  g.beginPath(); g.moveTo(0, 0);
  g.bezierCurveTo(len * 0.25, -wid * 1.1, len * 0.7, -wid * 0.9, len, 0);
  g.bezierCurveTo(len * 0.7, wid * 0.8, len * 0.25, wid * 1.0, 0, 0); g.fill();
  if (rib) { g.strokeStyle = 'rgba(20,35,15,0.28)'; g.lineWidth = Math.max(0.6, wid * 0.12); g.beginPath(); g.moveTo(len * 0.05, 0); g.quadraticCurveTo(len * 0.5, -wid * 0.08, len * 0.92, 0); g.stroke(); }
  g.restore();
}
// a fir frond: a stem up the middle, branchlets off both sides, dense short needles
const needleTex = (cols, seed) => once('needle' + key(cols) + seed, () => canvasTex(512, 512, (g, W) => { const r = rngOf(seed * 977 + 13), C = W / 2;
    const P = cols, nd = (x, y, a, len, base, lit) => { g.strokeStyle = shade(base, lit); g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); };
    for (let pass = 0; pass < 2; pass++) for (let s = 0; s < 3; s++) {
      const x0 = C + (s - 1) * W * 0.16 + (r() - 0.5) * 20, y0 = W * 0.98, ang = -Math.PI / 2 + (s - 1) * 0.22, L = W * (0.85 - Math.abs(s - 1) * 0.15);
      const base = P[Math.floor(r() * P.length)], lk = pass ? 0.04 : -0.08;
      for (let t = 0.04; t < 1; t += 0.05) {
        const x = x0 + Math.cos(ang) * L * t, y = y0 + Math.sin(ang) * L * t;
        for (const sd of [-1, 1]) {
          const ba = ang + sd * (0.95 - t * 0.2), bl = W * 0.2 * (1 - t * 0.65) * (0.8 + r() * 0.4);
          for (let u = 0; u < 1; u += 0.09) { const bx = x + Math.cos(ba) * bl * u, by = y + Math.sin(ba) * bl * u, nl = 12 * (1 - u * 0.4) + r() * 5;
            nd(bx, by, ba + 0.7, nl, base, lk + (r() - 0.5) * 0.08 + u * 0.05); nd(bx, by, ba - 0.7, nl, base, lk - 0.03 + (r() - 0.5) * 0.08); }
        }
      }
      g.strokeStyle = '#4a3828'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(ang) * L, y0 + Math.sin(ang) * L); g.stroke();
    }
}));
// the skin of the masses: a seamless tile of overlapping leaves (or blossom), darker between them, no holes in it
function massTex(cols, kind, seed) {
  const t = once('mass' + kind + key(cols) + seed, () => tileTex(512, 512, (g, W) => {
    const r = rngOf(seed * 613 + 7), P = cols;
    const dark = new THREE.Color(paint(P[0])).lerp(new THREE.Color(0x1c2a18), kind === 'blossom' ? 0.15 : 0.45);
    g.fillStyle = '#' + dark.getHexString(); g.fillRect(0, 0, W, W);
    const wrap = (f) => { for (const dx of [-W, 0, W]) for (const dy of [-W, 0, W]) f(dx, dy); };
    if (kind === 'blossom') {
      for (let i = 0; i < 520; i++) {
        const x = r() * W, y = r() * W, R = 12 + r() * 10, c0 = P[Math.floor(r() * P.length)], lit = (r() - 0.5) * 0.12, rot = r() * 6.28;
        wrap((dx, dy) => { for (let k = 0; k < 5; k++) { g.save(); g.translate(x + dx, y + dy); g.rotate(rot + k * 1.2566);
          const gr = g.createRadialGradient(R * 0.5, 0, 0, R * 0.5, 0, R * 0.7); gr.addColorStop(0, shade(c0, lit + 0.07)); gr.addColorStop(1, shade(c0, lit - 0.06)); g.fillStyle = gr;
          g.beginPath(); g.ellipse(R * 0.52, 0, R * 0.55, R * 0.4, 0, 0, 6.283); g.fill(); g.restore(); }
          g.fillStyle = 'rgba(200,80,110,0.7)'; g.beginPath(); g.arc(x + dx, y + dy, R * 0.16, 0, 6.283); g.fill(); });
      }
      return;
    }
    const n = kind === 'small' ? 1500 : 1000, L0 = kind === 'small' ? 22 : 32;
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < n / 3; i++) {
      const x = r() * W, y = r() * W, len = L0 + r() * L0 * 0.5, a = r() * 6.283, base = P[Math.floor(r() * P.length)], lit = (pass - 1) * 0.05 + (r() - 0.5) * 0.08;
      wrap((dx, dy) => leaf(g, x + dx, y + dy, len, len * 0.36, a, shade(base, lit - 0.06), shade(base, lit + 0.06), pass === 2));
    }
  }));
  t.userData.solid = true; t.userData.thin = kind === 'blossom' ? 0.20 : 0.0; t.userData.sprig = sprigTex(cols, kind, seed); return t;
}
// the sprigs: four drawn twigs of leaves (or heaps of blossom) on one sheet, cut out where the sheet is clear
function sprigTex(cols, kind, seed) {
  return once('sprig' + kind + key(cols) + seed, () => canvasTex(512, 512, (g, W) => {
    const r = rngOf(seed * 331 + 17), P = cols, h = W / 2, avg = P.reduce((a, c) => a.add(new THREE.Color(paint(c))), new THREE.Color(0, 0, 0)).multiplyScalar(1 / P.length);
    g.fillStyle = '#' + avg.getHexString(); g.globalAlpha = 0.004; g.fillRect(0, 0, W, W); g.globalAlpha = 1;      // (the clear parts keep the leaves' colour: no dark rims far off)
    for (let q = 0; q < 4; q++) { const ox = (q % 2) * h, oy = Math.floor(q / 2) * h; g.save(); g.beginPath(); g.rect(ox + 2, oy + 2, h - 4, h - 4); g.clip(); g.translate(ox, oy);
      if (kind === 'blossom') { for (let i = 0; i < 30; i++) { const a = r() * 6.28, d = Math.pow(r(), 0.6) * h * 0.36, x = h / 2 + Math.cos(a) * d, y = h * 0.52 + Math.sin(a) * d, R = 15 + r() * 9, c0 = P[Math.floor(r() * P.length)], rot = r() * 6.28, lit = (r() - 0.4) * 0.1;
        for (let k = 0; k < 5; k++) { g.save(); g.translate(x, y); g.rotate(rot + k * 1.2566); const gr = g.createRadialGradient(R * 0.4, 0, 0, R * 0.5, 0, R * 0.8); gr.addColorStop(0, shade(c0, lit + 0.06)); gr.addColorStop(1, shade(c0, lit - 0.04)); g.fillStyle = gr; g.beginPath(); g.ellipse(R * 0.55, 0, R * 0.58, R * 0.42, 0, 0, 6.283); g.fill(); g.restore(); }
        g.fillStyle = 'rgba(205,84,118,.75)'; g.beginPath(); g.arc(x, y, R * 0.17, 0, 6.283); g.fill(); } }
      else { const n = kind === 'small' ? 11 : 8, L = h * (kind === 'small' ? 0.27 : 0.36), x0 = h / 2, y0 = h * 0.95, x1 = h / 2 + (r() - 0.5) * h * 0.2, y1 = h * 0.24;
        g.strokeStyle = 'rgba(84,66,40,1)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + (r() - 0.5) * 40, h * 0.6, x1, y1); g.stroke();
        const L1 = []; for (let i = 0; i < n; i++) { const t = 0.08 + 0.9 * i / n, sd = i % 2 ? 1 : -1; L1.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, -Math.PI / 2 + sd * (0.62 + r() * 0.5) * (1.15 - t * 0.5), L * (0.75 + r() * 0.35) * (1.05 - t * 0.25)]); }
        L1.push([x1, y1 + 8, -Math.PI / 2 + (r() - 0.5) * 0.4, L * 0.85]); L1.sort(() => r() - 0.5);
        for (const [x, y, a, len] of L1) { const base = P[Math.floor(r() * P.length)], lit = (r() - 0.45) * 0.1; leaf(g, x, y, len, len * 0.40, a, shade(base, lit - 0.05), shade(base, lit + 0.10)); } }
      g.restore(); } }));
}
// bark: long ridges and cracks running up the stem, a cool shadowy brown with warm and grey streaks
function barkTex(col = 0x6b4a3a) {
  return once('bark' + paint(col), () => tileTex(128, 512, (g, W, H) => {
    const r = rngOf(55); g.fillStyle = shade(col, 0); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { const x = r() * W, w = 2 + r() * 6, k = (r() - 0.5) * 0.25; g.fillStyle = shade(col, k); g.globalAlpha = 0.55; g.fillRect(x, 0, w, H); }
    g.globalAlpha = 1;
    for (let i = 0; i < 40; i++) { let x = r() * W, y = r() * H; g.strokeStyle = `rgba(25,15,10,${0.35 + r() * 0.3})`; g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(x, y);
      const n = 6 + Math.floor(r() * 10); for (let k = 0; k < n; k++) { x += (r() - 0.5) * 6; y += 6 + r() * 10; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '230,210,190' : '40,30,25'},${0.08 + r() * 0.12})`; g.fillRect(r() * W, r() * H, 2 + r() * 4, 4 + r() * 10); }
  }));
}

// ------------------------------------------------------------------ geometry builders
// arrays that become one BufferGeometry (position, normal, uv, color, index)
const CMAX = 1.35;      // (the leaves' shades run a little over 1: kept in bytes, scaled back in the shader)
class Acc {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.f = []; }      // (f: the corners of open flowers, nine each)
  get count() { return this.p.length / 3; }
  geo(small = false) { const g = new THREE.BufferGeometry();
    if (this.f.length) { const m = this.i.length, n = this.f.length / 9; for (const k of [0, 1, 2]) for (let i = 0; i < n; i++) if ((i % 4 === 0 ? 0 : i % 4 === 2 ? 1 : 2) === k) for (let q = 0; q < 9; q++) this.i.push(this.f[i * 9 + q]);
      g.userData.crown = { mass: m, all: this.i.length }; this.f = []; }      // (the masses first, then every fourth flower, the ones half way between, the rest: a crown can be drawn in part)
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); if (small) { const n = this.count, N = new Int8Array(n * 4), C = new Uint8Array(n * 4), P = new Uint32Array(this.i); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { N[i * 4 + k] = Math.round(this.n[i * 3 + k] * 127); C[i * 4 + k] = Math.min(255, Math.max(0, Math.round(this.c[i * 3 + k] * 255 / CMAX))); }
      g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); C.fill(255, 0, 0); for (let i = 0; i < n; i++) C[i * 4 + 3] = 255; g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setIndex(new THREE.BufferAttribute(P, 1)); g.computeBoundingSphere(); return g; }
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
// a tapering tube along a smooth curve through pts: rad(t) the radius at t (0 foot, 1 tip); the tip closes to a point
function stemTo(A, pts, rad, radial = 7, per = 4, uScale = 1, ao = () => 1) {
  const curve = new THREE.CatmullRomCurve3(pts), segs = Math.max(2, (pts.length - 1) * per), F = curve.computeFrenetFrames(segs, false), L = curve.getLength();
  const base = A.count, p = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let s = 0; s <= segs; s++) {
    const t = s / segs; curve.getPointAt(t, p); const R = rad(t), N = F.normals[s], B = F.binormals[s], a = ao(t, p);
    for (let k = 0; k <= radial; k++) {
      const th = k / radial * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
      nn.set(N.x * cs + B.x * sn, N.y * cs + B.y * sn, N.z * cs + B.z * sn);
      A.p.push(p.x + nn.x * R, p.y + nn.y * R, p.z + nn.z * R); A.n.push(nn.x, nn.y, nn.z); A.u.push(k / radial * uScale, t * L / 1.6); A.c.push(a, a, a);
    }
  }
  for (let s = 0; s < segs; s++) for (let k = 0; k < radial; k++) {
    const a = base + s * (radial + 1) + k, b = a + radial + 1; A.i.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return curve;
}
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _cn = new THREE.Vector3();
// one soft lumpy mass of leaves round c, radius R: a sphere pushed in and out by a few octaves of noise (a cauliflower
// edge, never a ball's), its bottom flattened; normals half its own, half the whole crown's, so the crown shades as one
// soft form with light on top; ao darker inside and underneath; uv by bearing and height so the leaves stay one size
const icoOf = (det) => { const g = new THREE.IcosahedronGeometry(1, det), P = g.attributes.position, map = new Map(), pos = [], idx = [];   // shared corners welded
  for (let i = 0; i < P.count; i++) { const k = P.getX(i).toFixed(4) + ',' + P.getY(i).toFixed(4) + ',' + P.getZ(i).toFixed(4); let j = map.get(k); if (j === undefined) { j = pos.length / 3; map.set(k, j); pos.push(P.getX(i), P.getY(i), P.getZ(i)); } idx.push(j); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); return o; }, ICO0 = icoOf(0), ICO1 = icoOf(1), ICO2 = icoOf(2), ICO3 = icoOf(3), TILE = 1.9;
function hn3(x, y, z) { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); }
function vn3(x, y, z) { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t, h = (a, b, c) => hn3(ix + a, iy + b, iz + c);
  return L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v), L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w); }
function blob(A, C, R, mid, rad, aoF, r, sq = 0.82, bloom = false, far = false) {
  const G = far === 2 ? ICO0 : far ? ICO1 : R > 1.25 ? ICO3 : ICO2, P = G.attributes.position, base = A.count, o = r() * 50;
  const skin = (x, y, z, out) => { const f = 0.55 * vn3(x * 1.6 + o, y * 1.6, z * 1.6) + 0.3 * vn3(x * 3.4 + o, y * 3.4 + 2, z * 3.4) + 0.15 * vn3(x * 7 + o, y * 7, z * 7 + 3), k = 0.78 + 0.42 * f, yy = y < 0 ? y * 0.62 : y;
    return out.set(C.x + x * R * k, C.y + yy * R * k * sq, C.z + z * R * k); };
  const crown = (v, x, y, z, k) => { _n.set((v.x - mid.x) / rad.x, (v.y - mid.y) / rad.y, (v.z - mid.z) / rad.z); const d = _n.length(); _n.normalize(); _cn.set(x, y, z).multiplyScalar(k).addScaledVector(_n, 1 - k).normalize(); return d; };
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    skin(x, y, z, _v); const d = crown(_v, x, y, z, 0.55), a = aoF(_v, d) * (0.74 + 0.25 * (y * 0.5 + 0.5));     // (a little darker than the leaves lying on it: depth between them)
    A.p.push(_v.x, _v.y, _v.z); A.n.push(_cn.x, _cn.y, _cn.z); A.c.push(a, a, a);
    A.u.push(0, 0);          // (the skin is laid on by place: leafMat)
  }
  const I = G.index; for (let i = 0; i < I.count; i++) A.i.push(base + I.getX(i));
  if (bloom) blossom(A, R, r, skin, crown, aoF);
}
// blossom is modelled: open five-cornered flowers standing out all over a mass, some well out on their twigs, each its own shade
const _t = new THREE.Vector3(), _w = new THREE.Vector3(), _o = new THREE.Vector3(), _p = new THREE.Vector3();
function blossom(A, R, r, skin, crown, aoF) {
  const len = 0.066 + 0.028 * min(1.5, R), N = Math.round((R > 1.6 ? 0.72 : 1) * min(230, 10.5 * R * R * 1.15 / (len * len * 5)));
  for (let i = 0; i < N; i++) {
    const y = 1 - 1.62 * (i + r()) / N, th = i * 2.39996 + r() * 0.8, q = sqrt(max(0, 1 - y * y)), x = cos(th) * q, z = sin(th) * q;
    skin(x, y, z, _v); const d = crown(_v, x, y, z, 0.6), a = aoF(_v, d) * (0.84 + 0.3 * r() + 0.1 * y), S = len * (0.7 + 0.6 * r()), base = A.count;
    _o.set(x, y, z); _t.set(r() - 0.5, r() - 0.7, r() - 0.5); _t.addScaledVector(_o, -_t.dot(_o)).normalize(); _w.crossVectors(_o, _t);
    const tilt = (r() - 0.5) * 1.3, rot = r() * TAU, out = r() ** 3, pk = r(), tg = 1 - 0.13 * pk, tb = 1 - 0.07 * pk; _t.addScaledVector(_o, tilt).normalize(); _w.addScaledVector(_o, (r() - 0.5) * 0.9).normalize(); _v.addScaledVector(_o, S * 0.4 + out * R * 0.75); if (out > 0.2) _v.y -= out * R * 0.25;
    for (let k = 0; k < 5; k++) { _p.copy(_v).addScaledVector(_t, cos(rot + k * TAU / 5) * S).addScaledVector(_w, sin(rot + k * TAU / 5) * S); const c = a * (1.02 + 0.1 * (k % 2)); A.p.push(_p.x, _p.y, _p.z); A.n.push(_cn.x, _cn.y, _cn.z); A.c.push(c, c * tg, c * tb); A.u.push(0, 0); }
    A.f.push(base, base + 1, base + 2, base, base + 2, base + 3, base, base + 3, base + 4); }
}
// sprigs laid over a mass: spread evenly round it, each leaning out and hanging a little, like shingles; lit as the
// mass under them is. (uv + 10 tells the material that this is a card)
function sprigs(A, C, R, mid, rad, aoF, r, sq, n, S) {
  const o = r() * 6.28, X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), N = new THREE.Vector3(), P = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) { const y = 1 - 1.72 * (i + 0.5) / n, a = o + i * 2.39996 + (r() - 0.5) * 0.5, c = Math.sqrt(Math.max(0, 1 - y * y));
    N.set(Math.cos(a) * c, y, Math.sin(a) * c); P.set(C.x + N.x * R * 0.93, C.y + (y < 0 ? y * 0.62 : y) * R * sq * 0.95, C.z + N.z * R * 0.93);
    _n.set((P.x - mid.x) / rad.x, (P.y - mid.y) / rad.y, (P.z - mid.z) / rad.z); const d = _n.length(); if (d < 0.62) continue; _n.normalize();      // (none deep inside the crown)
    // along the sprig: out from the mass, turned at random round it, drooping
    X.crossVectors(up, N); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize(); Y.crossVectors(N, X).normalize(); const w = (r() - 0.5) * 3.4;
    Z.copy(Y).multiplyScalar(-Math.cos(w)).addScaledVector(X, Math.sin(w)).addScaledVector(N, 0.55 + r() * 0.5); Z.y -= 0.15; Z.normalize();
    X.crossVectors(Z, N).normalize(); const s = S * (0.75 + r() * 0.5), base = A.count, q = Math.floor(r() * 4), u0 = (q % 2) * 0.5, v0 = Math.floor(q / 2) * 0.5, al = aoF(P, d) * (0.98 + 0.2 * Math.max(0, y));
    _cn.copy(N).multiplyScalar(0.55).addScaledVector(_n, 0.45).normalize();
    for (const [a1, b1] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { A.p.push(P.x + X.x * a1 * s + Z.x * (b1 - 0.25) * s, P.y + X.y * a1 * s + Z.y * (b1 - 0.25) * s, P.z + X.z * a1 * s + Z.z * (b1 - 0.25) * s);
      A.n.push(_cn.x, _cn.y, _cn.z); A.c.push(al, al, al); A.u.push(10 + u0 + (a1 + 0.5) * 0.5, 10 + v0 + b1 * 0.5); }
    A.i.push(base, base + 1, base + 2, base, base + 2, base + 3); }
}
// ---------------------------------------------------------------- materials
const DS_NORMAL = THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '');       // both sides lit as the outside of the crown
const NOISE = `
  float lfh(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float lfn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(lfh(i), lfh(i + vec3(1, 0, 0)), f.x), mix(lfh(i + vec3(0, 1, 0)), lfh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(lfh(i + vec3(0, 0, 1)), lfh(i + vec3(1, 0, 1)), f.x), mix(lfh(i + vec3(0, 1, 1)), lfh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
const TINT = `#include <color_fragment>\n diffuseColor.rgb *= ${CMAX.toFixed(2)};\n { float sn = uSnow * smoothstep(0.40, 0.86, normalize(vMN).y + (lfn(vMP * 3.1) - 0.5) * 1.1); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.94, 1.0), sn); }`;
// kind: 'broad' or 'small' leaves, 'blossom', 'needle'. o: snow 0..1 (how much lies on it), thin (light coming through petals), wind [metres, metres high]
export function leafMat(cols, kind = 'broad', o = {}) {
  const seed = o.seed ?? 1, snow = o.snow ?? 0, wind = o.wind ?? [0.05, 5]; return once(['leaf', kind, key(cols), seed, snow, wind].join('|'), () => {
    const solid = kind !== 'needle', map = solid ? massTex(cols, kind, seed) : needleTex(cols, seed), thin = kind === 'blossom' ? 0.36 : 0;
    const m = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, vertexColors: true, roughness: solid ? 0.9 : 0.82, alphaTest: solid ? 0 : 0.42 });
    m.onBeforeCompile = (sh) => { sh.uniforms.uSnow = { value: snow }; sh.uniforms.uThin = { value: thin }; if (solid) sh.uniforms.uSprig = { value: map.userData.sprig };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMP; varying vec3 vMN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMP = position; vMN = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMP; varying vec3 vMN; uniform float uThin, uSnow; uniform sampler2D uSprig;' + NOISE).replace('#include <normal_fragment_begin>', DS_NORMAL).replace('#include <color_fragment>', TINT)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * uThin;');      // (light comes through petals: their shaded side is never dull)
      if (solid) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `      // the skin is laid on from three sides (no seams, no pinch at the poles); uv over 5: a sprig
        vec3 tw = pow(abs(normalize(vMN)), vec3(4.0)); tw /= (tw.x + tw.y + tw.z); vec3 tp = vMP / ${TILE.toFixed(2)}; vec4 leafCol;
        if (vMapUv.x > 5.0) { leafCol = texture2D(uSprig, vMapUv - 10.0); if (leafCol.a < 0.38 + 0.7 * smoothstep(12.5, 8.0, vViewPosition.z)) discard;      // (close before the lens the sprigs draw in, so none lies over the line)
          leafCol = vec4(leafCol.rgb * 1.12, 1.0); }
        else leafCol = texture2D(map, tp.zy) * tw.x + texture2D(map, tp.xz) * tw.y + texture2D(map, tp.xy) * tw.z;
        diffuseColor *= leafCol;`); };
    m.customProgramCacheKey = () => 'leaf' + solid; return setWind(m, wind[0], 2, wind[1]); });
}
export const barkMat = (col = 0xa07a62) => once('barkMat' + paint(col), () => new THREE.MeshStandardMaterial({ map: barkTex(col), vertexColors: true, roughness: 0.95 }));

// ------------------------------------------------------------------ a broad-leaved tree
// H: height; spread: crown radius; lean; n limbs; dense: clumps per m^2 of crown; seed picks the shape
export function broadTreeGeo(seed, o = {}) {
  const H = o.H || 6, spread = o.spread || H * 0.42, key = 'broad' + seed + ':' + H.toFixed(1) + ':' + spread.toFixed(1) + ':' + (o.style || '') + (o.far ? 'f' : '');
  return once(key, () => {
    const r = rngOf(seed * 7919 + 3), wood = new Acc(), leaves = new Acc(), far = !!o.far, limb = (A, p, f, n, per, u, ao) => stemTo(A, p, f, far ? 4 : n, far ? 1 : per, u, ao);      // (far: a plain one for the distance, a sixth of the triangles)
    const style = o.style || 'round';                             // round (oak-like), tall (narrower, higher), weep (cherry: wide, low)
    const cy = H * (style === 'weep' ? 0.7 : style === 'tall' ? 0.7 : 0.66), Ry = H * (style === 'tall' ? 0.36 : style === 'weep' ? 0.24 : 0.3);
    const mid = new THREE.Vector3((r() - 0.5) * 0.4, cy, (r() - 0.5) * 0.4), rad = new THREE.Vector3(spread, Ry, spread);
    // the trunk: a flared foot, a lean and a soft S, splitting where the crown begins
    const R0 = o.R || H * 0.045, lean = (o.lean ?? 0.18) * (r() < 0.5 ? 1 : -1), la = r() * 6.28, ht = H * (style === 'weep' ? 0.38 : 0.48);
    const tp = []; for (let k = 0; k <= 4; k++) { const t = k / 4; tp.push(new THREE.Vector3(Math.cos(la) * lean * H * 0.25 * t * t + Math.sin(t * 3 + seed) * 0.08 * H * 0.1, t * ht, Math.sin(la) * lean * H * 0.25 * t * t)); }
    const aoW = (t, p) => 0.92 + 0.3 * cl(p.y / H * 1.6, 0, 1);
    limb(wood, tp, (t) => R0 * (1 + 0.7 * Math.exp(-t * 10)) * (1 - 0.3 * t), 9, 4, 2, aoW);
    if (style !== 'weep' && !far) { const r3 = rngOf(seed * 97 + 5), nr = 5 + Math.floor(r3() * 3);          // roots: thick ribs running down the foot and out into the ground
      for (let i = 0; i < nr; i++) { const a = i / nr * 6.283 + (r3() - 0.5) * 0.6, L = R0 * (2.6 + r3() * 2.2), c = Math.cos(a), q = Math.sin(a), b = (r3() - 0.5) * L * 0.5;
        limb(wood, [new THREE.Vector3(c * R0 * 0.45, R0 * (3.2 + r3() * 1.6), q * R0 * 0.45), new THREE.Vector3(c * R0 * 1.15, R0 * 1.0, q * R0 * 1.15), new THREE.Vector3(c * L * 0.75 - q * b * 0.4, R0 * 0.22, q * L * 0.75 + c * b * 0.4), new THREE.Vector3(c * L * 1.25 - q * b, -R0 * 0.35, q * L * 1.25 + c * b)], (t) => R0 * (0.36 + 0.2 * Math.sin(t * 3.1)) * (1 - 0.55 * t), 6, 4, 1, aoW); } }
    const top = tp[4].clone(), tips = [];
    // limbs: out and up to the crown's shell, each with twigs forking off toward the shell near it
    const nL = o.limbs || 4 + Math.floor(r() * 3);
    for (let i = 0; i < nL; i++) {
      const a = i / nL * 6.283 + (r() - 0.5) * 0.9, e = style === 'weep' ? 0.15 + r() * 0.35 : 0.2 + r() * 0.55;
      const end = new THREE.Vector3(mid.x + Math.cos(a) * Math.cos(e) * spread * 0.82, mid.y + Math.sin(e) * Ry * 0.85, mid.z + Math.sin(a) * Math.cos(e) * spread * 0.82);
      const st = new THREE.Vector3().lerpVectors(tp[2], top, 0.5 + r() * 0.5);
      const m1 = new THREE.Vector3().lerpVectors(st, end, 0.45); m1.y += (style === 'weep' ? 0.1 : 0.25) * H * 0.3;
      const pts = [st, m1, end], Rl = R0 * (0.5 + r() * 0.15);
      const cv = limb(wood, pts, (t) => Rl * (1 - 0.85 * t) + 0.012, 6, 4, 1, aoW); tips.push(end);
      const nt = 2 + Math.floor(r() * 3);
      for (let j = 0; j < nt; j++) {
        const t0 = 0.35 + r() * 0.5, s0 = cv.getPointAt(t0), a2 = a + (r() - 0.5) * 1.6, e2 = e + (r() - 0.3) * 0.8;
        const e3 = new THREE.Vector3(mid.x + Math.cos(a2) * Math.cos(e2) * spread * (0.7 + r() * 0.3), mid.y + Math.sin(e2) * Ry * (0.7 + r() * 0.3), mid.z + Math.sin(a2) * Math.cos(e2) * spread * (0.7 + r() * 0.3));
        const m2 = new THREE.Vector3().lerpVectors(s0, e3, 0.5); m2.y += 0.1 * H * 0.2;
        limb(wood, [s0, m2, e3], (t) => Rl * (1 - 0.85 * t0) * 0.6 * (1 - 0.8 * t) + 0.008, 5, 3, 1, aoW); tips.push(e3);
      }
    }
    // foliage clumps: at every twig end, then over the shell (more on top than below), a few deeper in
    const clumps = [], rc = o.clumpR || spread * (style === 'weep' ? 0.165 : 0.34);      // (cherries: many small clouds of blossom with air between them)
    for (const t of tips) clumps.push({ c: t, R: rc * (0.85 + r() * 0.3) });
    const nF = Math.round((o.fill ?? (style === 'weep' ? 1.7 : 1)) * spread * spread * 2.2);
    for (let i = 0; i < nF; i++) {
      const a = r() * 6.283, u = r() * 2 - 1, e = Math.asin(u) * (u < 0 ? 0.65 : 1), k = 0.72 + r() * 0.3;
      clumps.push({ c: new THREE.Vector3(mid.x + Math.cos(a) * Math.cos(e) * spread * k, mid.y + Math.sin(e) * Ry * k, mid.z + Math.sin(a) * Math.cos(e) * spread * k), R: rc * (0.8 + r() * 0.35) });
    }
    const aoL = (v, d) => cl(0.5 + 0.4 * (v.y - mid.y) / Ry + 0.3 * d, 0.36, 1.1);
    // each clump a mass, the twigs reaching into it, gaps between them that let the limbs show
    const weep = style === 'weep', sq = weep ? 0.7 : 0.82;
    for (const C of clumps) blob(leaves, C.c, C.R * (weep ? 1.08 : 1), mid, rad, aoL, r, sq, weep && !far, far);
    if (!weep) { const r2 = rngOf(seed * 577 + 41), nOf = (C) => 16 + C.R * C.R * 22, thin = Math.min(far ? 0.3 : 1, 4500 / clumps.reduce((n, C) => n + nOf(C), 0));      // (a great tree: fewer, larger sprigs)
      for (const C of clumps) sprigs(leaves, C.c, C.R * 1.04, mid, rad, aoL, r2, sq, Math.round(nOf(C) * thin), (H * 0.055 + C.R * 0.42) / Math.pow(thin, 0.4)); }
    return { wood: wood.geo(), leaves: leaves.geo(true), clumps: clumps.map(C => ({ x: C.c.x, y: C.c.y, z: C.c.z, R: C.R })), H, spread, top: mid.y + Ry };
  });
}

// ------------------------------------------------------------------ a tree grown in the open: no ball
// Its leaves lie in separate boughs, like clouds one over the other, each with its own light top and dark underside; sky
// shows between them and the limbs run through the gaps. One side is always heavier, the top is off the middle, and a low
// bough hangs out on its own. far: 1 a twelfth of the triangles, 2 a fortieth, for a wood on a hill
export function wildTreeGeo(seed, o = {}) {
  const H = o.H || 8.4, W = o.spread || H * 0.44, far = +(o.far || 0);
  return once(['wild', seed, H.toFixed(1), W.toFixed(1), far].join(), () => {
    const r = rngOf(seed * 6151 + 17), wood = new Acc(), leaves = new Acc(), V = (x, y, z) => new THREE.Vector3(x, y, z), R0 = H * 0.042, la = r() * TAU, lean = (0.05 + r() * 0.09) * H, heavy = la + PI + (r() - 0.5);
    const limb = (p, f, n, per, u) => stemTo(wood, p, f, far ? 3 : n, far ? 1 : per, u, (t, q) => 0.8 + 0.3 * cl(q.y / H * 1.6, 0, 1)), stem = [0, 0.2, 0.42, 0.64, 0.86].map((t, i) => V(cos(la) * lean * t * t * 1.4 + (i % 2 ? 1 : -1) * 0.012 * H, t * H, sin(la) * lean * t * t * 1.4 + (i % 2 ? -1 : 1) * 0.01 * H)); if (far === 2) stem.splice(3, 1);
    const trunk = limb(stem, (t) => R0 * (1 + 0.8 * Math.exp(-t * 14)) * (1 - 0.82 * t), 9, 4, 2);
    if (!far) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + r() * 0.7, L = R0 * (2.8 + r() * 2), c = cos(a), q = sin(a); limb([V(c * R0 * 0.4, R0 * 3.4, q * R0 * 0.4), V(c * R0 * 1.15, R0, q * R0 * 1.15), V(c * L, -R0 * 0.35, q * L)], (t) => R0 * 0.45 * (1 - 0.55 * t), 6, 4, 1); }
    // the boughs: [height, how far out, size], from the low lone one to the top
    const n = far === 2 ? 7 : 10, pads = []; for (let i = 0; i < n; i++) { const t = i / (n - 1), a = heavy + i * 2.39996 + (r() - 0.5) * 0.7, side = 0.8 + 0.32 * cos(a - heavy), y = H * (0.42 + 0.48 * Math.pow(t, 0.8) + (r() - 0.5) * 0.09), out = W * side * (i === n - 1 ? 0.12 : (0.86 - 0.5 * t * t) * (0.85 + r() * 0.3)), q = trunk.getPointAt(cl(y / H / 0.86, 0, 1)); pads.push({ c: V(q.x + cos(a) * out, y, q.z + sin(a) * out), R: W * (far === 2 ? 0.48 : 0.41) * (0.74 + r() * 0.46), a, out, q: trunk.getPointAt(cl((y - out * 0.55) / H / 0.86, 0.3, 0.96)) }); }
    const clumps = [], whole = V(stem[2].x, H * 0.62, stem[2].z);
    for (const P of pads) {
      const flat = 0.86, mid = V(P.c.x, P.c.y - P.R * 0.15, P.c.z), rad = V(P.R * 1.15, P.R * 0.95, P.R * 1.15), up = 0.86 + 0.24 * (P.c.y - H * 0.4) / (H * 0.5);
      const ao = (v, d) => { const y = (v.y - mid.y) / rad.y, deep = cl(Math.hypot(v.x - whole.x, v.z - whole.z) / W, 0, 1); return cl((0.76 + 0.44 * y) * up * (0.76 + 0.32 * deep), 0.34, 1.2); };      // (each bough its own light top; darker toward the trunk)
      if (P.out > W * 0.2 && far !== 2) { const m = V((P.q.x + P.c.x) / 2, P.q.y * 0.45 + P.c.y * 0.5, (P.q.z + P.c.z) / 2); limb([P.q, m, V(P.c.x, P.c.y - P.R * 0.1, P.c.z)], (t) => R0 * 0.42 * (1 - 0.8 * t) + 0.012, 5, 4, 1); }
      const k = far ? 1 : 4, bits = [[P.c, far ? 1 : 0.72]]; for (let i = 1; i < k + 1 && !far; i++) { const a = P.a + (i - (k + 1) / 2) * 1.35 + (r() - 0.5) * 0.5, d = P.R * (0.62 + r() * 0.25); bits.push([V(P.c.x + cos(a) * d, P.c.y - P.R * (0.05 + r() * 0.2), P.c.z + sin(a) * d), 0.42 + r() * 0.16]); }
      for (const [c, f] of bits) { const R = P.R * f; blob(leaves, c, far ? R * 0.84 : R, mid, rad, ao, r, far ? flat * 0.9 : flat, false, far); clumps.push({ x: c.x, y: c.y, z: c.z, R }); sprigs(leaves, c, R * 1.06, mid, V(rad.x * 0.8, rad.y * 0.8, rad.z * 0.8), ao, r, flat, far === 2 ? 9 : far ? 76 : round(12 + R * R * 20), (H * 0.05 + R * 0.4) * (far === 2 ? 1.7 : far ? 0.84 : 0.95)); }
    }
    return { wood: wood.geo(), leaves: leaves.geo(true), clumps, H, spread: W };
  });
}

// a crown in blossom drawn in part (a flower is three triangles, and a tree has thousands): its shadow is the
// masses' and one flower in four, and share is how much of the flowers this mesh shows (a double in the water needs
// only some)
export function lightShade(mesh, share = 1) {
  const c = mesh.geometry.userData.crown; if (!c) return mesh;
  const upTo = (k) => ({ start: 0, count: c.mass + Math.ceil((c.all - c.mass) / 9 * k) * 9 }), part = upTo(share), shade = upTo(0.25); let was = null;
  const put = (g, q) => { if (g.drawRange.count === 0) return; was = g.drawRange; g.drawRange = q; }, back = (g) => { if (was) { g.drawRange = was; was = null; } };      // (count 0: only being sent to the card)
  mesh.onBeforeShadow = (r, o, c1, c2, g) => put(g, shade); mesh.onAfterShadow = (r, o, c1, c2, g) => back(g);
  if (share < 1) { mesh.onBeforeRender = (r, s, c1, g) => put(g, part); mesh.onAfterRender = (r, s, c1, g) => back(g); }
  return mesh;
}

// ------------------------------------------------------------------ a conifer: whorls of drooping boughs up a straight stem
// Every bough is an arched frond, like a bird's wing: it leaves the stem level, bends down under its load and lifts a little at the
// tip, its sides hanging; over it lies a second, narrower one, which is where the snow lies. Whorls close enough that no
// stick shows. far: a plain one for the horizon
function frond(A, p0, dir, L, W, o, r, aoF) {
  const { na = 4, nc = 4, lift = 0, sag = 0.35, arch = 0.34, roll = 0 } = o, sx = -dir.z, sz = dir.x, base = A.count, P = [];
  for (let i = 0; i <= na; i++) { const t = i / na, x = L * (t * 1.02 - 0.02), y = lift * (1 - t * t * 0.6) + L * (0.10 * Math.sin(t * 2.2) - sag * t * t + 0.10 * sag * t * t * t * t), w = W * (0.62 + 0.38 * Math.sin(Math.min(1, t * 2.2) * 1.5708)) * (1 - 0.42 * t * t);
    for (let k = 0; k <= nc; k++) { const c = k / nc * 2 - 1, q = c * w * 0.5; P.push(new THREE.Vector3(p0.x + dir.x * x + sx * q, p0.y + y - Math.abs(c) ** 1.6 * w * arch * (0.8 + 0.4 * t) + c * roll * w, p0.z + dir.z * x + sz * q)); } }
  const at = (i, k) => P[Math.min(na, Math.max(0, i)) * (nc + 1) + Math.min(nc, Math.max(0, k))], u = new THREE.Vector3(), v = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i <= na; i++) for (let k = 0; k <= nc; k++) { const p = at(i, k); u.subVectors(at(i + 1, k), at(i - 1, k)); v.subVectors(at(i, k + 1), at(i, k - 1)); n.crossVectors(v, u).normalize(); if (n.y < 0) n.negate();
    const ao = aoF(p, i / na, Math.abs(k / nc * 2 - 1)); A.p.push(p.x, p.y, p.z); A.n.push(n.x, n.y, n.z); A.u.push(0.04 + 0.92 * k / nc, i / na); A.c.push(ao, ao, ao); }
  for (let i = 0; i < na; i++) for (let k = 0; k < nc; k++) { const q = base + i * (nc + 1) + k; A.i.push(q, q + 1, q + nc + 1, q + 1, q + nc + 2, q + nc + 1); }
}
export function pineTreeGeo(seed, o = {}) {
  const H = o.H || 4.6, far = !!o.far, key = 'pine' + seed + ':' + H + (far ? 'f' : '');
  return once(key, () => {
    const r = rngOf(seed * 4211 + 9), wood = new Acc(), leaves = new Acc(), R0 = H * 0.035, Rb = o.R || H * 0.3;
    const lean = (r() - 0.5) * 0.12, stem = []; for (let k = 0; k <= 5; k++) stem.push(new THREE.Vector3(lean * Math.sin(k * 0.6), k / 5 * H * 0.98, (r() - 0.5) * 0.06));
    stemTo(wood, stem, (t) => R0 * (1 + 0.9 * Math.exp(-t * 14)) * (1 - 0.92 * t) + 0.01, far ? 5 : 8, far ? 2 : 3, 2, (t) => 0.8 + 0.3 * t);
    const clumps = [], dir = new THREE.Vector3(), p0 = new THREE.Vector3(), step = far ? 0.12 : 0.078;
    for (let y = H * 0.13, w = 0; y < H * 0.95; y += H * step * (0.9 + r() * 0.25) * (1 - 0.35 * y / H), w++) {
      const f = (y - H * 0.13) / (H * 0.87), len = Rb * Math.pow(1 - f, 0.82) * (0.9 + r() * 0.2) + 0.16, n = far ? 5 : 7 - Math.round(f * 2), rot = w * 2.4 + r() * 0.5;
      const sag = 0.42 - 0.35 * f;                              // the old low boughs hang, the young ones at the top still point up
      for (let i = 0; i < n; i++) { const a = rot + i / n * 6.283 + (r() - 0.5) * 0.35, l = len * (0.78 + r() * 0.34), wd = Math.min(l * 1.05, 6.283 * l * 0.62 / n * 1.5) + 0.12, roll = (r() - 0.5) * 0.16;
        dir.set(Math.cos(a), 0, Math.sin(a)); p0.set(lean * Math.sin(y / H * 3), y + (r() - 0.5) * H * 0.02, 0);
        const g = 0.86 + 0.24 * f, ao = (k) => (v, t, c) => cl(g * k * (0.46 + 0.5 * Math.pow(t, 0.7) + 0.12 * (1 - c)), 0.3, 1.15);
        frond(leaves, p0, dir, l, wd, { na: far ? 3 : 4, nc: far ? 2 : 4, sag, roll }, r, ao(0.92));
        if (!far) frond(leaves, p0, dir, l * (0.8 + r() * 0.12), wd * 0.66, { na: 4, nc: 2, sag: sag * 0.92, lift: 0.05 + l * 0.05, arch: 0.42, roll }, r, ao(1.1));
        clumps.push({ x: dir.x * l * 0.7, y: y - l * sag, z: dir.z * l * 0.7, R: l * 0.4 }); }
    }
    for (let k = 0; k < (far ? 2 : 4); k++) { const a = k * 1.571 + 0.4; dir.set(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4); frond(leaves, p0.set(lean * 0.14, H * 0.93, 0), dir, 0.34, 0.3, { na: 2, nc: 2, sag: -1.1, arch: 0.3 }, r, () => 1.05); }   // the leader
    return { wood: wood.geo(), leaves: leaves.geo(true), clumps, H };
  });
}

// ------------------------------------------------------------------ a bush: many twigs from one root, leaf cards round a low dome
export function bushGeo(seed, o = {}) {
  const W = o.W || 1.1, Hh = o.H || 0.9, key = 'bush' + seed + ':' + W + ':' + Hh + (o.bloom ? 'b' : '');
  return once(key, () => {
    const r = rngOf(seed * 3301 + 5), wood = new Acc(), leaves = new Acc(), mid = new THREE.Vector3(0, Hh * 0.5, 0), rad = new THREE.Vector3(W, Hh * 0.6, W);
    const n = 6 + Math.floor(r() * 4), clumps = [];
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, e = 0.4 + r() * 0.9, end = new THREE.Vector3(Math.cos(a) * Math.cos(e) * W * 0.8, Hh * 0.35 + Math.sin(e) * Hh * 0.6, Math.sin(a) * Math.cos(e) * W * 0.8);
      stemTo(wood, [new THREE.Vector3(0, 0, 0), new THREE.Vector3(end.x * 0.4, end.y * 0.5, end.z * 0.4), end], (t) => 0.035 * (1 - 0.8 * t), 4, 2, 1, () => 0.55);
    }
    const aoL = (v, d) => cl(0.45 + 0.5 * v.y / Hh + 0.25 * d, 0.34, 1.08), nc = Math.round(10 + W * W * 10);
    blob(leaves, new THREE.Vector3(0, Hh * 0.52, 0), W * 0.62, mid, rad, aoL, r, 0.8, o.bloom); if (!o.bloom) sprigs(leaves, new THREE.Vector3(0, Hh * 0.56, 0), W * 0.72, mid, new THREE.Vector3(W * 0.6, Hh * 0.4, W * 0.6), aoL, rngOf(seed * 91), 0.8, 46, W * 0.56);     // the heart of it: no hole seen from above
    for (let i = 0; i < nc; i++) {
      const a = r() * 6.283, u = r(), k = 0.55 + r() * 0.45, c = new THREE.Vector3(Math.cos(a) * W * k * Math.sqrt(1 - u * u * 0.6), Hh * (0.25 + 0.75 * u) * k + 0.1, Math.sin(a) * W * k * Math.sqrt(1 - u * u * 0.6));
            if (i % 2 === 0) { const Rb = W * (0.42 + r() * 0.12); clumps.push({ x: c.x, y: c.y, z: c.z, R: Rb }); blob(leaves, c, Rb * (o.bloom ? 1 : 0.92), mid, rad, aoL, r, 0.8, o.bloom); if (!o.bloom) sprigs(leaves, c, Rb * 1.04, mid, new THREE.Vector3(W * 0.7, Hh * 0.45, W * 0.7), aoL, rngOf(seed * 71 + i), 0.8, 26, W * 0.46); }
    }
    return { wood: wood.geo(), leaves: leaves.geo(true), clumps, H: Hh };
  });
}

// ------------------------------------------------------------------ a bare tree: a trunk that forks and forks again into fine twigs (no leaves)
export function bareTreeGeo(r, H) {
  const wood = new Acc(), tips = [], up = new THREE.Vector3(0, 1, 0);
  const grow = (p, dir, len, rad, depth) => {
    const bend = new THREE.Vector3((r() - 0.5) * 0.35, 0, (r() - 0.5) * 0.35), m = p.clone().addScaledVector(dir, len * 0.5).addScaledVector(bend, len * 0.25), q = p.clone().addScaledVector(dir, len).addScaledVector(bend, len * 0.15);
    stemTo(wood, [p, m, q], (t) => rad * (1 - 0.38 * t) * (depth === 4 ? 1 + 0.6 * Math.exp(-t * 14) : 1), depth === 4 ? 9 : depth === 3 ? 6 : depth === 2 ? 4 : 3, depth >= 3 ? 3 : 1, 1, () => 1);
    if (depth === 0) { tips.push(q); return; }
    const n = depth >= 3 ? 3 + Math.floor(r() * 2) : 3, y0 = r() * 6.28, nd = q.clone().sub(m).normalize();
    for (let i = 0; i < n; i++) {
      const a = y0 + i / n * 6.283 + (r() - 0.5) * 0.9, tilt = (depth >= 3 ? 0.5 : 0.6) + r() * 0.4, at = (depth >= 3 ? 0.62 : 0.5) + r() * 0.45;
      const side = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), d2 = nd.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(side, Math.sin(tilt)).normalize();
      const from = p.clone().lerp(q, at);
      grow(from, d2, len * (0.56 + r() * 0.2), rad * (depth === 4 ? 0.5 : 0.56) * (1 - at * 0.25) + 0.004, depth - 1);
    }
    if (depth >= 2) grow(q, nd.clone().add(new THREE.Vector3((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3)).normalize(), len * 0.62, rad * 0.62, depth - 1);
  };
  grow(new THREE.Vector3(), new THREE.Vector3((r() - 0.5) * 0.12, 1, (r() - 0.5) * 0.12).normalize(), H * 0.36, 0.05 + H * 0.024, 4);
  return { geo: wood.geo(), tips };
}

// ================================================================ the plants themselves
const holder = (...kids) => { const g = new THREE.Group(); g.add(...kids); return g; };
const GREEN = [0x6f9a4a, 0x7fae55, 0x5d8a40, 0x93bb62, 0x88b45c], BUSH = [0x6cad40, 0x80c24c, 0x5b9a38, 0x94cf5c, 0x74b548], FIR = [0x4a8068, 0x578c72, 0x417460, 0x66997a], SAKURA = [0xf7c9da, 0xf0b0c8, 0xfbe0ea, 0xffeef4, 0xf4a6c0];
// a crown shivers on the tap: one short shake that dies away. Leaves stir in the wind, trunks do not
const shiver = (o, a = 0.03) => tween(0.6, k => { o.rotation.z = sin(k * PI * 3) * a * (1 - k); });
const swell = (o, a = 0.1) => tween(0.4, k => { const s = sin(PI * k) * (1 - 0.4 * k); o.scale.set(1 + a * 0.6 * s, 1 + a * s, 1 + a * 0.6 * s); });
function standing(T, bark, leaves, k = 1) { const w = mesh(T.wood, barkMat(bark)), l = lightShade(mesh(T.leaves, leaves)), g = holder(w, l); l.name = 'crown'; g.scale.setScalar(k); return { g, l }; }

// a broad-leaved tree. height; style: round, tall (or left to the seed); far: a sixth of the triangles, for the distance.
// The crown is the mesh named 'crown': fade it when it stands before the lens (clone its material first, other trees share it)
export const makeTree = model('tree', { colors: { leaf: GREEN, bark: 0xa07a62 }, tags: ['plant', 'tall', 'outdoor'] }, (o, r) => {
  if (o.style === 'wild') { const H = o.height ?? 8.4, { g, l } = standing(wildTreeGeo(o.seed ?? 1, { far: o.far }), 0xa07a62, leafMat(GREEN, 'broad', { wind: [0.07, 6], snow: o.snow }), H / 8.4); return { g, react: () => shiver(l) }; }
  const H = o.height ?? 7, big = H > 9, h0 = big ? 12.6 : 8.4, style = o.style ?? (!big && r() < 0.4 ? 'tall' : 'round'), T = broadTreeGeo((o.seed ?? 1) + (big ? 20 : 0), { H: h0, spread: big ? 5.4 : 3.2, style, far: o.far });
  const { g, l } = standing(T, 0xa07a62, leafMat(GREEN, 'broad', { wind: [0.07, 6], snow: o.snow }), H / h0); return { g, react: () => shiver(l) }; });
// a small tree for gardens and walls
export const makeGardenTree = model('gardenTree', { colors: { leaf: [0x5c8a4c, 0x4e7c46, 0x6a9656, 0x7aa462], bark: 0xa07a62 }, tags: ['plant', 'outdoor'] }, (o) => {
  const H = o.height ?? 4.2, T = broadTreeGeo((o.seed ?? 1) + 60, { H: 4.6, spread: 1.7, style: 'tall' }), { g, l } = standing(T, 0xa07a62, leafMat([0x5c8a4c, 0x4e7c46, 0x6a9656, 0x7aa462], 'small', { seed: 4, wind: [0.05, 5] }), H / 4.6); return { g, react: () => shiver(l) }; });
// an old cherry: a leaning trunk that forks low, crooked limbs, clouds of blossom
export const makeCherry = model('cherry', { colors: { blossom: SAKURA, bark: 0x4e3a34 }, tags: ['plant', 'tall', 'outdoor', 'blossom'] }, (o) => {
  const H = o.height ?? 5.6, T = broadTreeGeo((o.seed ?? 1) + 40, { H: 5.6, spread: 3.3, style: 'weep', lean: 0.3, far: o.far }), { g, l } = standing(T, 0x4e3a34, leafMat(SAKURA, 'blossom', { wind: [0.05, 6] }), H / 5.6); return { g, react: () => shiver(l) }; });
// a fir. snow: 0..1, how much lies on its boughs
export const makeFir = model('fir', { colors: { needle: FIR, bark: 0x5b4537 }, tags: ['plant', 'tall', 'outdoor', 'winter'] }, (o) => {
  const H = o.height ?? 5, T = pineTreeGeo(o.seed ?? 1, { H: 4.6, far: o.far }), g = holder(mesh(T.wood, barkMat(0x5b4537)), mesh(T.leaves, leafMat(FIR, 'needle', { snow: o.snow ?? 0, wind: [0.05, 5] }))); g.scale.setScalar(H / 4.6); return { g: holder(g), react: () => shiver(g, 0.06) }; });
export const makeBareTree = model('bareTree', { colors: { bark: 0x6a5548 }, tags: ['plant', 'tall', 'outdoor', 'winter'] }, (o, r) => { const H = o.height ?? 5.5, T = once('bare' + (o.seed ?? 1) + ',' + H, () => bareTreeGeo(r, H)); const g = holder(mesh(T.geo, barkMat(0x6a5548))); return { g: holder(g), react: () => shiver(g, 0.03) }; });

// a bush. flowers: true strews open flowers over it
const petals = (n, len, wid, cup, K = 5) => once(`petals${n},${len},${wid},${cup}`, () => { const P = [], N = [], C = [], I = [];
  for (let i = 0; i < n; i++) { const a = i / n * TAU + (i % 2) * 0.09, ca = cos(a), sa = sin(a), b = P.length / 3; for (let k = 0; k <= K; k++) { const t = k / K, x = len * (0.08 + 0.92 * t), w = wid * Math.pow(sin(PI * (0.06 + 0.9 * t)), 0.7), y = cup * len * t * t, up = cup * 1.6 * t; for (const s of [-1, 0, 1]) { P.push(x * ca - w * s * sa, y + (s ? 0.18 * wid : 0) + 0.003 * (i % 2), x * sa + w * s * ca); const l = Math.hypot(up, 1); N.push(-ca * up / l, 1 / l, -sa * up / l); const q = (0.8 + 0.22 * t) * (s ? 1 : 0.93); C.push(q, q, q); } }
    for (let k = 0; k < K; k++) for (let s = 0; s < 2; s++) { const q = b + k * 3 + s; I.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; });
const petalMat = () => once('petalMat', () => setWind(bothSides(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })), 0.05, 2, 1.2)), heartGeo = () => once('heart', () => new THREE.SphereGeometry(1, 10, 6).scale(1, 0.55, 1)), heartMat = () => once('heartMat' + paint(0xffc02e), () => setWind(new THREE.MeshStandardMaterial({ color: paint(0xffc02e), roughness: 0.7 }), 0.05, 2, 1.2));
// many of one shape, each placed by set(i, matrix) again whenever it moves
function crowd(g, m, n, col) { const im = new THREE.InstancedMesh(g, m, n), c = new THREE.Color(); if (col) for (let i = 0; i < n; i++) im.setColorAt(i, c.set(col(i))); im.castShadow = im.receiveShadow = true; return im; }
export const makeBush = model('bush', { colors: { leaf: BUSH, flower: [0xff8fbf, 0xffd0e2, 0xffffff], heart: 0xffc02e }, tags: ['plant', 'outdoor'] }, (o, r) => {
  const B = bushGeo((o.seed ?? 1) + 10, { W: 1.2, H: 1.4 }), l = lightShade(mesh(B.leaves, leafMat(BUSH, 'small', { seed: 5, wind: [0.05, 1.6] }))), g = holder(mesh(B.wood, barkMat()), l);
  if (o.flowers) { const at = [], up = V3(0, 1, 0), F = [0xff8fbf, 0xffd0e2, 0xffffff]; for (const c of B.clumps) for (let j = 0; j < 4; j++) { const n = V3(c.x + (r() - 0.5) * 1.6, c.y - 0.5 + r() * 0.8, c.z + (r() - 0.5) * 1.6).normalize(); if (n.y < -0.1) continue; at.push(new THREE.Matrix4().compose(V3(c.x, c.y, c.z).addScaledVector(n, c.R * 1.08), new THREE.Quaternion().setFromUnitVectors(up, n), V3(1, 1, 1).multiplyScalar(0.8 + r() * 0.5))); }
    const a = crowd(petals(8, 0.15, 0.052, 0.35), petalMat(), at.length, () => paint(F[r() < 0.7 ? 0 : r() < 0.6 ? 1 : 2])), h = crowd(heartGeo(), heartMat(), at.length); at.forEach((m, i) => { a.setMatrixAt(i, m); h.setMatrixAt(i, m.clone().multiply(place(0, 0.016, 0, 0, 0, 0, 0.05))); }); g.add(a, h); }
  g.scale.setScalar(o.size ?? 1); return { g: holder(g), react: () => swell(g, 0.12) }; });
// an azalea in full flower: a low clipped cushion, more blossom than leaf
export const makeAzalea = model('azalea', { colors: { blossom: [0xf0559a, 0xff7fb8, 0xe84a90, 0xff9cc8, 0x6f9e48] }, tags: ['plant', 'outdoor', 'blossom'] }, (o) => {
  const C = [0xf0559a, 0xff7fb8, 0xe84a90, 0xff9cc8, 0x6f9e48], B = bushGeo((o.seed ?? 1) + 20, { W: 1.3, H: 0.95, bloom: true }), g = holder(mesh(B.wood, barkMat()), lightShade(mesh(B.leaves, leafMat(C, 'blossom', { seed: 11, wind: [0.03, 1.2] })))); return { g: holder(g), react: () => swell(g) }; });

// ---- grass
const LAWN = [0x6cad40, 0x80c24c, 0x5b9a38, 0x94cf5c, 0x74b548];
function bladeTo(S, r, x, z, h, w, lean, c0, c1, n = 4) { const a = r() * TAU, ca = cos(a), sa = sin(a), P = []; for (let i = 0; i <= n; i++) { const t = i / n, out = lean * h * t * t; P.push([x + ca * out, h * t * (1 - 0.22 * t * lean), z + sa * out]); } S.strip(P, t => w * (1 - 0.92 * t), [-sa, 0, ca], c0, c1, 0.7); }
// one tuft of long grass, bending over
export const makeGrassTuft = model('grassTuft', { colors: { blade: [0x5a8f38, 0xb9de6e, 0xa6d65c] }, tags: ['plant', 'outdoor', 'small'] }, (o) => { const g = mesh(once('tuft' + (o.seed ?? 1), () => { const r = rngOf(500 + (o.seed ?? 1)), S = new Strips(); for (let i = 0; i < 26; i++) bladeTo(S, r, (r() - 0.5) * 0.3, (r() - 0.5) * 0.3, 0.45 + r() * 0.55, 0.022 + r() * 0.016, 0.3 + r() * 0.7, 0x5a8f38, r() < 0.5 ? 0xb9de6e : 0xa6d65c); return S.geo(); }), strips([0.09, 1])); return { g: holder(g), react: () => shiver(g, 0.12) }; });
// a patch of short lawn, width x depth. Lay patches side by side: the edges are ragged, so no seam shows. density: blades to the square metre
export const makeLawn = model('lawn', { colors: { blade: LAWN, tip: 0xd8ec8c }, tags: ['plant', 'outdoor', 'floor'] }, (o) => { const W = o.width ?? 6, D = o.depth ?? 6, n = Math.round(W * D * (o.density ?? 130)); return mesh(once(['lawn', W, D, n, o.seed ?? 1].join(), () => { const r = rngOf(910 + (o.seed ?? 1)), S = new Strips();
  for (let i = 0; i < n; i++) { const c = pick(r, LAWN), h = 0.12 + Math.pow(r(), 1.5) * 0.27; bladeTo(S, r, (r() - 0.5) * W * (1 + 0.06 * r()), (r() - 0.5) * D * (1 + 0.06 * r()), h, 0.022 + r() * 0.02, 0.3 + r() * 0.8, c, r() < 0.25 ? 0xd8ec8c : c, 1); } return S.geo(); }), strips([0.05, 0.4]), 0, 0, 0, false); });
// a bed of tall silver grass, its plumes catching the light
export const makeSilverGrass = model('silverGrass', { colors: { blade: [0x5d6b45, 0xb7ab72], plume: [0xe9d3bd, 0xfff0e2] }, tags: ['plant', 'outdoor'] }, (o) => { const g = mesh(once('silver' + (o.seed ?? 1), () => { const r = rngOf(40 + (o.seed ?? 1)), S = new Strips(); for (let i = 0; i < 30; i++) bladeTo(S, r, (r() - 0.5) * 0.3, (r() - 0.5) * 0.3, 0.8 + r() * 0.7, 0.024, 0.4 + r() * 0.7, 0x5d6b45, 0xb7ab72, 5);
  for (let i = 0; i < 8; i++) { const a = r() * TAU, h = 1.4 + r() * 0.5, q = 0.15 + r() * 0.35, dx = cos(a), dz = sin(a); S.strip([[0, 0, 0], [dx * q * 0.4, h * 0.55, dz * q * 0.4], [dx * q, h, dz * q]], 0.01, [-dz, 0, dx], 0x5d6b45, 0xb7ab72); for (let k = 0; k < 16; k++) { const b = a + (r() - 0.5) * 2.4, t = k / 16, L = 0.32 * (1 - 0.5 * t) + r() * 0.08, x = dx * (q + 0.14 * t), y = h + 0.2 * t, z = dz * (q + 0.14 * t); S.strip([[x, y, z], [x + cos(b) * L * 0.5, y + 0.07, z + sin(b) * L * 0.5], [x + cos(b) * L, y - 0.06 - r() * 0.08, z + sin(b) * L]], u => 0.02 * (1 - u * 0.8), [-sin(b), 0, cos(b)], 0xe9d3bd, 0xfff0e2, 0.8); } } return S.geo(); }), strips([0.14, 1.6])); return { g: holder(g), react: () => shiver(g, 0.1) }; });

// ---- flowers. A clump on stems; closed (the default) its heads wait in bud and open on the tap, one after another.
// kind: daisy, tulip, cosmos, spider (a red lily with long stamens), bell (a spire of bells)
const HEADS = {
  daisy: { n: 7, h: [0.6, 1.05], c: [0xffffff, 0xfff1c4], heart: 0.075, geo: () => petals(11, 0.2, 0.042, 0.3) },
  cosmos: { n: 7, h: [0.65, 1.1], c: [0xff9cc8, 0xf27ab4, 0xffd0e4], heart: 0.05, geo: () => petals(8, 0.2, 0.068, 0.22) },
  tulip: { n: 9, h: [0.5, 0.75], c: [0xff4a5e, 0xff7a70, 0xf03a58], heart: 0, geo: () => once('tulip', () => { const S = new Strips(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, R = k % 2 ? 0.095 : 0.112, ca = cos(a), sa = sin(a); S.strip([[ca * 0.015, 0, sa * 0.015], [ca * R * 0.85, 0.05, sa * R * 0.85], [ca * R, 0.13, sa * R], [ca * R * 0.86, 0.22, sa * R * 0.86], [ca * R * 0.74, 0.27, sa * R * 0.74]], t => 0.066 * Math.pow(max(0, sin(PI * (0.16 + 0.8 * t))), 0.7), [-sa, 0, ca], 0xb0b0b0, 0xffffff, 0.35); } return S.geo(); }) },
  spider: { n: 7, h: [0.75, 1.15], c: [0xff3a44, 0xe0203a], heart: 0, geo: () => once('spider', () => { const S = new Strips(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = cos(a), s = sin(a); S.strip([[0, 0, 0], [c * 0.12, 0.09, s * 0.12], [c * 0.25, 0.08, s * 0.25], [c * 0.3, -0.02, s * 0.3], [c * 0.24, -0.09, s * 0.24]], t => 0.036 * sin(PI * (0.14 + t * 0.8)), [-s, 0, c], 0xb0a0a0, 0xffffff); }
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU, c = cos(a), s = sin(a); S.strip([[0, 0, 0], [c * 0.2, 0.06, s * 0.2], [c * 0.38, 0.17, s * 0.38], [c * 0.43, 0.32, s * 0.43]], t => 0.009 - 0.004 * t, [-s, 0, c], 0xc0a0a0, 0xffffff); } return S.geo(); }) },
  bell: { n: 6, h: [0.05, 0.06], c: [0x8f7dff, 0xa893ff, 0x6f66e8], heart: 0, tall: 1, geo: () => once('bell', () => { const S = new Strips(); for (let i = 0; i < 17; i++) { const t = i / 16, y = 0.34 + Math.pow(t, 0.92) * 0.62, a = i * 2.4, D = 0.1 * (1 - t * 0.62), R = 0.05 * (1 - t * 0.6), c = cos(a), s = sin(a), dy = -0.5 + t * 0.9; for (let k = 0; k < 5; k++) { const b = k / 5 * TAU, u = cos(b) * R, w = sin(b) * R, sd = [-sin(b) * s, cos(b) * 0.8, sin(b) * c]; S.strip([[c * 0.02, y, s * 0.02], [c * (0.02 + D * 0.55) - s * w * 0.8, y + D * dy * 0.5 + u * 0.8, s * (0.02 + D * 0.55) + c * w * 0.8], [c * (0.02 + D) - s * w * 1.35, y + D * dy + u * 1.35, s * (0.02 + D) + c * w * 1.35]], q => R * (0.35 + 0.4 * q) * (q === 1 ? 0.6 : 1), sd, 0x9a9ab0, 0xffffff, 0.5); } } return S.geo(); }) },
};
export const makeFlowers = model('flowers', { colors: { daisy: [0xffffff, 0xfff1c4], cosmos: [0xff9cc8, 0xf27ab4, 0xffd0e4], tulip: [0xff4a5e, 0xff7a70, 0xf03a58], spider: [0xff3a44, 0xe0203a], bell: [0x8f7dff, 0xa893ff, 0x6f66e8], heart: 0xffc02e }, tags: ['plant', 'outdoor', 'small', 'blossom'] }, (o, r) => {
  const kind = o.kind ?? ['daisy', 'tulip', 'cosmos', 'spider', 'bell'][((o.seed ?? 1) + 4) % 5], K = HEADS[kind], n = o.count ?? K.n, S = new Strips(), at = [], st = held({ open: !!o.open });
  for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * 0.7, d = 0.1 + r() * 0.2, lean = 0.12 + r() * 0.3, h = lerp(...K.h, r()), x = cos(a) * d, z = sin(a) * d, tx = x + cos(a) * lean * h, tz = z + sin(a) * lean * h;
    if (!K.tall) S.strip([[x, 0, z], [lerp(x, tx, 0.4), h * 0.55, lerp(z, tz, 0.4)], [tx, h, tz]], 0.0085, [-sin(a), 0, cos(a)], 0x4d7f36, 0x86bb55), S.strip([[x, 0, z], [lerp(x, tx, 0.4), h * 0.55, lerp(z, tz, 0.4)], [tx, h, tz]], 0.0085, [cos(a), 0, sin(a)], 0x4d7f36, 0x86bb55); 
    const s = 0.85 + r() * 0.35, up = place(x, 0, z, sin(a) * lean * 0.7, 0, -cos(a) * lean * 0.7); if (K.tall) S.add(once('spire', () => new THREE.CylinderGeometry(0.004, 0.012, 0.97, 4, 1, true).translate(0, 0.485, 0)), 0x86bb55, up.clone().multiply(place(0, 0, 0, 0, 0, 0, s)));
    at.push({ m: K.tall ? up.multiply(place(0, 0, 0, 0, r() * TAU)) : place(tx, h, tz, sin(a) * lean * 0.8, 0, -cos(a) * lean * 0.8).multiply(place(0, 0, 0, 0, r() * TAU)), s, dl: r() * 0.3 }); }
  for (let i = 0; i < n * 3 + 6; i++) { const a = r() * TAU, d = r() * 0.22, L = kind === 'tulip' ? 0.35 + r() * 0.2 : 0.2 + r() * 0.3, e = 0.35 + r() * 0.5, x = cos(a) * d, z = sin(a) * d; S.strip([[x, 0, z], [x + cos(a) * L * 0.45 * e, L * 0.6, z + sin(a) * L * 0.45 * e], [x + cos(a) * L * e, L * 0.85, z + sin(a) * L * e]], t => (kind === 'tulip' ? 0.042 : 0.026) * sin(PI * min(1, 0.25 + 0.75 * t)), [-sin(a), 0, cos(a)], 0x4d7f36, r() < 0.5 ? 0x86bb55 : 0x6fa648); }
  const heads = crowd(K.geo(), petalMat(), n, (i) => paint(K.c[i % K.c.length])), eyes = K.heart ? crowd(heartGeo(), heartMat(), n) : null, q = new THREE.Matrix4();
  const set = (k) => { at.forEach((f, i) => { const e = ease.back(clamp((k * 1.3 - f.dl))), w = K.tall ? lerp(0.55, 1, e) : lerp(0.24, 1, e), t = K.tall ? lerp(0.96, 1, e) : lerp(1.7, 1, min(1, e)); heads.setMatrixAt(i, q.copy(f.m).multiply(place(0, 0, 0, 0, 0.7 * e, 0, w * f.s, t * f.s, w * f.s))); if (eyes) eyes.setMatrixAt(i, q.copy(f.m).multiply(place(0, 0.018, 0, 0, 0, 0, K.heart * f.s * lerp(0.4, 1, min(1, e))))); }); heads.instanceMatrix.needsUpdate = true; if (eyes) eyes.instanceMatrix.needsUpdate = true; };
  set(st.open ? 1 : 0); heads.frustumCulled = false; if (eyes) eyes.frustumCulled = false; const g = holder(mesh(S.geo(), strips([0.05, 1.2])), heads); if (eyes) g.add(eyes);
  return { g, react() { if (st.open) return shiver(g, 0.06); st.open = true; tween(0.7, set); } }; });

// ---- by the water
export const makeReeds = model('reeds', { colors: { blade: [0x3f7a48, 0xb4da84], head: 0x7d5236, iris: [0x7f7be6, 0xa8a4f6] }, tags: ['plant', 'water'] }, (o) => { const k = (o.seed ?? 1); const g = mesh(once('reeds' + k + !!o.iris, () => { const r = rngOf(k + 71), S = new Strips();
  for (let i = 0; i < 26; i++) { const d = r() * 0.16, a = r() * TAU; bladeTo(S, r, cos(a) * d, sin(a) * d, 0.7 + r() * 0.9, 0.02 + r() * 0.012, 0.15 + r() * 0.6, 0x3f7a48, 0xb4da84, 5); }
  for (let i = 0; i < 4; i++) { const a = r() * TAU, H = 1 + r() * 0.5, m = place(cos(a) * 0.12, 0, sin(a) * 0.12, (r() - 0.5) * 0.24, 0, (r() - 0.5) * 0.24); S.add(new THREE.CylinderGeometry(0.007, 0.011, H, 5, 1, true).translate(0, H / 2, 0), 0x3f7a48, m, () => 1.6);
    if (o.iris) { const L = petals(3, 0.13, 0.05, -0.5), U = petals(3, 0.11, 0.04, 1.4); S.add(L, 0x7f7be6, m.clone().multiply(place(0, H, 0))); S.add(U, 0xa8a4f6, m.clone().multiply(place(0, H, 0, 0, 1.05))); S.add(new THREE.SphereGeometry(0.02, 6, 4), 0xffd24a, m.clone().multiply(place(0, H + 0.02, 0))); }
    else { S.add(new THREE.CapsuleGeometry(0.03, 0.15, 3, 8).translate(0, H * 0.94, 0), 0x7d5236, m); S.add(new THREE.ConeGeometry(0.007, 0.1, 5).translate(0, H * 0.94 + 0.15, 0), 0xb4da84, m); } } return S.geo(); }), strips([0.1, 1.4])); return { g: holder(g), react: () => shiver(g, 0.09) }; });
// A leaf one metre across the half, facing up. 22 veins stand up as ridges with the blade sunk between them (the drawn
// veins of padTex lie on the same angles); the rim waves and rolls over. 'float': lies on the water, a notch in it,
// its rim turned up. 'cup': the kind that stands on a stalk, dished to the middle, one side hanging lower
function lotusLeaf(kind = 'float', seed = 1) {
  const cup = kind === 'cup', nv = 22, na = nv * 2, rad = cup ? [0.05, 0.2, 0.45, 0.7, 0.9, 1, 0.985] : [0.05, 0.25, 0.55, 0.82, 0.95, 1, 1.03];
  const p = [], uv = [], c = [], ix = [], gap = cup ? 0 : 0.13, r = rngOf(seed * 97 + (cup ? 5 : 0)), h0 = r() * 6.28, h1 = r() * 6.28;
  const step = Math.PI * 2 / na, n0 = cup ? 0 : 1, n1 = cup ? na : na - 1, row = n1 - n0 + 1, nr = rad.length;
  for (let j = 0; j < nr; j++) for (let i = n0; i <= n1; i++) {
    let a = i * step; if (gap && i === n0) a = gap; if (gap && i === n1) a = Math.PI * 2 - gap;
    const d = rad[j], e = Math.min(1, d), vein = i % 2 === 0 ? 1 : 0, wave = Math.sin(a * 5 + h0) * 0.6 + Math.sin(a * 3 + h1) * 0.4;
    const w = d * (1 + (cup ? 0.05 : 0.025) * wave * e * e), relief = (vein ? 0.012 : -0.016) * Math.sin(Math.PI * Math.min(0.92, e)) * (cup ? 1.5 : 1.15);
    let y = relief + (cup ? 0.42 * Math.pow(e, 1.5) + 0.075 * wave * e * e * e - 0.07 * Math.sin(a + h1) * e : 0.012 + 0.02 * wave * Math.pow(e, 4) + 0.1 * Math.pow(Math.max(0, (e - 0.72) / 0.28), 2));
    if (j === nr - 1) y -= cup ? 0.05 : 0.035;                                // the edge rolls over: the leaf has a thickness
    p.push(Math.cos(a) * w, y, Math.sin(a) * w); uv.push(0.5 + Math.cos(a) * Math.min(1, w) * 0.495, 0.5 - Math.sin(a) * Math.min(1, w) * 0.495);
    const k = (vein ? 1.14 : 0.86) * (cup ? 0.8 + 0.3 * e : 0.92 + 0.12 * e) * (j === nr - 1 ? 0.7 : j === nr - 2 ? 1.25 : 1); c.push(Math.min(1, k), Math.min(1, k), Math.min(1, k * 0.96));
  }
  for (let j = 0; j < nr - 1; j++) for (let i = 0; i < row - 1; i++) { const a = j * row + i, b = a + row; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const m = p.length / 3; p.push(0, cup ? 0.0 : 0.012, 0); uv.push(0.5, 0.5); c.push(1, 1, 0.9); for (let i = 0; i < row - 1; i++) ix.push(m, i + 1, i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
  if (cup) { const N = g.attributes.normal; for (let j = 0; j < nr; j++) { const a = j * row, b = a + row - 1, v = [N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)], l = Math.hypot(...v); for (const q of [a, b]) N.setXYZ(q, v[0] / l, v[1] / l, v[2] / l); } }      // (no seam where the round closes)
  return g;
}
const padTex = () => once('padTex', () => canvasTex(256, 256, (g, W) => { const C = W / 2, r = rngOf(5151), gr = g.createRadialGradient(C, C, 0, C, C, C), P = [0x9cc46a, 0x6e9c48, 0x4f7c36, 0x3e6a2c]; [0, 0.55, 0.92, 1].forEach((t, i) => gr.addColorStop(t, shade(P[i], 0))); g.fillStyle = gr; g.fillRect(0, 0, W, W);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,70,30' : '170,200,110'},${0.05 + r() * 0.08})`; g.beginPath(); g.arc(r() * W, r() * W, 4 + r() * 16, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(200,225,150,.45)'; g.lineWidth = 1.6; for (let k = 0; k < 22; k++) { const a = k / 22 * TAU; g.beginPath(); g.moveTo(C, C); g.lineTo(C + cos(a) * C, C + sin(a) * C); g.stroke(); } }));

// lotus: pads on the water, one or two leaves standing on stalks, a flower that opens on the tap. y = 0 is the water's face
const lotusPetal = () => once('lotusPetal', () => { const p = [], c = [], ix = [], A = new THREE.Color(paint(0xfff4f0)), B = new THREE.Color(paint(0xf08ab0)), q = new THREE.Color(); for (let j = 0; j <= 7; j++) for (let i = 0; i <= 4; i++) { const u = j / 7, s = i / 2 - 1, w = 0.3 * Math.pow(sin(PI * min(1, 0.08 + u * 0.92)), 0.75); p.push(s * w, 0.16 * u * u + 0.34 * w * s * s, u); q.copy(A).lerp(B, smooth((u - 0.05) / 0.85)); const k = i === 2 ? 0.95 : 1; c.push(q.r * k, q.g * k, q.b * k); } for (let j = 0; j < 7; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i; ix.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; });
export const makeLotus = model('lotus', { colors: { pad: [0x6e9c48, 0x9cc46a, 0x4f7c36, 0x3e6a2c], petal: [0xf08ab0, 0xfff4f0] }, tags: ['plant', 'water', 'blossom'] }, (o, r) => {
  const g = new THREE.Group(), pm = mat(0xffffff, { map: padTex(), vc: true, r: 0.5, side: THREE.DoubleSide }), stalk = mat(0x6e9c48, { r: 0.7 }), n = o.pads ?? 4, st = held({ open: !!o.open });
  for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * 0.7, d = 0.75 + r() * 0.5, s = 0.42 + r() * 0.3, l = mesh(once('pad' + i % 3, () => lotusLeaf('float', 1 + i % 3)), pm, cos(a) * d, 0.012 + 0.012 * (i % 3), sin(a) * d, false); l.rotation.y = r() * TAU; l.scale.setScalar(s); g.add(l); }
  for (let i = 0; i < (o.standing ?? 2); i++) { const a = r() * TAU, h = 0.7 + r() * 0.6, x = cos(a) * 0.45, z = sin(a) * 0.45, l = mesh(once('padcup' + i % 2, () => lotusLeaf('cup', 1 + i % 2)), pm, x, h, z); l.rotation.set((r() - 0.5) * 0.3, r() * TAU, (r() - 0.5) * 0.3); l.scale.setScalar(0.5 + r() * 0.15); g.add(l, mesh(once('stalk', () => new THREE.CylinderGeometry(0.018, 0.024, 1, 6).translate(0, -0.5, 0)), stalk, x, h + 0.02, z)); g.children.at(-1).scale.y = h; }
  const F = new THREE.Group(), R = [[9, 1.32, 0.42], [8, 0.95, 0.38], [6, 0.55, 0.3]], P = [], ptm = mat(0xffffff, { vc: true, r: 0.5, side: THREE.DoubleSide, e: 0xffc0d4, ei: 0.1 }); let N = 0; for (const [q] of R) N += q; const im = crowd(lotusPetal(), ptm, N); im.frustumCulled = false; R.forEach(([q, open, s], j) => { for (let i = 0; i < q; i++) P.push([i / q * TAU + j * 0.35, open, s]); });
  const pod = mesh(lathe([[0, 0], [0.05, 0], [0.1, 0.12], [0.1, 0.14], [0, 0.15]], 14), mat(0xe8c95a, { r: 0.7 }), 0, 0, 0, false), m = new THREE.Matrix4(), set = (k) => { const e = ease.out(k); P.forEach(([a, op, s], i) => im.setMatrixAt(i, m.copy(place(0, 0, 0, 0, a)).multiply(place(0, 0.03, 0.02, 0, 0, 0)).multiply(place(0, 0, 0, -1.42 + op * 0.92 * e, 0, 0, s * (0.8 + 0.2 * e))))); im.instanceMatrix.needsUpdate = true; pod.scale.setScalar(0.4 + 0.6 * e); }; set(st.open ? 1 : 0);
  F.add(im, pod); F.position.y = o.standing === 0 ? 0.05 : 0.8; F.rotation.z = 0.08; F.scale.setScalar(1.25); g.add(F); if (F.position.y > 0.1) { const s = mesh(once('stalk'), stalk, 0, 0.8, 0); s.scale.y = 0.8; g.add(s); }
  return { g, react() { if (st.open) return swell(F, 0.06); st.open = true; tween(0.8, set); } }; });

// ---------------------------------------------------------------- bamboo
const culmTex = () => once('culmTex', () => canvasTex(64, 1024, (g, W, H) => {
    const r = rngOf(4921); const bg = g.createLinearGradient(0, 0, W, 0);    // lit on one side, darker round the back
    bg.addColorStop(0, '#c9d4bd'); bg.addColorStop(0.35, '#f1f5e6'); bg.addColorStop(0.6, '#dde6cf'); bg.addColorStop(1, '#b4c2a6');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,244' : '110,130,90'},${0.06 + r() * 0.12})`; g.fillRect(r() * W, r() * H * 0.2, 1 + r() * 2, H); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(90,100,70,${0.06 + r() * 0.1})`; g.beginPath(); g.ellipse(r() * W, r() * H, 1 + r() * 3, 4 + r() * 14, 0, 0, 7); g.fill(); }   // weathering
    for (let k = 1; k <= 12; k++) {
      const y = H - (k + (r() - 0.5) * 0.2) * H / 12.6, gr = g.createLinearGradient(0, y - 30, 0, y + 5);
      gr.addColorStop(0, 'rgba(255,255,248,0)'); gr.addColorStop(0.72, 'rgba(250,252,236,.6)'); gr.addColorStop(0.86, 'rgba(84,96,66,.95)'); gr.addColorStop(1, 'rgba(84,96,66,0)');
      g.fillStyle = gr; g.fillRect(0, y - 30, W, 35);
    }
}));
const culmGeo = () => once('culm', () => {
  const pts = [], ys = [0, 0.975, 1];      // (rings only where the outline bends, at the nodes: a third of the triangles)
  for (let n = 1; n <= 12; n++) ys.push((n - 0.075) / 12.6, (n - 0.01) / 12.6, (n + 0.065) / 12.6);
  for (const y of ys.sort((a, b) => a - b)) {
    const k = y * 12.6, f = k - Math.floor(k), node = Math.exp(-Math.pow((f - 0.98) / 0.05, 2)) + Math.exp(-Math.pow(f / 0.05, 2));
    const rr = (1.04 - 0.5 * Math.pow(y, 1.6)) * (1 + 0.07 * node) * (y > 0.97 ? Math.max(0.02, (1 - y) / 0.03) : 1);
    pts.push(new THREE.Vector2(rr, y));
  }
  return new THREE.LatheGeometry(pts, 7);
});
// a spray of bamboo leaves at the end of a twig: narrow leaves fanned out and hanging down; the twig runs from the
// origin out along +x about 1 (the leaves get their green per instance; paler at the tips)
function sprayGeo(k) {
  return once('spray' + k, () => {
    const r = rngOf(6200 + k), pos = [], col = [];
    const tri = (a, b, c, ca, cb, cc) => { pos.push(...a, ...b, ...c); col.push(ca, ca, ca, cb, cb, cb, cc, cc, cc); };
    tri([0, 0.02, 0], [1.0, 0.06, 0], [1.0, 0.03, 0.02], 0.5, 0.55, 0.55); tri([0, -0.02, 0], [1.0, 0.03, -0.02], [1.0, 0.06, 0], 0.5, 0.55, 0.55);
    const n = 15 + Math.floor(r() * 5);
    for (let i = 0; i < n; i++) {
      const bx = 0.34 + (i % 4) * 0.21 + r() * 0.05, by = 0.04 + (r() - 0.5) * 0.08, yaw = (r() - 0.5) * 2.6, droop = 0.3 + r() * 0.75, L = 0.5 + r() * 0.42, wd = 0.032 + r() * 0.016, tone = 0.85 + r() * 0.25;
      const S = 4, ctr = [], side = [];
      let x = bx, y = by, z = 0;
      for (let q = 0; q <= S; q++) {
        const t = q / S, dd = droop + t * 0.55, dx = Math.cos(yaw) * Math.cos(dd), dy = -Math.sin(dd), dz = Math.sin(yaw) * Math.cos(dd);
        ctr.push([x, y, z]); side.push([-Math.sin(yaw), 0, Math.cos(yaw)]);
        x += dx * L / S; y += dy * L / S; z += dz * L / S;
      }
      for (let q = 0; q < S; q++) {
        const w0 = wd * Math.pow(Math.sin(Math.PI * (0.08 + 0.86 * q / S)), 0.8), w1 = wd * Math.pow(Math.sin(Math.PI * (0.08 + 0.86 * (q + 1) / S)), 0.8);
        const P0 = ctr[q], P1 = ctr[q + 1], s0 = side[q], s1 = side[q + 1];
        const a0 = [P0[0] - s0[0] * w0, P0[1], P0[2] - s0[2] * w0], b0 = [P0[0] + s0[0] * w0, P0[1], P0[2] + s0[2] * w0];
        const a1 = [P1[0] - s1[0] * w1, P1[1], P1[2] - s1[2] * w1], b1 = [P1[0] + s1[0] * w1, P1[1], P1[2] + s1[2] * w1];
        const c0 = tone * (0.72 + 0.3 * q / S), c1 = tone * (0.72 + 0.3 * (q + 1) / S);
        tri(a0, b0, b1, c0, c0, c1); tri(a0, b1, a1, c0, c1, c1);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    return g;
  });
}

// a stand of bamboo: count culms of uneven height, their leaves in sprays from the joints of the upper half
export const makeBamboo = model('bamboo', { colors: { culm: [0x7c9a62, 0x6e875a, 0x8aa86c, 0x9db47a], leaf: [0x6a9a44, 0x55803a, 0x86b050, 0xa2c45e] }, tags: ['plant', 'tall', 'outdoor'] }, (o, r) => {
  const n = o.count ?? 5, H = o.height ?? 11, CC = [0x7c9a62, 0x6e875a, 0x8aa86c, 0x9db47a], LC = [0x6a9a44, 0x55803a, 0x86b050, 0xa2c45e], g = new THREE.Group(), cm = once('culmMat', () => setWind(new THREE.MeshStandardMaterial({ map: culmTex(), roughness: 0.55 }), 0.25, 2, 14)), lm = once('sprayMat', () => setWind(bothSides(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 })), 0.25, 2, 14));
  const cs = crowd(culmGeo(), cm, n, () => paint(pick(r, CC))), L = [[], []]; for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), d = i ? 0.5 + r() * 1.1 : 0, h = H * (0.72 + r() * 0.35), w = 0.1 + r() * 0.05, tx = (r() - 0.5) * 0.09, tz = (r() - 0.5) * 0.09, M = place(cos(a) * d, 0, sin(a) * d, tx, r() * TAU, tz, 1); cs.setMatrixAt(i, M.clone().multiply(place(0, 0, 0, 0, 0, 0, w, h, w)));
    const m = Math.round(h * 2.6); for (let j = 0; j < m; j++) { const t = 0.4 + 0.6 * j / m, y = Math.round(t * 12.6) / 12.6 * h * 0.985, s = 0.9 + 0.6 * sin(PI * (t - 0.32) / 0.75) + r() * 0.3; L[j % 2].push([M.clone().multiply(place(0, y, 0, 0, j * 2.4 + r(), 0.25 + r() * 0.5, s)), paint(pick(r, LC))]); } }
  g.add(cs); L.forEach((l, k) => { const im = crowd(sprayGeo(k), lm, l.length, (i) => l[i][1]); l.forEach(([m], i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); g.add(im); }); cs.computeBoundingSphere(); return { g: holder(g), react: () => shiver(g, 0.02) }; });

// ---------------------------------------------------------------- in pots
const palmGeo = () => once('palm', () => { const r = rngOf(88), S = new Strips(), K = [];
  for (let c = 0; c < 5; c++) { const ca = c * 1.26 + r(), cd = 0.05 + r() * 0.1, H = 0.75 + r() * 0.75, bx = cos(ca) * cd, bz = sin(ca) * cd, tx = bx * (2 + r()), tz = bz * (2 + r()); K.push([new THREE.CylinderGeometry(0.02, 0.028, H, 6), place((bx + tx) / 2, H / 2, (bz + tz) / 2)]);
    for (let f = 0; f < 6; f++) { const a = f * 1.05 + r() * 0.6 + c, L = 0.6 + r() * 0.35, up = 0.9 + r() * 0.5, ux = cos(a), uz = sin(a), at = (t) => [tx + ux * L * t * 0.95, H + up * L * t - 1.25 * L * t * t, tz + uz * L * t * 0.95]; S.strip([0, 0.33, 0.66, 1].map(at), 0.007, [-uz, 0, ux], 0x5c7a40, 0x7ea852);
      for (let k = 1; k < 13; k++) { const t = k / 12, p = at(t), l = 0.34 * sin(PI * (0.18 + 0.78 * t)) + 0.05; for (const s of [-1, 1]) { const dx = ux * 0.55 - uz * s, dz = uz * 0.55 + ux * s; S.strip([p, [p[0] + dx * l * 0.5, p[1] + l * 0.12, p[2] + dz * l * 0.5], [p[0] + dx * l, p[1] - l * 0.28, p[2] + dz * l]], q => 0.026 * sin(PI * (0.12 + 0.85 * q)), [ux, 0, uz], 0x4b8638, (k + c) % 3 ? 0x6fae4c : 0x86bf5e, 0.5); } } } }
  return { leaves: S.geo(), canes: bake(K) }; });
export const makePotPalm = model('potPalm', { colors: { pot: 0x2e3a48, leaf: [0x6fae4c, 0x4b8638, 0x86bf5e] }, tags: ['plant', 'room'] }, () => { const T = palmGeo(), p = holder(mesh(T.canes, mat(0x7a8a4a, { r: 0.6 })), mesh(T.leaves, strips([0.03, 2], 0.6))); p.position.y = 0.48;
  return { g: holder(mesh(lathe([[0, 0], [0.2, 0], [0.27, 0.2], [0.33, 0.5], [0.36, 0.53], [0.34, 0.56], [0.3, 0.52], [0, 0.5]], 28), mat(0x2e3a48, { r: 0.3 })), mesh(lathe([[0, 0.51], [0.31, 0.505]], 16), mat(0x3a2a20, { r: 1 }), 0, 0, 0, false), p), react: () => shiver(p, 0.06) }; });
// a street trough: a cast box with a lip and feet, small box leaves heaped in it, flowers standing out of them
export const makePlanter = model('planter', { colors: { trough: 0xc4bdb0, flower: [0xf08aac, 0xfff4f4], leaf: [0x4a7a3e, 0x3e6a36, 0x5a8a46] }, tags: ['plant', 'street', 'outdoor'] }, (o, r) => {
  const W = 1.5, D = 0.6, k = new Kit(9), C = 0xc4bdb0, bx = (w, h, d, b, x, y, z, c = C) => k.add(rboxLite(w, h, d, b), c, PAINT, x, y, z); bx(W - 0.06, 0.4, D - 0.06, 0.04, 0, 0.27, 0); bx(W + 0.02, 0.1, D + 0.02, 0.03, 0, 0.47, 0); for (const s of [-1, 1]) { bx(W - 0.14, 0.05, 0.02, 0.008, 0, 0.33, s * (D / 2 - 0.025)); bx(0.2, 0.1, D - 0.1, 0.02, s * 0.48, 0.05, 0); } bx(W - 0.12, 0.04, D - 0.12, 0.01, 0, 0.51, 0, 0x4a3a2e);
  const g = holder(craft(k.geo(0.25, 0.4))), lm = leafMat([0x4a7a3e, 0x3e6a36, 0x5a8a46], 'small', { seed: 7, wind: [0.03, 1.2] }), S = new Strips(), n = 14, hd = crowd(petals(6, 0.105, 0.04, 0.3), petalMat(), n, (i) => paint(i % 2 ? 0xf08aac : 0xfff4f4)), ey = crowd(heartGeo(), heartMat(), n);
  for (let i = 0; i < 3; i++) { const l = mesh(bushGeo(80 + i, { W: 0.7, H: 0.9 }).leaves, lm, (i - 1) * 0.46, 0.42, (r() - 0.5) * 0.06); l.rotation.y = r() * TAU; l.scale.set(0.52, 0.42 + r() * 0.1, 0.4); g.add(l); }
  for (let i = 0; i < n; i++) { const x = (r() - 0.5) * (W - 0.2), z = (r() - 0.5) * (D + 0.05), h = 0.84 + r() * 0.24, m = place(x, h, z, (r() - 0.5) * 0.8, 0, (r() - 0.5) * 0.8); S.strip([[x, h - 0.36, z], [x, h, z]], 0.01, [1, 0, 0.4], 0x4d7f36, 0x86bb55); hd.setMatrixAt(i, m); ey.setMatrixAt(i, m.clone().multiply(place(0, 0.02, 0, 0, 0, 0, 0.03))); }
  g.add(hd, ey, mesh(S.geo(), strips([0.03, 1.2]))); return { g, react: () => { for (const c of g.children.slice(1)) shiver(c, 0.02); } }; });
