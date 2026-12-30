// Talks to Ollama on this Mac.
export const BASE = 'http://127.0.0.1:11434';
export async function call(path, body, signal) {
  const r = await fetch(BASE + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), signal: signal ?? AbortSignal.timeout(5000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Ollama answered ${r.status}`);
  return j;
}
export async function models() {
  const { models = [] } = await call('/api/tags');
  return models.map(m => ({ name: m.name, size: m.size, params: m.details?.parameter_size || '', quant: m.details?.quantization_level || '', can: m.capabilities || ['completion'] })).sort((a, b) => b.size - a.size);
}
// Streams one chat answer. onDelta gets { text } or { thinking } pieces.
export async function chat(body, { signal, limit = 240000, onDelta = () => {} } = {}) {
  const timer = AbortSignal.timeout(limit), t0 = performance.now();
  const out = { text: '', thinking: '', tools: [], first: null };
  const r = await fetch(BASE + '/api/chat', { method: 'POST', body: JSON.stringify({ ...body, stream: true }), signal: signal ? AbortSignal.any([signal, timer]) : timer });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `Ollama answered ${r.status}`);
  const dec = new TextDecoder();
  let buf = '';
  const line = l => {
    if (!l.trim()) return;
    const j = JSON.parse(l);
    if (j.error) throw new Error(j.error);
    const m = j.message || {};
    if (out.first === null && (m.content || m.thinking || m.tool_calls)) out.first = performance.now() - t0;
    if (m.thinking) { out.thinking += m.thinking; onDelta({ thinking: m.thinking }); }
    if (m.content) { out.text += m.content; onDelta({ text: m.content }); }
    for (const t of m.tool_calls || []) out.tools.push({ name: t.function?.name, args: t.function?.arguments || {} });
    if (j.done) Object.assign(out, { reason: j.done_reason, load: (j.load_duration || 0) / 1e9, inTokens: j.prompt_eval_count || 0, inCached: j.prompt_eval_cached_count || 0, inTime: (j.prompt_eval_duration || 0) / 1e9, tokens: j.eval_count || 0, outTime: (j.eval_duration || 0) / 1e9 });
  };
  for await (const part of r.body) { buf += dec.decode(part, { stream: true }); const ls = buf.split('\n'); buf = ls.pop(); ls.forEach(line); }
  line(buf);
  out.ms = performance.now() - t0;
  out.rate = out.outTime && out.tokens > 1 ? out.tokens / out.outTime : null;
  return out;
}
