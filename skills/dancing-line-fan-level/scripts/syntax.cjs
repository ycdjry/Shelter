#!/usr/bin/env node
// Can every script be read at all? A bracket too many, a mark left by a merge, a file that is fetched and not there: the page stays black, and minutes go by before anyone sees why.
// Two seconds, no browser. Before every commit and after every merge:
//   node syntax.cjs --src game/ [--skip vendor,node_modules]
const { flags } = require('./common.cjs'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const f = flags(process.argv.slice(2), { skip: 'vendor,node_modules' }); if (!f.src) { console.error('usage: node syntax.cjs --src game/ [--skip vendor,node_modules]'); process.exit(2); }
const skip = new Set(f.skip.split(',')), all = [], said = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (!skip.has(e.name) && e.name[0] !== '.') walk(p); } else if (/\.(m?js|cjs|json|html|css|md|py|glsl)$/.test(e.name)) all.push(p); } })(path.resolve(f.src));
for (const p of all) { fs.readFileSync(p, 'utf8').split('\n').forEach((l, i) => { if (/^(<{7} |>{7} |\|{7} |={7}$)/.test(l)) said.push(`${p}:${i + 1}  a mark left by a merge`); });
  if (p.endsWith('.json')) try { JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { said.push(`${p}  ${e.message}`); }
  if (/\.m?js$/.test(p)) for (const m of fs.readFileSync(p, 'utf8').matchAll(/^\s*(?:import|export)\b[^'"\n;]*?\bfrom\s*['"](\.[^'"]+)['"]/gm)) if (!fs.existsSync(path.join(path.dirname(p), m[1]))) said.push(`${p}  fetches ${m[1]}, which is not there`); }
// (one process parses the whole list; it runs nothing)
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'syntax-')), run = path.join(dir, 'run.mjs'), js = all.filter(p => /\.m?js$/.test(p));
fs.writeFileSync(path.join(dir, 'list.json'), JSON.stringify(js)); fs.writeFileSync(run, `import vm from 'node:vm'; import fs from 'node:fs'; for (const f of JSON.parse(fs.readFileSync(${JSON.stringify(path.join(dir, 'list.json'))}))) try { new vm.SourceTextModule(fs.readFileSync(f, 'utf8'), { identifier: f }); } catch (e) { const at = String(e.stack).split('\\n')[0]; console.log((at.startsWith(f) ? at : f) + '  ' + e.message); }`);
const r = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', run], { encoding: 'utf8' }); fs.rmSync(dir, { recursive: true }); said.push(...(r.stdout + r.stderr).trim().split('\n').filter(Boolean));
console.log(said.length ? said.join('\n') + `\n${said.length} things wrong` : `${js.length} scripts, all can be read`); process.exit(said.length ? 1 : 0);
