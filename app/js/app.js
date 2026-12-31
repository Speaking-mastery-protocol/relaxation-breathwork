/***** Screens and navigation *****/
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LABEL = { in: 'Breathe in', top: 'Top-off breath', hold: 'Hold', out: 'Breathe out' };
const mmss = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, p = n => String(n).padStart(2, '0'); return (h ? h + ':' + p(m) : m) + ':' + p(s % 60); };
const secText = n => `${n} second${n > 1 ? 's' : ''}`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const dayKey = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const keyDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const CYCLES = [20, 30, 40, 50, 60, 70], ROUNDS = [1, 2, 3, 4, 5];

let toastTimer;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.remove('hidden'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.add('hidden'), 3500); }

/* ---------- Dialogs ---------- */
let closeDialog = null;
function dialog(html, bind) {
  if (closeDialog) closeDialog(null);
  return new Promise(done => {
    const m = $('#modal'), back = document.activeElement;
    m.innerHTML = `<div class="modal-box" role="dialog" aria-modal="true">${html}</div>`;
    m.classList.remove('hidden');
    closeDialog = v => { closeDialog = null; m.classList.add('hidden'); m.innerHTML = ''; if (back && back.isConnected) back.focus(); done(v); };
    m.querySelectorAll('[data-close]').forEach(b => b.onclick = () => closeDialog(null));
    if (bind) bind(m, v => closeDialog && closeDialog(v));
    (m.querySelector('[autofocus]') || m.querySelector('input,textarea,button')).focus();
  });
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDialog ? closeDialog(null) : RUN && askStop(); });
const confirmBox = (title, text, yes, no) => dialog(`<h2>${esc(title)}</h2><p class="confirm-text">${esc(text)}</p>
  <div class="row"><button class="btn danger" data-yes>${esc(yes)}</button><button class="btn primary" data-close autofocus>${esc(no)}</button></div>`,
  (m, done) => m.querySelector('[data-yes]').onclick = () => done(true));
const askName = (title, value) => dialog(`<h2>${esc(title)}</h2><form><label>Name<input id="ask-name" maxlength="40" value="${esc(value)}" autofocus required></label>
  <div class="row"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary">Save</button></div></form>`,
  (m, done) => m.querySelector('form').onsubmit = e => { e.preventDefault(); const v = m.querySelector('input').value.trim(); if (v) done(v); });

/* ---------- Preview image, in the style of the breathwork infographics ---------- */
function previewSvg(p) {
  const cols = p.steps.map((s, i) => ({
    img: { in: 'in', top: 'top', out: 'out', hold: Engine.lungsAfter(p.steps.slice(0, i + 1)) === 'empty' ? 'empty' : 'full' }[s.type],
    label: { ...LABEL, top: 'Another breath in' }[s.type], time: secText(s.sec)
  }));
  if (p.retention) cols.push({ img: 'empty', label: 'Breath retention', time: secText(p.retention) });
  const per = cols.length <= 5 ? cols.length : cols.length <= 8 ? Math.ceil(cols.length / 2) : cols.length <= 10 ? 5 : 4;
  const CW = 236, RH = 318, W = Math.max(per * CW + 20, 720), rows = Math.ceil(cols.length / per), H = 104 + rows * RH + 74;
  const pill = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}" stroke="url(#gold)" stroke-width="5"/>`;
  const name = 'Breathwork – ' + p.name, size = Math.min(48, (W - 130) / (name.length * .47)), tw = Math.min(W - 10, name.length * size * .47 + 110);
  let out = '';
  cols.forEach((c, i) => {
    const row = Math.floor(i / per), inRow = Math.min(per, cols.length - row * per), left = (W - inRow * CW) / 2;
    const x = left + (i % per) * CW, y = 104 + row * RH, cx = x + CW / 2, two = c.label.length > 12, words = c.label.split(' ');
    const lines = two ? [words.slice(0, -1).join(' '), words.at(-1)] : [c.label];
    if ((i + 1) % per && i < cols.length - 1) out += `<path d="M${x + CW - 20} ${y + 88}h18v-12l24 21l-24 21v-12h-18z" fill="url(#gold)"/>`;
    out += `<image href="assets/step-${c.img}.webp" x="${cx - 98}" y="${y}" width="196" height="196"/>` + pill(cx - 108, y + 168, 216, 82, '#28310f') +
      lines.map((l, n) => `<text x="${cx}" y="${y + (two ? 202 + n * 29 : 219)}" class="pl" font-size="${two ? 29 : 33}">${l}</text>`).join('') +
      pill(cx - 84, y + 244, 168, 46, '#F3E4BF') + `<text x="${cx}" y="${y + 275}" class="pt">${c.time}</text>`;
  });
  const total = `${plural(p.cycles, 'breath')}, ${plural(p.rounds, 'round')}`;
  return `<svg class="preview" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(name)}: ${esc(cols.map(c => c.label + ' ' + c.time).join(', '))}">
    <defs><linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F0CF7A"/><stop offset=".5" stop-color="#C8973A"/><stop offset="1" stop-color="#E3B95C"/></linearGradient></defs>
    ${pill((W - tw) / 2, 5, tw, 76, '#1d250c')}<text x="${W / 2}" y="${43 + size * .32}" class="ph" font-size="${size}">${esc(name)}</text>
    ${out}${pill(W * .16, H - 66, W * .68, 60, '#1d250c')}<text x="${W / 2}" y="${H - 25}" class="pb">${total}</text></svg>`;
}
/* The original image shows the original times, so changed times get a drawn preview */
const previewOf = p => {
  const o = BUILT_IN.find(w => w.img && w.img === p.img);
  return o && String(secsOf(o)) === String(secsOf(p)) ? `<img class="preview" src="${esc(o.img)}" alt="${esc(p.name)}: ${esc(stepLine(p))}">` : previewSvg(p);
};
const stepLine = p => p.steps.map(s => `${LABEL[s.type]} ${s.sec}s`).join(', ') + (p.retention ? `, then breath retention ${p.retention}s` : '');
const stepList = p => `<ol class="steplist">${p.steps.map(s => `<li><span>${LABEL[s.type]}</span><strong>${secText(s.sec)}</strong></li>`).join('')}
  ${p.retention ? `<li><span>Breath retention, after the last breath of a round</span><strong>${secText(p.retention)}</strong></li>` : ''}</ol>`;

