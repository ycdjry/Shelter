// The level's name and how the camera sees it. Only data, no Three.js: scripts read it too. Its places are in places.js,
// its beats in chart.json, its tune in music.js.
import { shot } from '../engine/shots.js';

export const LEVEL = {
  id: 'lamplight', title: { zh: '点灯', en: 'Lamplight', ja: 'あかり' }, sub: { zh: '跟着节拍点击转弯', en: 'Tap on the beat to turn', ja: 'リズムに合わせてタップで曲がる' },
  line: 0xff9fc2,
  // the title's own view, in metres from where the line starts: low and close, among the things of the first place
  hero: { wide: { p: [-9, 3.4, -6.5], t: [6, 2.4, 11], fov: 42 }, tall: { p: [-9, 4.2, -6.5], t: [6, 3.2, 3.6], fov: 62 } },
};

// Where the camera stands (engine/camera.js; ready shots: engine/shots.js). Every ten to sixteen beats another shot, slowly, while you play: in the
// room from above and near, among the furniture; in the garden one first decides how much of the picture is sky, or the whole place is only a floor
export const VIEWS = [
  { b: 0, turn: -9, tilt: -9, far: 1.04 },
  { b: 7, turn: 2, tilt: -7, far: 1.04, ease: 5 },
  { b: 15, turn: -5, tilt: 3, far: 1.06, ease: 6 },
  { b: 25, turn: 6, tilt: -8, far: 1.04, ease: 6 },
  { b: 37, ease: 8, ...shot('follow', { sky: 0.24, turn: -4 }) },
  { b: 49, ease: 7, ...shot('wide', { sky: 0.3, turn: 12, far: 1.7, tallFar: 1.3 }) },                       // the whole garden, the line small in it, before the brook
  { b: 62, ease: 8, ...shot('low', { sky: 0.4, turn: 8, far: 1.05, fov: 8, line: 0.72, tall: 4, tallFar: 1 }) },        // down among the flowers, the gate against the sky
];
