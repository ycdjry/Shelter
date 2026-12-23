#!/usr/bin/env node
// Pictures of single models, on a plain floor in plain light: from the front, from the camera's own height, and close.
// Judge a model here before it goes into a place; a level hides what is wrong with it only until the line runs past.
//   node lab.cjs --url http://localhost:8765/skills/dancing-line-fan-level/assets/ --ids armchair,floor-lamp --out shots/lab
//   node lab.cjs --url ... --all --out shots/lab          every model of models/index.js, one picture each
//   options: --tap 0.35 (seconds after a tap)  --seeds 1,2,3 (the same model from other seeds)  --night
// --url is the folder that holds models/ and starter/vendor/.
const { flags, launch, ensureDir } = require('./common.cjs'); const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const HTML = `<!DOCTYPE html><script type="importmap">{"imports":{"three":"./starter/vendor/three.module.min.js","models/":"./models/"}}</script><style>body{margin:0}</style><script type="module">
import * as THREE from 'three'; import { CATALOG } from 'models/index.js'; import * as core from 'models/core.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; document.body.append(r.domElement);
window.__ids = CATALOG.map(c => c.id);
window.__lab = ({ id, seed, tap, night }) => {
  const e = CATALOG.find(c => c.id === id); if (!e) return { error: 'no such model: ' + id }; const o = e.make({ seed }), s = new THREE.Scene(); s.background = new THREE.Color(night ? 0x2a2440 : 0xd9d4cd); s.fog = null; s.add(o); o.updateMatrixWorld(true);
  if (tap && o.userData.react) o.userData.react('tap', 1); for (let t = 0; t < (tap || 0.5); t += 1 / 60) { core.tick(1 / 60); if (o.userData.update) o.userData.update(1 / 60, t); }
  const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), R = Math.max(0.6, z.length() / 2); let tris = 0; o.traverse(m => { if (m.isMesh) { tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); m.castShadow = m.receiveShadow = true; } });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: night ? 0x4a3d5c : 0xc9beb2, roughness: 1 })); f.receiveShadow = true; s.add(f);
  const k = new THREE.DirectionalLight(night ? 0x9aa6ff : 0xfff0d8, night ? 0.8 : 3); k.position.set(c.x - R * 1.6, R * 3.4, c.z + R * 1.8); k.target.position.copy(c); k.castShadow = true; k.shadow.mapSize.setScalar(2048); const q = k.shadow.camera; q.left = q.bottom = -R * 1.6; q.right = q.top = R * 1.6; q.far = R * 12; k.shadow.normalBias = 0.02; s.add(k, k.target, new THREE.HemisphereLight(0xc8d4ff, 0x8a7466, night ? 0.5 : 1.1));
  const W = innerWidth, H = innerHeight; r.setScissorTest(true); r.clear();
  [[0, 12, 2.5], [38, 42, 2.6], [-32, 20, 1.5]].forEach(([yaw, pit, far], i) => { const cam = new THREE.PerspectiveCamera(32, W / 3 / H, 0.05, 1000), y = yaw * Math.PI / 180, p = pit * Math.PI / 180, D = R * far * 1.35; cam.position.set(c.x + Math.sin(y) * Math.cos(p) * D, c.y + Math.sin(p) * D, c.z + Math.cos(y) * Math.cos(p) * D); cam.lookAt(c); r.setViewport(i * W / 3, 0, W / 3, H); r.setScissor(i * W / 3, 0, W / 3, H); r.render(s, cam); });
  const g = (v) => v.map(x => +x.toFixed(2)); return { id, size: g([z.x, z.y, z.z]), foot: +b.min.y.toFixed(3), triangles: Math.round(tris), says: e.tris, reacts: !!o.userData.react, off: g([c.x, c.z]) };
}; window.__labReady = true;
</script>`;
(async () => {
  const f = flags(process.argv.slice(2), { seeds: '1' }); if (!f.url || !f.out || !(f.ids || f.all)) { console.error('usage: node lab.cjs --url ASSETS_URL (--ids a,b | --all) --out prefix'); process.exit(2); }
  ensureDir(f.out); const browser = await launch(), page = await browser.newPage({ viewport: { width: 1260, height: 420 } }), errors = [], url = f.url.replace(/\/?$/, '/'); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await page.route('**/__lab.html', r => r.fulfill({ contentType: 'text/html', body: HTML })); await page.goto(url + '__lab.html'); await page.waitForFunction(() => window.__labReady, null, { timeout: 60000 }).catch(() => {});
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); } const ids = f.all ? await page.evaluate(() => window.__ids) : f.ids.split(','), files = [];
  for (const id of ids) for (const seed of f.seeds.split(',').map(Number)) { const m = await page.evaluate((o) => window.__lab(o), { id, seed, tap: +f.tap || 0, night: !!f.night }); console.log(JSON.stringify(m), errors.splice(0).join(' | ')); if (m.error) continue; const file = `${f.out}_${id}${f.seeds.includes(',') ? '_' + seed : ''}.jpg`; await page.screenshot({ path: file, type: 'jpeg', quality: 88 }); files.push(file); }
  await browser.close(); if (files.length > 1) console.log(execFileSync('python3', [path.join(__dirname, 'sheet.py'), f.out + '.jpg', ...files, '--cols', files.length > 8 ? '2' : '1', '--width', '1260'], { encoding: 'utf8' }).trim());
})().catch(e => { console.error(e); process.exit(1); });
