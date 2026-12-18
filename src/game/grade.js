/**
 * What the bake came to: measured off the bowl, the cakes and the frosting
 * by the same simulations that baked them, and marked out of a hundred.
 *
 * `measureDish` reads the game into plain numbers — how near each weight
 * came to the recipe, how far each stage of the mixing went, how each
 * layer or cup or cookie baked, how it is frosted. The ticket is written
 * from those (dishes.js), and `gradeDish` marks them when it is served.
 */

import { DISHES, SOFT, STAGES } from './dishes.js';
import { INGREDIENTS } from '../sim/batter.js';
import { centerSet, measureCake, surfaceTemp, toothpick } from '../sim/bake.js';
import { measureCookie } from '../sim/cookie.js';
import { measureFrosting } from '../sim/frost.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const sd = (xs) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};
const round = (v) => Math.max(0, Math.round(v));
/** Full marks inside [lo, hi], falling off outside by `per` a unit. */
function band(v, [lo, hi], points, per) {
  if (v >= lo && v <= hi) return points;
  const off = v < lo ? lo - v : v - hi;
  return Math.max(0, points - off * per);
}

/** How far a stage's weighing has got: the share of each thing in it weighed out, and what to weigh next. */
function stage(dish, bowl, names) {
  const items = names.filter((k) => dish.recipe[k]);
  if (!items.length) return { measured: 1, next: '' };
  const shares = items.map((k) => clamp01(bowl.grams[k] / (dish.recipe[k] * 0.97)));
  const next = items.find((k) => bowl.grams[k] < dish.recipe[k] * 0.97);
  const name = (k) => (k === 'egg' ? `eggs ${Math.round(bowl.grams.egg / 50)} of ${Math.round(dish.recipe.egg / 50)}` : `${INGREDIENTS[k].name} ${Math.round(bowl.grams[k])} of ${dish.recipe[k]} g`);
  return { measured: mean(shares), next: next ? name(next) : '' };
}

export function measureDish(game) {
  const dish = game.dish;
  const bowl = game.bowl;
  const oven = game.oven.state;
  const pans = game.pans.map((p) => ({ kind: p.kind, greased: p.greased > 0.5, grams: p.grams, where: p.where }));
  const cakes = game.cakes;
  const cups = game.pans.filter((p) => p.kind === 'tin').flatMap((p) => p.cups);
  const cupcakes = game.cupcakes;
  const sheet = game.pans.find((p) => p.kind === 'sheet')?.sheet;
  const cookies = sheet ? sheet.cookies : [];
  const stand = game.stand;

  /** Where the bake is: in, out, set. */
  let bake;
  if (dish.pan === 'sheet') {
    const ms = cookies.map(measureCookie);
    const edge = mean(ms.map((m) => m.edge));
    const pan = game.pans[0];
    bake = { started: ms.some((m) => m.baked > 0), inOven: pan.where === 'oven', progress: clamp01(edge / 0.7), done: edge >= 0.45, picked: '' };
  } else {
    const list = dish.pan === 'round' ? game.pans.map((p) => p.cake).filter(Boolean) : cups.map((c) => c.cake).filter(Boolean);
    const all = [...list, ...cakes.map((l) => l.cake), ...cupcakes.map((c) => c.cake)];
    const sets = all.map(centerSet);
    bake = {
      started: all.some((c) => c.baked > 0),
      inOven: game.pans.some((p) => p.where === 'oven'),
      progress: all.length ? Math.min(...sets) : 0,
      done: all.length > 0 && all.every((c) => toothpick(c) === 'clean'),
      picked: game.picked ?? '',
    };
  }

  /** Cooling: turned out, and down to room warmth. */
  let cool;
  if (dish.pan === 'round') {
    const out = cakes.length;
    const warm = cakes.length ? Math.max(...cakes.map((l) => surfaceTemp(l.cake))) : 99;
    const pansOn = game.pans.filter((p) => p.where === 'rack' && p.cake).length;
    cool = {
      progress: out / 2 * 0.5 + (out ? clamp01((95 - warm) / 65) * 0.5 : 0),
      how: out < 2 ? (pansOn ? 'ten minutes in the pans, then turn them out' : 'onto the rack') : warm > 30 ? 'let them cool' : 'cool',
      cooling: out >= 2 && warm > 30,
      done: out >= 2 && warm <= 30,
      warm,
    };
  } else if (dish.pan === 'tin') {
    const warm = cupcakes.length ? Math.max(...cupcakes.map((c) => surfaceTemp(c.cake))) : 99;
    cool = {
      progress: cupcakes.length ? 0.5 + clamp01((95 - warm) / 65) * 0.5 : 0,
      how: !cupcakes.length ? 'turn them out onto the rack' : warm > 32 ? 'let them cool' : 'cool',
      cooling: cupcakes.length > 0 && warm > 32,
      done: cupcakes.length >= 1 && warm <= 32,
      warm,
    };
  } else {
    const pan = game.pans[0];
    const warm = cookies.length ? Math.max(...cookies.map((c) => c.T[0])) : 99;
    const onRack = pan.where === 'rack';
    cool = { progress: onRack ? 0.5 + clamp01((90 - warm) / 55) * 0.5 : 0, how: !onRack ? 'onto the rack' : warm > 35 ? 'let them cool' : 'cool', cooling: onRack && warm > 35, done: onRack && warm <= 35, warm };
  }

  const frost = stand.frost ? measureFrosting(stand.frost) : null;
  const piped = cupcakes.filter((c) => c.frost && c.frost.rosettes.length).length;
  const finish = dish.pan === 'round'
    ? (stand.frost ? stand.frost.sprinkles.length + stand.frost.rosettes.length * 4 : 0)
    : cupcakes.reduce((a, c) => a + (c.frost ? c.frost.sprinkles.length : 0), 0);
  const fused = cookies.some((c) => c.fused);

  const ready = dish.pan === 'round'
    ? stand.layers.length > 0
    : dish.pan === 'tin' ? cupcakes.length > 0 : cookies.length > 0 && game.pans[0].where !== 'oven';

  return {
    dish: dish.id,
    oven: { set: oven.set, air: oven.air, ready: oven.ready },
    butter: game.butter,
    bowl: { air: bowl.air, eggs: bowl.grams.egg > 0 ? bowl.eggs : 0, mixed: bowl.grams.flour > 0 ? bowl.mixed : 0, gluten: bowl.gluten, grams: { ...bowl.grams } },
    stage: Object.fromEntries(Object.entries(STAGES).map(([k, names]) => [k, stage(dish, bowl, names)])),
    pans, cups: cups.map((c) => ({ grams: c.grams })), cookies, fused,
    bake, cool, frost, piped, finish,
    stacked: stand.layers.length >= 2,
    ready, plated: game.plated,
  };
}

