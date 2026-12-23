// A room and what stands in it: shelves, chests, a wardrobe, windows, chairs, lamps, a desk, a bed, books, cushions, rugs.
// Everything still is one Kit mesh; what a tap moves (a drawer, a flower, the top book) is a mesh of its own.
// Sizes are read against the line (0.8 wide), not against life: a chair here is 3.5 tall, so its turned legs can be seen.
import * as THREE from 'three';
import { Kit, PAINT, WOOD, CLOTH, METAL, GLAZE, PAPER, LEAF, craft, box, lathe, ball, TOR, tube, rod, sheet, blade, folded, pull, kitBook,
  mesh, mat, sphere, cyl, rbox, rboxLite, once, canvasTex, tileTex, glow, tween, ease, held, model, place, clamp, lerp, smooth, V3, TAU, rngOf, pick, css } from './core.js';

const nth = (o, n) => (o.variant ?? (o.colors ? 0 : (o.seed ?? 1) + n - 1)) % n;       // which of its stock colourings (a repainted one starts from the first)
const COL = { cream: 0xf0e4d0, rose: 0x9a6174, roseLight: 0xc78f9b, blush: 0xe6c0c2, sage: 0x99a48c, slate: 0x7f90a6, ochre: 0xc79a52 };
const BOOKS = [COL.rose, COL.cream, COL.sage, COL.slate, COL.ochre, COL.roseLight, 0x8c6a58];

// ---------------------------------------------------------------- furniture
const WOODS = [{ body: 0xa06d48, face: 0xbd8759, dark: 0x6f4a33, top: 0x8a5b3c }, { body: 0xe9dfcf, face: 0xf4ecdf, dark: 0xcbbca6, top: 0xa87450, paint: 1 }, { body: 0xb9c2ae, face: 0xccd3c0, dark: 0x97a18c, top: 0xa87450, paint: 1 }, { body: 0xd3a3a2, face: 0xe2b9b5, dark: 0xb58583, top: 0x9a6a48, paint: 1 }];
const turned = (H, r) => { const y = [0, 0.05, 0.09, 0.16, 0.22, 0.3, 0.62, 0.7, 0.74, 0.8, 0.86, 1], q = [0.55, 0.8, 0.62, 0.95, 1.15, 0.8, 1.05, 0.7, 1.0, 1.0, 0.75, 0.9]; return lathe([[0, 0], ...y.map((t, i) => [q[i] * r, t * H]), [0, H]], 12); };
// a chest of three drawers, W 3.4, D 1.9, its top at 2.85: feet, posts, panelled sides, a moulded top
const chestGeo = (v) => once('chest' + v, () => { const k = new Kit(31 + v), W = 3.4, D = 1.9, H = 2.85, c = WOODS[v % WOODS.length], K = c.paint ? PAINT : WOOD;
  for (const x of [-1, 1]) for (const z of [-1, 1]) { k.add(lathe([[0, 0], [0.1, 0], [0.17, 0.07], [0.18, 0.15], [0.12, 0.23], [0.15, 0.3], [0, 0.3]], 14), c.top, WOOD, x * (W / 2 - 0.2), 0, z * (D / 2 - 0.2)); k.add(box(0.2, H - 0.48, 0.2, 0.04), c.body, K, x * (W / 2 - 0.1), 0.3 + (H - 0.48) / 2, z * (D / 2 - 0.1), { g: 1 }); }
  k.add(box(W - 0.24, H - 0.5, D - 0.24, 0.02), c.dark, K, 0, 0.3 + (H - 0.5) / 2, 0); k.add(box(W, 0.13, D, 0.03), c.body, K, 0, 0.36, 0);
  for (const s of [-1, 1]) { k.add(box(0.05, H - 0.95, D - 0.62, 0.02), c.face, K, s * (W / 2 - 0.1), 1.5, 0, { g: 1 }); }
  for (let i = 0; i < 4; i++) k.add(box(W - 0.38, 0.07, 0.08, 0.015), c.body, K, 0, 0.43 + i * 0.755, D / 2 - 0.06);
  k.add(box(W + 0.1, 0.08, D + 0.08, 0.03), c.body, K, 0, H - 0.17, 0); k.add(box(W + 0.26, 0.12, D + 0.22, 0.045), c.top, WOOD, 0, H - 0.07, 0);
  // a narrow linen runner across the top, its ends hanging
  k.add(sheet('runner', 20, 6, (u, w) => { const L = D + 0.9, s = (u - 0.5) * L, e = Math.abs(s) - (D / 2 + 0.11), z = e > 0 ? Math.sign(s) * (D / 2 + 0.13) : s, y = e > 0 ? -e : 0; return [(w - 0.5) * 0.95 + 0.012 * Math.sin(u * 40), y + 0.006 + (e > 0 ? 0 : 0.004 * Math.sin(u * 25 + w * 9)), z]; }), 0xf6ece0, CLOTH, -0.25, H - 0.005, 0, { tint: (x, y) => y < -0.24 ? 0.82 : Math.abs(x) > 0.4 ? 0.86 : 1 });
  return k.geo(0.34, 1.0); });
// one of its drawers (its front in the plane z = 0): raised panel, two brass pulls, a keyhole; what is folded in it shows when it is out
const drawerGeo = (v) => once('drawer' + v, () => { const k = new Kit(77 + v), W = 2.98, c = WOODS[v % WOODS.length], K = c.paint ? PAINT : WOOD;
  k.add(box(W, 0.64, 0.1, 0.02), c.body, K, 0, 0, 0.02); k.add(box(W - 0.22, 0.44, 0.07, 0.035), c.face, K, 0, 0, 0.06);
  for (const s of [-1, 1]) { pull(k, s * 0.82, 0.04, 0.1); k.add(box(0.05, 0.5, 1.3, 0.01), 0xc9a27c, WOOD, s * (W / 2 - 0.12), -0.02, -0.66); }
  k.add(lathe([[0, 0], [0.05, 0], [0.05, 0.02], [0.02, 0.025], [0, 0.02]], 10), 0xd9ac58, METAL, 0, 0.05, 0.095, { rx: Math.PI / 2 }); k.add(box(W - 0.2, 0.04, 1.3, 0.01), 0xc9a27c, WOOD, 0, -0.26, -0.66);
  const F = [0xe8b9bf, 0xf4ece0, 0xa9b8c9, 0xb8c3a6]; for (let i = 0; i < 4; i++) folded(k, 0.62, 0.36, 0.85, F[(i + v) % 4], -1.05 + i * 0.7, -0.22, -0.55);
  return k.geo(0); });
// a tall wardrobe with two panelled doors under a heavy cornice; boxes and a hat box kept on top
const wardrobeGeo = (v, H) => once(`ward${v},${H.toFixed(1)}`, () => { const k = new Kit(51 + v), W = 4.0, D = 1.6, c = WOODS[v % WOODS.length], K = c.paint ? PAINT : WOOD, C = 0xd0a24e;
  k.add(box(W, H - 0.4, D, 0.04), c.body, K, 0, H / 2 - 0.05, 0, { g: 1 }); k.add(box(W + 0.18, 0.4, D + 0.16, 0.05), c.dark, K, 0, 0.2, 0); k.add(box(W + 0.1, 0.09, D + 0.1, 0.03), c.face, K, 0, 0.44, 0);
  for (const [w, h, y] of [[0.1, 0.12, -0.3], [0.24, 0.12, -0.19], [0.44, 0.14, -0.06], [0.3, 0.08, 0.05]]) k.add(box(W + w, h, D + w, 0.035), c.face, K, 0, H + y, 0);
  for (const s of [-1, 1]) { const dw = W / 2 - 0.16, x = s * (W / 4 - 0.02), dh = H - 1.05, y = 0.52 + dh / 2; k.add(box(dw, dh, 0.1, 0.02), c.body, K, x, y, D / 2 + 0.02, { g: 1 });
    for (const [y0, y1] of [[0.62, 0.62 + dh * 0.34], [0.78 + dh * 0.34, dh + 0.36]]) { const h = y1 - y0; k.add(box(dw - 0.42, h - 0.12, 0.05, 0.02), c.dark, K, x, (y0 + y1) / 2, D / 2 + 0.06, { g: 1 }); k.add(box(dw - 0.56, h - 0.28, 0.07, 0.035), c.face, K, x, (y0 + y1) / 2, D / 2 + 0.07, { g: 1 }); }
    k.add(lathe([[0, 0], [0.06, 0], [0.045, 0.05], [0.1, 0.1], [0.09, 0.17], [0, 0.19]], 12), C, METAL, s * 0.17, H * 0.46, D / 2 + 0.07, { rx: Math.PI / 2 });
    for (const q of [0.2, 0.8]) k.add(box(0.05, 0.3, 0.06, 0.02), C, METAL, s * (W / 2 - 0.13), H * q, D / 2 + 0.05); }
  k.at(-0.95, H + 0.09, 0, { ry: 0.14 }, () => { k.add(box(1.3, 0.6, 1.0, 0.04), 0xe6c7bb, PAINT, 0, 0.3, 0); k.add(box(1.38, 0.16, 1.08, 0.04), 0xf2e3d6, PAINT, 0, 0.58, 0); k.add(box(0.36, 0.2, 0.02, 0.01), 0xfbf5ea, PAINT, 0, 0.26, 0.51); });
  k.add(lathe([[0, 0], [0.55, 0], [0.55, 0.55], [0.6, 0.55], [0.6, 0.72], [0.55, 0.76], [0, 0.77]], 28), 0xb7c4d4, PAINT, 0.75, H + 0.09, 0); k.add(tube([[-0.6, 0, 0], [-0.4, 0.05, 0], [0, 0.06, 0], [0.4, 0.05, 0], [0.6, 0, 0]], 0.03, 16, 5), 0xd58c9c, CLOTH, 0.75, H + 0.83, 0);
  return k.geo(0.4, 1.6); });
// an open case: mouldings, a boarded back, shelves with a lip; the slots its shelves leave free of books hold small things
const SHELFW = [{ body: 0x9a6b49, back: 0x7d543a, lip: 0xb3825a }, { body: 0xe6dccd, back: 0xcdbda8, lip: 0xf4ebde, paint: 1 }];
const caseGeo = (v, W, H, D, rows, slots) => once(`case${v},${W},${H.toFixed(2)},${D},${slots.map(s => s.map(q => q.toFixed ? q.toFixed(2) : q))}`, () => { const k = new Kit(91 + v), c = SHELFW[v % 2], K = c.paint ? PAINT : WOOD;
  const nb = Math.round(W / 0.6); for (let i = 0; i < nb; i++) k.add(box(W / nb - 0.02, H, 0.08, 0.02), c.back, K, -W / 2 + (i + 0.5) * W / nb, H / 2, -D / 2 + 0.05, { g: 1, v: 0.12 });
  for (const s of [-1, 1]) { k.add(box(0.16, H, D, 0.03), c.body, K, s * (W / 2 - 0.08), H / 2, 0, { g: 1 }); k.add(box(0.2, H - 0.4, 0.07, 0.025), c.lip, K, s * (W / 2 - 0.09), H / 2, D / 2, { g: 1 }); }
  k.add(box(W + 0.12, 0.34, D + 0.12, 0.04), c.body, K, 0, 0.17, 0); for (const [w, h, y] of [[0.08, 0.1, -0.02], [0.22, 0.12, 0.08], [0.34, 0.1, 0.18]]) k.add(box(W + w, h, D + w, 0.03), c.lip, K, 0, H + y, 0);
  for (let i = 0; i <= rows; i++) { k.add(box(W - 0.3, 0.1, D - 0.1, 0.015), c.body, K, 0, 0.39 + i * 1.35, 0); k.add(box(W - 0.32, 0.13, 0.05, 0.02), c.lip, K, 0, 0.385 + i * 1.35, D / 2 - 0.03); }
  for (const [x, y, w, t] of slots) k.at(x, y, 0.06, {}, () => ornament(k, t, w));
  return k.geo(0.4, 1.4); });
