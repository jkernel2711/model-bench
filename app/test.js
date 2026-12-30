import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { QUESTIONS, GROUPS, diary, orders, walk, amounts } from './questions.js';
import { mark, findNumber } from './check.js';
import { runCode } from './sandbox.js';
import { pictures } from './pictures.js';
const Q = Object.fromEntries(QUESTIONS.map(q => [q.id, q]));
const ok = async (id, text, tools) => (await mark(Q[id].check, { text, tools })).ok;

test('the answer key is right, worked out by brute force', () => {
  const v = id => Q[id].check.value;
  assert.equal(v('m1'), 17 * 23 + 144 / 12);
  assert.equal(Math.round(((13 * 60 + 5) - (9 * 60 + 40)) / 60 * 84), v('m2'));
  assert.ok(Math.abs(v('m3') * 1.2 * .75 - 1080) < 1e-9);
  let n = 0; for (let i = 1; i <= 200; i++) if ((i % 3 === 0) !== (i % 5 === 0)) n++;
  assert.equal(v('m4'), n);
  assert.equal(BigInt(v('m5')), 7n ** 100n % 13n);
  const perms = s => s.length < 2 ? [s] : [...s].flatMap((c, i) => perms(s.slice(0, i) + s.slice(i + 1)).map(p => c + p));
  assert.equal(v('m6'), new Set(perms('BANANA')).size);
  const lines = perms('ABCDE').filter(p => p.indexOf('A') === p.indexOf('C') + 1 && p[0] !== 'B' && p[4] !== 'B' && Math.abs(p.indexOf('E') - p.indexOf('B')) > 1 && p.indexOf('D') < p.indexOf('E') && p[0] !== 'D');
  assert.deepEqual(lines, ['CABDE']);
  const kinds = []; for (const a of [true, false]) for (const b of [true, false]) for (const c of [true, false]) if (a === !b && b === (a === c)) kinds.push(c);
  assert.deepEqual([...new Set(kinds)], [false]);
  assert.equal(v('r6'), [...'refrigerator repairer'].filter(c => c === 'r').length);
  assert.equal(v('h1'), 4837 * 6294);
  let sums = 0; for (let i = 1; i < 1000; i++) if ([...String(i)].reduce((a, c) => a + +c, 0) === 15) sums++;
  assert.equal(v('h2'), sums);
  let at = [0, 0], face = [0, 1]; // the same walk, done with vectors instead of compass numbers
  for (const s of walk()) { if (s === 'turn left') face = [-face[1], face[0]]; else if (s === 'turn right') face = [face[1], -face[0]]; else at = at.map((p, i) => p + face[i] * +s.slice(5)); }
  assert.equal(Q.h3.check.expect, `(${at.map(n => n + 0).join(', ')})`);
  assert.ok(walk().filter(s => s.startsWith('turn')).length >= 3);
  assert.equal(v('h5'), 'teiuq ruobrah snretnal rekcilf thginot');
  assert.ok(v('l2') > 0 && orders().length === 36);
  assert.equal(diary().split('blue teapot').length, 2);
});
test('questions are well formed', () => {
  assert.equal(new Set(QUESTIONS.map(q => q.id)).size, QUESTIONS.length);
  for (const q of QUESTIONS) { assert.ok(GROUPS[q.group]); if (q.picture) assert.ok(pictures[q.picture]().length > 100); }
});
test('marking accepts right answers in different styles and rejects wrong ones', async () => {
  for (const t of ['Answer: 1,200', 'So...\n**Answer:** ₹1,200.00', 'Answer: $1200$', 'It was 1200']) assert.equal(await ok('m3', t), true, t);
  assert.equal(await ok('m3', 'Answer: 1080'), false);
  assert.equal(findNumber('Answer: 84 × 3 = 252'), 252);
  assert.equal(findNumber('Answer: 1,00,000'), 100000);
  assert.equal(await ok('r2', '**Answer: Bilal**'), true);
  assert.equal(await ok('r3', 'Answer: truth-teller'), false);
  assert.equal(await ok('i1', 'soft rain falls all night'), true);
  assert.equal(await ok('i1', 'Soft rain falls all night.'), false);
  assert.equal(await ok('i5', 'Three hundred and sixty-six, or three hundred and sixty-five.\nEND OF REPORT'), true);
  assert.equal(await ok('j1', '```json\n{"guests":5,"name":"Meera Nair","date":"2027-03-09","vegetarian":true}\n```'), true);
  assert.equal(await ok('l3', 'Answer: Wednesday, 14:30, Room 7'), true);
  assert.equal(await ok('f1', 'Answer: D'), true);
  assert.equal(await ok('f1', 'Answer: A'), false);
  assert.equal(await ok('f3', 'w'), false);
  assert.equal(await ok('h3', `Answer: ${Q.h3.check.expect}`), true);
  assert.equal(await ok('h3', '**Answer: (99, 99)**'), false);
  assert.equal(await ok('t3', '', [{ name: 'get_weather', args: { city: 'Mumbai', unit: 'celsius' } }, { name: 'get_weather', args: { unit: 'celsius', city: 'Delhi, India' } }]), true);
  assert.equal(await ok('t4', 'Tokyo', [{ name: 'get_weather', args: {} }]), false);
});
const good = {
  h6: "function justify(w,n){const o=[];let i=0;while(i<w.length){let j=i,l=0;while(j<w.length&&l+w[j].length+(j-i)<=n)l+=w[j++].length;const g=j-i-1;if(j===w.length||!g)o.push(w.slice(i,j).join(' ').padEnd(n));else{let s='';for(let k=i;k<j;k++){s+=w[k];if(k<j-1)s+=' '.repeat(Math.floor((n-l)/g)+(k-i<(n-l)%g?1:0))}o.push(s)}i=j}return o}",
  c1: 'function mergeSlots(s){const o=[];for(const [a,b] of [...s].sort((x,y)=>x[0]-y[0])){const l=o.at(-1);if(l&&a<=l[1])l[1]=Math.max(l[1],b);else o.push([a,b])}return o}',
  c2: 'const toSeconds=t=>{const m=/^\\s*(?:(\\d+)h)?\\s*(?:(\\d+)m)?\\s*(?:(\\d+)s)?\\s*$/.exec(t);return m&&(m[1]||m[2]||m[3])?(m[1]||0)*3600+(m[2]||0)*60+ +(m[3]||0):null}',
  c3: "export function topWords(t,n){const m={};for(const w of t.toLowerCase().match(/[a-z]+(?:'[a-z]+)*/g)||[])m[w]=(m[w]||0)+1;return Object.entries(m).sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1)).slice(0,n)}",
  c4: 'function firstAtLeast(a,t){let l=0,h=a.length;while(l<h){const m=(l+h)>>1;if(a[m]<t)l=m+1;else h=m}return l}',
  c5: "function calculate(s){let i=0;s=s.replace(/ /g,'');const f=()=>{if(s[i]==='-'){i++;return -f()}if(s[i]==='('){i++;const v=e();i++;return v}let n='';while(/[\\d.]/.test(s[i]||''))n+=s[i++];return +n};const t=()=>{let v=f();while(s[i]==='*'||s[i]==='/')v=s[i++]==='*'?v*f():v/f();return v};const e=()=>{let v=t();while(s[i]==='+'||s[i]==='-')v=s[i++]==='+'?v+t():v-t();return v};return e()}",
  c6: 'function fewestCoins(c,a){const d=Array(a+1).fill(Infinity);d[0]=0;for(let i=1;i<=a;i++)for(const x of c)if(x<=i)d[i]=Math.min(d[i],d[i-x]+1);return d[a]===Infinity?-1:d[a]}',
};
for (const id in good) test('code question can be passed: ' + Q[id].title, async () => { const r = await mark(Q[id].check, { text: '```js\n' + good[id] + '\n```' }); assert.equal(r.ok, true, r.why); });
test('the bug in "Fix the bug" is really a bug', async () => assert.equal(await ok('c4', Q.c4.prompt), false));
test('model code cannot read files, use the network, start programs or run forever', async () => {
  const file = os.homedir() + '/.model-bench-test'; fs.writeFileSync(file, 'secret');
  try {
    const tryIt = body => runCode({ code: `function f(){${body}}`, fn: 'f', cases: [[[], 'reached']] }, 2500);
    const req = "const r=process.getBuiltinModule;";
    const read = await tryIt(`${req}return r('fs').readFileSync(${JSON.stringify(file)},'utf8')==='secret'?'reached':''`);
    const run = await tryIt(`${req}r('child_process').execFileSync('/bin/ls');return 'reached'`);
    const loop = await tryIt('for(;;);');
    for (const r of [read, run, loop]) assert.equal(r.ok, false);
    assert.match(read.why, /Access|permi/i); assert.match(run.why, /Access|permi/i); assert.match(loop.why, /finish/);
  } finally { fs.unlinkSync(file); }
});
