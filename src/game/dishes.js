/**
 * The menu: what each order is, its recipe by weight, the pans it is baked
 * in, the oven it wants, the steps on its ticket, and what the bake has to
 * say before a step is done.
 *
 * A step is read off the bowl, the oven and the cakes, never ticked by the
 * baker: the butter is creamed when the air is in it, a layer is baked when
 * a toothpick would come out clean, frosted when the coat covers it.
 * `ticket` turns the measurements (see grade.js) into the ticket's lines.
 */

export const DISHES = Object.freeze({
  layer: {
    id: 'layer', no: 1, menu: 'Birthday cake', name: 'Yellow birthday cake',
    blurb: 'two 8-inch layers, cream it properly, bake till a pick comes out clean, frost and sprinkle',
    tag: 'Two even layers, golden and tender, stacked with vanilla buttercream, smooth on the top and sides, and sprinkles.',
    pan: 'round', pans: 2, oven: 175, frosting: 'vanilla', each: 590,
    recipe: { butter: 170, sugar: 300, egg: 150, vanilla: 8, flour: 300, powder: 12, salt: 3, milk: 240 },
    steps: [
      { id: 'oven', what: 'Preheat the oven to 175°', short: 'oven' },
      { id: 'butter', what: 'Let the butter soften to 18–22°', short: 'butter' },
      { id: 'cream', what: 'Cream butter & sugar till pale', short: 'cream' },
      { id: 'eggs', what: 'Beat in the eggs & vanilla', short: 'eggs' },
      { id: 'dry', what: 'Flour, powder, salt & milk — fold just till mixed', short: 'dry' },
      { id: 'pans', what: 'Grease both pans, divide the batter', short: 'pans' },
      { id: 'bake', what: 'Bake till a toothpick comes out clean', short: 'bake' },
      { id: 'cool', what: 'Cool in the pans, turn out, cool on the rack', short: 'cool' },
      { id: 'frost', what: 'Stack on the stand, frost top & sides', short: 'frost' },
      { id: 'finish', what: 'Sprinkles, or pipe a border', short: 'finish' },
      { id: 'plate', what: 'Serve it', short: 'serve' },
    ],
  },
  cupcakes: {
    id: 'cupcakes', no: 2, menu: 'Chocolate cupcakes', name: 'Chocolate cupcakes',
    blurb: 'a dozen, filled evenly two-thirds up, domed, a swirl of buttercream on each',
    tag: 'Twelve even, domed chocolate cupcakes, moist inside, each with a piped swirl of buttercream.',
    pan: 'tin', pans: 1, oven: 175, frosting: 'vanilla', each: 50,
    recipe: { butter: 90, sugar: 150, egg: 100, vanilla: 4, flour: 115, cocoa: 35, powder: 6, salt: 2, milk: 120 },
    steps: [
      { id: 'oven', what: 'Preheat the oven to 175°', short: 'oven' },
      { id: 'butter', what: 'Let the butter soften to 18–22°', short: 'butter' },
      { id: 'cream', what: 'Cream butter & sugar till pale', short: 'cream' },
      { id: 'eggs', what: 'Beat in the eggs & vanilla', short: 'eggs' },
      { id: 'dry', what: 'Flour, cocoa, powder, salt & milk — just mixed', short: 'dry' },
      { id: 'fill', what: 'Fill all twelve cups, about 50 g each', short: 'fill' },
      { id: 'bake', what: 'Bake till a toothpick comes out clean', short: 'bake' },
      { id: 'cool', what: 'Out of the tin, cool on the rack', short: 'cool' },
      { id: 'pipe', what: 'Pipe a swirl on every one', short: 'pipe' },
      { id: 'finish', what: 'Sprinkles', short: 'finish' },
      { id: 'plate', what: 'Serve them', short: 'serve' },
    ],
  },
  cookies: {
    id: 'cookies', no: 3, menu: 'Chocolate chip cookies', name: 'Chocolate chip cookies',
    blurb: 'brown sugar and butter, a dozen scoops well apart, golden edges and soft middles',
    tag: 'A dozen even cookies, about three inches across, golden at the edges and soft in the middle, none run together.',
    pan: 'sheet', pans: 1, oven: 190, frosting: null, each: 45,
    recipe: { butter: 115, brown: 100, sugar: 65, egg: 50, vanilla: 4, flour: 185, soda: 3, salt: 3, chips: 170 },
    steps: [
      { id: 'oven', what: 'Preheat the oven to 190°', short: 'oven' },
      { id: 'butter', what: 'Let the butter soften to 18–22°', short: 'butter' },
      { id: 'cream', what: 'Cream butter & both sugars', short: 'cream' },
      { id: 'eggs', what: 'Beat in the egg & vanilla', short: 'eggs' },
      { id: 'dry', what: 'Flour, soda, salt, then the chips', short: 'dry' },
      { id: 'scoop', what: 'Twelve scoops on the sheet, well apart', short: 'scoop' },
      { id: 'bake', what: 'Bake till the edges are golden', short: 'bake' },
      { id: 'cool', what: 'Cool them on the rack', short: 'cool' },
      { id: 'plate', what: 'Serve them', short: 'serve' },
    ],
  },
});

export const MENU = Object.freeze(['layer', 'cupcakes', 'cookies']);

/** What goes in when: the creaming, then the eggs, then the dry and the milk. */
export const STAGES = Object.freeze({
  cream: ['butter', 'sugar', 'brown'],
  eggs: ['egg', 'vanilla'],
  dry: ['flour', 'cocoa', 'powder', 'soda', 'salt', 'milk', 'chips'],
});

