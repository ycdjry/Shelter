// Warm-up before play. A program that is built, or a shape that is sent to the graphics card, the first time it is
// drawn is a freeze in the middle of play, and they come in bursts, at every change of scene. renderer.compile alone
// does not help: it builds each material without the clipping planes a change of scene gives it, and three.js then
// builds it again. So compileAll asks for every program the way it will be used, all at once (the driver builds them
// side by side), and the warmer draws one thing of each kind once. What the opening shows comes first in both.
import * as THREE from 'three';
import { breathe } from './waits.js';

const OF = new WeakMap(), of = (d) => OF.get(d) || d;      // (a strip -> the field it was cut from)
// everything the picture is made of, one of each kind: the same shape in the same material needs doing only once
function kinds(scene, culler) {
  const seen = new Set(), all = [];
  scene.traverse(o => {
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return;
    for (const d of (culler && culler.drawn(o)) || [o]) {          // (a field cut into strips is drawn by its strips: cull.js)
      if (d !== o) OF.set(d, o); const k = `${d.geometry.id}|${[].concat(d.material).map(m => m.id).join()}|${d.isInstancedMesh ? (d.instanceColor ? 2 : 1) : 0}|${d.castShadow}|${d.customDepthMaterial ? d.customDepthMaterial.id : ''}|${d.isInstancedMesh ? d.id : ''}`;
      if (!seen.has(k)) { seen.add(k); all.push(d); }
    }
  });
  return all;
}

// is every program of this thing there? (asked without waiting for it)
const ripe = (prop, m) => { const P = prop.has(m) ? prop.get(m).programs : null; if (P) for (const p of P.values()) if (!p.isReady()) return false; return true; };

// build every program, with the number of clipping planes it is going to be drawn with. first(o): the beat a thing is first seen at; up to `near` it
// belongs to the opening and is asked for before the rest. stop(): from then on nothing is waited for any more
export async function compileAll(renderer, scene, cam, culler, onStep, first, near, stop) {
  const by = new Map(), one = new Set(), when = new Map(kinds(scene, culler).map(o => [o, first(of(o))]));
  for (const o of [...when.keys()].sort((a, b) => when.get(a) - when.get(b))) for (const m of [].concat(o.material)) {
    const n = m.clippingPlanes && (!m.isShaderMaterial || m.clipping) ? m.clippingPlanes.length : 0, k = m.id + '|' + (o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : 0), g = (when.get(o) <= near ? 0 : 100) + n;
    if (one.has(k)) continue; one.add(k);
    if (!by.has(g)) by.set(g, []); by.get(g).push(o);
  }
  const none = new THREE.Scene(), was = renderer.clippingPlanes, rt = new THREE.WebGLRenderTarget(4, 4), prev = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt);
  for (const g of [...by.keys()].sort((a, b) => a - b)) {
    // (three.js counts a program's planes from the last picture drawn: draw an empty one with that many)
    const list = by.get(g); renderer.clippingPlanes = Array.from({ length: g % 100 }, () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6));
    for (let i = 0; i < list.length; i += 6) {          // (a few at a time: the loading bar moves in between)
      renderer.setRenderTarget(rt); renderer.render(none, cam); renderer.compile({ traverse: f => list.slice(i, i + 6).forEach(f), traverseVisible() {} }, cam, scene); await breathe();
    }
  }
  renderer.clippingPlanes = was; renderer.render(none, cam); renderer.setRenderTarget(prev); renderer.shadowMap.autoUpdate = auto; rt.dispose();
  if (!renderer.extensions.get('KHR_parallel_shader_compile')) return;
  for (const P = renderer.info.programs.slice(); ;) { const left = P.filter(p => !p.isReady()).length; onStep(1 - left / Math.max(1, P.length)); if (!left || stop()) return; await new Promise(r => setTimeout(r, 30)); }
}

