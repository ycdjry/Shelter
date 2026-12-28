#!/usr/bin/env node
// Everything a machine can check, in one go; one line for each check. Keep the last run's file: it is the evidence.
//   node gate.cjs --url URL --out shots/gate/ [--chart chart.json] [--src game/] [--adapter a.js] [--only holes,solid] [--at 2 (checks at the same time)]
// It ends with 0 only when nothing is wrong. What it can't tell: whether the level is beautiful.
const { flags, ensureDir } = require('./common.cjs'), { spawn } = require('child_process'), fs = require('fs'), path = require('path'), here = (f) => path.join(__dirname, f);
const f = flags(process.argv.slice(2), { at: '2' }); if (!f.url || !f.out) { console.error('usage: node gate.cjs --url URL --out dir/ [--chart chart.json] [--src game/] [--adapter a.js] [--only holes,solid] [--at 2]'); process.exit(2); }
const dir = path.join(f.out, '/'); ensureDir(dir + 'x'); const base = ['--url', f.url, ...(f.adapter ? ['--adapter', f.adapter] : [])];
// name, arguments, and what makes it wrong besides the exit code
const ALL = [
  ['playthrough', ['playthrough.cjs', ...base]],
  ['hand', ['hand.cjs', ...base, '--fall', '20']],
  ['fair', ['fair.cjs', ...base]],
  ['same', ['same.cjs', ...base]],
  ['way', ['way.cjs', ...base]],
  ['holes', ['holes.cjs', ...base, '--out', dir + 'holes_']],
  ['holes, portrait', ['holes.cjs', ...base, '--out', dir + 'holes_', '--portrait']],
  ['solid', ['solid.cjs', ...base], 'look'], ['line first', ['glance.cjs', ...base, '--out', dir + 'glance_'], 'look'],
  ['flicker', ['fight.cjs', ...base, '--out', dir + 'flicker_'], 'look'], ['through', ['pierce.cjs', ...base, '--out', dir + 'through_'], 'look'],
  ['taps', ['tapcheck.cjs', ...base], 'look'], ['layout', ['layout.cjs', ...base, '--out', dir + 'layout.json'], 'look'], ['weight', ['weigh.cjs', ...base]], ['weight, portrait', ['weigh.cjs', ...base, '--portrait']],
];
const list = ALL.filter(([n]) => !f.only || f.only.split(',').some(k => n.startsWith(k))); if (f.chart) list.unshift(['chart', [f.chart], 'look']); if (f.src) list.unshift(['scripts', ['syntax.cjs', '--src', f.src]]);
const run = ([name, args, look]) => new Promise(done => { const t = Date.now(), py = name === 'chart', p = spawn(py ? 'python3' : 'node', py ? [here('chartcheck.py'), ...args] : [here(args[0]), ...args.slice(1)]); let out = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); const kill = setTimeout(() => { out += '\nstopped after 15 minutes'; p.kill(); }, 9e5);
  p.on('close', code => { clearTimeout(kill); fs.writeFileSync(`${dir}${name.replace(/\W+/g, '_')}.txt`, out); const last = out.trim().split('\n').pop().slice(0, 170), state = code && !(['solid', 'flicker'].includes(name) && code === 1) ? 'WRONG' : look ? 'READ ' : 'ok   '; console.log(`${state} ${name.padEnd(16)} ${String(Math.round((Date.now() - t) / 1000)).padStart(4)} s  ${last}`); done({ name, state: state.trim(), last }); }); });
(async () => { const q = [...list], got = []; await Promise.all(Array.from({ length: +f.at }, async () => { while (q.length) got.push(await run(q.shift())); }));
  fs.writeFileSync(dir + 'gate.json', JSON.stringify({ when: new Date().toISOString(), url: f.url, got }, null, 1)); const bad = got.filter(g => g.state === 'WRONG'); console.log(`${got.length} checks, ${bad.length} wrong${bad.length ? ': ' + bad.map(b => b.name).join(', ') : ''}; READ = go through what it lists, in ${dir}*.txt`); process.exit(bad.length ? 1 : 0); })();
