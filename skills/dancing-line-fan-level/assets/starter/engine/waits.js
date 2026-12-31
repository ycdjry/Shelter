// Nothing is waited for without an end. A net that changes, a helper that died, a card that never answers: each leaves a promise that never comes.
export const within = (p, ms, other = null) => Promise.race([p, new Promise(r => setTimeout(r, ms, other))]);
// the next picture, or a tenth of a second where none is drawn (a page in the background): the loading bar moves in between
export const breathe = () => new Promise(r => { const t = setTimeout(r, 100); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r, 0); }); });
// until the card has really drawn what it was given (it works behind the page, and may be seconds late), at most ms
export async function drawn(gl, ms) { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t = performance.now(); gl.flush(); while (f && performance.now() - t < ms && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED) await breathe(); gl.deleteSync(f); }
// a file; if not a byte of it has come for eight seconds, it is asked for again, twice
export async function bytes(url, tries = 3) {
  for (let i = 1; ; i++) {
    const stop = new AbortController(); let last = performance.now(); const t = setInterval(() => { if (performance.now() - last > 8000) stop.abort(); }, 500);
    try { const r = await fetch(url, { signal: stop.signal }); if (!r.ok) throw new Error(`${r.status} ${url}`); const L = [], from = r.body.getReader(); for (;;) { const { done, value } = await from.read(); last = performance.now(); if (done) return await new Blob(L).arrayBuffer(); L.push(value); } }
    catch (e) { if (i >= tries) throw e; } finally { clearInterval(t); }
  }
}
