// Smaller model data. A built mesh keeps every number as a 32-bit float and, very often, six corners for
// every square of a floor. Once the whole level stands, pack(root) makes it lighter without changing how it looks:
//  - normals in 8 bits, colours in 16, texture places in 16 where they lie between 0 and 1;
//  - corners that are the same in everything are kept once (an index says who shares them). The card also has that much
//    less to work out: a floor's corners were worked out six times over;
//  - a corner without a direction gets one.
// and, when the programs are there, strip(...) drops what no program reads (texture places of things without a texture:
// a seventh of everything).
// Each shape in the level is replaced by its own light copy; the shape it was made from stays as it was. That matters:
// the makers keep their shapes and build with them again after a fall, reading the plain numbers.
// Left alone: points and lines, fields with their own instanced shape. So nothing that is a mesh may
// have its corners moved by the code while the level plays (move it with the shader, or use points).
import * as THREE from 'three';

const LIGHT = new WeakMap(), DONE = new WeakMap(), ONCE = new WeakMap();     // shape -> its light copy; shape -> the copy's data; attribute -> packed
const plain = (a, n) => a && a.isBufferAttribute && !a.isInstancedBufferAttribute && a.array instanceof Float32Array && a.itemSize === n && a.usage !== THREE.DynamicDrawUsage;
const once = (a, f) => { let p = ONCE.get(a); if (!p) ONCE.set(a, p = f(a)); return p; };

const normals = (a) => once(a, () => { const A = a.array, m = a.count, o = new Int8Array(m * 4); for (let i = 0; i < m; i++) { const l = Math.hypot(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]), q = l > 1e-9 ? 127 / l : 0; for (let k = 0; k < 3; k++) o[i * 4 + k] = Math.round(A[i * 3 + k] * q) || 0; } return new THREE.BufferAttribute(o, 4, true); });
// (four numbers a corner, the last unused: a phone's card wants each corner to begin on a multiple of four bytes)
const colours = (a) => once(a, () => { const A = a.array, m = a.count, o = new Uint16Array(m * 4), B = new THREE.InterleavedBuffer(o, 4); let top = 0; for (let i = 0; i < A.length; i++) top = Math.max(top, A[i]);
  if (!(top < 60000)) return a; const over = top > 1; if (over) B.isFloat16BufferAttribute = true;                      // (brighter than 1: small floats, as fine as the eye can tell)
  for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) { const v = Math.max(0, A[i * 3 + k]); o[i * 4 + k] = over ? THREE.DataUtils.toHalfFloat(v) : Math.round(v * 65535); } return new THREE.InterleavedBufferAttribute(B, 3, 0, !over); });
const places = (a) => once(a, () => { const A = a.array; for (let i = 0; i < A.length; i++) if (!(A[i] >= 0 && A[i] <= 1)) return a; const o = new Uint16Array(A.length); for (let i = 0; i < A.length; i++) o[i] = Math.round(A[i] * 65535); return new THREE.BufferAttribute(o, 2, true); });

// a corner without a direction (makers leave some where a shape closes to a point) divides by nothing in the light: it is
// drawn black, and on a real card as a black block round it. It takes the direction of the faces it belongs to
function mend(at, index) {
  const N = at.normal, P = at.position; if (!N || !N.normalized || !(N.array instanceof Int8Array) || N.itemSize !== 4) return; const A = N.array; let bad = null;
  for (let i = 0; i < N.count; i++) if (Math.abs(A[i * 4]) + Math.abs(A[i * 4 + 1]) + Math.abs(A[i * 4 + 2]) < 24) (bad || (bad = new Map())).set(i, [0, 0, 0]);
  if (!bad) return; const n = index ? index.count : P.count, c = (k) => index ? index.array[k] : k, a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  for (let t = 0; t + 2 < n; t += 3) { const q = [c(t), c(t + 1), c(t + 2)]; if (!q.some(i => bad.has(i))) continue;
    a.fromBufferAttribute(P, q[0]); b.fromBufferAttribute(P, q[1]).sub(a); d.fromBufferAttribute(P, q[2]).sub(a); b.cross(d); const l = b.length(); if (l > 1e-10) b.multiplyScalar(1 + 1e-6 / l); else b.set(0, 0, 0);
    for (const i of q) { const m = bad.get(i); if (m) { m[0] += b.x; m[1] += b.y; m[2] += b.z; for (const j of q) if (!bad.has(j)) for (let k = 0; k < 3; k++) m[k] += A[j * 4 + k] * 1e-12; } } }
  for (const [i, m] of bad) { const l = Math.hypot(...m) || 0; for (let k = 0; k < 3; k++) A[i * 4 + k] = l > 0 ? Math.round(m[k] / l * 127) : k === 1 ? 127 : 0; }
}