// what stands on a shelf between the books
function ornament(k, t, w) {
  const B = [0x8c4a52, 0xe3cfb0, 0x5f7688, 0xb8894c, 0x7d8f72];
  if (t === 0) { k.add(lathe([[0, 0], [0.13, 0], [0.24, 0.14], [0.26, 0.3], [0.15, 0.5], [0.09, 0.58], [0.13, 0.66], [0.1, 0.66], [0.06, 0.57]], 20), 0x9db7bd, GLAZE); for (let i = 0; i < 5; i++) { const a = i * 2.4; k.add(tube([[0, 0.5, 0], [Math.cos(a) * 0.06, 0.8, Math.sin(a) * 0.06], [Math.cos(a) * 0.2, 1.02, Math.sin(a) * 0.16]], 0.012, 6, 4), 0x7c8f5a, LEAF); k.add(ball(8), i % 2 ? 0xf2d9d6 : 0xe7a8b0, PAINT, Math.cos(a) * 0.2, 1.03, Math.sin(a) * 0.16, { s: 0.055 }); } }
  else if (t === 1) { let y = 0; for (let i = 0; i < 4; i++) { const h = 0.12 + k.r() * 0.05; kitBook(k, 0.8, h, 0.6, B[(i * 2 + 1) % 5], 0, y, 0, { ry: (k.r() - 0.5) * 0.3 }); y += h; } k.add(lathe([[0, 0], [0.12, 0], [0.15, 0.02], [0.14, 0.17], [0.12, 0.17], [0.12, 0.03], [0, 0.03]], 16), 0xf6efe4, GLAZE, 0.05, y, 0.05); k.add(tube([[0.13, 0.14, 0], [0.22, 0.12, 0], [0.21, 0.05, 0], [0.13, 0.04, 0]], 0.018, 10, 5), 0xf6efe4, GLAZE, 0.05, y, 0.05); }
  else if (t === 2) { k.at(0, 0, 0, { rx: -0.16, ry: 0.15 }, () => { k.add(box(0.7, 0.86, 0.06, 0.02), 0xc9a05a, METAL, 0, 0.45, 0); k.add(box(0.56, 0.72, 0.02, 0.005), 0xf4ede0, PAINT, 0, 0.45, 0.03); k.add(box(0.42, 0.56, 0.02, 0.005), 0x9fc3d6, PAINT, 0, 0.46, 0.036, { tint: (x, y) => 0.85 + y * 0.6 }); k.add(ball(10), 0x7f9a68, PAINT, 0, 0.24, 0.045, { sx: 0.2, sy: 0.12, sz: 0.01 }); k.add(ball(8), 0xf6d9a0, PAINT, 0.1, 0.6, 0.045, { sx: 0.05, sy: 0.05, sz: 0.01 }); }); }
  else if (t === 3) { k.add(lathe([[0, 0], [0.2, 0], [0.18, 0.05], [0.05, 0.08], [0.04, 0.2], [0, 0.2]], 16), 0x8a5b3c, WOOD); k.add(ball(20), 0x86aebd, GLAZE, 0, 0.55, 0, { s: 0.3 }); k.add(tube([[0, 0.17, 0], [0.33, 0.35, 0], [0.33, 0.75, 0], [0, 0.92, 0]], 0.018, 14, 5), 0xd0a24e, METAL); for (const [a, b, s] of [[0.4, 0.3, 0.17], [2.2, -0.1, 0.13], [4.1, 0.35, 0.15], [5.2, -0.5, 0.1]]) k.add(ball(10), 0xb9bd86, PAINT, Math.cos(a) * Math.cos(b) * 0.27, 0.55 + Math.sin(b) * 0.27, Math.sin(a) * Math.cos(b) * 0.27, { sx: s, sy: s * 0.8, sz: s }); }
  else if (t === 4) { k.add(lathe([[0, 0], [0.18, 0], [0.24, 0.3], [0.27, 0.3], [0.27, 0.36], [0.2, 0.36], [0.19, 0.32], [0, 0.32]], 18), 0xd9977c, PAINT); for (let i = 0; i < 9; i++) { const a = i * 0.7, x = Math.cos(a), z = Math.abs(Math.sin(a)) * 0.9 + 0.15, L = 0.35 + 0.5 * k.r(); k.add(tube([[x * 0.1, 0.34, z * 0.1], [x * 0.3, 0.46, z * 0.32], [x * 0.38, 0.2, z * 0.55], [x * 0.4, 0.3 - L, z * 0.58]], 0.012, 10, 4), 0x7c9a5a, LEAF);
      for (let j = 0; j < 5; j++) { const q = j / 4; k.add(blade(0.17, 0.13, 0.3, 0.2, 3), j % 2 ? 0x7fa860 : 0x93b86d, LEAF, x * (0.32 + 0.08 * q), 0.42 - q * (0.12 + L), z * (0.36 + 0.22 * q), { rx: 2.2, ry: a + j * 2, rz: 0.4 }); } } }
  else { k.add(lathe([[0, 0], [0.3, 0], [0.3, 0.02], [0, 0.02]], 24), 0xd0a24e, METAL, 0, 0.36, 0.05, { rx: Math.PI / 2 }); k.add(lathe([[0.27, 0], [0.32, 0], [0.33, 0.06], [0.31, 0.12], [0.27, 0.12]], 24), 0xd58c9c, PAINT, 0, 0.36, 0, { rx: Math.PI / 2 }); k.add(lathe([[0, 0], [0.27, 0], [0.27, 0.01], [0, 0.01]], 24), 0xfaf4e8, PAINT, 0, 0.36, 0.09, { rx: Math.PI / 2 }); k.add(box(0.02, 0.17, 0.01, 0.004), 0x3a3038, PAINT, 0, 0.43, 0.11); k.add(box(0.13, 0.025, 0.01, 0.004), 0x3a3038, PAINT, 0.05, 0.36, 0.11);
    for (const s of [-1, 1]) { k.add(ball(10), 0xe0b45e, METAL, s * 0.17, 0.72, 0.06, { sx: 0.11, sy: 0.09, sz: 0.11 }); rod(k, [s * 0.16, 0.12, 0.06], [s * 0.26, 0, 0.06], 0.022, 0xd0a24e); } }
}
// a book seen on a shelf: its spine (toward +z) rounded, with a lettered panel and two bands, the page tops pale; 1 x 1 x 1
const spineGeo = () => once('spine', () => { const P = [], N = [], C = [], I = [], rows = [0, 0.09, 0.125, 0.6, 0.62, 0.8, 0.82, 0.9, 0.925, 1], sh = [1, 1.9, 1, 1.0, 1.55, 1.55, 1, 1.9, 1], S = 5;
  const quad = (a, b, c, d, n, s) => { const o = P.length / 3; P.push(...a, ...b, ...c, ...d); for (const q of n) N.push(...q); for (let i = 0; i < 4; i++) C.push(s, s, s); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const pt = (i) => { const t = (i / S - 0.5) * 2, z = 0.36 + 0.14 * Math.sqrt(Math.max(0, 1 - t * t * 0.96)); return [t * 0.5, z, [t * 0.8, 0, Math.sqrt(Math.max(0.05, 1 - t * t * 0.64))]]; };
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < S; i++) { const a = pt(i), b = pt(i + 1), y0 = rows[j] - 0.5, y1 = rows[j + 1] - 0.5; quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [a[2], b[2], b[2], a[2]], sh[j]); }
  const E = pt(0)[1]; for (const s of [-1, 1]) { const f = s > 0 ? E : -0.5, k = s > 0 ? -0.5 : E; quad([s * 0.5, -0.5, f], [s * 0.5, -0.5, k], [s * 0.5, 0.5, k], [s * 0.5, 0.5, f], Array(4).fill([s, 0, 0]), 0.92); }
  quad([-0.5, 0.5, 0.36], [0.5, 0.5, 0.36], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5], Array(4).fill([0, 1, 0]), 1.0); quad([-0.36, 0.501, 0.33], [0.36, 0.501, 0.33], [0.36, 0.501, -0.5], [-0.36, 0.501, -0.5], Array(4).fill([0, 1, 0]), 2.3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; });

// a tall window that opens to the floor: moulded casing, two leaves of eight panes, a brass rod on brackets
const windowGeo = (W, H) => once(`win${W},${H.toFixed(1)}`, () => { const k = new Kit(14), w = 0xfbf5ec, d = 0xe9dfd0;
  for (const s of [-1, 1]) { k.add(box(0.34, H + 0.1, 0.34, 0.05), w, PAINT, s * (W / 2 + 0.05), H / 2, 0, { g: 1 }); k.add(box(0.14, H, 0.42, 0.04), d, PAINT, s * (W / 2 + 0.12), H / 2, 0, { g: 1 }); }
  k.add(box(W + 0.7, 0.34, 0.4, 0.05), w, PAINT, 0, H + 0.1, 0); k.add(box(W + 0.95, 0.13, 0.62, 0.04), w, PAINT, 0, H + 0.32, 0.02); k.add(box(W + 0.6, 0.18, 0.8, 0.05), d, PAINT, 0, 0.09, 0.05);
  for (const s of [-1, 1]) { const lw = W / 2 - 0.16, x = s * (lw / 2 + 0.02); for (const q of [-1, 1]) k.add(box(0.17, H - 0.25, 0.16, 0.03), w, PAINT, x + q * (lw / 2 - 0.07), H / 2 + 0.05, 0, { g: 1 }); k.add(box(lw, 0.8, 0.16, 0.03), w, PAINT, x, 0.58, 0); k.add(box(lw - 0.42, 0.48, 0.2, 0.05), d, PAINT, x, 0.58, 0); k.add(box(lw, 0.18, 0.16, 0.03), w, PAINT, x, H - 0.15, 0);
    k.add(box(0.075, H - 1.1, 0.12, 0.02), w, PAINT, x, H / 2 + 0.4, 0, { g: 1 }); for (let i = 1; i < 4; i++) k.add(box(lw - 0.2, 0.075, 0.12, 0.02), w, PAINT, x, 0.98 + (H - 1.22) * i / 4, 0); }
  k.add(lathe([[0, 0], [0.05, 0], [0.04, 0.05], [0.06, 0.09], [0, 0.11]], 10), 0xd9ac58, METAL, 0.16, H * 0.4, 0.09, { rx: Math.PI / 2 }); k.add(box(0.07, 0.4, 0.03, 0.01), 0xd9ac58, METAL, 0.16, H * 0.4, 0.09);
  rod(k, [-W / 2 - 0.75, H + 0.02, 0.62], [W / 2 + 0.75, H + 0.02, 0.62], 0.055, 0xcfa050); for (const s of [-1, 1]) { k.add(ball(14), 0xe0b45e, METAL, s * (W / 2 + 0.82), H + 0.02, 0.62, { s: 0.13 }); rod(k, [s * (W / 2 + 0.3), H + 0.02, 0.1], [s * (W / 2 + 0.3), H + 0.02, 0.62], 0.035, 0xcfa050); }
  return k.geo(0.16, 1.2); });
// a curtain hanging in pleats from its rings, drawn aside and tied at the waist; side: -1 or 1 (hem at y 0)
const curtainGeo = (H, side) => once(`curt${H.toFixed(1)},${side}`, () => { const k = new Kit(3), W = 1.55, T = 0.36, col = 0xf6dcd2;
  const f = (u, v) => { const y = H * (1 - v), t = v < 1 - T ? smooth(v / (1 - T)) : 1, b = v < 1 - T ? 0 : smooth((v - (1 - T)) / T), w = W * (1 - 0.66 * t + 0.34 * b), out = side * (W * 0.42 * t - W * 0.1 * b), am = 0.055 + 0.04 * (1 - t) + 0.03 * b; return [(u - 0.5) * w + out, y, am * Math.sin(u * TAU * 6.5 + 0.6) + 0.03 * Math.sin(v * 5 + u * 3)]; };
  k.add(sheet(`curt${H.toFixed(1)},${side}`, 78, 22, f), col, CLOTH, 0, 0, 0, { g: 1, tint: (x, y, z) => 0.86 + 1.7 * z + (y < 0.35 ? -0.1 : 0) });
  const [cx] = f(0.5, 1 - T); k.add(once('tie', () => new THREE.TorusGeometry(1, 0.09, 8, 28).rotateX(Math.PI / 2)), 0xc9818f, CLOTH, cx, H * T, 0, { sx: 0.33, sy: 1.1, sz: 0.17 }); k.add(tube([[0, 0, 0], [0.05, -0.2, 0.05], [0.03, -0.45, 0.05]], 0.03, 8, 5), 0xc9818f, CLOTH, cx, H * T, 0.16); k.add(lathe([[0, 0], [0.075, 0], [0.05, 0.16], [0.03, 0.2], [0, 0.2]], 10), 0xd9ac58, CLOTH, cx + 0.03, H * T - 0.62, 0.21);
  for (let i = 0; i < 7; i++) k.add(once('ring', () => new THREE.TorusGeometry(0.085, 0.018, 6, 14).rotateY(Math.PI / 2)), 0xe0b45e, METAL, (i / 6 - 0.5) * W * 0.94, H + 0.02, 0);
  return k.geo(0); });
// the wall behind it all: a papered field (its own mesh, WALLPAPER) over a panelled dado, skirting and a cornice
const panelGeo = (W, H) => once(`wall${W},${H}`, () => { const k = new Kit(19), w = 0xf7efe4, d = 0xe8dccb; k.add(box(W, 2.6, 0.12, 0.01), w, PAINT, 0, 1.3, 0); k.add(box(W, 0.5, 0.24, 0.05), w, PAINT, 0, 0.25, 0.04); k.add(box(W, 0.14, 0.3, 0.05), w, PAINT, 0, 2.66, 0.05); k.add(box(W, 0.16, 0.2, 0.04), w, PAINT, 0, H - 0.9, 0.02); k.add(box(W, 0.9, 0.08, 0.01), w, PAINT, 0, H - 0.45, 0);
  for (const s of [-1, 1]) { const x = s * W / 4, w2 = W / 2 - 0.35; k.add(box(w2, 1.6, 0.16, 0.03), d, PAINT, x, 1.55, 0.0); k.add(box(w2 - 0.2, 1.4, 0.2, 0.04), w, PAINT, x, 1.55, 0.0); }
  // a print in an oak frame and a small oval one, where the wall shows between the furniture
  k.at(W / 2 - 0.62, 5.5, 0.05, {}, () => { k.add(box(1.0, 1.35, 0.08, 0.03), 0xb07c52, WOOD); k.add(box(0.84, 1.19, 0.1, 0.01), 0xfaf4e8, PAINT); k.add(box(0.6, 0.9, 0.11, 0.01), 0xa9c3cf, PAINT, 0, 0, 0, { tint: (x, y) => 0.92 + y * 0.35 }); k.add(ball(10), 0x8ba06e, PAINT, -0.05, -0.32, 0.05, { sx: 0.23, sy: 0.1, sz: 0.02 }); k.add(ball(10), 0xd98f97, PAINT, 0.08, 0.02, 0.05, { sx: 0.13, sy: 0.15, sz: 0.02 }); k.add(box(0.025, 0.3, 0.02, 0.005), 0x8a6a50, PAINT, 0.08, -0.18, 0.055); });
  k.at(-W / 2 + 0.68, 5.9, 0.05, {}, () => { k.add(TOR(), 0xcfa050, METAL, 0, 0, 0, { rx: Math.PI / 2, sx: 0.4, sz: 0.52, sy: 1 }); k.add(ball(20), 0xf7eee0, PAINT, 0, 0, 0, { sx: 0.39, sy: 0.51, sz: 0.03 }); k.add(ball(12), 0x6f6068, PAINT, 0, 0.1, 0.02, { sx: 0.12, sy: 0.15, sz: 0.02 }); k.add(ball(12), 0x6f6068, PAINT, 0, -0.18, 0.02, { sx: 0.2, sy: 0.14, sz: 0.02 }); });
  k.add(box(W, 0.3, 0.3, 0.06), w, PAINT, 0, H - 0.1, 0.05); k.add(box(W, 0.2, 0.5, 0.07), w, PAINT, 0, H + 0.12, 0.1); return k.geo(0.12, 1.5); });
