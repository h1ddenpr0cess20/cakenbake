/**
 * The baker's conscience: a short line when something wants attention that
 * the baker may not have noticed. Read off the same state the bake is made
 * from; one note at a time, held long enough to be read.
 */

import { SOFT } from '../game/dishes.js';
import { INGREDIENTS } from '../sim/batter.js';
import { centerSet, surfaceTemp } from '../sim/bake.js';
import { measureCookie } from '../sim/cookie.js';
import { units } from './units.js';

const HOLD = 2.5;

export function createNotes({ game, root = document.body }) {
  const note = document.createElement('p');
  note.id = 'note';
  note.setAttribute('role', 'status');
  note.hidden = true;
  root.appendChild(note);

  let shown = null, since = 0, check = 0;
  let told = null, toldFor = 0;
  const tell = (line, seconds = 2.6) => {
    told = line;
    toldFor = seconds;
    check = 0;
  };
  const PICK = {
    wet: 'Wet batter on the pick. Shut the door and give it longer.',
    crumbs: 'A few moist crumbs — nearly there. A couple more minutes.',
    clean: 'Clean! Out it comes.',
  };
  /** Why a wait stopped by itself: what is ready for the baker now. */
  const REACHED = {
    oven: () => 'The oven is up to heat.',
    butter: () => 'The butter is soft — ready to cream.',
    cream: () => 'Pale and fluffy. That’s creamed.',
    eggs: () => 'The eggs are beaten in.',
    dry: () => 'Just mixed — stop there.',
    mixed: () => 'Just mixed — stop there.',
    creamed: () => 'Pale and fluffy. That’s creamed.',
    out: () => (game.dish.pan === 'sheet' ? 'Golden at the edges. Out they come.' : 'A toothpick would come out clean. Out they come.'),
    turn: () => 'Ten minutes in the pans. Turn them out.',
    long: () => 'An hour and a half on the clock.',
    cool: () => (game.dish.frosting ? 'Cool enough to frost.' : 'Cool. Ready to serve.'),
  };
  game.on((e) => {
    if (e.type === 'preheated') tell(`Ding — ${units.temp(e.set)} and holding. The oven is ready.`, 3);
    else if (e.type === 'pan-in' && e.cold) tell('The oven isn’t up to heat yet — it will bake slow and pale, and may not rise.', 3.4);
    else if (e.type === 'pick') tell(PICK[e.result], 2.8);
    else if (e.type === 'pick-cookie') tell('Cookies don’t take a toothpick — watch the edges go golden.');
    else if (e.type === 'empty-pan') tell('Nothing in it yet — pour the batter in first.');
    else if (e.type === 'bowl-empty') tell('The bowl is empty.');
    else if (e.type === 'grease-late') tell('Grease the pan before the batter goes in.');
    else if (e.type === 'unmold') tell(e.stuck > 0.3 ? 'It stuck and tore coming out. Grease the pans, and let it cool ten minutes first.' : 'Turned out clean. Let it cool before it is frosted.', 3.2);
    else if (e.type === 'stack') tell(e.n === 1 ? 'One on the stand. Now the other on top.' : 'Stacked. Load the spatula and frost it.', 2.6);
    else if (e.type === 'stand-full') tell('The stand has its layers.');
    else if (e.type === 'mixing' && e.tool === 'mixer' && game.bowl.grams.flour > 0 && game.bowl.mixed >= 0.98) tell('The flour is mixed — the mixer only makes it tough from here.', 3);
    else if (e.type === 'spray') tell('Greased.', 1.2);
    else if (e.type === 'fast' && e.reached && REACHED[e.reached]) tell(REACHED[e.reached](), 3);
  });

  /** The most pressing thing, or nothing, in order of how much it is costing the bake. */
  function pressing() {
    if (game.plated) return null;
    const o = game.oven.state;
    const bowl = game.bowl;
    const dish = game.dish;
    const pans = game.pans;
    const baking = pans.some((p) => p.where === 'oven');
    if (o.door && baking && o.openFor > 0 && game.oven.state.air < o.set - 25) return 'The door’s open — the heat is pouring out. Shut it!';
    /** Something in the oven past done. */
    for (const p of pans) {
      if (p.where !== 'oven') continue;
      if (p.kind === 'sheet') {
        const ms = p.sheet.cookies.map(measureCookie);
        const edge = ms.length ? ms.reduce((a, m) => a + m.edge, 0) / ms.length : 0;
        if (edge > 1.25) return 'The cookie edges are going dark — out they come!';
        continue;
      }
      const cakes = p.kind === 'round' ? [p.cake] : p.cups.map((c) => c.cake);
      const set = cakes.filter(Boolean);
      if (set.length && set.every((c) => centerSet(c) >= 1) && set.some((c) => c.baked > 60 && c.top[0] > 1.3)) return 'It’s getting dark on top — test it and take it out.';
    }
    if (game.mixing === 'mixer' && bowl.grams.flour > 0 && bowl.mixed >= 1 && bowl.gluten > 0.3) return 'Stop the mixer! The flour is in — it’s getting tough.';
    if (game.mixing === 'spatula' && bowl.grams.flour > 0 && bowl.mixed >= 1 && bowl.gluten > 0.35) return 'It’s mixed — stop folding.';
    if (game.mixing === 'mixer' && bowl.grams.butter > 0 && bowl.grams.flour === 0 && bowl.butterTemp < SOFT[0] - 3) return `The butter is too cold to cream (${units.temp(bowl.butterTemp)}) — it won’t take air.`;
    if (game.mixing && bowl.grams.flour > 0 && bowl.grams.milk === 0 && dish.recipe.milk) return 'The milk goes in with the flour.';
    for (const [k, g] of Object.entries(bowl.grams)) {
      const want = dish.recipe[k];
      if (want && g > want * 1.15 && g - want > 3) return `That’s too much ${INGREDIENTS[k].name} — ${Math.round(g)} g, it wants ${want}.`;
    }
    /** Frosting a warm cake. */
    const stand = game.stand;
    if (stand.frost && stand.layers.length && surfaceTemp(stand.layers[stand.layers.length - 1].cake) > 32 && stand.frost.load + stand.frost.top.reduce((a, b) => a + b, 0) > 0.5) return 'The cake is still warm — the buttercream will melt and slide.';
    if (baking && !o.set) return 'The oven is off!';
    return null;
  }

  return {
    update(dt) {
      since += dt;
      check -= dt;
      toldFor -= dt;
      if (check > 0) return;
      check = 0.4;
      const want = toldFor > 0 ? told : pressing();
      if (want === shown) return;
      if (shown && since < HOLD) return;
      shown = want;
      since = 0;
      note.hidden = !want;
      if (want) {
        note.textContent = want;
        note.classList.remove('in');
        void note.offsetWidth;
        note.classList.add('in');
      }
    },
  };
}
