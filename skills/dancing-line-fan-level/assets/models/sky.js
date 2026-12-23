// What stands behind a level: the sky, clouds, far hills, water, a boat, towers with lit windows.
// One rule holds them together: whatever is far takes on the colour of the air. SKIES keeps that colour for each hour; give the
// same `kind` to the sky, the hills and the scene's fog, and the join between them is gone.
import * as THREE from 'three';
import { once, model, mesh, paint, canvasTex, tween, rngOf, fuse, V3, clamp, lerp, smooth } from './core.js';
import { prop, Parts, kit, geo } from './parts.js';

// top, a hand above the horizon, horizon (= the air: use it for the fog), below the horizon, the light round the sun, the clouds
export const SKIES = {
  day: { top: 0x2b78d6, mid: 0x7db9ea, air: 0xd3e8f0, low: 0xa9cadb, sun: 0xfff2d0, cloud: 0xffffff, dir: [0.5, 0.5, -0.7], stars: 0 },
  dusk: { top: 0x3b3a7c, mid: 0xb0668f, air: 0xf6b08c, low: 0x8d6a92, sun: 0xffb070, cloud: 0xff9f9a, dir: [0.35, 0.1, -0.93], stars: 0.25 },
  night: { top: 0x070b20, mid: 0x14224a, air: 0x27406e, low: 0x0c1630, sun: 0x9db8ff, cloud: 0x2c4272, dir: [-0.4, 0.42, -0.8], stars: 1 },
};
const all = (k) => Object.values(SKIES).map(s => s[k]), C = (c) => new THREE.Color(paint(c));
const NOISE = `float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n1(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
  float fb(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n1(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }`;

