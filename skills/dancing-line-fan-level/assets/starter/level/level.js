// The level's name and how the camera sees it. Only data, no Three.js: scripts read it too. Its places are in places.js,
// its beats in chart.json, its tune in music.js.
export const LEVEL = {
  id: 'lamplight', title: { zh: '点灯', en: 'Lamplight' }, sub: { zh: '跟着节拍点击转弯', en: 'Tap on the beat to turn' },
  line: 0xff9fc2,
  // the title's own view, in metres from where the line starts: low and close, among the things of the first place
  hero: { wide: { p: [-9, 3.4, -6.5], t: [6, 2.4, 11], fov: 42 }, tall: { p: [-9, 4.2, -6.5], t: [6, 3.2, 3.6], fov: 62 } },
};

// Where the camera stands (engine/camera.js). About every ten to sixteen beats it goes from a high view that shows the
// plan to a low one where things stand up into the frame, and back: slowly, while you play
export const VIEWS = [
  { b: 0, turn: -9, tilt: -9, far: 1.04 },
  { b: 7, turn: 2, tilt: -7, far: 1.04, ease: 5 },
  { b: 15, turn: -5, tilt: 3, far: 1.06, ease: 6 },
  { b: 25, turn: 6, tilt: -8, far: 1.04, ease: 6 },
  { b: 36, turn: -5, tilt: 2, far: 1.06, ease: 6 },
  { b: 48, turn: 8, tilt: -8, far: 1.06, ease: 6 },
  { b: 61, turn: 8, tilt: -19, far: 1.16, look: 4.2, fov: 8, ease: 8 },        // low, looking over the line: the sky and the hills come in
];
