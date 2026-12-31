/***** Breathing rules and timing. No screens here, so it can be tested on its own (tests/engine.test.js).
A step is {type, sec}. Types: in (breathe in), top (top-off breath), hold, out (breathe out). *****/
(function (root) {
  const EXPAND = 1.3;        /* a top-off breath makes the lungs 30% larger */
  const SHRINK_SEC = 1;      /* breathing out brings them back to normal size within 1 second */
  const MAX_STEPS = 12;

  /* What the lungs hold after these steps: empty, full, or topped (full plus a top-off) */
  function lungsAfter(steps) {
    return steps.reduce((s, x) => ({ in: s === 'topped' ? s : 'full', top: 'topped', out: 'empty' })[x.type] || s,
      steps[0] && steps[0].type === 'out' ? 'full' : 'empty');
  }

  /* Which steps may come next when building a breathwork */
  function nextTypes(steps) {
    if (!steps.length) return ['in', 'out'];
    if (steps.length >= MAX_STEPS) return [];
    const last = steps[steps.length - 1].type, lungs = lungsAfter(steps);
    if (last === 'in') return ['hold', 'top', 'out'];
    if (last === 'top') return ['hold', 'out'];
    if (last === 'out') return ['hold', 'in'];
    return lungs === 'topped' ? ['out'] : lungs === 'full' ? ['top', 'out'] : ['in', 'out'];
  }
  const canFinish = steps => steps.some(s => s.type === 'in') && steps.some(s => s.type === 'out');
  const TEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const times = type => type === 'top' ? [0.5, 1] : type === 'retention' ? [10, 15, 20, 30, 40, 45, 50, 60, 75, 90, 105, 120, 150, 180] : TEN;

  const cycleSec = p => p.steps.reduce((n, s) => n + s.sec, 0);
  const totalSec = p => (cycleSec(p) * p.cycles + (p.retention || 0)) * p.rounds;

  /* Every phase of a whole session, with where the lungs start and end.
     Two breaths in the same direction with no opposite breath between them (for example a cycle that ends with
     "breathe out, hold" and begins with "breathe out") share one filling or emptying, so the lungs never jump. */
  function timeline(p) {
    const list = [];
    for (let round = 1; round <= p.rounds; round++) {
      for (let cycle = 1; cycle <= p.cycles; cycle++)
        p.steps.forEach((s, step) => list.push({ type: s.type, dur: s.sec, round, cycle, step }));
      if (p.retention) list.push({ type: 'hold', retention: true, dur: p.retention, round, cycle: p.cycles, step: p.steps.length });
    }
    /* how much of its shared breath each in/out covers */
    let group = null;
    const groups = [];
    list.forEach(x => {
      if (x.type !== 'in' && x.type !== 'out') return;
      if (!group || group.type !== x.type) groups.push(group = { type: x.type, sum: 0, items: [] });
      group.sum += x.dur; group.items.push(x);
    });
    groups.forEach(g => {
      let done = 0;
      g.items.forEach(x => {
        const a = done / g.sum, b = (done += x.dur) / g.sum;
        x.from = g.type === 'in' ? a : 1 - a;
        x.to = g.type === 'in' ? b : 1 - b;
      });
    });
    let fill = list[0].type === 'out' ? 1 : 0, size = 1, t = 0;
    list.forEach(x => {
      if (x.from === undefined) x.from = x.to = fill;
      fill = x.to;
      x.sizeFrom = size;
      if (x.type === 'top') size = EXPAND;
      if (x.type === 'out') size = 1;
      x.sizeTo = size;
      x.start = t; t += x.dur;
    });
    return list;
  }

  /* The lungs at `sec` seconds into a phase: fill 0..1 and size (1 = normal) */
  function lungsAt(x, sec) {
    const k = Math.min(1, Math.max(0, sec / x.dur));
    const fill = x.from + (x.to - x.from) * k;
    let size = x.sizeFrom;
    if (x.type === 'top') size += (x.sizeTo - x.sizeFrom) * k;
    if (x.type === 'out') size += (x.sizeTo - x.sizeFrom) * Math.min(1, sec / Math.min(SHRINK_SEC, x.dur));
    /* Holding air: a slight pulse that starts and ends at rest. Empty lungs stay still. */
    if (x.type === 'hold' && x.from > 0) {
      const beats = Math.max(1, Math.round(x.dur / 1.5));
      size *= 1 + 0.02 * (1 - Math.cos(2 * Math.PI * beats * k));
    }
    return { fill, size };
  }

  const api = { EXPAND, MAX_STEPS, lungsAfter, nextTypes, canFinish, times, cycleSec, totalSec, timeline, lungsAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
