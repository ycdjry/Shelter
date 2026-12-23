// Gems and crowns, and what picking one up looks like.
//   gem     a burst of white light with rays, small splinters that fall and roll, and one ball of light that catches the line
//           up, runs round its head once and leaves in an arc to the side;
//   crown   one plain piece of gold that turns. Its outline waits beside the way from the start: a thin line drawn on what
//           is there, no plate, no ring, no gems. Taken, the crown is a ball of light that stays with the head a moment, then
//           flies to the outline and fills it with flat gold, for good: the level remembers.
// Both leave the line itself alone, and neither covers the next turn.
import * as THREE from 'three';
import { held, mat, mesh, glow, sphere, clamp, smooth } from 'models/core.js';
import { posAt, yAt } from './path.js';
import { CHART } from './chart.js';

const NB = 72, NS = 48, sm = smooth, out = k => 1 - (1 - k) ** 3;
const S2 = Math.SQRT1_2;
// the mark: a crown of straight edges, 1.9 m wide, as one thin line, and the flat shape that fills it
const HALF = [[0.6, -0.74], [0.6, -0.52], [0.52, -0.52], [0.93, 0.46], [0.6, 0.24], [0.56, 0.02], [0.36, -0.08], [0.13, 0.13], [0.21, 0.42]], RIM = [...HALF, [0, 0.66], ...HALF.map(([x, y]) => [-x, y]).reverse()];
let MARK = null;
function markParts(w = 0.02) {
  if (MARK) return MARK; const L = [], n = RIM.length;
  for (let i = 0; i < n; i++) { const [ax, ay] = RIM[i], [bx, by] = RIM[(i + 1) % n], d = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / d * w, uy = (by - ay) / d * w, x0 = ax - ux, y0 = ay - uy, x1 = bx + ux, y1 = by + uy;
    L.push(x0 + uy, y0 - ux, 0, x1 + uy, y1 - ux, 0, x1 - uy, y1 + ux, 0, x0 + uy, y0 - ux, 0, x1 - uy, y1 + ux, 0, x0 - uy, y0 + ux, 0); }
  const line = new THREE.BufferGeometry(); line.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); line.computeVertexNormals();
  return MARK = { line, full: new THREE.ShapeGeometry(new THREE.Shape(RIM.map(p => new THREE.Vector2(...p)))) };
}
// drawn on the ground, not standing on it: pulled a little toward the camera, or it would flicker with what it lies on
const flat = (o, k) => new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 - 2 * k, polygonOffsetUnits: -4 - 2 * k, ...o });

