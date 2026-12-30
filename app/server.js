// Model Bench: a small web server for this Mac only. No packages needed.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { QUESTIONS, GROUPS } from './questions.js';
import { expected } from './check.js';
import { pictures } from './pictures.js';
import { newRun, sit, CTX } from './exam.js';
import * as ollama from './ollama.js';
const HERE = import.meta.dirname, DATA = process.env.BENCH_DATA || path.join(HERE, '..', 'data'), PORT = Number(process.env.PORT || 7660);
const RUNS = path.join(DATA, 'runs'), TRASH = path.join(DATA, 'trash');
for (const d of [RUNS, TRASH]) fs.mkdirSync(d, { recursive: true, mode: 0o700 });
const write = (f, v) => { fs.writeFileSync(f + '.tmp', JSON.stringify(v), { mode: 0o600 }); fs.renameSync(f + '.tmp', f); };
const read = (f, other) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return other; throw e; } };
const MINE = path.join(DATA, 'questions.json'), VOTES = path.join(DATA, 'votes.json');
let mine = read(MINE, []), votes = read(VOTES, []);
const runFile = id => { if (!/^\d{17}$/.test(id)) throw new Error('No such exam'); return path.join(RUNS, id + '.json'); };
const loadRun = id => { if (live?.run.id === id) return live.run; const r = read(runFile(id)); if (!r) throw new Error('No such exam'); return r; };
let live = null, duel = null;
for (const f of fs.readdirSync(RUNS)) if (/^\d{17}\.json$/.test(f)) { const r = read(path.join(RUNS, f)); if (r.state === 'running') { r.state = 'stopped'; r.finished ??= r.started; delete r.now; for (const c of r.contenders) if (c.state !== 'done' && c.state !== 'failed') c.state = 'stopped'; write(path.join(RUNS, f), r); } }

