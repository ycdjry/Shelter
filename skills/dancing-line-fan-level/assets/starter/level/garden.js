// The second place. Early morning, the sun still low on the left: long shadows lie across a mown way that runs, bright,
// between beds of flowers, over a brook, to a gate in blossom. Bright: the way and the gate. Quiet: the wood on both
// sides. One accent: the flowers a tap opens.
// Level where the line runs, rising into wooded hills away from it: a place needs an edge, and something beyond the edge.
import * as THREE from 'three';
import { ranges } from '../engine/skies.js';
import { rng, tween, clamp, smooth, lerp, glow, glowTex, Kit, WOOD, rod, craft, Strips, strips, tileTex, mat, mesh } from 'models/core.js';
import * as M from 'models/plants.js';
import { makeBoulder } from 'models/rocks.js';
import { makeSwing, makeBench } from 'models/play.js';
import { makePicketFence } from 'models/shrine.js';
import { P, posAt, beatNear } from '../engine/path.js';
import { dapple } from '../engine/look.js';
import { groundMat, PAINT } from '../engine/ground.js';
import { way } from '../engine/way.js';

const PI = Math.PI, TAU = PI * 2, HOP = posAt(49.9), GATE = posAt(67.7), B0 = 24, B1 = 86;
// The way's middle: the route without its corners. Beds, fence and trees follow it, never the corners. mid(b): a point on it
// and its direction; bank(b, r): r metres to its right
const LINE = []; for (let b = B0; b <= B1; b += 0.5) { let x = 0, z = 0; for (let i = -8; i <= 8; i++) { const p = posAt(Math.min(b, 76) + i * 0.5); x += p.x / 17; z += p.z / 17; } if (b > 76) z += (b - 76) * 7.2; LINE.push([x, z]); }
const mid = (b) => { const t = clamp((b - B0) * 2, 0, LINE.length - 1.001), i = Math.floor(t), k = t - i, p = LINE[i], q = LINE[i + 1], u = LINE[Math.max(0, i - 4)], v = LINE[Math.min(LINE.length - 1, i + 5)], l = Math.hypot(v[0] - u[0], v[1] - u[1]); return { x: lerp(p[0], q[0], k), z: lerp(p[1], q[1], k), dx: (v[0] - u[0]) / l, dz: (v[1] - u[1]) / l }; };
const bank = (b, r) => { const m = mid(b); return { x: m.x - m.dz * r, z: m.z + m.dx * r, ry: Math.atan2(m.dx, m.dz) }; };
const off = (x, z) => { let d = 1e9; for (const p of LINE) d = Math.min(d, (p[0] - x) ** 2 + (p[1] - z) ** 2); return Math.sqrt(d); };
const wave = (x, z, k, s) => 0.5 + 0.25 * Math.sin(x * k + s + Math.sin(z * k * 0.7 + s) * 1.7) + 0.25 * Math.sin(z * k * 1.23 - s * 2 + Math.sin(x * k * 0.6) * 1.9);
// the brook crosses under the jump
const bed = (x) => HOP.z + 1.6 * Math.sin((x - HOP.x) * 0.13) - (x - HOP.x) * 0.12, wet = (x, z) => Math.abs(z - bed(x));
export const land = (x, z) => { const far = clamp((off(x, z) - 17) / 34); return far * far * (3 + 7 * wave(x, z, 0.09, 1.3)) - 0.95 * (1 - smooth((wet(x, z) - 0.9) / 1.5)) * (1 - 0.7 * far); };

// Grass in three colours, never one: deep green in the hollows, sun-yellow on the rises, cool clover in between; and the
// mown way, the brightest. The ground and the blades standing on it take the same colour
const DEEP = new THREE.Color(0x3f7440), SUN = new THREE.Color(0x94a648), CLOVER = new THREE.Color(0x47836a), MOWN = new THREE.Color(0x9cc05c), MUD = new THREE.Color(0x9c8a62), WOODS = new THREE.Color(0x3c6a48);
const mown = (x, z) => 1 - smooth((off(x, z) + 2.4 * (wave(x, z, 0.5, 2) - 0.5) - 4.6) / 1.6);
const tone = (x, z, c) => c.copy(DEEP).lerp(CLOVER, smooth((wave(x, z, 0.17, 4) - 0.5) * 5)).lerp(SUN, smooth((wave(x, z, 0.12, 0.6) - 0.52) * 5)).lerp(WOODS, clamp((off(x, z) - 15) / 12) * 0.8).lerp(MOWN, 0.85 * mown(x, z));

