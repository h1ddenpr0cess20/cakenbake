import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOven, ROOM } from '../src/sim/oven.js';

test('a cold oven preheats to 175° in about five minutes and says so', () => {
  const oven = createOven();
  oven.setDial(175);
  let t = 0;
  while (!oven.state.ready && t < 1200) { oven.update(0.5); t += 0.5; }
  assert.ok(t > 200 && t < 480, `preheated at ${t}s`);
  assert.ok(oven.events.some((e) => e.type === 'preheated'));
});

test('the thermostat holds the air within a few degrees', () => {
  const oven = createOven();
  oven.setDial(180);
  for (let t = 0; t < 900; t += 0.5) oven.update(0.5);
  let lo = Infinity, hi = -Infinity;
  for (let t = 0; t < 600; t += 0.5) { oven.update(0.5); lo = Math.min(lo, oven.state.air); hi = Math.max(hi, oven.state.air); }
  assert.ok(lo > 170 && hi < 190, `${lo.toFixed(1)}–${hi.toFixed(1)}`);
});

test('the dial snaps to 5° steps and stays in range', () => {
  const oven = createOven();
  assert.equal(oven.setDial(177), 175);
  assert.equal(oven.setDial(400), 230);
  assert.equal(oven.nudge(-1), 225);
  oven.setDial(150);
  assert.equal(oven.nudge(-1), 0);
});

test('opening the door dumps the air fast, and it comes back once shut', () => {
  const oven = createOven();
  oven.setDial(175);
  for (let t = 0; t < 900; t += 0.5) oven.update(0.5);
  oven.door(true);
  for (let t = 0; t < 20; t += 0.5) oven.update(0.5);
  const open = oven.state.air;
  assert.ok(open < 130, `air ${open.toFixed(0)} with the door open 20 s`);
  oven.door(false);
  for (let t = 0; t < 240; t += 0.5) oven.update(0.5);
  assert.ok(oven.state.air > 160, `recovered to ${oven.state.air.toFixed(0)}`);
  assert.equal(oven.state.opened, 1);
});

test('off, it cools back toward the room', () => {
  const oven = createOven();
  oven.setDial(200);
  for (let t = 0; t < 900; t += 1) oven.update(1);
  oven.setDial(0);
  for (let t = 0; t < 3600; t += 1) oven.update(1);
  assert.ok(oven.state.air < 120 && oven.state.air > ROOM);
});
