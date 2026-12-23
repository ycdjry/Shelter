// A tune made on the spot, so that the level can be played without anybody's song: soft chords, a bass, a light beat, and
// a pluck on every tap of the chart. The plucks are the point: with your own song the taps sit on its melody in the same
// way. Used only while chart.json has no audio.file.
import { CHART } from '../engine/chart.js';
import { SPB, START, END, TAPS } from '../engine/path.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const CHORDS = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 67]], TUNE = [76, 79, 81, 79, 76, 74, 72, 74, 76, 81, 84, 83, 79, 76, 79, 74];      // (A minor, seventh chords, a five-note tune over them)
export async function render(offset) {
  const rate = 44100, C = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, Math.ceil((offset + (END + 12) * SPB) * rate), rate), at = (b) => offset + b * SPB;
  const out = C.createDynamicsCompressor(), bus = C.createGain(); bus.gain.value = 0.8; bus.connect(out).connect(C.destination);
  const wet = C.createGain(), d = C.createDelay(1), fb = C.createGain(), lp = C.createBiquadFilter(); d.delayTime.value = SPB * 0.75; fb.gain.value = 0.38; lp.frequency.value = 2600; wet.connect(d).connect(lp).connect(fb).connect(d); lp.connect(bus);
  const tone = (type, f, t, len, v, a, to, cut) => { if (t < 0) return; const o = C.createOscillator(), g = C.createGain(), q = C.createBiquadFilter(); o.type = type; o.frequency.value = f; q.frequency.value = cut; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(q).connect(g); to.forEach(x => g.connect(x)); o.start(t); o.stop(t + len + 0.05); };
  const front = (CHART.sections || []).at(-1)?.bars[0] * 4 - 8, noise = C.createBuffer(1, rate * 0.2, rate), N = noise.getChannelData(0); let s = 7; for (let i = 0; i < N.length; i++) { s = (s * 16807) % 2147483647; N[i] = s / 1073741823 - 1; }
  for (let b = START; b < END + 4; b += 4) { const c = CHORDS[(((b - START) / 4) % 4 + 4) % 4], late = b >= front; c.forEach((m, i) => { tone('triangle', hz(m), at(b), SPB * 4.6, late ? 0.075 : 0.055, 0.5, [bus], late ? 1500 : 800); tone('sawtooth', hz(m) * 1.003, at(b), SPB * 4.6, 0.016, 0.8, [bus, wet], late ? 1400 : 700); }); tone('sine', hz(c[0] - 12), at(b), SPB * 3.6, 0.2, 0.03, [bus], 400); if (b >= 0) tone('sine', hz(c[0] - 12), at(b + 2.5), SPB * 1.4, 0.15, 0.02, [bus], 400); }
  for (let b = 4; b < END; b++) { if (b >= front - 2 && b < front) continue; const t = at(b);
    if (b % 2 === 0) { const o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.11); g.gain.setValueAtTime(b >= front ? 0.42 : 0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26); o.connect(g).connect(bus); o.start(t); o.stop(t + 0.3); }
    if (b >= 12) { const n = C.createBufferSource(), g = C.createGain(), h = C.createBiquadFilter(); n.buffer = noise; h.type = 'highpass'; h.frequency.value = 7000; g.gain.setValueAtTime(b % 2 ? 0.07 : 0.03, t + SPB / 2); g.gain.exponentialRampToValueAtTime(0.001, t + SPB / 2 + 0.07); n.connect(h).connect(g).connect(bus); n.start(t + SPB / 2); } }
  TAPS.forEach((b, i) => { const f = hz(TUNE[i % TUNE.length]); tone('triangle', f, at(b), 1.1, 0.2, 0.004, [bus, wet], 5200); tone('sine', f * 2, at(b), 0.5, 0.06, 0.003, [bus, wet], 9000); });
  return C.startRendering();
}
