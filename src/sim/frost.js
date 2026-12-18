/**
 * Frosting a cake: buttercream laid on with an offset spatula, spread out
 * over the top and down round the sides, piped, sprinkled.
 *
 * The top of the cake is a grid in rings and angles, the side a grid in
 * angles and height; each cell holds how thick the frosting on it is. A
 * dollop lands as a mound. A stroke of the spatula drags its blade over the
 * cells: wherever the frosting stands higher than the blade it is scraped up
 * onto the blade, and wherever it is lower the blade lays down what it
 * carries, and under the blade it is smoothed. So a few strokes from the
 * middle out level a mound into an even coat, and what is pushed past the
 * edge goes over onto the side, the way it does on a turntable. Pressing
 * harder scrapes thinner.
 *
 * Where the coat is thin, crumbs show through. On a cake that is still warm,
 * buttercream softens and slides: it runs off the top and sags down the
 * sides, and it never goes smooth.
 *
 * Volume is kept: grams in are grams on the cake, on the spatula, or (once
 * slid off the side) on the stand. Units: inches and grams. Plain numbers.
 */

/** Buttercream: about 0.9 g/cm³. */
export const CREAM_DENSITY = 14.7;

const NR = 12, NA = 48, NZ = 10;

/** A coat thinner than this shows crumbs; thicker than this is heavy. */
export const THIN = 0.06;
export const THICK = 0.32;

export function createFrosting({ radius, height }) {
  return {
    radius, height,
    nr: NR, na: NA, nz: NZ,
    top: new Float32Array(NR * NA),
    side: new Float32Array(NA * NZ),
    /** Grams on the blade. */
    load: 0,
    /** Grams that have slid off onto the stand. */
    lost: 0,
    melted: 0,
    rosettes: [],
    sprinkles: [],
    fallen: 0,
    changed: 0,
  };
}

const dr = (fr) => fr.radius / fr.nr;
/** The area of a top cell in ring `i`, and of a side cell. */
const topArea = (fr, i) => (Math.PI * ((i + 1) ** 2 - i ** 2) * dr(fr) ** 2) / fr.na;
const sideArea = (fr) => (2 * Math.PI * fr.radius / fr.na) * (fr.height / fr.nz);

/** Grams of frosting on the cake. */
export function gramsOn(fr) {
  let v = 0;
  for (let i = 0; i < fr.nr; i++) for (let a = 0; a < fr.na; a++) v += fr.top[i * fr.na + a] * topArea(fr, i);
  v += fr.side.reduce((s, t) => s + t, 0) * sideArea(fr);
  return v * CREAM_DENSITY;
}

/** The top cell under (x, z), or -1 off the top. */
function topCell(fr, x, z) {
  const r = Math.hypot(x, z);
  if (r >= fr.radius) return -1;
  const i = Math.min(fr.nr - 1, Math.floor(r / dr(fr)));
  let a = Math.atan2(z, x);
  if (a < 0) a += Math.PI * 2;
  const k = Math.floor((a / (Math.PI * 2)) * fr.na) % fr.na;
  return i * fr.na + k;
}

function cellCenter(fr, c) {
  const i = Math.floor(c / fr.na), k = c % fr.na;
  const r = (i + 0.5) * dr(fr), a = ((k + 0.5) / fr.na) * Math.PI * 2;
  return [Math.cos(a) * r, Math.sin(a) * r];
}

/** Load the spatula from the bowl. */
export function loadBlade(fr, grams) {
  fr.load += grams;
  return fr.load;
}

/** Drops what is on the blade as a mound at (x, z) on the top. */
export function dollop(fr, x, z, grams = fr.load) {
  grams = Math.min(grams, fr.load);
  if (grams <= 0) return 0;
  const spread = 1.1;
  const weights = [];
  let sum = 0;
  for (let c = 0; c < fr.top.length; c++) {
    const [cx, cz] = cellCenter(fr, c);
    const d = Math.hypot(cx - x, cz - z);
    if (d > spread * 2) continue;
    const w = Math.exp(-(d * d) / (spread * spread)) * topArea(fr, Math.floor(c / fr.na));
    weights.push([c, w]);
    sum += w;
  }
  if (!sum) return 0;
  const volume = grams / CREAM_DENSITY;
  for (const [c, w] of weights) fr.top[c] += (volume * w / sum) / topArea(fr, Math.floor(c / fr.na));
  fr.load -= grams;
  fr.changed += 1;
  return grams;
}