/** The weighing: every ingredient near its weight, nothing that does not belong. */
function measureScore(dish, grams, points) {
  let off = 0, n = 0;
  const notes = [];
  for (const [k, want] of Object.entries(dish.recipe)) {
    const got = grams[k];
    const err = Math.abs(got - want) / want;
    off += Math.min(1, err * 2.5);
    n += 1;
    if (err > 0.12) notes.push(`${INGREDIENTS[k].name} ${Math.round(got)} g, not ${want}`);
  }
  for (const [k, got] of Object.entries(grams)) {
    if (!dish.recipe[k] && got > 2) {
      off += 0.6;
      notes.push(`${INGREDIENTS[k].name} doesn't belong`);
    }
  }
  const score = points * clamp01(1 - off / n);
  return { score, note: notes.length ? notes.slice(0, 2).join(' · ') : 'every weight on the money' };
}

function mixScore(bowl, butterUsed, points, creamed = true) {
  const air = clamp01(bowl.air / 0.55);
  const soft = butterUsed == null ? 0 : butterUsed < SOFT[0] - 2 ? 'cold' : butterUsed > SOFT[1] + 4 ? 'warm' : 'ok';
  const parts = [air * 0.4, bowl.eggs * 0.2, clamp01(1 - bowl.lumps * 3) * 0.2, clamp01(1 - (bowl.gluten - 0.15) / 0.5) * 0.2];
  const score = points * parts.reduce((a, b) => a + b, 0);
  const note = bowl.gluten > 0.45 ? 'overmixed once the flour went in — tough, tunneled crumb'
    : bowl.lumps > 0.1 ? 'flour still in lumps — fold a little longer'
      : creamed && air < 0.4 ? (soft === 'cold' ? 'the butter was too cold to cream' : soft === 'warm' ? 'the butter was too soft to hold air' : 'not creamed long enough — dense')
        : bowl.eggs < 0.8 ? 'the eggs were not beaten in' : 'creamed light, folded just right';
  return { score, note };
}

