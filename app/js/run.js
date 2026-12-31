/***** A session in progress: countdown, lungs, sound, stopping *****/
let RUN = null;
const lungImgs = ['empty', 'full'].map(n => { const i = new Image(); i.src = `assets/lungs-${n}.webp`; return i; });
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* Draws the lungs: the dim artwork, with the golden artwork over it up to the fill level */
function drawLungs(cv, fill, ms) {
  const c = cv.getContext('2d'), W = cv.width, H = cv.height, [empty, full] = lungImgs;
  c.clearRect(0, 0, W, H);
  if (empty.complete) c.drawImage(empty, 0, 0, W, H);
  if (fill <= 0 || !full.complete) return;
  if (fill >= 1) return c.drawImage(full, 0, 0, W, H);
  const y = H * (1 - fill), a = calm.matches ? 0 : 7 * Math.min(1, fill * 15, (1 - fill) * 15);
  const surface = () => { for (let x = 0; x <= W; x += 12) c.lineTo(x, y + a * Math.sin(x / 62 + ms / 420) + a * .5 * Math.sin(x / 29 - ms / 310)); };
  c.save();
  c.beginPath(); c.moveTo(0, H); surface(); c.lineTo(W, H); c.closePath(); c.clip();
  c.drawImage(full, 0, 0, W, H);
  c.restore();
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.beginPath(); surface(); c.strokeStyle = 'rgba(255,246,214,.85)'; c.lineWidth = 4; c.stroke();
  c.restore();
}

