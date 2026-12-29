// Warm-up before play. A program that is built, or a shape that is sent to the graphics card, the first time it is
// drawn is a freeze in the middle of play, and they come in bursts, at every change of scene. renderer.compile alone
// does not help: it builds each material without the clipping planes a change of scene gives it, and three.js then
// builds it again. So compileAll asks for every program the way it will be used, all at once (the driver builds them
// side by side), and warmUp draws one thing of each kind once.
import * as THREE from 'three';

// everything the picture is made of, one of each kind: the same shape in the same material needs doing only once
function kinds(scene, culler) {
  const seen = new Set(), all = [];
  scene.traverse(o => {
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return;
    for (const d of (culler && culler.drawn(o)) || [o]) {          // (a field cut into strips is drawn by its strips: cull.js)
      const k = `${d.geometry.id}|${[].concat(d.material).map(m => m.id).join()}|${d.isInstancedMesh ? (d.instanceColor ? 2 : 1) : 0}|${d.castShadow}|${d.customDepthMaterial ? d.customDepthMaterial.id : ''}|${d.isInstancedMesh ? d.id : ''}`;
      if (!seen.has(k)) { seen.add(k); all.push(d); }
    }
  });
  return all;
}

// build every program, with the number of clipping planes it is going to be drawn with
export async function compileAll(renderer, scene, cam, culler = null, onStep = null) {
  const by = new Map(), all = kinds(scene, culler), one = new Set();
  for (const o of all) for (const m of [].concat(o.material)) {
    const n = m.clippingPlanes && (!m.isShaderMaterial || m.clipping) ? m.clippingPlanes.length : 0, k = m.id + '|' + (o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : 0);
    if (one.has(k)) continue; one.add(k);
    if (!by.has(n)) by.set(n, []); by.get(n).push(o);
  }
  const none = new THREE.Scene(), was = renderer.clippingPlanes, rt = new THREE.WebGLRenderTarget(4, 4), prev = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt);
  for (const [n, list] of by) {
    // (three.js counts a program's planes from the last picture drawn: draw an empty one with that many)
    renderer.clippingPlanes = Array.from({ length: n }, () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6));
    for (let i = 0; i < list.length; i += 6) {          // (a few at a time: the loading bar moves in between)
      renderer.setRenderTarget(rt); renderer.render(none, cam); renderer.compile({ traverse: f => list.slice(i, i + 6).forEach(f), traverseVisible() {} }, cam, scene); await new Promise(r => setTimeout(r, 0));
    }
  }
  renderer.clippingPlanes = was; renderer.render(none, cam); renderer.setRenderTarget(prev); renderer.shadowMap.autoUpdate = auto; rt.dispose();
  return new Promise(done => {
    if (!renderer.extensions.get('KHR_parallel_shader_compile')) return done();
    const t0 = performance.now(), P = renderer.info.programs.slice(), wait = () => {
      const left = P.filter(p => !p.isReady()).length; if (onStep) onStep(1 - left / Math.max(1, P.length));
      if (left && performance.now() - t0 < 60000) setTimeout(wait, 30); else done();
    };
    wait();
  });
}

// every kind of thing is really drawn once, a few a frame, into a tiny target of the same kind the game draws
// into, hidden things included; what was hidden is hidden again at once. After it no program is left to build.
// (one thing for each program is enough, the one with the least to send; the shapes and pictures of all the others go to
// the card a little at a time, the near ones first: stream.js)
function samples(renderer, scene, culler) {
  const by = new Map(), prop = renderer.properties, planes = (m) => m.clippingPlanes ? m.clippingPlanes.length : 0;
  for (const o of kinds(scene, culler)) {
    const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0) + (o.isInstancedMesh ? o.count * 16 : 0);
    let k = `${o.type}|${o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : 0}|${o.castShadow}|${Object.keys(g.attributes).sort()}|${o.customDepthMaterial ? o.customDepthMaterial.id : ''}`;
    for (const m of [].concat(o.material)) { const P = prop.get(m).programs; k += `|${P ? [...P.values()].map(p => p.id).join() : m.id}|${m.side}|${m.alphaTest > 0}|${!!m.map}|${!!m.alphaMap}|${planes(m)}|${m.transparent}|${m.blending}|${m.depthWrite}`; }
    const was = by.get(k); if (!was || n < was[1]) by.set(k, [o, n]);
  }
  return [...by.values()].map(e => e[0]);
}
export function warmUp(renderer, scene, culler = null, per = 12, onStep = null) {   // (onStep(k): how far it is, 0-1, for the loading bar)
  return new Promise((done) => {
    const L = 31, all = samples(renderer, scene, culler), lights = [], root = culler ? culler.root : null;
    scene.traverse(o => { if (o.isLight) lights.push(o); });
    const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4 }), cam = new THREE.PerspectiveCamera(50, 1, 0.1, 5000); cam.layers.set(L); cam.position.set(0, 50, 0); cam.lookAt(0, 0, 0);
    let i = 0;
    const step = () => {
      const kids = root ? root.children : null;
      try {
        const part = all.slice(i, i + per), saved = [], seen = new Set(), tops = new Set();
        for (const o of lights) { o.layers.enable(L); if (o.parent === root) tops.add(o); }
        for (const o of part) { o.layers.enable(L); if (root && !o.parent) tops.add(o);
          for (let q = o; q; q = q.parent) { if (root && q.parent === root) tops.add(q); if (seen.has(q)) break; seen.add(q); saved.push([q, q.visible, q.frustumCulled]); q.visible = true; q.frustumCulled = false; } }
        if (root) root.children = [...tops];                        // (only what is being drawn is walked over)
        const prev = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate;
        renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(prev); renderer.shadowMap.autoUpdate = auto; renderer.shadowMap.needsUpdate = true;
        if (root) root.children = kids;
        for (const [q, v, f] of saved) { q.visible = v; q.frustumCulled = f; }
        for (const o of part) o.layers.disable(L);
        for (const o of lights) o.layers.disable(L);
      } catch (e) { if (root) root.children = kids; console.warn('warm-up step failed', e); }
      i += per; if (onStep) onStep(Math.min(1, i / Math.max(1, all.length)));
      if (i < all.length) requestAnimationFrame(step); else { rt.dispose(); done(); }
    };
    step();
  });
}
