// The first place: a long room at night. Every tap wakes something: a lamp, a stack of books, a flower in its pot. How it
// is laid out:
//   straight ahead of every corner stands the thing that answers it. Miss the tap and you run into it: nobody has to be
//   told where the way goes;
//   round it, sets that belong together (a chair to read in, a desk, a bed, toys), each one asked for at a beat and
//   settled by world.js group(); between the sets the floor stays open, and that is the way;
//   far out, walls, windows and tall cases that close the picture at its edges.
import * as THREE from 'three';
import { rng, mesh } from 'models/core.js';
import * as M from 'models/room.js';
import { P } from '../engine/path.js';
import { groundMat, PAINT } from '../engine/ground.js';
import { way } from '../engine/way.js';

const PI = Math.PI;
const GLOW = { colour: 0xffb868, k: 1 };         // what each lamp throws round it (engine/lamps.js)

export function* room(W) {
  const r = rng(11);
  const floor = mesh(new THREE.PlaneGeometry(260, 240).rotateX(-PI / 2), groundMat(PAINT.planks, { colour: 0xa06c58 }), 0, 0, 0, false); floor.name = 'floor'; W.add(floor, 80, 70);
  way(W, -4, 34.4, { kind: 'rug', y: 0.03, line: 0xb0a2c8, glow: 0.05 }); yield;      // (the way itself: a runner, the only thing of its kind in the room)

  // ---- what answers each tap: straight ahead of its corner, near enough to be hit
  const lamp = (o, R = 6, on = false) => ({ o, lit: R, on }), kinds = {
    floor: (i) => lamp(M.makeFloorLamp({ seed: i }), 6.5), table: (i) => { const s = new THREE.Group(), c = M.makeChest({ seed: i, scale: 0.72 }), l = M.makeLamp({ seed: i }); l.position.y = 2.06; s.add(c, l); s.userData.react = (...a) => l.userData.react(...a); s.name = 'lamp on a chest'; return lamp(s, 6); },
    books: (i) => { const o = M.makeBooks({ seed: i + 3, count: 5, scale: 1.25 }); return { o, tap: () => o.userData.react('topple', i % 2 ? 1 : -1) }; },
    flower: (i) => ({ o: M.makePotFlower({ seed: i, scale: 1.25 }) }), box: (i) => ({ o: M.makeBox({ seed: i, scale: 1.3 }) }), ball: (i) => ({ o: M.makeBall({ seed: i, scale: 1.2 }) }),
  };
  const ORDER = ['floor', 'books', 'table', 'flower', 'floor', 'box', 'table', 'books', 'flower', 'floor', 'table', 'flower', 'books', 'floor', 'ball', 'flower', 'table'];
  ORDER.forEach((k, n) => {
    const c = P[n + 1], d = P[n].dir, a = k === 'table' || k === 'books' ? 2.9 : 2.4, x = c.x + (d === 'A' ? a : 0), z = c.z + (d === 'B' ? a : 0), ry = d === 'A' ? -PI / 2 : PI;
    // (a tall thing may come before the camera: then it steps aside a little, or else something low stands there)
    const put = (q, o) => { q.at = W.group([[q.o, 0, 0, ry]], 0, 0, 0, { room: 0.45, reach: 0, spot: { x, z }, ...o }); return q.at && q; }, q = put(kinds[k](n), { maybe: true }) || put(kinds[k](n), { maybe: true, reach: 1.6 }) || put(kinds.flower(n + 4)); if (!q) return;
    W.onTap(c.beat, q.tap || q.o); if (q.lit) { const l = W.lamp(q.at.x, q.at.z, { ...GLOW, reach: q.lit }); W.onTap(c.beat, () => l.light()); }
  }); yield;

  // ---- the sets. (b, ahead, to the right; negative: to the left)
  const lit = (o) => { o.userData.lit = true; return o; }, toward = (s) => s < 0 ? -PI / 2 : PI;      // (each side's things look at the way)
  const read = (s, i) => [[lit(M.makeFloorLamp({ light: true })), -2.4, -0.7], [M.makeArmchair({ seed: i }), 0, 0, 0.25], [M.makeTeaTable({}), 2.9, 0.9], [M.makeBooks({ seed: i, count: 3 }), 3.1, -1.2, 0.4], [M.makeRug({ kind: i % 3 }), 0.2, 1.6, 0, false]];
  const study = (s, i) => [[M.makeDesk({ seed: i, light: true }), 0, 0], [M.makeChair({ seed: i }), -0.5, 2.6, PI + 0.3], [M.makeBooks({ seed: i + 4, count: 4 }), 4, 0.4, 0.2], [M.makeBox({ seed: i }), 3.9, 2.4, -0.2]];
  const sleep = (s, i) => [[M.makeBed({ seed: i }), 0, 0], [M.makeRug({ kind: 1 }), 0, 4.2, 0, false], [M.makeCushion({ seed: i }), 3.4, 4.4, 0.5]];
  const play = (s, i) => [[M.makeToyCastle({ seed: i }), 0, 0], [M.makeBall({ seed: i }), 3.2, 0.8], [M.makeBox({ seed: i }), -3.7, -0.6, 0.3], [M.makeCushion({ seed: i }), -3.1, 2.4, 0.4], [M.makeRug({ kind: 2 }), 0, 1, 0, false]];
  const pile = (s, i) => [[M.makeBooks({ seed: i, count: 5 }), 0, 0], [M.makeBooks({ seed: i + 1, count: 3 }), 2.1, 0.7, 0.7], [M.makeBooks({ seed: i + 2, count: 2 }), 0.5, 2.1, -0.4]];
  const green = (s, i) => [[M.makeBasketPlant({ seed: i }), 0, 0], [M.makePotFlower({ seed: i, open: true }), 2.3, 0.9], [M.makePotFlower({ seed: i + 1 }), 1.4, 1.9]];
  const SETS = [[read, -2.6, 3, 5.4], [play, 0.2, 3, -5], [study, 0.6, 4, 7], [pile, 1.6, 1, -4.4], [green, 2.7, 4, 5], [sleep, 4.4, 6, -9], [read, 6.6, 6, 9], [pile, 7, 2, -5], [play, 9, 3, 8], [study, 10.4, 4, -9], [green, 11.6, 3, 7], [sleep, 13, 6, 10], [read, 14.6, 5, -9], [pile, 15.6, 2, 5], [study, 18, 5, 9], [green, 18.6, 3, -7], [play, 20.6, 3, -8], [read, 22, 6, 9], [pile, 24, 2, -5], [green, 26, 2, 7], [study, 27.6, 6, 9], [read, 29.4, 5, -8], [play, 31, 4, 8], [pile, 32, 2, -5]];
  let i = 0; for (const [make, b, f, s] of SETS) { const L = make(Math.sign(s), ++i), at = W.group(L, b, f, s, { ry: toward(s) + (r() - 0.5) * 0.3 }); if (at) for (const [o] of L) if (o.userData.lit) W.lamp(o.position.x, o.position.z, { ...GLOW, reach: 5.5, on: true }); yield; }
  // small things by themselves, where the floor would lie bare; thrown down, not in rows
  for (let n = 0; n < 46; n++) { const b = -4 + n * 0.86 + r() * 0.5, s = r() < 0.5 ? -1 : 1, k = r(), o = k < 0.4 ? M.makeBooks({ seed: 30 + n, count: 1 + Math.floor(r() * 3) }) : k < 0.6 ? M.makeCushion({ seed: n + 1 }) : k < 0.78 ? M.makePotFlower({ seed: n + 1, open: r() < 0.4 }) : M.makeBox({ seed: n + 1 }); W.group([[o, 0, 0, r() * 6.3]], b, r() * 5, s * (2.4 + r() * 7), { reach: 1.5, room: 0.6, maybe: true }); if (n % 8 === 7) yield; }

  // ---- the walls: tall things far out on both sides, facing us. Behind the windows it is night, and slowly gets light: the
  // next place is told before it comes
  const panes = [], dark = new THREE.Color(0x4a58c8), dawn = new THREE.Color(0xffcfb4), night = (o) => { o.traverse(m => { if (m.material && m.material.emissiveMap) panes.push(m.material); }); return o; };
  W.each((b) => { const k = Math.min(1, Math.max(0, (b - 14) / 17)); for (const m of panes) { m.emissive.copy(dark).lerp(dawn, k); m.emissiveIntensity = 0.5 + 0.6 * k; } });
  let n = 0; for (let b = -5; b < 35; b += 0.95) for (const s of [-1, 1]) {
    const k = (n++ * 7) % 5, o = k === 0 || k === 3 ? night(M.makeWindow({ seed: n })) : k === 1 ? M.makeBookcase({ seed: n }) : k === 2 ? M.makeWall({ height: 9 }) : M.makeWardrobe({ seed: n });
    o.traverse(m => { m.castShadow = false; });          // (the moon comes in by the windows on the left, W.window, and nowhere else)
    const p = W.group([[o, 0, 0]], b, 7, s * 13, { ry: toward(s), reach: 5, room: 3, maybe: true }); if (p && (k === 0 || k === 3)) W.window(p.x, p.z, toward(s)); if (n % 4 === 0) yield;
  }
}
