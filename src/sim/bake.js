/**
 * A cake baking in its pan: a layer cake in an 8-inch round, or a cupcake in
 * its cup.
 *
 * A round cake is the same all the way round, so its inside is a grid of
 * rings out from the middle and layers up from the bottom of the batter as it
 * went in — `nr` rings by `nz` layers. Every cell keeps how hot it is, how
 * much of its water is left, how far it has set, and how far it has risen.
 *
 * Heat comes in from the pan under it and round it, which the oven's element
 * and air heat, and from the air over its top. It creeps in by conduction,
 * through cells that get worse at conducting the more they rise (they are
 * mostly gas by then). A cell holding water cannot get past 100°: the heat
 * that would take it there boils water off instead. That is why a cake's
 * middle sits just under a hundred degrees when it is done, and why crust
 * forms only on its outside, where it has dried.
 *
 * Rise: unset batter expands as it warms — the leavening lets its gas go from
 * about 35°, and past 85° the water turns to steam — and holds whatever it
 * has reached once it sets, which it does from the egg and the starch at a
 * temperature the recipe decides (`setAt`). The outside sets first, so the
 * edge stops rising while the middle goes on: a dome, and on a hot oven a
 * crack across the top where the set crust splits over the rising middle.
 * Too much leavening rises fast, then falls back before it sets. Open the door
 * while the middle is still unset and it loses some of its lift for good; take
 * it out unset and its middle sinks as it cools, dense and gummy.
 *
 * Browning happens where a cell has dried and gone past 110°: the top, and
 * the sides and the bottom against the pan. How fast is the recipe's
 * (`browning`: sugar and egg brown faster).
 *
 * Units: inches, °C, seconds of the game's clock. Plain numbers, no scene.
 */


/** How fast heat moves through batter, in square inches a second: about what it really is. The game's clock runs a layer to done in fifteen minutes or so. */
export const DIFFUSIVITY = 2.7e-4;

/** How much heat it takes to boil off the water in a cell, in degrees of the cell's own heat, per unit of its water. */
const LATENT = 420;

/** The least water a cell keeps: a fully baked crumb still has some. */
const DRIEST = 0.12;

/**
 * How hard each surface takes heat: a conductance, in inches a second, so a
 * thin cell against the pan comes to the pan's heat faster than a thick one.
 * Metal against batter is far better than air against it.
 */
const TAKE = { pan: 0.0042, air: 0.0011, room: 0.00028, rack: 0.0005 };

/** Batter weighs about this much an inch-cubed, aerated: 0.9 g/cm³. */
export const DENSITY = 14.7;

export const PANS = Object.freeze({
  /** An 8-inch round, 2 inches deep. */
  round: { radius: 4, depth: 2, nr: 14, nz: 8 },
  /** A cupcake cup, as a straight cup of about the same volume. */
  cup: { radius: 1.15, depth: 1.25, nr: 5, nz: 7 },
});

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A cake of `grams` of batter with formula `formula` (see sim/batter.js) in a pan of kind `pan`. */
export function createCake({ pan = 'round', grams, formula, greased = true, start = 21 }) {
  const P = PANS[pan];
  const { nr, nz, radius } = P;
  const area = Math.PI * radius * radius;
  const depth = grams / DENSITY / area;
  const n = nr * nz;
  const cake = {
    pan, P, grams, formula, greased,
    depth,
    dr: radius / nr,
    dz: depth / nz,
    T: new Float32Array(n).fill(start),
    water: new Float32Array(n).fill(1),
    set: new Float32Array(n),
    rise: new Float32Array(n),
    /** Browning of the top of each ring, of the bottom of each ring, and of the side up each layer. */
    top: new Float32Array(nr),
    bottom: new Float32Array(nr),
    side: new Float32Array(nz),
    /** The pan's own temperature. */
    panT: start,
    /** How far the top has cracked open, 0–1. */
    crack: 0,
    /** Seconds in the oven, and the door opened over it while it was unset. */
    baked: 0,
    shocks: 0,
    /** Lift lost for good to an open door. */
    lost: 0,
    peakH: 0,
    /** Whether it was taken out before it set, and how far it has since sunk. */
    sunk: 0,
    /** Set when it is turned out of its pan: how much stuck. */
    stuck: 0,
    unmolded: false,
    changed: 0,
    peak: new Float32Array(n).fill(start),
  };
  return cake;
}

