/**
 * Cookies on a sheet: balls of dough that slump, spread and set.
 *
 * A ball of cookie dough in a hot oven warms from the sheet under it and the
 * air round it. Once its butter melts (from about 30°) it starts to slump
 * outward, as a puck of the same volume getting wider and thinner; sugar
 * makes it runnier, flour and egg stiffen it. It stops spreading when its
 * edge sets, at around 75–80°, and the edge, thinner and more exposed, gets
 * there first. So a warm dough on a hot sheet spreads thin and crisp; a
 * chilled one in a hot oven stays thick and soft in the middle.
 *
 * Each cookie is a few rings out from its middle, each its own temperature,
 * water, set and browning, top and bottom; the edge ring is thinner. Like a
 * cake, a cell holding water cannot get past a hundred degrees. Unlike a
 * cake there is little water to start with, so cookies brown quickly once
 * they dry, from the edge in: golden edges and a pale, soft middle is a
 * well-judged cookie. Taken out, they go on baking a little on the hot sheet.
 *
 * Two cookies set down too close spread into each other and bake as one.
 *
 * Units: inches, °C, seconds. Plain numbers, no scene.
 */

import { ROOM } from './oven.js';

/** Cookie dough is denser than batter: about 1.2 g/cm³. */
export const DOUGH_DENSITY = 19.7;

/** The sheet: a half-sheet's usable middle, in inches from its center. */
export const SHEET = Object.freeze({ halfX: 7.6, halfZ: 5.2 });

export const RINGS = 4;
const LATENT = 450;
const DRIEST = 0.06;

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

let nextId = 1;

/** A ball of `grams` of dough with formula `formula` (sim/batter.js), at (x, z) on the sheet, at temperature `start`. */
export function createCookie({ grams = 45, formula, x = 0, z = 0, start = 18 }) {
  const volume = grams / DOUGH_DENSITY;
  const r0 = Math.cbrt((3 * volume) / (4 * Math.PI));
  return {
    id: nextId++,
    grams, formula, x, z,
    volume,
    r0,
    /** The puck it slumps into: radius, and its thickness at the middle. */
    radius: r0 * 1.05,
    T: new Float32Array(RINGS).fill(start),
    water: new Float32Array(RINGS).fill(1),
    set: new Float32Array(RINGS),
    top: new Float32Array(RINGS),
    bottom: new Float32Array(RINGS),
    baked: 0,
    fused: false,
    changed: 0,
  };
}

/** How thick each ring is: the middle thickest, the edge a third as thick. */
export function thickness(c) {
  /** The volume of a puck whose thickness falls off as 1 − 0.65 (r/R)² is π R² h (1 − 0.65/2). */
  const h = c.volume / (Math.PI * c.radius * c.radius * (1 - 0.325));
  const out = new Float32Array(RINGS);
  for (let i = 0; i < RINGS; i++) {
    const u = (i + 0.5) / RINGS;
    out[i] = h * (1 - 0.65 * u * u);
  }
  return out;
}

/**
 * One step for a cookie. `env` is `{ oven, air, sheet }`: the air round it
 * and the sheet's own temperature under it.
 */
