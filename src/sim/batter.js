/**
 * The bowl: what has gone into it, by weight, and what the mixing has done
 * to it.
 *
 * Baking is chemistry by proportion, so the bowl keeps grams of each thing
 * and the order they went in. The mixing keeps four numbers, each the
 * result of work done on the batter while it was in a particular state:
 *
 *   air       creaming soft butter with sugar beats air into it: the sugar
 *             crystals cut pockets into the fat. It is most of what lifts a
 *             butter cake, alongside the leavening. Only before the flour,
 *             only while there is butter and sugar, and it tops out.
 *   eggs      how far the eggs are beaten in: an emulsion, smooth, rather than
 *             streaks of egg in the butter.
 *   mixed     how far the flour is worked in: lumps and dry streaks while it
 *             is low.
 *   gluten    mixing the flour past the point where it is mixed in develops
 *             gluten: the crumb goes tough and tunneled. The mixer builds it
 *             six times as fast as a spatula folding.
 *
 * Melted chocolate and chips just come along. Butter has a temperature,
 * since cold butter will not cream and melted butter will not hold air.
 *
 * From the bowl, `formulaOf` works out what the batter will do in the oven:
 * how much it can rise, how firmly it sets, how fast it browns, how tender,
 * how moist and how sweet it eats. Plain numbers, no scene.
 */

/** What can go in, with what a unit of each weighs when it is added by the piece, and its color. */
export const INGREDIENTS = Object.freeze({
  flour: { name: 'flour', rate: 60, color: [0.93, 0.9, 0.83] },
  sugar: { name: 'sugar', rate: 55, color: [0.97, 0.96, 0.93] },
  brown: { name: 'brown sugar', rate: 45, color: [0.62, 0.42, 0.22] },
  cocoa: { name: 'cocoa', rate: 30, color: [0.27, 0.15, 0.09] },
  butter: { name: 'butter', piece: 14, color: [0.99, 0.88, 0.55] },
  egg: { name: 'egg', piece: 50, color: [0.98, 0.78, 0.3] },
  milk: { name: 'milk', rate: 45, color: [0.97, 0.96, 0.92] },
  powder: { name: 'baking powder', piece: 4, color: [0.96, 0.96, 0.95] },
  soda: { name: 'baking soda', piece: 3, color: [0.96, 0.96, 0.96] },
  salt: { name: 'salt', piece: 1.5, color: [0.95, 0.95, 0.95] },
  vanilla: { name: 'vanilla', piece: 4, color: [0.3, 0.17, 0.08] },
  chips: { name: 'chocolate chips', rate: 50, color: [0.2, 0.11, 0.06] },
});

export const DRY = new Set(['flour', 'cocoa', 'powder', 'soda', 'salt']);

/** How much water each brings, as a share of its weight. */
const WATER = { egg: 0.75, milk: 0.88, butter: 0.16, vanilla: 0.5 };
/** How much fat. */
const FAT = { butter: 0.81, egg: 0.1, milk: 0.035, chips: 0.3, cocoa: 0.12 };

export function createBowl() {
  return {
    grams: Object.fromEntries(Object.keys(INGREDIENTS).map((k) => [k, 0])),
    /** In the order they first went in. */
    order: [],
    air: 0,
    eggs: 1,
    mixed: 1,
    gluten: 0,
    /** Butter's temperature: soft at 18–22°, cold below 14, melting past 30. */
    butterTemp: 19,
    /** Grams poured out, into pans. */
    out: 0,
    /** Work done by each tool, for the record. */
    work: { mixer: 0, spatula: 0 },
  };
}

export const total = (bowl) => Object.values(bowl.grams).reduce((a, b) => a + b, 0) - bowl.out;

const flourIn = (bowl) => bowl.grams.flour + bowl.grams.cocoa > 0;

/** `grams` of `kind` into the bowl. Adding an egg or flour resets how far that is mixed. */
export function add(bowl, kind, grams) {
  if (!(kind in bowl.grams) || grams <= 0) return 0;
  if (bowl.grams[kind] === 0) bowl.order.push(kind);
  const before = total(bowl);
  bowl.grams[kind] += grams;
  const share = grams / Math.max(1, before + grams);
  if (kind === 'egg') bowl.eggs = Math.max(0, bowl.eggs - share * 3);
  if (kind === 'flour' || kind === 'cocoa') bowl.mixed = Math.max(0, bowl.mixed - share * 2.5);
  if (kind === 'milk') bowl.mixed = Math.max(0, bowl.mixed - share * 0.6);
  return grams;
}

/**
 * Mixing for `dt` seconds with `tool` ('mixer' or 'spatula') at `speed` 0–1:
 * the work goes wherever the batter is at.
 */