const wallpaper = () => once('wallpaper', () => {      // a warm rose ground, a trellis of small sprigs and blossoms (one tile is 2.4 m)
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), r = rngOf(5), W = 512; g.fillStyle = '#eccfc4'; g.fillRect(0, 0, W, W); for (let x = 0; x < W; x += 64) { g.fillStyle = 'rgba(255,246,238,.2)'; g.fillRect(x, 0, 32, W); }
  const sprig = (x, y, f) => { g.save(); g.translate(x, y); g.scale(f, 1); g.strokeStyle = '#a9ad87'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-24, 34); g.quadraticCurveTo(-10, 0, 14, -30); g.stroke(); g.fillStyle = '#b3b992'; for (const [a, b, q] of [[-18, 16, -0.6], [-6, 2, 0.9], [-2, -12, -0.5], [8, -14, 1.0]]) { g.save(); g.translate(a, b); g.rotate(q); g.beginPath(); g.ellipse(9, 0, 10, 4.4, 0, 0, 7); g.fill(); g.restore(); }
    g.translate(16, -34); for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * 1.2566 + 0.3); g.fillStyle = i % 2 ? '#d98f97' : '#e2a3a6'; g.beginPath(); g.ellipse(8.5, 0, 8.5, 6.4, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#f6e2b2'; g.beginPath(); g.arc(0, 0, 4.2, 0, 7); g.fill(); g.restore(); };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) sprig(64 + i * 128 + (j % 2 ? 64 : 0) - (j % 2 && i === 3 ? 512 : 0), 64 + j * 128, (i + j) % 2 ? 1 : -1); for (let j = 1; j < 4; j += 2) sprig(0, 64 + j * 128, 1), sprig(512, 64 + j * 128, 1);
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(120,70,60,${0.02 + r() * 0.03})`; g.fillRect(r() * W, r() * W, 1 + r() * 2, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
});
const outside = () => once('outside', () => {        // what the panes show: a hazy morning, a bank of trees, a little garden wall
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'), r = rngOf(12), q = g.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, '#bfe0ee'); q.addColorStop(0.45, '#fdf0d6'); q.addColorStop(0.72, '#ffe2b0'); q.addColorStop(1, '#f2d9a4'); g.fillStyle = q; g.fillRect(0, 0, 256, 512);
  g.filter = 'blur(6px)'; for (let i = 0; i < 90; i++) { const y = 330 + r() * 150, k = (y - 330) / 150; g.fillStyle = `rgba(${200 - k * 90 | 0},${206 - k * 50 | 0},${130 - k * 40 | 0},.5)`; g.beginPath(); g.arc(r() * 256, y, 18 + r() * 26, 0, 7); g.fill(); }
  g.filter = 'blur(3px)'; for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,244,200,${0.2 + r() * 0.35})`; g.beginPath(); g.arc(r() * 256, 330 + r() * 160, 3 + r() * 8, 0, 7); g.fill(); } g.filter = 'none';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
});

// ---------------------------------------------------------------- lamps
// a pleated shade: rt, rb: its radius at top and foot (y from -h/2 to h/2)
const pleats = (rt, rb, h, n = 30) => sheet(`pl${rt},${rb},${h},${n}`, n * 4, 5, (u, v) => { const a = u * TAU, w = 1 + 0.035 * Math.sin(u * TAU * n), R = (rt + (rb - rt) * (v + 0.10 * Math.sin(v * Math.PI))) * w; return [Math.cos(a) * R, h / 2 - v * h, Math.sin(a) * R]; }, true);
const shadeTrim = (k, rt, rb, h, col, y = 0) => { for (const [R, t, q] of [[rt, 0.022, h / 2], [rb, 0.03, -h / 2]]) k.add(TOR(), col, CLOTH, 0, y + q, 0, { sx: R * 1.01, sz: R * 1.01, sy: t / 0.05 }); };
// a table lamp's foot: a glazed gourd on a brass ring, neck, a pull chain (the shade sits at 1.52)
const lampBaseGeo = (v) => once('lampb' + v, () => { const k = new Kit(8 + v), c = [0x9fb9bb, 0xe7a9a8, 0xf0e4cf, 0x8d9fbe][v % 4]; k.add(lathe([[0, 0], [0.36, 0], [0.38, 0.03], [0.36, 0.08], [0.24, 0.1], [0, 0.1]], 24), 0xd0a24e, METAL);
  k.add(lathe([[0, 0.1], [0.2, 0.1], [0.32, 0.22], [0.36, 0.4], [0.3, 0.58], [0.17, 0.7], [0.14, 0.78], [0.19, 0.88], [0.18, 0.97], [0.09, 1.04], [0, 1.05]], 26), c, GLAZE); k.add(lathe([[0, 1.03], [0.1, 1.03], [0.07, 1.08], [0.045, 1.12], [0.045, 1.26], [0.075, 1.28], [0.07, 1.34], [0, 1.34]], 14), 0xd9ac58, METAL);
  k.add(tube([[0.05, 1.2, 0.05], [0.1, 1.1, 0.12], [0.12, 0.95, 0.15]], 0.01, 8, 4), 0xe0b45e, METAL); k.add(ball(8), 0xe0b45e, METAL, 0.12, 0.92, 0.15, { s: 0.035 }); shadeTrim(k, 0.36, 0.62, 0.7, 0xd9a78f, 1.52); k.add(lathe([[0, 0], [0.03, 0], [0.05, 0.06], [0.02, 0.1], [0, 0.12]], 10), 0xe0b45e, METAL, 0, 1.86, 0); return k.geo(0.15, 0.4); });

// ---------------------------------------------------------------- plants
const potGeo = (v) => once('pot' + v, () => { const k = new Kit(61 + v), c = [0xf6efe6, 0xe9b9a4, 0xb9cbd2, 0xe8d3a4][v % 4], b = [0xdc9aa2, 0xf8efe4, 0xf6efe6, 0xf6efe6][v % 4];
  k.add(lathe([[0, 0], [0.44, 0], [0.5, 0.05], [0.5, 0.08], [0.42, 0.07], [0, 0.06]], 26), c, GLAZE); k.add(lathe([[0, 0.06], [0.28, 0.06], [0.3, 0.09], [0.36, 0.55], [0.4, 0.58], [0.42, 0.62], [0.42, 0.73], [0.39, 0.76], [0.35, 0.74], [0.34, 0.66], [0, 0.66]], 28), c, GLAZE); for (const y of [0.24, 0.29]) k.add(TOR(), b, GLAZE, 0, y, 0, { sx: 0.292 + y * 0.12, sz: 0.292 + y * 0.12, sy: 0.4 });
  k.add(sheet('soil', 16, 5, (u, v2) => { const a = u * TAU, R = v2 * 0.35; return [Math.cos(a) * R, 0.72 - v2 * v2 * 0.05 + 0.018 * Math.sin(a * 5 + v2 * 14) * (1 - v2 * 0.3), -Math.sin(a) * R]; }, true), 0x5c4132, PAINT);
  // a rosette of leaves at the foot, the stem with two more
  for (let i = 0; i < 6; i++) { const a = i * 2.4 + v, L = 0.5 + 0.16 * k.r(); k.add(blade(L, 0.25, 0.75, 0.35), i % 2 ? 0x6f9a55 : 0x86ad64, LEAF, Math.cos(a) * 0.05, 0.7, Math.sin(a) * 0.05, { ry: Math.PI / 2 - a, rx: 0.75 + 0.2 * k.r() }); }
  k.add(tube([[0, 0.68, 0], [0.04, 0.95, 0.02], [0.02, 1.25, -0.02], [0, 1.57, 0]], 0.032, 14, 6), 0x7ea35c, LEAF); for (const [y, a] of [[1.0, 0.6], [1.2, 3.6]]) k.add(blade(0.34, 0.17, 0.6, 0.3), 0x7ea35c, LEAF, 0.03, y, 0, { ry: a, rx: 0.8 });
  k.add(lathe([[0, 0], [0.05, 0], [0.11, 0.06], [0.12, 0.1], [0, 0.1]], 12), 0x6f9a55, LEAF, 0, 1.52, 0); return k.geo(0.28, 0.5); });
// the open flower: two rings of ribbed petals, turned up a little at the tips; its eye
const bloomGeo = (v) => once('bloomh' + v, () => { const k = new Kit(5), [a, b] = [[0xf7c8cf, 0xfbe4e4], [0xfffaf2, 0xf6ead8]][v % 2]; for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) { const t = (i + j * 0.5) / 9 * TAU, L = j ? 0.36 : 0.46; k.add(sheet(`pet${j}`, 4, 6, (u, q) => { const w = 0.19 * Math.pow(Math.max(0, Math.sin(Math.PI * (0.1 + 0.82 * q))), 0.6), x = (u - 0.5) * w; return [x, 0.02 + 0.1 * q * q - 1.2 * x * x + (j ? 0.03 + 0.06 * q : 0), 0.05 + q * L]; }), j ? b : a, PAINT, 0, 0, 0, { ry: t, tint: (x, y, z) => 0.84 + 0.42 * z }); } return k.geo(0); });
const eyeGeo = () => once('eye', () => { const k = new Kit(6); k.add(lathe([[0, -0.01], [0.13, 0], [0.14, 0.05], [0.1, 0.1], [0, 0.115]], 16), 0xe8b23c, PAINT); for (let i = 0; i < 20; i++) { const R = 0.12 * Math.sqrt((i + 0.5) / 20), a = i * 2.4; k.add(ball(6), i % 3 ? 0xf6cf62 : 0xc98524, PAINT, Math.cos(a) * R, 0.1 - R * R * 3, Math.sin(a) * R, { s: 0.022 }); } return k.geo(0); });
// a leaf of the big plant: broad, split to the vein in fingers, each finger drooping
const splitLeaf = () => once('split', () => { const P = [], I = [], n = 6; const strip = (f, m) => { const o = P.length / 3; for (let i = 0; i <= m; i++) { const [a, b] = f(i / m); P.push(...a, ...b); } for (let i = 0; i < m; i++) { const q = o + i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } };
  const z = (x, y) => -0.32 * y * y - 0.22 * x * x + 0.1 * Math.abs(x); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const y0 = i / n * 0.86, y1 = (i + 0.93) / n * 0.86, W = 0.52 * Math.pow(Math.sin(Math.PI * (0.16 + 0.74 * (i + 0.5) / n)), 0.8), up = 0.05 + 0.2 * (i / n);
    strip((t) => { const x = s * W * t, k = 1 - Math.pow(t, 3) * 0.75, m = (y0 + y1) / 2 + up * t, h = (y1 - y0) / 2 * k; return [[x, m - h, z(x, m - h)], [x, m + h, z(x, m + h) + 0.015 * (1 - t)]]; }, 4); }
  strip((t) => { const y = 0.8 + 0.3 * t, w = 0.1 * (1 - t * t); return [[-w, y, z(w, y)], [w, y, z(w, y)]]; }, 3); strip((t) => { const y = -0.02 + 1.08 * t; return [[-0.014 * (1 - t), y, z(0, y) + 0.02], [0.014 * (1 - t) + 0.002, y, z(0, y) + 0.02]]; }, 6);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; });
const basketGeo = () => once('basket', () => { const k = new Kit(22), R = (y) => 0.62 + 0.2 * Math.sin(y * 1.9 + 0.15); k.add(sheet('wick', 96, 30, (u, v) => { const y = v * 1.36, a = u * TAU, row = v * 10, q = Math.sin(u * TAU * 16 + (Math.floor(row) % 2) * Math.PI) * Math.sin((row % 1) * Math.PI), r = R(y) + 0.035 * q + 0.012 * Math.sin((row % 1) * Math.PI); return [Math.cos(a) * r, y, -Math.sin(a) * r]; }, true), 0xc99b62, PAINT, 0, 0, 0, { tint: (x, y, z) => { const d = Math.hypot(x, z) - R(y); return 0.62 + clamp(d + 0.03, 0, 0.08) * 7.5; } });
  k.add(TOR(), 0xb98850, PAINT, 0, 1.38, 0, { sx: 0.81, sz: 0.81, sy: 1.4 }); for (const s of [-1, 1]) k.add(tube([[s * 0.78, 1.2, -0.22], [s * 0.95, 1.42, -0.16], [s * 0.98, 1.5, 0], [s * 0.95, 1.42, 0.16], [s * 0.78, 1.2, 0.22]], 0.045, 14, 6), 0xb98850, PAINT); k.add(lathe([[0, 1.28], [0.5, 1.27], [0.78, 1.24]], 22), 0x5c4132, PAINT); return k.geo(0.35, 0.8); });
// its leaves on long arching stalks; st: [{ a (bearing), lean, H, leaves: [size] }]
function leavesGeo(st) { const k = new Kit(24), G = [0x4f8a4b, 0x5e9a55, 0x3f7a48, 0x6aa95e]; let n = 0;
  for (const s of st) s.L.forEach((len, i) => { const t = i / Math.max(1, s.L.length - 1), a = s.a + i * 2.4, out = (0.35 + 0.95 * (1 - t)) * (0.8 + s.lean), h = s.H * (0.35 + 0.65 * t), X = Math.cos(a) * out, Z = Math.sin(a) * out;
    k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0.1 * Math.cos(s.a), 0, 0.1 * Math.sin(s.a)), V3(X * 0.3, h * 0.55, Z * 0.3), V3(X, h, Z)]), 8, 0.028, 5), 0x6f8f4e, LEAF); k.add(splitLeaf(), G[(n++) % 4], LEAF, X, h, Z, { ry: Math.PI / 2 - a, rx: 0.75 + 0.75 * (1 - t), s: len * 1.05, v: 0.2, tint: (x, y) => 0.86 + 0.24 * y + 0.12 * (Math.abs(x) < 0.03 ? 1 : 0) }); });
  return k.geo(0); }

