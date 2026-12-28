// The everyday camera: where it stands when the line is at beat b. One function, used by the game every frame and by
// the world while it is built (world.js clear: nothing tall may stand between the camera and the way), so the two can
// never disagree. No Three.js.
//
// It follows the averaged route, never the head: the head zigzags, and a camera tied to it shakes. Each place has a view
// of its own (level.js VIEWS), and between two views it turns slowly over, while you keep playing. Never a cut, never a
// run-off to show something and back.
import { lineAt, posAt, START } from './path.js';
import { LEVEL, VIEWS } from '../level/level.js';

const RAD = Math.PI / 180, S2 = Math.SQRT1_2, lerp = (a, b, t) => a + (b - a) * t;
const quint = (k) => k * k * k * (k * (k * 6 - 15) + 10);          // (no jump in speed at either end of a move)

// VIEWS: [{ b, sky, turn, far, fov, line, ease }] (shots.js has six ready). sky: the horizon lies that share down from the top: 0.3 is a third of
// sky, the everyday view out of doors; 0.45 the sky is what one looks at; line: how far down the line's head runs (0.68). The camera's
// height comes out of the two. turn: degrees off the diagonal (+ looks more along +Z, - more along +X); far: times the usual distance; the move into it
// takes `ease` beats and ends at b: at most 45 degrees a second while there are taps (scripts/way.cjs measures it).
// Under a roof or for a plan, by hand instead of sky: tilt, degrees up from the usual height; look, how many metres over the line it looks.
// An upright phone turns half as far; tall, tallSky, tallLine, tallFar, tallTilt are its own, where a view would else lose what it is there to show
export function viewAt(b, portrait) {
  const q = portrait ? 0.5 : 1, w = portrait ? 0.4 : 1;             // a tall picture is narrow: turn half as far, or the way runs off its side
  const own = (V) => portrait && V.tall !== undefined ? V.tall : q * (V.turn || 0);
  const solved = (V) => {                                            // sky and line -> the height and where it looks
    const s = (portrait ? V.tallSky : undefined) ?? V.sky, f = Math.tan(((portrait ? 70 : 44) + w * (V.fov || 0)) * RAD / 2), p = Math.atan((1 - 2 * s) * f), el = p + Math.atan((2 * ((portrait ? V.tallLine : undefined) ?? V.line ?? 0.68) - 1) * f), D = (portrait ? 26 : 19.5) * dist(V);
    return { tilt: el / RAD - (portrait ? 46 : 40), look: D * (Math.sin(el) - Math.cos(el) * Math.tan(p)) }; };
  const high = (V) => V.sky !== undefined ? solved(V).tilt : (portrait ? V.tallTilt : undefined) ?? V.tilt ?? 0, gaze = (V) => V.sky !== undefined ? solved(V).look : V.look || 0;        // (tallTilt: its own height too, where there is a roof over the way)
  const dist = (V) => (portrait ? V.tallFar : undefined) ?? V.far ?? 1;          // (tallFar: further off in a tall picture, where two lines run side by side)
  const side = (V) => (portrait && V.tallSide) || 0;       // (tallSide: metres the whole camera steps to the right in a tall picture: near things go left, far ones hardly)
  const out = (A, B, t) => ({ side: lerp(side(A), side(B), t), turn: lerp(own(A), own(B), t) * RAD, tilt: lerp(high(A), high(B), t), far: lerp(dist(A), dist(B), t), fov: w * lerp(A.fov || 0, B.fov || 0, t), look: lerp(gaze(A), gaze(B), t) });
  let A = VIEWS[0];
  for (let i = 1; i < VIEWS.length; i++) {
    const B = VIEWS[i]; if (b >= B.b) { A = B; continue; }
    const e = Math.min(B.ease || 4, B.b - A.b), k = (b - (B.b - e)) / e;    // (never longer than the gap, or the view jumps)
    if (k <= 0) break; return out(A, B, quint(Math.min(1, k)));
  }
  return out(A, A, 0);
}