export function mix(bowl, tool, dt, speed = 1) {
  if (total(bowl) <= 0) return;
  const w = dt * speed * (tool === 'mixer' ? 1 : 0.2);
  bowl.work[tool] += dt * speed;
  const g = bowl.grams;
  /** Creaming: soft butter, sugar, no flour yet. Cold butter creams slowly; melted barely at all. */
  if (!flourIn(bowl) && g.butter > 0 && g.sugar + g.brown > 0) {
    const t = bowl.butterTemp;
    const soft = t < 12 ? 0.15 : t < 17 ? 0.6 : t <= 24 ? 1 : t <= 30 ? 0.5 : 0.05;
    const cap = 0.25 + 0.75 * soft;
    bowl.air += (cap - bowl.air) * Math.min(1, w * 0.012 * soft);
  }
  /** Eggs beaten in. Beating them hard into the creamed butter keeps the air; dumped in all at once, some is lost. */
  if (bowl.eggs < 1) bowl.eggs = Math.min(1, bowl.eggs + w * 0.05);
  /** The flour: first worked in, then, past that, the gluten. */
  if (flourIn(bowl)) {
    if (bowl.mixed < 1) {
      const take = Math.min(1 - bowl.mixed, w * 0.12);
      bowl.mixed += take;
      /** Even working it in builds some, with the mixer. */
      bowl.gluten += take * (tool === 'mixer' ? 0.12 : 0.02);
    } else {
      bowl.gluten += w * (tool === 'mixer' ? 0.012 : 0.0025);
    }
    /** The mixer beats some air back out once the flour is in; folding keeps it. */
    if (tool === 'mixer') bowl.air = Math.max(0, bowl.air - w * 0.0015);
  }
}

/**
 * What the batter in the bowl will do, from its proportions and its mixing.
 * Every number is about 1 for a well-made batter of the usual kind, and moves
 * the way the baking would: more leavening rises more and coarser, too much
 * flour sets dry and tight, too little collapses, more sugar browns faster.
 */
export function formulaOf(bowl) {
  const g = bowl.grams;
  const all = Math.max(1, Object.values(g).reduce((a, b) => a + b, 0));
  const flour = g.flour + g.cocoa * 0.8;
  const f = Math.max(1, flour);
  const water = Object.entries(WATER).reduce((a, [k, s]) => a + g[k] * s, 0);
  const fat = Object.entries(FAT).reduce((a, [k, s]) => a + g[k] * s, 0);
  const sugar = g.sugar + g.brown;
  /** Leavening against the flour: about 3–4% baking powder, or a quarter of that in soda. */
  const lift = (g.powder + g.soda * 3.5) / f;
  const hydration = water / f;
  return {
    mass: all,
    flour, water, fat, sugar,
    hydration,
    fatRatio: fat / f,
    sugarRatio: sugar / f,
    eggRatio: g.egg / f,
    lift,
    /** How far the batter can rise, as a share of its own height: creamed air and leavening, held by the structure. */
    rise: Math.min(1.4, (0.12 + bowl.air * 0.38 + Math.min(lift, 0.08) * 7.5) * Math.min(1, 0.4 + g.egg / f * 1.4)),
    /** Leavening past what the structure holds: rises fast, then falls. */
    excess: Math.max(0, lift - 0.055) * 18,
    /** The temperature it sets at: eggs and flour set it sooner; sugar and fat hold it off. */
    setAt: 82 + 10 * Math.min(1.5, sugar / f) + 4 * Math.min(1, fat / f) - 6 * Math.min(1, g.egg / f),
    /** How strong the set crumb is: a weak one sinks. */
    structure: Math.min(1.6, (flour / all) * 3 + (g.egg / all) * 2.2),
    browning: 0.6 + 0.6 * Math.min(2, sugar / f) + (g.brown > 0 ? 0.15 : 0) + (g.egg / all) * 0.8 + (g.soda > 0 ? 0.25 : 0),
    tender: (fat / f + sugar / f * 0.6) / (1 + bowl.gluten * 2.5),
    tough: bowl.gluten,
    lumps: 1 - bowl.mixed,
    streaks: 1 - bowl.eggs,
    sweet: sugar / all,
    chocolate: (g.cocoa + g.chips * 0.5) / all,
    chips: g.chips / all,
    /** The batter's own color, raw. */
    color: colorOf(bowl),
  };
}

/** A weighted mix of the colors of what is in it. */
export function colorOf(bowl) {
  const g = bowl.grams;
  let r = 0, gg = 0, b = 0, w = 0;
  for (const [k, grams] of Object.entries(g)) {
    if (!grams || k === 'chips') continue;
    /** Cocoa colors far beyond its weight. */
    const weight = grams * (k === 'cocoa' ? 6 : k === 'vanilla' ? 2 : k === 'brown' ? 1.6 : 1);
    const c = INGREDIENTS[k].color;
    r += c[0] * weight; gg += c[1] * weight; b += c[2] * weight; w += weight;
  }
  if (!w) return [0.9, 0.86, 0.78];
  /** Creamed butter and sugar goes pale and fluffy. */
  const pale = Math.min(0.12, (1 - (g.cocoa ? 1 : 0)) * 0.1);
  return [r / w + pale * 0.3, gg / w + pale * 0.2, b / w + pale * 0.1].map((v) => Math.min(1, v));
}

/** Grams poured out of the bowl. */
export function pourOut(bowl, grams) {
  const take = Math.min(grams, total(bowl));
  bowl.out += take;
  return take;
}