const at = (cake, i, j) => j * cake.P.nr + i;

/**
 * One step. `env` is what is round the pan: `{ oven: true, air, below, door }`
 * in the oven, or `{ oven: false, air: ROOM, rack }` out of it.
 */
export function bakeStep(cake, dt, env) {
  const { nr, nz } = cake.P;
  const f = cake.formula;
  const T = cake.T, W = cake.water;
  /** The pan comes to what is under it. Out of the oven, on a rack, it cools from both sides. */
  const panTo = env.oven ? env.below : env.air;
  const panRate = env.oven ? 1 / 40 : env.rack ? 1 / 160 : 1 / 320;
  cake.panT += (panTo - cake.panT) * Math.min(1, dt * panRate);
  if (cake.unmolded) cake.panT = env.air;
  /** The pan's walls stand in the oven's air; only its floor sees the element. */
  const wallT = env.oven ? cake.panT * 0.35 + env.air * 0.65 : cake.panT;

  /** Conduction, explicit, in a few small steps. */
  const steps = Math.max(1, Math.ceil(dt / 0.5));
  const h = dt / steps;
  const next = new Float32Array(T.length);
  for (let s = 0; s < steps; s++) {
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nr; i++) {
        const k = at(cake, i, j);
        const e = 1 + cake.rise[k];
        const a = DIFFUSIVITY / e;
        const dz = cake.dz * e, dr = cake.dr;
        const t = T[k];
        /** Radial, in a cylinder: the ring outside is bigger than the one inside. */
        const r = (i + 0.5) * dr;
        let lap = 0;
        const out = i < nr - 1 ? T[at(cake, i + 1, j)] : null;
        const inn = i > 0 ? T[at(cake, i - 1, j)] : t;
        if (out !== null) lap += ((r + dr / 2) / r) * (out - t) / (dr * dr);
        lap += ((r - dr / 2) / r) * (inn - t) / (dr * dr);
        if (j < nz - 1) lap += (T[at(cake, i, j + 1)] - t) / (dz * dz);
        if (j > 0) lap += (T[at(cake, i, j - 1)] - t) / (dz * dz);
        let v = t + h * a * lap;
        /** The boundaries: the pan's wall round the outer ring, its floor under the bottom layer, the air over the top. */
        if (i === nr - 1) v += (h / dr) * (cake.unmolded ? TAKE.room : TAKE.pan) * ((cake.unmolded ? env.air : wallT) - t);
        if (j === 0) v += (h / dz) * (cake.unmolded ? (env.rack ? TAKE.rack : TAKE.room) : TAKE.pan) * ((cake.unmolded ? env.air : cake.panT) - t);
        if (j === nz - 1) v += (h / dz) * (env.oven ? TAKE.air : TAKE.room) * (env.air - t);
        next[k] = v;
      }
    }
    /** Water: no wet cell goes past a hundred; the heat over that boils it off. */
    for (let k = 0; k < T.length; k++) {
      let v = next[k];
      if (v > 100 && W[k] > DRIEST) {
        const boil = Math.min(W[k] - DRIEST, (v - 100) / LATENT);
        W[k] -= boil;
        v -= boil * LATENT;
      }
      T[k] = v;
      if (v > cake.peak[k]) cake.peak[k] = v;
    }
  }

  /** Setting, and rising. */
  const air = env.air;
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nr; i++) {
      const k = at(cake, i, j);
      const t = T[k];
      if (t > f.setAt - 3) cake.set[k] = Math.min(1, cake.set[k] + dt * Math.max(0, t - (f.setAt - 3)) / 110);
      const unset = 1 - cake.set[k];
      if (unset <= 0) continue;
      /** How far it would rise at this temperature: gas from the leavening, then steam; and too much leavening falls back. */
      const gas = smooth(32, 78, t) * 0.75 + smooth(86, 100, t) * 0.25;
      let want = f.rise * gas * (1 + f.excess * 0.6) - f.excess * smooth(72, 96, t) * f.rise * 0.55;
      if (!env.oven) want *= 0.35;
      want *= 1 - cake.lost;
      const was = cake.rise[k];
      if (want > was) cake.rise[k] += (want - was) * Math.min(1, dt / 22) * unset;
      else cake.rise[k] += (want - was) * Math.min(1, dt / 40) * unset;
    }
  }
  /** An open door, while it is still soft: the gas inside it shrinks and the bubbles break; that lift does not come back. */
  if (env.oven && env.door && centerSet(cake) < 0.8 && cake.baked > 30) {
    cake.shocks += dt;
    cake.lost = Math.min(0.6, cake.lost + dt * 0.011 * (1 - centerSet(cake)));
  }

  /** A weak crumb settles a little even once set. */
  if (!env.oven && f.structure < 0.8) {
    for (let k = 0; k < T.length; k++) cake.rise[k] *= 1 - dt * 0.0004 * (0.8 - f.structure);
  }

  /** The top: once it has set, the middle still rising under it tears it — a crack. */
  const before = cake.heights ? cake.heights[0] : 0;
  cake.heights = heightsOf(cake);
  const topSet = cake.set[at(cake, Math.floor(nr * 0.4), nz - 1)];
  const domed = cake.heights[0] - cake.heights[nr - 1];
  if (env.oven && topSet > 0.85 && cake.heights[0] > before && domed > 0.06) {
    cake.crack = Math.min(1, cake.crack + (cake.heights[0] - before) * 2.5 * Math.min(1, (domed - 0.06) * 8));
  }
  /** How far its middle has come down from the highest it stood: sunk. */
  if (env.oven) cake.peakH = Math.max(cake.peakH, cake.heights[0]);
  const lift = Math.max(0.05, cake.peakH - cake.depth);
  cake.sunk = Math.max(0, Math.min(1, (cake.peakH - cake.heights[0]) / lift));

  /** Browning: wherever a dry cell is past 110°. */
  const rate = (t) => Math.max(0, t - 110) / 95 * 0.0021 * f.browning;
  let moved = 0;
  for (let i = 0; i < nr; i++) {
    const t = T[at(cake, i, nz - 1)], b = T[at(cake, i, 0)];
    const dt0 = dt * rate(t + (env.oven ? (air - t) * 0.35 : 0)) * 1.45;
    const db = dt * rate(b + (env.oven && !cake.unmolded ? (cake.panT - b) * 0.2 : 0)) * 0.6;
    cake.top[i] += dt0;
    cake.bottom[i] += db;
    moved = Math.max(moved, dt0, db);
  }
  for (let j = 0; j < nz; j++) {
    const t = T[at(cake, nr - 1, j)];
    const d = dt * rate(t + (env.oven && !cake.unmolded ? (wallT - t) * 0.2 : 0)) * 0.7;
    cake.side[j] += d;
    moved = Math.max(moved, d);
  }
  if (env.oven) cake.baked += dt;
  cake.changed += moved * 4 + dt * 0.002;
}

