const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const store = { get: (k, d) => { try { return JSON.parse(localStorage[k]) ?? d; } catch { return d; } }, set: (k, v) => { localStorage[k] = JSON.stringify(v); } };
let S = null, run = null, tail = '';
const box = $('#box');

async function api(name, body) {
  const r = await fetch('/api/' + name, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json();
  if (!r.ok) throw new Error(j.error);
  return j;
}
let toastTimer;
function toast(t) { const e = $('#toast'); e.textContent = t; e.className = 'on'; clearTimeout(toastTimer); toastTimer = setTimeout(() => e.className = '', 4500); }
const guard = f => async (...a) => { try { return await f(...a); } catch (e) { toast(e.message === 'Failed to fetch' ? 'Model Bench has stopped. Open OPEN.command again.' : e.message); } };
const gb = n => n ? (n / 1e9 >= 1 ? (n / 1e9).toFixed(1) + ' GB' : Math.round(n / 1e6) + ' MB') : '–';
const unit = (n, u, d) => n == null ? '–' : `${num(n, d)} ${u}`;
const num = (n, d = 0) => n == null ? '–' : n.toLocaleString('en', { maximumFractionDigits: d, minimumFractionDigits: d });
const when = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const label = c => esc(c.model) + (c.think ? ' <small>thinking</small>' : '');
const plain = c => c.model + (c.think ? ' (thinking)' : '');

async function refresh() {
  S = await api('state');
  $('#alert').hidden = S.ollama.ok;
  $('#alert').textContent = 'Ollama is not running, so models cannot be tested. Open the Ollama app or run "ollama serve"; this page notices by itself.';
}

/* ---------- exam ---------- */
const score = c => { const v = Object.values(c.cells).filter(x => !x.skip && x.ok !== null); return { right: v.filter(x => x.ok).length, of: v.length }; };
const pct = c => { const s = score(c); return s.of ? s.right / s.of : 0; };
function headline(cs) {
  const done = cs.filter(c => score(c).of);
  if (run.state === 'running') return 'The exam is in progress';
  if (!done.length) return cs.some(c => c.search) ? 'Search test finished' : 'This exam stopped before any answers';
  const [a, b] = [...done].sort((x, y) => pct(y) - pct(x));
  if (!b) return `${plain(a)} got ${score(a).right} of ${score(a).of} right`;
  if (pct(a) === pct(b)) return `${plain(a)} and ${plain(b)} tie at ${Math.round(pct(a) * 100)}%`;
  return `${plain(a)} leads with ${score(a).right} of ${score(a).of} right`;
}
function subline(cs) {
  const s = cs.filter(c => c.speed?.write).sort((a, b) => b.speed.write - a.speed.write), kind = run.length === 'quick' ? 'Short exam' : 'Full exam';
  const base = `${kind}, ${when(run.started)}${run.finished ? `, took ${Math.max(1, Math.round((run.finished - run.started) / 60000))} min` : ''}${run.state === 'stopped' ? ', stopped early' : ''}.`;
  const ratio = s.length > 1 ? s[0].speed.write / s.at(-1).speed.write : 1;
  if (s.length > 1 && ratio < 1.1) return `${base} Writing speed is about the same.`;
  return s.length > 1 && s[0].model !== s.at(-1).model ? `${base} ${esc(plain(s[0]))} writes ${(s[0].speed.write / s.at(-1).speed.write).toFixed(1)}× as fast as ${esc(plain(s.at(-1)))}.` : base;
}
const cellClass = x => !x ? '' : x.skip ? 'skip' : x.ok === null ? 'ask' : x.ok ? 'ok' : 'no';
const cellWord = x => !x ? 'Not answered' : x.skip ? 'Not possible' : x.ok === null ? 'To be marked' : x.ok ? 'Right' : 'Wrong';
function drawExam() {
  const el = $('#exam');
  if (!run) {
    el.innerHTML = `<div class="empty"><h1>Which of your models is best?</h1><p>Give the ${S.ollama.models.length} models on this Mac the same exam. Answers are marked automatically, and speed and memory are measured.</p><button class="main" data-do="setup">Start an exam</button></div>`;
    return;
  }
  const all = run.contenders, cs = all.filter(c => !c.embed), best = Math.max(...cs.map(pct));
  const groups = Object.keys(S.groups).filter(g => run.questions.some(q => q.group === g));
  const total = run.questions.length * cs.length, done = cs.reduce((n, c) => n + Object.keys(c.cells).length, 0);
  const head = c => `<th scope="col" class="${run.state !== 'running' && pct(c) === best && best ? 'lead' : ''}"><div class="who">${label(c)}</div>
    <div class="big">${score(c).of ? Math.round(pct(c) * 100) + '%' : '–'}${score(c).of ? `<small>${score(c).right} of ${score(c).of}</small>` : ''}</div>
    ${c.error ? `<p>${esc(c.error)}</p>` : `<dl class="facts"><div><dt>Writes</dt><dd>${unit(c.speed?.write, 'tokens/s')}</dd></div><div><dt>Reads</dt><dd>${unit(c.speed?.read, 'tokens/s')}</dd></div><div><dt>Loads in</dt><dd>${unit(c.speed?.load, 's', 1)}</dd></div><div><dt>First word</dt><dd>${unit(c.speed?.first, 's', 2)}</dd></div><div><dt>Memory</dt><dd>${gb(c.speed?.memory)}</dd></div></dl>`}</th>`;
  const strip = (c, g) => {
    const qs = run.questions.filter(q => q.group === g), n = all.indexOf(c), v = qs.map(q => c.cells[q.id]).filter(x => x && !x.skip && x.ok !== null);
    return `<td><div class="marks">${qs.map(q => { const x = c.cells[q.id], now = run.now?.contender === n && run.now.qid === q.id; return `<button class="dot ${now ? 'now' : cellClass(x)}" data-q="${esc(q.id)}" title="${esc(q.title)}: ${cellWord(x)}" aria-label="${esc(plain(c))}, ${esc(q.title)}: ${cellWord(x)}"><i></i></button>`; }).join('')}<b>${v.length ? `${v.filter(x => x.ok).length}/${v.length}` : ''}</b></div></td>`;
  };
  el.innerHTML = `
  <div class="top"><div><h1>${esc(headline(cs))}</h1><p>${subline(cs)}</p></div>
    <div class="row"><select id="pick" aria-label="Earlier exams">${S.runs.map(r => `<option value="${r.id}" ${r.id === run.id ? 'selected' : ''}>${when(r.started)}: ${esc(r.models.join(', '))}</option>`).join('')}</select>
    <button class="main" data-do="setup" ${S.live ? 'disabled' : ''}>New exam</button></div></div>
  ${run.state === 'running' ? `<div class="live"><div><h3 id="step"></h3><p class="tail"><span id="tail"></span></p></div><button data-do="stop">Stop</button><div class="bar"><i style="width:${total ? done / total * 100 : 50}%"></i></div></div>` : ''}
  ${cs.length ? `<div class="sheet"><table><thead><tr><th scope="col">${run.questions.length} questions each.<br>Click a bubble to read the answer.</th>${cs.map(head).join('')}</tr></thead>
  <tbody>${groups.map(g => `<tr><th scope="row">${esc(S.groups[g])}</th>${cs.map(c => strip(c, g)).join('')}</tr>`).join('')}</tbody></table></div>
  <div class="key"><span><i class="dot static ok"><i></i></i>Right</span><span><i class="dot static no"><i></i></i>Wrong</span><span><i class="dot static skip"><i></i></i>The model cannot do this</span>${cs.some(c => Object.values(c.cells).some(x => x.ok === null)) ? '<span><i class="dot static ask"><i></i></i>Waiting for your mark</span>' : ''}</div>` : ''}
  ${all.filter(c => c.embed).map(c => `<section><h2>${esc(c.model)}: finding the right passage</h2>${c.search ? `<p>This model does not write answers. It matches text by meaning, so it was given ${c.search.rows.length} questions and ten passages. It matched <b>${c.search.right} of ${c.search.rows.length}</b> correctly and handled ${num(c.search.texts / (c.search.ms / 1000))} texts per second (${c.search.size} numbers per text).</p>
    <details><summary>See every match</summary><ul class="list">${c.search.rows.map(r => `<li><span>${esc(r.q)}<br><small>${esc(r.got)}</small></span><b>${r.ok ? 'Right' : 'Wrong'}</b></li>`).join('')}</ul></details>` : `<p>${esc(c.error || (c.state === 'stopped' ? 'Stopped before this test.' : 'Waiting for its turn.'))}</p>`}</section>`).join('')}
  ${timeSection(cs)}
  ${run.state !== 'running' ? '<div class="row" style="margin-top:36px"><button data-do="again">Run this exam again</button><button data-do="export">Save as a spreadsheet file</button><button class="plain" data-do="trash">Move to trash</button></div>' : ''}`;
  step();
}
function timeSection(cs) {
  const rows = cs.map(c => { const v = Object.values(c.cells).filter(x => x.ms); return { c, t: v.reduce((a, x) => a + x.ms, 0) / 1000 / (v.length || 1), n: v.length }; }).filter(r => r.n);
  if (rows.length < 2 || run.state === 'running') return '';
  const m = Math.max(...rows.map(r => r.t)), f = Math.min(...rows.map(r => r.t));
  const wins = cs.length === 2 ? run.questions.filter(q => { const [a, b] = cs.map(c => c.cells[q.id]); return a && b && !a.skip && !b.skip && a.ok !== null && b.ok !== null && a.ok !== b.ok; }) : [];
  return `<section class="pairs"><div><h2>Average time per answer</h2>${rows.map(r => `<div class="meter ${r.t === f ? 'lead' : ''}"><b>${label(r.c)}</b><span>${num(r.t, 1)} s</span><div class="bar"><i style="width:${r.t / m * 100}%"></i></div></div>`).join('')}</div>
  ${cs.length === 2 ? `<div><h2>Where they differ</h2>${wins.length ? `<ul class="list">${wins.map(q => `<li><span>${esc(q.title)}<br><small>Only ${esc(plain(cs.find(c => c.cells[q.id].ok)))} got this right</small></span><button class="plain" data-q="${esc(q.id)}">Read</button></li>`).join('')}</ul>` : '<p>They got the same questions right and wrong.</p>'}</div>` : ''}</section>`;
}
function step() { const e = $('#step'); if (e && run.now) { e.textContent = `${plain(run.contenders[run.now.contender])}: ${run.now.step}`; $('#tail').textContent = tail; } }
async function openRun(id) { run = await api('run/' + id); tail = ''; drawExam(); }

const picture = q => q.picture ? `<img src="/picture/${esc(q.picture)}" alt="The picture shown to the model" width="300" style="border:1.5px solid var(--rule);max-width:100%">` : '';
const short = q => { const p = `<pre>${esc(q.prompt)}</pre>`; return q.prompt.length > 1500 ? `<details><summary>Show the whole question (${num(q.prompt.length)} characters)</summary>${p}</details>` : p; };
const ask = q => `${q.system ? `<h3>Standing instruction</h3><pre>${esc(q.system)}</pre>` : ''}${short(q)}${picture(q)}<p><b>Right answer:</b> ${esc(q.expected)}</p>`;
function showAnswer(qid) {
  const q = run.questions.find(x => x.id === qid), cs = run.contenders.filter(c => !c.embed);
  dialog(`<div class="head"><h2>${esc(q.title)}</h2><button data-close>Close</button></div>${ask(q)}
  <div class="answers">${cs.map(c => { const x = c.cells[qid], n = run.contenders.indexOf(c); return `<div><h3>${label(c)}</h3><p class="verdict"><i class="dot static ${cellClass(x)}"><i></i></i>${cellWord(x)}${x?.byYou ? ', marked by you' : ''}</p>
    ${x?.why ? `<p class="note">${esc(x.why)}</p>` : ''}
    ${x && !x.skip ? `${x.tools?.length ? `<pre>${esc(x.tools.map(t => `${t.name}(${JSON.stringify(t.args)})`).join('\n'))}</pre>` : ''}${x.text ? `<pre>${esc(x.text)}</pre>` : x.tools?.length ? '' : '<p class="note">No answer text.</p>'}
    ${x.thinking ? `<details><summary>Its thinking</summary><pre>${esc(x.thinking)}</pre></details>` : ''}${x.ms ? `<p class="note">${num(x.ms / 1000, 1)} s, ${num(x.tokens)} tokens</p>` : ''}
    <div class="row"><button data-mark="${n}|1" ${x.ok === true ? 'disabled' : ''}>Mark right</button><button data-mark="${n}|0" ${x.ok === false ? 'disabled' : ''}>Mark wrong</button></div>` : ''}</div>`; }).join('')}</div>`);
  $$('[data-mark]', box).forEach(b => b.onclick = guard(async () => { const [n, ok] = b.dataset.mark.split('|').map(Number); const r = await api('mark', { run: run.id, contender: n, qid, ok }); run.contenders[n].cells[qid] = r.cell; drawExam(); showAnswer(qid); }));
}
function dialog(html, slim) { box.className = slim ? 'slim' : ''; box.innerHTML = html; if (!box.open) box.showModal(); $$('[data-close]', box).forEach(b => b.onclick = () => box.close()); }
box.onclick = e => { if (e.target === box && !$('form', box)) box.close(); };

const thinkers = () => S.ollama.models.some(m => m.can.includes('thinking'));
const modelPick = (type, chosen, list) => list.map(m => `<label><input type="${type}" name="model" value="${esc(m.name)}" ${chosen.includes(m.name) ? 'checked' : ''}>${esc(m.name)} <small>${gb(m.size)}</small></label>`).join('');
const setup = guard(async () => {
  await refresh();
  const last = store.get('exam', {}), names = S.ollama.models.map(m => m.name), groups = Object.keys(S.groups).filter(g => g !== 'mine' || S.mine.length);
  if (!names.length) return toast(S.ollama.ok ? 'No models are installed. Get one with: ollama pull qwen3.5:4b' : 'Ollama is not running');
  const chosen = (last.models || names).filter(n => names.includes(n)), off = last.off || [];
  dialog(`<form><div class="head"><h2>New exam</h2><button type="button" data-close>Cancel</button></div>
  <fieldset><legend>Models</legend><div class="pick">${modelPick('checkbox', chosen.length ? chosen : names, S.ollama.models)}</div></fieldset>
  <fieldset><legend>Length</legend><div class="pick">${[['quick', 'Short', S.questions.filter(q => q.quick).length], ['full', 'Full', S.questions.length]].map(([v, t, n]) => `<label><input type="radio" name="length" value="${v}" ${(last.length || 'full') === v ? 'checked' : ''}>${t} <small>${n} questions</small></label>`).join('')}</div></fieldset>
  ${thinkers() ? `<fieldset><legend>Thinking before answering</legend><div class="pick">${[['off', 'Off'], ['on', 'On, much slower'], ['both', 'Test both ways']].map(([v, t]) => `<label><input type="radio" name="think" value="${v}" ${(last.think || 'off') === v ? 'checked' : ''}>${t}</label>`).join('')}</div></fieldset>` : ''}
  <fieldset><legend>Subjects</legend><div class="pick">${groups.map(g => `<label><input type="checkbox" name="group" value="${g}" ${off.includes(g) ? '' : 'checked'}>${esc(S.groups[g])}</label>`).join('')}</div></fieldset>
  <p class="note" style="margin-bottom:16px">Models take turns so each gets the whole Mac. For fair speeds, plug in the charger and close heavy apps. Other apps that use Ollama will be slow meanwhile.</p>
  <button class="main">Start</button></form>`, true);
  $('form', box).onsubmit = guard(async e => {
    e.preventDefault();
    const f = new FormData(e.target), ms = f.getAll('model'), think = f.get('think') || 'off', gs = f.getAll('group'), length = f.get('length');
    store.set('exam', { models: ms, think, length, off: groups.filter(g => !gs.includes(g)) });
    await start({ contenders: ms.flatMap(model => (think === 'both' ? [false, true] : [think === 'on']).map(t => ({ model, think: t }))), groups: gs, length });
    box.close();
  });
});
async function start(o) { const { id } = await api('run', o); await refresh(); await openRun(id); }
const actions = {
  setup, stop: () => api('stop', {}),
  again: () => start({ contenders: run.contenders.map(c => ({ model: c.model, think: c.think })), groups: [...new Set(run.questions.map(q => q.group))], length: run.length }),
  async trash() { const id = run.id; await api('trash', { run: id }); await refresh(); run = null; if (S.runs[0]) await openRun(S.runs[0].id); else drawExam(); toast('Moved to data/trash'); },
  export() {
    // A leading = + - @ would run as a formula in a spreadsheet, so it gets a quote in front.
    const cell = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v) && isNaN(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
    const rows = [['Subject', 'Question', 'Right answer', 'Model', 'Result', 'Seconds', 'Tokens', 'Answer'], ...run.questions.flatMap(q => run.contenders.filter(c => !c.embed).map(c => { const x = c.cells[q.id]; return [S.groups[q.group], q.title, q.expected, plain(c), cellWord(x), x?.ms ? (x.ms / 1000).toFixed(1) : '', x?.tokens, x?.text || (x?.tools?.length ? JSON.stringify(x.tools) : '')]; }))];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = `model-bench-${run.id.slice(0, 8)}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
};
$('#exam').onclick = guard(async e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.q) showAnswer(b.dataset.q); else if (b.dataset.do) await actions[b.dataset.do](); });
$('#exam').onchange = guard(e => e.target.id === 'pick' && openRun(e.target.value));

const events = new EventSource('/api/events');
const on = (type, f) => events.addEventListener(type, guard(async e => { const d = JSON.parse(e.data); if (S) await f(d); }));
on('run', d => { if (!run || run.id === d.id) { run = d; drawExam(); } });
on('step', d => { if (run?.id === d.id) { run.now = d.now; tail = ''; drawExam(); } });
on('cell', d => { if (run?.id === d.id) run.contenders[d.contender].cells[d.qid] = d.cell; });
on('live', d => { if (run?.id === d.id) { tail = d.text; step(); } });
on('idle', async () => { await refresh(); drawExam(); });

/* ---------- side by side ---------- */
const IDEAS = {
  'Ball in a hexagon': 'Write a single HTML file with inline CSS and JavaScript and no libraries. Show a ball bouncing inside a slowly spinning hexagon. The ball is affected by gravity and friction and must bounce realistically off the moving walls. Reply with the code only.',
  'Landing page': 'Write a single HTML file with inline CSS and no libraries or outside images: a beautiful landing page for a small bakery in Pune. Reply with the code only.',
  'Snake game': 'Write a single HTML file with inline CSS and JavaScript and no libraries: a snake game with arrow keys, a score and a restart button. Reply with the code only.',
  'Explain simply': 'Explain how a vaccine works to a curious ten-year-old, in under 150 words.',
  'Awkward email': 'Write a short, warm email telling a friend I cannot lend them money this time.',
};
let duel = null, abort = null;
const findHtml = t => { const m = t.match(/```html?\s*\n([\s\S]*?)(```|$)/i)?.[1] ?? t.match(/<!doctype html[\s\S]*|<html[\s\S]*|<svg[\s\S]*<\/svg>/i)?.[0]; return m && /<\w/.test(m) ? m : null; };
function drawCompare() {
  const list = S.ollama.models.filter(m => m.can.includes('completion')), last = store.get('compare', {});
  const names = list.map(m => m.name), chosen = (last.models || names.slice(0, 2)).filter(n => names.includes(n));
  $('#compare').innerHTML = `<div class="top"><div><h1>One prompt, every model</h1><p>In a blind test the names stay hidden until you vote. Web pages and games run right here, in a locked box without internet.</p></div></div>
  <form class="ask"><div class="pick">${Object.keys(IDEAS).map(k => `<button type="button" data-idea="${esc(k)}">${esc(k)}</button>`).join('')}</div>
    <label class="f">Prompt<textarea name="prompt" id="prompt" rows="4" required>${esc(last.prompt ?? IDEAS['Ball in a hexagon'])}</textarea></label>
    <fieldset><legend>Models</legend><div class="pick">${modelPick('checkbox', chosen, list)}</div></fieldset>
    <div class="row"><div class="pick"><label><input type="checkbox" name="blind" ${last.blind === false ? '' : 'checked'}>Blind test</label>${thinkers() ? `<label><input type="checkbox" name="think" ${last.think ? 'checked' : ''}>Think first</label>` : ''}</div><button class="main" id="go">Ask them</button><button type="button" id="halt" hidden>Stop</button></div></form>
  <div class="duel"></div><div class="row vote"></div><section id="tally"></section>`;
  drawTally(); if (duel) drawDuel();
}
function drawTally() {
  const t = {};
  for (const v of S.votes) for (const m of v.models) { t[m] ??= { n: 0, w: 0 }; t[m].n++; if (v.winner === m) t[m].w++; }
  const rows = Object.entries(t).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n);
  $('#tally').innerHTML = rows.length ? `<h2>Your votes so far</h2>${rows.map(([m, r], i) => `<div class="meter ${i ? '' : 'lead'}"><b>${esc(m)}</b><span>Won ${r.w} of ${r.n}</span><div class="bar"><i style="width:${r.w / r.n * 100}%"></i></div></div>`).join('')}` : '';
}
const title = i => duel.hidden ? `Model ${'ABCD'[i]}` : duel.models[i];
function drawDuel() {
  $('.duel').innerHTML = duel.models.map((_, i) => `<article data-i="${i}"><div class="bar2"><h2>${esc(title(i))}</h2><button data-view hidden></button></div><p class="note"></p><pre tabindex="0"></pre></article>`).join('');
  duel.models.forEach((_, i) => drawSide(i)); drawVote();
}
function drawSide(i) {
  const a = $(`.duel [data-i="${i}"]`), d = duel.out[i]; if (!a) return;
  const speed = duel.hidden ? 'Finished' : `${num(d.rate)} tokens/s, ${num(d.seconds, 1)} s, ${num(d.tokens)} tokens`;
  $('.note', a).textContent = d.error || (d.done ? speed + (d.cut ? ', cut off at the length limit' : '') : d.text ? 'Writing' : d.thinking ? 'Thinking' : d.start ? 'Loading' : 'Waiting for its turn');
  const pre = $('pre', a), end = pre.scrollHeight - pre.scrollTop - pre.clientHeight < 40;
  pre.textContent = d.text || d.thinking || ''; if (end && !d.done) pre.scrollTop = pre.scrollHeight;
  const b = $('[data-view]', a); b.hidden = !(d.done && findHtml(d.text)); b.textContent = d.view ? 'Show the code' : 'Run it';
  pre.hidden = !!d.view; $('iframe', a)?.remove();
  if (d.view) { const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts'); f.title = 'What the model built'; f.src = d.view; a.append(f); }
}
function drawVote() {
  const v = $('.vote'), ready = duel.models.length > 1 && duel.out.every(d => d.done && !d.error);
  v.innerHTML = !ready ? '' : duel.voted ? `<h3>${duel.winner === null ? 'You called it a tie' : `You chose ${esc(duel.winner)}`}</h3>` : `<h3>Which is better?</h3>${duel.models.map((_, i) => `<button class="main" data-vote="${i}">${esc(title(i))}</button>`).join('')}<button data-vote="tie">A tie</button>`;
}
async function ask4(f) {
  let models = f.getAll('model'); const prompt = f.get('prompt'), blind = f.has('blind') && models.length > 1, think = f.has('think');
  if (!models.length) throw new Error('Choose at least one model');
  store.set('compare', { models, prompt, blind: f.has('blind'), think });
  if (blind) models = models.map(m => [Math.random(), m]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  abort = new AbortController();
  const r = await fetch('/api/compare', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ models, prompt, think }), signal: abort.signal });
  if (!r.ok) throw new Error((await r.json()).error);
  const mine = duel = { models, prompt, blind, hidden: blind, out: models.map(() => ({ text: '', thinking: '' })) };
  drawDuel(); $('#go').disabled = true; $('#halt').hidden = false;
  try {
    let buf = ''; const dec = new TextDecoder(), reader = r.body.getReader();
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true }); const ls = buf.split('\n'); buf = ls.pop(); const touched = new Set();
      for (const l of ls) { const { i, text, thinking, ...rest } = JSON.parse(l), d = mine.out[i]; d.text += text ?? ''; d.thinking += thinking ?? ''; Object.assign(d, rest); touched.add(i); }
      for (const i of touched) { if (mine.out[i].done && findHtml(mine.out[i].text) && !mine.out[i].error) await view(i); drawSide(i); }
    }
  } catch (e) { if (e.name !== 'AbortError') throw e; }
  finally { for (const d of mine.out) if (!d.done) Object.assign(d, { done: true, error: 'Stopped' }); drawDuel(); $('#go').disabled = false; $('#halt').hidden = true; }
}
async function view(i) { const d = duel.out[i]; d.view = d.view ? null : '/preview/' + (await api('preview', { html: findHtml(d.text) })).id; }
$('#compare').onsubmit = guard(async e => { e.preventDefault(); await ask4(new FormData(e.target)); });
$('#compare').onclick = guard(async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.idea) $('#prompt').value = IDEAS[b.dataset.idea];
  if (b.id === 'halt') abort?.abort();
  if ('view' in b.dataset) { const i = +b.closest('article').dataset.i; await view(i); drawSide(i); }
  if (b.dataset.vote) {
    const winner = b.dataset.vote === 'tie' ? null : duel.models[+b.dataset.vote];
    S.votes = (await api('vote', { prompt: duel.prompt, models: duel.models, winner, blind: duel.blind })).votes;
    Object.assign(duel, { voted: true, winner, hidden: false }); $$('.duel h2').forEach((h, i) => h.textContent = title(i));
    $$('.duel .note').forEach((n, i) => { const d = duel.out[i]; n.textContent = `${num(d.rate)} tokens/s, ${num(d.seconds, 1)} s, ${num(d.tokens)} tokens`; }); drawVote(); drawTally();
  }
});

/* ---------- questions ---------- */
const CHECKS = {
  contains: ['The answer contains this text', 'Text to look for'], exact: ['The answer is exactly this', 'Exact answer'], number: ['The answer is this number', 'Number'], word: ['The last line contains this word', 'Word'],
  json: ['The answer is this JSON', 'JSON'], pattern: ['The answer matches a pattern (regular expression)', 'Pattern'], code: ['A JavaScript function passes these checks', 'Checks, one per line, such as: 2, 3 => 5'], manual: ['I will mark it myself', 'Notes for marking (optional)'],
};
function drawQuestions() {
  $('#questions').innerHTML = `<div class="top"><div><h1>${S.questions.length + S.mine.length} questions</h1><p>Add questions from your own work: they are the best guide to which model suits you.</p></div><button class="main" data-new>Add a question</button></div>
  ${S.mine.length ? `<section style="margin-top:0"><h2>${esc(S.groups.mine)}</h2><ul class="list">${S.mine.map(q => `<li><span>${esc(q.title)}</span><button class="plain" data-edit="${esc(q.id)}">Edit</button></li>`).join('')}</ul></section>` : ''}
  <section class="pairs">${Object.entries(S.groups).filter(([g]) => g !== 'mine').map(([g, t]) => `<div><h2>${esc(t)}</h2><ul class="list" style="margin-top:10px">${S.questions.filter(q => q.group === g).map(q => `<li><span>${esc(q.title)}</span><button class="plain" data-see="${esc(q.id)}">Read</button></li>`).join('')}</ul></div>`).join('')}</section>`;
}
function editQuestion(q) {
  const c = q?.check || { type: 'contains', value: '' };
  const value = c.type === 'code' ? c.cases.map(([a, w]) => `${JSON.stringify(a).slice(1, -1)} => ${JSON.stringify(w)}`).join('\n') : c.type === 'json' ? JSON.stringify(c.value, null, 2) : c.value;
  dialog(`<form class="form"><div class="head" style="margin:0"><h2>${q ? 'Edit question' : 'Add a question'}</h2><button type="button" data-close>Cancel</button></div>
  <label class="f">Short name<input type="text" name="title" maxlength="80" required value="${esc(q?.title)}"></label>
  <label class="f">Question<textarea name="prompt" rows="6" required>${esc(q?.prompt)}</textarea></label>
  <label class="f">Standing instruction <small>(optional, sent as the system prompt)</small><textarea name="system" rows="2">${esc(q?.system)}</textarea></label>
  <label class="f">How to mark it<select name="type">${Object.entries(CHECKS).map(([k, [t]]) => `<option value="${k}" ${k === c.type ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
  <label class="f" id="fnrow">Function name<input type="text" name="fn" value="${esc(c.fn)}"></label>
  <label class="f"><span id="vlabel"></span><textarea name="value" class="mono" rows="4">${esc(value)}</textarea></label>
  <div class="row"><button class="main">Save</button>${q ? '<button type="button" class="plain" id="del">Move to trash</button>' : ''}</div></form>`, true);
  const f = $('form', box), sync = () => { $('#vlabel').textContent = CHECKS[f.elements.type.value][1]; $('#fnrow').hidden = f.elements.type.value !== 'code'; };
  f.elements.type.onchange = sync; sync();
  const finish = async t => { box.close(); await refresh(); drawQuestions(); toast(t); };
  f.onsubmit = guard(async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); await api('question', { id: q?.id, title: d.title, prompt: d.prompt, system: d.system, check: { type: d.type, fn: d.fn, value: d.value } }); await finish('Saved. It will be in your next exam.'); });
  if (q) $('#del').onclick = guard(async () => { await api('unquestion', { id: q.id }); await finish('Moved to data/trash'); });
}
$('#questions').onclick = e => {
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if ('new' in d) editQuestion(); if (d.edit) editQuestion(S.mine.find(q => q.id === d.edit));
  if (d.see) { const q = S.questions.find(x => x.id === d.see); dialog(`<div class="head"><h2>${esc(q.title)}</h2><button data-close>Close</button></div>${ask(q)}`, true); }
};

/* ---------- start ---------- */
function route() {
  const page = ['exam', 'compare', 'questions'].find(p => '#' + p === location.hash) || 'exam';
  $$('main').forEach(m => m.hidden = m.id !== page);
  $$('nav a').forEach(a => a.hash === '#' + page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
await guard(async () => {
  await refresh(); const id = S.live || S.runs[0]?.id;
  if (id) await openRun(id); else drawExam();
  drawCompare(); drawQuestions(); route();
})();
setInterval(async () => { const was = S?.ollama.ok; if (!was || document.visibilityState === 'visible') try { await refresh(); if (was !== S.ollama.ok) { drawCompare(); if (!run) drawExam(); } } catch {} }, 15000);
