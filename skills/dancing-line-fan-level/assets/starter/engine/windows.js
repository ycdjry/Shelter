// The sun, or the moon, that comes into a room by its windows and nowhere else. Never draw patches of light on the floor:
// they lie flat under everything, and the eye sees at once that no window made them. Here every window of a place is
// drawn, from straight above, the way its light falls along the sun's own slant, into one picture that travels with the
// line; every material looks up once, at the spot its own ray would reach the floor, whether glass is on that ray
// (look.js). So the bars of a window climb over books, chairs and walls as they would, and turn when the sun does.
//
//   W.window(x, z, ry, { width: 4.6, height: 8, sill: 1 });     the window stands at (x, z) and looks into the room along ry
//
// What is out of that light keeps a tenth of the sun, so the shade has a colour. Any number of windows costs one look-up;
// a level without one pays nothing. Walls and windows themselves should throw no shadow (castShadow = false): this is it.
import * as THREE from 'three';
import { canvasTex } from 'models/core.js';
import { WINLIGHT, LOOK } from './look.js';

const N = 1024, WIDE = 84;            // the picture's size, and how many metres it covers
export class Windows {
  constructor(W) {
    this.W = W; this.L = []; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, -1, 1); this.dark = new THREE.Color(0); this.was = new THREE.Color(); this.M = new THREE.Matrix4();
    this.rt = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false }); WINLIGHT.uLkWinT.value = this.rt.texture; WINLIGHT.on = true;
  }
  // cols, rows: its panes; curtain: how much of each side a curtain, drawn aside, takes away
  add(x, z, ry, { width = 4.6, height = 8, sill = 1, cols = 4, rows = 4, curtain = 0.16 } = {}) { this.L.push({ x, z, c: Math.cos(ry), s: Math.sin(ry), w: width, y0: sill, h: height - sill, cols, rows, curtain, place: this.W.places.indexOf(this.W.cur) }); }
  glass({ cols, rows, curtain }) {
    return canvasTex(128, 256, (g, w, h) => { g.filter = 'blur(1.5px)'; const a = w / cols, b = h / rows; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { g.fillStyle = '#fff'; g.fillRect((i + 0.11) * a, (j + 0.09) * b, a * 0.78, b * 0.82); }
      g.filter = 'blur(4px)'; g.fillStyle = 'rgba(0,0,0,.72)'; for (const s of [0, 1]) g.fillRect(s ? w * (1 - curtain) : -9, -9, w * curtain + 9, h + 18); });
  }
  // once, when the whole level stands (world.js build), so that rewind.js knows it (see lamps.js)
  make() { this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.glass(this.L[0]), side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation }), this.L.length); this.mesh.count = 0; this.mesh.frustumCulled = false; this.scene.add(this.mesh); }
  // before each picture. (O: the picture's middle (x, z) and its width; G: how much this holds in the place the line is leaving and in the one it enters)
  draw(r, head, beat) {
    const { mesh, M } = this, e = M.elements, S = LOOK.uLkSunD.value, cell = WIDE / N, x = Math.round((head.x + 14) / cell) * cell, z = Math.round((head.z + 14) / cell) * cell, F = this.W.fronts.findIndex(f => beat < f.q.from + 1.0), at = F < 0 ? this.W.fronts.length : F; let i = 0;
    const has = (p) => this.L.some(l => l.place === p) ? 1 : 0, moving = LOOK.uLkSweep.value.z > 0.5; WINLIGHT.uLkWinG.value.set(has(at), moving ? has(at + 1) : has(at));
    for (const l of this.L) { if (l.place !== at && l.place !== at + 1 || S.x * l.s + S.y * l.c > -0.05) continue;             // (the sun must stand behind it)
      const y = l.y0 + l.h / 2, X = l.x - S.x * y - x, Z = l.z - S.y * y - z; if (Math.abs(X) > WIDE / 2 + 9 || Math.abs(Z) > WIDE / 2 + 9) continue;
      M.identity(); e[0] = l.c * l.w / WIDE; e[1] = -l.s * l.w / WIDE; e[4] = -S.x * l.h / WIDE; e[5] = -S.y * l.h / WIDE; e[12] = X / WIDE; e[13] = Z / WIDE; mesh.setMatrixAt(i++, M); }
    WINLIGHT.uLkWinO.value.set(x, z, WIDE); mesh.count = i; mesh.instanceMatrix.needsUpdate = true;
    const t = r.getRenderTarget(), a = r.getClearAlpha(); r.getClearColor(this.was); r.setClearColor(this.dark, 1); r.setRenderTarget(this.rt); r.clear(); if (i) r.render(this.scene, this.cam); r.setRenderTarget(t); r.setClearColor(this.was, a);
  }
}
