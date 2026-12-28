import { room } from './room.js';
import { garden } from './garden.js';

// The places, in the order the line runs through them. To add one: write a builder beside room.js, give it a row here,
// give it views in level.js, and tap its beats into chart.json.
//
// from: the beat its front reaches the line (its first tap should come a little later). keys: [beat, light, finish]: a
// place may have several, the light goes over from one to the next. Light: sun colour, strength k, and where it stands
// (x, z, at height y: 34 when left out; 8 to 14 for the long shadows of an evening). The camera looks along +x +z: a sun with x + z above 0 stands beside the picture or beyond it, and
// the shadows show; with x + z well below 0 it stands behind the camera, every shadow hides, and the picture goes flat.
// sky and ground fill the shade; air is the fog and the horizon: as light as the sky there, not lighter, and fog
// starts far off (80 m out of doors), or the place drowns in white; glance.cjs measures it. Finish: engine/look.js
// film: a sky with clouds in it that water and glass can mirror (engine/skies.js); con: contrast, 1 when left out.
// (leak, the sun's haze over the picture: half of it when the sky itself is in view, or it washes the sky out)
const NIGHT = { sun: { colour: 0x7d97ff, k: 7, line: 1.5, x: 30, z: -24, y: 25 }, sky: 0x8087d8, ground: 0x4a3560, hemi: 0.7, air: 0x2c2450, top: 0x1a1738, exposure: 1.0, bloom: 0.75, aces: 0.4, sat: 1.06, fog: [26, 80] };
const LAMPS = { ...NIGHT, sun: { colour: 0xffb494, k: 6, line: 1.7, x: 30, z: -24, y: 25 }, sky: 0xa58fd8, ground: 0x84506a, hemi: 0.8, air: 0x45305e, top: 0x272046 };
const MORNING = { sun: { colour: 0xffe2b4, k: 3.6, x: 52, z: -16 }, sky: 0xb9d2f6, ground: 0x5f6e3c, hemi: 0.84, air: 0xe9eef0, top: 0x9cc8ee, exposure: 1.14, bloom: 0.45, aces: 0.35, sat: 1.08, fog: [80, 340],
  film: { zen: 0x4a8fd8, mid: 0x8cc4ee, hor: 0xfdf0d8, lit: 0xfffaf0, litK: 1.15, sh: 0xa9bddf, sunC: 0xffe2b0, sunE: 0.4, cum: 0.8, high: 0.4 } };
const INDOOR = { shade: [0.7, 0.62, 1.18], shadeK: 0.9, lift: 0.1, rim: [1.0, 0.78, 0.6], rimK: 0.6, air: 0.06, grain: 0.07, pool: 0.5, quiet: 0.5 };
const OUTDOOR = { shade: [0.66, 0.86, 1.2], shadeK: 0.95, lift: 0.1, rim: [1, 0.92, 0.74], rimK: 0.6, air: 0.1, grain: 0.1, cloud: 0.12, wind: 1, pool: 0.26, dap: 0.62, leak: 0.14, leakC: 0xffe2a4 };
export const PLACES = [
  { id: 'room', from: -4, build: room, keys: [[-4, NIGHT, INDOOR], [6, NIGHT, INDOOR], [28, LAMPS, { ...INDOOR, pool: 0.4 }]] },
  { id: 'garden', from: 32, early: true, inward: true, build: garden, frontColour: 0xffeec8, keys: [[32, MORNING, OUTDOOR]] },
];
