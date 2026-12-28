// The way: at every moment one must see at a glance where it goes, without the guide line. Two things, one on the other:
//   the bed     a smooth road the whole route runs in, bends a cart could take, of what the place is made of (bed: false
//               where the place has one already: a mown lawn, a street)
//   the track   a narrow inlay under the route itself, corner for corner, the brightest thing on the ground, brightest in the
//               next two beats. Its colour and shape follow the line closely; nothing round on it, no dots at the corners
// It lies flat, nothing can touch it, and it never answers a tap: a road that flashes tires the eye (scripts/way.cjs looks).
// One kind for one place, and nothing else in that place may look like it.
//
//   way(W, b0, b1, { kind: 'earth' })       from 1.2 beats before the place begins to 2.4 after it ends, so that two places join
//   kind   stone  flagstones      earth  trodden ground, ragged      boards  planks      rug  a woven runner      light  where there is no ground
//   half   half the track's width (m)    line, tint   its colour, the bed's    glow   light of its own: 0 by day, 0.2 at night
//   edge   a dark colour along both sides, for a pale way on a pale floor      y      height over the ground
// To make a kind of your own: a few lines of GLSL as in ground.js, and s metres along, d across, e metres to the edge.
import * as THREE from 'three';
import { once, mesh } from 'models/core.js';
import { P, HOPS, MPB, START, END, posAt } from './path.js';
import { groundMat } from './ground.js';

// ---------------------------------------------------------------- the bed: seen along the diagonal the route always goes on (u) and
// swings from side to side (v). Its edges are v against u, the notches between close corners filled, no bend tighter than BEND
const S2 = Math.SQRT1_2, H = 0.5, HALF = 1.95, BEND = 7, FROM = START - 24, TO = END + 10, uv = (x, z) => [(x + z) * S2, (z - x) * S2], toXZ = (u, v) => [(u - v) * S2, (u + v) * S2];
const A0 = posAt(FROM), A1 = posAt(TO), U0 = uv(A0.x, A0.z)[0], N = Math.ceil((uv(A1.x, A1.z)[0] - U0) / H) + 1;
let edges = null;
function bed() {
  if (edges) return edges; const mid = [], Q = [uv(A0.x, A0.z), ...P.filter(p => p.beat > FROM && p.beat < TO).map(p => uv(p.x, p.z)), uv(A1.x, A1.z)]; let j = 0;
  for (let i = 0; i < N; i++) { const u = U0 + i * H; while (j < Q.length - 2 && Q[j + 1][0] < u) j++; const a = Q[j], b = Q[j + 1]; mid.push(a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (u - a[0]) / Math.max(1e-6, b[0] - a[0])))); }
  const arc = (R) => { const n = Math.floor(R / H), a = []; for (let i = -n; i <= n; i++) a.push([i, Math.sqrt(R * R - i * i * H * H)]); return a; };
  const roll = (f, A, s) => f.map((_, i) => { let m = -1e9 * s; for (const [d, y] of A) { const v = f[i + d]; if (v !== undefined) m = s > 0 ? Math.max(m, v + y) : Math.min(m, v - y); } return m; });
  const soft = (f, n) => f.map((_, i) => { let v = 0, w = 0; for (let d = -n; d <= n; d++) { const c = n + 1 - Math.abs(d); v += f[Math.max(0, Math.min(N - 1, i + d))] * c; w += c; } return v / w; });
  const upper = (f) => { const least = roll(f, arc(1.5), 1); return soft(roll(roll(roll(f, arc(HALF), 1), arc(BEND), 1), arc(BEND), -1), 4).map((v, i) => Math.max(v, least[i])); };
  return edges = { hi: upper(mid), lo: upper(mid.map(v => -v)).map(v => -v) };
}
const at = (F, i) => { const k = Math.max(0, Math.min(N - 1.001, i)), a = Math.floor(k); return F[a] + (F[a + 1] - F[a]) * (k - a); };
// how far (x, z) is outside the bed's edge; inside it is negative (world.js gap: nothing is put down on a road)
export function offBed(x, z) {
  const { lo, hi } = bed(), [u, v] = uv(x, z), i = (u - U0) / H; if (i < 0 || i > N - 1) return 1e3; const a = at(lo, i), b = at(hi, i); if (v <= b && v >= a) return Math.max(v - b, a - v) * 0.8;
  let d = 1e9; for (let k = -12; k <= 12; k++) { const a = at(lo, i + k), b = at(hi, i + k); d = Math.min(d, Math.hypot(v > b ? v - b : v < a ? a - v : 0, k * H)); } return d;
}

