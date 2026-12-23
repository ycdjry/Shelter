// What the line can run into: the things as they are drawn, not boxes laid round them. A player who taps a little early
// and touches nothing on the screen must not fall ("there is an invisible wall"), and nobody may run straight through a
// thing that stands there. What is seen decides, on a phone and on a computer alike.
//
// While a place is built, world.js hands over everything solid (add: solid). Each thing is cut through at the height of
// the line, from its own model (cut). One that stands too close is moved aside by the little it takes (aside), so that a
// tap that still counts never ends in it. What is left of the cuts goes into a fine grid (close), and a fall is the
// line's block reaching into it (hit).
//
// Soft, never solid: grass, flowers, petals, leaves, whatever lies lower than LOW, and light drawn as a sheet.
import * as THREE from 'three';
import { SPEED, LINE_W, distToPath, beatNear, yAt } from './path.js';
import { otherDist } from './two.js';

export const LATE = 0.16;                              // seconds beside the beat a tap still counts (main.js WINDOW)
const BODY = LINE_W / 2 - 0.14;                        // half the line's block; a graze of a hand's width does not count
export const ROOM = LATE * SPEED + BODY + 0.1;         // from the middle of the way to the nearest solid thing: the latest tap that counts must not touch it
const LOW = 0.22, HIGH = LINE_W - 0.02, CELL = 0.12;   // lower than LOW a thing lies under the line: a sheet of paper, a rug
const REACH = 6.5;                                     // further from the way than this the line never comes (main.js STRAY)

const key = (i, j) => (i + 20000) * 65536 + (j + 20000);
const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], ball = new THREE.Sphere(), M = new THREE.Matrix4();
const light = (m) => [].concat(m.material).every(t => t && (t.visible === false || !t.depthWrite || t.blending === THREE.AdditiveBlending));

export class Solids {
  constructor() { this.bodies = []; this.grid = null; }
  // how much too close (x, z) is to the way, or to the second line (two.js): below 0 it is. Square, because a late tap
  // before a corner can put the line off in both directions at once
  gap(x, z) { return Math.min(distToPath(x, z, -1e9, 1e9, true) - ROOM, otherDist(x, z) - LINE_W); }