/** How tall the cake stands at each ring: its layers, each as far as it has risen. */
export function heightsOf(cake) {
  const { nr, nz } = cake.P;
  const out = new Float32Array(nr);
  for (let i = 0; i < nr; i++) {
    let hgt = 0;
    for (let j = 0; j < nz; j++) hgt += cake.dz * (1 + cake.rise[at(cake, i, j)]);
    out[i] = hgt;
  }
  return out;
}

/** How far the middle has set: the least set of the cells down its middle. */
export function centerSet(cake) {
  const { nz } = cake.P;
  let s = 1;
  for (let j = 0; j < nz; j++) s = Math.min(s, cake.set[at(cake, 0, j)]);
  return s;
}

/** The temperature in the very middle, as a probe reads it. */
export function centerTemp(cake) {
  const { nz } = cake.P;
  return cake.T[at(cake, 0, Math.floor(nz / 2))];
}

/**
 * A toothpick in at ring `i`: what it comes out with. Wet batter where any of
 * its column is still soft; moist crumbs where it is nearly set; clean.
 */
export function toothpick(cake, i = 0) {
  const { nz } = cake.P;
  let least = 1;
  for (let j = 0; j < nz; j++) least = Math.min(least, cake.set[at(cake, i, j)]);
  if (least < 0.55) return 'wet';
  if (least < 0.92) return 'crumbs';
  return 'clean';
}