// ---------------------------------------------------------------- what it is made of
const KINDS = {
  stone: { tint: 0xb9b3a6, line: 0xe6e0d2, half: 0.78,
    bed: `{ float R = 1.05, row = floor(s / R), W = 1.15 + 0.7 * gH(vec2(row, 3.0)), o = gH(vec2(row, 8.0)) * W, id = gH(vec2(row, floor((d + o) / W))); vec2 f = vec2(fract(s / R) * R, mod(d + o, W)), q = min(f, vec2(R, W) - f); float j = min(q.x, q.y) + 0.05 * (gN(p * 3.0) - 0.5);
      c *= mix(vec3(0.80, 0.83, 0.88), vec3(1.10, 1.06, 0.98), id) * (0.86 + 0.18 * gN(p * 1.7) + 0.08 * gN(p * 11.0) * fine); c = mix(c, c * vec3(0.44, 0.52, 0.40), gLine(j, 0.06) * (0.45 + 0.55 * fine)); c *= 1.0 - 0.30 * gLine(abs(e - 0.03), 0.06); rough = 0.8; }`,
    track: `{ float R = 0.92, f = fract(s / R) * R; c *= (0.92 + 0.12 * gH(vec2(floor(s / R), 4.0))) * (0.94 + 0.08 * gN(p * 9.0) * fine); c *= 1.0 - 0.34 * gLine(min(f, R - f), 0.04) * (0.4 + 0.6 * fine); c *= 1.0 - 0.4 * gLine(abs(e - 0.02), 0.04); rough = 0.7; }` },
  earth: { tint: 0xa98c62, line: 0xdcc296, half: 0.72, ragged: 1.0, soft: 0.34,
    bed: `{ c *= 0.80 + 0.20 * gN(p * 0.7) + 0.13 * gN(p * 4.0) + 0.06 * gN(p * 19.0) * fine; c = mix(c * vec3(0.72, 0.80, 0.60), c, smoothstep(0.0, 1.5, e + 0.8 * gN(p * 1.6))); rough = 0.95; }`,
    track: `{ c *= 0.88 + 0.10 * gN(p * 1.1) + 0.10 * gN(p * 6.0) + 0.06 * gN(p * 21.0) * fine; rough = 0.95; }` },
  boards: { tint: 0x9c754e, line: 0xd9ae78, half: 0.78,
    bed: `{ float B = 0.46, row = floor(s / B), id = gH(vec2(row, 2.0)), f = fract(s / B) * B, g = gN(vec2(d * 1.1 + id * 30.0, s * 15.0)) * 0.6 + gN(vec2(d * 4.0, s * 40.0)) * 0.4; c *= mix(0.82, 1.14, id) * (0.86 + 0.24 * g * fine); c *= 1.0 - 0.6 * gLine(min(f, B - f), 0.022); if (e < 0.26) c *= 0.74; rough = 0.62; }`,
    track: `{ float g = gN(vec2(d * 14.0, s * 1.1)) * 0.6 + gN(vec2(d * 38.0, s * 2.6)) * 0.4; c *= 0.90 + 0.18 * g * fine; c *= 1.0 - 0.42 * gLine(abs(e - 0.09), 0.03); rough = 0.5; }` },
  // a runner laid over a floor: a border thread along both edges, a rib of the weave across
  rug: { line: 0xd9cbe6, half: 0.82,
    track: `{ float g = gN(vec2(d * 16.0, s * 2.0)); c *= 0.93 + 0.07 * gN(p * 1.3) + 0.05 * g * fine; c *= 1.0 - 0.10 * smoothstep(0.3, 0.5, abs(fract(s * 2.4) - 0.5)) * fine; float t = gLine(abs(e - 0.20), 0.045); c = mix(c, c * vec3(0.42, 0.34, 0.66), t * 0.9); c *= 1.0 - 0.5 * gLine(e, 0.05); rough = 1.0; }` },
  light: { line: 0xeaf2ff, half: 1.15, glow: 0.55, track: `{ c *= 0.55 + 0.45 * smoothstep(0.0, 0.5, w - e); rough = 0.5; }` },
};
const head = { value: -1e9 };                                    // how far along the way the line is: x + z, in metres