const chips = (list, on, attr, text = x => x) => `<div class="chips">${list.map(n => `<button class="chip${n === on ? ' on' : ''}" ${attr}="${n}" aria-pressed="${n === on}">${text(n)}</button>`).join('')}</div>`;
const tile = (attrs, inner) => `<button class="tile-card" ${attrs}>${inner}</button>`;
const workTile = (w, to) => tile(`data-go='${esc(JSON.stringify(to))}'`,
  `${previewOf(w)}<strong>${esc(w.name)}</strong><small>${plural(levelsOf(w).length, 'level')}, ${secText(Engine.cycleSec(w))} per breath cycle</small>`);

/* ---------- Editing the time of each step (levels, and changes for one session) ---------- */
function timesEditor(w, secs) {
  const rows = [...w.steps.map(s => [LABEL[s.type], s.type]), ...(w.retention ? [['Breath retention', 'retention']] : [])];
  return `<div class="card times">${rows.map(([l, t], i) => `<div class="time-row"><span><small class="muted">${t === 'retention' ? 'After the last breath' : 'Step ' + (i + 1)}</small>${l}</span>
    <div class="stepper"><button class="btn" data-less="${i}" aria-label="Less time for step ${i + 1}">−</button><output id="sec-${i}">${secs[i]}s</output><button class="btn" data-more="${i}" aria-label="More time for step ${i + 1}">+</button></div></div>`).join('')}</div>`;
}
function bindTimes(el, w, secs) {
  const types = [...w.steps.map(s => s.type), 'retention'];
  const show = i => {
    const o = Engine.times(types[i]);
    el.querySelector('#sec-' + i).textContent = secs[i] + 's';
    el.querySelector(`[data-less="${i}"]`).disabled = secs[i] <= o[0];
    el.querySelector(`[data-more="${i}"]`).disabled = secs[i] >= o.at(-1);
  };
  secs.forEach((_, i) => {
    show(i);
    el.querySelector(`[data-less="${i}"]`).onclick = () => { secs[i] = Engine.times(types[i]).filter(n => n < secs[i]).at(-1); show(i); };
    el.querySelector(`[data-more="${i}"]`).onclick = () => { secs[i] = Engine.times(types[i]).find(n => n > secs[i]); show(i); };
  });
}

