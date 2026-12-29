// Injected into the game page by stills.cjs. Reads window.__review (see README.md) and measures the
// current picture: how big the line is, where its head sits, how much of the way ahead can be seen and
// what hides it, and a rough count of the things in view. Returns plain JSON.
// Everything here is a proxy for the eye, not a score: look at the picture too.
window.__reviewMetrics = function (opts = {}) {
  const R = window.__review;
  if (!R) throw new Error('window.__review is missing (see scripts/README.md)');
  const { THREE, scene, camera } = R;
  const LW = R.lineWidth || 0.8;
  const BIG = opts.big || 12;          // a mesh wider than 2*BIG metres is ground, sky, water or a field: not a "thing"
  const THING = opts.thing || 10;      // a group of meshes up to 2*THING metres across counts as one thing (a house, a tree)
  const MINPX = opts.minPx || 16;      // smaller than this on screen (radius, px): not counted
  const FAR = opts.far || 80;          // further than this from the camera: not counted
  const LINK = opts.link || 1.5;       // things with less than this (metres) between them belong to one group
  const W = R.stage ? R.stage.w : innerWidth, H = R.stage ? R.stage.h : innerHeight, short = Math.min(W, H);
  camera.updateMatrixWorld(); scene.updateMatrixWorld();
  const v = new THREE.Vector3();
  const proj = (x, y, z) => { v.set(x, y, z).project(camera); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, inn: Math.abs(v.x) <= 0.97 && Math.abs(v.y) <= 0.97 && v.z < 1 && v.z > -1 }; };

  // what can hide the way: visible, solid-looking meshes that are not the line itself
  const ignored = new Set();
  for (const o of R.ignore || []) if (o) o.traverse(c => ignored.add(c));
  const solid = (m) => m && m.visible !== false && m.blending !== THREE.AdditiveBlending && !(m.transparent && (m.opacity < 0.5 || m.depthWrite === false));
  const meshes = [];
  scene.traverseVisible(o => {
    if (!(o.isMesh) || ignored.has(o)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (!mats.some(solid)) return;
    meshes.push(o);
  });
  const ray = new THREE.Raycaster(), cp = camera.getWorldPosition(new THREE.Vector3());
  const label = (o) => { for (let p = o; p; p = p.parent) if (p.name) return p.name; return o.geometry ? o.geometry.type : o.type; };
  const hides = (x, y, z) => {
    const t = new THREE.Vector3(x, y, z), d = t.clone().sub(cp), L = d.length();
    ray.set(cp, d.normalize()); ray.near = 0.05; ray.far = Math.max(0.1, L - 0.6);
    const hit = ray.intersectObjects(meshes, false)[0];
    return hit ? label(hit.object) : null;
  };

  // the line: its width on screen, measured across the way at the head
  const b = R.beat(), h = R.head();
  const p0 = R.pathAt(b), p1 = R.pathAt(b + 0.1);
  let dx = p1.x - p0.x, dz = p1.z - p0.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
  const hy = (h.y || 0) + LW / 2, hp = proj(h.x, hy, h.z);
  // as you would measure it on a screenshot: the block's outline across its way on screen (top and side faces)
  const fw = proj(h.x + dx, hy, h.z + dz); let ux = fw.x - hp.x, uy = fw.y - hp.y; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  let lo = 1e9, hi = -1e9;
  for (const sx of [-1, 1]) for (const sy of [0, 1]) for (const sz of [-1, 1]) {
    const c = proj(h.x - dz * sx * LW / 2 + dx * sz * LW / 2, (h.y || 0) + sy * LW, h.z + dx * sx * LW / 2 + dz * sz * LW / 2);
    const d = (c.x - hp.x) * -uy + (c.y - hp.y) * ux; lo = Math.min(lo, d); hi = Math.max(hi, d);
  }
  const lw = hi - lo;
  const a1 = proj(h.x - dz * LW / 2, hy, h.z + dx * LW / 2), a2 = proj(h.x + dz * LW / 2, hy, h.z - dx * LW / 2);
  const lwFlat = Math.hypot(a1.x - a2.x, a1.y - a2.y);     // only the block's width across (older measure)

  // the way ahead: how many beats of it are in the picture and not hidden, and what stops the count
  let ahead = 0, why = 'all 8 beats', hidden2 = 0;
  for (let t = 0.25; t <= 8.0001; t += 0.25) {
    const p = R.pathAt(b + t), y = p.y || 0, q = R.pathAt(b + t - 0.25); if (Math.hypot(p.x - q.x, p.z - q.z) < 0.02 * LW) { if (why === 'all 8 beats') { why = 'the line rests'; ahead = 8; } break; }        // (nothing more to see)
    const s = proj(p.x, y + 0.1, p.z);
    const oc = s.inn ? hides(p.x, y + 0.25 + (y > 0.1 ? 0.2 : 0), p.z) : 'off screen';
    if (t <= 2) hidden2 += oc ? 1 : 0;
    if (why === 'all 8 beats') { if (!s.inn) why = 'off screen'; else if (oc) why = 'hidden by ' + oc; else ahead = t; }
  }
  const headHiddenBy = hides(h.x, hy, h.z);

  // a rough census of the things in view (InstancedMesh: each instance is a thing)
  const boxes = new Map(), tmpB = new THREE.Box3(), m4 = new THREE.Matrix4(), things = [];
  const grow = (o, box) => { for (let p = o.parent; p && p !== scene; p = p.parent) { let B = boxes.get(p); if (!B) boxes.set(p, B = new THREE.Box3()); B.union(box); } };
  const candidates = [];
  for (const o of meshes) {
    const g = o.geometry; if (!g) continue;
    if (!g.boundingBox) g.computeBoundingBox();
    if (o.isInstancedMesh) {
      if (o.count > 2000) continue;     // grass, petals: texture, not things
      // a few big copies (trees, rocks) are things each; many copies, or small ones (books on a shelf, a swarm of
      // cubes, a field of flowers), are one thing
      const many = o.count > 200, small = new THREE.Box3(); let nSmall = 0;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld);
        const B = tmpB.copy(g.boundingBox).applyMatrix4(m4), r = B.getSize(v).length() / 2;
        if (r > BIG) continue;
        if (many || r < 1) { small.union(B); nSmall++; } else things.push({ box: B.clone(), key: o.uuid + ':' + i, name: o.name || '', kind: 'instance' });
      }
      if (nSmall && small.getSize(v).length() / 2 <= BIG * 3) things.push({ box: small, key: o.uuid, name: o.name || '', kind: 'instances x' + nSmall });
      continue;
    }
    const B = tmpB.copy(g.boundingBox).applyMatrix4(o.matrixWorld).clone();
    if (B.getSize(v).length() / 2 > BIG) continue;
    boxes.set(o, B); grow(o, B); candidates.push(o);
  }
  const roots = new Map();
  for (const o of candidates) {
    let top = o;
    for (let p = o.parent; p && p !== scene; p = p.parent) { const B = boxes.get(p); if (!B || B.getSize(v).length() / 2 > THING) break; top = p; }
    if (!roots.has(top)) roots.set(top, { box: boxes.get(top), key: top.uuid, name: top.name || '', kind: top.type + (top.geometry ? ':' + top.geometry.type : '') + ':' + top.children.length });
  }
  things.push(...roots.values());
  const fovT = Math.tan((camera.fov || 50) * Math.PI / 360);
  const seen = []; let flat = 0;
  for (const t of things) {
    const sz = t.box.getSize(new THREE.Vector3());
    if (sz.y < 0.25 && sz.y < 0.12 * Math.max(sz.x, sz.z)) { flat++; continue; }   // floor boards, tiles, rugs, light on the floor: ground, not things
    const c = t.box.getCenter(new THREE.Vector3()), r = sz.length() / 2;
    const d = c.distanceTo(cp); if (d > FAR || d < 0.5) continue;
    const s = proj(c.x, c.y, c.z); if (!s.inn) continue;
    if (r / (d * fovT) * H / 2 < MINPX) continue;
    // hidden behind something else (under the floor, behind a wall)? look at its top
    const top = new THREE.Vector3(c.x, t.box.max.y - Math.min(0.05, sz.y * 0.1), c.z), dir = top.clone().sub(cp), L = dir.length();
    ray.set(cp, dir.normalize()); ray.near = 0.05; ray.far = L + 0.05;
    const hit = ray.intersectObjects(meshes, false)[0];
    if (hit && hit.distance < L - 0.1 && !t.box.clone().expandByScalar(0.1).containsPoint(hit.point)) continue;
    seen.push({ c, r, name: t.name, kind: t.kind });
  }
  // groups: things whose centres are within LINK metres (on the ground plane) of each other
  const parent = seen.map((_, i) => i), find = i => parent[i] === i ? i : (parent[i] = find(parent[i]));
  for (let i = 0; i < seen.length; i++) for (let j = i + 1; j < seen.length; j++)
    if (Math.hypot(seen[i].c.x - seen[j].c.x, seen[i].c.z - seen[j].c.z) - (seen[i].r + seen[j].r) * 0.5 < LINK) parent[find(i)] = find(j);
  const groupSizes = {}; seen.forEach((_, i) => { const k = find(i); groupSizes[k] = (groupSizes[k] || 0) + 1; });
  const sizes = Object.values(groupSizes).sort((a, b) => b - a);
  // things hugging the way over the next two beats (within two line widths of it)
  let hug = 0;
  for (const s of seen) {
    let best = 1e9; for (let t = 0; t <= 2.0001; t += 0.1) { const p = R.pathAt(b + t); best = Math.min(best, Math.hypot(p.x - s.c.x, p.z - s.c.z) - s.r * 0.5); }
    if (best < 2 * LW) hug++;
  }
  const spb = R.bpm ? 60 / R.bpm : null;
  return {
    beat: +b.toFixed(2), state: R.state ? R.state() : null,
    lwPct: +(lw / short * 100).toFixed(1), lwFlatPct: +(lwFlat / short * 100).toFixed(1),
    head: [+(hp.x / W).toFixed(2), +(hp.y / H).toFixed(2)],
    ahead, aheadS: spb ? +(ahead * spb).toFixed(2) : null, why,
    hidden2: +(hidden2 / 8).toFixed(2), headHiddenBy,
    ...(opts.list ? { list: seen.map(t => [t.name || t.kind || '?', +t.r.toFixed(2), +t.c.distanceTo(cp).toFixed(1)]) } : {}),
    things: seen.length, flat, groups: sizes.filter(n => n >= 2).length, loose: sizes.filter(n => n === 1).length, biggestGroup: sizes[0] || 0, hug,
  };
};