const GEMS = CHART.gems || [], CROWNS = CHART.crowns || [];
// A gem and a crown count when the line, alive, passes their beat: nothing has to be touched. A player who does well must
// not lose one to a few centimetres
class Row {
  constructor(W, list, make, ahead) { this.ahead = ahead; this.list = list.map(d => { const p = posAt(d.beat), o = make(); o.g.position.set(p.x, yAt(d.beat), p.z); o.g.visible = false; W.root.add(o.g); W.cur = W.placeAt(d.beat); W.own(o.g); W.cur = null; return held({ ...d, ...o, taken: false }); }); }
  update(beat, t) { for (const o of this.list) { const on = !o.taken && beat > o.beat - this.ahead && beat < o.beat + 2; if (o.g.visible !== on) o.g.visible = on; if (!on) continue; o.c.rotation.y = t * 1.3; o.c.position.y = o.y + Math.sin(t * 2.2) * 0.1; } }
  // the ones the line has just passed
  pass(beat) { const out = []; for (const o of this.list) if (!o.taken && beat >= o.beat) { o.taken = true; o.g.visible = false; out.push(o); } return out; }
  skipTo(b) { for (const o of this.list) if (o.beat < b) { o.passed = true; o.g.visible = false; o.taken = true; } }
}
export class Gems extends Row {
  constructor(W) { super(W, GEMS, () => { const g = new THREE.Group(), c = mesh(new THREE.OctahedronGeometry(0.55, 0), mat(0xffe6f0, { unique: true, e: 0xff8fbf, ei: 1.2, r: 0.2 }), 0, 1.35, 0); c.scale.set(0.72, 1.08, 0.72); const h = glow(0xffa6cc, 2.7, 0.7); h.position.y = 1.35; g.add(c, h); return { g, c, y: 1.35 }; }, 14); }
}
export class Crowns extends Row {
  constructor(W) { super(W, CROWNS, makeCrown, 14); }
}
// a cup that opens out into five points, a small ball on each. No stones, no pearls, no halo
function makeCrown() {
  const g = new THREE.Group(), c = new THREE.Group(), gold = mat(0xffc928, { unique: true, m: 0.3, r: 0.34, e: 0xd88a08, ei: 0.42, side: THREE.DoubleSide }), N = 120, V = 10, T = 0.045, B = -0.62, pos = [], idx = [];
  const top = (a) => 0.5 + 0.66 * Math.abs(Math.cos(a * 2.5)) ** 2.6, rad = (y) => 0.44 + 0.05 * y + 0.24 * y * y, W = V * 2 + 2;
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, H = top(a); for (let j = 0; j < W; j++) { const inn = j > V, y = H * (inn ? W - 1 - j : j) / V, r = rad(y) - (inn ? T : 0); pos.push(Math.cos(a) * r, y, Math.sin(a) * r); } }      // up the outside, over the edge, down the inside
  for (let i = 0; i < N; i++) for (let j = 0; j < W - 1; j++) { const p = i * W + j, q = p + W; idx.push(p, p + 1, q, q, p + 1, q + 1); }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setIndex(idx); b.computeVertexNormals(); c.add(mesh(b, gold, 0, B, 0));
  for (const [y, r, t] of [[0.03, 0.455, 0.05], [0.24, 0.468, 0.028]]) c.add(mesh(new THREE.TorusGeometry(r, t, 8, 44).rotateX(Math.PI / 2), gold, 0, B + y, 0));
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, H = top(a), r = rad(H) - T / 2, p = mesh(sphere(14), gold, Math.cos(a) * r, B + H + 0.05, Math.sin(a) * r); p.scale.setScalar(0.085); c.add(p); }
  c.scale.setScalar(1.1); g.add(c); return { g, c, y: 1.5 };
}

