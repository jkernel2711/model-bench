// Gives the exam to each model in turn, and measures speed and memory.
import { QUESTIONS, GROUPS, SEARCH, diary } from './questions.js';
import { mark, expected } from './check.js';
import { pictures } from './pictures.js';
import * as ollama from './ollama.js';
export const CTX = 8192;
const NEEDS = { vision: 'vision', tools: 'tools' };

export function newRun({ contenders, groups, length }, all, mine) {
  const pool = [...QUESTIONS, ...mine].filter(q => groups.includes(q.group) && (length !== 'quick' || q.quick || q.group === 'mine'));
  const list = contenders.map(({ model, think }) => {
    const m = all.find(x => x.name === model);
    if (!m) throw new Error(`${model} is not installed`);
    const embed = m.can.includes('embedding') && !m.can.includes('completion');
    return { model, think: !!think && m.can.includes('thinking'), canThink: m.can.includes('thinking'), embed, size: m.size, can: m.can, state: 'waiting', cells: {}, speed: null };
  });
  const unique = list.filter((c, i) => list.findIndex(d => d.model === c.model && d.think === c.think) === i);
  if (!unique.length) throw new Error('Choose at least one model');
  if (!pool.length && unique.some(c => !c.embed)) throw new Error('Choose at least one subject that has questions');
  return {
    id: new Date().toISOString().replace(/\D/g, '').slice(0, 17), started: Date.now(), finished: null, state: 'running', length,
    questions: pool.map(q => ({ id: q.id, group: q.group, title: q.title, prompt: q.prompt, system: q.system, picture: q.picture, tools: q.tools?.map(t => t.function.name), expected: expected(q.check) })), contenders: unique,
  };
}
async function speedTest(c, signal, say) {
  say('Loading the model');
  await ollama.call('/api/generate', { model: c.model, keep_alive: 0 }, signal).catch(() => {});
  const base = { model: c.model, ...(c.canThink ? { think: false } : {}), keep_alive: '10m' };
  const options = { num_ctx: CTX, temperature: 0, seed: 7 };
  const cold = await ollama.chat({ ...base, options: { ...options, num_predict: 1 }, messages: [{ role: 'user', content: 'Hi' }] }, { signal });
  const ps = await ollama.call('/api/ps').catch(() => ({ models: [] }));
  say('Measuring reading speed');
  // A changing first line stops Ollama from reusing an earlier read of the same text.
  const read = await ollama.chat({ ...base, options: { ...options, num_predict: 1 }, messages: [{ role: 'user', content: `Note ${Date.now()}\n${diary().slice(0, 9000)}\nReply OK.` }] }, { signal });
  say('Measuring writing speed');
  const write = await ollama.chat({ ...base, options: { ...options, num_predict: 300 }, messages: [{ role: 'user', content: 'Write a long, detailed story about a lighthouse keeper who repairs clocks.' }] }, { signal });
  return { load: cold.load, first: write.first / 1000, read: read.inTime ? (read.inTokens - read.inCached) / read.inTime : null, write: write.rate, memory: ps.models?.find(m => m.name === c.model)?.size ?? null };
}
async function searchTest(c, signal, say) {
  say('Matching questions to passages');
  await ollama.call('/api/embed', { model: c.model, input: 'warm up' }, signal);
  const t0 = performance.now(), nomic = c.model.includes('nomic');
  const embed = async (texts, kind) => (await ollama.call('/api/embed', { model: c.model, input: texts.map(t => nomic ? `search_${kind}: ${t}` : t) }, signal)).embeddings;
  const docs = await embed(SEARCH.passages, 'document'), qs = await embed(SEARCH.queries.map(q => q[0]), 'query');
  const ms = performance.now() - t0;
  const cos = (a, b) => { let d = 0, x = 0, y = 0; a.forEach((v, i) => { d += v * b[i]; x += v * v; y += b[i] * b[i]; }); return d / Math.sqrt(x * y); };
  const rows = SEARCH.queries.map(([q, want], i) => { const s = docs.map(d => cos(qs[i], d)), got = s.indexOf(Math.max(...s)); return { q, want: SEARCH.passages[want], got: SEARCH.passages[got], ok: got === want }; });
  return { rows, right: rows.filter(r => r.ok).length, ms, texts: docs.length + qs.length, size: docs[0].length };
}
export async function sit(run, mine, { signal, save, tell }) {
  const byId = Object.fromEntries([...QUESTIONS, ...mine].map(q => [q.id, q]));
  try {
    for (const [n, c] of run.contenders.entries()) {
      c.state = 'running';
      const say = step => { run.now = { contender: n, step }; tell('step', { id: run.id, now: run.now }); };
      try {
        if (c.embed) c.search = await searchTest(c, signal, say);
        else {
          c.speed = await speedTest(c, signal, say);
          tell('run', run); save();
          for (const { id, title, group } of run.questions) {
            const q = byId[id], need = NEEDS[group] || (q.picture ? 'vision' : null);
            if (need && !c.can.includes(need)) { c.cells[id] = { skip: true, why: `This model cannot ${need === 'vision' ? 'see pictures' : 'use tools'}` }; continue; }
            run.now = { contender: n, qid: id, step: title }; tell('step', { id: run.id, now: run.now });
            let cell;
            try {
              let last = 0, live = '';
              const a = await ollama.chat({
                model: c.model, keep_alive: '10m', ...(c.canThink ? { think: c.think } : {}), ...(q.tools ? { tools: q.tools } : {}),
                options: { num_ctx: CTX, temperature: 0, seed: 7, num_predict: c.think ? 4000 : 1500 },
                messages: [...(q.system ? [{ role: 'system', content: q.system }] : []), { role: 'user', content: q.prompt, ...(q.picture ? { images: [pictures[q.picture]()] } : {}) }],
              }, { signal, onDelta: d => { live = (live + (d.text ?? d.thinking)).slice(-400); if (Date.now() - last > 120) { last = Date.now(); tell('live', { id: run.id, text: live }); } } });
              const m = await mark(q.check, a);
              const cut = a.reason === 'length';
              cell = { ok: m.ok, why: cut && m.ok === false ? 'Ran out of room before finishing' : m.why, text: a.text, thinking: a.thinking.slice(0, 20000), tools: a.tools, ms: a.ms, tokens: a.tokens };
            } catch (e) {
              if (signal.aborted) throw e;
              cell = { ok: false, why: e.name === 'TimeoutError' ? 'Took longer than 4 minutes' : e.message, text: '', tools: [] };
            }
            c.cells[id] = cell; save(); tell('cell', { id: run.id, contender: n, qid: id, cell });
          }
        }
        c.state = 'done';
      } catch (e) { if (signal.aborted) { c.state = 'stopped'; throw e; } c.state = 'failed'; c.error = e.message; }
      save(); tell('run', run);
    }
    run.state = 'done';
  } catch { run.state = 'stopped'; for (const c of run.contenders) if (c.state === 'waiting') c.state = 'stopped'; }
  run.finished = Date.now(); delete run.now; save(); tell('run', run);
}
export { GROUPS };