/* Breath sound: noise shaped into a breath, from the earlier breathwork pages */
let soundOn = read('smpb.sound', true);
function breathSound(run, type, dur) {
  hush(run);
  if (!soundOn || !run.ctx || type === 'hold') return;
  const ctx = run.ctx, t = ctx.currentTime;
  if (!run.noise) {
    run.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = run.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  src.buffer = run.noise; src.loop = true;
  filter.type = 'bandpass'; filter.Q.value = .8;
  const [f1, f2] = { out: [1400, 450], top: [900, 1800], in: [500, 1500] }[type];
  filter.frequency.setValueAtTime(f1, t);
  filter.frequency.linearRampToValueAtTime(f2, t + dur);
  const k = { out: .6, top: 1, in: 1.5 }[type], vol = { out: .3, top: .25, in: .35 }[type], curve = new Float32Array(200);
  for (let i = 0; i < 200; i++) curve[i] = vol * Math.sin(Math.PI * Math.pow(i / 199, k));
  gain.gain.setValueCurveAtTime(curve, t, dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t); src.stop(t + dur + .05);
  run.src = src;
}
function hush(run) { try { if (run.src) run.src.stop(); } catch (_) {} run.src = null; }

let wake = null;
async function keepAwake(on) {
  try {
    if (!on) { if (wake) await wake.release(); wake = null; }
    else if (navigator.wakeLock && !document.hidden) wake = await navigator.wakeLock.request('screen');
  } catch (_) { wake = null; }
}

/* cfg: a breathwork {id, name, level, steps, retention, cycles, rounds, img} or a relaxation {kind:'relax', id, name, blob} */
function startRun(cfg) {
  const relax = cfg.kind === 'relax';
  RUN = { cfg, relax, phase: 'countdown', clock: 0, last: performance.now(), paused: false, i: -1, cycles: 0 };
  if (relax) {
    RUN.url = URL.createObjectURL(cfg.blob);
    RUN.audio = new Audio(RUN.url);
    RUN.audio.onended = () => finishRun(true);
    RUN.audio.onerror = () => { if (RUN && RUN.relax) { leaveRun(); history.back(); toast('This file could not be played.'); } };
    /* The tap allows sound now, so it can start by itself after the countdown */
    const a = RUN.audio; a.muted = true;
    a.play().then(() => { if (RUN && RUN.phase === 'countdown') { a.pause(); a.currentTime = 0; } a.muted = false; }).catch(() => { a.muted = false; });
  } else {
    RUN.list = Engine.timeline(cfg);
    RUN.total = Engine.totalSec(cfg);
    try { RUN.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {}
  }
  history.pushState({ v: 'run' }, '');
  const first = relax ? '' : `First: ${LABEL[cfg.steps[0].type].toLowerCase()} for ${secText(cfg.steps[0].sec)}`;
  $('#run').innerHTML = `
    <div class="run-head"><p class="run-name">${esc(cfg.name)}</p><p class="muted" id="run-where">${first}</p></div>
    <div class="lungs-box"><div class="halo" id="halo"></div>${relax ? '<img class="run-logo" src="assets/logo.webp" alt="">' : '<canvas id="lungs" width="720" height="722" role="img" aria-label="Lungs"></canvas>'}</div>
    <p class="run-label" id="run-label" aria-live="polite">Get ready</p>
    <div class="timer" id="run-count">10</div>
    <div class="run-foot"><div class="bar"><div class="fill" id="run-bar"></div></div><p class="muted" id="run-left">${relax ? '' : 'Total ' + mmss(RUN.total)}</p>
    <div class="row">${relax ? '<button class="btn" id="run-pause" disabled>Pause</button>' : `<button class="btn" id="run-sound" aria-pressed="${soundOn}">${soundOn ? 'Sound on' : 'Sound off'}</button>`}
      <button class="btn danger" id="run-stop">Stop</button></div></div>`;
  $('#run').classList.remove('hidden');
  document.body.classList.add('in-session');
  $('#run-stop').onclick = askStop;
  if (relax) $('#run-pause').onclick = () => pauseRun(!RUN.paused);
  else {
    $('#run-sound').onclick = e => {
      soundOn = !soundOn; write('smpb.sound', soundOn);
      e.target.textContent = soundOn ? 'Sound on' : 'Sound off'; e.target.setAttribute('aria-pressed', soundOn);
      if (!soundOn) hush(RUN);
    };
    paintLungs(cfg.steps[0].type === 'out' ? 1 : 0, 1, 0);
  }
  keepAwake(true);
  RUN.raf = requestAnimationFrame(frame);
}

function paintLungs(fill, size, ms) {
  const cv = $('#lungs');
  drawLungs(cv, fill, ms);
  cv.style.transform = `scale(${size})`;
  cv.dataset.fill = fill.toFixed(3); cv.dataset.size = size.toFixed(3);
  $('#halo').style.opacity = (.12 + fill * .6).toFixed(3);
  $('#halo').style.transform = `scale(${size})`;
}
const setText = (sel, t) => { const e = $(sel); if (e.textContent !== t) e.textContent = t; };

function frame(now) {
  const r = RUN;
  if (!r) return;
  r.raf = requestAnimationFrame(frame);
  const dt = (now - r.last) / 1000; r.last = now;
  if (r.paused) return;
  if (r.phase === 'countdown') {
    r.clock += Math.min(1, Math.max(0, dt));
    if (r.clock < 10) return setText('#run-count', String(Math.ceil(10 - r.clock)));
    r.phase = 'on'; r.clock = 0; r.startedAt = Date.now();
    if (r.relax) {
      $('#run-pause').disabled = false; setText('#run-label', 'Relax');
      r.audio.play().catch(() => { r.paused = true; setText('#run-pause', 'Play'); });
    }
  } else if (!r.relax) r.clock += Math.min(1, Math.max(0, dt));

  if (r.relax) {
    const a = r.audio, left = isFinite(a.duration) ? a.duration - a.currentTime : 0;
    r.clock = a.currentTime; r.total = isFinite(a.duration) ? a.duration : r.cfg.secs || 0;
    setText('#run-count', mmss(Math.ceil(left)));
    $('#run-bar').style.width = (r.total ? r.clock / r.total * 100 : 0) + '%';
    $('#halo').style.opacity = .4 + (calm.matches ? 0 : .2 * Math.sin(now / 2000));
  } else {
    let i = Math.max(0, r.i);
    while (i < r.list.length && r.clock >= r.list[i].start + r.list[i].dur - 1e-9) i++;
    if (i >= r.list.length) return finishRun(true);
    const x = r.list[i], at = Math.max(0, r.clock - x.start);
    if (i !== r.i) {
      r.i = i;
      r.cycles = (x.round - 1) * r.cfg.cycles + (x.retention ? r.cfg.cycles : x.cycle - 1);
      setText('#run-label', x.retention ? 'Breath retention' : LABEL[x.type]);
      setText('#run-where', (r.cfg.rounds > 1 ? `Round ${x.round} of ${r.cfg.rounds}, ` : '') +
        (x.retention ? 'lungs empty' : `${r.cfg.rounds > 1 ? 'breath' : 'Breath'} ${x.cycle} of ${r.cfg.cycles}`));
      breathSound(r, x.type, Math.max(.1, x.dur - at));
    }
    const L = Engine.lungsAt(x, at);
    paintLungs(L.fill, L.size, now);
    setText('#run-count', String(Math.max(1, Math.ceil(x.dur - at - .001))));
    $('#run-bar').style.width = r.clock / r.total * 100 + '%';
    setText('#run-left', mmss(Math.ceil(r.total - r.clock)) + ' left');
  }
  /* If the phone closes the app, this is saved as an incomplete session the next time it opens */
  if (now - (r.savedAt || 0) > 2000) { r.savedAt = now; write(RUNNING, record('Incomplete')); }
}

function pauseRun(on) {
  const r = RUN;
  if (!r) return;
  r.paused = on; r.last = performance.now();
  if (r.relax) {
    if (r.phase === 'on') on ? r.audio.pause() : r.audio.play().catch(() => {});
    setText('#run-pause', on ? 'Play' : 'Pause');
  } else if (r.ctx) on ? r.ctx.suspend() : r.ctx.resume();
}

function record(status) {
  const { cfg, relax } = RUN;
  return {
    id: RUN.id ||= newId(), kind: relax ? 'relax' : 'breath', workId: cfg.id, name: cfg.name, at: RUN.startedAt, status,
    done: Math.round(RUN.clock), total: Math.round(RUN.total || 0),
    ...(relax ? {} : { level: cfg.level || 0, img: cfg.img || '', steps: cfg.steps, retention: cfg.retention, cycles: cfg.cycles, rounds: cfg.rounds, cyclesDone: RUN.cycles })
  };
}

async function askStop() {
  if (!RUN || RUN.asking) return;
  if (RUN.phase === 'countdown') { leaveRun(); return history.back(); }
  const r = RUN, was = r.paused;
  r.asking = true; pauseRun(true);
  const stop = await confirmBox('Stop this session?', 'It will be saved as incomplete in your activity.', 'Stop and save', 'Keep going');
  r.asking = false;
  if (RUN !== r) return;
  if (stop) finishRun(false); else if (!was) pauseRun(false);
}

function finishRun(complete) {
  if (!RUN) return;
  if (complete) { RUN.clock = RUN.total || RUN.clock; if (!RUN.relax) RUN.cycles = RUN.cfg.cycles * RUN.cfg.rounds; }
  const s = record(complete ? 'Complete' : 'Incomplete');
  DB.sessions.push(s); save(); write(RUNNING, null);
  leaveRun();
  go({ v: 'done', sid: s.id }, true);
}
function leaveRun() {
  const r = RUN;
  RUN = null;
  if (!r) return;
  cancelAnimationFrame(r.raf); hush(r);
  if (r.ctx) r.ctx.close().catch(() => {});
  if (r.audio) { r.audio.onerror = r.audio.onended = null; r.audio.pause(); r.audio.removeAttribute('src'); URL.revokeObjectURL(r.url); }
  write(RUNNING, null); keepAwake(false);
  $('#run').classList.add('hidden'); $('#run').innerHTML = '';
  document.body.classList.remove('in-session');
}

/* Leaving the app pauses a breathwork, so no breaths are missed. A relaxation keeps playing. */
document.addEventListener('visibilitychange', async () => {
  if (!RUN) return;
  if (!document.hidden) return keepAwake(true);
  if (RUN.relax || RUN.phase !== 'on' || RUN.asking) return;
  const r = RUN;
  write(RUNNING, record('Incomplete'));
  r.asking = true; pauseRun(true);
  const stop = await confirmBox('Session paused', 'You left the app during your session.', 'Stop and save', 'Continue');
  r.asking = false;
  if (RUN !== r) return;
  stop ? finishRun(false) : pauseRun(false);
});