// a ground material that knows where on the way it is (aWay: s, d, e of the bed's edge, spare); lift: how far over what it lies
function wayMat(paint, colour, glow, name, lift, dark) {
  const t = groundMat(paint, { colour, uniforms: { wHead: head }, name, tools: dark ? 'float wDark = 1.0;' : '' }), was = t.onBeforeCompile; if (glow) { t.emissive = new THREE.Color(colour); t.emissiveIntensity = glow; }
  t.polygonOffset = true; t.polygonOffsetFactor = t.polygonOffsetUnits = -lift; t.side = THREE.DoubleSide;
  t.onBeforeCompile = function (sh, r) { was.call(this, sh, r); sh.vertexShader = 'attribute vec4 aWay; varying vec4 vWay;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWay = aWay;'); sh.fragmentShader = 'varying vec4 vWay; uniform float wHead;\n' + sh.fragmentShader; if (dark) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= wDark;'); }; return t;
}
const flat = (pos, loc, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aWay', new THREE.Float32BufferAttribute(loc, 4)); g.setIndex(ix); return g; };
const rim = (edge) => { const c = new THREE.Color(edge); return `wDark = smoothstep(0.13, 0.17, e); c = mix(vec3(${[c.r, c.g, c.b].map(v => v.toFixed(4))}), c, wDark);`; };

export function way(W, b0, b1, { kind = 'stone', bed: wide = true, half, tint, line, glow, edge = null, y = 0.02, name = 'the way' } = {}) {
  const K = KINDS[kind], B0 = Math.max(START, b0), out = [], g0 = glow ?? K.glow ?? 0, spans = []; half ??= K.half; W.each((b, dt, t, h) => { head.value = h.x + h.z; });
  { const cut = [B0, ...HOPS.flatMap(h => [h.a, h.b]).filter(b => b > B0 && b < b1), b1]; for (let i = 1; i < cut.length; i++) { const m = (cut[i - 1] + cut[i]) / 2; if (!HOPS.some(h => m > h.a && m < h.b)) spans.push([cut[i - 1], cut[i]]); } }      // (nothing lies under a leap)
  const put = (g, m, h, n) => { const o = mesh(g, m, 0, 0, 0, false); o.receiveShadow = true; o.name = n; W.add(o, 0, 0, { y: h }); out.push(o); };
  if (wide && K.bed) {
    const pos = [], loc = [], ix = [], { lo, hi } = bed(); W.cur.road = true;
    for (let [a, b] of spans) { if (a <= START) a = START - 24; const p = posAt(a), q = posAt(b), u0 = uv(p.x, p.z)[0], u1 = uv(q.x, q.z)[0], n = Math.max(1, Math.ceil((u1 - u0) / H)), k0 = pos.length / 3;
      for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, k = (u - U0) / H, l = at(lo, k), h = at(hi, k), c = (l + h) / 2, r = (h - l) / 2, in1 = Math.min(1.2, r * 0.6); for (const v of [l, l + in1, c, h - in1, h]) { const [x, z] = toXZ(u, v); pos.push(x, 0, z); loc.push(u + 500, v + 500, r - Math.abs(v - c), 0); } if (i) for (let q = 0; q < 4; q++) { const A = k0 + (i - 1) * 5 + q; ix.push(A, A + 1, A + 5, A + 5, A + 1, A + 6); } } }
    put(flat(pos, loc, ix), once(`bed ${kind} ${tint} ${g0}`, () => wayMat(`{ float s = vWay.x, d = vWay.y, e = vWay.z; ${K.ragged ? `if (e < ${K.ragged.toFixed(2)} * (0.65 * gN(p * 0.9) + 0.35 * gN(p * 3.7))) discard;` : ''} ${K.bed} }`, tint ?? K.tint, g0 * 0.6, `bed ${kind}`, 2)), y, name + ' bed');
  }
  // the track: its left edge is the route moved by (half, -half), its right edge the route moved the other way, so it never folds over itself
  const pos = [], loc = [], ix = [];
  for (const [a, b] of spans) { const cut = [a, ...P.map(q => q.beat).filter(v => v > a && v < b), b]; if (a <= START) cut.unshift(START - 4);
    for (let i = 1; i < cut.length; i++) { const m = (cut[i - 1] + cut[i]) / 2, A = posAt(Math.max(m, START)).dir === 'A', p = posAt(Math.max(cut[i - 1], START)), l = (cut[i] - cut[i - 1]) * MPB, x = p.x - (cut[i - 1] < START && A ? l : 0), z = p.z - (cut[i - 1] < START && !A ? l : 0), k = pos.length / 3; if (l < 1e-6) continue;
      for (const [X, Z] of [[x, z], [x + (A ? l : 0), z + (A ? 0 : l)]]) for (const e of [-1, 1]) { pos.push(X - e * half, 0, Z + e * half); loc.push((A ? X - e * half : Z + e * half) + 500, (A ? 1 : -1) * e * half, 0, 0); } ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
  put(flat(pos, loc, ix), once(`track ${kind} ${half} ${line} ${g0} ${edge}`, () => wayMat(`{ float s = vWay.x, d = vWay.y, w = ${half.toFixed(2)}, e = w - abs(d); ${K.soft ? `if (e < ${K.soft} * (0.5 * gN(p * 2.0) + 0.5 * gN(p * 6.0))) discard;` : ''} ${K.track} ${edge !== null ? rim(edge) : ''}
      float to = (vGp.x + vGp.z - wHead) / ${MPB.toFixed(3)}; c *= 1.0 + 0.26 * smoothstep(-0.1, 0.5, to) * (1.0 - smoothstep(2.5, 6.0, to)); }`, line ?? K.line, g0, `track ${kind} ${half} ${edge}`, 4, edge !== null)), y + 0.006, name);
  return out;
}