// Plain ones for the many. A flower of a drift: a few cards a head, a tenth of the model's triangles; the full models are
// kept for the beds that open.
const HUE = { daisy: [0xffffff, 0xfff4d2], cosmos: [0xf07cb2, 0xffc4dc], bell: [0x6a5fe0, 0xa99bff], rose: [0xf0709c, 0xffd0dc] };
function sprig(kind, seed) {
  const r = rng(seed * 31 + kind.length), S = new Strips(), n = kind === 'bell' ? 5 : 7, tall = kind === 'bell' ? 0.95 : 0.55, [c0, c1] = HUE[kind];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r(), q = 0.1 + 0.24 * Math.sqrt(i / n) + r() * 0.05, h = tall * (0.72 + r() * 0.4), x = Math.cos(a) * q, z = Math.sin(a) * q, X = x * 1.7, Z = z * 1.7, sd = [-Math.sin(a), 0, Math.cos(a)];
    S.strip([[x, 0, z], [X, h, Z]], 0.012, sd, 0x3f7434, 0x7fb552); S.strip([[x, 0, z], [x * 2.2, h * 0.45, z * 2.2], [x * 3.4, h * 0.5, z * 3.4]], t => 0.035 * (1 - t * 0.8), sd, 0x3f7434, 0x86bb55);
    if (kind === 'bell') for (let j = 0; j < 11; j++) { const t = j / 10, y = h * (0.38 + 0.66 * t), b = j * 2.4 + i, R = 0.1 * (1 - 0.72 * t), u = Math.cos(b), v = Math.sin(b), cx = x + (X - x) * y / h, cz = z + (Z - z) * y / h; for (const e of [-1, 1]) S.strip([[cx, y, cz], [cx + u * R * 0.8, y + 0.02 + e * 0.012, cz + v * R * 0.8], [cx + u * R * 1.25, y - 0.012 + e * 0.03, cz + v * R * 1.25]], k => 0.014 + 0.046 * k * (1 - 0.5 * t), [-v, e * 0.8, u], c0, t < 0.8 ? c1 : 0x8fae7a, 0.6); }
    else { const R = kind === 'daisy' ? 0.125 : 0.15, m = kind === 'daisy' ? 9 : 7, tip = 0.25 + r() * 0.3; for (let j = 0; j < m; j++) { const b = j / m * TAU, u = Math.cos(b), v = Math.sin(b), rise = -(u * Math.cos(a) + v * Math.sin(a)) * tip; S.strip([[X + u * 0.02, h, Z + v * 0.02], [X + u * R * 0.7, h + 0.02 + rise * R * 0.7, Z + v * R * 0.7], [X + u * R, h + 0.012 + rise * R, Z + v * R]], k => R * (k < 0.6 ? 0.12 + 0.42 * k : 0.3 - 0.1 * k), [-v, 0, u], c1, kind === 'daisy' ? c0 : (i % 3 ? c0 : c1), 0.85); }
      S.add(new THREE.ConeGeometry(0.042, 0.035, 6, 1, true), 0xf2b630, new THREE.Matrix4().makeTranslation(X, h + 0.02, Z)); }
  }
  const o = mesh(S.geo(), strips([0.05, 1.2]), 0, 0, 0, false), g = new THREE.Group(); g.add(o); g.name = 'drift'; return g;
}
// the gate: a white arch, grown over with blossom, open to the light behind it
function gate() {
  const g = new THREE.Group(), k = new Kit(5), W = 3.6, H = 3.2, n = 14, at = (i, q) => { const a = PI * i / n; return [Math.cos(a) * W, H + Math.sin(a) * W * 0.86, q]; };
  for (const q of [-0.55, 0.55]) { for (const s of [-1, 1]) rod(k, [s * W, 0, q], [s * W, H, q], 0.13, 0xf4efe4, WOOD); for (let i = 0; i < n; i++) rod(k, at(i, q), at(i + 1, q), 0.11, 0xf4efe4, WOOD); }
  for (const s of [-1, 1]) for (let y = 0.5; y < H; y += 0.62) rod(k, [s * W, y, -0.55], [s * W, y, 0.55], 0.06, 0xf4efe4, WOOD); for (let i = 0; i <= n; i++) rod(k, at(i, -0.55), at(i, 0.55), 0.06, 0xf4efe4, WOOD);
  g.add(craft(k.geo(0.2, 1))); g.name = 'gate'; return g;
}
// flat garden stones, their edges nearly meeting: the doorstep of the garden. One polygon each, cut from a jittered grid
function flags(r, keep, big) {
  const L = [], S = 2.5, J = new Map(), node = (i, j) => { const k = i + ',' + j; if (!J.has(k)) J.set(k, [(i + 0.5 * (j % 2) + (r() - 0.5) * 0.62) * S, (j + (r() - 0.5) * 0.62) * S]); return J.get(k); }, one = (Q) => {
    const cx = Q.reduce((a, p) => a + p[0], 0) / Q.length, cz = Q.reduce((a, p) => a + p[1], 0) / Q.length, s = new THREE.Shape(), V = Q.map(([x, z]) => { const l = Math.hypot(x - cx, z - cz), k = 1 - 0.13 / l; return new THREE.Vector2(cx + (x - cx) * k, -(cz + (z - cz) * k)); });
    V.forEach((v, i) => { const a = V[(i + V.length - 1) % V.length], b = V[(i + 1) % V.length], p = v.clone().lerp(a, 0.16), q = v.clone().lerp(b, 0.16); i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y); s.quadraticCurveTo(v.x, v.y, q.x, q.y); }); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 3 }).rotateX(-PI / 2).translate(0, -0.19, 0), t = 0.58 + r() * 0.15, w = r() * 0.05, C = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < C.length; i += 3) { C[i] = t * (0.8 + w); C[i + 1] = t * 0.78; C[i + 2] = t * (0.72 - w); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); L.push(g); };
  for (let i = -9; i < 9; i++) for (let j = -9; j < 9; j++) { const Q = [node(i, j), node(i + 1, j), node(i + 1, j + 1), node(i, j + 1)], cx = (Q[0][0] + Q[2][0]) / 2, cz = (Q[0][1] + Q[2][1]) / 2; if (keep(cx, cz)) one(Q); }
  one(big); const m = mat(0xffffff, { vc: 1, r: 0.92, unique: true }); m.defines = { ...m.defines, LOOK_GROUND: '' }; return L.map(g => mesh(g, m));
}

