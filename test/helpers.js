/** Shared fixtures: a preheated oven, and the house batters made the right way. */
import { createOven } from '../src/sim/oven.js';
import { createBowl, add, mix, formulaOf } from '../src/sim/batter.js';

export function preheated(set = 175) {
  const oven = createOven();
  oven.setDial(set);
  for (let t = 0; t < 1800 && !oven.state.ready; t += 0.5) oven.update(0.5);
  for (let t = 0; t < 120; t += 0.5) oven.update(0.5);
  return oven;
}

export const run = (bowl, tool, seconds) => { for (let t = 0; t < seconds; t += 0.5) mix(bowl, tool, 0.5); };

/** Yellow cake: cream butter and sugar, beat in the eggs, fold in the dry and the milk. */
export function yellowBatter({ cream = 120, fold = 60, foldTool = 'spatula' } = {}) {
  const bowl = createBowl();
  add(bowl, 'butter', 170); add(bowl, 'sugar', 300);
  run(bowl, 'mixer', cream);
  add(bowl, 'egg', 150); run(bowl, 'mixer', 30);
  add(bowl, 'vanilla', 8); add(bowl, 'flour', 300); add(bowl, 'powder', 12); add(bowl, 'salt', 3); add(bowl, 'milk', 240);
  run(bowl, foldTool, fold);
  return bowl;
}

export function cookieDough() {
  const bowl = createBowl();
  add(bowl, 'butter', 170); add(bowl, 'brown', 150); add(bowl, 'sugar', 100);
  run(bowl, 'mixer', 60);
  add(bowl, 'egg', 50); add(bowl, 'vanilla', 8); run(bowl, 'mixer', 15);
  add(bowl, 'flour', 280); add(bowl, 'soda', 5); add(bowl, 'salt', 4); add(bowl, 'chips', 250);
  run(bowl, 'spatula', 40);
  return formulaOf(bowl);
}
