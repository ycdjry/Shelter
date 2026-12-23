// The line under the player's hand. No Three.js, no DOM.
//
// The most ordinary line there is: it runs straight, a tap turns it by a right angle at that very spot, and what has
// been drawn never moves again. Nothing slides, nothing jumps back: a line that corrects itself feels like someone
// else is steering.
//
// So a tap a little early or late leaves the line a little beside the way (0.05 s: 0.6 m). It must not add up over the
// level: the next straight pieces make up for it in the one way that cannot be seen, by running a touch faster or slower.
// 8 % at the most, over as many pieces as it takes: 15 % within a single piece was felt on a phone as a stutter. Only a
// line further off than REST comes back quicker (FAST). Within a piece the speed never changes.
import { MPB, P, LASTC, posAt, yAt, rest } from './path.js';

export const EVEN = 0.08, REST = 0.6, FAST = 0.4;       // a share of the speed; metres that may be left for the next pieces; the share when it is further off
export const flip = d => d === 'A' ? 'B' : 'A';

export class Steer {
  constructor(b0) {
    let n = 1; while (n <= LASTC && P[n].beat <= b0) n++;
    const p = posAt(b0);
    this.next = n;                                                    // the corner the next tap is for
    this.pts = [{ x: p.x, z: p.z, y: yAt(b0), b: b0, gap: false }];   // the points of the drawn line: once here, they stay
    this.free = null; this.run(p.x, p.z, b0, P[n - 1].dir);
  }
  // a new straight piece from (x, z) at beat b, at the speed that brings it level with its corner on the corner's beat
  run(x, z, b, dir) {
    const c = P[Math.min(this.next, P.length - 1)], left = c.beat - b, way = dir === 'A' ? c.x - x : c.z - z; let v = MPB;
    if (left > 0.001) {
      v = Math.max(MPB * (1 - EVEN), Math.min(MPB * (1 + EVEN), way / left));
      const over = way - v * left; if (Math.abs(over) > REST) v = Math.max(MPB * (1 - FAST), Math.min(MPB * (1 + FAST), (way - Math.sign(over) * REST) / left));
    }
    this.leg = { x, z, b, dir, v, end: Math.max(b, c.beat) };
  }
  head(b, o = {}) {
    if (!this.free) b = rest(b);
    const g = this.free || this.leg, t = Math.max(0, b - g.b), s = this.free ? t * MPB : Math.min(t, g.end - g.b) * g.v + Math.max(0, b - g.end) * MPB;
    o.x = g.x + (g.dir === 'A' ? s : 0); o.z = g.z + (g.dir === 'B' ? s : 0); o.y = this.free ? g.y : yAt(b); o.dir = g.dir; return o;
  }
  // the tap for the next corner, at beat b: turn here and now
  turn(b) { const h = this.head(b), k = this.next++; this.pts.push({ x: h.x, z: h.z, y: h.y, b, gap: false }); this.run(h.x, h.z, b, flip(h.dir)); return k; }
  // the drawn line stops or goes on in a straight run (a hop); gap: the head flew here, nothing is drawn behind it
  bend(k, gap) { const h = this.head(k); this.pts.push({ x: h.x, z: h.z, y: h.y, b: k, gap }); }
  // off the way from beat b on (a corner missed; or, turned: a tap where there was none): straight on, on its own
  leave(b, turned) { const h = this.head(b); if (turned) this.pts.push({ x: h.x, z: h.z, y: h.y, b, gap: false }); this.free = { x: h.x, z: h.z, y: h.y, b, dir: turned ? flip(h.dir) : h.dir }; }
  // and on it again: a tap at beat b turns it the way the route goes, with corner n the next one
  join(b, n) { const h = this.head(b); this.pts.push({ x: h.x, z: h.z, y: h.y, b, gap: false }); this.free = null; this.next = n; this.run(h.x, h.z, b, flip(h.dir)); }
}

// Is a tap at beat bt for the corner at beat cb? win: how far off it may be. Everybody taps a little to one side of the
// beat, always the same side (their hand, their headphones); the window moves over with them, by 0.04 s at most, so a
// steady player is not caught out by the edge that is nearer.
export class Judge {
  constructor(win, spb) { this.win = win; this.max = 0.04 / spb; this.lean = 0; }
  hit(bt, cb) { return Math.abs(bt - cb - this.lean) <= this.win; }
  over(b, cb, grace = 0) { return b > cb + this.lean + this.win + grace; }
  learn(bt, cb) { this.lean += (Math.max(-this.max, Math.min(this.max, bt - cb)) - this.lean) * 0.06; }
}