/**
 * A stroke of the blade over the top from (x0, z0) to (x1, z1). `press` 0–1:
 * how hard, which sets how thick a coat it leaves.
 */
export function spread(fr, x0, z0, x1, z1, press = 0.5) {
  const target = 0.2 - 0.12 * press;
  const len = Math.hypot(x1 - x0, z1 - z0);
  const steps = Math.max(1, Math.ceil(len / 0.15));
  const width = 0.75;
  let carried = 0;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
    const r = Math.hypot(x, z);
    if (r > fr.radius * 0.98) {
      /** Off the edge: what the blade carries goes over onto the side, at the top. */
      if (carried > 0) carried -= overEdge(fr, Math.atan2(z, x), carried);
      continue;
    }
    const under = [];
    for (let c = 0; c < fr.top.length; c++) {
      const [cx, cz] = cellCenter(fr, c);
      if (Math.hypot(cx - x, cz - z) < width) under.push(c);
    }
    if (!under.length) continue;
    /** Scrape the high, fill the low, then level what is under the blade toward its mean. */
    for (const c of under) {
      const A = topArea(fr, Math.floor(c / fr.na));
      const th = fr.top[c];
      if (th > target) {
        const take = (th - target) * 0.55;
        fr.top[c] = th - take;
        carried += take * A;
      } else if (carried > 0) {
        const put = Math.min((target - th) * 0.6, carried / A);
        fr.top[c] = th + put;
        carried -= put * A;
      }
    }
    let mean = 0, area = 0;
    for (const c of under) {
      const A = topArea(fr, Math.floor(c / fr.na));
      mean += fr.top[c] * A;
      area += A;
    }
    mean /= area;
    const level = 0.25 * (1 - fr.melted * 0.6);
    for (const c of under) fr.top[c] += (mean - fr.top[c]) * level;
  }
  /** Whatever is left on the blade stays on it. */
  fr.load += carried * CREAM_DENSITY;
  fr.changed += 1;
}

/** `volume` from the blade over the edge at angle `a`: it lands on the top rows of the side. */
function overEdge(fr, a, volume) {
  if (a < 0) a += Math.PI * 2;
  const k = Math.floor((a / (Math.PI * 2)) * fr.na) % fr.na;
  const A = sideArea(fr);
  const put = volume * 0.5;
  fr.side[(fr.nz - 1) * fr.na + k] += (put * 0.6) / A;
  fr.side[(fr.nz - 2) * fr.na + k] += (put * 0.4) / A;
  return put;
}

/**
 * A stroke round the side, from angle `a0` to `a1`, at height `y` (0 the
 * bottom of the cake), the blade held upright: it carries frosting round and
 * down from where there is plenty to where there is little, and lays down
 * what it carries.
 */
