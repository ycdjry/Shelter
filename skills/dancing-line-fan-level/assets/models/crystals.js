// Crystals and ice.
// A druse is grown, not planted: every crystal leans out from one root, a tall one, great ones round it, ever smaller toward
// the foot, each with uneven faces and its own point. The light is held in the root and along the edges.
import * as THREE from 'three';
import { once, model, mesh, paint, tween, rngOf, V3, Strips, rbox } from './core.js';
import { crackGeo, rockFinish } from './rocks.js';

// colour: r how far along the crystal (0 root, 1 point), g how far from the face's edge (0-1), b which hue (0-3) and that face's shade
function crystalInto(A, root, dir, L, R, r) {
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion().setFromUnitVectors(up, dir), n = 6, a0 = r() * 6.28, hue = Math.floor(r() * 4), v = new THREE.Vector3(), tp = Math.min(0.45, R * (1.9 + r() * 1.1) / L), an = [], rd = [];
  for (let i = 0; i < n; i++) { an.push(a0 + (i + (r() - 0.5) * 0.42) / n * 6.2832); rd.push(R * (0.86 + r() * 0.26)); }
  const at = (x, y, z) => { v.set(x, y, z).applyQuaternion(q).add(root); return [v.x, v.y, v.z]; }, yt = an.map(() => L * (1 - tp) * (0.94 + r() * 0.1)), apex = [(r() - 0.5) * R * 0.5, L, (r() - 0.5) * R * 0.5];
  let sh = 0; const put = (p, e) => { A.p.push(...at(...p)); A.c.push(Math.min(1, Math.max(0, p[1] / L)), e, (hue + 0.08 + 0.84 * sh) / 4); }, tri = (a, b, c) => { put(...a); put(...b); put(...c); }, mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, P = (k, y, s) => [Math.cos(an[k]) * rd[k] * s, y, Math.sin(an[k]) * rd[k] * s], a = P(j, 0, 1), b = P(i, 0, 1), c = P(i, yt[i], 0.84), d = P(j, yt[j], 0.84);
    sh = r(); const w = Math.hypot(a[0] - b[0], a[2] - b[2]), k = Math.min(0.45, w * 0.5 / L), lo = mix(mix(a, b, 0.5), mix(c, d, 0.5), k), hi = mix(mix(c, d, 0.5), mix(a, b, 0.5), k);
    tri([a, 0], [b, 0], [lo, 1]); tri([b, 0], [c, 0], [hi, 1]); tri([b, 0], [hi, 1], [lo, 1]); tri([c, 0], [d, 0], [hi, 1]); tri([d, 0], [a, 0], [lo, 1]); tri([d, 0], [lo, 1], [hi, 1]); sh = r();
    const m = c.map((x, t) => (x + d[t] + apex[t]) / 3); tri([d, 0], [c, 0], [m, 1]); tri([c, 0], [apex, 0], [m, 1]); tri([apex, 0], [d, 0], [m, 1]); }
}
const druseGeo = (seed, rows) => once(['druse', seed, rows], () => { const r = rngOf(seed * 131 + 17), A = { p: [], c: [] }, d = V3(), o = V3();
  for (const [n, L0, L1, R0, lean, out] of rows) { const a0 = r() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + (i + (r() - 0.5) * 0.5) / n * 6.2832, t = lean * (0.8 + r() * 0.4); d.set(Math.cos(a) * Math.sin(t), Math.cos(t), Math.sin(a) * Math.sin(t)); o.set(Math.cos(a) * out, -0.04, Math.sin(a) * out); crystalInto(A, o, d, L0 + (L1 - L0) * r(), R0 * (0.85 + r() * 0.35), r); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3)); g.computeVertexNormals(); return g; });
