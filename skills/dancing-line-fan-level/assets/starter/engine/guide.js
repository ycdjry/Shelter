// The guide line (settings), drawn as the official game draws it: measured from recordings of its levels, as parts of the
// line's own width. A thin broken line lies on the way, long dash, short dash; at every corner a small broken square; the
// line eats it up as it comes. A corner taken right on the beat turns its square into a plain yellow one, that grows and fades under
// the line. No glow, no colour but black or white: white on dark ground, black on light.
//
// Which of the two is not set anywhere. One ink cannot be seen on every ground, and nobody looks at every metre of a level.
// So a few times a second a small copy of the finished picture is read back (without waiting for it), the ground beside
// every piece of the way is looked up in it, and the piece takes the ink that stands out more there.
import * as THREE from 'three';

const U = 1.18;                                                       // the square's side, corner to corner (in line widths; so are the next four)
const THICK = 0.19, DOT = 0.24, FINE = 0.14, LONG = 2.06, SHORT = 0.56, GAP = 0.1, CLEAR = 0.95;      // CLEAR: where the broken line stops before a corner
const LEG = 9, AHEAD = 12, UP = 0.05, W = 128, H = 72;                         // LEG in line widths; beats, metres, the small copy's size
const ALPHA = { black: 0.88, white: 1 }, STAY = 0.3, EVEN = 0.53;                // STAY: so much better must the other ink be before the line changes to it on its way: one ink, as long as it can be seen. EVEN: ground as light as this suits both (0..1)
const HIT = { s: 0.47, from: 1.35, to: 5.2, colour: 0xe8e41c };       // the yellow square: seconds, its side at first and at last
const v = new THREE.Vector3();

// flat rectangles in one geometry: [x, z, wide, deep]
function sheets(R) {
  const p = new Float32Array(R.length * 18); let k = 0;
  for (const [x, z, a, b] of R) for (const [i, j] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]) { p[k++] = x + i * a / 2; p[k++] = 0; p[k++] = z + j * b / 2; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.computeBoundingSphere(); return g;
}
function square(w) {
  const R = [], h = U * w / 2, side = U * w, d = 0.17 * w, step = (side - DOT * w) / 4;
  for (const i of [-1, 1]) { for (const j of [-1, 1]) R.push([i * h, j * h, DOT * w, DOT * w]); for (const n of [-1, 0, 1]) { R.push([n * step, i * h, d, FINE * w]); R.push([i * h, n * step, FINE * w, d]); } }
  return R;
}
// the dashes of a piece `len` long, from its middle outward so that both ends look alike; what reaches into CLEAR is cut off
function dashes(len, w, from, to) {
  const R = [], add = (m, l) => { for (const s of m ? [-1, 1] : [1]) { const a = Math.max(from, len / 2 + s * m - l / 2), b = Math.min(to, len / 2 + s * m + l / 2); if (b - a > 0.12 * w) R.push([(a + b) / 2, b - a]); } };
  const S = SHORT * w, L = LONG * w, G = GAP * w; add(0, S); for (let e = S / 2, long = true; e < len / 2; long = !long) { const l = long ? L : S; add(e + G + l / 2, l); e += G + l; } return R;
}
// lying on the ground, and a hand's breadth nearer to the eye than it is: blades of grass and flat stones do not cover it
const vertexShader = `uniform float lift; varying float vAt; void main(){ vec4 w = modelMatrix * vec4(position, 1.0), e = viewMatrix * w; vAt = w.x + w.z; gl_Position = projectionMatrix * e;
  vec4 n = projectionMatrix * vec4(e.xyz * (1.0 - lift / length(e.xyz)), 1.0); gl_Position.z = n.z / n.w * gl_Position.w; }`;
const fragmentShader = `uniform vec3 ink; uniform float k, cut; varying float vAt; void main(){ if (vAt < cut) discard; gl_FragColor = vec4(ink, k); }`;
const paint = (lift) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, uniforms: { ink: { value: new THREE.Color(0) }, k: { value: 0 }, cut: { value: -1e9 }, lift: { value: lift } } });

