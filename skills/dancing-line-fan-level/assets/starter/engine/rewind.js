// Going back without building again. The level is built once. The moment it stands, before anything has happened in it,
// everything in it that can change is written down (take); a fall or a new try puts all that back in place (back). The
// shapes, the pictures and the programs stay on the graphics card, so a revive takes a blink and never varies.
//
// It finds what can change by itself: it walks from the world through everything the world can reach: the things in the
// scene with their places, their materials, the fields of instances, the lists and numbers kept on `this` or in userData.
// What it cannot see is a variable inside a function (`let on = false` in a maker). So whatever changes while the level
// plays is kept in an object that is made known with held():
//     const st = held({ on: false });   ... react() { st.on = !st.on; }
// A variable that is filled once while the level is built, and points at such an object: known(() => S).
// And no setTimeout: a tween with a delay stops with the level, a timer does not.
import * as THREE from 'three';
import { HELD, KNOWN } from 'models/core.js';

// never written down: what three.js and cull.js keep for themselves, what the line of parents already says, functions' own business
const SKIP = new Set(['uuid', 'id', 'version', '_listeners', 'cullV', 'cullC', 'cullLive', 'onUploadCallback', 'parent', 'children', 'matrix', 'matrixWorld', 'modelViewMatrix', 'normalMatrix', 'matrixWorldNeedsUpdate',
  'position', 'quaternion', 'rotation', 'scale', 'up', 'shadow', 'boundingSphere', 'boundingBox', 'instanceMatrix', 'instanceColor']);
// (a plain object's `up` or `scale` is no thing's: held({ up: 0 }) went unwritten, and flowers that had opened once stayed shut after a fall)
const OWN = new Set(['cullV', 'cullC', 'cullLive']), skipOf = (o) => { const p = Object.getPrototypeOf(o); return p === Object.prototype || p === null ? OWN : SKIP; };
const N3 = 13;                       // place 3, turn 4, the same turn as angles 3, size 3
const same = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && !(a[i] !== a[i] && b[i] !== b[i])) return false; return true; };
// numbers in a row: was anything written? (as whole words of memory: the same few steps for all of them, so it is quick)
const words = (a) => a.byteLength % 4 || a.byteOffset % 4 ? a : new Uint32Array(a.buffer, a.byteOffset, a.byteLength / 4);
function wrote(a, b) { for (let i = 0, n = a.length; i < n; i++) if (a[i] !== b[i]) return true; return false; }
// The numbers of a matrix are put back here and nowhere else. A browser keeps a list of numbers as plain numbers, a list of other things boxed one by one; a line
// of code that has written into both kinds makes the next list of numbers it meets a boxed one too, and then every line that writes into that matrix does the
// same to all the others it meets. One matrix put back by the line that serves all lists, and soon five thousand of them were boxed: each picture's script
// took a fifth longer, and left some 300 KB more to be cleared away
const numbers = (e, v) => { for (let j = 0; j < v.length; j++) e[j] = v[j]; };
const wide = (v) => ArrayBuffer.isView(v) && !(v instanceof DataView);