/** How much of its water the crumb has kept, on average away from the crust: under 0.8 eats dry. */
export function moistness(cake) {
  const { nr, nz } = cake.P;
  let w = 0, n = 0;
  for (let j = 1; j < nz - 1; j++) {
    for (let i = 0; i < nr - 1; i++) {
      w += cake.water[at(cake, i, j)];
      n += 1;
    }
  }
  return n ? w / n : 1;
}

/** Turned out of its pan. An ungreased pan keeps some of the bottom and sides; a hot cake breaks. */
export function unmold(cake) {
  if (cake.unmolded) return cake.stuck;
  const hot = Math.max(0, (cake.T[at(cake, cake.P.nr - 1, 0)] - 55) / 45);
  cake.stuck = Math.min(1, (cake.greased ? 0.02 : 0.45 + 0.2 * Math.min(1, cake.bottom[0])) + (cake.greased ? 0.25 : 0.2) * Math.min(1, hot));
  cake.unmolded = true;
  cake.changed += 1;
  return cake.stuck;
}

/** The temperature of the top of the cake, for frosting it: warm cake melts buttercream. */
export function surfaceTemp(cake) {
  const { nr, nz } = cake.P;
  let t = 0;
  for (let i = 0; i < nr; i++) t += cake.T[at(cake, i, nz - 1)];
  return t / nr;
}

/** How much of the crumb never properly set: dense, wet, gummy. */
export function gummyOf(cake) {
  let n = 0;
  for (const v of cake.set) if (v < 0.9) n += 1;
  return n / cake.set.length;
}

/** A summary of how it came out, for the plate. */
export function measureCake(cake) {
  const { nr, nz } = cake.P;
  const hs = heightsOf(cake);
  const edge = hs[nr - 1], mid = hs[0];
  let topBrown = 0;
  for (const b of cake.top) topBrown += b;
  topBrown /= nr;
  let sideBrown = 0;
  for (const b of cake.side) sideBrown += b;
  sideBrown /= nz;
  let bottomBrown = 0;
  for (const b of cake.bottom) bottomBrown += b;
  bottomBrown /= nr;
  return {
    height: (mid + edge) / 2,
    rise: (mid + edge) / 2 / cake.depth - 1,
    dome: mid - edge,
    sunk: cake.sunk,
    crack: cake.crack,
    set: centerSet(cake),
    center: centerTemp(cake),
    moist: moistness(cake),
    top: topBrown,
    side: sideBrown,
    bottom: bottomBrown,
    stuck: cake.stuck,
    shocks: cake.shocks,
    baked: cake.baked,
    gummy: gummyOf(cake),
    tough: cake.formula.tough,
    tunnels: Math.max(0, cake.formula.tough - 0.35),
    coarse: cake.formula.excess,
    lumps: cake.formula.lumps,
  };
}