export class Guide {
  // P: the route (path.js). yAt: how high it runs at a beat. w: the line's width
  constructor(scene, P, yAt, w) {
    this.P = P; this.w = w; this.g = new THREE.Group(); this.g.visible = false; this.busy = false; this.last = -1e9; this.at = 0; this.rt = null; this.px = new Uint8Array(W * H * 4); scene.add(this.g);
    const box = square(w), n = P.length - 1;
    // a bit: a stretch of a piece, short enough to lie on one ground (LEG), the last of a piece with the square at its end
    this.bits = []; for (let i = 0; i < n; i++) {
      const a = P[i], b = P[i + 1], X = b.x !== a.x, len = Math.abs(b.x - a.x) + Math.abs(b.z - a.z), T = THICK * w, end = i + 1 < n, all = dashes(len, w, i ? CLEAR * w : 0, end ? len - CLEAR * w : len), legs = Math.max(1, Math.round(len / (LEG * w)));
      for (let j = 0; j < legs; j++) {
        const f = len * j / legs, t = len * (j + 1) / legs, last = j === legs - 1, R = all.filter(([m]) => m >= f && (last || m < t)).map(([m, l]) => X ? [m, 0, l, T] : [0, m, T, l]); if (end && last) for (const [x, z, p, q] of box) R.push([x + (X ? len : 0), z + (X ? 0 : len), p, q]);
        const m = new THREE.Mesh(sheets(R.length ? R : [[0, 0, 0, 0]]), paint(0.45)); m.position.set(a.x, yAt(b.beat) + UP, a.z); m.renderOrder = 3; m.visible = false; this.g.add(m);
        this.bits.push({ n: i + 1, a, X, m, u: m.material.uniforms, f, t: end && last ? t + U * w : t, at: a.x + a.z, from: a.beat + (b.beat - a.beat) * f / len, to: a.beat + (b.beat - a.beat) * t / len, box: end && last ? b.x + b.z - U * w * 1.2 : 1e9, ink: null, now: null, k: 0, gone: false });
      }
    }
    const flat = sheets([[0, 0, 1, 1]]); this.hits = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(flat, paint(0.4)); m.material.uniforms.ink.value.set(HIT.colour); m.renderOrder = 2; m.visible = false; this.g.add(m); return { m, t: 1e9 }; }); this.nHit = 0;
  }
  // corner n of the route was taken: at (x, y, z). clean: right on the beat; only then the yellow square comes
  hit(n, x, y, z, clean = true) { for (const s of this.bits) if (s.n === n) s.gone = true; if (!clean || !this.g.visible) return; const h = this.hits[this.nHit++ % this.hits.length]; h.t = 0; h.m.position.set(x, y + UP * 0.6, z); }
  // once a frame, before the picture is drawn. head: where the line is
  update(b, on, dt, head) {
    this.g.visible = on; if (!on) return; if (b < this.at - 0.5) { for (const s of this.bits) { s.ink = s.now = null; s.k = 0; s.gone = false; } for (const h of this.hits) h.t = 1e9; } this.at = b;
    for (const s of this.bits) {
      s.m.visible = !s.gone && s.to > b - 0.4 && s.from < b + AHEAD; if (!s.m.visible) continue;
      const want = s.ink && s.now === s.ink ? 1 : 0; s.k += Math.sign(want - s.k) * Math.min(Math.abs(want - s.k), dt / 0.12);      // (it goes out in the old ink and comes back in the new one: no grey in between)
      if (s.k <= 0 && s.ink) { s.now = s.ink; s.u.ink.value.setScalar(s.ink === 'white' ? 1 : 0.004); } s.u.k.value = s.now ? s.k * ALPHA[s.now] : 0;
      // the broken line is eaten a line's width before the head; the square waits for the line itself
      s.u.cut.value = Math.min(head.x + head.z + this.w * 1.1, s.box);
    }
    for (const h of this.hits) { h.t += dt; const k = h.t / HIT.s; h.m.visible = k < 1; if (k < 1) { h.m.scale.setScalar(this.w * (HIT.from + (HIT.to - HIT.from) * k ** 1.4)); h.m.material.uniforms.k.value = 0.95 * (1 - k ** 1.6); } }
  }
  // once a frame, after the picture is drawn
  look(renderer, post, cam, now, head) {
    if (!this.g.visible || this.busy || now - this.last < 160) return; this.last = now; this.busy = true;
    this.rt ||= new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }); post.copy(this.rt);
    const spots = []; for (const s of this.bits) {
      if (!s.m.visible) continue; const y = s.m.position.y, L = [];           // (the ground to both sides of the piece and round its square, where the picture shows it)
      for (let i = 0; i < 7; i++) for (const o of [-1.1, 1.1]) {
        const d = s.f + (s.t - s.f) * (i + 0.5) / 7; if (s.at + d < head.x + head.z) continue; v.set(s.a.x + (s.X ? d : o * this.w), y, s.a.z + (s.X ? o * this.w : d)).project(cam);
        if (v.z < 1 && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98) L.push(((v.y * 0.5 + 0.5) * H | 0) * W + ((v.x * 0.5 + 0.5) * W | 0));
      }
      if (L.length > 2) spots.push([s, L]);
    }
    renderer.readRenderTargetPixelsAsync(this.rt, 0, 0, W, H, this.px).then(() => this.choose(spots)).catch(() => { for (const [s] of spots) s.ink ||= 'black'; }).finally(() => { this.busy = false; });
  }
  choose(spots) {
    if (!spots.length) return; let sum = 0, ink = null;
    for (const [s, L] of spots) { let g = 0; for (const i of L) { const p = this.px, j = i * 4; g += (0.2126 * p[j] + 0.7152 * p[j + 1] + 0.0722 * p[j + 2]) / 255; } s.ground = g / L.length; sum += s.ground; }
    // for black: how much more black stands out than white. The first piece keeps what it had, or takes what suits the whole
    const forBlack = (g) => (g - EVEN) * 2; ink = spots[0][0].ink || (forBlack(sum / spots.length) > 0 ? 'black' : 'white');
    for (const [s] of spots) { const d = forBlack(s.ground); if (ink === 'white' ? d > STAY : d < -STAY) ink = ink === 'white' ? 'black' : 'white'; s.ink = ink; }
  }
}
