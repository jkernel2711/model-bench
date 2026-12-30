// Marks one answer. Returns { ok: true | false | null, why }. null means a person has to mark it.
import { isDeepStrictEqual } from 'node:util';
import { runCode } from './sandbox.js';
const clean = s => s.replace(/\\boxed\{([^}]*)\}/g, '$1').replace(/[*`$]/g, '').trim();
export function finalAnswer(text) {
  const all = [...text.replace(/\*\*|__/g, '').matchAll(/answer\s*[:：]\s*([^\n]+)/gi)];
  return all.length ? clean(all.at(-1)[1]) : null;
}
export function findNumber(text) {
  const last = finalAnswer(text), nums = s => (s.replace(/(\d)[,\u202f\u00a0](?=\d{2,3}(\D|$|,))/g, '$1').match(/-?\d+(\.\d+)?/g) || []).map(Number);
  if (last !== null && nums(last).length) return last.includes('=') ? nums(last).at(-1) : nums(last)[0];
  return nums(text).at(-1) ?? null;
}
export function findJson(text) {
  const tries = [...[...text.matchAll(/```\w*\n([\s\S]*?)```/g)].map(m => m[1]), text];
  for (const t of tries) try { return JSON.parse(t.trim()); } catch {}
}
export function findCode(text, fn) {
  const blocks = [...text.matchAll(/```[\w-]*\n([\s\S]*?)(```|$)/g)].map(m => m[1]);
  const code = blocks.findLast(b => b.includes(fn)) ?? blocks[0] ?? text;
  return code.replace(/^\s*export\s+(default\s+)?(?=(async\s+)?(function|const|let|class))/gm, '').replace(/^\s*(export\s*(default\b|\{)|module\.exports).*$/gm, '');
}
const words = s => s.trim().split(/\s+/).filter(Boolean);
const RULES = {
  fiveWords: t => /^[a-z ]+$/.test(t) && words(t).length === 5,
  threeBullets: t => { const l = t.split('\n').filter(x => x.trim()); return l.length === 3 && l.every(x => x.startsWith('- ') && words(x.slice(2)).length <= 7); },
  noE: t => !/e/i.test(t) && words(t).length >= 8,
  report: t => !/\d/.test(t) && t.split('\n').at(-1).trim() === 'END OF REPORT' && /three hundred/i.test(t),
};
export function expected(c) {
  if (c.expect) return c.expect;
  if (c.type === 'code') return `${c.fn}() passes ${c.cases.length} checks`;
  if (c.type === 'tools') return c.calls.length ? c.calls.map(x => `${x.name}(${Object.values(x.args).join(', ')})`).join(' and ') : `No tool, just the answer: ${c.says}`;
  if (c.type === 'json') return JSON.stringify(c.value);
  if (c.type === 'manual') return c.value || 'You decide';
  return String(c.value);
}
export async function mark(c, { text = '', tools = [] }) {
  text = text.trim();
  const yes = (ok, why = '') => ({ ok, why });
  if (!text && c.type !== 'tools') return yes(false, 'The answer was empty');
  switch (c.type) {
    case 'number': { const n = findNumber(text); return yes(n !== null && Math.abs(n - Number(c.value)) < 1e-6, n === null ? 'No number found' : `Read as ${n}`); }
    case 'word': {
      const a = finalAnswer(text) ?? text.split('\n').filter(l => l.trim()).at(-1);
      return yes(new RegExp(`(^|[^\\p{L}])${String(c.value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'iu').test(a), `Read as "${clean(a).slice(0, 80)}"`);
    }
    case 'exact': { const n = s => { s = clean(String(s)).replace(/^["'“]+|["'”.!]+$/g, '').trim(); return c.strict ? s : s.toLowerCase(); }; return yes(n(text) === n(c.value)); }
    case 'contains': return yes(text.toLowerCase().includes(String(c.value).toLowerCase()));
    case 'pattern': return yes(new RegExp(c.value, 'i').test(finalAnswer(text) ?? text));
    case 'json': { const j = findJson(text); return j === undefined ? yes(false, 'Not valid JSON') : yes(isDeepStrictEqual(j, c.value), isDeepStrictEqual(j, c.value) ? '' : 'Valid JSON, wrong contents'); }
    case 'rule': return yes(RULES[c.name](text));
    case 'code': {
      const code = findCode(text, c.fn);
      if (c.ban && new RegExp(c.ban).test(code)) return yes(false, 'Used something the question did not allow');
      return runCode({ code, fn: c.fn, cases: c.cases });
    }
    case 'tools': {
      if (!c.calls.length) return tools.length ? yes(false, 'Called a tool when none was needed') : yes(text.toLowerCase().includes(c.says.toLowerCase()));
      const norm = (name, args) => name + JSON.stringify(Object.keys(args || {}).sort().map(k => [k, String(args[k]).toLowerCase().replace(/,.*$/, '').trim()]));
      const got = tools.map(t => norm(t.name, t.args)).sort(), want = c.calls.map(t => norm(t.name, t.args)).sort();
      return yes(isDeepStrictEqual(got, want), tools.length ? '' : 'No tool was called');
    }
    default: return yes(null, 'Waiting for your mark');
  }
}
