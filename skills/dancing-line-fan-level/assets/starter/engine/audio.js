// The music and the beat clock. One rule holds the game together: the picture is drawn from the time the player HEARS,
// never by adding up frames. beatAt(now) is the only clock there is.
import { CHART } from './chart.js';
import { SPB, secAt, beatAtSec } from './path.js';
import { load, save, loadFile } from './store.js';
import { bytes } from './waits.js';

const OFFSET = CHART.audio.offset_s || 0;          // where beat 0 is in the file, in seconds
// files of one song begin with more or less silence: the first sound is looked for, and the whole is moved to fit
function firstSound(buf) { const d = buf.getChannelData(0), n = Math.round(buf.sampleRate / 100); for (let i = 0; i + n < d.length && i < buf.sampleRate * 8; i += n) for (let j = i; j < i + n; j++) if (Math.abs(d[j]) > 0.02) return i / buf.sampleRate; return 0; }

export class Music {
  constructor({ mute = false } = {}) {
    this.mute = mute; this.ctx = null; this.buffer = null; this.src = null; this.gain = null; this.off = null; this.synced = null;
    this.clock = { mode: 'perf', t0: 0, p0: 0, beat: 0 }; this.shift = 0; this.own = false; this.latency = load('lat', 0) / 1000; this.vol = load('vol', 0.9); this.rate = 1;      // (rate: how fast the song and its clock run; only when the level plays itself, see setRate)
  }
  // chart.json audio.file: a song of yours beside index.html (keep it out of a public repository unless it is yours to
  // give away). Without one, the tune is made on the spot: level/music.js
  async prepare() {
    if (this.mute) return;
    const mine = CHART.audio.ask && !CHART.audio.file ? await loadFile() : null; if (mine && await this.use(mine.slice(0))) return;       // (the song this player chose last time)
    try { const f = CHART.audio.file, C = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 44100, 44100);
      this.buffer = f ? await C.decodeAudioData(await bytes(f)) : await (await import('../level/music.js')).render(OFFSET); } catch (e) { console.warn('no music, the clock runs without it', e); }
    this.join();
  }
  // the player's own file, as bytes. Answers false if it is no music this browser can read, or by its length another recording
  async use(bytes) {
    const C = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 44100, 44100); let b; try { b = await C.decodeAudioData(bytes); } catch { return false; }
    if (CHART.audio.length_s && Math.abs(b.duration - CHART.audio.length_s) > 6) return false;
    this.buffer = b; this.own = true; this.shift = firstSound(b) - (CHART.audio.first_sound_s || 0); return true;
  }
  setVolume(v) { this.vol = v; save('vol', v); if (this.gain) this.gain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  setLatency(ms) { this.latency = ms / 1000; save('lat', ms); }
  open() { if (!this.ctx && !this.mute) this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); return this.ctx; }
  // what the ear hears at this moment, in the sound card's time
  heard(now) {
    const c = this.ctx, plain = c.currentTime - (c.outputLatency || c.baseLatency || 0) - (performance.now() - now) / 1000;
    if (c.getOutputTimestamp) { const s = c.getOutputTimestamp(), h = s.contextTime + (now - s.performanceTime) / 1000; if (s.contextTime > 0 && s.performanceTime > 0 && Math.abs(h - plain) < 0.6) return h; }    // (some browsers give a stale pair)
    return plain;
  }
  // The sound card reports its time in steps, a few milliseconds early or late; followed as it is, the line trembles. So
  // the page's own even clock runs the beat and is drawn toward the card's, changing the speed by 1 % at the most (3 % in
  // the first second and a half): a phone reports in coarse steps, and a line that follows them is seen to stutter. Once a frame
  sync(now) {
    if (!this.ctx || this.clock.mode !== 'ctx' || this.ctx.state !== 'running') return;
    const raw = this.heard(now) - now / 1000, dt = Math.min(0.1, Math.max(0, (now - (this.synced ?? now)) / 1000)); this.synced = now;
    if (this.off === null || Math.abs(raw - this.off) > 0.1) { this.off = raw; return; }           // (a real break in the sound: go to it at once)
    const e = raw - this.off, since = (now - this.clock.p0) / 1000, most = (since < 1.5 ? 0.03 : 0.01) * dt;
    this.off += since < 0 ? e * (1 - Math.exp(-dt * 20)) : Math.max(-most, Math.min(most, e * (1 - Math.exp(-dt * 0.8))));
  }
  beatAt(now) {
    const k = this.clock, h = k.mode === 'ctx' ? (this.off === null ? this.heard(now) : now / 1000 + this.off) - k.t0 : (now - k.p0) / 1000, w = k.was;
    return h < 0 && w ? beatAtSec(w.sec + (h + w.len) * w.rate) : beatAtSec(secAt(k.beat) + h * this.rate);      // (was: the speed before the last change, which is still being heard for a moment)
  }
  // another speed, also in the middle of the song, without a gap or a jump: the clock counts on at the new speed from the moment the change is heard
  setRate(r) {
    if (r === this.rate) return; const k = this.clock, old = this.rate;
    if (this.src || k.mode === 'perf') {
      const ctx = k.mode === 'ctx', T = ctx ? this.ctx.currentTime + 0.03 : performance.now() / 1000, t0 = ctx ? k.t0 : k.p0 / 1000, len = T - t0, sec = secAt(k.beat);
      if (ctx) this.src.playbackRate.setValueAtTime(r, T);
      if (len > 0) { k.was = { sec, len, rate: old }; k.beat = beatAtSec(sec + len * old); if (ctx) k.t0 = T; else k.p0 = T * 1000; }
    }
    this.rate = r;
  }
  // call it inside the tap's own handler: a phone only lets sound begin there
  async start(beat) {
    const k = this.clock, lead = 0.15; this.stop(0);
    if (this.open()) await Promise.race([this.ctx.resume().catch(() => {}), new Promise(r => setTimeout(r, 250))]);
    k.beat = beat; k.p0 = performance.now() + lead * 1000; k.mode = 'perf'; k.was = null; this.off = this.synced = null;
    this.playing = true; this.sound(lead);
  }
  // the song came only after the tap: it joins the running clock where that is
  join() { if (!this.playing || this.src) return; const k = this.clock, lead = 0.15, now = performance.now(); if (now > k.p0) { k.beat = this.beatAt(now + lead * 1000); k.p0 = now + lead * 1000; k.was = null; } this.sound(lead); }
  sound(lead) {
    const k = this.clock, beat = k.beat; if (!this.ctx || !this.buffer || this.ctx.state !== 'running') return;
    k.mode = 'ctx'; k.t0 = this.ctx.currentTime + lead + (this.ctx.outputLatency || this.ctx.baseLatency || 0);
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = this.buffer; src.connect(g).connect(this.ctx.destination);
    const file = secAt(beat) + this.shift, when = k.t0 + Math.max(0, -file) / this.rate, at = Math.max(this.ctx.currentTime, when), mid = file > 0.5;
    g.gain.setValueAtTime(mid ? 0 : this.vol, at); if (mid) g.gain.linearRampToValueAtTime(this.vol, at + 0.45);      // (coming in part way through, it fades up)
    src.playbackRate.value = this.rate; src.start(at, Math.max(0, file) + (at - when) * this.rate); this.src = src; this.gain = g;
  }
  // tape: it slows down as it fades, like a tape running out (a fall)
  stop(fade = 0.02, tape = false) {
    this.playing = false; if (!this.src) return; const { src, gain: g } = this, t = this.ctx.currentTime; this.src = null; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + Math.max(0.02, fade));
    if (tape) { src.playbackRate.setValueAtTime(this.rate, t); src.playbackRate.linearRampToValueAtTime(this.rate * 0.35, t + fade); } src.stop(t + Math.max(0.03, fade) + 0.05);
  }
  // one short click (measuring the sound's delay)
  click(at) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.value = 1200; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(this.vol * 0.6, at + 0.002); g.gain.exponentialRampToValueAtTime(0.001, at + 0.07); o.connect(g).connect(c.destination); o.start(at); o.stop(at + 0.1); }
}