// ---------------------------------------------------------------- the reading corner
const ROSE = { c: 0xb9707f, l: 0xcf8c98, d: 0x9a5768 }, SAGE = { c: 0x8f9f84, l: 0xa9b79c, d: 0x74846b };
// a deep armchair: rolled arms with pleated faces, a buttoned back between two wings, turned feet, a woollen throw
const armchairGeo = (v) => once('armch' + v, () => { const k = new Kit(41 + v), c = v ? SAGE : ROSE, W = 2.9;
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(lathe([[0, 0], [0.07, 0], [0.1, 0.04], [0.07, 0.1], [0.14, 0.24], [0.16, 0.34], [0, 0.36]], 12), 0x7a4e34, WOOD, x * 1.18, 0, z * 1.02);
  k.add(box(W - 0.3, 0.52, 2.4, 0.12), c.c, CLOTH, 0, 0.6, 0); for (const y of [0.4, 0.84]) k.add(tube([[-1.3, 0, 1.2], [0, 0, 1.23], [1.3, 0, 1.2]], 0.03, 10, 5), c.d, CLOTH, 0, y, 0.0);
  for (const s of [-1, 1]) { k.add(box(0.44, 1.1, 2.35, 0.14), c.c, CLOTH, s * 1.2, 1.05, 0.02); k.add(once('arm', () => new THREE.CylinderGeometry(0.33, 0.33, 2.42, 22, 6).rotateX(Math.PI / 2)), c.l, CLOTH, s * 1.24, 1.62, 0.04, { sx: 1.05, sy: 0.92 });
    k.add(sheet('armface', 44, 5, (u, q) => { const a = u * TAU, R = q * 0.335; return [Math.cos(a) * R, Math.sin(a) * R * 0.92, 0.05 * (1 - q) + 0.02 * q * Math.sin(a * 11)]; }, true), c.c, CLOTH, s * 1.24, 1.62, 1.26, { tint: (x, y, z) => 0.8 + 5 * z }); k.add(ball(10), c.d, CLOTH, s * 1.24, 1.62, 1.31, { sx: 0.06, sy: 0.06, sz: 0.04 }); k.add(tube([[s * 1.24 + 0.32 * -s, 1.55, 1.26], [s * 1.24 + 0.2 * -s, 0.9, 1.21], [s * 1.24 + 0.2 * -s, 0.4, 1.2]], 0.028, 10, 5), c.d, CLOTH);
    // the wing
    k.add(sheet('wing' + s, 14, 12, (u, q) => { const y = 1.7 + q * 1.62, dp = 0.95 * (1 - 0.62 * smooth((q - 0.45) / 0.55)) * (0.72 + 0.28 * Math.sin(q * Math.PI)), a = u * TAU, z = -0.85 + (0.5 + 0.5 * Math.cos(a)) * dp, x = s * (1.22 + 0.16 * Math.sin(a) + 0.12 * (z + 0.85)); return [x, y, z]; }, true), c.c, CLOTH, 0, 0, 0, { g: 1 }); }
  k.add(box(W - 0.5, 2.4, 0.42, 0.16), c.c, CLOTH, 0, 2.05, -1.02, { g: 1 }); k.add(once('arm2', () => new THREE.CylinderGeometry(0.24, 0.24, 2.6, 18, 4).rotateZ(Math.PI / 2)), c.l, CLOTH, 0, 3.28, -0.94);
  const B = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - (j % 2); i++) B.push([(i - (j % 2 ? 1 : 1.5)) * 0.52, 1.95 + j * 0.36]);
  k.add(sheet('tuft', 44, 34, (u, q) => { const x = (u - 0.5) * 2.14, y = 1.3 + q * 1.95, e = Math.min(1, Math.min(u, 1 - u) * 7, Math.min(q, 1 - q) * 8); let d = 9; for (const [a, b] of B) d = Math.min(d, Math.hypot(x - a, y - b)); const crease = Math.min(1, d / 0.3); return [x, y, -0.86 + 0.3 * Math.sqrt(Math.max(0, e)) * (0.55 + 0.45 * Math.sqrt(crease))]; }), c.l, CLOTH, 0, 0, 0, { g: 1, tint: (x, y, z) => 0.72 + 0.5 * clamp((z + 0.86) / 0.3) });
  for (const [a, b] of B) k.add(ball(8), c.d, CLOTH, a, b, -0.67, { sx: 0.045, sy: 0.045, sz: 0.03 });
  // the throw over the left arm: broad stripes, a fringe
  const thr = (u, q) => { const s = (u - 0.45) * 2.9, a = clamp(s / 0.36, -1.5, 1.5), over = Math.abs(s) > 0.54 ? Math.abs(s) - 0.54 : 0; return [-1.24 + Math.sin(a) * 0.4 + Math.sign(s) * 0.03 * Math.sin(q * 22) * Math.min(1, over * 2) - (s < 0 ? 0.05 * over : -0.02), 1.64 + Math.cos(a) * 0.36 - over, 0.1 + (q - 0.5) * 1.15 + 0.03 * Math.sin(u * 9)]; };
  k.add(sheet('throw', 40, 26, thr), 0xf5e6d0, CLOTH, 0, 0, 0, { tint: (x, y, z) => { const f = ((z + 0.5) * 4.6) % 1; return f < 0.2 ? 0.62 : f < 0.28 ? 0.8 : 1; } }); for (let i = 0; i < 22; i++) { const p = thr(0, (i + 0.5) / 22); rod(k, p, [p[0] - 0.02, p[1] - 0.17, p[2] + (k.r() - 0.5) * 0.04], 0.014, 0xf5e6d0, CLOTH); }
  return k.geo(0.35, 1.0); });
const seatGeo = (v) => once('seat' + v, () => { const k = new Kit(43), c = v ? SAGE : ROSE; k.add(sheet('seat', 48, 16, (u, q) => { const a = u * TAU, ph = (q - 0.5) * Math.PI, e = (t, p) => Math.sign(t) * Math.pow(Math.abs(t), p), cp = Math.pow(Math.max(0, Math.cos(ph)), 0.35); return [cp * e(Math.cos(a), 0.28) * 0.94, e(Math.sin(ph), 0.7) * 0.25 * (1 + 0.14 * (1 - Math.min(1, cp * Math.abs(Math.cos(a))))), -cp * e(Math.sin(a), 0.28) * 1.05]; }, true), c.l, CLOTH);
  for (const y of [-0.17, 0.17]) k.add(tube(Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU, e = (t) => Math.sign(t) * Math.pow(Math.abs(t), 0.3); return [e(Math.cos(a)) * 0.945, y, e(Math.sin(a)) * 1.055]; }), 0.026, 60, 5, true), c.d, CLOTH); return k.geo(0); });
// beside it: a tall lamp on a lion-footed stand (shade at 4.6), a small round table with tea and an open book
const floorLampGeo = () => once('flamp', () => { const k = new Kit(44); k.add(lathe([[0, 0], [0.46, 0], [0.48, 0.05], [0.4, 0.1], [0.2, 0.14], [0.09, 0.2], [0.07, 0.34], [0.12, 0.4], [0.12, 0.46], [0.05, 0.52], [0.045, 2.2], [0.1, 2.26], [0.1, 2.34], [0.045, 2.4], [0.045, 4.3], [0.09, 4.33], [0.09, 4.4], [0, 4.42]], 22), 0xcfa050, METAL);
  shadeTrim(k, 0.405, 0.837, 0.837, 0xd9a78f, 4.6); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; k.add(lathe([[0, 0], [0.026, 0], [0.012, 0.1], [0, 0.11]], 6), 0xd9a78f, CLOTH, Math.cos(a) * 0.84, 4.07, Math.sin(a) * 0.84); } return k.geo(0.2, 0.6); });
const teaTableGeo = () => once('teat', () => { const k = new Kit(45), w = 0xf6eee2; k.add(lathe([[0, 1.62], [0.6, 1.62], [0.74, 1.66], [0.78, 1.7], [0.76, 1.75], [0.7, 1.74], [0.68, 1.72], [0, 1.72]], 36), w, PAINT); k.add(lathe([[0, 0.34], [0.09, 0.34], [0.14, 0.42], [0.08, 0.55], [0.06, 0.9], [0.12, 1.1], [0.13, 1.2], [0.06, 1.34], [0.1, 1.56], [0.2, 1.63], [0, 1.64]], 18), w, PAINT);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.4, x = Math.cos(a), z = Math.sin(a); k.add(tube([[x * 0.06, 0.46, z * 0.06], [x * 0.28, 0.4, z * 0.28], [x * 0.46, 0.14, z * 0.46], [x * 0.6, 0.05, z * 0.6]], 0.052, 14, 7), w, PAINT); k.add(ball(8), w, PAINT, x * 0.61, 0.05, z * 0.61, { s: 0.07, sy: 0.05 }); }
  // the cup, half full, in its saucer with a spoon; the book left open, face up
  k.at(0.3, 1.74, 0.18, {}, () => { k.add(lathe([[0, 0], [0.13, 0], [0.24, 0.045], [0.25, 0.06], [0.14, 0.03], [0, 0.03]], 24), 0xfaf4ec, GLAZE); k.add(lathe([[0, 0.03], [0.08, 0.03], [0.15, 0.1], [0.17, 0.24], [0.155, 0.24], [0.14, 0.12], [0.09, 0.06]], 24), 0xfaf4ec, GLAZE); k.add(lathe([[0, 0.2], [0.152, 0.2]], 20), 0xb06a34, GLAZE); k.add(tube([[0.16, 0.2, 0], [0.24, 0.2, 0], [0.24, 0.12, 0], [0.14, 0.09, 0]], 0.016, 12, 6), 0xfaf4ec, GLAZE); k.add(TOR(), 0xdc8f9c, GLAZE, 0, 0.238, 0, { sx: 0.163, sz: 0.163, sy: 0.2 }); rod(k, [-0.05, 0.06, 0.18], [0.2, 0.07, 0.1], 0.011, 0xe6d9c0); });
  k.at(-0.26, 1.74, -0.12, { ry: 0.5 }, () => { for (const s of [-1, 1]) { k.add(box(0.44, 0.02, 0.58, 0.008), 0x8c4a52, CLOTH, s * 0.225, 0.012, 0); k.add(sheet('page' + s, 10, 2, (u, q) => [s * (0.005 + u * 0.41), 0.025 + 0.075 * Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.55 + 0.1) * (1 - 0.6 * u), (q - 0.5) * 0.54]), 0xfbf3e2, PAINT); k.add(box(0.41, 0.05, 0.54, 0.01), 0xf3e8d2, PAPER, s * 0.21, 0.04, 0, { sy: 0.7 }); for (let i = 0; i < 7; i++) k.add(box(0.28, 0.004, 0.012, 0.001), 0xb9a893, PAINT, s * 0.22, 0.104 - 0.012 * 1, -0.2 + i * 0.062); } k.add(box(0.03, 0.006, 0.7, 0.002), 0xc9566c, CLOTH, 0.02, 0.1, 0.1); });
  return k.geo(0.25, 0.5); });

// ---------------------------------------------------------------- the desk
const chairGeo = (v) => once('chair' + v, () => { const k = new Kit(71 + v), w = 0xb07c52, d = 0x94633f; for (const x of [-0.74, 0.74]) { k.add(turned(1.5, 0.12), w, WOOD, x, 0, -0.72); k.add(tube([[x, 0, 0.86], [x * 0.99, 0.8, 0.78], [x * 0.97, 1.6, 0.76], [x * 0.94, 2.6, 0.9], [x * 0.9, 3.45, 1.08]], 0.085, 18, 8), w, WOOD, 0, 0, 0, { g: 1 }); k.add(ball(10), w, WOOD, x * 0.9, 3.5, 1.09, { s: 0.11 }); rod(k, [x, 0.55, -0.72], [x, 0.55, 0.8], 0.05, d, WOOD); }
  rod(k, [-0.72, 0.8, -0.72], [0.72, 0.8, -0.72], 0.05, d, WOOD); rod(k, [-0.72, 0.7, 0.8], [0.72, 0.7, 0.8], 0.05, d, WOOD); k.add(box(1.8, 0.16, 1.75, 0.07), w, WOOD, 0, 1.55, 0); for (const [y, z] of [[2.15, 0.83], [2.7, 0.92], [3.2, 1.02]]) k.add(sheet('slat', 10, 2, (u, q) => [(u - 0.5) * 1.36, (q - 0.5) * 0.3 + 0.05 * Math.sin(u * Math.PI), 0.09 * Math.sin(u * Math.PI)]), w, WOOD, 0, y, z, { g: 0 }), k.add(box(1.36, 0.05, 0.06, 0.02), d, WOOD, 0, y - 0.16, z);
  for (const s of [-1, 1]) k.add(tube([[s * 0.68, 1.75, 0.76], [s * 0.75, 1.6, 0.84], [s * 0.6, 1.4, 0.95]], 0.022, 8, 5), v ? 0x74846b : 0x9a5768, CLOTH); return k.geo(0.3, 0.8); });