export function spreadSide(fr, a0, a1, y = fr.height / 2, press = 0.5) {
  const target = 0.18 - 0.1 * press;
  const cell = (Math.PI * 2) / fr.na;
  const k0 = Math.floor((((a0 % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / cell);
  const dir = a1 >= a0 ? 1 : -1;
  const steps = Math.max(1, Math.round(Math.abs(a1 - a0) / cell));
  const A = sideArea(fr);
  const reach = 0.9;
  let carried = fr.load > 0 ? Math.min(fr.load, 6) / CREAM_DENSITY : 0;
  fr.load -= carried * CREAM_DENSITY;
  for (let s = 0; s <= steps; s++) {
    const k = (((k0 + dir * s) % fr.na) + fr.na) % fr.na;
    const rows = [];
    for (let j = 0; j < fr.nz; j++) {
      const yy = (j + 0.5) / fr.nz * fr.height;
      if (Math.abs(yy - y) <= reach * fr.height) rows.push(j * fr.na + k);
    }
    for (const c of rows) {
      const th = fr.side[c];
      if (th > target) {
        const take = (th - target) * 0.5;
        fr.side[c] = th - take;
        carried += take * A;
      } else if (carried > 0) {
        const put = Math.min((target - th) * 0.6, carried / A);
        fr.side[c] = th + put;
        carried -= put * A;
      }
    }
    const mean = rows.reduce((m, c) => m + fr.side[c], 0) / Math.max(1, rows.length);
    const level = 0.3 * (1 - fr.melted * 0.6);
    for (const c of rows) fr.side[c] += (mean - fr.side[c]) * level;
  }
  fr.load += carried * CREAM_DENSITY;
  fr.changed += 1;
}

/** A rosette piped at (x, z) on the top, of `grams`. Cupcakes take one big swirl in the middle. */
export function pipe(fr, x, z, grams = 6, swirl = false) {
  fr.rosettes.push({ x, z, grams, swirl, slump: 0 });
  fr.changed += 1;
}

/**
 * A shake of sprinkles over a patch `spread` across round (x, z): they stick
 * where there is frosting — the coat, or a rosette or a swirl as wide as it
 * was piped — and bounce off where there is not.
 */
export function sprinkle(fr, x, z, count = 40, random = Math.random, spread = 1.6) {
  const reach = (ro) => (ro.swirl ? 1.15 : 0.5) * Math.cbrt(ro.grams / (ro.swirl ? 30 : 6));
  for (let n = 0; n < count; n++) {
    const a = random() * Math.PI * 2, r = Math.sqrt(random()) * spread;
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    const c = topCell(fr, px, pz);
    const sticky = c >= 0 && (fr.top[c] > 0.03 || fr.rosettes.some((ro) => Math.hypot(ro.x - px, ro.z - pz) < reach(ro)));
    if (sticky) fr.sprinkles.push({ x: px, z: pz, hue: Math.floor(random() * 6), turn: random() * Math.PI });
    else fr.fallen += 1;
  }
  fr.changed += 1;
}

/** Warm cake: buttercream softens above 30° and slides off the top and down the sides. */
export function settle(fr, dt, cakeTemp) {
  const warm = Math.max(0, cakeTemp - 30) / 15;
  if (warm <= 0) return;
  fr.melted = Math.min(1, fr.melted + dt * warm * 0.01);
  const flow = Math.min(0.5, dt * warm * 0.02);
  /** Off the top: the outer ring empties over the edge. */
  for (let k = 0; k < fr.na; k++) {
    const c = (fr.nr - 1) * fr.na + k;
    const move = fr.top[c] * flow;
    fr.top[c] -= move;
    fr.side[(fr.nz - 1) * fr.na + k] += (move * topArea(fr, fr.nr - 1)) / sideArea(fr);
    /** And each ring slides outward a little. */
    for (let i = fr.nr - 2; i >= 0; i--) {
      const from = i * fr.na + k, to = (i + 1) * fr.na + k;
      const m = fr.top[from] * flow * 0.5;
      fr.top[from] -= m;
      fr.top[to] += (m * topArea(fr, i)) / topArea(fr, i + 1);
    }
    /** Down the side, and off the bottom onto the stand. */
    for (let j = 0; j < fr.nz; j++) {
      const c2 = j * fr.na + k;
      const m = fr.side[c2] * flow;
      fr.side[c2] -= m;
      if (j > 0) fr.side[(j - 1) * fr.na + k] += m;
      else fr.lost += m * sideArea(fr) * CREAM_DENSITY;
    }
  }
  for (const ro of fr.rosettes) ro.slump = Math.min(1, ro.slump + dt * warm * 0.02);
  fr.changed += flow * 4;
}

/** Thickness of the coat on the top at (x, z). */
export function topAt(fr, x, z) {
  const c = topCell(fr, x, z);
  return c < 0 ? 0 : fr.top[c];
}

/** How the frosting came out. */
export function measureFrosting(fr) {
  const stats = (cells, areaOf) => {
    let covered = 0, all = 0, mean = 0, sq = 0;
    for (let c = 0; c < cells.length; c++) {
      const A = areaOf(c);
      all += A;
      if (cells[c] >= THIN) covered += A;
      mean += cells[c] * A;
      sq += cells[c] * cells[c] * A;
    }
    mean /= all;
    const sd = Math.sqrt(Math.max(0, sq / all - mean * mean));
    return { coverage: covered / all, mean, even: mean > 0 ? Math.max(0, 1 - sd / mean) : 0 };
  };
  const top = stats(fr.top, (c) => topArea(fr, Math.floor(c / fr.na)));
  const side = stats(fr.side, () => 1);
  return {
    top: top.coverage, side: side.coverage,
    topEven: top.even, sideEven: side.even,
    thickness: top.mean,
    heavy: top.mean > THICK,
    grams: gramsOn(fr),
    melted: fr.melted,
    lost: fr.lost,
    rosettes: fr.rosettes.length,
    sprinkles: fr.sprinkles.length,
    fallen: fr.fallen,
  };
}
