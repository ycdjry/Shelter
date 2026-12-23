// The line's own body: a square bar in one clean colour, its top lit and its sides a little deeper, so it reads as a
// solid thing and not a strip of paper. No glow, no trail, no pulse, no rounded head: the plainest line is the one that
// can be read on every ground and under every light.
import * as THREE from 'three';
import { LINE_W, MPB, START } from './path.js';

// how much of the sun the line takes: 1, or less in a place whose sun is very strong because it only comes in by windows (places.js, sun.line)
export const LINESUN = { value: 1 };

const BOX = new THREE.BoxGeometry(1, 1, 1);
// the same bar without the face at its start, for a piece that goes on from another. A hidden end face inside the piece
// before it shows through as a thin dark seam at every corner; pieces that meet edge to edge have none.
const open = (way) => { const g = new THREE.BoxGeometry(1, 1, 1), ix = [...g.index.array]; ix.splice(way === 'x' ? 6 : 30, 6); g.setIndex(ix); g.clearGroups(); return g; };   // (its faces come as +x -x +y -y +z -z)
const OPENX = open('x'), OPENZ = open('z');

// The colour: a number; or, where the line stands for more than one person (level.js who): { a, b, swaps: [beats] }. At each
// of those beats it turns into the other colour within half a beat. How far along the way a spot lies is x + z (the way only
// ever goes toward +x and +z), so each spot knows its own beat, and what is drawn keeps the colour it had.
// other: the line that is always the one this is not
export const GHOST = { value: 1 };                          // how much of the other line is there: 0 a breath, 1 all of it
export function lineMat(who, other = false, side = 0.32) {
  const two = typeof who === 'object', swaps = two && who.swaps && who.swaps.length ? who.swaps : [1e9], N = swaps.length, c1 = new THREE.Color(two ? (other ? who.b : who.a) : who), c2 = new THREE.Color(two ? (other ? who.a : who.b) : who);
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.36, roughness: 0.4, transparent: other });
  m.userData.own = true;                                  // (look.js leaves it alone: the line keeps its colour in every place)
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying float vLnY, vLnB;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vec4 lnW = modelMatrix * vec4(position, 1.0); vLnB = (lnW.x + lnW.z) / ${MPB.toFixed(4)} + ${START.toFixed(4)}; vLnY = normalize(mat3(modelMatrix) * objectNormal).y;`);
    Object.assign(sh.uniforms, { uLnSun: LINESUN, uLnA: { value: c1 }, uLnC: { value: c2 }, uLnS: { value: swaps }, uLnG: GHOST });
    sh.fragmentShader = `varying float vLnY, vLnB; uniform float uLnSun, uLnG; uniform vec3 uLnA, uLnC; uniform float uLnS[${N}];\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float lnK = 0.0; for (int i = 0; i < ${N}; i++) { float f = smoothstep(uLnS[i] - 0.05, uLnS[i] + 0.45, vLnB); lnK = mix(lnK, 1.0 - lnK, f); }
      vec3 lnC = mix(uLnA, uLnC, lnK); diffuseColor.rgb = lnC; ${other ? 'diffuseColor.a = mix(0.3, 1.0, uLnG);' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float tl = smoothstep(0.3, 0.8, vLnY); totalEmissiveRadiance *= lnC * mix(${side.toFixed(2)}, 1.0, tl); diffuseColor.rgb *= mix(vec3(0.84, 0.7, 0.8), vec3(1.0), tl);`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.directDiffuse *= uLnSun; reflectedLight.directSpecular *= uLnSun;');
  };
  m.customProgramCacheKey = () => 'line' + side + other + N; return m;
}
export const piece = (m) => { const o = new THREE.Mesh(BOX, m); o.castShadow = true; return o; };
// one straight piece from (ax, az) to (bx, bz), its underside at y; on: it goes on from a piece that fills the corner already
export function place(m, ax, az, bx, bz, y, on = false) {
  const dx = bx - ax, dz = bz - az, k = dx >= dz ? 'x' : 'z', L = Math.max(dx, dz);
  m.scale.set(LINE_W, LINE_W, LINE_W); m.scale[k] = L + LINE_W; m.position.set((ax + bx) / 2, y + LINE_W / 2, (az + bz) / 2); m.geometry = BOX;
  if (on && L > 0) { const cut = LINE_W - 0.002; m.geometry = k === 'x' ? OPENX : OPENZ; m.scale[k] -= cut; m.position[k] += cut / 2; }
}
