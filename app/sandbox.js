// Runs code written by a model: no network, no writing, no reading your files, no other programs, 5 seconds at most.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const NODE = fs.realpathSync(process.execPath);
const q = JSON.stringify;
const PROFILE = `(version 1)(allow default)(deny network*)(deny file-write*)(deny file-read* (subpath "/Users") (subpath "/Volumes") (subpath "/private/tmp") (subpath "/private/var/folders"))(allow file-read-metadata)(allow file-read* (literal ${q(NODE)}))(deny process-exec*)(allow process-exec (literal ${q(NODE)}))(deny appleevent-send)`;
const HARNESS = `
const { code, fn, cases, tag } = JSON.parse(process.argv[1]);
const same = require('node:util').isDeepStrictEqual, say = o => process.stdout.write(tag + JSON.stringify(o) + '\\n');
console.log = console.info = console.warn = console.error = () => {};
let f;
try { f = new Function(code + '\\n;return typeof ' + fn + ' === "function" ? ' + fn + ' : null')(); } catch (e) { say({ fatal: String(e) }); }
if (f === null) say({ fatal: 'There is no function called ' + fn });
if (f) for (const [args, want] of cases) {
  try { const got = f(...structuredClone(args)); const g = typeof got === 'number' && typeof want === 'number' ? Math.abs(got - want) < 1e-9 : same(got === undefined ? undefined : JSON.parse(JSON.stringify(got)), want); say({ ok: g, args, want, got }); }
  catch (e) { say({ ok: false, args, want, error: String(e) }); }
}`;
export function runCode({ code, fn, cases }, ms = 5000) {
  const tag = '@' + Math.random().toString(36).slice(2) + ':';
  return new Promise(resolve => {
    const p = spawn('/usr/bin/sandbox-exec', ['-p', PROFILE, NODE, '--permission', '--max-old-space-size=256', '-e', HARNESS, JSON.stringify({ code, fn, cases, tag })], { cwd: '/', env: {}, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '', late = false;
    const t = setTimeout(() => { late = true; p.kill('SIGKILL'); }, ms);
    p.stdout.on('data', d => { if (out.length < 200000) out += d; });
    p.stderr.on('data', d => { if (err.length < 4000) err += d; });
    p.on('error', e => { clearTimeout(t); resolve({ ok: false, why: String(e) }); });
    p.on('close', () => {
      clearTimeout(t);
      const rows = out.split('\n').filter(l => l.startsWith(tag)).map(l => JSON.parse(l.slice(tag.length)));
      const fatal = rows.find(r => r.fatal), bad = rows.find(r => r.ok === false), good = rows.filter(r => r.ok).length;
      if (fatal) return resolve({ ok: false, why: fatal.fatal });
      if (bad) return resolve({ ok: false, why: `${good} of ${cases.length} checks passed. ${fn}(${bad.args.map(a => JSON.stringify(a)).join(', ')}) should give ${JSON.stringify(bad.want)}, but it ${bad.error ? 'failed: ' + bad.error : 'gave ' + JSON.stringify(bad.got)}` });
      if (late) return resolve({ ok: false, why: `The code did not finish within ${ms / 1000} seconds` });
      if (good < cases.length) return resolve({ ok: false, why: `The code stopped early. ${err.trim().split('\n').find(l => /error/i.test(l)) || ''}`.trim() });
      resolve({ ok: true, why: `All ${good} checks passed` });
    });
  });
}
