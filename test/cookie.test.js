import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCookie, createSheet, drop, sheetStep, measureCookie } from '../src/sim/cookie.js';
import { preheated, cookieDough } from './helpers.js';

const formula = cookieDough();

function bake({ set = 190, start = 18, seconds = 600, spots = [[0, 0]], grams = 45 } = {}) {
  const oven = preheated(set);
  const sheet = createSheet();
  const cookies = spots.map(([x, z]) => drop(sheet, createCookie({ grams, formula, x, z, start })));
  for (let t = 0; t < seconds; t += 1) {
    oven.update(1);
    const a = oven.around();
    sheetStep(sheet, 1, { oven: true, air: a.air, below: a.below });
  }
  for (let t = 0; t < 300; t += 1) sheetStep(sheet, 1, { oven: false, air: 22 });
  return cookies.map(measureCookie);
}

test('a scoop spreads to a cookie about three inches across', () => {
  const [m] = bake();
  assert.ok(m.diameter > 2.5 && m.diameter < 3.4, `diameter ${m.diameter}`);
});

test('the edges go golden before the middle does: chewy middles', () => {
  const [m] = bake();
  assert.ok(m.edge > m.middle, `edge ${m.edge} middle ${m.middle}`);
  assert.ok(m.chewy > 0.2, `chewy ${m.chewy}`);
});

test('chilled dough spreads less than warm dough', () => {
  const [cold] = bake({ start: 5 });
  const [warm] = bake({ start: 24 });
  assert.ok(cold.diameter < warm.diameter, `${cold.diameter} vs ${warm.diameter}`);
});

test('left in long, they go dark and crisp right through', () => {
  const [ok] = bake();
  const [long] = bake({ seconds: 1080 });
  assert.ok(long.edge > ok.edge + 0.4);
  assert.ok(long.chewy < ok.chewy);
});

test('scoops set too close run together', () => {
  const [a, b] = bake({ spots: [[0, 0], [1.6, 0]] });
  assert.ok(a.fused || b.fused);
  const [c, d] = bake({ spots: [[-2, 0], [2, 0]] });
  assert.ok(!c.fused && !d.fused);
});