  // o stands in the world. only: [width, depth], what of it is solid (a tree: its trunk). fix: not to be moved. Answers the step it was moved by
  add(o, place, { only = null, fix = false } = {}) {
    o.updateWorldMatrix(true, true); const y = yAt(beatNear(o.position.x, o.position.z)); let pts = this.cut(o, y);
    if (only) { const c = Math.cos(o.rotation.y), s = Math.sin(o.rotation.y), L = []; for (let i = 0; i < pts.length; i += 2) { const dx = pts[i] - o.position.x, dz = pts[i + 1] - o.position.z; if (Math.abs(c * dx - s * dz) <= only[0] / 2 && Math.abs(s * dx + c * dz) <= only[1] / 2) L.push(pts[i], pts[i + 1]); } pts = L; }
    if (!pts.length) return null; const m = fix ? null : this.aside(pts);
    if (m) { o.position.x += m.dx; o.position.z += m.dz; for (let i = 0; i < pts.length; i += 2) { pts[i] += m.dx; pts[i + 1] += m.dz; } o.updateWorldMatrix(true, true); }
    let near = 1e9; for (let i = 0; i < pts.length; i += 2) near = Math.min(near, distToPath(pts[i], pts[i + 1]));
    this.bodies.push({ o, y, pts, place, near: +near.toFixed(2) }); return m;
  }
  // the outline at the height of the line: where its triangles pass through two level planes, and their corners between
  cut(o, y) {
    const seen = new Set(), out = [], lo = y + LOW, hi = y + HIGH, planes = [y + 0.3, y + 0.62];
    const put = (x, z) => { const k = key(Math.round(x / 0.08), Math.round(z / 0.08)); if (!seen.has(k)) { seen.add(k); out.push(x, z); } };
    const mesh = (m, mw) => {
      const g = m.geometry, p = g.attributes.position; if (!p) return; if (!g.boundingSphere) g.computeBoundingSphere();
      ball.copy(g.boundingSphere).applyMatrix4(mw); if (ball.center.y + ball.radius < lo || ball.center.y - ball.radius > hi || distToPath(ball.center.x, ball.center.z) - ball.radius > REACH) return;
      const ix = g.index, n = ix ? ix.count : p.count;
      for (let i = 0; i + 2 < n; i += 3) {
        for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(mw);
        const y0 = Math.min(v[0].y, v[1].y, v[2].y), y1 = Math.max(v[0].y, v[1].y, v[2].y); if (y1 < lo || y0 > hi) continue;
        for (const q of v) if (q.y > lo && q.y < hi) put(q.x, q.z);
        for (const h of planes) { if (y0 > h || y1 < h) continue; let q = null;
          for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if ((a.y > h) === (b.y > h)) continue; const t = (h - a.y) / (b.y - a.y), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
            if (!q) q = [x, z]; else { const L = Math.max(1, Math.ceil(Math.hypot(x - q[0], z - q[1]) / 0.1)); if (L < 400) for (let j = 0; j <= L; j++) put(q[0] + (x - q[0]) * j / L, q[1] + (z - q[1]) * j / L); } } }
      }
    };
    o.traverse(m => { if (!m.isMesh || !m.visible || m.userData.soft || light(m)) return;
      if (m.isInstancedMesh) for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); mesh(m, M.premultiply(m.matrixWorld).clone()); } else mesh(m, m.matrixWorld); });
    return out;
  }
  // the smallest step that takes it clear of the way; where there is no such place, the one that leaves the most room
  aside(pts, most = 1.6) {
    const near = []; let d0 = 0; for (let i = 0; i < pts.length; i += 2) { const e = this.gap(pts[i], pts[i + 1]); if (e < d0) d0 = e; if (e < most + 0.1) near.push([e, pts[i], pts[i + 1]]); }
    if (d0 >= -0.02) return null; near.sort((a, b) => a[0] - b[0]);                                   // (the closest first: a bad step is given up after a point or two)
    const thin = Math.max(1, Math.ceil(near.length / 200)), N = near.filter((_, i) => i < 40 || i % thin === 0); let best = { c: -d0 * 4, dx: 0, dz: 0 };
    for (let k = 0; k < 24; k++) { const cx = Math.cos(k * 0.2618), cz = Math.sin(k * 0.2618);
      for (let s = 0.1; s <= most && s < best.c; s += 0.1) { const stop = (s - best.c) / 4; let e = 0;
        for (const q of N) { const d = this.gap(q[1] + cx * s, q[2] + cz * s); if (d < e) { e = d; if (e < stop) break; } }
        const c = s - e * 4; if (c < best.c - 1e-6) best = { c, dx: cx * s, dz: cz * s }; if (e === 0) break; } }
    return best.dx || best.dz ? best : null;
  }
  // once, when all places are built
  close() {
    const G = this.grid = new Map();
    this.bodies.forEach((b, n) => { for (let i = 0; i < b.pts.length; i += 2) { if (distToPath(b.pts[i], b.pts[i + 1]) > REACH) continue;
      const k = key(Math.floor(b.pts[i] / CELL), Math.floor(b.pts[i + 1] / CELL)), a = G.get(k); if (!a) G.set(k, [n]); else if (a[a.length - 1] !== n) a.push(n); } b.pts = null; });
  }
  // does the line's block touch anything of this place on its way from (x0, z0) to (x1, z1) at height y? Answers the body
  hit(x0, z0, x1, z1, y, place) {
    const h = BODY, L = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (h * 1.5)));
    for (let s = 1; s <= L; s++) { const x = x0 + (x1 - x0) * s / L, z = z0 + (z1 - z0) * s / L;
      for (let i = Math.floor((x - h) / CELL + 0.5); i < Math.floor((x + h) / CELL + 0.5); i++) for (let j = Math.floor((z - h) / CELL + 0.5); j < Math.floor((z + h) / CELL + 0.5); j++)
        for (const n of this.grid.get(key(i, j)) || []) { const b = this.bodies[n]; if (b.place !== place || Math.abs(b.y - y) > 0.7) continue; let o = b.o; while (o && o.visible) o = o.parent; if (!o) return b; } }
    return null;
  }
}
