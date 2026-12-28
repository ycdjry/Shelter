// Lamps that light what stands round them. Real lights cost every material of the place once more for each lamp; here all
// of them are drawn, from straight above, into one small picture that travels with the line, and every material looks up
// once what falls on it (look.js). Sixty lamps cost the same as one. They throw no shadows and fade with the height: for
// many small warm lights in a dark place, not for the sun.
//
//   const l = W.lamp(x, z, { colour: 0xffa65c, reach: 5, k: 1 });     dark at first; on: true for one that burns already
//   W.onTap(8, () => l.light());                                      goes on, in 0.6 s
//
// A level without a lamp pays nothing: the look-up is not even in its shaders. A place without one skips the drawing.
import * as THREE from 'three';
import { held, tween, ease, canvasTex, clamp, smooth } from 'models/core.js';
import { LAMPLIGHT } from './look.js';

const N = 256, WIDE = 100;           // the picture's size, and how many metres it covers
export class Lamps {
  constructor(W) {
    this.W = W; this.L = []; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, -1, 1); this.dark = new THREE.Color(0); this.was = new THREE.Color(); this.c = new THREE.Color(); this.M = new THREE.Matrix4();
    this.rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, depthBuffer: false }); LAMPLIGHT.uLkLampT.value = this.rt.texture; LAMPLIGHT.on = true;
  }
  add(x, z, { colour = 0xffa65c, reach = 5, k = 1, on = false } = {}) {
    const st = held({ k: on ? 1 : 0 }), l = { x, z, reach, k, st, colour: new THREE.Color(colour), place: this.W.places.indexOf(this.W.cur), light: (d = 0.6) => tween(d, q => { st.k = Math.max(st.k, ease.out(q)); }) }; this.L.push(l); return l;
  }
  // Once, when the whole level stands (world.js build), so that rewind.js knows it. It was made at the first picture before: a
  // fall took it away from here, yet it went on shining in its scene, all the lamps of the level at once, each as wide as the
  // picture, and from then on every place with a lamp in it was one white glare
  make() {
    const spot = canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 8; i++) { const t = i / 8; q.addColorStop(t, `rgba(255,255,255,${((1 - t * t) ** 2 / (1 + 3 * t * t)).toFixed(3)})`); } g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: spot, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }), this.L.length); this.mesh.count = 0; this.mesh.frustumCulled = false; this.scene.add(this.mesh);
  }
  // before each picture: the lamps near the line, each a soft round spot (its fall-off is a lamp's, not a ball's)
  draw(r, head, beat) {
    const { mesh, c, M } = this, cell = WIDE / N, x = Math.round((head.x + 20) / cell) * cell, z = Math.round((head.z + 20) / cell) * cell, O = LAMPLIGHT.uLkLampO.value; let i = 0;       // (moved in whole dots, or the light crawls)
    const here = this.W.fronts.map(F => smooth(clamp((beat - F.q.from + 0.5) / 1.4)));                    // (a place's lamps come and go with it)
    for (const l of this.L) { const k = l.k * l.st.k * (l.place > 0 ? here[l.place - 1] : 1) * (l.place < here.length ? 1 - here[l.place] : 1), far = WIDE / 2 + l.reach; if (k < 0.01 || Math.abs(l.x - x) > far || Math.abs(l.z - z) > far) continue; const s = l.reach / WIDE; mesh.setMatrixAt(i, M.makeScale(s, s, 1).setPosition((l.x - x) / WIDE, (l.z - z) / WIDE, 0)); mesh.setColorAt(i++, c.copy(l.colour).multiplyScalar(k)); }
    O.set(x, z, WIDE, i ? 1 : 0); mesh.count = i; if (!i) return; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    const t = r.getRenderTarget(), a = r.getClearAlpha(); r.getClearColor(this.was); r.setClearColor(this.dark, 1); r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.cam); r.setRenderTarget(t); r.setClearColor(this.was, a);
  }
}