export class Rewind {
  // roots: where to begin (the world). apart: things that are not the level's (the renderer, the page's own scene ...)
  constructor(roots, apart = []) { this.roots = roots; this.apart = new Set(apart); }
  // write everything down; in steps, as the building is
  *take() {
    const seen = new Set(this.apart), todo = [...this.roots, ...HELD, ...KNOWN.map(f => f())], shapes = new Map();
    this.things = []; this.kids = []; this.bare = []; this.props = []; this.lists = []; this.maps = []; this.sets = []; this.rows = []; this.data = []; this.fixed = []; this.still = []; this.mats = []; this.open = new Set(); this.seen = seen;
    const go = (v) => { if (v !== null && typeof v === 'object' && !seen.has(v)) { seen.add(v); todo.push(v); } };
    const props = (o) => {                                  // every property of its own, as it is now
      const all = Object.keys(o), ks = [], skip = skipOf(o); for (const k of all) if (!skip.has(k)) ks.push(k);
      const name = ks.join(), keys = shapes.get(name) || (shapes.set(name, ks), ks), vals = new Array(keys.length);
      for (let i = 0; i < keys.length; i++) go(vals[i] = o[keys[i]]); this.props.push(o, keys, vals);
    };
    const attr = (a) => { if (!a) return; const d = a.isInterleavedBufferAttribute ? a.data : a; if (seen.has(d)) return; seen.add(d); seen.add(d.array); const v = d.array.slice(); this.data.push([d, v, words(d.array), words(v)]); };
    todo.forEach(o => seen.add(o)); let n = 0;
    while (todo.length) {
      if (++n % 1500 === 0) yield;
      const o = todo.pop(); if (!o || typeof o !== 'object') continue;
      if (Array.isArray(o)) { this.lists.push(o, o.slice()); for (const v of o) go(v); continue; }
      if (o.isMatrix4 || o.isMatrix3) { this.fixed.push(o, o.elements.slice()); continue; }
      if (wide(o)) { const v = o.slice(); this.rows.push([o, v, words(o), words(v)]); continue; }
      if (o instanceof Map) { const L = [...o]; this.maps.push(o, L); for (const [k, v] of L) { go(k); go(v); } continue; }
      if (o instanceof Set) { const L = [...o]; this.sets.push(o, L); L.forEach(go); continue; }
      if (o instanceof WeakMap || o instanceof WeakSet || o instanceof Promise || o instanceof ArrayBuffer || (typeof Node !== 'undefined' && o instanceof Node) || o.isWebGLRenderer || o.isWebGLRenderTarget || o.isCamera) continue;
      if (o.isTexture) { for (const k of ['offset', 'repeat', 'center']) go(o[k]); continue; }
      if (o.isBufferGeometry) { go(o.drawRange); const at = o.attributes; for (const k in at) if (at[k].isInstancedBufferAttribute || (at[k].data || at[k]).usage !== THREE.StaticDrawUsage) attr(at[k]); continue; }
      if (o.isBufferAttribute || o.isInterleavedBufferAttribute) { attr(o); continue; }
      if (o.isInterleavedBuffer) { if (o.usage !== THREE.StaticDrawUsage) attr(o); continue; }
      if (o.isObject3D) {
        this.things.push(o); if (o.children.length) this.kids.push(o, o.children.slice()); else this.bare.push(o); for (const c of o.children) go(c);
        if (!o.matrixAutoUpdate) this.fixed.push(o.matrix, o.matrix.elements.slice()), this.still.push(o);
        if (o.isInstancedMesh) { attr(o.instanceMatrix); attr(o.instanceColor); }
        if ((o.isPoints || o.isLine) && o.geometry) for (const k in o.geometry.attributes) attr(o.geometry.attributes[k]);
      } else if (o.isMaterial) { this.mats.push(o, o.version); if (o.uniforms) this.open.add(o.uniforms); }          // (building its program adds uniforms of its own: those stay)
      props(o);
    }
    const T = this.things, at = this.at = new Float64Array(T.length * N3);
    for (let i = 0, k = 0; i < T.length; i++) { const o = T[i], p = o.position, q = o.quaternion, e = o.rotation, s = o.scale; at[k++] = p.x; at[k++] = p.y; at[k++] = p.z; at[k++] = q._x; at[k++] = q._y; at[k++] = q._z; at[k++] = q._w; at[k++] = e._x; at[k++] = e._y; at[k++] = e._z; at[k++] = s.x; at[k++] = s.y; at[k++] = s.z; }
  }
  // put everything back; the things that were added since are gone, and give back what they held on the graphics card
  *back() {
    const { things: T, at, kids: K, props: Q, lists: L, maps: M, sets: S, rows: W, data: D, fixed: F, mats: C } = this;
    const kids = (o, was) => {
      const now = o.children; if (now.length === was.length && same(now, was)) return;
      const stay = new Set(was); for (const c of now) if (!stay.has(c) && !this.seen.has(c)) { c.parent = null; c.traverse(x => { if (x.geometry && !this.seen.has(x.geometry)) x.geometry.dispose(); if (x.isInstancedMesh) x.dispose(); }); }
      now.length = 0; for (const c of was) { now.push(c); c.parent = o; }
    };
    for (let i = 0; i < K.length; i += 2) kids(K[i], K[i + 1]); for (const o of this.bare) if (o.children.length) kids(o, []);      // (what held nothing then holds nothing again)
    for (let i = 0, k = 0; i < T.length; i++) { const o = T[i], p = o.position, q = o.quaternion, e = o.rotation, s = o.scale; p.x = at[k++]; p.y = at[k++]; p.z = at[k++]; q._x = at[k++]; q._y = at[k++]; q._z = at[k++]; q._w = at[k++]; e._x = at[k++]; e._y = at[k++]; e._z = at[k++]; s.x = at[k++]; s.y = at[k++]; s.z = at[k++]; }
    for (let i = 0; i < F.length; i += 2) numbers(F[i].elements, F[i + 1]); for (const o of this.still) o.matrixWorldNeedsUpdate = true;
    yield;
    for (let i = 0; i < Q.length; i += 3) {
      if (i % 24000 === 0) yield;
      const o = Q[i], keys = Q[i + 1], v = Q[i + 2]; for (let j = 0; j < keys.length; j++) if (o[keys[j]] !== v[j]) o[keys[j]] = v[j];
      if (this.open.has(o)) continue; const skip = skipOf(o); let n = 0; for (const k in o) if (!skip.has(k)) n++; if (n > keys.length) { const own = new Set(keys); for (const k of Object.keys(o)) if (!own.has(k) && !skip.has(k)) delete o[k]; }
    }
    for (let i = 0; i < C.length; i += 2) if (C[i].version !== C[i + 1]) { C[i].needsUpdate = true; C[i + 1] = C[i].version; }
    for (let i = 0; i < L.length; i += 2) { const o = L[i], v = L[i + 1]; if (o.length !== v.length || !same(o, v)) { o.length = v.length; for (let j = 0; j < v.length; j++) o[j] = v[j]; } }
    for (let i = 0; i < M.length; i += 2) { M[i].clear(); for (const [k, v] of M[i + 1]) M[i].set(k, v); }
    for (let i = 0; i < S.length; i += 2) { S[i].clear(); for (const v of S[i + 1]) S[i].add(v); }
    yield;
    for (const [o, v, a, b] of W) if (wrote(a, b)) o.set(v);
    for (const [d, v, a, b] of D) if (wrote(a, b)) { d.array.set(v); d.needsUpdate = true; }
    yield;
    for (const o of T) if (o.isInstancedMesh && o.frustumCulled !== true) o.boundingSphere = null;
  }
}
