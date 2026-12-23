// Two lines, if the story has two people in it (level.js who, others; leave both out and there is one plain line).
// The line can turn into the other's colour on a beat; the other line can run beside it, cross it, or stop. It is drawn as
// plainly as the first and comes and goes by itself: nobody taps it. Data and sums only here, main.js draws it.
import { P, MPB, posAt } from './path.js';
import { LEVEL } from '../level/level.js';

// the way of the line from beat a to beat b: [{ beat, x, z }]
const way = (a, b) => { const p = posAt(a), q = posAt(b); return [{ beat: a, x: p.x, z: p.z }, ...P.filter(c => c.beat > a + 1e-6 && c.beat < b - 1e-6).map(c => ({ beat: c.beat, x: c.x, z: c.z })), { beat: b, x: q.x, z: q.z }]; };
// the same steps the other way round (this one turns left, that one right), from the place where both are at beat `at`: they cross again and again, like a braid
const mirrored = (at, a, b) => { const o = posAt(at); return way(a, b).map(p => ({ beat: p.beat, x: o.x + p.z - o.z, z: o.z + p.x - o.x })); };
// the same steps, `by` metres to the side (- the other side); late: so many beats behind (- ahead)
const beside = (by, a, b, late = 0) => way(a - late, b - late).map(p => ({ beat: p.beat + late, x: p.x + by, z: p.z - by }));
// others: [{ from, to, gone, fade, k, beside: metres | meet: beat, late }]: it runs from beat `from` to `to` and what it drew is gone at `gone`;
// it is only half there until `fade` beats after it came; k: how much of it there ever is (0.5: a memory)
export const OTHERS = (LEVEL.others || []).map(o => ({ gone: o.to + 1.5, k: 1, fade: 1.5, ...o, pts: o.meet !== undefined ? mirrored(o.meet, o.from, o.to) : beside(o.beside ?? 4.2, o.from, o.to, o.late || 0) }));
export const others = (b) => OTHERS.filter(o => b > o.from && b < o.gone);
export function otherDist(x, z) { let d = 1e9; for (const { pts: L } of OTHERS) for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i]; d = Math.min(d, Math.hypot(Math.max(Math.min(a.x, b.x) - x, 0, x - Math.max(a.x, b.x)), Math.max(Math.min(a.z, b.z) - z, 0, z - Math.max(a.z, b.z)))); } return d; }
export const step = MPB;
// the colour the line has at beat b (look.js quiet: whatever else has it gives way)
export const lineColour = (b) => { const w = LEVEL.who; return !w ? LEVEL.line : (w.swaps || []).filter(s => s <= b).length % 2 ? w.b : w.a; };
