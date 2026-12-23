// Paper, wood and straw: a room with sliding screens, a gate, a worship hall, lanterns.
import * as THREE from 'three';
import { rngOf as rng, once, mesh, mat, paint, canvasTex, tileTex, tween, glow, sphere, cyl, rbox, fuse, css, clamp } from './core.js';
import { PI, TAU, sin, cos, sph, bx, kit, prop, lerp, floor, rnd, geo as shape } from './parts.js';

const geo = (k, f) => once('jp' + k, f), lathe = (key, pts, seg = 32) => geo('lathe' + key, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg));
const DARK = 0x4e3220, WOOD = 0x8a5a34, BOX = () => geo('box', () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
// paper panes in a wooden lattice, lit from behind: three columns, six rows, a heavier frame
const shojiTex = () => once('shojiT', () => canvasTex(256, 512, (g, W, H) => {
    g.fillStyle = css(0xfff7e8); g.fillRect(0, 0, W, H);
    const r = rng(7301);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${226 + r() * 20},${206 + r() * 24},${170 + r() * 30},.18)`; g.fillRect(r() * W, r() * H, 1 + r() * 3, 4 + r() * 14); }   // the paper's fibres
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,240,210,0)'); gr.addColorStop(1, 'rgba(230,196,150,.32)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = css(0x7a5434);
    for (let k = 1; k < 3; k++) g.fillRect(Math.round(k * W / 3) - 3, 0, 6, H);
    for (let k = 1; k < 6; k++) g.fillRect(0, Math.round(k * H / 6) - 3, W, 6);
    g.fillStyle = css(0x563822); g.fillRect(0, 0, 12, H); g.fillRect(W - 12, 0, 12, H); g.fillRect(0, 0, W, 12); g.fillRect(0, H - 22, W, 22);
  }));

// a wall of sliding screens with posts, a head rail and plaster above, along x; +z faces the room. { length, open: which bay stands slid aside }
export const makeShojiWall = prop('shojiWall', 1.9, { colors: { posts: 0x4e3220, rails: 0x8a5a34, plaster: 0xeadcc0, paper: 0xfff7e8, lattice: [0x7a5434, 0x563822] }, tags: ['japan', 'room', 'tall', 'light'] }, (o) => {
  const L = (o.length ?? 9) / 1.9, open = o.open ?? -1, g = new THREE.Group(), B = BOX(), postM = mat(DARK, { r: 0.6 }), railM = mat(WOOD, { r: 0.55 }), plaster = mat(0xeadcc0, { r: 0.95 });
  const paper = mat(0xffffff, { r: 0.9, map: shojiTex(), e: 0xffe4b8, ei: 0.55, side: THREE.DoubleSide }); paper.emissiveMap = paper.map;
  const H = 2.85, HP = 1.95, box = (w, h, d, m, x, y, z, cast = true) => { const o = mesh(B, m, x, y, z, cast); o.scale.set(w, h, d); g.add(o); return o; };
  const n = Math.max(1, Math.round(L / 1.82)), bay = L / n;
  box(L + 0.2, 0.06, 0.24, railM, 0, 0, 0, false);                     // the sill the screens run in
  box(L + 0.2, 0.1, 0.22, railM, 0, HP, 0);                             // the head rail
  box(L + 0.2, H - HP - 0.1, 0.12, plaster, 0, HP + 0.1, -0.02);        // plaster above
  box(L + 0.24, 0.08, 0.26, railM, 0, H - 0.05, 0);                     // and the beam under the ceiling
  for (let k = 0; k <= n; k++) box(0.13, H, 0.13, postM, -L / 2 + k * bay, 0, 0);
  for (let k = 0; k < n; k++) {
    const x0 = -L / 2 + k * bay, pw = bay / 2 - 0.02;
    const pane = (x, z) => { const o = mesh(geo('shojiP' + pw.toFixed(2), () => new THREE.PlaneGeometry(pw, HP - 0.07).translate(0, (HP - 0.07) / 2, 0)), paper, x, 0.06, z, false); g.add(o); return o; };
    if (k === open) {                       // slid aside: both panes stacked at one end, the garden's light in the gap
      pane(x0 + pw / 2 + 0.04, 0.03); pane(x0 + pw / 2 + 0.08, -0.03);
      const gl = mesh(geo('shojiGap' + bay.toFixed(2), () => new THREE.PlaneGeometry(bay - pw - 0.1, HP - 0.1).translate(0, (HP - 0.1) / 2, 0)), mat(0xfff8e6, { e: 0xfff2d2, ei: 1.4, r: 1 }), x0 + pw + (bay - pw) / 2, 0.06, -0.25, false); g.add(gl);
    } else { pane(x0 + pw / 2 + 0.02, 0.03); pane(x0 + bay - pw / 2 - 0.02, -0.03); }
  }
  return { g: fuse(g) };
});

// a floor cushion, or a small stack: soft, tufted in the middle, tassels at the corners
const flat = () => shape('zab', () => { const g = new THREE.SphereGeometry(1, 40, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const R = Math.hypot(x, z) || 1e-6, m = Math.max(Math.abs(x), Math.abs(z)) / R, q = lerp(1, 1 / Math.max(m, 0.7), 0.9), e = Math.max(Math.abs(x), Math.abs(z)) * q; p.setXYZ(i, x * q * 0.5, Math.sign(y) * Math.pow(Math.abs(y), 0.75) * 0.095 * (1 - 0.45 * Math.pow(e, 5)) * (1 - 0.45 * Math.exp(-R * R / 0.03)) * (1 + 0.05 * sin(Math.atan2(z, x) * 14) * clamp(R * 1.6 - 0.5)), z * q * 0.5); } g.computeVertexNormals(); return g; });
export const makeFloorCushion = prop('floorCushion', 1.7, { colors: { cloth: [0x9a3a46, 0x3a5684, 0xc99a4a, 0x6e7e50, 0xb6586c], tassel: 0xf2e4c4 }, variants: 5, tags: ['japan', 'room', 'small', 'seat'] }, (o, r) => { const g = new THREE.Group(), n = o.count ?? 1, C = [0x9a3a46, 0x3a5684, 0xc99a4a, 0x6e7e50, 0xb6586c], L = [];
  for (let i = 0; i < n; i++) { const c = C[((o.seed ?? 1) + i * 2 - 1) % 5], q = kit('zab' + c, (k) => { k.add('c', flat(), c, 0, 0.095, 0); k.add('c', sph(8), 0xf2e4c4, 0, 0.15, 0, 0, 0, 0, 0.04, 0.018, 0.04); for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let j = 0; j < 4; j++) k.bar('c', 0xf2e4c4, [sx * 0.455, 0.09, sz * 0.455], [sx * (0.5 + 0.03 * sin(j * 2)), 0.02, sz * (0.5 + 0.03 * cos(j * 2.4))], 0.007, 4, 0.01); }, 0.05); q.position.set((r() - 0.5) * 0.1 * i, i * 0.165, (r() - 0.5) * 0.1 * i); q.rotation.y = (r() - 0.5) * 0.5; g.add(q); L.push(q); }
  return { g, react() { L.forEach((q, i) => tween(0.45, k => { const s = 1 - 0.35 * Math.exp(-7 * k) * cos(12 * k); q.scale.set(2 - s, s, 2 - s); }, i * 0.05)); } }; });

const sized = (o, s) => { o.scale.setScalar(s); return o; };
// a round low table with a teapot, two cups and a bowl of mandarins
export const makeLowTable = prop('lowTable', 1.9, { colors: { top: 0x8a5a34, legs: 0x4e3220, teapot: [0x4a6a5a, 0x7a4a3a, 0x3a4a6a] }, variants: 3, tags: ['japan', 'room', 'furniture'] }, (o) => {
  const g = new THREE.Group(), top = mat(WOOD, { r: 0.35 }), edge = mat(DARK, { r: 0.45 }), H = 0.36;
  g.add(mesh(cyl(0.78, 0.78, 0.05, 40), top, 0, H - 0.025, 0));
  g.add(mesh(cyl(0.795, 0.795, 0.03, 40), edge, 0, H - 0.055, 0, false));
  g.add(mesh(cyl(0.6, 0.6, 0.07, 32, true), edge, 0, H - 0.1, 0, false));
  for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; g.add(mesh(rbox(0.07, H - 0.06, 0.07, 0.02), edge, Math.cos(a) * 0.52, (H - 0.06) / 2, Math.sin(a) * 0.52)); }
  // the teapot: a squat glazed body, lid and knob, a spout and a cane handle over the top
  const glaze = mat([0x4a6a5a, 0x7a4a3a, 0x3a4a6a][((o.seed ?? 1) + 2) % 3], { r: 0.25 }), tp = new THREE.Group(); tp.position.set(-0.22, H, 0.12); g.add(tp);
  const body = mesh(sphere(16), glaze, 0, 0.1, 0); body.scale.set(0.15, 0.11, 0.15); tp.add(body);
  tp.add(mesh(cyl(0.08, 0.09, 0.025, 16), glaze, 0, 0.2, 0, false)); tp.add(sized(mesh(sphere(8), glaze, 0, 0.225, 0, false), 0.025));
  const sp = mesh(cyl(0.014, 0.03, 0.14, 8), glaze, 0.17, 0.13, 0, false); sp.rotation.z = -0.9; tp.add(sp);
  const hd = mesh(new THREE.TorusGeometry(0.11, 0.008, 6, 16, PI), mat(0x6a4a2a, { r: 0.6 }), 0, 0.2, 0, false); tp.add(hd);
  const cupM = mat(0xf2eee4, { r: 0.3 }), tea = mat(0x9aa84a, { r: 0.2 });
  for (const [x, z] of [[0.18, 0.3], [0.32, -0.12]]) { g.add(mesh(cyl(0.05, 0.04, 0.08, 14), cupM, x, H + 0.04, z, false)); g.add(mesh(cyl(0.045, 0.045, 0.005, 14), tea, x, H + 0.075, z, false)); }
  const bowl = mesh(sphere(14), mat(0xe8e2d4, { r: 0.4 }), 0.05, H + 0.02, -0.32, false); bowl.scale.set(0.17, 0.07, 0.17); g.add(bowl);
  const mand = mat(0xf2902a, { r: 0.55 }), leaf = mat(0x3e7a3a, { r: 0.6 });
  for (const [x, z] of [[0, -0.3], [0.1, -0.36], [0.06, -0.24]]) { const m = mesh(sphere(10), mand, x, H + 0.09, z, false); m.scale.set(0.055, 0.048, 0.055); g.add(m); g.add(sized(mesh(sphere(5), leaf, x + 0.01, H + 0.14, z, false), 0.014)); }
  return { g: fuse(g) };
});

// a standing paper lamp: four slim posts on little feet, paper sides with a lattice
export const makePaperLamp = prop('paperLamp', 1.9, { colors: { wood: 0x4e3220, light: 0xffc27a }, tags: ['japan', 'room', 'light'] }, (o) => {
  const g = new THREE.Group(), wd = mat(DARK, { r: 0.5 }), H = 1.05, S = 0.42;
  const paper = mat(0xffffff, { r: 0.9, map: shojiTex(), e: 0xffc27a, ei: 1.15, side: THREE.DoubleSide }); paper.emissiveMap = paper.map;
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.add(mesh(rbox(0.05, H, 0.05, 0.015), wd, x * S / 2, H / 2, z * S / 2)); g.add(mesh(rbox(0.09, 0.05, 0.09, 0.02), wd, x * S / 2, 0.025, z * S / 2, false)); }
  for (const y of [0.32, H - 0.03]) { g.add(mesh(rbox(S + 0.04, 0.035, 0.035, 0.01), wd, 0, y, S / 2, false)); g.add(mesh(rbox(S + 0.04, 0.035, 0.035, 0.01), wd, 0, y, -S / 2, false)); g.add(mesh(rbox(0.035, 0.035, S + 0.04, 0.01), wd, S / 2, y, 0, false)); g.add(mesh(rbox(0.035, 0.035, S + 0.04, 0.01), wd, -S / 2, y, 0, false)); }
  const pg = geo('andonP', () => new THREE.PlaneGeometry(S - 0.02, H - 0.36).translate(0, (H - 0.36) / 2, 0));
  for (let k = 0; k < 4; k++) { const a = k * PI / 2, o = mesh(pg, paper, Math.sin(a) * S / 2, 0.33, Math.cos(a) * S / 2, false); o.rotation.y = a; g.add(o); }
  const h = glow(0xffb45a, 2.2, 0.55); h.position.set(0, 0.68, 0); g.add(h);
  return { g: fuse(g), react() { tween(0.6, k => { h.material.opacity = 0.55 + 0.4 * sin(PI * k); }); } };
});

// a paper lantern on a raft, for a river at night: it waits unlit, a tap lights it, and it stays lit ({ light: true } starts lit)
const lanternTex = () => once('lantT', () => canvasTex(512, 128, (c, W, H) => { const r = rnd(3); for (let i = 0; i < 4; i++) { const x = i * 128, q = c.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#ffd9a0'); q.addColorStop(0.7, '#ffb765'); q.addColorStop(1, '#ff9a48'); c.fillStyle = q; c.fillRect(x, 0, 128, H); for (let j = 0; j < 90; j++) { c.fillStyle = `rgba(255,245,220,${r() * 0.12})`; c.fillRect(x + r() * 128, r() * H, 1, 6 + r() * 14); }
  c.save(); c.translate(x + 64, 66); c.fillStyle = c.strokeStyle = 'rgba(150,60,30,.75)'; c.lineWidth = 3; if (i === 0) for (let k = 0; k < 5; k++) { c.save(); c.rotate(k * TAU / 5); c.beginPath(); c.ellipse(0, -15, 8, 14, 0, 0, TAU); c.fill(); c.restore(); } else if (i === 1) for (const y of [-14, 0, 14]) { c.beginPath(); for (let u = -30; u <= 30; u += 3) c.lineTo(u, y + 5 * sin(u * 0.2)); c.stroke(); } else if (i === 2) { c.beginPath(); c.arc(0, 0, 22, 0.6, 5.2); c.arc(8, -5, 17, 5, 0.9, true); c.fill(); } else for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(0, 26 - k * 2, 14 + k * 9, PI * 1.15, PI * 1.85); c.stroke(); } c.restore(); } }));
export const makeRiverLantern = prop('riverLantern', 1.3, { colors: { wood: 0x6a4634, glow: 0xffa858 }, tags: ['japan', 'light', 'water', 'small'] }, (o, r) => { const g = new THREE.Group(), b = new THREE.Group(), lit = { k: o.light ? 1 : 0 }; g.add(b); b.rotation.y = (r() - 0.5) * 0.7;
  b.add(kit('rlant', (k) => { const W = 0x6a4634; k.box('w', W, 1.04, 0.09, 1.04, 0, 0.055, 0, 0, 0.02); for (const s of [-1, 1]) { for (const [y, l, q, w] of [[0.14, 0.84, 0.37, 0.05], [1.09, 0.95, 0.44, 0.055]]) { k.box('w', W, l, w, 0.05, 0, y, s * q, 0, 0.01); k.box('w', W, 0.05, w, l, s * q, y, 0, 0, 0.01); } for (const q of [-1, 1]) k.bar('w', W, [s * 0.37, 0.1, q * 0.37], [s * 0.44, 1.12, q * 0.44], 0.026, 6); } k.add('m', cyl(0.06, 0.06, 0.24, 12), 0xf8efdc, 0, 0.22, 0); }, 0));
  const paper = new THREE.MeshBasicMaterial({ map: lanternTex(), side: THREE.DoubleSide, toneMapped: false }), dim = new THREE.Color(0.34, 0.3, 0.33), on = new THREE.Color(1, 1, 1);
  b.add(mesh(shape('rlantP', () => { const P = [], U = [], C = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; for (let i = 0; i < 4; i++) { const [ax, az] = C[i], [bx, bz] = C[(i + 1) % 4], q = [[ax * 0.36, 0.14, az * 0.36, i / 4, 0], [bx * 0.36, 0.14, bz * 0.36, (i + 1) / 4, 0], [bx * 0.43, 1.08, bz * 0.43, (i + 1) / 4, 1], [ax * 0.43, 1.08, az * 0.43, i / 4, 1]]; for (const j of [0, 1, 2, 0, 2, 3]) { P.push(q[j][0], q[j][1], q[j][2]); U.push(q[j][3], q[j][4]); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g; }), paper, 0, 0, 0, false));
  const h = glow(0xffa858, 2.1, 0); h.position.y = 0.72; g.add(h); const set = (k, f = 0) => { paper.color.copy(dim).lerp(on, k).multiplyScalar(1 + 0.4 * f); h.material.opacity = 0.5 * k + 0.4 * f; }; set(lit.k);
  return { g, update(dt, t) { b.position.y = 0.03 * sin(t * 1.3 + b.rotation.y * 9); }, react() { const from = lit.k; lit.k = 1; tween(0.7, k => { set(Math.max(from, Math.min(1, k * 4)), Math.exp(-5 * k)); b.rotation.z = 0.12 * sin(k * 12) * (1 - k); }); } }; });

// a box bent so that both its ends rise by `lift`: the top beam of a gate, the eaves of a hall
function bentBeam(L, h, d, lift, flare = 0) {
  return geo('bent' + [L, h, d, lift, flare].join(','), () => { const g = new THREE.BoxGeometry(L, h, d, 24, 1, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = Math.abs(x) / (L / 2); p.setY(i, p.getY(i) * (1 + flare * t * t) + lift * Math.pow(t, 2.6)); p.setZ(i, p.getZ(i) * (1 + flare * 0.5 * t * t)); }
    g.computeVertexNormals(); return g; });
}
// a gate: two round posts leaning in a little on black feet, a tie beam run through them, two beams above that curve up at their ends, a plaque
export const makeTorii = prop('torii', 1, { colors: { red: 0xd8452e, black: 0x231e1d, plaque: 0xd9b04a }, tags: ['shrine', 'outdoor', 'tall', 'gate'] }, (o) => {
  const W = o.width ?? 5, H = o.height ?? 4.8, g = new THREE.Group(), red = mat(0xd8452e, { r: 0.5 }), blk = mat(0x231e1d, { r: 0.45 }), gold = mat(0xd9b04a, { r: 0.3, m: 0.7 });
  const post = lathe('tpost' + H, [[0.001, 0], [0.245, 0], [0.24, H * 0.5], [0.205, H], [0.001, H]], 24);
  for (const sgn of [-1, 1]) { const pg = new THREE.Group(); pg.position.x = sgn * W / 2; pg.rotation.z = sgn * 0.025; g.add(pg);
    pg.add(mesh(post, red, 0, 0, 0)); pg.add(mesh(lathe('tfoot', [[0.001, 0], [0.31, 0], [0.31, 0.32], [0.27, 0.38], [0.001, 0.38]], 24), blk, 0, 0, 0));
    pg.add(mesh(lathe('tcollar', [[0.215, 0], [0.26, 0.02], [0.26, 0.14], [0.215, 0.16]], 24), red, 0, H - 0.5, 0, false)); }
  g.add(mesh(rbox(W + 1.0, 0.24, 0.17, 0.02), red, 0, H - 0.95, 0));
  for (const sgn of [-1, 1]) g.add(mesh(rbox(0.16, 0.2, 0.22, 0.02), red, sgn * W / 2, H - 0.95, 0, false));
  g.add(mesh(bentBeam(W + 1.55, 0.22, 0.36, 0.2), red, 0, H - 0.14, 0));
  g.add(mesh(bentBeam(W + 1.95, 0.26, 0.48, 0.3, 0.25), blk, 0, H + 0.1, 0));
  g.add(mesh(rbox(0.24, 0.6, 0.2, 0.02), red, 0, H - 0.55, 0, false));
  const plq = mesh(rbox(0.5, 0.66, 0.08, 0.02), blk, 0, H - 0.55, 0.13, false); g.add(plq);
  g.add(mesh(rbox(0.38, 0.52, 0.02, 0.005), gold, 0, H - 0.55, 0.175, false));
  return { g: fuse(g) };
});

// a worship hall: a stone plinth, steps, vermilion posts, white walls, lattice doors, a deep sweeping roof that lifts at its corners;
// a straw rope with paper zigzags across the front, two bell ropes, an offering box
export const makeShrineHall = prop('shrineHall', 1, { colors: { red: 0xc8402a, roof: 0x55625e, wood: 0x5a3a2a, walls: 0xf2eee6, stone: 0xb8b2a6 }, tags: ['shrine', 'outdoor', 'tall', 'large'] }, (o) => {
  const g = new THREE.Group(), red = mat(0xc8402a, { r: 0.5 }), wood = mat(0x5a3a2a, { r: 0.7 }), white = mat(0xf2eee6, { r: 0.85 }), stone = mat(0xb8b2a6, { r: 0.95 });
  const blk = mat(0x262220, { r: 0.6 }), gold = mat(0xe0b850, { r: 0.35, m: 0.3, e: 0x3a2a08, ei: 1 });
  const W = 6.2, D = 4.2, F = 0.75, PH = 2.7;
  g.add(mesh(rbox(W + 1.2, 0.45, D + 1.2, 0.04), stone, 0, 0.225, 0));
  g.add(mesh(rbox(W, 0.12, D, 0.02), wood, 0, F, 0));
  for (let k = 0; k < 4; k++) g.add(mesh(rbox(2.2, 0.08, 0.36, 0.02), wood, 0, 0.5 + k * 0.08, D / 2 + 0.5 + (3 - k) * 0.3, false));   // the steps
  // posts on a 3 x 2 grid, beams round the top and at the floor, a railing along the sides
  const post = lathe('spost', [[0.001, 0], [0.16, 0], [0.16, PH], [0.001, PH]], 16);
  for (const x of [-W / 2 + 0.2, -W / 6, W / 6, W / 2 - 0.2]) for (const z of [-D / 2 + 0.2, D / 2 - 0.2]) g.add(mesh(post, red, x, F, z));
  for (const z of [-D / 2 + 0.2, D / 2 - 0.2]) { g.add(mesh(rbox(W + 0.3, 0.26, 0.22, 0.02), red, 0, F + PH - 0.2, z)); g.add(mesh(rbox(W + 0.1, 0.14, 0.18, 0.02), red, 0, F + PH - 0.7, z, false)); }
  for (const x of [-W / 2 + 0.2, W / 2 - 0.2]) g.add(mesh(rbox(0.22, 0.26, D + 0.3, 0.02), red, x, F + PH - 0.2, 0));
  g.add(mesh(rbox(W - 0.4, PH - 0.4, 0.08, 0.01), white, 0, F + PH / 2 - 0.1, -D / 2 + 0.2, false));
  for (const x of [-W / 2 + 0.2, W / 2 - 0.2]) g.add(mesh(rbox(0.08, PH - 0.4, D - 0.4, 0.01), white, x, F + PH / 2 - 0.1, 0, false));
  // lattice doors between the front posts (dark wood grid, light behind)
  const lat = once('jmshLat', () => new THREE.MeshStandardMaterial({ map: canvasTex(128, 256, (c, w, h) => { c.fillStyle = '#efe3c8'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a2418'; for (let i = 0; i <= w; i += 16) c.fillRect(i - 2, 0, 4, h); for (let j = 0; j <= h; j += 16) c.fillRect(0, j - 2, w, 4); c.fillRect(0, 0, w, 8); c.fillRect(0, h - 8, w, 8); c.fillRect(0, 0, 8, h); c.fillRect(w - 8, 0, 8, h); }), roughness: 0.8, emissive: 0x3a2a10, emissiveIntensity: 0.4 }));
  for (const x of [-W / 3 - 0.1, W / 3 + 0.1]) g.add(mesh(rbox(1.7, PH - 0.9, 0.06, 0.005), lat, x, F + (PH - 0.9) / 2 + 0.05, D / 2 - 0.25, false));
  // railing along the open front of the floor
  for (const sx of [-1, 1]) { g.add(mesh(rbox(W / 2 - 1.2, 0.07, 0.07, 0.01), red, sx * (W / 4 + 0.6), F + 0.55, D / 2 + 0.05, false));
    for (let k = 0; k < 4; k++) g.add(mesh(rbox(0.07, 0.55, 0.07, 0.01), red, sx * (1.2 + k * (W / 2 - 1.3) / 3), F + 0.28, D / 2 + 0.05, false)); }
  // the roof: two curved slopes (sagging between ridge and eave, lifting at the corners), thick eaves, gables under it
  const RW = W + 2.6, RD = D + 2.4, RY = F + PH + 0.05, RH = 2.1;
  const slope = geo('shRoof', () => { const n = 28, m = 12, P = [], I = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const u = i / n - 0.5, v = j / m, x = u * RW, t = Math.abs(u) * 2;
      const y = RH * (1 - v) - 0.55 * Math.sin(v * PI) * 0.9 + 0.5 * Math.pow(t, 3) * v * v, z = v * RD / 2; P.push(x, y, z); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setIndex(I); gg.computeVertexNormals(); return gg; });
  const roofTex = once('jmshRoofM', () => new THREE.MeshStandardMaterial({ color: paint(0x55625e), roughness: 0.55, metalness: 0.2, side: THREE.DoubleSide, map: tileTex(256, 64, (c, w, h) => { c.fillStyle = '#9aa8a2'; c.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 8) { c.fillStyle = 'rgba(40,50,48,.55)'; c.fillRect(i, 0, 2, h); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(i + 3, 0, 2, h); } }) }));
  const ruv = slope.attributes.uv || (slope.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: slope.attributes.position.count }, (_, i) => [slope.attributes.position.getX(i) / 2, slope.attributes.position.getZ(i) / 2]).flat(), 2)), slope.attributes.uv);
  for (const sgn of [1, -1]) { const o = mesh(slope, roofTex, 0, RY, 0); o.scale.z = sgn; g.add(o); }
  const eave = bentBeam(RW + 0.1, 0.22, 0.3, 0.5);
  for (const sgn of [1, -1]) g.add(mesh(eave, blk, 0, RY - 0.12, sgn * RD / 2));
  g.add(mesh(rbox(RW - 0.6, 0.34, 0.42, 0.05), blk, 0, RY + RH + 0.02, 0));                                   // the ridge
  for (const sx of [-1, 1]) { const e = mesh(rbox(0.5, 0.6, 0.5, 0.08), blk, sx * (RW / 2 - 0.35), RY + RH + 0.15, 0); e.rotation.z = sx * 0.15; g.add(e); }
  const gab = geo('shGable', () => { const sh = new THREE.Shape(); sh.moveTo(-RD / 2 + 0.6, 0); sh.lineTo(0, RH - 0.25); sh.lineTo(RD / 2 - 0.6, 0); sh.closePath(); return new THREE.ShapeGeometry(sh).rotateY(PI / 2); });
  for (const sx of [-1, 1]) { g.add(mesh(gab, white, sx * (W / 2 + 0.05), RY - 0.15, 0, false)); g.add(mesh(rbox(0.1, 0.18, RD - 1.2, 0.01), red, sx * (W / 2 + 0.08), RY + 0.05, 0, false)); }
  // the straw rope with paper zigzags, the bells and their ropes, the offering box
  const ropeC = new THREE.CatmullRomCurve3([new THREE.Vector3(-W / 2 + 0.3, F + PH - 0.45, D / 2 + 0.05), new THREE.Vector3(0, F + PH - 0.85, D / 2 + 0.12), new THREE.Vector3(W / 2 - 0.3, F + PH - 0.45, D / 2 + 0.05)]);
  g.add(mesh(new THREE.TubeGeometry(ropeC, 40, 0.11, 10), mat(0xc8b27a, { r: 0.95 }), 0, 0, 0, false));
  const zig = geo('shide', () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); for (let k = 0; k < 4; k++) { sh.lineTo(0.09 * (k % 2 ? 0 : 1), -0.12 * (k + 1)); } sh.lineTo(0.06, -0.52); sh.lineTo(0.12, -0.48); for (let k = 3; k >= 0; k--) sh.lineTo(0.09 * (k % 2 ? 0 : 1) + 0.07, -0.12 * k - 0.02); sh.closePath(); return new THREE.ShapeGeometry(sh); });
  for (let k = 0; k < 5; k++) { const t = 0.12 + k * 0.19, pt = ropeC.getPointAt(t); g.add(mesh(zig, mat(0xffffff, { r: 0.7, side: THREE.DoubleSide }), pt.x - 0.06, pt.y - 0.05, pt.z + 0.08, false)); }
  const bells = []; for (const sx of [-0.55, 0.55]) { const Q = new THREE.Group(), hy = F + PH - 0.45; Q.name = 'bell'; Q.position.set(sx, hy, D / 2 + 0.3); g.add(Q); bells.push(Q); const bell = mesh(sphere(14), gold, 0, -0.17, 0, false); bell.scale.setScalar(0.17); Q.add(bell);
    const rc = new THREE.CatmullRomCurve3([new THREE.Vector3(sx, F + PH - 0.75, D / 2 + 0.32), new THREE.Vector3(sx + 0.03, F + 1.2, D / 2 + 0.36), new THREE.Vector3(sx, F + 0.3, D / 2 + 0.4)]);
    Q.add(mesh(new THREE.TubeGeometry(rc, 20, 0.05, 8), once('jmsuzuRope', () => new THREE.MeshStandardMaterial({ roughness: 0.8, map: (tileTex(32, 128, (c, w, h) => { for (let j = 0; j < h; j += 16) { c.fillStyle = (j / 16) % 2 ? '#d8283a' : '#f8f4ee'; c.beginPath(); c.moveTo(0, j); c.lineTo(w, j + 10); c.lineTo(w, j + 26); c.lineTo(0, j + 16); c.fill(); } })) })), -sx, -hy, -D / 2 - 0.3, false)); }
  const box = new THREE.Group(); box.position.set(0, 0.45, D / 2 + 1.55); g.add(box);
  box.add(mesh(rbox(1.5, 0.6, 0.7, 0.02), wood, 0, 0.3, 0)); for (let k = 0; k < 6; k++) box.add(mesh(rbox(1.4, 0.04, 0.05, 0.01), mat(0x7a5236, { r: 0.6 }), 0, 0.61, -0.25 + k * 0.1, false));
  box.add(mesh(rbox(0.6, 0.18, 0.02, 0.01), gold, 0, 0.35, 0.36, false));
  fuse(g); return { g, react() { tween(0.8, k => { for (const q of bells) q.rotation.z = Math.sin(k * PI * 5) * 0.12 * (1 - k); }); } };
});
