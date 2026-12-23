#!/usr/bin/env node
// Where everything stands, as a file; what is wrong with it: something solid on the way, a crown's mark or a percent sign
// that hangs in the air, is half buried or lies under the line, a thing that stands out over an edge; and what moved between two such files. A random run that is asked for one number
// more shifts everything placed after it: compare before and after any change to a place.
//   node layout.cjs --url URL --out now.json [--with before.json] [--by 0.05 (metres)]
const fs = require('fs'); const { flags, launch, openGame } = require('./common.cjs');
(async () => {
  const f = flags(process.argv.slice(2), { by: '0.05' }); if (!f.url || !f.out) { console.error('usage: node layout.cjs --url URL --out now.json [--with before.json]'); process.exit(2); }
  const browser = await launch(), { page } = await openGame(browser, f.url, { mute: true, fixed: true }, { viewport: { width: 320, height: 180 }, adapter: f.adapter, clock: true });
  const now = await page.evaluate(() => { const V = window.__review, r = (x) => Math.round(x * 100) / 100, root = V.world ? V.world.root : V.scene; return { blocked: V.world && V.world.blocked ? V.world.blocked() : [], things: root.children.filter(o => !o.isLight).map(o => { let id = o.name || (o.userData && o.userData.id) || (o.children[0] && (o.children[0].name || o.children[0].userData.id)) || o.type; const p = o.position; return [id, r(p.x), r(p.y), r(p.z), r(o.rotation.y), r(o.scale.x)]; }) }; });
  const wrong = await page.evaluate(() => {
    const V = window.__review, W = V.world, out = []; if (!W || !W.flats) return out; const { THREE } = V, D = new THREE.Vector3(0, -1, 0), ray = new THREE.Raycaster(); W.root.updateMatrixWorld(true);
    const solid = (m) => [].concat(m.material).every(t => t.depthWrite && t.blending !== THREE.AdditiveBlending), ground = (m) => [].concat(m.material).some(t => t.defines && 'LOOK_GROUND' in t.defines) || (m.geometry.boundingSphere || (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere)).radius > 12;
    const of = W.places.map((_, i) => { const L = []; for (const o of W.root.children) if (o.userData.place === i) o.traverse(m => { if (m.isMesh && solid(m) && !(m.isInstancedMesh && m.count > 200)) L.push(m); }); return L; }), floor = of.map(L => L.filter(ground)), at = (b) => { let i = 0; while (i < W.places.length - 1 && W.places[i + 1].from <= b) i++; return i; };
    const down = (L, x, y, z) => { ray.set(new THREE.Vector3(x, y, z), D); ray.far = 60; return ray.intersectObjects(L, false); }, name = (o) => { for (let q = o; q; q = q.parent) if (q.name) return q.name; return 'something'; }, most = (n, L, words, k = 0.08) => { if (n > L.length * k) return `${words} (${Math.round(n / L.length * 100)} % of it)`; };
    for (const f of W.flats()) {
      const k = at(f.beat); let air = 0, under = 0, line = 0, by = ''; const drops = []; for (const [x, z] of f.pts) { if (W.gap(x, z) < 0.02) line++; const h = down(of[k], x, f.y + 1.2, z), up = h.find(q => q.point.y > f.y + 0.03), low = h.find(q => q.point.y <= f.y + 0.03); if (up) { under++; by = name(up.object); } else if (!low || f.y - low.point.y > 0.2) air++; else drops.push(f.y - low.point.y); }
      const L = [most(air, f.pts, 'hangs in the air'), most(under, f.pts, `is buried or covered by ${by}`), most(drops.filter(d => d > Math.min(...drops) + 0.04).length, f.pts, 'spills over the edge of what it lies on', 0.03), most(line, f.pts, 'lies under the line')].filter(Boolean); if (L.length) out.push(`${f.what} near beat ${Math.round(f.beat)}: ${L.join(', ')}`);
    }
    for (const t of W.taken || []) { if (t.low > 0.5) continue; const L = floor[W.places.indexOf(t.place)], y = t.o.position.y; let n = 0; for (const [u, v] of [[0, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) { const x = t.x + t.c * u * t.hw + t.s * v * t.hd, z = t.z - t.s * u * t.hw + t.c * v * t.hd, h = down(L, x, y + 3, z)[0]; if (!h || y - h.point.y > 0.6) n++; } if (n > 1) out.push(`${t.o.name || 'a thing'} at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}: stands out over an edge or in the air`); }
    return out;
  });
  await browser.close(); fs.writeFileSync(f.out, JSON.stringify(now)); console.log(`${now.things.length} things; standing in the way: ${now.blocked.length ? JSON.stringify(now.blocked.slice(0, 12)) : 'none'}`); for (const w of wrong) console.log(w); if (!wrong.length) console.log('marks, signs and things: all on the ground');
  if (f.with) { const old = JSON.parse(fs.readFileSync(f.with, 'utf8')).things, by = {}; for (const t of old) (by[t[0]] || (by[t[0]] = [])).push(t); let moved = 0, fresh = 0;
    for (const t of now.things) { const L = by[t[0]] || []; let bi = -1, bd = 1e9; L.forEach((o, i) => { const d = Math.hypot(o[1] - t[1], o[2] - t[2], o[3] - t[3]); if (d < bd) { bd = d; bi = i; } }); if (bi < 0) { fresh++; console.log('new  ', ...t); continue; } L.splice(bi, 1); if (bd > +f.by) { moved++; console.log('moved', bd.toFixed(2), ...t); } }
    const gone = Object.values(by).flat(); gone.forEach(t => console.log('gone ', ...t)); console.log(`${moved} moved, ${fresh} new, ${gone.length} gone`); }
})().catch(e => { console.error(e); process.exit(1); });
