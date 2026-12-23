// The wet street's mirror: what stands on it, drawn once more upside down into a small picture of its own, and the ground's
// shader lays that picture where water stands. Only what is told to be in it (reflects) is drawn, and only while the line
// is in a place that has wet ground. One mirror for the level: every place's ground lies at height 0.
import * as THREE from 'three';
import { held } from 'models/core.js';

const rt = new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, samples: 0 }), vc = new THREE.PerspectiveCamera(), CLEAR = new THREE.Color(0, 0, 0);
export const MIRROR = { mrT: { value: rt.texture }, mrM: { value: new THREE.Matrix4() }, mrK: held({ value: 0 }) };
const sets = new WeakMap(), _p = new THREE.Vector3(), _t = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Matrix4(), _c = new THREE.Color();
// these things are seen in the wet ground from beat a to beat b. One with userData.double is seen nowhere else: a lighter copy
// of something heavy, for the mirror alone (hide it: visible = false)
export function reflects(W, list, a, b) {
  let S = sets.get(W); if (!S) { S = []; sets.set(W, S); W.before((r, cam, scene) => draw(W, S, r, cam, scene)); }
  S.push({ list, a, b });
}
function draw(W, S, r, cam, scene) {
  const b = W.st.beat, on = S.filter(s => b > s.a - 9 && b < s.b + 1.5); MIRROR.mrK.value = on.length ? 1 : 0; if (!on.length) return;
  _p.setFromMatrixPosition(cam.matrixWorld); _r.extractRotation(cam.matrixWorld); _f.set(0, 0, -1).applyMatrix4(_r).add(_p); _t.set(_f.x, -_f.y, _f.z);
  vc.position.set(_p.x, -_p.y, _p.z); vc.up.set(0, 1, 0).applyMatrix4(_r); vc.up.y *= -1; vc.lookAt(_t); vc.updateMatrixWorld(); vc.projectionMatrix.copy(cam.projectionMatrix); vc.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  MIRROR.mrM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
  const root = W.root, all = root.children, need = r.shadowMap.needsUpdate, was = r.getRenderTarget(), bg = scene.background, al = r.getClearAlpha(); r.getClearColor(_c);
  root.children = on.flatMap(s => s.list).filter(o => o.parent && (o.visible || o.userData.double)); for (const o of root.children) if (o.userData.double) o.visible = true; r.shadowMap.needsUpdate = false; scene.background = null; r.setClearColor(CLEAR, 0); r.setRenderTarget(rt); r.clear(); r.render(scene, vc);
  for (const o of root.children) if (o.userData.double) o.visible = false; r.setRenderTarget(was); r.setClearColor(_c, al); scene.background = bg; r.shadowMap.needsUpdate = need; root.children = all;
}
// in a ground's shader: what the water at this point shows, over the sky it would show else
export const MIRROR_GLSL = 'uniform sampler2D mrT; uniform mat4 mrM; uniform float mrK; vec3 mirrored(vec3 w, vec2 rip, vec3 sky) { if (mrK < 0.5) return sky; vec4 q = mrM * vec4(w, 1.0); vec2 uv = q.xy / q.w + rip; vec4 c = texture2D(mrT, uv) * 0.5 + texture2D(mrT, uv + vec2(0.0, 0.004)) * 0.25 + texture2D(mrT, uv - vec2(0.0, 0.004)) * 0.25; return mix(sky, c.rgb / max(c.a, 0.001), clamp(c.a, 0.0, 1.0)); }';
// the light copies: the same places, another model
export const double = (W, o, places) => W.many(o, places, { shadow: false }).map(m => { m.visible = false; m.userData.double = true; return m; });