// The sky: a dome to be kept round the camera (sky.position.copy(camera.position) every frame). { kind, clouds: 0-1, radius }
// Draw it first (renderOrder -10), keep it out of the fog, and give camera.far more than the radius
export const makeSky = model('sky', { colors: { top: all('top'), mid: all('mid'), air: all('air'), low: all('low'), sun: all('sun'), cloud: all('cloud') }, tags: ['sky', 'backdrop'] }, (o) => {
  const k = SKIES[o.kind ?? 'day'], U = { uTop: { value: C(k.top) }, uMid: { value: C(k.mid) }, uAir: { value: C(k.air) }, uLow: { value: C(k.low) }, uSun: { value: C(k.sun) }, uCloud: { value: C(k.cloud) }, uDir: { value: V3(...k.dir).normalize() }, uStars: { value: k.stars }, uC: { value: o.clouds ?? 0.5 }, uT: { value: (o.seed ?? 1) * 37 }, uDisc: { value: o.kind === 'night' ? 1 : 0 } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uTop, uMid, uAir, uLow, uSun, uCloud, uDir; uniform float uStars, uC, uT, uDisc; varying vec3 vD; ${NOISE}
      void main() { vec3 d = normalize(vD); float h = d.y, s = max(dot(d, uDir), 0.0);
        vec3 c = mix(uAir, uMid, smoothstep(0.0, 0.2, h)); c = mix(c, uTop, smoothstep(0.12, 0.75, h)); c = mix(c, uLow, smoothstep(0.0, -0.45, h));
        c += uSun * (0.10 * pow(s, 4.0) + 0.30 * pow(s, 40.0));                                                  // the light spreads wide and thin, then close and strong
        vec3 g = d * 130.0, i = floor(g), w = vec3(h1(i.xy + i.z * 17.3), h1(i.yz + i.x * 11.7), h1(i.zx + i.y * 23.1)), o = fract(g) - 0.25 - 0.5 * w; float q = h1(i.xz + i.y * 7.7);      // stars: scattered, a few bright among many faint
        c += step(0.86, q) * uStars * exp(-dot(o, o) * 60.0) * (0.22 + 1.6 * pow(w.x, 7.0)) * (0.75 + 0.25 * sin(uT * 2.0 + q * 900.0)) * smoothstep(0.03, 0.3, h) * mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.9, 0.78), w.y);
        float disc = smoothstep(0.9988, 0.9991, s); c = mix(c, uSun * mix(1.0, 0.86 + 0.14 * n1(d.xy * 60.0), uDisc) + 0.15, disc);
        if (h > 0.0 && uC > 0.0) { vec2 p = d.xz / (h + 0.16) * 1.15 + uT * 0.006; float f = fb(p + 0.6 * fb(p * 0.7)), a = smoothstep(0.68 - 0.34 * uC, 0.9 - 0.3 * uC, f) * smoothstep(0.03, 0.22, h);
          float under = clamp((fb(p + uDir.xz * 0.22) - f) * 3.0 + 0.35, 0.0, 1.0);                               // thicker toward the sun: this side is in its own shadow
          c = mix(c, mix(uCloud + uSun * 0.12 * s, mix(uCloud, uMid, 0.55), under), a * 0.85); }
        gl_FragColor = vec4(c + (h1(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
        #include <colorspace_fragment>
      }` });
  const b = new THREE.Mesh(new THREE.SphereGeometry(o.radius ?? 400, 40, 24), m); b.frustumCulled = false; b.renderOrder = -10;
  return { g: b, update(dt, t) { U.uT.value = (o.seed ?? 1) * 37 + t; } }; });

// a towering summer cloud: soft round puffs on a flat foot, lit from above, blue-grey below. A picture that always faces the camera:
// stand it far off, low over the horizon, three or four of different widths. { width }
const cloudTex = (v) => once('cumulus' + v, () => canvasTex(512, 320, (g, W, H) => { const r = rngOf(616 + v * 41), base = H * 0.86, c = 0.3 + r() * 0.4;
  for (let i = 0; i < 110; i++) { const u = r(), bulk = Math.sin(Math.PI * u) * (0.55 + 0.45 * Math.exp(-((u - c) ** 2) * 18)), R = (12 + r() * 26) * (0.5 + bulk), x = W * (0.1 + 0.8 * u), y = Math.min(base - R * 0.55, base - R * 0.3 - bulk * r() * H * 0.56);
    const q = g.createRadialGradient(x, y, R * 0.45, x, y, R); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 46; i++) { const x = W * (0.12 + 0.76 * r()), y = base - r() * r() * H * 0.5, R = 12 + r() * 26, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(160,182,218,.26)'); q.addColorStop(1, 'rgba(160,182,218,0)'); g.fillStyle = q; g.fillRect(x - R, y - R * 0.6, R * 2, R * 1.6); }      // folds in the shade
  const s = g.createLinearGradient(0, H * 0.35, 0, base); s.addColorStop(0, 'rgba(168,190,224,0)'); s.addColorStop(1, 'rgba(146,168,208,.62)'); g.fillStyle = s; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-out'; const q = g.createLinearGradient(0, base - 16, 0, base + 6); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = q; g.fillRect(0, base - 16, W, H); }));
export const makeCloud = model('cloud', { colors: { cloud: 0xfffffe }, tags: ['sky', 'backdrop'] }, (o, r) => { const W = o.width ?? 12, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex((o.seed ?? 1) % 5), color: paint(0xfffffe), transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  s.scale.set(W, W * (0.5 + r() * 0.14), 1); s.center.set(0.5, 0.14); s.renderOrder = -8; const g = new THREE.Group(); g.add(s); return g; });

// Hills all round, one range behind the other, each a step nearer the colour of the air, mist lying at their feet.
// { kind, near, far (metres), rows, peak: 0 round hills .. 1 sharp mountains with snow }
const HILL = { day: 0x4f8a5a, dusk: 0x4a3a66, night: 0x101c38 };
export const makeFarHills = model('farHills', { colors: { hill: Object.values(HILL), air: all('air') }, tags: ['backdrop', 'outdoor'] }, (o) => {
  const kind = o.kind ?? 'day', K = SKIES[kind], near = o.near ?? 110, far = o.far ?? 330, rows = o.rows ?? 4, peak = o.peak ?? 0, sd = o.seed ?? 1, P = [], CO = [], I = [], hill = C(HILL[kind]), air = C(K.air), lit = C(K.sun), L = V3(...K.dir).setY(0.6).normalize(), c = new THREE.Color(), snow = C(kind === 'night' ? 0x9fb4e0 : 0xf6faff);
  const wave = (a, f, p) => Math.sin(a * f + p) + 0.5 * Math.sin(a * f * 2.0 + p * 2.3) + 0.27 * Math.sin(a * Math.round(f * 3.7) + p * 4.1), N = 288, M = 9;
  for (let q = 0; q < rows; q++) { const t = rows > 1 ? q / (rows - 1) : 0, R = lerp(near, far, t), D = R * 0.24, H = R * (0.1 + 0.05 * t) * (1 + peak * 0.9), p = sd * 1.7 + q * 2.6, at = P.length / 3;
    // height at angle a, u across the range (0 its near foot, 1 the far side): crest, spurs running down from it, folds
    const y = (a, u) => { const e = Math.sin(Math.PI * Math.min(1, u * 0.62)), n = 0.62 + 0.2 * wave(a, 5 + q, p) + 0.09 * wave(a, 17 + q * 2, p * 3), s = Math.abs(((a * (22 + q * 5) / Math.PI + 0.3 * Math.sin(a * 13 + p) + u * 0.5) % 1 + 1) % 1 - 0.5) * 2; return H * Math.max(0.1, n) * Math.pow(e, 1.25 - 0.25 * peak) * (1 + (s - 0.5) * (0.26 + 0.3 * peak) * Math.sin(Math.PI * u)); };
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; for (let j = 0; j <= M; j++) { const u = j / M, d = R + u * D, h = y(a, u); P.push(Math.cos(a) * d, h - R * 0.012, Math.sin(a) * d);
      const e = 0.004, dt = (y(a + e, u) - y(a - e, u)) / (2 * e * d), dr = (y(a, Math.min(1, u + 0.04)) - y(a, Math.max(0, u - 0.04))) / (0.08 * D), n = V3(-dr * Math.cos(a) + dt * Math.sin(a), 1, -dr * Math.sin(a) - dt * Math.cos(a)).normalize(), li = clamp(n.dot(L));
      c.copy(hill).multiplyScalar(0.55 + 0.6 * li).lerp(lit, 0.16 * li * li); if (peak > 0.4) c.lerp(snow, smooth((h / H - 0.62 + 0.12 * Math.sin(a * 90)) * 5) * (0.45 + 0.55 * li)); c.lerp(air, clamp(0.3 + 0.5 * t + 0.55 * (1 - smooth(h / H * 2.2)))); CO.push(c.r, c.g, c.b); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const v = at + i * (M + 1) + j; I.push(v, v + 1, v + M + 1, v + 1, v + M + 2, v + M + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(CO, 3)); g.setIndex(I);
  const h = mesh(g, once('hillM', () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false, side: THREE.DoubleSide })), 0, 0, 0, false); h.receiveShadow = false; h.frustumCulled = false; h.renderOrder = -9; return h; });

// Water is a mirror first and a colour second: looked at along the surface it is the sky, looked at from above its own depth shows.
// { width, depth, round: a pool with a soft uneven edge, kind }. react(kind, strength, at): rings spread from `at` (a world position)
const DEEP = { day: 0x1d6f86, dusk: 0x2c2f5e, night: 0x071330 };
export const makeWater = model('water', { colors: { deep: Object.values(DEEP), top: all('top'), air: all('air'), sun: all('sun') }, tags: ['water', 'outdoor', 'ground'] }, (o) => {
  const kind = o.kind ?? 'day', K = SKIES[kind], W = o.width ?? 16, D = o.depth ?? 12, hits = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 9, 0)); let n = 0;
  const U = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 }, uDeep: { value: C(DEEP[kind]) }, uTop: { value: C(K.mid) }, uAir: { value: C(K.air) }, uSun: { value: C(K.sun) }, uDir: { value: V3(...K.dir).normalize() }, uSize: { value: new THREE.Vector2(W, D) }, uRound: { value: o.round ? 1 : 0 }, uSeed: { value: o.seed ?? 1 } }]); U.uHit = { value: hits };
  const m = new THREE.ShaderMaterial({ fog: true, transparent: !!o.round, uniforms: U,
    vertexShader: `varying vec3 vW; varying vec2 vL; uniform vec2 uSize;
      #include <fog_pars_vertex>
      void main() { vL = position.xz / uSize * 2.0; vW = (modelMatrix * vec4(position, 1.0)).xyz; vec4 mvPosition = viewMatrix * vec4(vW, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uT, uRound, uSeed; uniform vec3 uDeep, uTop, uAir, uSun, uDir; uniform vec4 uHit[4]; varying vec3 vW; varying vec2 vL; ${NOISE}
      #include <fog_pars_fragment>
      float hgt(vec2 p) { return n1(p * 0.9 + uT * vec2(0.25, 0.12)) + 0.5 * n1(p * 2.1 - uT * vec2(0.18, 0.3)) + 0.2 * n1(p * 5.0 + uT * 0.4); }
      void main() { vec2 p = vW.xz; float e = 0.06, edge = 1.0; if (uRound > 0.5) edge = 1.0 - length(vL) - 0.10 * (n1(vL * 2.6 + uSeed * 9.0) + 0.4 * n1(vL * 9.0 + uSeed)); if (edge < 0.0) discard;
        vec3 V = normalize(vW - cameraPosition); float dist = length(vW - cameraPosition), calm = 0.10 / (1.0 + dist * 0.02);
        vec2 s = vec2(hgt(p + vec2(e, 0.0)) - hgt(p - vec2(e, 0.0)), hgt(p + vec2(0.0, e)) - hgt(p - vec2(0.0, e))) / (2.0 * e) * calm;
        float ring = 0.0; for (int i = 0; i < 4; i++) { vec2 q = p - uHit[i].xy; float d = length(q), a = uHit[i].z, w = exp(-pow(max(abs(d - a * 3.4) * 1.5, 0.0001), 2.0)) * exp(-a * 1.5) * uHit[i].w; ring += w * (0.5 + 0.5 * cos((d - a * 3.4) * 7.0)); s += q / max(d, 0.05) * sin((d - a * 3.4) * 7.0) * w * 0.5; }
        vec3 N = normalize(vec3(-s.x, 1.0, -s.y)), R = reflect(V, N); R.y = abs(R.y); float f = 0.06 + 0.94 * pow(1.0 - clamp(dot(-V, N), 0.0, 1.0), 4.0);
        vec3 sky = mix(uAir, uTop, smoothstep(0.0, 0.55, R.y)); sky = mix(sky, uAir * 1.04, smoothstep(0.55, 0.75, fb(R.xz / (R.y + 0.3) * 1.4 + uT * 0.01)) * 0.55);
        float shore = uRound > 0.5 ? 1.0 - smoothstep(0.0, 0.32, edge) : 0.0; vec3 deep = mix(uDeep, mix(uDeep, uAir, 0.42), shore * 0.8) * (0.86 + 0.28 * n1(p * 0.35 + 3.0));
        vec3 c = mix(deep, sky, clamp(f + 0.12, 0.0, 1.0)); c += uSun * (pow(max(dot(R, uDir), 0.0), 260.0) * 1.4 + pow(max(dot(R, uDir), 0.0), 18.0) * 0.12); c += uAir * ring * 0.45;
        if (uRound > 0.5) c = mix(c, uAir, (smoothstep(0.045, 0.02, edge + 0.012 * sin(uT * 1.4 + n1(p) * 6.0))) * 0.5);      // the thin bright line where it wets the bank
        gl_FragColor = vec4(c, uRound > 0.5 ? smoothstep(0.0, 0.02, edge) : 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
  const w = mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), m, 0, 0.02, 0, false); w.receiveShadow = false; w.renderOrder = 2;
  return { g: w, update(dt, t) { U.uT.value = t; for (const h of hits) h.z += dt; }, react(kind, k = 1, at) { const p = at ?? w.getWorldPosition(V3()); hits[n++ % 4].set(p.x, p.z, 0, k); } }; });

// a rowing boat of overlapping planks, its oars laid in: it floats with its keel under y = 0, so stand it in water ({ dry: true } sets it on its keel)
const boatAt = (t, s) => { const w = 0.62 * (t < 0.45 ? lerp(0.74, 1, smooth(t / 0.45)) : Math.pow(1 - Math.pow((t - 0.45) / 0.55, 2.1), 0.8)), k = -0.17 + 0.5 * Math.pow(Math.max(0, t - 0.66) / 0.34, 2.4), top = 0.3 + 0.2 * Math.pow(t, 3) + 0.05 * (1 - t); return [Math.max(0, w) * Math.pow(Math.sin(s * Math.PI / 2), 0.62), lerp(k, top, Math.pow(s, 1.35)), (t - 0.48) * 3.5]; };
const planks = (side, out, lo, hi, lap = 0) => { const P = [], I = [], N = 26, M = 3; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const a = boatAt(i / N, lerp(lo, hi, j / M)); P.push(side * (a[0] + out + lap * (1 - j / M)), a[1] - (j ? 0 : lap * 0.4), a[2]); } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const v = i * (M + 1) + j, q = [v, v + 1, v + M + 1, v + 1, v + M + 2, v + M + 1]; I.push(...((side > 0) === (out + lap > 0.01) ? [q[0], q[1], q[2], q[3], q[4], q[5]] : [q[0], q[2], q[1], q[3], q[5], q[4]])); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
export const makeRowboat = prop('rowboat', 1.6, { colors: { hull: 0x3f7f9a, band: 0xf2ead8, wood: 0xb98552, oar: 0xd8b07a }, tags: ['water', 'outdoor', 'street'] }, (o, r) => { const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
  b.add(kit('rowboat', (k) => { const HULL = 0x3f7f9a, WD = 0xb98552, OAR = 0xd8b07a, n = 6;
    for (const s of [-1, 1]) { for (let i = 0; i < n; i++) k.add('w', planks(s, 0.02, i / n, (i + 1) / n + 0.02, 0.018), i === n - 1 ? 0xf2ead8 : HULL); k.add('w', planks(s, 0, 0, 1), WD);
      const rail = [], stringer = []; for (let i = 0; i <= 14; i++) { const a = boatAt(i / 14, 1), q = boatAt(i / 14 * 0.86, 0.72); rail.push([s * (a[0] + 0.012), a[1] + 0.01, a[2]]); stringer.push([s * (q[0] - 0.015), q[1], q[2]]); } k.add('w', once(['bt1', s], () => tubeOf(rail, 0.034)), WD); k.add('w', once(['bt2', s], () => tubeOf(stringer, 0.02)), WD); }
    for (let i = 1; i < 9; i++) { const t = 0.06 + i * 0.095, w = []; for (let j = -8; j <= 8; j++) { const a = boatAt(t, Math.abs(j) / 8); w.push([Math.sign(j) * Math.max(0, a[0] - 0.012), a[1] + 0.012, a[2]]); } k.add('w', tubeOf(w, 0.018, 24), 0x9c6c40); }                                        // the ribs
    { const w = []; for (let i = 0; i <= 12; i++) { const a = boatAt(0.55 + i / 12 * 0.45, 0); w.push([0, a[1] - 0.02, a[2]]); } const a = boatAt(1, 1); w.push([0, a[1] + 0.05, a[2] + 0.05]); k.add('w', tubeOf(w, 0.036), WD); k.bar('w', WD, [0, -0.19, boatAt(0, 0)[2]], [0, -0.19, boatAt(0.6, 0)[2]], 0.034); }      // keel and stem
    { const p = [], ix = []; for (let j = -8; j <= 8; j++) { const a = boatAt(0, Math.abs(j) / 8); p.push(Math.sign(j) * (a[0] + 0.02), a[1], a[2] - 0.01); } for (let j = 1; j < 16; j++) ix.push(0, j + 1, j); for (const f of [0, 1]) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(f ? ix.flatMap((v, i) => i % 3 ? [] : [ix[i], ix[i + 2], ix[i + 1]]) : ix); q.computeVertexNormals(); k.add('w', q, HULL, 0, 0, f ? 0.045 : 0); } }      // the flat stern
    for (const [t, y] of [[0.1, 0.17], [0.42, 0.15], [0.72, 0.2]]) { const a = boatAt(t, 0.8); k.box('w', WD, a[0] * 2 - 0.02, 0.035, 0.24, 0, y, a[2], 0, 0.012); } for (const x of [-0.18, 0, 0.18]) k.box('w', 0x9c6c40, 0.15, 0.02, 2, x, -0.09, -0.35, 0, 0.006);
    for (const s of [-1, 1]) { const a = boatAt(0.5, 1); k.bar('k', 0x8a8f96, [s * (a[0] + 0.01), a[1], a[2]], [s * (a[0] + 0.01), a[1] + 0.11, a[2]], 0.014, 6); k.bar('w', OAR, [s * 0.2, 0.24, -1.25], [s * 0.3, 0.32, 0.86], 0.021, 8); k.add('w', paddle(), OAR, s * 0.311, 0.335, 1.08, 0.04, s * 0.05, s * 0.3); }
    k.add('w', geo('btcoil', () => new THREE.TorusGeometry(0.11, 0.02, 6, 20).rotateX(Math.PI / 2)), 0xe8dcc0, 0, 0.23, 1.02); k.add('w', geo('btcoil'), 0xe8dcc0, 0.01, 0.265, 1.02, 0, 1, 0, 0.86); }, 0));
  if (!o.dry) { const p = [], ix = []; for (let i = 0; i <= 20; i++) { const t = i / 20; let s = 0; while (s < 1 && boatAt(t, s)[1] < 0.12) s += 0.04; const a = boatAt(t, s); p.push(-a[0], 0.12, a[2], a[0], 0.12, a[2]); if (i) { const v = i * 2; ix.push(v - 2, v, v - 1, v - 1, v, v + 1); } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(ix); const lid = mesh(q, once('btlid', () => new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })), 0, 0, 0, false); lid.renderOrder = 1; b.add(lid); }      // an unseen lid: the water, drawn after it, stays out of the boat
  const lift = o.dry ? 0.225 : 0; b.position.y = lift; const ph = r() * 6;
  return { g, update(dt, t) { if (o.dry) return; b.position.y = 0.025 * Math.sin(t * 1.2 + ph); b.rotation.z = 0.03 * Math.sin(t * 0.9 + ph); b.rotation.x = 0.015 * Math.sin(t * 1.1); }, react() { tween(1.6, k => { b.rotation.z = 0.12 * Math.sin(k * 14) * (1 - k); if (!o.dry) b.position.y = -0.05 * Math.sin(k * 11) * (1 - k); }); } }; });
const tubeOf = (pts, q, seg = 28) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p))), seg, q, 6);
const paddle = () => geo('btpad', () => { const q = new THREE.SphereGeometry(1, 12, 10); q.scale(0.075, 0.014, 0.25); return q; });