// deep where it leaves the rock, clear in the middle, nearly white at the point; two hues, so that neighbours differ
const KIND = { amethyst: [0x201270, 0x8542ff, 0x1f85ff], ice: [0x0a2a68, 0x3a9cff, 0x74e4ff], green: [0x063a2a, 0x1fae78, 0x7be08a], rose: [0x5a1238, 0xff5a9c, 0xffa06a] };
const crystalMat = (kind) => { const [R, A, B] = KIND[kind].map(c => new THREE.Color(paint(c))), U = { uR: { value: R }, uA: { value: A }, uB: { value: B } }, m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.14, metalness: 0 });
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCr, vCw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCr = color.rgb; vCw = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vCr, vCw; uniform vec3 uR, uA, uB; vec3 crHue() { float q = floor(vCr.b * 4.0) / 3.0; return mix(uA, uB, smoothstep(0.0, 0.7, q)); } float crFace() { return clamp((fract(vCr.b * 4.0) - 0.08) / 0.84, 0.0, 1.0); }`)
      .replace('#include <color_fragment>', `{ float t = clamp(vCr.r, 0.0, 1.0); vec3 h = crHue(); diffuseColor.rgb = mix(mix(uR, h * 0.55, smoothstep(0.0, 0.5, t)), mix(h, vec3(1.0), 0.55), smoothstep(0.45, 1.0, t)) * mix(0.28, 0.8, crFace()); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float t = clamp(vCr.r, 0.0, 1.0), e = max(vCr.g, 0.0), fr = pow(clamp(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.2), pw = max(fwidth(e), 0.001);
        float line = 1.0 - smoothstep(0.0, 0.02 + pw * 1.3, e), soft = exp(-e * 3.4), heart = exp(-(t - 0.26) * (t - 0.26) * 14.0) * smoothstep(0.0, 0.2, t), fc = mix(0.45, 1.3, crFace());
        float veil = smoothstep(0.35, 0.9, sin(vCw.x * 5.1 + vCw.y * 1.7 + vCr.b * 40.0) * sin(vCw.z * 4.3 - vCw.y * 2.3)) * (1.0 - t);      // clouds caught inside
        vec3 h = crHue(); totalEmissiveRadiance += mix(h, uA, 0.45) * heart * 0.8 * fc + h * (0.2 * fc + 0.2 * soft + 0.4 * fr + 0.3 * veil) + mix(h, vec3(1.0), 0.5) * (line * 0.26 + 0.5 * fc * smoothstep(0.55, 1.0, t)); }`); };
  m.customProgramCacheKey = () => 'druse'; return m; };
const ROWS = [[1, 1, 1, 0.115, 0.05, 0], [4, 0.6, 0.8, 0.09, 0.3, 0.07], [7, 0.36, 0.54, 0.066, 0.62, 0.12], [9, 0.18, 0.3, 0.046, 0.9, 0.17], [12, 0.07, 0.15, 0.026, 0.7, 0.29]], SMALL = [[1, 1, 1, 0.13, 0.16, 0], [3, 0.5, 0.75, 0.1, 0.5, 0.09], [6, 0.2, 0.4, 0.06, 0.95, 0.16]];
export const makeCrystals = model('crystals', { colors: { root: Object.values(KIND).map(k => k[0]), body: Object.values(KIND).map(k => k[1]), rock: 0x6a6fc0 }, tags: ['crystal', 'stone', 'outdoor', 'light'] }, (o, r) => {
  const H = o.height ?? 4, kind = o.kind ?? 'amethyst', s = o.seed ?? 1, g = new THREE.Group(), m = once('cryM' + kind, () => crystalMat(kind)), a = mesh(druseGeo(s, H < 2 ? SMALL : ROWS), m); a.scale.setScalar(H); a.position.y = H * 0.02; g.add(a);
  if (o.rock !== false) { const rm = once('cryR' + kind, () => rockFinish(new THREE.MeshStandardMaterial({ color: paint(kind === 'green' ? 0x5a6a60 : kind === 'rose' ? 0x7a5a6a : 0x6a6fc0), vertexColors: true, roughness: 0.85 }), { frost: kind === 'ice' || kind === 'amethyst' ? 0.75 : 0, dust: kind === 'green' ? 0x5f7c3a : 0xb8c4f0, dustK: 0.4, crack: 0x2a2450, size: 2.4 }));
    for (let i = 0; i < 6; i++) { const q = i / 6 * 6.28 + r(), R = H * (0.3 + r() * 0.06), k = H * (0.09 + r() * 0.07), b = mesh(once('boulder' + i, () => crackGeo(71 + i * 5)), rm, Math.cos(q) * R, k * 0.25, Math.sin(q) * R); b.scale.set(k * 1.3, k, k * 1.1); b.rotation.y = r() * 6; g.add(b); } }
  const e = m.clone(); e.onBeforeCompile = m.onBeforeCompile; e.customProgramCacheKey = m.customProgramCacheKey; a.material = e;
  return { g, react() { tween(0.8, k => { const f = Math.exp(-4 * k) * (1 - k); e.emissive.setRGB(0.25 * f, 0.35 * f, 0.5 * f); a.scale.y = H * (1 + 0.05 * Math.sin(k * 18) * f); }); } }; });

// icicles in a row, their roots at { height } (put that above the picture) and their points down; thick ones and thin ones, never
// a comb: lengths differ by five times. { width, count }
export const makeIcicles = model('icicles', { colors: { ice: 0xd4f8ff, glow: 0x58c8ee }, tags: ['snow', 'winter', 'hanging'] }, (o, r) => { const H = o.height ?? 8, W = o.width ?? 5, n = o.count ?? 16, g = new THREE.Group();
  const m = once('icicleM', () => new THREE.MeshStandardMaterial({ color: paint(0xd4f8ff), emissive: paint(0x58c8ee), emissiveIntensity: 0.32, roughness: 0.1, transparent: true, opacity: 0.86 }));
  const G = (k) => once('icicle' + k, () => { const N = 40, P = []; for (let i = 0; i <= N; i++) { const t = 1 - i / N; P.push(new THREE.Vector2(i === 0 ? 0 : 0.5 * Math.pow(1 - t, 0.55) * (1 + (0.05 * Math.sin(t * 31 + k * 1.7) + 0.035 * Math.sin(t * 53 + k * 4)) * Math.min(1, (1 - t) * 5)), -t)); } const q = new THREE.LatheGeometry(P, 9), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + 0.12 * y * y * Math.sin(k * 2.1)); p.setZ(i, p.getZ(i) * (0.8 + 0.1 * Math.sin(y * 9))); } q.computeVertexNormals(); return q; });
  const L = []; for (let i = 0; i < n; i++) { const l = i % 5 === 0 ? H * (0.42 + r() * 0.3) : H * (0.1 + r() * r() * 0.36), w = l * (0.05 + r() * 0.035) + 0.05, q = mesh(G(i % 4), m, ((i + 0.5 + (r() - 0.5) * 0.9) / n - 0.5) * W, H, (r() - 0.5) * 0.7); q.scale.set(w * 2, l, w * 2); q.rotation.y = r() * 6; g.add(q); L.push(q); }
  return { g, react() { L.forEach((q, i) => tween(0.7, k => { q.rotation.z = 0.05 * Math.sin(k * 20 + i) * (1 - k); }, i * 0.015)); } }; });

// a block of clear ice cut from a lake: rounded edges, white cracks and bubbles inside, frost where it was sawn
export const makeIceBlock = model('iceBlock', { colors: { ice: 0x9fdcf2 }, tags: ['snow', 'winter', 'outdoor'] }, (o, r) => { const W = o.width ?? 2.2, H = o.height ?? 1.4, D = o.depth ?? 1.6, s = o.seed ?? 1, g = new THREE.Group();
  const q = rngOf(s * 7), b = mesh(once(['iceb', s % 5, W, H, D], () => { const g = rbox(W, H, D, 0.16).clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - 0.09 * (0.5 + y / H) - 0.05 * Math.sin(x * 2.1 + s) * Math.sin(z * 2.7 + s * 2); p.setXYZ(i, x * k, y * (1 + (y > 0 ? 0.07 * Math.sin(x * 1.9 + s * 3) + 0.05 * Math.sin(z * 2.3 + s) : 0)), z * k); } g.computeVertexNormals(); return g; }),
    once('iceM', () => new THREE.MeshStandardMaterial({ color: paint(0x9fdcf2), roughness: 0.08, transparent: true, opacity: 0.5, emissive: paint(0x9fdcf2), emissiveIntensity: 0.16 })), 0, H / 2, 0);
  const inside = mesh(once(['icecr', s % 5], () => { const S = new Strips(); for (let i = 0; i < 9; i++) { const c = [(q() - 0.5) * 1.2, (q() - 0.5) * 1.2, (q() - 0.5) * 1.2], pts = [c], a = [q() - 0.5, q() - 0.2, q() - 0.5]; for (let j = 0; j < 4; j++) pts.push(pts[j].map((v, k) => Math.max(-0.88, Math.min(0.88, v + a[k] * 0.35 + (q() - 0.5) * 0.25)))); S.strip(pts, (t) => 0.05 * Math.sin(Math.PI * Math.min(1, t + 0.1)), [q() - 0.5, q() - 0.5, q() - 0.5], 0xffffff, 0xffffff); } for (let i = 0; i < 26; i++) { const e = 0.012 + q() * 0.03; S.add(new THREE.IcosahedronGeometry(e, 0), 0xffffff, new THREE.Matrix4().makeTranslation((q() - 0.5) * 1.6, (q() - 0.5) * 1.6, (q() - 0.5) * 1.6)); } return S.geo(); }), once('icecrM', () => new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })), 0, H / 2, 0, false); inside.scale.set(W / 2, H / 2, D / 2); inside.renderOrder = -1; g.add(inside, b);
  return { g, react() { tween(0.45, k => { g.position.y = Math.sin(Math.PI * k) * 0.3; g.rotation.y = Math.sin(Math.PI * k) * 0.12; }); } }; });