const listeners = new Set();
const tell = (type, data) => { const s = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`; for (const r of listeners) r.write(s); };
const summary = r => ({ id: r.id, started: r.started, state: r.state, length: r.length, models: r.contenders.map(c => c.model + (c.think ? ' (thinking)' : '')) });
const runs = () => fs.readdirSync(RUNS).filter(f => /^\d{17}\.json$/.test(f)).sort().reverse().map(f => summary(read(path.join(RUNS, f))));
const previews = new Map();
const TYPES = ['contains', 'exact', 'number', 'word', 'pattern', 'json', 'code', 'manual'];

function cleanQuestion(b) {
  const s = (v, max) => String(v ?? '').trim().slice(0, max);
  const q = { id: /^u-[\w-]+$/.test(b.id) ? b.id : 'u-' + randomUUID().slice(0, 8), group: 'mine', title: s(b.title, 80), prompt: s(b.prompt, 20000), system: s(b.system, 5000) || undefined };
  const type = b.check?.type, raw = s(b.check?.value, 20000);
  if (!q.title) throw new Error('Give the question a short name');
  if (!q.prompt) throw new Error('Write the question');
  if (!TYPES.includes(type)) throw new Error('Choose how to mark it');
  if (!raw && type !== 'manual') throw new Error('Write the right answer');
  let c = { type, value: raw };
  if (type === 'number') { c.value = Number(raw.replace(/,/g, '')); if (!Number.isFinite(c.value)) throw new Error('The right answer must be a number'); }
  if (type === 'pattern') try { new RegExp(raw); } catch { throw new Error('That pattern is not a valid regular expression'); }
  if (type === 'json') try { c.value = JSON.parse(raw); } catch { throw new Error('The right answer is not valid JSON'); }
  if (type === 'code') {
    const fn = s(b.check.fn, 60);
    if (!/^[A-Za-z_$][\w$]*$/.test(fn)) throw new Error('Write the name of the function');
    const cases = raw.split('\n').filter(l => l.trim()).map(l => { const i = l.lastIndexOf('=>'); try { if (i < 0) throw 0; return [JSON.parse(`[${l.slice(0, i)}]`), JSON.parse(l.slice(i + 2))]; } catch { throw new Error(`Cannot read this check: ${l.slice(0, 80)}`); } });
    c = { type, fn, cases };
  }
  return { ...q, check: c };
}
const busy = () => { if (live) throw new Error('An exam is running. Stop it or wait for it to finish.'); if (duel) throw new Error('A comparison is running. Stop it or wait for it to finish.'); };
const post = {
  async run(b) {
    busy();
    const run = newRun({ contenders: b.contenders ?? [], groups: b.groups ?? [], length: b.length === 'quick' ? 'quick' : 'full' }, await ollama.models(), mine);
    busy();
    const stop = new AbortController(), file = runFile(run.id);
    live = { run, stop }; write(file, run);
    sit(run, mine, { signal: stop.signal, tell, save: () => write(file, run) }).catch(e => console.error(e)).finally(() => { live = null; tell('idle', {}); });
    return { id: run.id };
  },
  stop() { live?.stop.abort(); return {}; },
  mark(b) {
    const run = loadRun(b.run), cell = run.contenders[b.contender]?.cells[b.qid];
    if (!cell || cell.skip) throw new Error('There is no answer to mark');
    cell.ok = !!b.ok; cell.byYou = true; write(runFile(b.run), run); return { cell };
  },
  trash(b) {
    if (live?.run.id === b.run) throw new Error('Stop the exam first');
    fs.renameSync(runFile(b.run), path.join(TRASH, b.run + '.json')); return {};
  },
  question(b) { const q = cleanQuestion(b), i = mine.findIndex(x => x.id === q.id); if (i < 0) mine.push(q); else mine[i] = q; write(MINE, mine); return { id: q.id }; },
  unquestion(b) { const q = mine.find(x => x.id === b.id); if (q) { write(path.join(TRASH, q.id + '-' + Date.now() + '.json'), q); mine = mine.filter(x => x !== q); write(MINE, mine); } return {}; },
  vote(b) {
    const names = (b.models ?? []).map(String).slice(0, 4);
    if (names.length < 2 || !(b.winner === null || names.includes(b.winner))) throw new Error('That vote is not valid');
    votes.push({ at: Date.now(), prompt: String(b.prompt ?? '').slice(0, 500), models: names, winner: b.winner, blind: !!b.blind }); write(VOTES, votes); return { votes };
  },
  preview(b) { const id = randomUUID(); previews.set(id, String(b.html ?? '').slice(0, 2e6)); if (previews.size > 20) previews.delete(previews.keys().next().value); return { id }; },
};
async function compare(b, req, res) {
  busy();
  const all = await ollama.models(), names = [...new Set(b.models ?? [])].slice(0, 4), prompt = String(b.prompt ?? '').trim();
  if (!prompt) throw new Error('Write a prompt first');
  const list = names.map(n => all.find(m => m.name === n && m.can.includes('completion')));
  if (!list.length || list.includes(undefined)) throw new Error('Choose at least one model');
  busy();
  const stop = duel = new AbortController();
  res.on('close', () => stop.abort());
  res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' });
  const say = o => { if (!res.destroyed) res.write(JSON.stringify(o) + '\n'); };
  try {
    for (const [i, m] of list.entries()) {
      if (stop.signal.aborted) break;
      say({ i, start: true });
      try {
        const think = m.can.includes('thinking') ? { think: !!b.think } : {};
        const a = await ollama.chat({ model: m.name, ...think, keep_alive: '10m', options: { num_ctx: CTX, num_predict: 7000, temperature: 0.7 }, messages: [...(b.system?.trim() ? [{ role: 'system', content: String(b.system) }] : []), { role: 'user', content: prompt }] }, { signal: stop.signal, limit: 600000, onDelta: d => say({ i, ...d }) });
        say({ i, done: true, rate: a.rate, tokens: a.tokens, seconds: a.inTime + a.outTime, cut: a.reason === 'length' });
      } catch (e) { say({ i, done: true, error: stop.signal.aborted ? 'Stopped' : e.name === 'TimeoutError' ? 'Took longer than 10 minutes' : e.message }); }
    }
  } finally { duel = null; res.end(); }
}
const STATIC = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'], '/icon.svg': ['icon.svg', 'image/svg+xml'] };
const HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);
const server = http.createServer(async (req, res) => {
  const json = (code, o) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
  try {
    // Only this Mac's own pages may talk to the server; other websites are refused.
    if (!HOSTS.has(req.headers.host)) return json(403, { error: 'Not allowed' });
    const { pathname } = new URL(req.url, 'http://x');
    res.setHeader('x-content-type-options', 'nosniff');
    if (req.method === 'POST') {
      if (req.headers.origin !== `http://${req.headers.host}` || !req.headers['content-type']?.startsWith('application/json')) return json(403, { error: 'Not allowed' });
      let body = '';
      req.setEncoding('utf8');
      for await (const d of req) { body += d; if (body.length > 3e6) return json(413, { error: 'Too long' }); }
      const b = JSON.parse(body || '{}'), name = pathname.replace('/api/', '');
      if (name === 'compare') return await compare(b, req, res);
      if (!Object.hasOwn(post, name)) return json(404, { error: 'Not found' });
      return json(200, await post[name](b));
    }
    if (req.method !== 'GET') return json(405, { error: 'Not allowed' });
    if (STATIC[pathname]) {
      const [f, type] = STATIC[pathname];
      res.writeHead(200, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-cache', 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'" });
      return res.end(fs.readFileSync(path.join(HERE, 'web', f)));
    }
    if (pathname === '/api/state') {
      const o = await Promise.all([ollama.call('/api/version'), ollama.models()]).then(([v, m]) => ({ ok: true, version: v.version, models: m }), () => ({ ok: false, models: [] }));
      return json(200, { ollama: o, groups: GROUPS, runs: runs(), live: live?.run.id ?? null, votes, mine, questions: QUESTIONS.map(q => ({ id: q.id, group: q.group, title: q.title, quick: !!q.quick, prompt: q.prompt, system: q.system, picture: q.picture, expected: expected(q.check) })) });
    }
    if (pathname.startsWith('/api/run/')) return json(200, loadRun(pathname.slice(9)));
    if (pathname === '/api/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      listeners.add(res); res.on('close', () => listeners.delete(res));
      return res.write(live ? `event: run\ndata: ${JSON.stringify(live.run)}\n\n` : 'event: idle\ndata: {}\n\n');
    }
    if (pathname.startsWith('/picture/') && Object.hasOwn(pictures, pathname.slice(9))) { res.writeHead(200, { 'content-type': 'image/png' }); return res.end(Buffer.from(pictures[pathname.slice(9)](), 'base64')); }
    if (pathname.startsWith('/preview/') && previews.has(pathname.slice(9))) {
      // A page written by a model runs in its own locked box: scripts allowed, no network, no access to this site.
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:" });
      return res.end(previews.get(pathname.slice(9)));
    }
    json(404, { error: 'Not found' });
  } catch (e) { if (!res.headersSent) json(400, { error: /fetch failed/.test(e.message) ? 'Ollama is not answering. Is it running?' : e.message }); else res.end(); }
});
const open = () => { if (process.env.OPEN_BROWSER) spawn('open', [`http://127.0.0.1:${PORT}`]); };
server.on('error', e => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.log(`\n  Port ${PORT} is already in use. Model Bench is probably running in another window.\n`); open(); process.exitCode = 1;
});
server.listen(PORT, '127.0.0.1', () => { console.log(`\n  Model Bench is ready: http://127.0.0.1:${PORT}\n  Keep this window open. Press Control-C to stop.\n`); open(); });
