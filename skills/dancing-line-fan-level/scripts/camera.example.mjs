// The starter's camera as a model for camsim.mjs: the same functions the game uses, so what is measured is what is seen.
//   node camsim.mjs camera.example.mjs --runs
import { posAt, yAt, START, END, BPM } from '../assets/starter/engine/path.js';
import { focusAt, poseAt, heroPose } from '../assets/starter/engine/camera.js';

export const lineWidth = 0.8, bpm = BPM, range = [START + 5.5, END];       // (before that the title's view is still rising)
export const route = (b) => { const p = posAt(b); return { x: p.x, y: yAt(b), z: p.z }; };
export const camera = (b, portrait) => { const o = heroPose(poseAt(focusAt(b, portrait), yAt(b), b, portrait), b, portrait); return { pos: o.p, look: o.t, fov: o.fov }; };
