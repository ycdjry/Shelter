// Christmas: a tree and a table laid for a party. (Presents and the hearth with its stockings are in home.js.)
import * as THREE from 'three';
import { rngOf as rng, once, model, mesh, mat, paint, canvasTex, tween, glow, sphere, cyl, rbox, fuse, css } from './core.js';
import { PI, TAU, sin, cos, sph, bx, kit, prop, plate, starPts, geo as shape } from './parts.js';
import { pineTreeGeo, leafMat, barkMat } from './plants.js';
import { makeGift } from './home.js';

const geo = (k, f) => once('jp' + k, f), lathe = (key, pts, seg = 32) => geo('lathe' + key, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg));
const XT = () => once('xmasT', () => ({
    label: canvasTex(256, 128, (g, W, H) => { g.fillStyle = '#f3ead6'; g.fillRect(0, 0, W, H); g.strokeStyle = '#b8954a'; g.lineWidth = 4; g.strokeRect(8, 8, W - 16, H - 16); g.lineWidth = 1.5; g.strokeRect(15, 15, W - 30, H - 30);
      g.fillStyle = '#2a2a2a'; g.font = 'italic bold 30px serif'; g.textAlign = 'center'; g.fillText('Cuvée', W / 2, 62); g.font = '15px serif'; g.fillStyle = '#7a6236'; g.fillText('— BRUT —', W / 2, 90); }),
    cookie: canvasTex(128, 128, (g, W) => { const r = rng(91); g.fillStyle = '#d9a35c'; g.fillRect(0, 0, W, W); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '150,90,40' : '240,200,140'},.35)`; g.beginPath(); g.arc(r() * W, r() * W, 3 + r() * 8, 0, 6.3); g.fill(); }
      for (let i = 0; i < 9; i++) { g.fillStyle = '#4a2a18'; g.beginPath(); g.arc(r() * W, r() * W, 4 + r() * 4, 0, 6.3); g.fill(); } }),
    candle: canvasTex(64, 128, (g, W, H) => { g.fillStyle = '#fdf6fb'; g.fillRect(0, 0, W, H); g.fillStyle = '#e8577a'; for (let i = -4; i < 12; i++) { g.beginPath(); g.moveTo(0, i * 16); g.lineTo(W, i * 16 + 22); g.lineTo(W, i * 16 + 30); g.lineTo(0, i * 16 + 8); g.fill(); } }),
    berry: canvasTex(64, 64, (g, W) => { const r = rng(92); g.fillStyle = '#d61c34'; g.fillRect(0, 0, W, W); for (let i = 0; i < 40; i++) { g.fillStyle = '#ffe07a'; g.fillRect(r() * W, r() * W, 2, 3); } }),
    cloth: canvasTex(256, 256, (g, W) => { g.fillStyle = '#fbf7f0'; g.fillRect(0, 0, W, W); g.strokeStyle = 'rgba(200,60,70,.55)'; g.lineWidth = 5; for (let i = 0; i < W; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, W); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(W, i); g.stroke(); }
      g.strokeStyle = 'rgba(60,120,70,.35)'; g.lineWidth = 2; for (let i = 16; i < W; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, W); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(W, i); g.stroke(); } }),
  }));
function clothGeo(W, D, drop, seed) {
  return geo('cloth' + [W, D, drop, seed].join(','), () => {
    const n = 48, g = new THREE.PlaneGeometry(W + drop * 2, D + drop * 2, n, n).rotateX(-PI / 2), p = g.attributes.position, r = rng(seed);
    const ph = Array.from({ length: 4 }, () => r() * 6);
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), z = p.getZ(i), y = 0;
      const ox = Math.max(0, Math.abs(x) - W / 2), oz = Math.max(0, Math.abs(z) - D / 2), o = Math.max(ox, oz);
      if (o > 0) {                                             // over the edge: it falls, and the falling part gathers in folds
        const k = Math.min(1, o / drop * 1.6);
        if (ox > 0) x = Math.sign(x) * (W / 2 + 0.015 + Math.sin(z * 7.5 + ph[0]) * 0.035 * k);
        if (oz > 0) z = Math.sign(z) * (D / 2 + 0.015 + Math.sin(x * 7.5 + ph[1]) * 0.035 * k);
        y = -Math.min(o, drop);
      }
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals(); return g;
  });
}
export const makePartyTable = prop('partyTable', 1.9, { colors: { wood: 0x8a5a3a, cream: 0xfff8f0 }, tags: ['room', 'furniture', 'christmas'] }, (o, r) => {
  const g = new THREE.Group(), T = XT(), wd = mat(0x8a5a3a, { r: 0.45 }), Wt = 2.2, Dt = 1.3, Ht = 0.78;
  // the table: a moulded top, an apron under it, four turned legs
  g.add(mesh(rbox(Wt, 0.06, Dt, 0.025), wd, 0, Ht - 0.03, 0));
  g.add(mesh(rbox(Wt - 0.2, 0.1, Dt - 0.2, 0.01), wd, 0, Ht - 0.1, 0));
  const leg = lathe('tleg', [[0.001, 0], [0.035, 0], [0.04, 0.05], [0.032, 0.1], [0.045, 0.32], [0.05, 0.5], [0.04, 0.58], [0.055, 0.62], [0.055, 0.68], [0.045, 0.7], [0.045, 0.74], [0.001, 0.74]], 16);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(leg, wd, sx * (Wt / 2 - 0.16), 0, sz * (Dt / 2 - 0.16)));
  // the cloth: checked, hanging in folds over the edges
  const cl = mesh(clothGeo(Wt + 0.02, Dt + 0.02, 0.32, 7), new THREE.MeshStandardMaterial({ map: T.cloth, roughness: 0.92, side: THREE.DoubleSide }), 0, Ht + 0.004, 0); g.add(cl);
  const top = Ht + 0.01;
  // the cake: two layers of sponge under cream, piped rosettes round the rim, strawberries, three striped candles
  const cake = new THREE.Group(); cake.position.set(-0.05, top, 0.02); g.add(cake);
  const stand = lathe('cstand', [[0.001, 0], [0.12, 0], [0.13, 0.01], [0.05, 0.03], [0.04, 0.08], [0.36, 0.09], [0.37, 0.105], [0.001, 0.105]], 40);
  cake.add(mesh(stand, mat(0xf6f4f2, { r: 0.15, m: 0.1 }), 0, 0, 0));
  const body = lathe('cake', [[0.001, 0], [0.29, 0], [0.3, 0.02], [0.3, 0.19], [0.295, 0.205], [0.28, 0.215], [0.001, 0.218]], 48);
  const cream = mat(0xfff8f0, { r: 0.55 }); cake.add(mesh(body, cream, 0, 0.105, 0));
  cake.add(mesh(lathe('cband', [[0.302, 0.08], [0.306, 0.09], [0.306, 0.11], [0.302, 0.12]], 48), mat(0xf7c6d0, { r: 0.6 }), 0, 0.105, 0, false));
  const ros = lathe('rosette', [[0.001, 0.05], [0.014, 0.046], [0.028, 0.034], [0.037, 0.018], [0.034, 0.004], [0.022, 0], [0.001, 0]], 9);
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, o = mesh(ros, cream, Math.cos(a) * 0.255, 0.318, Math.sin(a) * 0.255, false); o.rotation.y = a * 3; cake.add(o); }
  const berryG = lathe('berry', [[0.001, 0], [0.018, 0.008], [0.03, 0.025], [0.034, 0.045], [0.028, 0.062], [0.012, 0.07], [0.001, 0.071]], 12), bm = new THREE.MeshStandardMaterial({ map: T.berry, roughness: 0.3 });
  const leafG = geo('calyx', () => new THREE.ConeGeometry(0.03, 0.012, 6)), lm = mat(0x3f8a3a, { r: 0.6 });
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + 0.2, b = new THREE.Group(); b.position.set(Math.cos(a) * 0.16, 0.322, Math.sin(a) * 0.16); b.rotation.set(PI, a, 0.25); cake.add(b);
    b.add(mesh(berryG, bm, 0, -0.072, 0, false)); b.add(mesh(leafG, lm, 0, -0.07, 0, false)); }
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 0.6, x = Math.cos(a) * 0.06, z = Math.sin(a) * 0.06;
    const c = mesh(cyl(0.009, 0.009, 0.13, 10), new THREE.MeshStandardMaterial({ map: T.candle, roughness: 0.6 }), x, 0.385, z, false); cake.add(c);
    const fl = mesh(lathe('flame', [[0.001, 0], [0.008, 0.01], [0.009, 0.02], [0.004, 0.038], [0.001, 0.045]], 10), new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false }), x, 0.455, z, false); cake.add(fl);
    const gl = glow(0xffb050, 0.3, 0.8); gl.position.set(x, 0.475, z); cake.add(gl); }
  // plates with a rim, a fork beside each
  const plate = lathe('plate', [[0.001, 0], [0.08, 0], [0.09, 0.004], [0.13, 0.008], [0.155, 0.02], [0.16, 0.022], [0.15, 0.018], [0.12, 0.012], [0.001, 0.012]], 36), pm = mat(0xffffff, { r: 0.2 });
  for (const [x, z] of [[-0.75, 0.32], [0.72, 0.36], [-0.72, -0.34]]) { g.add(mesh(plate, pm, x, top, z, false));
    const f = mesh(rbox(0.018, 0.006, 0.2, 0.003), mat(0xd8d8dc, { r: 0.2, m: 0.8 }), x + 0.2, top + 0.004, z, false); g.add(f); }
  // a bottle of fizz: dark green glass, gold foil on the neck, a cream label; two tall glasses half full
  const bottle = lathe('bottle', [[0.001, 0], [0.045, 0], [0.05, 0.01], [0.05, 0.2], [0.046, 0.24], [0.03, 0.28], [0.018, 0.31], [0.016, 0.36], [0.018, 0.37], [0.001, 0.372]], 28);
  const bx = 0.62, bz = -0.08;
  g.add(mesh(bottle, mat(0x16402a, { r: 0.08, m: 0.2 }), bx, top, bz));
  g.add(mesh(lathe('foil', [[0.03, 0.27], [0.031, 0.28], [0.019, 0.31], [0.0175, 0.36], [0.019, 0.371], [0.001, 0.374]], 20), mat(0xd9b04a, { r: 0.25, m: 0.8 }), bx, top, bz, false));
  const lab = mesh(new THREE.CylinderGeometry(0.0505, 0.0505, 0.09, 28, 1, true, -1.1, 2.2), new THREE.MeshStandardMaterial({ map: T.label, roughness: 0.7 }), bx, top + 0.12, bz, false); lab.rotation.y = -0.6; g.add(lab);
  const flute = lathe('flute', [[0.001, 0], [0.035, 0], [0.036, 0.004], [0.004, 0.012], [0.004, 0.09], [0.022, 0.11], [0.028, 0.16], [0.029, 0.21], [0.027, 0.21]], 20);
  const glassM = mat(0xeef6ff, { r: 0.05, op: 0.35, side: THREE.DoubleSide, dw: false }), fizz = mat(0xf2d98a, { r: 0.2, op: 0.75, e: 0x6a5020, ei: 0.3 });
  for (const [x, z] of [[0.45, 0.18], [0.82, 0.12]]) { g.add(mesh(flute, glassM, x, top, z, false)); g.add(mesh(lathe('fizz', [[0.004, 0.105], [0.02, 0.115], [0.026, 0.16], [0.001, 0.165]], 16), fizz, x, top, z, false)); }
  // a bowl of cookies
  const bowl = lathe('bowl', [[0.001, 0], [0.06, 0], [0.065, 0.01], [0.13, 0.05], [0.15, 0.075], [0.145, 0.078], [0.125, 0.052], [0.06, 0.016], [0.001, 0.016]], 32);
  g.add(mesh(bowl, mat(0x2c3e66, { r: 0.25 }), -0.55, top, 0.0));
  const ck = new THREE.MeshStandardMaterial({ map: T.cookie, roughness: 0.85 });
  for (let i = 0; i < 9; i++) { const a = r() * 6.28, d = r() * 0.08, c = mesh(cyl(0.035, 0.037, 0.012, 14), ck, -0.55 + Math.cos(a) * d, top + 0.03 + (i % 3) * 0.012, Math.sin(a) * d, false); c.rotation.set((r() - 0.5) * 0.8, r() * 6, (r() - 0.5) * 0.8); g.add(c); }
  cake.name = 'cake'; fuse(cake); return { g: fuse(g), react() { tween(0.4, k => { cake.scale.y = 1 + 0.08 * Math.sin(PI * k); cake.scale.x = cake.scale.z = 1 - 0.03 * Math.sin(PI * k); }); } };
});

// the tree: a full fir; every ball hangs at the end of a bough, just under its needles, and the small lights sit between them
export const makeChristmasTree = model('christmasTree', { colors: { needle: [0x2f6a48, 0x2a5e40, 0x3a7a52, 0x285a3e], balls: [0xd8323a, 0xf2c14e, 0xf6f2ea, 0x3a6ad8, 0xc0283a], lights: 0xffd890, star: 0xfff0a0 }, tags: ['room', 'plant', 'tall', 'light', 'christmas'] }, (o, r) => {
  const H = o.height ?? 7, g = new THREE.Group(), body = new THREE.Group(), T = pineTreeGeo(7, { H: 5.4, R: 1.9 }); g.add(body); body.scale.setScalar(H / 6.3); body.position.y = H * 0.1; { const k = H / 7; g.add(kit('xbucket', (q) => { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; q.box('w', [0x9a6b42, 0x8a5e38, 0xa87850][i % 3], 0.235, 0.7, 0.05, sin(a) * 0.5, 0.35, cos(a) * 0.5, a, 0.012, 0.06); } for (const y of [0.16, 0.56]) q.add('k', cyl(0.555 + y * 0.03, 0.55 + y * 0.03, 0.06, 28), 0x4a4e52, 0, y, 0); q.add('m', sph(14), 0x5a4030, 0, 0.6, 0, 0, 0, 0, 0.46, 0.1, 0.46); }, 0.2)); g.children[g.children.length - 1].scale.setScalar(k); } body.add(mesh(T.wood, barkMat(0x5b4537)), mesh(T.leaves, leafMat([0x2f6a48, 0x2a5e40, 0x3a7a52, 0x285a3e], 'needle', { wind: [0.02, 6] })));
  const lights = new THREE.MeshBasicMaterial({ color: paint(0xffd890), toneMapped: false }), c0 = lights.color.clone(), cols = [0xd8323a, 0xf2c14e, 0xf6f2ea, 0x3a6ad8, 0xc0283a], hang = new THREE.Group(); body.add(hang);
  const stripe = once('xmStripe', () => new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (c, W) => { c.fillStyle = css(0xf6f2ea); c.fillRect(0, 0, W, W); c.fillStyle = css(0xd8323a); for (let i = 0; i < 4; i++) c.fillRect(0, i * 16, W, 8); }), roughness: 0.25, metalness: 0.2 }));
  const L = T.clumps.filter(c => c.y > 0.6 && c.y < 5.0).map(c => [r(), c]).sort((a, b) => a[0] - b[0]).map(q => q[1]).slice(0, 84);
  L.forEach((c, n) => { const small = n % 2 === 0, R = small ? 0.045 : 0.11 + r() * 0.045, k = 1.04 + r() * 0.1, m = small ? lights : n % 5 === 1 ? stripe : mat(cols[n % 5], { r: 0.2, m: 0.45 }), b = mesh(sphere(small ? 8 : 14), m, c.x * k, c.y - 0.08 - R, c.z * k, false); b.scale.setScalar(R); hang.add(b);
    if (!small) { const p = mesh(cyl(0.022, 0.026, 0.035, 8), mat(0xd8c08a, { r: 0.3, m: 0.7 }), c.x * k, c.y - 0.075, c.z * k, false); hang.add(p); } }); fuse(hang);
  const star = mesh(shape('xstar', () => plate(starPts(0.3, 0.45), 0.05, 0.03).translate(0, 0, -0.025)), new THREE.MeshBasicMaterial({ color: paint(0xfff0a0), toneMapped: false }), 0, 5.62, 0, false); body.add(star);
  const sg = glow(0xffe08a, 2.6, 0.6), tg = glow(0xffc870, 8, 0.2); sg.position.set(0, 5.6, 0); body.add(sg); tg.position.y = H * 0.45; g.add(tg);
  for (let i = 0; i < (o.gifts ?? 5); i++) { const q = makeGift({ seed: i + (o.seed ?? 1) }), a = i / (o.gifts ?? 5) * 6.28 + r() * 0.6, d = 1.5 + r() * 0.6; q.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); q.rotation.y = r() * 6; g.add(q); }
  const set = (a) => { lights.color.copy(c0).multiplyScalar(1 + 0.8 * a); tg.material.opacity = 0.2 + 0.4 * a; sg.material.opacity = 0.6 + 0.4 * a; };
  return { g, update(dt, t) { if (!g.userData.tap) lights.color.copy(c0).multiplyScalar(1 + 0.12 * Math.sin(t * 2.2)); }, react() { g.userData.tap = 1; tween(0.8, k => { set(Math.exp(-4 * k) * (1 - k)); if (k === 1) g.userData.tap = 0; }); } }; });
