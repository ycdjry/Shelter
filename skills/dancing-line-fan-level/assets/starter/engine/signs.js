// The percent signs: one hairline numeral, flat on open ground beside the way, in one quiet colour that stands out from the
// floor. No board, no texture, no effect, nothing on it moves: a sign is a glance, not a set piece. All signs of a level
// are one design; only the ink changes.
// chart.json signs: [{ percent, at, forward, right, way, up, ink, from, to }]: metres ahead and to the right of the line at
// its beat (or at `at`), as the picture sees it; way: how the words run, 'z' up to the right or 'x' down to the right.
import * as THREE from 'three';
import { posAt, beatOf } from './path.js';
import { CHART } from './chart.js';

const S2 = Math.SQRT1_2, SIZE = 2.2, WEIGHT = 0.074, SMALL = 0.6, GAP = 0.17;          // metres high; the stroke, the % and the space between, in parts of that

// ---- the numerals, one high, as the middle lines of their strokes: [width, strokes]; a stroke is points, closed if it is a ring
const ring = (x, y, r, n = 56) => Object.assign(Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 2 * Math.PI) * r, y + Math.sin(i / n * 2 * Math.PI) * r]), { shut: true });
const arc = (x, y, r, a, b, n = 30) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; });
const SIX = [ring(0.36, 0.36, 0.36), [[0.5, 1], [0.0484, 0.541]]];        // (the stem touches the ring and goes on along it)
const GL = {
  0: [1, [ring(0.5, 0.5, 0.5, 72)]],
  1: [0.2, [[[0, 1], [0.2, 1], [0.2, 0]]]],
  2: [0.7, [[...arc(0.34, 0.67, 0.33, 180, -38), [0, 0], [0.7, 0]]]],
  3: [0.56, [arc(0.28, 0.765, 0.235, 165, -90), arc(0.28, 0.265, 0.265, 90, -165)]],
  4: [0.68, [[[0.5, 0], [0.5, 1], [0, 0.24], [0.68, 0.24]]]],
  5: [0.66, [[[0.6, 1], [0.16, 1], [0.09, 0.56], ...arc(0.33, 0.33, 0.33, 136, -160)]]],
  6: [0.72, SIX],
  7: [0.62, [[[0, 1], [0.62, 1], [0.12, 0]]]],
  8: [0.54, [ring(0.27, 0.77, 0.23), ring(0.27, 0.27, 0.27)]],
  9: [0.72, SIX.map(l => Object.assign(l.map(([x, y]) => [0.72 - x, 1 - y]), { shut: l.shut }))],
  '%': [1.02, [[[0.14, 0], [0.88, 1]], ring(0.23, 0.77, 0.23, 40), ring(0.79, 0.23, 0.23, 40)]],
};
// a word as flat strokes of one weight, its middle at 0, 0
function wordGeo(text) {
  const P = [], I = []; let x = 0; const all = [];
  for (const c of text) { const k = c === '%' ? SMALL : 1, [w, L] = GL[c]; for (const l of L) all.push(Object.assign(l.map(p => [x + p[0] * k, p[1] * k]), { shut: l.shut })); x += w * k + GAP; }
  const cx = (x - GAP) / 2, h = WEIGHT / 2;
  for (const l of all) {
    const n = l.length, at = P.length / 3, dir = (i, j) => { const a = l[i], b = l[j], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
    for (let i = 0; i < n; i++) {
      const d1 = l.shut || i ? dir((i + n - 1) % n, i) : dir(0, 1), d2 = l.shut || i < n - 1 ? dir(i, (i + 1) % n) : d1;
      let nx = -d1[1] - d2[1], ny = d1[0] + d2[0]; const q = Math.hypot(nx, ny); nx /= q; ny /= q; const m = h / Math.max(0.3, nx * -d1[1] + ny * d1[0]);      // (corners are mitred)
      P.push(l[i][0] - cx + nx * m, l[i][1] - 0.5 + ny * m, 0, l[i][0] - cx - nx * m, l[i][1] - 0.5 - ny * m, 0);
    }
    for (let i = 0; i < (l.shut ? n : n - 1); i++) { const a = at + i * 2, b = at + (i + 1) % n * 2; I.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.userData.w = cx * 2; return g;
}

const WAY = { z: [[0, 1], [1, 0]], x: [[-1, 0], [0, 1]] };          // along the words, up the words (on the ground)

export class Signs {
  constructor(W) {
    this.list = (CHART.signs || []).map(s => {
      const b = beatOf(s.percent), k = W.places.findLastIndex(q => q.from <= b), here = W.places[Math.max(0, k)], next = W.places[k + 1], a = posAt(s.at ?? b), f = s.forward, r = s.right, [u, v] = WAY[s.way || 'z'], ink = s.ink || '#ffffff';
      const m = new THREE.MeshStandardMaterial({ color: ink, emissive: ink, emissiveIntensity: 0.35, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      const geo = wordGeo(s.percent + '%'), N = new Float32Array(geo.attributes.position.count * 3); for (let i = 2; i < N.length; i += 3) N[i] = 1; geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      const g = new THREE.Mesh(geo, m); g.name = 'sign'; g.scale.setScalar(SIZE); g.receiveShadow = true; g.renderOrder = 5; g.visible = false;
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(u[0], 0, u[1]), new THREE.Vector3(v[0], 0, v[1]), new THREE.Vector3(0, 1, 0))); g.position.set(a.x + S2 * (f - r), s.up ?? 0.05, a.z + S2 * (f + r));
      W.root.add(g); return { g, m, word: s.percent + '%', from: s.from ?? Math.max(b - 9, here.from - 0.4), to: s.to ?? Math.min(b + 6, next ? next.from + 0.7 : 1e9) };
    });
  }
  update(beat) { for (const o of this.list) { const on = beat > o.from && beat < o.to; if (o.g.visible !== on) o.g.visible = on; if (on) o.m.opacity = Math.min(1, (beat - o.from) / 0.8, (o.to - beat) / 0.8); } }
}
