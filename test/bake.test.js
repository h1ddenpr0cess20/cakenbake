import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formulaOf } from '../src/sim/batter.js';
import { createCake, bakeStep, measureCake, toothpick, unmold } from '../src/sim/bake.js';
import { preheated, yellowBatter } from './helpers.js';

const formula = formulaOf(yellowBatter());

/** Bakes a layer and cools it; `pull` seconds in the oven, or until a toothpick comes out clean plus a minute. */
function bake({ set = 175, pull = 0, door = null, greased = true } = {}) {
  const oven = preheated(set);
  const cake = createCake({ grams: 590, formula, greased });
  let clean = null;
  for (let t = 0; t < (pull || 2700); t += 1) {
    if (door) oven.door(t >= door[0] && t < door[1]);
    oven.update(1);
    const a = oven.around();
    bakeStep(cake, 1, { oven: true, air: a.air, below: a.below, door: oven.state.door });
    if (clean === null && toothpick(cake) === 'clean') clean = t;
    if (!pull && clean !== null && t > clean + 60) break;
  }
  for (let t = 0; t < 900; t += 1) bakeStep(cake, 1, { oven: false, air: 22, rack: true });
  return { cake, clean, m: measureCake(cake) };
}

test('an 8-inch layer at 175° tests clean at a toothpick in about 15–25 minutes', () => {
  const { clean, m } = bake();
  assert.ok(clean > 15 * 60 && clean < 25 * 60, `clean at ${(clean / 60).toFixed(1)} min`);
  assert.ok(m.top > 0.6 && m.top < 1.3, `top ${m.top}`);
  assert.ok(m.moist > 0.75, `moist ${m.moist}`);
  assert.ok(m.sunk < 0.05, `sunk ${m.sunk}`);
});

test('a hotter oven browns the top harder', () => {
  assert.ok(bake({ set: 200 }).m.top > bake({ set: 175 }).m.top + 0.3);
});

test('pulled early, the middle falls and stays gummy', () => {
  const { m } = bake({ pull: 600 });
  assert.ok(m.sunk > 0.25, `sunk ${m.sunk}`);
  assert.ok(m.gummy > 0.2, `gummy ${m.gummy}`);
});

test('baked far too long, it dries out and darkens', () => {
  const ok = bake().m;
  const over = bake({ pull: 32 * 60 }).m;
  assert.ok(over.moist < ok.moist - 0.08, `${over.moist} vs ${ok.moist}`);
  assert.ok(over.top > ok.top + 0.5);
});

test('opening the door early, before the middle sets, costs it height', () => {
  const ok = bake().m;
  const peeked = bake({ door: [300, 330] }).m;
  assert.ok(peeked.height < ok.height - 0.03, `${peeked.height} vs ${ok.height}`);
});

test('an ungreased pan sticks', () => {
  const { cake } = bake({ greased: false });
  assert.ok(unmold(cake) > 0.3);
});