/** One cake, out of `points`: done through, moist, golden, risen and not sunk. */
function cakeScore(m, points) {
  const done = m.gummy > 0.02 ? clamp01(1 - m.gummy * 4) : 1;
  const moist = band(m.moist, [0.8, 0.95], 1, 6);
  const color = band(m.top, [0.45, 1.35], 1, 1.2);
  const sunk = clamp01(1 - m.sunk * 5);
  const score = points * (done * 0.4 + moist * 0.27 + color * 0.2 + sunk * 0.13);
  return score;
}

function cakeNote(ms) {
  const gummy = Math.max(...ms.map((m) => m.gummy));
  const moist = Math.min(...ms.map((m) => m.moist));
  const top = Math.max(...ms.map((m) => m.top));
  const pale = Math.min(...ms.map((m) => m.top));
  const sunk = Math.max(...ms.map((m) => m.sunk));
  if (gummy > 0.05) return 'gummy in the middle — underbaked';
  if (sunk > 0.1) return 'it fell in the middle — the door, or out too soon';
  if (moist < 0.78) return 'dry — it baked too long';
  if (top > 1.6) return 'dark on top — too hot, or too long';
  if (pale < 0.35) return 'pale — a touch longer, or hotter';
  return 'baked through, moist and golden';
}

export function gradeDish(dishOrId, p, game) {
  const dish = typeof dishOrId === 'string' ? DISHES[dishOrId] : dishOrId;
  const parts = [];
  const add = (key, label, score, max, note) => parts.push({ key, label, score: round(score), max, note });
  const bowl = game.bowl;
  /** How the batter was mixed: the bowl's own record of it. */
  const f = { air: bowl.air, eggs: bowl.grams.egg > 0 ? bowl.eggs : 0, lumps: 1 - bowl.mixed, gluten: bowl.gluten };
  const g = bowl.grams;

  const m = measureScore(dish, g, 15);
  add('measure', 'weighing', m.score, 15, m.note);

  if (dish.id === 'layer') {
    const x = mixScore(f, game.butter.used, 15);
    add('mix', 'mixing', x.score, 15, x.note);
    const layers = game.cakes.map((l) => measureCake(l.cake));
    const baked = layers.length ? mean(layers.map((ms) => cakeScore(ms, 30))) * Math.min(1, layers.length / 2) : 0;
    add('bake', 'the bake', baked, 30, layers.length ? cakeNote(layers) : 'never baked');
    const hs = layers.map((l) => l.height);
    const even = hs.length >= 2 ? clamp01(1 - Math.abs(hs[0] - hs[1]) / 0.4) : 0;
    const flat = layers.length ? clamp01(1 - (Math.max(...layers.map((l) => l.dome)) - 0.1) / 0.4) : 0;
    const clean = layers.length ? clamp01(1 - Math.max(...layers.map((l) => l.stuck)) * 2) : 0;
    const stacked = game.stand.layers.length;
    add('layers', 'layers', (even * 5 + flat * 3 + clean * 2) * (stacked >= 2 ? 1 : 0.4), 10,
      stacked < 2 ? 'only one layer on the stand' : clean < 0.6 ? 'stuck in the pan — grease it' : even < 0.6 ? 'uneven layers — weigh the batter into the pans' : flat < 0.5 ? 'domed — a lopsided stack' : 'two even layers');
    const fr = game.stand.frost ? measureFrosting(game.stand.frost) : null;
    const frostScore = fr ? 6 * clamp01(fr.top / 0.95) + 6 * clamp01(fr.side / 0.9) + 4 * clamp01(fr.topEven / 0.85) + 4 * clamp01(1 - fr.melted * 1.5) : 0;
    add('frost', 'frosting', frostScore, 20, !fr ? 'not frosted' : fr.melted > 0.3 ? 'frosted warm — it slid and melted' : fr.top < 0.9 ? 'bare patches on top' : fr.side < 0.85 ? 'the sides need more' : fr.topEven < 0.75 ? 'lumpy — smooth it with a few more strokes' : fr.heavy ? 'heavy-handed, but smooth' : 'smooth, top and sides');
    const fin = fr ? fr.sprinkles + fr.rosettes * 4 : 0;
    add('finish', 'finish', fin >= 30 ? 10 : fin > 0 ? 5 + 5 * fin / 30 : 0, 10, fin >= 30 ? 'it looks like a birthday' : fin > 0 ? 'a few more sprinkles' : 'plain');
  } else if (dish.id === 'cupcakes') {
    const x = mixScore(f, game.butter.used, 10);
    add('mix', 'mixing', x.score, 10, x.note);
    const cc = game.cupcakes;
    const ms = cc.map((c) => measureCake(c.cake));
    add('bake', 'the bake', ms.length ? mean(ms.map((mm) => cakeScore(mm, 30))) * Math.min(1, ms.length / 12) : 0, 30, ms.length ? cakeNote(ms) : 'never baked');
    const grams = cc.map((c) => c.cake.grams);
    const spread = grams.length ? sd(grams) / Math.max(1, mean(grams)) : 1;
    add('even', 'even', 10 * clamp01(1 - spread * 4) * Math.min(1, cc.length / 12), 10, cc.length < 12 ? `${cc.length} of 12` : spread > 0.15 ? 'uneven — some full, some short' : 'all the same size');
    const domed = ms.length ? mean(ms.map((mm) => band(mm.dome, [0.08, 0.4], 1, 3))) : 0;
    add('dome', 'domes', 5 * domed, 5, domed > 0.8 ? 'nicely domed' : 'flat or cracked');
    const piped = cc.filter((c) => c.frost && c.frost.rosettes.length).length;
    const melted = cc.some((c) => c.frost && c.frost.melted > 0.3);
    add('pipe', 'piping', 20 * (piped / 12) * (melted ? 0.6 : 1), 20, piped < 12 ? `${piped} of 12 piped` : melted ? 'piped warm — they slumped' : 'a swirl on every one');
    const sp = cc.filter((c) => c.frost && c.frost.sprinkles.length > 3).length;
    add('finish', 'finish', 10 * clamp01(sp / 10), 10, sp >= 10 ? 'sprinkled' : sp > 0 ? 'a few sprinkled' : 'plain');
  } else {
    const x = mixScore(f, game.butter.used, 10, false);
    add('mix', 'mixing', x.score, 10, x.note);
    const cookies = game.pans[0].sheet.cookies;
    const ms = cookies.map(measureCookie);
    const edge = mean(ms.map((c) => band(c.edge, [0.55, 1.35], 1, 1.4)));
    const soft = mean(ms.map((c) => clamp01((c.chewy - 0.15) / 0.3)));
    const set = mean(ms.map((c) => clamp01((c.set - 0.6) / 0.35)));
    add('bake', 'the bake', ms.length ? 15 * edge + 12 * soft + 8 * set : 0, 35,
      !ms.length ? 'never baked' : set < 0.7 ? 'raw in the middle' : edge < 0.6 ? (mean(ms.map((c) => c.edge)) < 0.55 ? 'pale — a minute more' : 'too dark at the edges') : soft < 0.5 ? 'crisp right through — out sooner' : 'golden edges, soft middles');
    const d = ms.map((c) => c.diameter);
    const size = ms.length ? 7 * band(mean(d), [2.6, 3.5], 1, 2) + 8 * clamp01(1 - (sd(d) - 0.08) / 0.3) : 0;
    add('size', 'size', size, 15, !ms.length ? '' : mean(d) < 2.5 ? 'thick and small — warm the butter, or a bigger scoop' : mean(d) > 3.6 ? 'spread thin' : sd(d) > 0.25 ? 'uneven sizes' : `about ${mean(d).toFixed(1)}" each, all alike`);
    const fused = ms.filter((c) => c.fused).length;
    add('apart', 'spacing', 10 * clamp01(1 - fused / Math.max(1, ms.length) * 2), 10, fused ? `${fused} ran together` : 'none touching');
    add('count', 'a dozen', 15 * clamp01(ms.length / 12), 15, ms.length >= 12 ? 'a full dozen' : `${ms.length} of 12`);
  }

  const total = Math.min(100, parts.reduce((a, b) => a + b.score, 0));
  const stars = total >= 90 ? 5 : total >= 76 ? 4 : total >= 60 ? 3 : total >= 40 ? 2 : 1;
  const verdict = total >= 90 ? 'Bakery case. Put it in the window.' : total >= 76 ? 'Bake sale sellout.' : total >= 60 ? 'Homemade and proud of it.' : total >= 40 ? 'Lovingly lopsided.' : 'There is always store-bought.';
  void p;
  return { dish: dish.id, parts, total, stars, verdict };
}
