import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFrosting, loadBlade, dollop, spread, spreadSide, settle, sprinkle, measureFrosting, gramsOn } from '../src/sim/frost.js';

function coat(fr, grams = 350) {
  loadBlade(fr, grams);
  dollop(fr, 0, 0);
  for (let a = 0; a < 12; a++) {
    const an = (a / 12) * Math.PI * 2;
    spread(fr, 0, 0, Math.cos(an) * 4.4, Math.sin(an) * 4.4, 0.5);
  }
  for (let n = 0; n < 4; n++) spreadSide(fr, 0, Math.PI * 2, fr.height / 2, 0.5);
}

test('a dollop in the middle covers only the middle', () => {
  const fr = createFrosting({ radius: 4, height: 3 });
  loadBlade(fr, 300);
  dollop(fr, 0, 0);
  const m = measureFrosting(fr);
  assert.ok(m.top < 0.5 && m.side === 0);
});

test('strokes from the middle out spread an even coat and push the rest over the edge', () => {
  const fr = createFrosting({ radius: 4, height: 3 });
  coat(fr);
  const m = measureFrosting(fr);
  assert.ok(m.top > 0.9, `top ${m.top}`);
  assert.ok(m.topEven > 0.7, `even ${m.topEven}`);
  assert.ok(m.side > 0.9, `side ${m.side}`);
});

test('frosting is conserved: on the cake, on the blade, or on the stand', () => {
  const fr = createFrosting({ radius: 4, height: 3 });
  coat(fr);
  for (let t = 0; t < 60; t++) settle(fr, 1, 45);
  assert.ok(Math.abs(gramsOn(fr) + fr.load + fr.lost - 350) < 1, `${gramsOn(fr) + fr.load + fr.lost}`);
});

test('on a warm cake it slides off the top and down the sides', () => {
  const cool = createFrosting({ radius: 4, height: 3 });
  const warm = createFrosting({ radius: 4, height: 3 });
  coat(cool); coat(warm);
  for (let t = 0; t < 120; t++) { settle(cool, 1, 22); settle(warm, 1, 48); }
  assert.equal(cool.melted, 0);
  assert.ok(warm.melted > 0.5 && warm.lost > 0);
  assert.ok(measureFrosting(warm).sideEven < measureFrosting(cool).sideEven);
});

test('sprinkles stick to frosting and bounce off bare cake', () => {
  let seed = 1;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const bare = createFrosting({ radius: 4, height: 3 });
  sprinkle(bare, 0, 0, 50, random);
  assert.equal(bare.sprinkles.length, 0);
  const fr = createFrosting({ radius: 4, height: 3 });
  coat(fr);
  sprinkle(fr, 0, 0, 50, random);
  assert.ok(fr.sprinkles.length > 45);
});