/** The butter is soft enough to cream between these, °C. */
export const SOFT = Object.freeze([17, 23]);

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const deg = (t) => `${Math.round(t)}°`;

/**
 * The ticket's lines for `dish` from the measurements `p`: per step, how
 * far it has got (0 to 1), what to say about it, and whether it is done.
 * `words` lets the screen say the moves its own way.
 */
export function ticket(dish, p, words = {}) {
  const lines = [];
  const say = (id, fill, how, done) => lines.push({ id, fill: clamp01(fill), how, done: Boolean(done) });
  const t$ = words.temp ?? deg;
  const g$ = (v) => `${Math.round(v)} g`;
  for (const step of dish.steps) {
    const id = step.id;
    if (id === 'oven') {
      const o = p.oven;
      if (!o.set) say(id, 0, words.dial ?? 'turn the dial', false);
      else if (Math.abs(o.set - dish.oven) > 3) say(id, 0.3, `set to ${(words.oven ?? t$)(o.set)} — it wants ${(words.oven ?? t$)(dish.oven)}`, false);
      else say(id, o.ready ? 1 : clamp01((o.air - 22) / (o.set - 22)), o.ready ? `${t$(o.air)} — ready` : `heating… ${t$(o.air)}`, o.ready);
    } else if (id === 'butter') {
      const b = p.butter;
      const soft = b.temp >= 17 && b.temp <= 23;
      say(id, clamp01((b.temp - 6) / 12), b.inBowl ? `went in at ${t$(b.used)}` : soft ? `${t$(b.temp)} — soft` : b.temp < 17 ? `${t$(b.temp)} — still firm; ${words.wait ?? 'space to wait'}` : `${t$(b.temp)} — getting greasy`, b.inBowl ? b.used >= 15 : soft);
    } else if (id === 'cream') {
      const s = p.stage.cream;
      const air = p.bowl.air;
      say(id, s.measured * 0.4 + clamp01(air / 0.55) * 0.6, s.measured < 0.95 ? s.next : air < 0.55 ? `${words.mix ?? 'mixer on it'} — ${Math.round(clamp01(air / 0.55) * 100)}%` : 'pale and fluffy', s.measured >= 0.95 && air >= 0.5);
    } else if (id === 'eggs') {
      const s = p.stage.eggs;
      say(id, s.measured * 0.5 + p.bowl.eggs * 0.5 * (s.measured > 0 ? 1 : 0), s.measured < 0.95 ? s.next : p.bowl.eggs < 0.95 ? 'beat them in' : 'smooth', s.measured >= 0.95 && p.bowl.eggs >= 0.95);
    } else if (id === 'dry') {
      const s = p.stage.dry;
      const mixed = p.bowl.mixed;
      say(id, s.measured * 0.5 + mixed * 0.5 * (s.measured > 0 ? 1 : 0), s.measured < 0.95 ? s.next : mixed < 0.97 ? (words.fold ?? 'fold it in with the spatula') : p.bowl.gluten > 0.3 ? 'mixed — stop now' : 'just mixed', s.measured >= 0.95 && mixed >= 0.97);
    } else if (id === 'pans') {
      const pans = p.pans;
      const greased = pans.filter((x) => x.greased).length;
      const filled = pans.filter((x) => x.grams > 50).length;
      const fill = (greased / pans.length) * 0.3 + clamp01(pans.reduce((a, x) => a + x.grams, 0) / (dish.each * pans.length)) * 0.7;
      say(id, fill, greased < pans.length ? (words.grease ?? 'grease them first') : filled < pans.length ? 'pour the batter in' : pans.map((x) => g$(x.grams)).join(' · '), greased === pans.length && filled === pans.length);
    } else if (id === 'fill') {
      const cups = p.cups;
      const full = cups.filter((c) => c.grams > 30).length;
      say(id, full / 12, full < 12 ? `${full} of 12` : 'all twelve', full === 12);
    } else if (id === 'scoop') {
      const n = p.cookies.length;
      say(id, n / 12, n < 12 ? `${n} of 12` : p.fused ? 'too close — they will run together' : 'twelve, well apart', n >= 12);
    } else if (id === 'bake') {
      const b = p.bake;
      const how = !b.started ? 'into the oven' : b.inOven ? (b.picked ? `pick: ${b.picked}` : words.pick ?? 'test with a toothpick') : b.done ? 'out' : 'out — was it done?';
      say(id, b.progress, how, b.done && !b.inOven);
    } else if (id === 'cool') {
      const c = p.cool;
      say(id, c.progress, c.cooling ? `${t$(c.warm)} — ${c.how}` : c.how, c.done);
    } else if (id === 'frost') {
      const f = p.frost;
      say(id, f ? (f.top * 0.6 + f.side * 0.4) * (p.stacked ? 1 : 0.5) : 0, !p.stacked ? 'both layers on the stand' : !f ? (words.frost ?? 'load the spatula, then the cake') : f.melted > 0.2 ? 'it is melting — the cake is warm' : `top ${Math.round(f.top * 100)}% · sides ${Math.round(f.side * 100)}%`, f && p.stacked && f.top > 0.9 && f.side > 0.85);
    } else if (id === 'pipe') {
      const n = p.piped;
      say(id, n / 12, `${n} of 12`, n >= 12);
    } else if (id === 'finish') {
      const k = p.finish;
      say(id, clamp01(k / 30), k > 0 ? 'done' : 'sprinkles', k > 0);
    } else if (id === 'plate') {
      say(id, p.plated ? 1 : p.ready ? 0.5 : 0, p.plated ? 'served' : p.ready ? 'ready when you are' : '', p.plated);
    }
  }
  return lines;
}