export function* garden(W) {
  ranges(W, GATE.x, GATE.z, 0, 32);
  const r = rng(23), x0 = 100, z0 = 72, w = 230, d = 270, free = (x, z, q) => W.gap(x, z) > q && wet(x, z) > 2.4, c = new THREE.Color();
  // ---- the ground: one sheet, bent to the land. Its broad colours are worked out here (tone), the fine ones in its shader
  const G = new THREE.PlaneGeometry(w, d, 115, 135).rotateX(-PI / 2).translate(x0 + w / 2, 0, z0 + d / 2), p = G.attributes.position, C = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, land(x, z) - 0.02); tone(x, z, c).lerp(MUD, 0.85 * (1 - smooth((wet(x, z) - 0.9) / 1.6))).toArray(C, i * 3); }
  G.setAttribute('color', new THREE.BufferAttribute(C, 3)); G.computeVertexNormals(); const ground = mesh(G, groundMat(`vec3 c0 = c; ${PAINT.grass} vec3 lawn = c; c = c0; ${PAINT.hill} c = mix(lawn, c, smoothstep(0.6, 2.2, vGp.y));`, { name: 'lawn and hill' }), 0, 0, 0, false); ground.name = 'ground'; W.add(ground);
  // (one more sheet under it, far wider: while the front comes in, an upright screen sees past the first one's edge)
  const beyond = mesh(new THREE.PlaneGeometry(520, 520).rotateX(-PI / 2), groundMat(PAINT.grass, { colour: 0x6f9a48 }), 0, 0, 0, false); beyond.name = 'ground beyond'; W.add(beyond, x0 + w / 2, z0 + d / 2, { y: -1.6 });
  way(W, 30.8, 76, { kind: 'earth', bed: false, y: 0.09 }); yield;      // (a trodden path in the mown one: bright on green, seen a long way ahead)
  // the brook: a ribbon of water with light running down it, dark under its banks
  const wv = tileTex(256, 256, (g) => { const l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, '#2f6f78'); l.addColorStop(0.3, '#6fb7bd'); l.addColorStop(0.55, '#a5d8d2'); l.addColorStop(1, '#2f6f78'); g.fillStyle = l; g.fillRect(0, 0, 256, 256); const q = rng(3); for (let i = 0; i < 70; i++) { const y = q() * 256, L = 24 + q() * 80, x = q() * 256; g.strokeStyle = q() < 0.55 ? 'rgba(255,250,228,.5)' : 'rgba(28,84,98,.28)'; g.lineWidth = 0.8 + q() * 2; for (const X of [x, x - 256]) { g.beginPath(); g.moveTo(X, y); g.quadraticCurveTo(X + L / 2, y + (q() - 0.5) * 9, X + L, y); g.stroke(); } } });
  const N = 150, V = [], U = [], I = []; for (let i = 0; i <= N; i++) { const x = HOP.x - 75 + i * 150 / N; for (const s of [-1, 1]) { V.push(x, -0.42, bed(x) + s * 2.3); U.push(x / 7, 0.5 + s * 0.48); } if (i < N) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); wg.setIndex(I); wg.computeVertexNormals(); const wm = mat(0xffffff, { map: wv, r: 0.12, unique: true }); wm.defines = { ...wm.defines, LOOK_GROUND: '' }; const water = mesh(wg, wm, 0, 0, 0, false); water.name = 'brook'; W.add(water); W.each((b, dt, t) => { wv.offset.x = -(t * 0.11) % 1; }); yield;
  for (let i = 0; i < 9; i++) { const X = HOP.x + [-19, -12.5, -11, -5, 5.5, 7, 13, 14.5, 22][i], s = i % 2 ? 1 : -1, z = bed(X) + s * 1.9; if (W.gap(X, z) > 1.3) W.add(makeBoulder({ size: 0.5 + r() * 0.6, lies: 'moss', seed: 1 + i % 4 }), X, z, { y: land(X, z) - 0.1, solid: true }); }
  W.many(M.makeReeds({ seed: 2 }), [-21, -20, -18.4, -9, -8.2, 9, 9.8, 10.8, 18, 19, 20.5].map((q, i) => { const X = HOP.x + q, z = bed(X) + (i % 3 ? -2.1 : 2.1); return [X, land(X, z), z, q, 1 + r() * 0.35]; })); for (const [q, k] of [[-14, 1], [9, 2], [17, 3]]) W.add(M.makeLotus({ seed: k, scale: 0.8 }), HOP.x + q, bed(HOP.x + q), { y: -0.4 }); yield;

  // ---- the doorstep: where the floor of the room ended, stones; the sign is cut into the largest
  const D = posAt(33.3), S0 = W.side(32, 8.5, 1.6), sx = S0.x - D.x, sz = S0.z - D.z, slab = [[-1.5, -3], [0.9, -3.2], [1.7, -1.4], [1.6, 2.2], [0.4, 3.3], [-1.3, 2.9], [-1.9, 0.6]].map(([x, z]) => [sx + x * 1.12, sz + z * 1.34]);
  for (const o of flags(r, (x, z) => Math.hypot(x * 0.8, z * 0.62) < 5.6 + 2.4 * wave(x, z, 0.9, 1) && !(Math.abs(x - sx) < 3.1 && Math.abs(z - sz) < 5.4), slab)) { o.name = 'flagstone'; W.add(o, D.x, D.z, { y: 0.02 }); } yield;
  const mark = W.side(36, 9.5, -2.7), stony = (x, z) => Math.hypot((x - D.x) * 0.8, (z - D.z) * 0.62) < 8.2;
  // one more of these stones by itself in the grass: the crown's outline is drawn on it (chart.json crowns[].mark, up)
  for (const o of flags(rng(5), () => false, [[-1.5, -1.3], [0.2, -1.9], [1.7, -1.1], [1.9, 0.5], [0.8, 1.8], [-1.0, 1.6], [-1.9, 0.3]])) { o.name = 'flagstone'; W.add(o, mark.x, mark.z, { y: 0.04 }); }

  // ---- the lawn: patches of real blades set out again and again. Long at the sides, short and thin on the mown way, none
  // in the wood, where the crowns hide it
  const S = 3.5, KIND = [[1, 19, 1.75], [2, 19, 1.75], [3, 15, 0.75]], at = KIND.map(() => []);
  for (let x = x0 + 8; x < x0 + w; x += S) for (let z = z0 + 8; z < z0 + d; z += S) { const q = off(x, z), b = beatNear(x, z); if (q > 21 || wet(x, z) < 3.4 || b < 30 || stony(x, z) || Math.hypot(x - mark.x, z - mark.z) < 3 || z > GATE.z + 22) continue; at[mown(x, z) > 0.5 ? 2 : Math.floor(r() * 2)].push([x, z]); }
  KIND.forEach(([seed, thick, tall], i) => {
    const src = M.makeLawn({ seed, width: 2.5, depth: 2.5, density: W.low ? thick * 0.5 : thick }).children[0], im = new THREE.InstancedMesh(src.geometry, src.material, at[i].length), m = new THREE.Matrix4(), t = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), k = new THREE.Vector3(1.5, tall, 1.5);
    at[i].forEach(([x, z], j) => { im.setMatrixAt(j, m.compose(t.set(x, land(x, z), z), q.setFromAxisAngle(up, Math.floor(r() * 4) * PI / 2), k)); im.setColorAt(j, tone(x, z, c).multiplyScalar(i === 2 ? 3.4 : 2.6)); }); im.name = 'lawn'; im.userData.reach = 34; im.receiveShadow = true; im.computeBoundingSphere(); W.add(im);
  }); yield;

  // ---- what answers each tap: one bed of one colour just past the corner; all of it opens, the nearest first
  const corners = P.slice(1, -1).map((q, i) => [q, P[i].dir]).filter(([q]) => q.beat > 32);
  corners.forEach(([q, dir], i) => {
    const kind = q.beat < 49 ? ['bell', 'daisy'][i % 2] : ['cosmos', 'daisy', 'bell'][i % 3], L = [], ax = dir === 'A';
    for (let j = 0; j < 8; j++) { const a = j * 2.4, R = 0.54 * Math.sqrt(j), f = 2.9 + Math.sin(a) * R, s = Math.cos(a) * R * 1.5, x = q.x + (ax ? f : s), z = q.z + (ax ? s : f); if (W.gap(x, z) < 1.15 || Math.hypot(x - mark.x, z - mark.z) < 2.3) continue; const o = M.makeFlowers({ kind, seed: 1 + j % 9, count: kind === 'bell' ? 4 : 5, scale: (kind === 'bell' ? 1.15 : 1.35) + (f - 1.6) * 0.14 }); W.add(o, x, z, { y: land(x, z), ry: a }); if (j % 4) o.traverse(m => { m.castShadow = false; }); o.userData.reach = 36; L.push([o, f]); }
    W.onTap(q.beat, () => { for (const [o, f] of L) tween(0.01, () => o.userData.react('tap', 1), Math.max(0, f - 1.6) * 0.09); });
  }); yield;

  // ---- drifts: few, large, each of one colour, low by the way and higher behind. [kind, beat, right, how long, how wide]
  const DRIFT = [['bell', 35.5, -8.6, 9, 2.6], ['daisy', 38.5, 9, 9, 2.4], ['bell', 43, 9.4, 8, 2.2], ['daisy', 44.5, -9, 10, 2.8], ['cosmos', 52.6, 8.8, 9, 2.6], ['daisy', 55, -8.6, 8, 2.4], ['bell', 58.5, 9, 10, 2.8], ['cosmos', 62, -8.8, 10, 2.8], ['daisy', 66, 8.6, 11, 2.4], ['bell', 67.5, -8.4, 9, 2.4]];
  const beds = {}; for (const [kind, b, s, len, wide] of DRIFT) { const n = Math.round(len * wide * 1.65), m = bank(b, s), ax = Math.sin(m.ry), az = Math.cos(m.ry);
    for (let i = 0; i < n; i++) { const a = i * 2.39996, R = Math.sqrt((i + 0.5) / n), u = Math.cos(a) * R * len / 2 + (r() - 0.5) * 0.5, v = Math.sin(a) * R * wide / 2 + (r() - 0.5) * 0.4 + 0.7 * Math.sin(u * 0.7), x = m.x + ax * u + az * v, z = m.z + az * u - ax * v; if (free(x, z, 1.7) && Math.hypot(x - mark.x, z - mark.z) > 2.6) (beds[kind + i % 3] || (beds[kind + i % 3] = [])).push([x, land(x, z), z, r() * 6.3, (kind === 'bell' ? 1 : 1.15) + 0.07 * Math.min(8, W.gap(x, z)) + r() * 0.2]); } }
  for (const k in beds) W.many(sprig(k.slice(0, -1), 1 + +k.slice(-1)), beds[k]); yield;

  // ---- one side: a white fence beside the way, which draws the eye to the gate. The other: the wood comes close
  const rail = [], FL = 5; for (let b = 34.4; b < 69.2;) { const a = bank(b, 12.4); let e = b; while (e < 75 && Math.hypot(bank(e, 12.4).x - a.x, bank(e, 12.4).z - a.z) < FL) e += 0.04; const q = bank(e, 12.4), x = (a.x + q.x) / 2, z = (a.z + q.z) / 2; if (W.gap(x, z) > 3 && wet(x, z) > 3.4) rail.push([x, land(x, z), z, Math.atan2(q.x - a.x, q.z - a.z) + PI / 2, 1]); b = e; }
  W.many(makePicketFence({ length: FL, scale: 1 }), rail);
  // tall trees near by, cut off by the picture's edge, their shadows across the way. [beat, right, seed, height]
  const big = [[33.5, -14, 1, 8.8], [37, 15.6, 2, 8.6], [39.4, -13.6, 3, 9], [43.4, -18, 4, 8.4], [45.6, 16, 5, 9], [52.4, -14.6, 1, 9], [55.4, 15.6, 2, 8.6], [58.4, -14.2, 3, 9], [61.6, 16.4, 4, 8.8], [64, -13.8, 5, 9]];
  for (const [b, s, seed, H] of big) W.group([[dapple(M.makeTree({ seed, height: H, style: 'wild' })), 0, 0, 0, [1.3, 1.3]]], 0, 0, 0, { spot: bank(b, s), room: 3, reach: 4, y: land }); yield;
  const near = (list, b, s, ry) => W.group(list, 0, 0, 0, { spot: bank(b, s), ry: bank(b, s).ry + ry, room: 1.2, reach: 5, y: land });
  near([[makeBench({ seed: 1 }), 0, 0]], 40.8, 10.4, -PI / 2); near([[makeSwing({ seed: 2, scale: 1.15 }), 0, 0]], 42.6, -12, PI / 2);
  const swing = W.root.children.filter(o => o.name === 'swing').pop(); if (swing) W.at(beatNear(swing.position.x, swing.position.z), () => swing.userData.react('tap', 1));
  near([[M.makeAzalea({ seed: 2 }), 0, 0]], 48, 9.6, 0); near([[M.makeAzalea({ seed: 1 }), 0, 0], [M.makeAzalea({ seed: 3, scale: 0.7 }), 2.8, 0.8]], 41.4, -8.8, 0); near([[M.makeAzalea({ seed: 3 }), 0, 0]], 60, -8, 1); yield;

  // ---- the gate at the end, light behind it, hedges closing the garden on both sides
  const go = gate(); W.add(go, GATE.x, GATE.z, { y: 0 }); const bl = [[], []];
  for (let i = 0; i < 96; i++) { const t = i / 95 * 2 - 1, u = Math.abs(t), a = PI / 2 * (1 - Math.min(1, u / 0.6)), low = clamp((u - 0.6) / 0.4); if (r() < low * 0.35) continue; bl[i % 2].push([GATE.x + Math.sign(t) * Math.cos(a) * 3.6 + (r() - 0.5) * 0.4, low > 0 ? 3 * (1 - low) : 2.95 + Math.sin(a) * 3.1, GATE.z + (r() - 0.5) * 1.3, r() * 6, 0.9 + r() * 0.6]); }
  bl.forEach((l, i) => W.many(sprig('rose', 5 + i), l, { shadow: false }));
  const hedge = []; for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const x = GATE.x + s * (5.4 + i * 2.3); hedge.push([x, land(x, GATE.z), GATE.z + (r() - 0.5) * 0.8, r() * 6, 1.6 + r() * 0.3]); } W.many(M.makeBush({ seed: 2 }), hedge);
  for (const s of [-1, 1]) { const x = GATE.x + s * 9, z = GATE.z + 7; W.add(M.makeCherry({ seed: 2 + s, height: 8.4 }), x, z, { y: land(x, z) }); }
  const shine = glow(0xffe6b0, 22, 0.35); shine.position.set(GATE.x, 5, GATE.z + 9); const sh = new THREE.Group(); sh.add(shine); W.add(sh); const spill = mesh(new THREE.PlaneGeometry(16, 34).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: glowTex(), color: 0xffdf9c, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), GATE.x, 0.1, GATE.z - 1, false); spill.name = 'gate light'; W.add(spill, GATE.x, GATE.z - 1, { y: 0.1 }); yield;

  // ---- the wood: plainer the farther off, crown against crown, up the hills and round the end; bushes along its foot
  const wood = [[1, 1], [2, 1], [3, 2], [4, 2], [5, 2], [6, 2]].map(([seed, far]) => [M.makeTree({ seed, height: 8.4, style: 'wild', far }), []]), foot = [];
  for (let x = x0 + 4; x < x0 + w; x += 6.4) for (let z = z0 + 6; z < z0 + d; z += 6.4) { const X = x + (r() - 0.5) * 5, Z = z + (r() - 0.5) * 5, q = off(X, Z), h = land(X, Z), k = 1.1 + r() * 0.45; if (q < 19 || q > 40 || wet(X, Z) < 4.5 || (Math.abs(X - GATE.x) < 15 && Z > GATE.z && Z < GATE.z + 26) || !W.clear(X, Z, { hw: 2.6, H: 8.4 * k, y: h })) continue; wood[(q < 23 || Math.hypot(X - GATE.x, Z - GATE.z) < 27 ? 0 : q < 30 ? 2 : 4) + Math.floor(r() * 2)][1].push([X, h - 0.1, Z, r() * 6.3, k]); }
  for (let b = 33; b < 70; b += 0.62) for (const s of [-1, 1]) { const q = bank(b, s * (s < 0 ? 13 + r() * 5 : 14.2 + r() * 4)); if (r() < 0.17 && free(q.x, q.z, 5)) foot.push([q.x, land(q.x, q.z), q.z, r() * 6.3, 0.9 + r() * 0.7]); }
  for (const [o, list] of wood) W.many(o, list, { shadow: false }); W.many(M.makeBush({ seed: 1 }), foot, { shadow: false });
}