// the route's middle over b0..b1, the ends counting less
function mean(b0, b1, o) {
  let x = 0, z = 0, s = 0; const n = 20;
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, w = Math.sin(Math.PI * t), p = lineAt(b0 + (b1 - b0) * t); x += p.x * w; z += p.z * w; s += w; }
  o.x = x / s; o.z = z / s; return o;
}
const _m = {}, _f = {};
// the point the picture is built round at beat b
export function focusAt(b, portrait, o = {}) {
  mean(b - 0.9, b + 0.9, _m); o.x = _m.x; o.z = _m.z;
  if (portrait) { mean(b, b + 3, _f); o.x = lerp(o.x, _f.x, 0.45); o.z = lerp(o.z, _f.z, 0.45); }    // (a tall picture leans toward where the way is going)
  const lead = (portrait ? 3 : 3.5) * S2; o.x += lead; o.z += lead;          // the line sits a little below the middle: most of the picture is the way ahead
  return o;
}
// The head of the line never runs lower in the picture than this (0 the upper edge, 1 the lower): a phone lays its own bar over the last of it. Where a view would
// put it lower, the camera looks down a little more; where it stands does not change, so nothing that keeps out of its sight has to move
const LOWEST = { wide: 0.92, tall: 0.88 }, _h = {};
function down(o, focus, y, b, portrait, yaw) {
  const h = mean(b - 0.9, b + 0.9, _h), c = Math.cos(yaw), s = Math.sin(yaw), up = o.p[1] - y, ahead = (x, z) => (x - o.p[0]) * c + (z - o.p[2]) * s, far = ahead(o.t[0], o.t[2]), now = Math.atan2(o.p[1] - o.t[1], far);
  const over = Math.atan2(up, ahead(h.x, h.z)) - now - Math.atan((2 * (portrait ? LOWEST.tall : LOWEST.wide) - 1) * Math.tan(o.fov * RAD / 2)), w = 2 * RAD, k = over <= -w ? 0 : over >= w ? over : (over + w) ** 2 / (4 * w);      // (it sets in softly: no jerk)
  if (k > 0) o.t[1] = o.p[1] - Math.tan(now + k) * far;
}
// the camera round that point: { p: [x, y, z], t: [x, y, z], fov }
export function poseAt(focus, y, b, portrait, o = { p: [0, 0, 0], t: [0, 0, 0], fov: 44 }) {
  const V = viewAt(b, portrait), D = (portrait ? 26 : 19.5) * V.far, pitch = ((portrait ? 46 : 40) + V.tilt) * RAD;
  const yaw = Math.PI / 4 + 0.1 + Math.sin(b * 0.06) * 0.05 + V.turn;      // a little off the diagonal, drifting slowly: never a flat plan view
  o.p[0] = focus.x - Math.cos(pitch) * D * Math.cos(yaw); o.p[1] = y + Math.sin(pitch) * D; o.p[2] = focus.z - Math.cos(pitch) * D * Math.sin(yaw);
  o.t[0] = focus.x; o.t[1] = y + V.look; o.t[2] = focus.z; if (V.side) { const x = -Math.sin(yaw) * V.side, z = Math.cos(yaw) * V.side; o.p[0] += x; o.t[0] += x; o.p[2] += z; o.t[2] += z; } o.fov = (portrait ? 70 : 44) + V.fov; down(o, focus, y, b, portrait, yaw); return o;
}
// The title has a view of its own (level.js hero): low, among the things of the first place. It rises from there as the
// line sets off: how much of it is left at beat b, and the pose with that much of it mixed in
export const heroAt = (b) => Math.max(0, Math.min(1, 1 - (b - START) / 5.5));
export function heroPose(o, b, portrait, drift = [0, 0, 0]) {
  const k = heroAt(b); if (k <= 0) return o; const T = LEVEL.hero[portrait ? 'tall' : 'wide'], e = quint(k), s = posAt(START), at = [s.x, 0, s.z];
  for (let i = 0; i < 3; i++) { o.p[i] = lerp(o.p[i], at[i] + T.p[i] + drift[i], e); o.t[i] = lerp(o.t[i], at[i] + T.t[i], e); } o.fov = lerp(o.fov, T.fov, e); return o;
}
// the camera breathes with the music: on every beat the view draws in a little and lets go, a little more on the first of
// a bar. Under one degree: felt, not seen. Falls silent where the player rests
export function breath(b, bar = 4) { const f = b - Math.floor(b), one = ((Math.floor(b) % bar) + bar) % bar === 0; return -(one ? 0.8 : 0.4) * Math.exp(-f * 3.2) * Math.min(1, f * 12); }