export class Pickups {
  constructor(W) {
    this.S = held({ run: [], bits: [] }); const root = W.root;
    // lights: soft balls and rayed bursts, always facing us, and drawn as if a little nearer than they are, so the floor
    // never cuts one off in a straight line
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(NB * 4), 4); this.C = new THREE.InstancedBufferAttribute(new Float32Array(NB * 4), 4); this.K = new THREE.InstancedBufferAttribute(new Float32Array(NB * 2), 2);
    for (const a of [this.A, this.C, this.K]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.A); g.setAttribute('iC', this.C); g.setAttribute('iK', this.K); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 iA, iC; attribute vec2 iK; varying vec2 vU; varying vec4 vC; varying vec2 vK;
        void main() { vU = position.xy; vC = iC; vK = iK; vec4 p = viewMatrix * vec4(iA.xyz, 1.0); p.xy += position.xy * iA.w; gl_Position = projectionMatrix * p;
          vec4 n = projectionMatrix * vec4(p.xy, min(-0.6, p.z + iA.w * 1.1 + 0.6), 1.0); gl_Position.z = n.z / n.w * gl_Position.w; }`,
      fragmentShader: `varying vec2 vU; varying vec4 vC; varying vec2 vK;
        void main() { float r = length(vU); if (r > 1.0) discard; float f = 1.0 - r, a = f * f * f * 0.9 + smoothstep(0.34, 0.12, r);
          if (vK.x > 0.5) { float t = atan(vU.y, vU.x) + vK.y, q = pow(abs(cos(t * 3.0)), 26.0) + 0.6 * pow(abs(cos(t * 2.0 + 0.9)), 40.0); a = f * f * f + smoothstep(0.3, 0.08, r) + q * f * f * 0.85; }
          a = min(1.0, a) * vC.a; vec3 c = mix(vC.rgb, vec3(1.0, 1.0, 0.98), smoothstep(0.45, 0.1, r) * 0.85);
          gl_FragColor = vec4(c * a * 1.35, a * 0.8); }` });
    this.lights = new THREE.Mesh(g, m); this.lights.frustumCulled = false; this.lights.renderOrder = 8; root.add(this.lights);
    this.sh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.14, 0), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.2, emissive: 0x6fbdf0, emissiveIntensity: 0.55, flatShading: true }), NS); this.sh.count = 0; this.sh.frustumCulled = false; root.add(this.sh);
    this.n = 0; this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3();
    // the crowns' marks. chart.json crowns[].mark: [metres ahead, metres to the right] of the crown: a clear, level spot that is in
    // the picture on both kinds of screen 1.5 beats after the crown, when it turns gold. lines: the outline, dark on that ground.
    // Where grass would hide it, lay it on something that is there anyway (up: how high its top is)
    this.marks = W.crowns.list.map(cr => {
      const [f, r] = cr.mark || [4.5, 3.2], c = W.side(cr.beat, f, r), P = markParts(), g = new THREE.Group(), h = new THREE.Group(), u = { uF: { value: 0 }, uG: { value: 0 } }, gm = flat({ color: 0xffc21e, roughness: 0.6, emissive: 0xffa410, emissiveIntensity: 0.4 }, 0);
      gm.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCr;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vCr = position.xy;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCr; uniform float uF, uG;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (length(vCr) > uF * 1.3) discard; totalEmissiveRadiance *= 1.0 + 3.0 * uG;'); };
      gm.customProgramCacheKey = () => 'crownGold'; const full = new THREE.Mesh(P.full, gm), line = new THREE.Mesh(P.line, flat({ color: cr.lines || 0x3a352b }, 1)); full.position.z = 0.01; line.position.z = 0.014; full.renderOrder = 5; line.renderOrder = 6; full.receiveShadow = line.receiveShadow = true;
      h.rotation.x = -Math.PI / 2; h.scale.set(1.2, 1.2, 1); h.add(full, line); const turn = new THREE.Group(); turn.rotation.y = -Math.PI * 0.75; turn.add(h); g.add(turn);
      g.position.set(c.x, yAt(cr.beat) + (cr.up ?? 0.02), c.z); g.visible = false; root.add(g); W.cur = W.placeAt(cr.beat); W.own(g); W.cur = null; return held({ cr, g, u, R: 1.1, fill: 0, flash: 0 });
    });
  }
  gem(gm) { const p = gm.g.position; this.S.run.push({ kind: 'gem', t: 0, x: p.x, y: p.y + 1.1, z: p.z, floor: p.y, a: Math.random() * 6 });
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28 + Math.random() * 0.4, s = 1.6 + Math.random() * 3.6; this.S.bits.push({ x: p.x, y: p.y + 1.1, z: p.z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 2.2 + Math.random() * 3.6, r: Math.random() * 6, w: 5 + Math.random() * 9, s: 0.6 + Math.random() * 0.9, f: p.y + 0.07, t: 0, L: 0.9 + Math.random() * 0.6 }); }
    while (this.S.bits.length > NS) this.S.bits.shift(); }
  crown(cr) { const p = cr.g.position; this.S.run.push({ kind: 'crown', t: 0, x: p.x, y: p.y + 1.3, z: p.z, mark: this.marks.find(m => m.cr === cr), a: 0 }); }
  put(x, y, z, size, r, g, b, a, ray = 0, turn = 0) { const i = this.n; if (i >= NB || a <= 0.003) return; this.A.setXYZW(i, x, y, z, size); this.C.setXYZW(i, r, g, b, a); this.K.setXY(i, ray, turn); this.n++; }
  update(beat, dt, head) {
    this.n = 0; const { M, q, e, v, s } = this;
    for (const o of this.S.run) { o.t += dt; const t = o.t;
      if (o.kind === 'gem') {
        const k = t / 0.5; if (k < 1) { const up = Math.min(1, k / 0.16), a = 1 - sm((k - 0.3) / 0.7); this.put(o.x, o.y, o.z, 0.8 + 2.3 * out(up), 0.72, 0.9, 1, a, 1, o.a + t * 1.2); this.put(o.x, o.y, o.z, 1.0 + 0.9 * k, 0.85, 0.95, 1, a * 0.9); }
        // the ball: 0.3-0.75 s after the head, then once round it, then away to the right and up
        const u = t - 0.3; if (u > 0 && u < 1.5) { const c = sm(u / 0.42), w = u * 6.2 + o.a, rad = 0.95 * sm(u / 0.3), go = Math.max(0, u - 0.85);
          const hx = head.x + Math.cos(w) * rad, hy = (head.y || 0) + 1.05 + 0.25 * Math.sin(w * 1.3), hz = head.z + Math.sin(w) * rad, x = o.x + (hx - o.x) * c - S2 * go * go * 26, y = o.y + (hy - o.y) * c + 3.2 * go - 3 * go * go, z = o.z + (hz - o.z) * c + S2 * go * go * 26, a = Math.min(1, u * 8) * (1 - sm((u - 1.2) / 0.3));
          this.put(x, y, z, 0.62, 0.7, 0.9, 1, a); (o.tr || (o.tr = [])).push([x, y, z, 0]); }
        if (o.tr) { for (const p of o.tr) p[3] += dt; o.tr = o.tr.filter(p => p[3] < 0.36); o.tr.forEach((p, i) => { if (i % 2 === 0) this.put(p[0], p[1], p[2], 0.3 * (1 - p[3] / 0.36), 0.75, 0.92, 1, 0.55 * (1 - p[3] / 0.36)); }); }
        if (t > 2.2) o.done = true;
      } else {
        const T0 = 0.42, T1 = 0.5, m = o.mark, u = clamp((t - T0) / T1, 0, 1), c = u * u * (3 - 2 * u), px = m.g.position.x, py = m.g.position.y + 0.3, pz = m.g.position.z;
        if (t < T0) { const f = sm(t / 0.3); o.hx = o.x + (head.x - o.x) * f; o.hy = o.y + ((head.y || 0) + 1.25 - o.y) * f; o.hz = o.z + (head.z - o.z) * f; }
        const x = o.hx + (px - o.hx) * c, y = o.hy + (py - o.hy) * c + 1.7 * Math.sin(Math.PI * u) * (1 - 0.3 * u), z = o.hz + (pz - o.hz) * c, gone = 1 - sm((t - T0 - T1) / 0.35);
        if (gone > 0) { this.put(x, y, z, 2.1 * out(Math.min(1, t / 0.12)) * (1 - 0.35 * c), 1, 0.6, 0.06, gone); }
        (o.tr || (o.tr = [])); if (u > 0 && u < 1) o.tr.push([x, y, z, 0]); for (const p of o.tr) p[3] += dt; o.tr = o.tr.filter(p => p[3] < 0.4); o.tr.forEach((p, i) => { if (i % 2 === 0) this.put(p[0], p[1], p[2], 0.75 * (1 - p[3] / 0.4), 1, 0.62, 0.08, 0.6 * (1 - p[3] / 0.4)); });
        const l = t - T0 - T1; m.fill = clamp((l + 0.06) / 0.4, 0, 1); m.flash = l > 0 ? Math.exp(-l * 3.2) : 0;
        if (t > 2.5) o.done = true;
      } }
    if (this.S.run.some(o => o.done)) this.S.run = this.S.run.filter(o => !o.done);
    this.lights.geometry.instanceCount = this.n; this.lights.visible = this.n > 0; if (this.n) for (const a of [this.A, this.C, this.K]) a.needsUpdate = true;
    this.S.bits = this.S.bits.filter(p => (p.t += dt) < p.L); this.S.bits.forEach((p, i) => { p.vy -= 15 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; if (p.y < p.f) { p.y = p.f; p.vy *= -0.36; p.vx *= 0.6; p.vz *= 0.6; p.w *= 0.6; } p.r += p.w * dt;
      this.sh.setMatrixAt(i, M.compose(v.set(p.x, p.y, p.z), q.setFromEuler(e.set(p.r, p.r * 0.7, 0)), s.setScalar(p.s * clamp((p.L - p.t) / 0.3, 0, 1) + 1e-4))); });
    this.sh.count = this.S.bits.length; this.sh.visible = this.S.bits.length > 0; if (this.S.bits.length) this.sh.instanceMatrix.needsUpdate = true;
    for (const m of this.marks) { const b = m.cr.beat, on = beat > b - 5 && beat < b + 9; m.g.visible = on; if (!on) continue;
      if (m.cr.taken && !this.S.run.some(o => o.mark === m)) { m.fill = 1; m.flash = 0; }          // (come back to after a fall: it is still filled)
      const k = sm((beat - (b - 5)) / 1.2); m.g.scale.setScalar(Math.max(0.001, k)); m.u.uF.value = m.fill || 0; m.u.uG.value = m.flash || 0; }
  }
}