// Once the opening picture stands nobody waits for a program: a thing whose program is not there yet is left out of the picture for that moment. (Three.js
// would else hold up the whole picture until it is translated, on a slow card for seconds.) Switched off as soon as all are there
export class Unready {
  constructor(renderer, scene) {
    const direct = renderer.renderBufferDirect, prop = renderer.properties, fine = new WeakSet(), me = this; this.on = false; this.missed = 0;
    const is = (m) => { if (!fine.has(m)) { if (!ripe(prop, m)) return false; fine.add(m); } return true; };
    renderer.renderBufferDirect = function (cam, s, g, m, o, group) { if (me.on && (!s || s === scene) && !(is(m) && [].concat(o.material).every(is))) { me.missed++; return; } return direct.call(this, cam, s, g, m, o, group); };      // (s = null: a shadow, not without the thing that throws it)
  }
}

// every kind of thing is really drawn once, a few a frame, into a tiny target of the same kind the game draws
// into, hidden things included; what was hidden is hidden again at once. After it no program is left to build.
// (one thing for each program is enough, the one with the least to send; the shapes and pictures of all the others go to
// the card a little at a time, the near ones first: stream.js)
function samples(renderer, scene, culler, first) {
  const by = new Map(), prop = renderer.properties, planes = (m) => m.clippingPlanes ? m.clippingPlanes.length : 0;
  for (const o of kinds(scene, culler)) {
    const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0) + (o.isInstancedMesh ? o.count * 16 : 0);
    let k = `${o.type}|${o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : 0}|${o.castShadow}|${Object.keys(g.attributes).sort()}|${o.customDepthMaterial ? o.customDepthMaterial.id : ''}`;
    for (const m of [].concat(o.material)) { const P = prop.get(m).programs; k += `|${P ? [...P.values()].map(p => p.id).join() : m.id}|${m.side}|${m.alphaTest > 0}|${!!m.map}|${!!m.alphaMap}|${planes(m)}|${m.transparent}|${m.blending}|${m.depthWrite}`; }
    const was = by.get(k), b = Math.min(first(of(o)), was ? was[2] : Infinity); by.set(k, !was || n < was[1] ? [o, n, b] : [was[0], was[1], b]);
  }
  return [...by.values()].sort((a, b) => a[2] - b[2]).map(e => e[0]);
}
// left(): how many are still to be done; step(n): does up to n of those whose programs are there, and says how many it did
export function warmer(renderer, scene, culler, first) {
  const L = 31, lights = [], root = culler.root, prop = renderer.properties; let all = samples(renderer, scene, culler, first); scene.traverse(o => { if (o.isLight) lights.push(o); });
  const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4 }), cam = new THREE.PerspectiveCamera(50, 1, 0.1, 5000); cam.layers.set(L); cam.position.set(0, 50, 0); cam.lookAt(0, 0, 0);
  const step = (per) => {
    const part = []; for (const o of all) if (part.length < per && [].concat(o.material, o.customDepthMaterial || []).every(m => ripe(prop, m))) part.push(o); if (!part.length) return 0;
    const kids = root.children, saved = [], seen = new Set(), tops = new Set(), prev = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate; all = all.filter(o => !part.includes(o));
    for (const o of lights) { o.layers.enable(L); if (o.parent === root) tops.add(o); }
    for (const o of part) { o.layers.enable(L); if (!o.parent) tops.add(o);
      for (let q = o; q; q = q.parent) { if (q.parent === root) tops.add(q); if (seen.has(q)) break; seen.add(q); saved.push([q, q.visible, q.frustumCulled]); q.visible = true; q.frustumCulled = false; } }
    root.children = [...tops];                        // (only what is being drawn is walked over)
    try { renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(rt); renderer.render(scene, cam); } catch (e) { console.warn('warm-up step failed', e); }
    renderer.setRenderTarget(prev); renderer.shadowMap.autoUpdate = auto; renderer.shadowMap.needsUpdate = true; root.children = kids;
    for (const [q, v, f] of saved) { q.visible = v; q.frustumCulled = f; } for (const o of [...part, ...lights]) o.layers.disable(L);
    if (!all.length) rt.dispose(); return part.length;
  };
  return { step, left: () => all.length };
}
