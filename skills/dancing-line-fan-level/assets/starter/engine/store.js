// What the page remembers between visits, under the level's own name (a private window may refuse: then it just forgets)
import { LEVEL } from '../level/level.js';
const key = (k) => LEVEL.id + '.' + k;
export const load = (k, d) => { try { const v = localStorage.getItem(key(k)); return v === null ? d : JSON.parse(v); } catch { return d; } };
// a big thing (the player's own song) in the browser's store for files; only ever on this machine
const db = (mode, f) => new Promise((done) => { try { const q = indexedDB.open(LEVEL.id, 1); q.onupgradeneeded = () => q.result.createObjectStore('f'); q.onerror = () => done(null); q.onsuccess = () => { try { const r = f(q.result.transaction('f', mode).objectStore('f')); r.onsuccess = () => done(r.result ?? null); r.onerror = () => done(null); } catch { done(null); } }; } catch { done(null); } });
export const loadFile = () => db('readonly', s => s.get('song'));
export const saveFile = (bytes) => db('readwrite', s => s.put(bytes, 'song'));
export const save = (k, v) => { try { localStorage.setItem(key(k), JSON.stringify(v)); } catch { /* not kept */ } };
