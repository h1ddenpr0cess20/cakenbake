import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBowl, add, formulaOf, pourOut, total } from '../src/sim/batter.js';
import { yellowBatter, run } from './helpers.js';

test('creaming soft butter and sugar beats air in; cold butter barely does', () => {
  const soft = createBowl();
  add(soft, 'butter', 170); add(soft, 'sugar', 300); run(soft, 'mixer', 120);
  const cold = createBowl();
  cold.butterTemp = 8;
  add(cold, 'butter', 170); add(cold, 'sugar', 300); run(cold, 'mixer', 120);
  assert.ok(soft.air > 0.5, `soft ${soft.air}`);
  assert.ok(cold.air < soft.air * 0.5, `cold ${cold.air}`);
});

test('a well-made batter reads about 1 all round', () => {
  const f = formulaOf(yellowBatter());
  for (const k of ['rise', 'structure', 'browning']) assert.ok(f[k] > 0.6 && f[k] < 1.4, `${k} ${f[k]}`);
  assert.ok(f.lumps < 0.1 && f.tough < 0.2, `lumps ${f.lumps} tough ${f.tough}`);
});

test('beating the flour in hard with the mixer builds gluten; folding does not', () => {
  const folded = yellowBatter({ fold: 60 });
  const beaten = yellowBatter({ fold: 120, foldTool: 'mixer' });
  assert.ok(beaten.gluten > folded.gluten * 3, `${beaten.gluten} vs ${folded.gluten}`);
  assert.ok(formulaOf(beaten).tough > formulaOf(folded).tough);
});

test('barely stirred, the flour stays in lumps and streaks', () => {
  const f = formulaOf(yellowBatter({ fold: 2 }));
  assert.ok(f.lumps > 0.3 || f.streaks > 0.3, `lumps ${f.lumps} streaks ${f.streaks}`);
});

test('too much baking powder rises too far', () => {
  const ok = formulaOf(yellowBatter());
  const bowl = yellowBatter();
  add(bowl, 'powder', 20); run(bowl, 'spatula', 10);
  const over = formulaOf(bowl);
  assert.ok(over.excess > ok.excess + 0.2, `excess ${over.excess} vs ${ok.excess}`);
});

test('cocoa makes it darker and chocolate', () => {
  const plain = formulaOf(yellowBatter());
  const bowl = yellowBatter();
  add(bowl, 'cocoa', 60); run(bowl, 'spatula', 20);
  const choc = formulaOf(bowl);
  assert.ok(choc.chocolate > plain.chocolate + 0.03);
  assert.ok(choc.color.reduce((a, b) => a + b) < plain.color.reduce((a, b) => a + b) - 0.4);
});

test('pouring out takes batter from the bowl', () => {
  const bowl = yellowBatter();
  const before = total(bowl);
  pourOut(bowl, 590);
  assert.ok(Math.abs(before - total(bowl) - 590) < 1e-6);
});