/* ---------- Navigation. A place is a small object such as {v:'item', id:'energy'} ---------- */
function go(to, replace) {
  history[replace ? 'replaceState' : 'pushState'](to, '');
  render(to);
}
window.addEventListener('popstate', e => {
  if (closeDialog) { closeDialog(null); if (RUN) { history.pushState({ v: 'run' }, ''); return; } }
  if (RUN) {
    if (RUN.phase === 'countdown') leaveRun();
    else { history.pushState({ v: 'run' }, ''); return askStop(); }
  }
  render(e.state || { v: 'start' });
});
let drawn = 0;
async function render(at) {
  const mine = ++drawn;
  let s = VIEWS[at.v] ? await VIEWS[at.v](at) : null;
  if (mine !== drawn) return;
  if (!s) { at = { v: 'start' }; history.replaceState(at, ''); s = VIEWS.start(); }
  const crumbs = s.crumbs || [];
  $('#pane').innerHTML = (crumbs.length ? `<nav class="crumbs" aria-label="Where you are">${crumbs.map(([l, to]) => to
    ? `<button class="crumb" data-go='${esc(JSON.stringify(to))}'>${esc(l)}</button><span class="sep">›</span>` : `<span class="crumb current" aria-current="page">${esc(l)}</span>`).join('')}</nav>` : '') + s.html;
  $$('.tabbar button').forEach(b => { const on = b.dataset.tab === s.tab; b.classList.toggle('active', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  $('#pane').querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(JSON.parse(b.dataset.go)));
  if (s.bind) s.bind($('#pane'));
  window.scrollTo(0, 0);
}
const redraw = () => render(history.state || { v: 'start' });
const roundButton = (label, attrs) => `<div class="start"><button class="tap-btn start-btn" ${attrs}><b>${label}</b></button></div>`;

const NEW_DRAFT = () => ({ name: '', steps: [], cycles: 0, rounds: 0 });
let draft = Object.assign(NEW_DRAFT(), read(DRAFT, {}));
const keepDraft = () => write(DRAFT, draft);

/* The breathwork chosen in Start, with its level or changed times */
function chosen(at) {
  const w = getWork(at.id);
  if (!w) return null;
  const lv = at.lv || 0, secs = at.secs || levelsOf(w)[lv];
  if (!secs) return null;
  return { ...withSecs(w, secs), level: lv, cycles: at.cycles || w.cycles, rounds: at.rounds || w.rounds };
}
const START = ['Start', { v: 'start' }], PICK = ['Choose', { v: 'pick' }], BREATH = ['Breathwork', { v: 'breath' }], LIB = ['Library', { v: 'library' }];
const last = l => [l];

const VIEWS = {
  /* ===== Start ===== */
  start: () => ({ tab: 'start', html: roundButton('Start Session', `data-go='{"v":"pick"}'`) }),

  pick: () => ({
    tab: 'start', crumbs: [START, last('Choose')],
    html: `<h2 class="page-title">What do you want to do?</h2><div class="gallery two">
      ${tile(`data-go='{"v":"breath"}'`, `<img class="pick-img" src="assets/lungs-full.webp" alt=""><strong>Breathwork</strong><small>${plural(allWorks().length, 'session')}</small>`)}
      ${tile(`data-go='{"v":"relax"}'`, `<img class="pick-img" src="assets/logo.webp" alt=""><strong>Relaxation</strong><small>Your MP3 recordings</small>`)}</div>`
  }),

  breath: () => ({
    tab: 'start', crumbs: [START, PICK, last('Breathwork')],
    html: `<h2 class="page-title">Choose your breathwork</h2><div class="gallery works">${allWorks().map(w => workTile(w, { v: 'work', id: w.id })).join('')}</div>`
  }),

  work: at => {
    const p = chosen(at), w = getWork(at.id);
    if (!p) return null;
    const lv = levelsOf(w);
    return {
      tab: 'start', crumbs: [START, PICK, BREATH, last(w.name)],
      html: `<h2 class="page-title">${esc(w.name)}</h2>${previewOf(p)}
        ${lv.length > 1 ? `<h3 class="sub">Level</h3>${chips(lv.map((_, i) => i), at.lv || 0, 'data-lv', i => 'Level ' + (i + 1))}` : ''}
        ${stepList(p)}
        <div class="startbar"><button class="btn primary wide" id="next">Continue</button><button class="btn wide" id="custom">Customize the times</button></div>`,
      bind: el => {
        el.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => go({ v: 'work', id: w.id, lv: +b.dataset.lv }, true));
        el.querySelector('#next').onclick = () => go({ v: 'cycles', id: w.id, lv: at.lv || 0 });
        el.querySelector('#custom').onclick = () => go({ v: 'custom', id: w.id, lv: at.lv || 0 });
      }
    };
  },

  custom: at => {
    const p = chosen(at);
    if (!p) return null;
    const secs = secsOf(p);
    return {
      tab: 'start', crumbs: [START, PICK, BREATH, [p.name, { v: 'work', id: at.id, lv: at.lv }], last('Customize')],
      html: `<h2 class="page-title">Times for this session</h2><p class="muted">The saved breathwork stays the same.</p>${timesEditor(p, secs)}
        <div class="startbar"><button class="btn primary wide" id="next">Continue</button></div>`,
      bind: el => { bindTimes(el, p, secs); el.querySelector('#next').onclick = () => { history.replaceState({ ...at, secs }, ''); go({ v: 'cycles', id: at.id, lv: at.lv, secs }); }; }
    };
  },

  cycles: at => {
    const p = chosen(at);
    if (!p) return null;
    const list = [...new Set([p.cycles, ...CYCLES])].sort((a, b) => a - b);
    return {
      tab: 'start', crumbs: [START, PICK, BREATH, [p.name, { v: 'work', id: at.id, lv: at.lv }], last('Breath cycles')],
      html: `<h2 class="page-title">How many breath cycles?</h2><p class="muted">One cycle takes ${secText(Engine.cycleSec(p))}.</p>${chips(list, p.cycles, 'data-n')}`,
      bind: el => el.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { history.replaceState({ ...at, cycles: +b.dataset.n }, ''); go({ ...at, v: 'rounds', cycles: +b.dataset.n }); })
    };
  },

  rounds: at => {
    const p = chosen(at);
    if (!p) return null;
    return {
      tab: 'start', crumbs: [START, PICK, BREATH, [p.name, { v: 'work', id: at.id, lv: at.lv }], ['Breath cycles', { ...at, v: 'cycles' }], last('Rounds')],
      html: `<h2 class="page-title">How many rounds?</h2>${chips(ROUNDS, p.rounds, 'data-n')}
        <div class="gallery facts"><div class="tile"><small>Breath cycles</small><strong>${p.cycles} per round</strong></div>
        <div class="tile"><small>Rounds</small><strong>${p.rounds}</strong></div><div class="tile"><small>Total time</small><strong>${mmss(Engine.totalSec(p))}</strong></div></div>
        <div class="startbar"><button class="btn primary big wide" id="start">Start session</button></div>`,
      bind: el => {
        el.querySelectorAll('[data-n]').forEach(b => b.onclick = () => go({ ...at, rounds: +b.dataset.n }, true));
        el.querySelector('#start').onclick = () => startRun(p);
      }
    };
  },

  done: at => {
    const s = DB.sessions.find(x => x.id === at.sid);
    if (!s) return null;
    return {
      tab: 'start',
      html: `<div class="finished"><img src="assets/logo.webp" alt="" width="150" height="150"><h2 class="page-title">${s.status === 'Complete' ? 'Session complete' : 'Session saved as incomplete'}</h2>
        <p class="muted">${esc(s.name)}, ${mmss(s.done)}${s.status === 'Complete' ? '' : ' of ' + mmss(s.total)}</p>
        <button class="btn primary wide" data-go='{"v":"start"}'>Done</button><button class="btn wide" data-go='{"v":"activity"}'>See my activity</button></div>`
    };
  },

  relax: () => relaxGallery('start', [START, PICK, last('Relaxation')], 'Choose your relaxation'),

  track: async at => {
    const t = await Tracks.get(at.id).catch(() => null);
    if (!t) return null;
    const fromLib = at.from === 'library';
    return {
      tab: fromLib ? 'library' : 'start',
      crumbs: fromLib ? [LIB, ['Relaxation', { v: 'library', kind: 'relax' }], last(t.name)] : [START, PICK, ['Relaxation', { v: 'relax' }], last(t.name)],
      html: `<h2 class="page-title center">${esc(t.name)}</h2><p class="muted center">${t.secs ? mmss(t.secs) : ''}</p>${roundButton('Start session', 'id="start"')}
        ${fromLib ? '<div class="row"><button class="btn" id="rename">Rename</button><button class="btn danger" id="del">Delete</button></div>' : ''}`,
      bind: el => {
        el.querySelector('#start').onclick = () => startRun({ kind: 'relax', ...t });
        if (!fromLib) return;
        el.querySelector('#rename').onclick = async () => { const name = await askName('Rename', t.name); if (name) { await Tracks.put({ ...t, name }); redraw(); } };
        el.querySelector('#del').onclick = async () => { if (await confirmBox(`Delete “${t.name}”?`, 'The recording is removed from this device. Past sessions stay in your activity.', 'Delete', 'Keep it')) { await Tracks.del(t.id); go({ v: 'library', kind: 'relax' }, true); } };
      }
    };
  },

  /* ===== Create ===== */
  create: () => ({
    tab: 'create', html: roundButton('Create Breathwork session', 'id="new"'),
    bind: el => el.querySelector('#new').onclick = async () => {
      if (draft.steps.length && !await dialog(`<h2>Continue where you left off?</h2><p class="confirm-text">“${esc(draft.name)}” has ${plural(draft.steps.length, 'step')} and is not saved yet.</p>
        <div class="row"><button class="btn" data-fresh>Start over</button><button class="btn primary" data-cont autofocus>Continue it</button></div>`, (m, done) => {
        m.querySelector('[data-cont]').onclick = () => done('go');
        m.querySelector('[data-fresh]').onclick = () => { draft = NEW_DRAFT(); keepDraft(); done('go'); };
      })) return;
      go({ v: draft.steps.length ? 'step' : 'name' });
    }
  }),

  name: () => ({
    tab: 'create', crumbs: [['Create', { v: 'create' }], last('Name')],
    html: `<h2 class="page-title">Name your breathwork</h2><form class="card"><label>Name<input id="name" maxlength="40" autocomplete="off" value="${esc(draft.name)}" required></label><button class="btn primary wide">Continue</button></form>`,
    bind: el => {
      const i = el.querySelector('#name');
      i.focus();
      el.querySelector('form').onsubmit = e => { e.preventDefault(); if (!i.value.trim()) return; draft.name = i.value.trim(); keepDraft(); go({ v: 'step' }); };
    }
  }),

  step: () => {
    if (!draft.name) return null;
    const n = draft.steps.length, types = Engine.nextTypes(draft.steps), ok = Engine.canFinish(draft.steps);
    const lungs = Engine.lungsAfter(draft.steps);
    const sub = { in: 'Fill the lungs', top: 'One more sip of air', hold: lungs === 'empty' ? 'Lungs empty' : 'Lungs full', out: 'Empty the lungs' };
    const pic = { in: 'in', top: 'top', out: 'out', hold: lungs === 'empty' ? 'empty' : 'full' };
    return {
      tab: 'create', crumbs: [['Create', { v: 'create' }], [draft.name, { v: 'name' }], last('Steps')],
      html: `${n ? `<ol class="steplist">${draft.steps.map((s, i) => `<li><span>${LABEL[s.type]}</span><strong>${secText(s.sec)}</strong>${i === n - 1 ? '<button class="btn small" id="undo">Remove</button>' : ''}</li>`).join('')}</ol>` : ''}
        <h2 class="page-title">${types.length ? `Step ${n + 1}: ${n ? 'what comes next?' : 'how does it begin?'}` : 'That is the most steps a cycle can have'}</h2>
        <div class="gallery types-row">${types.map(t => `<button class="tile-card type" data-type="${t}" aria-pressed="false"><img src="assets/step-${pic[t]}.webp" alt=""><strong>${LABEL[t]}</strong><small>${sub[t]}</small></button>`).join('')}</div>
        <div id="time"></div>
        ${n ? `<div class="finishbar"><button class="btn primary wide" id="finish" ${ok ? '' : 'disabled'}>${ok ? 'Finish steps' : 'Add a breath in and a breath out to finish'}</button></div>` : ''}`,
      bind: el => {
        el.querySelectorAll('[data-type]').forEach(b => b.onclick = () => {
          el.querySelectorAll('[data-type]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
          const t = b.dataset.type, box = el.querySelector('#time');
          box.innerHTML = `<h3 class="sub">${LABEL[t]} for how many seconds?</h3>${chips(Engine.times(t), null, 'data-sec')}`;
          box.querySelectorAll('[data-sec]').forEach(c => c.onclick = () => { draft.steps.push({ type: t, sec: +c.dataset.sec }); keepDraft(); redraw(); });
          box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
        if (!n) return;
        el.querySelector('#undo').onclick = () => { draft.steps.pop(); keepDraft(); redraw(); };
        el.querySelector('#finish').onclick = () => go({ v: 'newcycles' });
      }
    };
  },

  newcycles: () => newCount('Breath cycles', 'How many breath cycles in a round?', CYCLES, 'cycles', 'newrounds'),
  newrounds: () => newCount('Rounds', 'How many rounds?', ROUNDS, 'rounds', 'review'),

  review: () => {
    if (!Engine.canFinish(draft.steps) || !draft.cycles || !draft.rounds) return null;
    const p = { ...draft, retention: 0 };
    return {
      tab: 'create', crumbs: [['Create', { v: 'create' }], [draft.name, { v: 'name' }], ['Steps', { v: 'step' }], last('Save')],
      html: `<h2 class="page-title">Ready to save?</h2>${previewSvg(p)}<p class="muted center">Total time ${mmss(Engine.totalSec(p))}</p>
        <div class="startbar"><button class="btn primary big wide" id="save">Save breathwork</button></div>`,
      bind: el => el.querySelector('#save').onclick = () => {
        const w = { id: newId(), name: draft.name, steps: draft.steps, cycles: draft.cycles, rounds: draft.rounds, retention: 0, createdAt: Date.now() };
        DB.works.unshift(w); save(); draft = NEW_DRAFT(); keepDraft();
        toast('Saved to your library.'); go({ v: 'item', id: w.id }, true);
      }
    };
  },

  /* ===== Library ===== */
  library: async at => {
    const relax = at.kind === 'relax';
    const sw = `<div class="switch"><button class="btn${relax ? '' : ' active'}" data-kind="breath">Breathwork</button><button class="btn${relax ? ' active' : ''}" data-kind="relax">Relaxation</button></div>`;
    const g = relax ? await relaxGallery('library', null, '') : { html: `<div class="gallery works">${allWorks().map(w => workTile(w, { v: 'item', id: w.id })).join('')}</div>` };
    return {
      tab: 'library', html: `<h2 class="page-title">Library</h2>${sw}${g.html}<button class="btn ghost wide" id="move">Copy my data to another device</button>`,
      bind: el => {
        if (g.bind) g.bind(el);
        el.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => go({ v: 'library', kind: b.dataset.kind }, true));
        el.querySelector('#move').onclick = moveData;
      }
    };
  },

  item: at => {
    const w = getWork(at.id);
    if (!w) return null;
    const lv = levelsOf(w), n = Math.min(at.lv || 0, lv.length - 1), mine = DB.works.includes(w), p = { ...withSecs(w, lv[n]), level: n };
    return {
      tab: 'library', crumbs: [LIB, last(w.name)],
      html: `<h2 class="page-title">${esc(w.name)}</h2>${previewOf(p)}
        <h3 class="sub">Levels</h3><div class="chips">${lv.map((_, i) => `<button class="chip${i === n ? ' on' : ''}" data-lv="${i}" aria-pressed="${i === n}">Level ${i + 1}</button>`).join('')}<button class="chip add" id="add">Add level</button></div>
        ${stepList(p)}
        <div class="startbar"><button class="btn primary wide" id="start">Start this breathwork</button></div>
        <div class="row">${n || mine ? '<button class="btn" id="edit">Edit times</button>' : ''}${n ? `<button class="btn danger" id="dellv">Delete level ${n + 1}</button>` : ''}
        ${mine ? '<button class="btn" id="rename">Rename</button><button class="btn danger" id="del">Delete breathwork</button>' : ''}</div>`,
      bind: el => {
        const on = (id, f) => { const b = el.querySelector(id); if (b) b.onclick = f; };
        el.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => go({ ...at, lv: +b.dataset.lv }, true));
        on('#add', () => go({ v: 'level', id: w.id, from: n }));
        on('#edit', () => go({ v: 'level', id: w.id, edit: n }));
        on('#start', () => go({ v: 'cycles', id: w.id, lv: n }));
        on('#dellv', async () => { if (await confirmBox(`Delete level ${n + 1}?`, 'Later levels move down by one. Past sessions stay in your activity.', 'Delete', 'Keep it')) { DB.levels[w.id].splice(n - 1, 1); save(); go({ ...at, lv: n - 1 }, true); } });
        on('#rename', async () => { const v = await askName('Rename breathwork', w.name); if (v) { w.name = v; save(); redraw(); } });
        on('#del', async () => { if (await confirmBox(`Delete “${w.name}”?`, 'All its levels are deleted too. Past sessions stay in your activity.', 'Delete', 'Keep it')) { DB.works = DB.works.filter(x => x !== w); delete DB.levels[w.id]; save(); go({ v: 'library' }, true); } });
      }
    };
  },

  level: at => {
    const w = getWork(at.id), editing = at.edit !== undefined;
    if (!w) return null;
    const lv = levelsOf(w), secs = [...(lv[editing ? at.edit : at.from] || lv[0])], title = editing ? `Edit level ${at.edit + 1}` : `Add level ${lv.length + 1}`;
    return {
      tab: 'library', crumbs: [LIB, [w.name, { v: 'item', id: w.id, lv: editing ? at.edit : at.from }], last(title)],
      html: `<h2 class="page-title">${title}</h2><p class="muted">Set the time of each step.</p>${timesEditor(w, secs)}
        <div class="startbar"><button class="btn primary wide" id="save">${editing ? 'Save changes' : 'Save level'}</button></div>`,
      bind: el => {
        bindTimes(el, w, secs);
        el.querySelector('#save').onclick = () => {
          const n = editing ? at.edit : lv.length;
          if (!n) w.steps = w.steps.map((s, i) => ({ type: s.type, sec: secs[i] }));
          else (DB.levels[w.id] ||= [])[n - 1] = secs;
          save(); toast(editing ? 'Changes saved.' : `Level ${n + 1} saved.`);
          go({ v: 'item', id: w.id, lv: n }, true);
        };
      }
    };
  },

  /* ===== Activity: calendar, then the day, then the session ===== */
  activity: at => {
    const now = new Date(), [y, mo] = at.month || [now.getFullYear(), now.getMonth()], first = new Date(y, mo, 1), byDay = {};
    DB.sessions.forEach(s => (byDay[dayKey(new Date(s.at))] ||= []).push(s));
    let cells = DOW.map(d => `<div class="dow">${d}</div>`).join('') + '<div></div>'.repeat(first.getDay());
    for (let d = 1, n = new Date(y, mo + 1, 0).getDate(); d <= n; d++) {
      const key = dayKey(new Date(y, mo, d)), list = byDay[key] || [];
      const names = list.length === 1 ? list[0].name : list.length + ' sessions';
      cells += `<div class="day${list.length ? ' has' : ''}"${key === dayKey(now) ? ' aria-current="date"' : ''}><div class="day-num">${d}</div>
        ${list.length ? `<button class="day-single" data-day="${key}" aria-label="${d}: ${esc(names)}"><span class="day-text">${esc(names)}</span><span class="day-count" aria-hidden="true">${list.length}</span></button>` : ''}</div>`;
    }
    const inMonth = DB.sessions.filter(s => { const t = new Date(s.at); return t.getFullYear() === y && t.getMonth() === mo; });
    return {
      tab: 'activity',
      html: `<div class="cal-head"><button class="btn small" data-prev aria-label="Previous month">‹</button><strong>${first.toLocaleString(undefined, { month: 'long', year: 'numeric' })}</strong><button class="btn small" data-next aria-label="Next month">›</button></div>
        <div class="cal">${cells}</div><p class="muted note">${inMonth.length ? `${plural(inMonth.length, 'session')} this month, ${mmss(inMonth.reduce((n, s) => n + s.done, 0))} in total.` : 'No sessions this month.'}</p>`,
      bind: el => {
        const turn = n => { const m = new Date(y, mo + n, 1); go({ v: 'activity', month: [m.getFullYear(), m.getMonth()] }, true); };
        el.querySelector('[data-prev]').onclick = () => turn(-1);
        el.querySelector('[data-next]').onclick = () => turn(1);
        el.querySelectorAll('[data-day]').forEach(b => b.onclick = () => go({ v: 'day', key: b.dataset.day }));
      }
    };
  },

  day: at => {
    const list = DB.sessions.filter(s => dayKey(new Date(s.at)) === at.key).sort((a, b) => a.at - b.at);
    return {
      tab: 'activity', crumbs: [activityCrumb(at.key), last(dayLabel(at.key))],
      html: `<h2 class="page-title">${dayLabel(at.key)}</h2>${list.map(s => `<button class="item" data-go='${esc(JSON.stringify({ v: 'session', sid: s.id }))}'>
        <span><strong>${esc(s.name)}</strong><small>${timeOf(s)}, ${mmss(s.done)}${s.level ? ', level ' + (s.level + 1) : ''}</small></span>${status(s)}</button>`).join('') || '<p class="empty">No sessions on this day.</p>'}`
    };
  },

  session: at => {
    const s = DB.sessions.find(x => x.id === at.sid);
    if (!s) return null;
    const key = dayKey(new Date(s.at)), fact = (k, v) => `<div class="tile"><small>${k}</small><strong>${v}</strong></div>`, relax = s.kind === 'relax';
    return {
      tab: 'activity', crumbs: [activityCrumb(key), [dayLabel(key), { v: 'day', key }], last(s.name)],
      html: `<div class="title-row"><h2 class="page-title">${esc(s.name)}</h2>${status(s)}</div>${relax ? '' : previewOf(s)}
        <div class="gallery facts">${fact('Started', timeOf(s))}${fact('Time', s.status === 'Complete' ? mmss(s.done) : `${mmss(s.done)} of ${mmss(s.total)}`)}
        ${relax ? '' : fact('Breath cycles', s.status === 'Complete' ? s.cycles * s.rounds : `${s.cyclesDone} of ${s.cycles * s.rounds}`) + fact('Rounds', s.rounds) + fact('Level', (s.level || 0) + 1)}</div>
        ${relax ? '' : stepList(s) + (getWork(s.workId) ? '<div class="startbar"><button class="btn primary wide" id="again">Do this session again</button></div>' : '')}`,
      bind: el => { const b = el.querySelector('#again'); if (b) b.onclick = () => go({ v: 'rounds', id: s.workId, lv: s.level, secs: secsOf(s), cycles: s.cycles, rounds: s.rounds }); }
    };
  }
};
const status = s => `<span class="status ${s.status === 'Complete' ? 'done' : 'warn'}">${s.status === 'Complete' ? 'Complete' : 'Incomplete'}</span>`;
const timeOf = s => new Date(s.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const dayLabel = k => keyDate(k).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
const activityCrumb = k => { const d = keyDate(k); return ['Activity', { v: 'activity', month: [d.getFullYear(), d.getMonth()] }]; };

function newCount(crumb, title, list, field, next) {
  if (!Engine.canFinish(draft.steps)) return null;
  return {
    tab: 'create', crumbs: [['Create', { v: 'create' }], [draft.name, { v: 'name' }], ['Steps', { v: 'step' }], last(crumb)],
    html: `<h2 class="page-title">${title}</h2>${chips(list, draft[field], 'data-n')}`,
    bind: el => el.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { draft[field] = +b.dataset.n; keepDraft(); go({ v: next }); })
  };
}

/* ---------- Relaxation recordings ---------- */
async function relaxGallery(tab, crumbs, title) {
  let list = [], fail = false;
  try { list = await Tracks.all(); } catch (_) { fail = true; }
  return {
    tab, crumbs,
    html: `${title ? `<h2 class="page-title">${title}</h2>` : ''}${fail ? '<p class="error">Recordings cannot be stored in this browser. Private browsing can cause this.</p>' : ''}
      <div class="gallery">${list.map(t => tile(`data-go='${esc(JSON.stringify({ v: 'track', id: t.id, from: tab }))}'`, `<strong>${esc(t.name)}</strong><small>${t.secs ? mmss(t.secs) : 'MP3'}</small>`)).join('')}</div>
      ${list.length || fail ? '' : '<p class="empty">No relaxations yet. Add an MP3 from this device and it will be ready here, even offline.</p>'}
      <label class="btn wide addfile">Add an MP3<input type="file" id="mp3" accept="audio/*,.mp3" multiple></label>`,
    bind: el => el.querySelector('#mp3').onchange = async e => {
      let n = 0;
      for (const f of e.target.files) {
        const secs = await audioLength(f);
        if (!secs) { toast(`“${f.name}” is not a sound file this device can play.`); continue; }
        try { await Tracks.put({ id: newId(), name: f.name.replace(/\.\w+$/, '').replace(/_/g, ' ').slice(0, 60), secs, blob: f, addedAt: Date.now() }); n++; }
        catch (_) { toast('This recording could not be saved. The storage on this device may be full.'); }
      }
      if (n) { toast(n === 1 ? 'Relaxation added.' : `${n} relaxations added.`); redraw(); }
    }
  };
}
const audioLength = f => new Promise(ok => {
  const url = URL.createObjectURL(f), a = new Audio(), end = v => { URL.revokeObjectURL(url); ok(v); };
  a.preload = 'metadata'; a.onloadedmetadata = () => end(isFinite(a.duration) ? a.duration : 1); a.onerror = () => end(0); a.src = url;
});

/* ---------- Copying data to another device ---------- */
const moveData = () => dialog(`<h2>Copy my data to another device</h2>
  <p class="muted">Your breathworks, levels and sessions are kept on this device. Copy them here, then paste them in the app on your other device. MP3s are not included.</p>
  <button class="btn primary wide" id="copy">Copy my data</button>
  <label>Paste data from your other device<textarea id="paste" rows="4" spellcheck="false"></textarea></label><p class="error" id="move-err" role="alert"></p>
  <div class="row"><button class="btn" data-close>Close</button><button class="btn primary" id="add-data">Add pasted data</button></div>`, (m, done) => {
  m.querySelector('#copy').onclick = async () => {
    try { await navigator.clipboard.writeText(exportData()); toast('Copied. Paste it in the app on your other device.'); }
    catch (_) { const t = m.querySelector('#paste'); t.value = exportData(); t.select(); m.querySelector('#move-err').textContent = 'Copying was blocked. Copy the selected text below instead.'; }
  };
  m.querySelector('#add-data').onclick = () => {
    try { const n = importData(m.querySelector('#paste').value); done(); toast(n ? `Added ${plural(n, 'item')}.` : 'Everything was already here.'); redraw(); }
    catch (_) { m.querySelector('#move-err').textContent = 'This is not data from the breathwork app. Copy it again on your other device and paste all of it.'; }
  };
});

/* ---------- Installing ---------- */
let installPrompt = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installButton = () => $('#install').classList.toggle('hidden', standalone() || window.top !== window || !(installPrompt || isIOS()));
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; installButton(); });
window.addEventListener('appinstalled', () => { installPrompt = null; installButton(); });
$('#install').onclick = async () => {
  if (installPrompt) { const p = installPrompt; installPrompt = null; p.prompt(); await p.userChoice; return installButton(); }
  dialog(`<h2>Install on iPhone or iPad</h2><ol class="steps"><li>Open this page in Safari.</li><li>Tap the <b>Share</b> button.</li><li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>
    <div class="row"><button class="btn primary" data-close>Got it</button></div>`);
};

/* ---------- Start-up ---------- */
$$('.tabbar button').forEach(b => b.onclick = () => go({ v: b.dataset.tab }));
if ('serviceWorker' in navigator && window.top === window) navigator.serviceWorker.register('sw.js').catch(() => {});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
installButton();
const cut = read(RUNNING, null);
if (cut && cut.id) {
  if (!DB.sessions.some(s => s.id === cut.id)) { DB.sessions.push(cut); save(); toast('Your last session was interrupted. It is saved as incomplete.'); }
  write(RUNNING, null);
}
render(history.state && VIEWS[history.state.v] ? history.state : { v: 'start' });