export function cookieStep(c, dt, env) {
  const f = c.formula;
  const hs = thickness(c);
  for (let i = 0; i < RINGS; i++) {
    const h = Math.max(0.08, hs[i]);
    /** The edge ring sees the oven's air round its side, too. */
    const side = i === RINGS - 1 ? 0.3 : 0;
    const take = (0.0016 * (env.sheet - c.T[i]) + (0.00045 + side * 0.0004) * (env.air - c.T[i])) / h;
    let v = c.T[i] + dt * take;
    /** Its neighbors even it out a little: the dough conducts. */
    if (i > 0) v += dt * 0.004 * (c.T[i - 1] - c.T[i]);
    if (i < RINGS - 1) v += dt * 0.004 * (c.T[i + 1] - c.T[i]);
    if (v > 100 && c.water[i] > DRIEST) {
      const boil = Math.min(c.water[i] - DRIEST, (v - 100) / LATENT);
      c.water[i] -= boil;
      v -= boil * LATENT;
    }
    c.T[i] = v;
    const setAt = 80 + 6 * Math.min(1.5, f.sugarRatio);
    if (v > setAt) c.set[i] = Math.min(1, c.set[i] + dt * (v - setAt) / 220);
  }

  /** Spreading: runny once the butter melts, until the edge sets. */
  const mean = (c.T[0] + c.T[1] + c.T[2] + c.T[3]) / 4;
  const runny = smooth(28, 48, mean) * (0.5 + 0.5 * Math.min(2, f.sugarRatio)) * (0.6 + 0.6 * Math.min(1.5, f.fatRatio)) / (0.6 + 0.6 * Math.min(1.6, f.flour / Math.max(1, f.mass) * 2.5));
  const hold = 1 - c.set[RINGS - 1];
  const h0 = thickness(c)[0];
  /** Gravity: a tall puck slumps faster than a flat one. */
  c.radius += dt * 0.016 * runny * hold * Math.max(0, h0 - 0.12) * (env.oven ? 1 : 0.2);

  /** Browning, where it has dried and is past 110°: the bottom on the sheet, the top in the air. */
  const rate = (t) => Math.max(0, t - 110) / 90 * 0.009 * f.browning;
  let moved = 0;
  for (let i = 0; i < RINGS; i++) {
    const dry = 1 - Math.min(1, (c.water[i] - DRIEST) / 0.5);
    const tt = dt * rate(c.T[i] + (env.air - c.T[i]) * 0.3) * (0.3 + 0.7 * dry);
    const bb = dt * rate(c.T[i] + (env.sheet - c.T[i]) * 0.35) * (0.3 + 0.7 * dry);
    c.top[i] += tt;
    c.bottom[i] += bb;
    moved = Math.max(moved, tt, bb);
  }
  if (env.oven) c.baked += dt;
  c.changed += moved * 4 + dt * 0.003;
}

/** All the cookies on a sheet, and the sheet: one step. Fuses any that have spread into each other. */
export function sheetStep(sheet, dt, env) {
  const target = env.oven ? env.below : env.air;
  sheet.T += (target - sheet.T) * Math.min(1, dt / (env.oven ? 35 : 150));
  for (const c of sheet.cookies) cookieStep(c, dt, { oven: env.oven, air: env.air, sheet: sheet.T });
  for (let a = 0; a < sheet.cookies.length; a++) {
    for (let b = a + 1; b < sheet.cookies.length; b++) {
      const p = sheet.cookies[a], q = sheet.cookies[b];
      if (Math.hypot(p.x - q.x, p.z - q.z) < (p.radius + q.radius) * 0.97) p.fused = q.fused = true;
    }
  }
  if (env.oven) sheet.baked += dt;
}

export function createSheet() {
  return { T: ROOM, cookies: [], baked: 0, greased: false };
}

/** Puts a ball of dough on the sheet, kept inside its rim. */
export function drop(sheet, cookie) {
  cookie.x = Math.max(-SHEET.halfX + cookie.r0, Math.min(SHEET.halfX - cookie.r0, cookie.x));
  cookie.z = Math.max(-SHEET.halfZ + cookie.r0, Math.min(SHEET.halfZ - cookie.r0, cookie.z));
  sheet.cookies.push(cookie);
  return cookie;
}

/** How one cookie came out. */
export function measureCookie(c) {
  return {
    diameter: c.radius * 2,
    edge: (c.top[RINGS - 1] + c.bottom[RINGS - 1]) / 2,
    middle: c.top[0],
    bottom: c.bottom[1],
    set: c.set[0],
    edgeSet: c.set[RINGS - 1],
    /** Soft and chewy where the middle kept its water. */
    chewy: (c.water[0] - DRIEST) / (1 - DRIEST),
    thick: thickness(c)[0],
    fused: c.fused,
    baked: c.baked,
  };
}