const data = (a) => a.isInterleavedBufferAttribute ? a.data : a, wide = (a) => a.isInterleavedBufferAttribute ? a.data.stride : a.itemSize;
// corners that are the same in everything, kept once
function weld(at, index, n) {
  if (n < 300 || (index && index.count > n * 1.3)) return null;                // (small, or shared already)
  const parts = []; let W = 0;
  for (const k in at) { const a = at[k], D = data(a), s = wide(a), by = s * D.array.BYTES_PER_ELEMENT;
    if (a.isInstancedBufferAttribute || (a.isInterleavedBufferAttribute && a.itemSize !== 3) || by % 4 || D.array.byteOffset % 4 || D.usage === THREE.DynamicDrawUsage) return null;
    parts.push([new Uint32Array(D.array.buffer, D.array.byteOffset, n * by / 4), by / 4]); W += by / 4; }
  let size = 1; while (size < n * 2) size *= 2;
  const table = new Int32Array(size).fill(-1), first = new Uint32Array(n), to = new Uint32Array(n); let u = 0;
  const same = (i, j) => { for (const [w, s] of parts) for (let k = 0; k < s; k++) if (w[i * s + k] !== w[j * s + k] && !((w[i * s + k] | w[j * s + k]) === (0x80000000 | 0))) return false; return true; };       // (0 and -0 are the same place)
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (const [w, s] of parts) for (let k = 0; k < s; k++) { const v = w[i * s + k]; h = Math.imul(h ^ (v === 0x80000000 ? 0 : v), 16777619); h ^= h >>> 15; }
    h = (h ^ (h >>> 13)) & (size - 1); let j;
    while ((j = table[h]) >= 0 && !same(first[j], i)) h = (h + 1) & (size - 1);
    if (j < 0) { table[h] = j = u; first[u++] = i; }
    to[i] = j;
  }
  const c = index ? index.count : n, before = n * W * 4 + (index ? index.array.byteLength : 0), after = u * W * 4 + c * (u > 65535 ? 4 : 2);
  if (after > before * 0.92) return null;
  const I = new (u > 65535 ? Uint32Array : Uint16Array)(c); for (let i = 0; i < c; i++) I[i] = to[index ? index.array[i] : i];
  const out = {};
  for (const k in at) { const a = at[k], D = data(a), s = wide(a), A = D.array, B = new A.constructor(u * s); for (let i = 0; i < u; i++) for (let q = 0; q < s; q++) B[i * s + q] = A[first[i] * s + q];
    const N = a.isInterleavedBufferAttribute ? new THREE.InterleavedBuffer(B, s) : null; if (N && D.isFloat16BufferAttribute) N.isFloat16BufferAttribute = true;
    out[k] = N ? new THREE.InterleavedBufferAttribute(N, a.itemSize, a.offset, a.normalized) : new THREE.BufferAttribute(B, s, a.normalized); }
  return { at: out, index: new THREE.BufferAttribute(I, 1) };
}

function light(g) {
  let h = LIGHT.get(g), d = DONE.get(g);
  if (!d) {
    const at = {}; for (const k in g.attributes) { const a = g.attributes[k]; at[k] = k === 'normal' && plain(a, 3) ? normals(a) : k === 'color' && plain(a, 3) ? colours(a) : k === 'uv' && plain(a, 2) ? places(a) : a; }
    mend(at, g.index);
    d = weld(at, g.index, g.attributes.position.count) || { at, index: g.index }; DONE.set(g, d);
  }
  if (!h) { h = new THREE.BufferGeometry(); h.name = g.name; h.groups = g.groups; h.drawRange = g.drawRange; h.userData = g.userData; LIGHT.set(g, h); LIGHT.set(h, h); DONE.set(h, d); }
  h.attributes = { ...d.at }; h.index = d.index;                               // (whole again, after a strip() in an earlier run)
  if (g.boundingSphere === null) g.computeBoundingSphere(); h.boundingSphere = g.boundingSphere; h.boundingBox = g.boundingBox;
  return h;
}
// every mesh under root gets its light shape; a generator, so that the page can breathe in between
export function* pack(root) {
  const L = []; root.traverse(o => { const g = o.geometry; if (o.isMesh && g && g.attributes.position && !g.isInstancedBufferGeometry && !Object.keys(g.morphAttributes).length && g.attributes.position.isBufferAttribute) L.push(o); });
  let n = 0; for (const o of L) { n += DONE.has(o.geometry) ? 0 : o.geometry.attributes.position.count; o.geometry = light(o.geometry); if (n > 30000) { n = 0; yield; } }
}
// what no program reads is not kept. (each: calls back with every object that draws, the strips of cull.js too)
export function strip(renderer, each) {
  const used = new Map(), of = new Map(), prop = renderer.properties;
  const reads = (m) => { let s = of.get(m); if (s === undefined) { const P = prop.has(m) ? prop.get(m).programs : null; s = P && P.size && [...P.values()].every(p => p.isReady()) ? new Set() : null;      // (to ask one that is not there yet would wait for it)
    if (s) for (const p of P.values()) for (const k in p.getAttributes()) s.add(k); of.set(m, s); } return s; };
  each(o => { const g = o.geometry; if (!g || !o.isMesh || !(LIGHT.get(g) === g || o.isInstancedMesh)) return; let u = used.get(g); if (!u) used.set(g, u = { keep: false, s: new Set() });
    if (o.customDepthMaterial || o.customDistanceMaterial) u.keep = true;
    for (const m of [].concat(o.material)) { const s = reads(m); if (s) for (const k of s) u.s.add(k); else u.keep = true; } });
  for (const [g, u] of used) if (!u.keep) for (const k of ['uv', 'normal', 'color']) if (g.attributes[k] && !u.s.has(k)) delete g.attributes[k];
}
// a mesh's normals or colours as plain numbers, three a corner, however they are kept (for whatever merges shapes)
export function plain3(a) { const o = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = a.getComponent(i, k); return o; }
