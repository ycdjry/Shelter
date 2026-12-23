#!/usr/bin/env node
// What a still does not tell: places where you look into the hollow back of something, or straight through the world.
//   magenta   the BACK of a one-sided surface is in sight: a hollow hill, a wall with no thickness, a face turned the wrong way
//   green     nothing at all is there. Closed in on all sides = a hole through the world (counted as a fault);
//             open to the sky = the ground ends there (only listed: a sea of clouds is fine, a floor in the void is not)
// Both are drawn over the real shaders (wind, rising ground, clipping still work), at every beat asked for.
//
//   node holes.cjs --url URL --out shots/holes_ [--beats 0-68:1] [--portrait] [--adapter a.js]
//   options: --least 0.05 (percent of the picture, for the largest patch in one piece)  --sky 8 (degrees under the horizon still taken for far haze)
//   A thing may say so itself:  object.userData.open = 'why'   a surface that is meant to be seen from behind or not at all
//                               object.userData.sky = true     belongs to the sky (not a thing that closes the world)
// Leaves, cloth, paper with side: DoubleSide are left alone; the big ones are listed, for DoubleSide can also hide a hole.
const { flags, beatList, size, launch, openGame, advance, fromBar, ensureDir } = require('./common.cjs'); const fs = require('fs');
const inPage = () => {
  const V = window.__review, { THREE, scene, camera, renderer } = V, draw = renderer.__own || renderer.render.bind(renderer), seen = new WeakSet(), INK = '\nif(!gl_FrontFacing) gl_FragColor=vec4(1.,0.,1.,1.); else gl_FragColor=vec4(vec3(.25+.5*fract(dot(gl_FragColor.rgb,vec3(.3,.6,.1)))),1.);}';
  const mark = (m, two) => { if (seen.has(m)) return; seen.add(m); const back = !two, end = (s) => { const i = s.lastIndexOf('}'); return s.slice(0, i) + (back ? INK : '}'); };
    const was = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => ''; m.onBeforeCompile = function (s, r) { was.call(this, s, r); s.fragmentShader = end(s.fragmentShader); }; m.customProgramCacheKey = () => key() + '|holes' + back; if (back) m.side = THREE.DoubleSide; m.needsUpdate = true; };
  const skip = (o) => { for (let q = o; q; q = q.parent) if (q.userData.open || q.userData.sky) return true; return false; }, big = new Map();
  const name = (o) => { for (let q = o; q; q = q.parent) if (q.name || (q.userData && q.userData.id)) return q.name || q.userData.id; return o.geometry ? o.geometry.type : o.type; };
  window.__holes = ({ sky }) => {
    const w = innerWidth, h = innerHeight, rt = window.__holesRT || (window.__holesRT = new THREE.WebGLRenderTarget(w, h)), off = [], ink = [], ign = new Set(V.ignore || []);
    scene.traverse(o => { if (!o.isMesh && !o.isPoints && !o.isSprite && !o.isLine) return; let up = false; for (let q = o; q; q = q.parent) if (ign.has(q)) up = true; const L = [].concat(o.material), solid = L.every(m => m.blending !== THREE.AdditiveBlending && (m.depthWrite || m.opacity >= 1));
      if (up || o.userData.sky || !o.isMesh || (!solid && !L.some(m => m.transparent && m.opacity > 0.2 && m.blending === THREE.NormalBlending))) { off.push([o, o.visible]); o.visible = false; return; }
      if (skip(o)) return; const two = L.some(m => m.side === THREE.DoubleSide && !seen.has(m)); if (!solid) return; if (two) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius > 3 && !o.isInstancedMesh && !L[0].alphaTest) big.set(name(o), +(g.boundingSphere.radius).toFixed(1)); return; }
      for (const m of L) if (m.side === THREE.FrontSide || seen.has(m)) { mark(m); } ink.push(o); });
    const bg = scene.background, cc = new THREE.Color(), ca = renderer.getClearAlpha(), fog = scene.fog, auto = renderer.shadowMap.autoUpdate; renderer.getClearColor(cc); scene.background = null; renderer.setClearColor(0x00ff00, 1); renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rt); renderer.clear(); draw(scene, camera); const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(null);
    scene.background = bg; renderer.setClearColor(cc, ca); renderer.shadowMap.autoUpdate = auto; for (const [o, v] of off) o.visible = v;
    // green counts only where the eye looks down
    const inv = camera.projectionMatrixInverse, M = camera.matrixWorld, d = new THREE.Vector3(), low = Math.sin(-sky * Math.PI / 180), hit = { back: [] }; let back = 0, none = 0; const kind = new Uint8Array(w * h), under = new Uint8Array(w * h), low0 = (j) => under[j];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, r = px[i], g = px[i + 1], b = px[i + 2]; if (r > 240 && g < 20 && b > 240) { back++; kind[y * w + x] = 1; if (back % 97 === 1) hit.back.push([x, y]); } else if (g > 240 && r < 20 && b < 20) { d.set((x + .5) / w * 2 - 1, (y + .5) / h * 2 - 1, .5).applyMatrix4(inv).transformDirection(M); if (d.y < low) { none++; under[y * w + x] = 1; kind[y * w + x] = 2; } else { kind[y * w + x] = 3; px[i] = 90; px[i + 1] = 110; px[i + 2] = 140; } } }
    // the largest patch in one piece: slivers along edges are not a hole
    const most = [0, 0, 0, 0], green = (k) => k > 1, st = new Int32Array(w * h); for (let i = 0; i < kind.length; i++) { const K = kind[i]; if (!K) continue; let n = 0, t = 0, air = K === 3; st[t++] = i; kind[i] = 0; while (t) { const j = st[--t], x = j % w; if (K === 1 || low0(j)) n++; for (const q of [x ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w]) if (q >= 0 && q < kind.length && (kind[q] === K || (green(K) && green(kind[q])))) { if (kind[q] === 3) air = true; kind[q] = 0; st[t++] = q; } } const C = K === 1 ? 1 : air ? 3 : 2; most[C] = Math.max(most[C], n); }
    let cut = 0, asked = 0; const ball = new THREE.Sphere(), who = {}; const ray = new THREE.Raycaster(); for (const [x, y] of hit.back.filter((_, i, L) => i % Math.ceil(L.length / 24) === 0)) { ray.setFromCamera(new THREE.Vector2((x + .5) / w * 2 - 1, (y + .5) / h * 2 - 1), camera); const q = ray.intersectObjects(ink.filter(o => o.visible), false)[0]; asked++; if (q) { const g = q.object.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); ball.copy(g.boundingSphere).applyMatrix4(q.object.matrixWorld); if ([].concat(q.object.material).some(m => (m.clippingPlanes || []).some(P => Math.abs(P.distanceToPoint(q.object.isInstancedMesh ? q.point : ball.center)) < Math.max(1.5, ball.radius)))) cut++; } const n = q ? name(q.object) : '?'; who[n] = (who[n] || 0) + 1; }
    const c = document.createElement('canvas'); c.width = w; c.height = h; const k = c.getContext('2d'), im = k.createImageData(w, h); for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; k.putImageData(im, 0, 0);
    return { back: +(most[1] / w / h * 100).toFixed(3), none: +(most[2] / w / h * 100).toFixed(3), edge: +(most[3] / w / h * 100).toFixed(2), all: +((back + none) / w / h * 100).toFixed(3), who: Object.entries(who).sort((a, b) => b[1] - a[1]).slice(0, 4).map(e => e[0]), url: c.toDataURL('image/jpeg', .85), big: [...big], cut: cut > asked * 0.4 };
  };
};
(async () => {
  const f = flags(process.argv.slice(2), { least: '0.05', sky: '8', size: '640x360', bpb: '4' }); if (!f.url || !f.out) { console.error('usage: node holes.cjs --url URL --out prefix [--beats 0-68:1] [--portrait] [--adapter a.js]'); process.exit(2); }
  ensureDir(f.out); const browser = await launch(), vp = f.portrait ? size('292x633') : size(f.size), first = f.beats ? beatList(f.beats).sort((a, b) => a - b) : null;
  const { page, errors } = await openGame(browser, f.url, { mute: true, auto: true, debug: true, fixed: true, from: fromBar(first ? first[0] : 0, +f.bpb), at: first ? first[0] : 0 }, { viewport: vp, adapter: f.adapter, clock: true });
  const beats = first || await page.evaluate(() => { const V = window.__review, L = []; for (let b = Math.ceil(V.start || 0); b <= (V.end || V.taps[V.taps.length - 1]); b++) L.push(b); return L; });
  await page.evaluate(inPage); let bad = 0, big = []; const seam = []; const rows = [];
  for (const b of beats) {
    await page.evaluate(b => window.__review.hold && window.__review.hold(b), b); await advance(page, b); await page.evaluate(() => window.__clock.step(1, true));
    const m = await page.evaluate((o) => window.__holes(o), { sky: +f.sky }); big = m.big; if (m.cut && m.back > +f.least) { seam.push(b); m.back = 0; } const wrong = m.back > +f.least || m.none > +f.least; rows.push({ beat: b, back: m.back, none: m.none, edge: m.edge, all: m.all, who: m.who });
    if (wrong) { bad++; const file = `${f.out}${b}${f.portrait ? '_p' : ''}.jpg`; fs.writeFileSync(file, Buffer.from(m.url.split(',')[1], 'base64')); console.log(`beat ${b}: ${m.back > +f.least ? `hollow back in sight ${m.back} % (${m.who.join(', ')})` : ''}${m.back > +f.least && m.none > +f.least ? '; ' : ''}${m.none > +f.least ? `a hole through the world ${m.none} %` : ''}  ${file}`); }
  }
  if (seam.length) console.log(`cut open by a change of place, for a moment: beats ${seam.join(', ')}; look whether it shows`);
  const ends = rows.filter(r => r.edge > 1); if (ends.length) console.log(`the ground ends and only sky or haze is under the horizon, is that meant? beats ${ends.map(r => `${r.beat} (${r.edge} %)`).join(', ')}`);
  await browser.close(); fs.writeFileSync(`${f.out}holes${f.portrait ? '_p' : ''}.json`, JSON.stringify(rows)); if (big.length) console.log('large two-sided things, look at these by eye: ' + big.map(e => `${e[0]} (${e[1]} m)`).join(', ')); if (errors.length) console.log('errors: ' + [...new Set(errors)].slice(0, 4).join(' | '));
  console.log(`${beats.length} beats, ${bad} with a hole`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