// Towers at night, for the far side of a level: a handful of heights, windows lit by the room and not by the pixel, a thing or two on every roof.
// { count, width, height }. From above they are seen roof first, so the roofs have to be good
const WALL = [0x3a4468, 0x4a4466, 0x2f4a62, 0x584a5e];
const winTex = (v, on) => once('tower' + v + on, () => { const t = canvasTex(256, 256, (g, W) => { const r = rngOf(90 + v * 13); g.fillStyle = on ? '#0c1020' : '#fff'; g.fillRect(0, 0, W, W); const nx = [8, 6, 4, 8][v], ny = 8, a = W / nx, b = W / ny;
  for (let y = 0; y < ny; y++) { let hue = 0, lit = 0; if (!on) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, y * b, W, 2); } for (let x = 0; x < nx; x++) { if (r() < 0.55) { lit = r() < 0.42; hue = r(); } const X = x * a + a * 0.17, Y = y * b + b * 0.2, w = a * (v === 2 ? 0.86 : 0.66), h = b * (v === 1 ? 0.68 : 0.52); const k = 0.55 + r() * 0.45;
    if (!on) { g.fillStyle = '#39435c'; g.fillRect(X, Y, w, h); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(X, Y + h, w, 2); } else if (lit) { const c = hue < 0.6 ? [255, 186, 112] : hue < 0.85 ? [255, 224, 178] : [170, 214, 255]; g.fillStyle = `rgb(${c.map(q => Math.round(q * k))})`; g.fillRect(X, Y, w, h); g.fillStyle = 'rgba(40,14,20,.5)'; if (r() < 0.5) g.fillRect(X, Y, w * (0.2 + r() * 0.3), h); else g.fillRect(X, Y, w, h * r() * 0.5); }
    if (v !== 2) { g.fillStyle = on ? '#0c1020' : '#8d94a8'; g.fillRect(X + w / 2 - 1, Y, 2, h); } } } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
export const makeTowers = model('towers', { colors: { wall: WALL, light: 0xff4a4a }, tags: ['street', 'night', 'backdrop', 'tall'] }, (o, r) => { const n = o.count ?? 7, W = o.width ?? 14, H = o.height ?? 16, g = new THREE.Group(), side = Math.ceil(Math.sqrt(n)), cell = W / side, roof = new Parts(0);
  const M = (v, c) => once('towerM' + v + c, () => new THREE.MeshStandardMaterial({ color: paint(WALL[c]), map: winTex(v, 0), emissive: 0xffffff, emissiveMap: winTex(v, 1), emissiveIntensity: 1.1, roughness: 0.7 }));
  const slots = Array.from({ length: side * side }, (_, i) => i).sort(() => r() - 0.5).slice(0, n);
  slots.forEach((s, i) => { const v = Math.floor(r() * 4), c = Math.floor(r() * 4), w = cell * (0.56 + r() * 0.24), d = cell * (0.56 + r() * 0.24), F = Math.max(3, Math.round(H * (i === 0 ? 1 : 0.3 + r() * r() * 0.6) / 0.75)), h = F * 0.75, x = (s % side - (side - 1) / 2) * cell + (r() - 0.5) * cell * 0.16, z = (Math.floor(s / side) - (side - 1) / 2) * cell + (r() - 0.5) * cell * 0.16, col = WALL[c];
    const b = new THREE.BoxGeometry(w, h, d), uv = b.attributes.uv, nn = b.attributes.normal, nx = [8, 6, 4, 8][v], ox = Math.floor(r() * nx) / nx, oy = Math.floor(r() * 8) / 8;
    for (let j = 0; j < uv.count; j++) { if (Math.abs(nn.getY(j)) > 0.5) uv.setXY(j, 0.002, 0.998); else { const len = Math.abs(nn.getX(j)) > 0.5 ? d : w; uv.setXY(j, uv.getX(j) * Math.max(1, Math.round(len / (v === 2 ? 1.1 : 0.62))) / nx + ox + (nn.getX(j) + nn.getZ(j) < 0 ? 3 / nx : 0), uv.getY(j) * F / 8 + oy); } }
    g.add(mesh(b, M(v, c), x, h / 2, z));
    roof.box('t', 0x59607a, w - 0.12, 0.05, d - 0.12, x, h + 0.02, z); for (const q of [-1, 1]) { roof.box('m', col, w + 0.08, 0.26, 0.1, x, h + 0.1, z + q * d / 2); roof.box('m', col, 0.1, 0.26, d + 0.08, x + q * w / 2, h + 0.1, z); }
    const a = r() * 6; roof.box('m', 0x8a90a6, w * 0.34, 0.6, d * 0.3, x - w * 0.18, h + 0.32, z + d * 0.14); for (let j = 0; j < 3; j++) { roof.box('s', 0xaab0c0, 0.26, 0.2, 0.2, x + w * 0.2, h + 0.16, z + (j - 1) * 0.3); roof.add('m', geo('towfan', () => new THREE.CylinderGeometry(0.075, 0.075, 0.02, 12)), 0x3a4056, x + w * 0.2, h + 0.27, z + (j - 1) * 0.3); }
    if (r() < 0.4) { const tx = x + w * 0.1 * Math.cos(a), tz = z - d * 0.24; for (const [p, q] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) roof.bar('m', 0x4a4038, [tx + p * 0.15, h, tz + q * 0.15], [tx + p * 0.13, h + 0.4, tz + q * 0.13], 0.02, 5); roof.add('m', geo('towtank', () => new THREE.CylinderGeometry(0.24, 0.24, 0.5, 14)), 0x8a6a54, tx, h + 0.65, tz); roof.add('m', geo('towcone', () => new THREE.ConeGeometry(0.28, 0.2, 14)), 0x5a4a48, tx, h + 1, tz); }
    if (i === 0 || F > 14) { roof.bar('m', 0x9aa0b4, [x, h, z], [x, h + 1.7, z], 0.03, 5); roof.bar('m', 0x9aa0b4, [x - 0.2, h + 1.1, z], [x + 0.2, h + 1.1, z], 0.015, 4); roof.add('e', geo('towred', () => new THREE.SphereGeometry(0.06, 8, 6)), 0xff4a4a, x, h + 1.72, z); } });
  g.add(roof.group()); return fuse(g); });
