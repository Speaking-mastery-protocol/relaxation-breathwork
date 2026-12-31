const test = require('node:test'), assert = require('node:assert/strict');
const E = require('../app/js/engine.js');
const S = (...a) => a.map(([type, sec]) => ({ type, sec }));
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
const relaxation = { steps: S(['in', 5], ['hold', 1], ['top', 1], ['hold', 2], ['out', 5]), cycles: 2, rounds: 1 };

test('breathing in fills from 0% to 100%, evenly', () => {
  const x = E.timeline(relaxation)[0];
  near(E.lungsAt(x, 0).fill, 0); near(E.lungsAt(x, 2.5).fill, .5); near(E.lungsAt(x, 5).fill, 1); near(E.lungsAt(x, 5).size, 1);
});
test('a top-off grows gradually to 130%', () => {
  const x = E.timeline(relaxation)[2];
  near(E.lungsAt(x, 0).size, 1); near(E.lungsAt(x, .5).size, 1.15); near(E.lungsAt(x, 1).size, 1.3); near(E.lungsAt(x, .5).fill, 1);
});
test('breathing out empties from 100% to 0% and is back to normal size after 1 second', () => {
  const x = E.timeline(relaxation)[4];
  near(E.lungsAt(x, 0).fill, 1); near(E.lungsAt(x, 0).size, 1.3); near(E.lungsAt(x, .5).size, 1.15); near(E.lungsAt(x, 1).size, 1);
  near(E.lungsAt(x, 1).fill, .8); near(E.lungsAt(x, 5).fill, 0);
});
test('holding air pulses slightly and ends at rest; empty lungs stay still', () => {
  const t = E.timeline(relaxation), x = t[1];
  near(E.lungsAt(x, 0).size, 1); assert.ok(E.lungsAt(x, .5).size > 1.02); near(E.lungsAt(x, 1).size, 1);
  const empty = E.timeline({ steps: S(['in', 3], ['out', 3], ['hold', 5]), cycles: 1, rounds: 1 })[2];
  near(E.lungsAt(empty, 1).size, 1); near(E.lungsAt(empty, 1).fill, 0);
});
test('no phase ever starts where the one before did not end', () => {
  const doc = { steps: S(['out', 2], ['hold', 3], ['in', 4], ['hold', 4], ['out', 4], ['hold', 3]), cycles: 20, rounds: 3, retention: 30 };
  for (const p of [relaxation, doc, { steps: S(['in', 2], ['out', 2], ['in', 2], ['top', 1]), cycles: 3, rounds: 2 }]) {
    const t = E.timeline(p);
    t.slice(1).forEach((x, i) => {
      const a = E.lungsAt(t[i], t[i].dur), b = E.lungsAt(x, 0);
      near(a.fill, b.fill); near(a.size, b.size);
    });
    near(t.at(-1).start + t.at(-1).dur, E.totalSec(p));
  }
  assert.equal(E.totalSec(doc), (20 * 20 + 30) * 3);
});
test('choices for the next step follow the document', () => {
  const n = (...a) => E.nextTypes(S(...a)).join();
  assert.equal(n(), 'in,out');
  assert.equal(n(['in', 4]), 'hold,top,out');
  assert.equal(n(['in', 4], ['top', 1]), 'hold,out');
  assert.equal(n(['in', 4], ['hold', 1]), 'top,out');
  assert.equal(n(['in', 4], ['top', 1], ['hold', 1]), 'out');
  assert.equal(n(['out', 4]), 'hold,in');
  assert.equal(n(['out', 2], ['hold', 3]), 'in,out');
  assert.deepEqual(E.times('top'), [.5, 1]);
  assert.equal(E.times('out').length, 10);
});