// the desk, 4.6 wide, its top at 2.62: a pedestal of three drawers, turned legs, a low rack along the back; and what lies on it
const deskGeo = () => once('desk', () => { const k = new Kit(73), w = 0xb07c52, d = 0x94633f, f = 0xf1e6d6; k.add(box(4.8, 0.14, 2.3, 0.05), w, WOOD, 0, 2.55, 0); k.add(box(4.6, 0.12, 2.12, 0.03), d, WOOD, 0, 2.43, 0); k.add(box(2.7, 0.3, 0.09, 0.02), w, WOOD, -0.72, 2.24, 0.96); k.add(box(1.1, 0.2, 0.05, 0.02), f, PAINT, -0.72, 2.25, 1.01); pull(k, -0.72, 2.27, 1.03);
  for (const z of [-0.88, 0.88]) k.add(turned(2.4, 0.15), w, WOOD, -2.05, 0, z); k.add(box(1.5, 2.1, 2.02, 0.04), w, WOOD, 1.45, 1.35, 0, { g: 1 }); k.add(box(1.6, 0.2, 2.1, 0.04), d, WOOD, 1.45, 0.24, 0); for (const x of [0.85, 2.05]) for (const z of [-0.85, 0.85]) k.add(lathe([[0, 0], [0.08, 0], [0.12, 0.06], [0.09, 0.14], [0, 0.15]], 10), d, WOOD, x, 0, z);
  for (let i = 0; i < 3; i++) { const y = 0.72 + i * 0.63; k.add(box(1.32, 0.54, 0.08, 0.02), f, PAINT, 1.45, y, 1.02); k.add(box(1.12, 0.36, 0.06, 0.03), 0xfbf4ea, PAINT, 1.45, y, 1.05); pull(k, 1.45, y + 0.03, 1.09); }
  k.add(box(4.5, 0.08, 0.5, 0.02), w, WOOD, 0, 3.35, -0.84); for (const x of [-2.2, -0.7, 0.8, 2.2]) k.add(box(0.08, 0.72, 0.5, 0.02), w, WOOD, x, 2.98, -0.84, { g: 1 }); k.add(box(4.5, 0.7, 0.05, 0.02), d, WOOD, 0, 2.98, -1.08);
  const B = [0x8c4a52, 0xe3cfb0, 0x5f7688, 0xb8894c, 0x7d8f72, 0xc98f9b]; let x = -2.08; for (let i = 0; i < 9; i++) { const t = 0.1 + k.r() * 0.05, h = 0.46 + k.r() * 0.14; k.add(box(t, h, 0.36, 0.015), B[i % 6], CLOTH, x + t / 2, 2.62 + h / 2, -0.82, { g: 1, v: 0.1 }); x += t + 0.012; }
  for (let i = 0; i < 4; i++) k.add(box(1.1, 0.03, 0.42, 0.01), [0xfbf3e2, 0xf0dcd2, 0xe3ead8, 0xfbf3e2][i], PAPER, 1.5 + (k.r() - 0.5) * 0.05, 2.65 + i * 0.05, -0.82, { ry: (k.r() - 0.5) * 0.05 });
  // on the rack: a photograph, a cactus, an old camera
  k.at(-1.5, 3.39, -0.84, { ry: 0.2 }, () => ornament(k, 2, 0.6)); k.at(1.55, 3.39, -0.84, { s: 0.9 }, () => { k.add(lathe([[0, 0], [0.17, 0], [0.22, 0.3], [0.24, 0.3], [0.24, 0.36], [0, 0.34]], 16), 0xe7a98e, PAINT); k.add(sheet('cact', 40, 10, (u, q) => { const a = u * TAU, R = 0.17 * Math.sin(Math.min(1, 0.25 + q * 0.75) * Math.PI) * (1 + 0.13 * Math.cos(a * 9)) + 0.001; return [Math.cos(a) * R, 0.33 + q * 0.42, -Math.sin(a) * R]; }, true), 0x6f9a66, LEAF); k.add(ball(8), 0xf09aa8, PAINT, 0, 0.76, 0, { s: 0.06 }); });
  k.at(0.05, 3.39, -0.84, { ry: -0.25 }, () => { k.add(box(0.6, 0.36, 0.26, 0.04), 0x4a3f44, PAINT, 0, 0.18, 0); k.add(box(0.6, 0.09, 0.27, 0.03), 0xd8cfc4, METAL, 0, 0.36, 0); k.add(lathe([[0, 0], [0.13, 0], [0.13, 0.14], [0.1, 0.16], [0.09, 0.12], [0, 0.11]], 18), 0xc9c2ba, METAL, 0, 0.17, 0.13, { rx: Math.PI / 2 }); k.add(ball(8), 0xc9566c, PAINT, 0.2, 0.42, 0, { s: 0.035 }); });
  // the laptop's base and keys, a mug of pencils, sketches, an eraser and a ruler
  k.at(-0.6, 2.62, 0.2, { ry: 0.15 }, () => { k.add(box(1.5, 0.07, 1.05, 0.03), 0xdedad6, METAL, 0, 0.035, 0); k.add(box(1.3, 0.01, 0.5, 0.004), 0x8d8a92, PAINT, 0, 0.071, -0.14); const key = once('key', () => new THREE.BoxGeometry(0.082, 0.02, 0.078)); for (let a = 0; a < 5; a++) for (let b = 0; b < 13; b++) if (a < 4 || b < 3 || b > 8) k.add(key, 0x3c3a42, PAINT, -0.6 + b * 0.1, 0.08, -0.34 + a * 0.098); k.add(box(0.46, 0.02, 0.05, 0.005), 0x3c3a42, PAINT, 0.0, 0.08, 0.052); k.add(box(0.5, 0.006, 0.28, 0.002), 0xc6c2be, METAL, 0, 0.073, 0.33); });
  k.at(0.62, 2.62, -0.28, {}, () => { k.add(lathe([[0, 0], [0.16, 0], [0.17, 0.03], [0.17, 0.38], [0.15, 0.38], [0.15, 0.05], [0, 0.05]], 20), 0xe7a9a8, GLAZE); k.add(tube([[0.16, 0.3, 0], [0.28, 0.28, 0], [0.27, 0.12, 0], [0.16, 0.1, 0]], 0.022, 12, 6), 0xe7a9a8, GLAZE); const Pn = [0xe0b04a, 0xc9566c, 0x5f8fb0, 0x7fa860, 0xd98a4a, 0x7a6aa8]; for (let i = 0; i < 6; i++) { const a = i * 1.05, x0 = Math.cos(a) * 0.06, z0 = Math.sin(a) * 0.06, x1 = Math.cos(a) * 0.17, z1 = Math.sin(a) * 0.17, h = 0.62 + 0.1 * k.r(); rod(k, [x0, 0.06, z0], [x1, h, z1], 0.021, Pn[i], PAINT); k.add(lathe([[0, 0.07], [0.02, 0]], 6), 0xf0d9b4, PAINT, x1, h, z1); } });
  for (const [a, b, q, c] of [[0.55, 0.55, 0.4, 0xfffaf0], [0.75, 0.62, -0.15, 0xfdf4ea], [-1.75, 0.45, 0.2, 0xfffaf0]]) { k.at(a, 2.625 + 0.004 * q, b, { ry: q }, () => { k.add(box(0.62, 0.008, 0.82, 0.002), c, PAINT, 0, 0.004, 0); for (let i = 0; i < 5; i++) k.add(tube([[-0.2 + 0.05 * i, 0.012, -0.25 + 0.1 * i], [-0.05 + 0.05 * i, 0.012, -0.32 + 0.12 * i], [0.12, 0.012, -0.2 + 0.1 * i]], 0.006, 8, 3), i % 2 ? 0xc98f9b : 0x7f90a6, PAINT); }); }
  rod(k, [0.2, 2.66, 0.95], [0.9, 2.66, 0.82], 0.022, 0xe0b04a, PAINT); k.add(box(0.2, 0.08, 0.11, 0.02), 0xf2b7bd, PAINT, 1.1, 2.66, 0.9, { ry: 0.5 });
  kitBook(k, 0.95, 0.13, 0.7, 0x5f7688, 1.62, 2.62, 0.35, { ry: 0.2 }); kitBook(k, 0.85, 0.11, 0.64, 0xc98f9b, 1.66, 2.75, 0.35, { ry: -0.15 });
  return k.geo(0.3, 0.9); });
// its lamp on two jointed arms with springs (the shade is the maker's own, at the end)
const armLampGeo = () => once('armlamp', () => { const k = new Kit(74), c = 0x8fa58d; k.add(lathe([[0, 0], [0.32, 0], [0.33, 0.05], [0.26, 0.1], [0.08, 0.13], [0.06, 0.2], [0, 0.2]], 22), c, PAINT); const A = [0, 0.18, 0], B = [-0.42, 1.3, 0], C = [-0.95, 1.72, 0]; for (const z of [-0.05, 0.05]) { rod(k, [A[0], A[1], z], [B[0], B[1], z], 0.024, c, PAINT); rod(k, [B[0], B[1], z], [C[0], C[1], z], 0.024, c, PAINT); }
  for (const p of [A, B, C]) k.add(lathe([[0, -0.09], [0.075, -0.09], [0.075, 0.09], [0, 0.09]], 14), 0xcfa050, METAL, p[0], p[1], 0, { rx: Math.PI / 2 }); k.add(tube(Array.from({ length: 40 }, (_, i) => [-0.02 - 0.18 * i / 39 + 0.04 * Math.cos(i * 1.3), 0.25 + 0.48 * i / 39, 0.04 * Math.sin(i * 1.3)]), 0.009, 120, 4), 0xcfa050, METAL); return k.geo(0); });
const screenTex = () => once('screenTex', () => {      // the drawing on the screen: a house on a hill, a wide sky
  const c = document.createElement('canvas'); c.width = 256; c.height = 152; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 152); q.addColorStop(0, '#5a86c8'); q.addColorStop(0.6, '#f6c9b0'); q.addColorStop(1, '#fbe3c0'); g.fillStyle = q; g.fillRect(0, 0, 256, 152);
  g.fillStyle = '#fff6ea'; for (const [x, y, s] of [[60, 40, 1], [170, 30, 1.3], [120, 58, 0.7]]) for (const [a, b, R] of [[0, 0, 11], [13, 3, 9], [-13, 4, 8], [4, -6, 9]]) { g.beginPath(); g.arc(x + a * s, y + b * s, R * s, 0, 7); g.fill(); } g.fillStyle = '#7fa46a'; g.beginPath(); g.moveTo(0, 122); g.quadraticCurveTo(80, 84, 160, 112); g.quadraticCurveTo(210, 126, 256, 108); g.lineTo(256, 152); g.lineTo(0, 152); g.fill(); g.fillStyle = '#f5ead8'; g.fillRect(96, 82, 30, 20); g.fillStyle = '#c2606c'; g.beginPath(); g.moveTo(91, 83); g.lineTo(111, 68); g.lineTo(131, 83); g.fill();
  g.fillStyle = 'rgba(40,44,60,.85)'; g.fillRect(0, 0, 256, 11); g.fillRect(0, 11, 18, 141); g.fillStyle = '#ff9fc2'; for (let i = 0; i < 7; i++) g.fillRect(5, 18 + i * 14, 8, 8); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
});

// ---------------------------------------------------------------- toys
const TOY = [0xd9707f, 0xf2dcae, 0x7f9fc0, 0xe6ac4f, 0x9bb588, 0xf0b9b6];
const wedge = (w, h, d) => once(`wdg${w},${h},${d}`, () => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d - 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 }).translate(0, 0.03, -d / 2 + 0.03); });
const archG = (w, h, d, r) => once(`arch${w},${h},${d},${r}`, () => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-r, 0); s.absarc(0, 0, r, Math.PI, 0, true); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d - 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 1, curveSegments: 14 }).translate(0, 0, -d / 2 + 0.03); });
// a castle of wooden bricks, a little train going round it, a ring stacker, a top (3.6 x 3.6)
const toysGeo = () => once('toys', () => { const k = new Kit(82), T = (i) => TOY[i % 6]; const cube = (x, y, z, w, h, d, c, ry = 0) => k.add(box(w, h, d, 0.05), T(c), WOOD, x, y + h / 2, z, { ry, v: 0.05 }), cyl = (x, y, z, R, h, c) => k.add(lathe([[0, 0], [R - 0.03, 0], [R, 0.03], [R, h - 0.03], [R - 0.03, h], [0, h]], 20), T(c), WOOD, x, y, z), cone = (x, y, z, R, h, c) => k.add(lathe([[0, 0], [R, 0], [R, 0.05], [0.04, h], [0, h]], 20), T(c), WOOD, x, y, z);
  k.at(-0.55, 0, -0.65, { ry: 0.35 }, () => { cube(0, 0, 0, 2.2, 0.42, 1.0, 1); for (const s of [-1, 1]) { cyl(s * 0.82, 0.42, 0, 0.36, 1.0, s > 0 ? 2 : 0); cyl(s * 0.82, 1.42, 0, 0.42, 0.14, 1); cone(s * 0.82, 1.56, 0, 0.42, 0.72, s > 0 ? 0 : 3); } k.add(archG(1.0, 0.7, 0.7, 0.3), T(3), WOOD, 0, 0.42, 0, { v: 0.05 }); cube(0, 1.12, 0, 1.0, 0.24, 0.7, 4); cube(-0.26, 1.36, 0, 0.4, 0.4, 0.4, 5, 0.1); k.add(wedge(0.5, 0.34, 0.42), T(0), WOOD, -0.26, 1.76, 0, { ry: 0.1 }); cube(0.28, 1.36, 0.05, 0.34, 0.34, 0.34, 2, 0.4); });
  // the train
  const car = (x, z, ry, c, loco) => k.at(x, 0, z, { ry }, () => { for (const s of [-1, 1]) for (const q of [-1, 1]) k.add(lathe([[0, -0.05], [0.13, -0.05], [0.15, 0], [0.13, 0.05], [0, 0.05]], 14), 0x7a4e34, WOOD, s * 0.24, 0.15, q * 0.25, { rx: Math.PI / 2 }); k.add(box(0.8, 0.12, 0.42, 0.04), 0xc99a66, WOOD, 0, 0.24, 0);
    if (loco) { k.add(lathe([[0, 0], [0.17, 0], [0.19, 0.03], [0.19, 0.46], [0, 0.48]], 16), T(c), WOOD, 0.36, 0.5, 0, { rz: Math.PI / 2 }); k.add(box(0.32, 0.5, 0.42, 0.04), T(c + 1), WOOD, -0.2, 0.54, 0); k.add(box(0.42, 0.07, 0.5, 0.03), T(c), WOOD, -0.2, 0.82, 0); k.add(lathe([[0, 0], [0.05, 0], [0.05, 0.14], [0.09, 0.2], [0, 0.2]], 12), T(3), WOOD, 0.24, 0.67, 0); } else { k.add(box(0.72, 0.26, 0.38, 0.04), T(c), WOOD, 0, 0.42, 0); for (let i = 0; i < 3; i++) k.add(ball(10), T(i + c + 1), WOOD, -0.2 + i * 0.2, 0.6, 0, { s: 0.11 }); } });
  car(0.05, 1.25, 0.1, 0, true); car(-0.85, 1.2, -0.18, 2, false); car(-1.62, 0.92, -0.62, 4, false);
  k.at(1.15, 0, -1.0, {}, () => { k.add(lathe([[0, 0], [0.38, 0], [0.4, 0.05], [0.36, 0.1], [0, 0.1]], 22), 0xc99a66, WOOD); rod(k, [0, 0.1, 0], [0, 0.95, 0], 0.05, 0xc99a66, WOOD); for (let i = 0; i < 5; i++) k.add(once(`tr${i}`, () => new THREE.TorusGeometry(0.27 - i * 0.03, 0.085, 10, 22).rotateX(Math.PI / 2)), T([0, 3, 1, 4, 2][i]), WOOD, 0, 0.19 + i * 0.155, 0); k.add(ball(12), T(0), WOOD, 0, 1.0, 0, { s: 0.11 }); });
  k.at(1.35, 0.02, 0.05, { rz: -0.42 }, () => { k.add(lathe([[0, 0], [0.03, 0.04], [0.1, 0.12], [0.3, 0.26], [0.32, 0.32], [0.22, 0.4], [0.05, 0.44], [0.035, 0.7], [0.06, 0.74], [0, 0.78]], 22), T(2), WOOD, 0, 0, 0, { tint: (x, y) => y > 0.24 && y < 0.34 ? 1.35 : 1 }); });
  cube(1.55, 0, 0.55, 0.5, 0.5, 0.5, 5, 0.5); return k.geo(0.3, 0.6); });

// ---------------------------------------------------------------- the small things of the heaps (drawn as instances)
// a book lying flat, 1.3 x 0.26 x 1.0, its spine at -z. cover: two boards, a rounded back with raised bands (instance colour);
// inside: the pages, the fore-edge hollowed, a ribbon, and gilt: a panel on the back, a frame on the front board
// (about 230 are drawn at once, twice with their shadows: whatever the eye cannot tell from a flat patch is one)
const patch = (w, d, face) => once(`pt${w},${d},${face}`, () => { const g = new THREE.PlaneGeometry(w, d); return face === 'y' ? g.rotateX(-Math.PI / 2) : g.rotateY(face * Math.PI / 2); });
const brick = (w, h, d) => once(`bk${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
const bookCover = () => once('bcover', () => { const k = new Kit(1), U = [0, 2, 3, 4, 5, 6, 7, 9, 10, 11, 13]; k.add(box(1.3, 0.034, 0.97, 0.012), 0xffffff, CLOTH, 0, 0.113, 0.015, { v: 0 }); k.add(brick(1.3, 0.034, 0.97), 0xffffff, CLOTH, 0, -0.113, 0.015, { v: 0 });
  k.add(sheet('bback', 10, 5, (u, v) => { const a = (0.5 - v) * Math.PI, i = U[Math.round(u * 10)], x = (i / 13 - 0.5) * 1.3, b = i === 3 || i === 6 || i === 10 ? 0.014 : 0; return [x, Math.sin(a) * (0.128 + b), -0.44 - Math.cos(a) * (0.085 + b)]; }), 0xffffff, CLOTH, 0, 0, 0, { g: 0, v: 0, tint: (x) => Math.abs(x) > 0.6 ? 0.8 : 0.92 }); const g = k.geo(0); g.deleteAttribute('aG'); return g; });
const bookPages = () => once('bpages', () => { const k = new Kit(2); k.add(sheet('fore', 1, 6, (u, v) => [(u - 0.5) * 1.23, (v - 0.5) * 0.19, 0.46 - 0.03 * Math.sin(v * Math.PI)]), 0xf6ecd8, PAPER); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.add(patch(0.88, 0.03, s), i % 2 ? 0xe6d8bf : 0xfaf2e2, PAPER, s * 0.617, -0.07 + i * 0.047, 0, { v: 0 }); k.add(brick(1.22, 0.186, 0.88), 0xf6ecd8, PAPER, 0, 0, 0, { v: 0 });
  const G = 0xe6bd6a, y = 0.1332; for (const s of [-1, 1]) { k.add(patch(1.1, 0.014, 'y'), G, METAL, 0, y, 0.03 + s * 0.36, { v: 0 }); k.add(patch(0.014, 0.734, 'y'), G, METAL, s * 0.55, y, 0.03, { v: 0 }); } k.add(once('medal', () => new THREE.CircleGeometry(0.1, 6).rotateX(-Math.PI / 2)), G, METAL, 0, y, 0.03, { v: 0 });
  k.add(sheet('gilt', 1, 5, (u, v) => { const a = (0.5 - v) * 2.0; return [0.13 + u * 0.24, Math.sin(a) * 0.131, -0.443 - Math.cos(a) * 0.09]; }), G, METAL, 0, 0, 0, { v: 0 }); k.add(patch(0.03, 0.18, 'y'), 0xc9566c, CLOTH, 0.3, -0.058, 0.53, { v: 0 }); const g = k.geo(0); g.deleteAttribute('aG'); return g; });
// the piping round a square cushion and its button
const pipingGeo = (w, h, d) => once(`pip${w},${h},${d}`, () => { const k = new Kit(3), e = (t) => Math.sign(t) * Math.pow(Math.abs(t), 0.3), pts = Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU, X = e(Math.cos(a)), Z = e(Math.sin(a)); return [X * w / 2 * (1 - 0.05 * (1 - Z * Z)), 0, Z * d / 2 * (1 - 0.05 * (1 - X * X))]; }); k.add(tube(pts, 0.032, 56, 5, true), 0xffffff, CLOTH); k.add(ball(8), 0xffffff, CLOTH, 0, h * 0.485, 0, { sx: 0.075, sy: 0.035, sz: 0.075 }); const g = k.geo(0); g.deleteAttribute('aG'); return g; });
// a folded blanket: thick soft layers, their folds to the front, two woven stripes across one end
const blanketGeo = () => once('blank', () => { const k = new Kit(4), W = 1.5, D = 1.05, h = 0.13; for (let i = 0; i < 3; i++) { const y = h * (i + 0.5), w = W - 0.03 * (i % 2), x = (i - 1) * 0.012; k.add(rbox(w, h * 1.08, D - 0.02 * i, 0.06), COL.sage, CLOTH, x, y, 0, { v: 0.1 }); for (const [a, b] of [[0.42, 0.13], [0.56, 0.05]]) k.add(box(b, h * 1.1, D + 0.01 - 0.02 * i, 0.04), COL.cream, CLOTH, x + a, y, 0, { v: 0.04 }); } return k.geo(0.3, 0.3); });
// a storage box, 1.36 x 0.84 x 1.06 (body), its lid with a lip, a brass frame for the label, a hand hole at each end
const boxBody = () => once('xbody', () => { const k = new Kit(5); k.add(box(1.36, 0.84, 1.06, 0.035), 0xffffff, PAINT, 0, -0.08, 0, { v: 0 }); for (const s of [-1, 1]) { k.add(box(0.014, 0.12, 0.36, 0.006), 0xffffff, PAINT, s * 0.68, 0.06, 0, { v: 0, tint: () => 0.35 }); } for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [-0.42, 0.24]) { k.add(box(0.13, 0.13, 0.02, 0.008), 0xffffff, PAINT, x * 0.62, y, z * 0.53, { v: 0, tint: () => 0.72 }); } const g = k.geo(0); g.deleteAttribute('aG'); return g; });
const boxLid = () => once('xlid', () => { const k = new Kit(5); k.add(box(1.46, 0.17, 1.16, 0.035), 0xffffff, PAINT, 0, 0.415, 0, { v: 0 }); k.add(box(1.32, 0.02, 1.02, 0.008), 0xffffff, PAINT, 0, 0.503, 0, { v: 0, tint: () => 0.93 }); k.add(tube([[-0.73, 0.38, 0], [-0.6, 0.51, 0], [0, 0.518, 0], [0.6, 0.51, 0], [0.73, 0.38, 0]], 0.02, 14, 5), 0xffffff, CLOTH, 0, 0, 0.0, { tint: () => 0.68, v: 0 }); const g = k.geo(0); g.deleteAttribute('aG'); return g; });
const boxLabel = () => once('xlabel', () => { const k = new Kit(5); for (const s of [-1, 1]) { k.add(box(0.5, 0.26, 0.016, 0.004), 0xfbf6ec, PAINT, 0, -0.06, s * 0.536, { v: 0 }); for (const q of [-1, 1]) { k.add(box(0.56, 0.03, 0.03, 0.008), 0xd9ac58, METAL, 0, -0.06 + q * 0.14, s * 0.54, { v: 0 }); k.add(box(0.03, 0.31, 0.03, 0.008), 0xd9ac58, METAL, q * 0.265, -0.06, s * 0.54, { v: 0 }); } for (let i = 0; i < 2; i++) k.add(box(0.3 - i * 0.1, 0.022, 0.004, 0.001), 0x8a7a76, PAINT, -0.02 - i * 0.03, -0.02 - i * 0.07, s * 0.546, { v: 0 }); } const g = k.geo(0); g.deleteAttribute('aG'); return g; });

// ---------------------------------------------------------------- printed cloth, cushions, the quilt
const CORAL = '#d98c86', PINK = '#e8a3ad', HOT = '#dd5f86';
// prints: big soft pink blobs on white, a pink and cream check, plain rose with fine stripes
function cushionTex(k) {
  return once('cushionTex' + k, () => [
    () => tileTex(512, 256, (g, W, H) => { const r = rngOf(31); g.fillStyle = '#fbf3f1'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, R = 13 + r() * 20; g.fillStyle = r() < 0.75 ? '#e8839c' : '#f0b3bd';
        for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { g.beginPath(); for (let a = 0; a <= 40; a++) { const t = a / 40 * 6.2832, q = R * (1 + 0.22 * Math.sin(t * 3 + i) + 0.13 * Math.sin(t * 5 + i * 2)); g[a ? 'lineTo' : 'moveTo'](x + ox + Math.cos(t) * q, y + oy + Math.sin(t) * q); } g.fill(); } } weave(g, W, H); }),
    () => tileTex(512, 256, (g, W, H) => { g.fillStyle = '#f8ebe2'; g.fillRect(0, 0, W, H); const S = 32; g.fillStyle = 'rgba(217,120,130,.62)'; for (let i = 0; i < W / S; i += 2) g.fillRect(i * S, 0, S, H); for (let j = 0; j < H / S; j += 2) g.fillRect(0, j * S, W, S); weave(g, W, H); }),
    () => tileTex(512, 256, (g, W, H) => { g.fillStyle = HOT; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,226,232,.55)'; for (let i = 0; i < W; i += 16) g.fillRect(i, 0, 3, H); weave(g, W, H); }),
    () => tileTex(256, 256, (g, W, H) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); weave(g, W, H); })][k]());
}
function weave(g, W, H) { const r = rngOf(8); for (let i = 0; i < W; i += 2) { g.fillStyle = `rgba(90,40,50,${0.02 + r() * 0.035})`; g.fillRect(i, 0, 1, H); } for (let j = 0; j < H; j += 2) { g.fillStyle = `rgba(90,40,50,${0.02 + r() * 0.035})`; g.fillRect(0, j, W, 1); } }
// a soft cushion with a piped seam, tucked at the corners; the cloth's print lies flat on it
function softCushion(w, h, d) {
  return once(`cu${w},${h},${d}`, () => { const NU = 30, NV = 18, pos = [], uv = [], idx = [], sg = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const th = (i % NU) / NU * 6.283185307, ph = (j / NV - 0.5) * Math.PI, cp = Math.pow(Math.max(0, Math.cos(ph)), 0.5), X = cp * sg(Math.cos(th), 0.3), Z = cp * sg(Math.sin(th), 0.3);
      const q = (1 - 0.62 * Math.pow(Math.abs(X), 2.6)) * (1 - 0.62 * Math.pow(Math.abs(Z), 2.6)), cr = 0.03 * Math.sin(X * 9 + Z * 4) * Math.abs(X * Z);
      pos.push(X * w / 2 * (1 - 0.05 * (1 - Z * Z)), (Math.sin(ph) * q + cr) * h / 2, Z * d / 2 * (1 - 0.05 * (1 - X * X))); uv.push(X * 0.5 + 0.5, (Z * 0.5 + 0.5)); }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); 
    const n = g.attributes.normal; for (let j = 0; j <= NV; j++) { const a = j * (NU + 1), b = a + NU, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
    return g; });
}
// a quilt over a mattress: it lies in soft folds, hangs over both sides and the foot, its edge uneven; thrown back at the top
function quiltGeo(L, W, drop, seed) {
  const r = rngOf(seed), nu = 64, nv = 72, pos = [], uv = [], idx = [], F = Array.from({ length: 9 }, () => ({ a: r() * TAU, kx: 0.5 + r() * 1.6, kz: 0.6 + r() * 1.9, p: r() * 6.28, h: 0.03 + r() * 0.05 }));
  const cross = W + drop * 2, rad = 0.45;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu, s = (j / nv - 0.5) * cross, side = Math.abs(s) - W / 2 + rad, sg = Math.sign(s);
    let x = -L / 2 + u * (L + 0.75), y = 0, z = s;
    const wob = 0.12 * Math.sin(u * 17 + sg) + 0.08 * Math.sin(u * 31 + 2 * sg);
    if (side > 0) { const q = Math.min(side / (rad * 1.57), 1), over = Math.max(0, side - rad * 1.57); z = sg * (W / 2 - rad + Math.sin(q * 1.57) * rad + 0.10 * Math.sin(x * 4.6 + sg * 2) * Math.min(1, over * 1.5) + over * 0.10); y = -(1 - Math.cos(q * 1.57)) * rad - over * (1 + wob * 0.5); }
    const foot = x - L / 2 + 0.2; if (foot > 0) { const q = Math.min(foot / 0.5, 1); x = L / 2 - 0.2 + Math.sin(q * 1.57) * 0.42; y -= (1 - Math.cos(q * 1.57)) * 0.5 + Math.max(0, foot - 0.5) * 1.6; }
    let f = 0; for (const w of F) f += w.h * Math.pow(Math.max(0, 1 - Math.abs(Math.sin((x * w.kx + z * w.kz) * 0.75 + w.p))), 2.2);
    y += f * (side > 0 ? Math.max(0.15, 1 - side) : 1) * 1.7 + 0.10 * Math.sin(x * 0.9) * Math.cos(z * 1.1);
    y = Math.max(y, -1.62 + 0.05 * Math.sin(x * 9 + z * 7));      // the corner, where both falls meet, lies on the floor instead of going through it
    pos.push(x, y, z); uv.push(u * 3, j / nv * 3); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1; idx.push(a, b, c, b, c + 1, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ================================================================ the things themselves
const cloth = (k, c = 0xffffff) => mat(c, { map: cushionTex(k), r: 0.95 }), shaded = (c) => mat(c, { vc: 1, r: 0.8 });
const holder = (...kids) => { const g = new THREE.Group(); g.add(...kids); return g; };
const squash = (parts, a = 0.25, axis = 1) => tween(0.45, k => { const s = 1 - a * Math.exp(-7 * k) * Math.cos(12 * k); for (const o of parts) o.scale.set(2 - s, s, axis ? 2 - s : 1); });

// books lying in a stack. tap: the top one hops up and turns. topple: they slide off to one side (strength < 0: the other) and stay
export const makeBooks = model('books', { colors: { covers: BOOKS }, tags: ['room', 'small'] }, (o, r) => {
  const g = new THREE.Group(), n = o.count ?? 2 + Math.floor(r() * 3), L = []; let y = 0;
  for (let i = 0; i < n; i++) { const w = 1.25 + r() * 0.4, d = 0.95 + r() * 0.25, h = 0.22 + r() * 0.12, b = new THREE.Group();
    b.add(mesh(bookCover(), mat(pick(r, BOOKS), { vc: 1, r: 0.78 })), mesh(bookPages(), mat(0xffffff, { vc: 1, r: 0.7 }))); b.children.forEach(m => m.scale.set(w / 1.3, h / 0.26, d));
    b.position.y = y + h / 2; b.rotation.y = (r() - 0.5) * 0.35; y += h; g.add(b); L.push({ b, y: b.position.y, a: b.rotation.y, h, w }); }
  const st = held({ down: false });
  return { g, react(kind, strength) {
    if (kind === 'topple') { if (st.down) return; st.down = true; const s = Math.sign(strength) || 1;
      L.forEach(({ b, y, a, h, w }, i) => { if (!i) return; const x1 = s * (0.55 + i * 0.62), y1 = h / 2 + (i > 1 ? 0.1 : 0.05), tilt = -s * (i > 1 ? 0.16 : 0.1);
        tween(0.34 + 0.05 * i, k => { const e = k * k, q = Math.min(1, k * 1.15); b.position.set(x1 * ease.out(q), lerp(y, y1, e), 0.05 * i * k); b.rotation.set(0, a + 0.5 * k * (i % 2 ? 1 : -1), k < 1 ? -s * Math.sin(Math.PI * Math.min(1, k)) * 0.55 + tilt * k : tilt, 'YXZ'); }, 0.04 * (n - i)); }); void L[0].w; return; }
    if (st.down) return; const { b, y } = L[n - 1], a0 = b.rotation.y; tween(0.42, k => { b.position.y = y + Math.sin(Math.PI * k) * 1.1; b.rotation.y = a0 + ease.out(k) * Math.PI / 2; b.rotation.z = Math.sin(Math.PI * k) * 0.25; }); } };
});

// a chest of three drawers; every tap slides the next one out, or back in
export const makeChest = model('chest', { colors: { body: [0xa06d48, 0xbd8759, 0x6f4a33, 0x8a5b3c] }, variants: 4, tags: ['room', 'furniture'] }, (o) => {
  const v = nth(o, 4), g = holder(craft(chestGeo(v))), D = 0.93, dr = [0, 1, 2].map(i => { const d = craft(drawerGeo(v)); d.position.set(0, 0.83 + i * 0.755, D); g.add(d); return d; }), st = held({ next: 0, out: [0, 0, 0] });
  return { g, react() { const i = st.next++ % 3, to = st.out[i] = 1 - st.out[i]; tween(0.3, k => { dr[i].position.z = D + 0.55 * (to ? ease.back(k) : 1 - ease.out(k)); }); } };
});
export const makeWardrobe = model('wardrobe', { colors: { body: [0xa06d48, 0xbd8759, 0x6f4a33] }, variants: 4, tags: ['room', 'furniture', 'tall'] }, (o) => craft(wardrobeGeo(nth(o, 4), o.height ?? 7.5)));

// a bookcase, full; here and there the books make room for a vase, a clock, a globe. width, height; the books are one instanced mesh
export const makeBookcase = model('bookcase', { colors: { wood: [0x9a6b49, 0x7d543a, 0xb3825a], covers: BOOKS }, variants: 2, tags: ['room', 'furniture', 'tall'] }, (o, r) => {
  const W = o.width ?? 4.2, H = o.height ?? 7.4, D = 1.3, rows = Math.floor((H - 0.6) / 1.35), slots = [], B = [], q = Math.floor((o.seed ?? 1) * 7);
  for (let k = 0; k < rows; k++) { const y = 0.45 + k * 1.35, s0 = [0.55, -0.62, 0.05, -0.75, 0.7, -0.2][(k + q) % 6] * (W / 2 - 0.55), hole = (k + q) % 5 === 4 ? [] : [s0]; if ((k + q) % 4 === 2) hole.push(s0 > 0 ? s0 - 1.7 : s0 + 1.7);
    const fit = hole.filter(x => Math.abs(x) < W / 2 - 0.5); fit.forEach((x, i) => slots.push([x, y, 0.42, (k * 5 + q + i * 3) % 6]));
    for (let x = -W / 2 + 0.3; x < W / 2 - 0.5;) { const w = 0.16 + r() * 0.14, h = 0.7 + r() * 0.3, c = x + w / 2, lean = r() < 0.12 ? 0.25 : 0; if (!fit.some(p => Math.abs(c - p) < 0.42 + w / 2)) B.push([place(c, y + h / 2 + 0.02, (r() - 0.5) * 0.08, 0, 0, lean, w, h, 0.8), pick(r, BOOKS)]); x += w + 0.012 + (r() < 0.1 ? 0.4 : 0); } }
  const im = new THREE.InstancedMesh(spineGeo(), mat(0xffffff, { vc: 1 }), B.length), c = new THREE.Color(); B.forEach(([m, k], i) => { im.setMatrixAt(i, m); im.setColorAt(i, c.set(mat(k).color)); }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere();
  return holder(craft(caseGeo(nth(o, 2), W, H, D, rows, slots)), im);
});

// a window down to the floor, a hazy garden behind its panes, curtains drawn aside (curtains: false leaves them off; they stir a little in update)
export const makeWindow = model('window', { colors: { frame: [0xfbf5ec, 0xe9dfd0], curtain: 0xf6dcd2, tie: 0xc9818f }, tags: ['room', 'tall', 'light'] }, (o) => {
  const W = o.width ?? 4.6, H = o.height ?? 8, t = outside(), pane = mat(0x4a4640, { map: t, r: 0.2, unique: true }), C = []; pane.emissiveMap = t; pane.emissive.set(0xffffff); pane.emissiveIntensity = o.light ?? 1.1;
  const g = holder(craft(windowGeo(W, H)), mesh(once(`pane${W},${H}`, () => new THREE.PlaneGeometry(W - 0.1, H - 0.3)), pane, 0, H / 2 + 0.05, -0.03, false));
  if (o.curtains !== false) for (const s of [-1, 1]) { const c = craft(curtainGeo(H, s)); c.position.set(s * (W / 2 - 0.42), 0, 0.62); g.add(c); C.push([c, s]); }
  return { g, update(dt, t) { for (const [c, s] of C) { c.rotation.z = Math.sin(t * 0.7 + s) * 0.006; c.scale.z = 1 + Math.sin(t * 0.9 + s) * 0.12; } }, react() { for (const [c, s] of C) tween(0.9, k => { c.rotation.x = -0.05 * Math.sin(Math.PI * k) * (1 - k); void s; }); } };
});
export const makeCurtain = model('curtain', { colors: { curtain: 0xf6dcd2, tie: 0xc9818f }, tags: ['room', 'tall'] }, (o) => craft(curtainGeo(o.height ?? 8, o.side ?? 1)));
// a stretch of wall: paper over a white dado, a cornice, two small pictures
export const makeWall = model('wall', { colors: { panel: [0xf7efe4, 0xe8dccb] }, tags: ['room', 'tall'] }, (o) => { const W = o.width ?? 7, H = o.height ?? 10.6;
  return holder(craft(panelGeo(W, H)), mesh(once(`paper${W},${H}`, () => { const q = new THREE.PlaneGeometry(W, H - 3.6), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * W / 2.4, u.getY(i) * (H - 3.6) / 2.4); return q; }), mat(0xffffff, { map: wallpaper(), r: 0.95 }), 0, 2.7 + (H - 3.6) / 2, 0.02, false)); });

// ---- lamps. They stay as dark as you leave them: light: true starts them lit; a tap lights them, the next ones make them flare
function lampOf(shade, rt, rb, h, on) {       // a pleated shade with a bulb and a halo in it
  const shadeM = mat(shade, { unique: true, e: 0xff9c48, ei: 0, side: THREE.DoubleSide }), bulbM = mat(0xfff1d8, { unique: true, e: 0xffd9a0, ei: 0 }), bulb = mesh(sphere(12), bulbM, 0, -0.08, 0, false), halo = glow(0xffc98e, h * 5.5, 0), st = held({ on: !!on });
  bulb.scale.setScalar(h * 0.21); halo.position.y = -0.12; const c0 = shadeM.color.clone(), c1 = new THREE.Color(0xb8602c), set = (a) => { shadeM.color.copy(c0).lerp(c1, 0.75 * Math.min(1, a)); shadeM.emissiveIntensity = 0.62 * a; bulbM.emissiveIntensity = 2.2 * a; halo.material.opacity = 0.5 * a; }; set(on ? 1 : 0);
  // what holds the shade: a stem up through the bulb and three arms out to the top ring
  const frame = mesh(once(`spider${rt},${h}`, () => { const k = new Kit(3), y = h / 2 - 0.03; rod(k, [0, -h * 0.75, 0], [0, y, 0], 0.014, 0xcfa050); for (let i = 0; i < 3; i++) rod(k, [0, y, 0], [Math.cos(i * 2.094) * rt * 0.99, y, Math.sin(i * 2.094) * rt * 0.99], 0.011, 0xcfa050); const g = k.geo(0); g.deleteAttribute('aG'); return g; }), mat(0xffffff, { vc: 1, r: 0.5 }), 0, 0, 0, false);
  return { g: holder(mesh(pleats(rt, rb, h), shadeM), frame, bulb, halo), react() { const was = st.on; st.on = true; tween(was ? 0.4 : 0.5, k => set(was ? 1 + 0.7 * Math.sin(Math.PI * k) : ease.out(k))); } };
}
export const makeLamp = model('lamp', { colors: { base: [0x9fb9bb], shade: 0xf0e4d0 }, variants: 4, tags: ['room', 'small', 'light'] }, (o) => { const l = lampOf(COL.cream, 0.36, 0.62, 0.7, o.light); l.g.position.y = 1.52; return { g: holder(craft(lampBaseGeo(nth(o, 4))), l.g), react: l.react }; });
export const makeFloorLamp = model('floorLamp', { colors: { stand: 0xcfa050, shade: 0xf0e4d0 }, tags: ['room', 'light', 'tall'] }, (o) => { const l = lampOf(COL.cream, 0.405, 0.837, 0.837, o.light); l.g.position.y = 4.6; return { g: holder(craft(floorLampGeo()), l.g), react: l.react }; });

// ---- flowers and a plant
export const makePotFlower = model('potFlower', { colors: { petal: [0xf7c8cf, 0xfbe4e4], pot: [0xf6efe6, 0xdc9aa2] }, variants: 4, tags: ['room', 'small', 'plant'] }, (o) => {
  const v = nth(o, 4), head = new THREE.Group(), pet = craft(bloomGeo(v)), eye = craft(eyeGeo()), st = held({ open: !!o.open }); head.position.y = 1.6; head.rotation.x = 0.12; eye.position.y = 0.02; head.add(pet, eye);
  const set = (k) => { const e = ease.back(k), s = lerp(0.26, 1, e); pet.scale.set(s, lerp(2.6, 1, k), s); pet.rotation.y = 0.5 * e; eye.scale.setScalar(lerp(0.6, 1, k)); }; set(st.open ? 1 : 0);
  return { g: holder(craft(potGeo(v)), head), react() { if (st.open) return; st.open = true; tween(0.55, set); } };      // once open it stays open: a second twitch says nothing
});
export const makeBasketPlant = model('basketPlant', { colors: { basket: [0xc99b62, 0xb98850], leaf: [0x4f8a4b, 0x5e9a55, 0x3f7a48, 0x6aa95e] }, tags: ['room', 'plant', 'tall'] }, (o, r) => {
  const n = 3 + Math.floor(r() * 2), st = Array.from({ length: n }, (_, i) => ({ H: 2.2 + r() * 1.6, lean: 0.1 + r() * 0.22, a: i / n * TAU + r() * 0.8, L: Array.from({ length: 4 + Math.floor(r() * 3) }, () => 0.95 + 0.4 * r()) })), leaves = craft(leavesGeo(st)); leaves.position.y = 1.3;
  return { g: holder(craft(basketGeo()), leaves), react() { tween(0.6, k => { leaves.rotation.y = Math.sin(k * Math.PI * 3) * 0.12 * (1 - k); leaves.scale.setScalar(1 + 0.08 * Math.sin(Math.PI * k)); }); } };
});

// ---- to sit on
const padded = (w, h, d, k, c, piping) => holder(mesh(softCushion(w, h, d), cloth(k, c)), mesh(pipingGeo(w, h, d), shaded(piping)));
export const makeCushion = model('cushion', { colors: { cloth: COL.blush, piping: COL.rose }, variants: 4, tags: ['room', 'small'] }, (o) => { const k = [3, 1, 0, 2][nth(o, 4)], c = padded(1.9, 0.95, 1.9, k, k === 3 ? COL.blush : 0xffffff, COL.rose), g = holder(c); c.position.y = 0.46; return { g, react() { squash([c], 0.35); } }; });
export const makeArmchair = model('armchair', { colors: { cloth: [ROSE.c, ROSE.l, ROSE.d], throw: 0xf5e6d0, legs: 0x7a4e34 }, variants: 2, tags: ['room', 'furniture', 'seat'] }, (o) => {
  const v = nth(o, 2), seat = craft(seatGeo(v)), pil = mesh(softCushion(1.15, 0.5, 1.15), cloth(v), 0.38, 1.86, -0.32); seat.position.set(0, 1.1, 0.24); pil.rotation.set(1.15, 0, -0.25, 'YXZ'); return { g: holder(craft(armchairGeo(v)), seat, pil), react() { squash([seat], 0.25, 0); } }; });
export const makeChair = model('chair', { colors: { wood: [0xb07c52, 0x94633f], cloth: COL.blush, ties: 0x9a5768 }, variants: 2, tags: ['room', 'furniture', 'seat'] }, (o) => { const v = nth(o, 2), pad = padded(1.6, 0.34, 1.5, v ? 1 : 3, v ? 0xffffff : COL.blush, v ? COL.sage : COL.rose); pad.position.y = 1.76; const g = holder(craft(chairGeo(v)), pad); g.rotation.y = Math.PI; return { g: holder(g), react() { squash([pad], 0.3, 0); } }; });
export const makeTeaTable = model('teaTable', { colors: { table: 0xf6eee2 }, tags: ['room', 'furniture'] }, () => craft(teaTableGeo()));
export const makeDesk = model('desk', { colors: { wood: [0xb07c52, 0x94633f], drawers: [0xf1e6d6, 0xfbf4ea], lamp: 0x8fa58d, shade: COL.sage }, tags: ['room', 'furniture'] }, (o) => {
  const g = holder(craft(deskGeo())), lap = new THREE.Group(), scr = mesh(box(1.5, 0.95, 0.05, 0.03), mat(0xd9d4cf, { r: 0.4, m: 0.3 }), 0, 0.47, -0.62), pm = mat(0x55525a, { map: screenTex(), r: 0.3, unique: true }); pm.emissiveMap = screenTex(); pm.emissive.set(0xffffff); pm.emissiveIntensity = 0.55;
  lap.position.set(-0.6, 2.67, 0.2); lap.rotation.y = 0.15; scr.rotation.x = -0.25; scr.add(mesh(once('lapscr', () => new THREE.PlaneGeometry(1.38, 0.82)), pm, 0, 0.01, 0.028, false)); lap.add(scr); g.add(lap);
  const arm = holder(craft(armLampGeo())), l = lampOf(COL.sage, 0.3, 0.62, 0.62, o.light ?? true); arm.position.set(1.9, 2.62, -0.35); arm.rotation.y = 0.5; l.g.position.set(-1.05, 1.5, 0); l.g.rotation.z = 0.5; l.g.scale.setScalar(0.62); arm.add(l.g); g.add(arm); return { g, react: l.react };
});

// a bed: dark iron with brass knobs, white bedding, a quilt thrown back, printed cushions. Its head is at -x
export const makeBed = model('bed', { colors: { quilt: [0xd78a84, 0xf2c9c2], iron: 0x23262c, knobs: 0xd8a84c }, tags: ['room', 'furniture', 'large'] }, () => {
  const L = 8.2, W = 5.4, iron = (k, a, b, r) => rod(k, a, b, r, 0x23262c, METAL), g = new THREE.Group();
  g.add(craft(once('bedframe', () => { const k = new Kit(12), B = 0xd8a84c, I = 0x23262c, knob = lathe([[0, 0.56], [0.1, 0.54], [0.17, 0.46], [0.19, 0.36], [0.16, 0.25], [0.08, 0.18], [0.075, 0.13], [0.15, 0.1], [0.16, 0.05], [0.12, 0]].reverse(), 18), collar = lathe([[0.1, -0.09], [0.15, -0.05], [0.16, 0], [0.15, 0.05], [0.1, 0.09]], 16);
    k.add(box(L - 0.1, 0.3, W - 0.55, 0.06), I, METAL, 0, 0.72, 0);
    for (const [x, H] of [[-L / 2, 3.7], [L / 2 + 0.25, 2.5]]) { const lo = H * 0.52, up = 0.42;
      for (const s of [-1, 1]) { const z = s * W / 2; iron(k, [x, 0, z], [x, H, z], 0.1); k.add(knob, B, METAL, x, H, z); for (const y of [lo, H - 0.12]) k.add(collar, B, METAL, x, y, z); k.add(collar, I, METAL, x, 0.1, z); }
      k.add(tube(Array.from({ length: 9 }, (_, i) => [0, Math.sin(i / 8 * Math.PI) * up, (i / 8 - 0.5) * W]), 0.075, 24, 7), I, METAL, x, H - 0.12, 0); iron(k, [x, lo, -W / 2], [x, lo, W / 2], 0.06);
      for (let i = 1; i < 9; i++) { const q = i / 9, z = (q - 0.5) * W, y1 = H - 0.12 + Math.sin(q * Math.PI) * up; iron(k, [x, lo, z], [x, y1, z], 0.035); if (i % 2) k.add(collar, B, METAL, x, (lo + y1) / 2, z, { sx: 0.5, sy: 0.8, sz: 0.5 }); } }
    return k.geo(0.2, 0.8); })));
  g.add(mesh(rbox(L - 0.25, 0.75, W - 0.2, 0.3), cloth(3, 0xf7f3f2), 0, 1.22, 0));
  const quilt = mesh(once('quilt', () => quiltGeo(L * 0.7, W - 0.1, 1, 77)), mat(0xd78a84, { map: cushionTex(3), r: 0.92, side: THREE.DoubleSide }), L * 0.16, 1.78, 0), fold = mesh(softCushion(1.5, 0.62, W + 0.5), cloth(3, 0xf2c9c2), -L * 0.19 + 0.35, 1.86, 0), C = []; g.add(quilt, fold);
  for (const [k, w, h, d, x, y, z, rz, ry] of [[3, 1.5, 0.8, 2.4, 0.85, 2.05, -1.35, 0.75, 0.05], [3, 1.5, 0.8, 2.4, 0.85, 2.05, 1.35, 0.8, -0.04], [2, 1.5, 0.6, 1.5, 1.55, 2.2, -1.75, 0.95, 0.2], [0, 1.7, 0.7, 1.7, 1.7, 2.22, 0.05, 0.9, -0.1], [1, 1.4, 0.6, 1.4, 1.6, 2.15, 1.75, 0.9, -0.3]]) { const c = mesh(softCushion(w, h, d), cloth(k), x - L / 2, y, z); c.rotation.set(0, ry, rz, 'YXZ'); g.add(c); C.push(c); }
  return { g, react() { tween(0.7, k => { const a = Math.exp(-5 * k) * Math.sin(13 * k) * (1 - k); quilt.scale.y = 1 + 0.1 * a; fold.scale.y = 1 + 0.12 * a; C.forEach((c, i) => c.scale.setScalar(1 + 0.05 * a * (i % 2 ? 1 : -1))); }); } };
});

// ---- small things
export const makeBlanket = model('blanket', { colors: { wool: COL.sage, stripe: COL.cream }, tags: ['room', 'small'] }, () => craft(blanketGeo()));
export const makeBox = model('box', { colors: { box: COL.slate, lid: COL.cream }, tags: ['room', 'small'] }, () => { const lid = mesh(boxLid(), shaded(COL.cream)), g = holder(mesh(boxBody(), shaded(COL.slate)), lid, mesh(boxLabel(), shaded(0xffffff))); g.position.y = 0.5; return { g: holder(g), react() { tween(0.45, k => { const a = Math.sin(Math.PI * k); lid.position.y = 0.5 * a; lid.rotation.z = 0.25 * a; }); } }; });
const ballGeo = () => once('beachball', () => { const g = new THREE.SphereGeometry(0.55, 24, 16).toNonIndexed(), p = g.attributes.position, W = [COL.rose, COL.cream, COL.sage, COL.cream, COL.ochre, COL.cream].map(c => mat(c).color), C = [];
  for (let i = 0; i < p.count; i += 3) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += p.getX(i + k); y += p.getY(i + k); z += p.getZ(i + k); } const c = Math.abs(y / 3) > 0.47 ? W[1] : W[Math.floor((Math.atan2(z, x) + Math.PI) / TAU * 6) % 6]; for (let k = 0; k < 3; k++) C.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; });
export const makeBall = model('ball', { colors: { stripes: [COL.rose, COL.sage, COL.ochre], white: COL.cream }, tags: ['play', 'small'] }, () => { const b = mesh(ballGeo(), mat(0xffffff, { vc: 1, r: 0.45 }), 0, 0.55, 0); b.rotation.set(0.5, 0, 0.6); return { g: holder(b), react() { tween(0.45, k => { b.position.y = 0.55 + Math.sin(Math.PI * k) * 1.2; b.rotation.x = 0.5 + k * 3; }); } }; });
export const makeToyCastle = model('toyCastle', { colors: { bricks: TOY }, tags: ['play', 'room'] }, () => craft(toysGeo()));

// a rug. kind: 0 an old carpet, 1 a flat-woven runner, 2 a round braided one. width, depth
const rugTex = (k) => once('rug' + k, () => {
  const knots = (g, W, n = 26000) => { const r = rngOf(90); for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? `rgba(60,24,30,${0.03 + r() * 0.07})` : `rgba(255,246,230,${0.03 + r() * 0.07})`; g.fillRect(r() * W | 0, r() * W | 0, 1 + r() * 2, 3); } for (let y = 0; y < W; y += 4) { g.fillStyle = 'rgba(50,20,30,.05)'; g.fillRect(0, y, W, 1); } };
  const lozenge = (g, x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - a, y); g.lineTo(x, y - b); g.lineTo(x + a, y); g.lineTo(x, y + b); g.fill(); };
  const [A, B, C, D, E] = RUGC.map(css), cream = css(0xecd9c0);
  return canvasTex(512, 512, [
    (g, W) => {      // a lattice of flowers in the field, a medallion, a running border
      [[0, A], [14, cream], [22, B], [66, cream], [74, C]].forEach(([m, c]) => { g.fillStyle = c; g.fillRect(m, m, W - m * 2, W - m * 2); });
      for (let i = 0; i < 14; i++) for (const [x, y] of [[44 + i * 32.6, 44], [44 + i * 32.6, W - 44], [44, 44 + i * 32.6], [W - 44, 44 + i * 32.6]]) { lozenge(g, x, y, 13, 13, D); lozenge(g, x, y, 7, 7, A); }
      for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = 98 + i * 39.5, y = 98 + j * 39.5; if (Math.hypot(x - 256, y - 256) < 104) continue; g.fillStyle = (i + j) % 2 ? cream : E; for (let q = 0; q < 6; q++) { g.beginPath(); g.ellipse(x + Math.cos(q * 1.047) * 6.5, y + Math.sin(q * 1.047) * 6.5, 5, 3.4, q * 1.047, 0, 7); g.fill(); } g.fillStyle = D; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
      for (const [R, c] of [[98, cream], [90, B], [66, D], [58, A], [30, cream], [18, B]]) { g.fillStyle = c; g.beginPath(); for (let q = 0; q <= 96; q++) { const a = q / 96 * TAU, d = R * (1 + 0.09 * Math.cos(a * 12)); g.lineTo(256 + Math.cos(a) * d, 256 + Math.sin(a) * d); } g.fill(); } knots(g, W); },
    (g, W) => {      // bands with small lozenges between them
      g.fillStyle = cream; g.fillRect(0, 0, W, W); let y = 14; const L = [[26, B], [8, cream], [10, E], [40, 0], [10, E], [8, cream], [26, C], [36, cream]];
      for (let n = 0; y < W - 20; n++) { const [h, c] = L[n % 8]; if (c) { g.fillStyle = c; g.fillRect(0, y, W, h); } else for (let i = 0; i < 17; i++) { lozenge(g, 15 + i * 30.2, y + 20, 14, 18, i % 2 ? E : B); lozenge(g, 15 + i * 30.2, y + 20, 7, 9, cream); } y += h; } knots(g, W); },
    (g, W) => {      // coils of cloth, each laid over the next
      const L = [C, cream, E, A, cream, D, B, cream]; for (let i = 0; i < 16; i++) { const R = 254 - i * 16, n = Math.max(6, Math.round(R * 0.36)); g.fillStyle = L[i % 8]; g.beginPath(); g.arc(256, 256, R, 0, 7); g.fill(); g.strokeStyle = 'rgba(80,36,46,.25)'; g.lineWidth = 2; g.stroke();
        for (let q = 0; q < n; q++) { const a = q / n * TAU, b = a + 9 / Math.max(R, 9); g.beginPath(); g.moveTo(256 + Math.cos(a) * R, 256 + Math.sin(a) * R); g.lineTo(256 + Math.cos(b) * (R - 15), 256 + Math.sin(b) * (R - 15)); g.stroke(); } } knots(g, W, 9000); }][k]); });
const RUGC = [0xa8606e, 0x5f7488, 0xb9717d, 0xe6b98a, 0xd79aa0];
export const makeRug = model('rug', { colors: { rug: RUGC, ground: 0xecd9c0 }, variants: 3, tags: ['room', 'floor'] }, (o) => {
  const k = o.kind ?? nth(o, 3), w = o.width ?? (k === 2 ? 5 : 6.4), d = o.depth ?? (k === 2 ? 5 : 4.4), m = mat(0xffffff, { map: rugTex(k), r: 0.95 });
  if (k === 2) { const g = mesh(cyl(0.5, 0.5, 0.06, 48), m, 0, 0.03, 0, false); g.scale.set(w, 1, d); return g; }
  const fringe = once(`fringe${w},${d}`, () => { const P = [], n = Math.round(d / 0.09); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const z = (i + 0.5) / n * d - d / 2, x = s * w / 2; P.push(x, 0.01, z - 0.022, x + s * 0.3, -0.015, z + 0.03 * Math.sin(i * 2.7), x, 0.01, z + 0.022); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); return g; });
  return holder(mesh(rboxLite(w, 0.06, d, 0.03), mat(RUGC[0], { r: 0.95 }), 0, 0.03, 0, false), mesh(once(`rugtop${w},${d}`, () => new THREE.PlaneGeometry(w - 0.02, d - 0.02).rotateX(-Math.PI / 2)), m, 0, 0.063, 0, false), mesh(fringe, mat(0xecd9c0, { r: 0.95, side: THREE.DoubleSide }), 0, 0.03, 0, false));
});
