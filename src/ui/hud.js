/**
 * The bar along the bottom: the oven, the bowl, and the clock. Everything
 * here can also be done on the counter itself — the dial and the door on the
 * oven, the mixer picked up and put in the bowl, the scale's tare button — so
 * the bar is for the baker who would rather press something, and for a
 * phone. Over it, which way the camera is looking: the whole counter, or the
 * bowl, the oven or the stand close up. And over the bowl while something is
 * going in, what the scale says against what the recipe wants.
 */

import { INGREDIENTS, total } from '../sim/batter.js';
import { FAST } from '../game/game.js';
import { units } from './units.js';

export function createHud({ game, root = document.body }) {
  const bar = document.createElement('div');
  bar.id = 'bar';
  bar.innerHTML = `
    <div class="views" role="radiogroup" aria-label="Look at">
      <button class="chip" role="radio" aria-checked="true" data-view="all" title="The whole counter (V)">all</button>
      <button class="chip" role="radio" aria-checked="false" data-view="bowl" title="Close in on the bowl (V)">bowl</button>
      <button class="chip" role="radio" aria-checked="false" data-view="oven" title="Close in on the oven (V)">oven</button>
      <button class="chip" role="radio" aria-checked="false" data-view="stand" title="Close in on the stand (V)">stand</button>
    </div>
    <div class="group heat" role="group" aria-label="The oven">
      <button class="chip round" data-act="down" title="Turn the oven down ([)" aria-label="Turn the oven down">−</button>
      <div class="thermo" aria-label="The oven">
        <span class="chip label">oven</span>
        <span class="temp" data-out="set">off</span>
        <span class="air" data-out="air"></span>
      </div>
      <button class="chip round" data-act="up" title="Turn the oven up (])" aria-label="Turn the oven up">+</button>
      <button class="chip" data-act="door" title="Open or shut the door (D)">door <b data-out="door">shut</b></button>
      <button class="chip" data-act="move" title="Pans in, pans out, turn them out (O)">pans in</button>
    </div>
    <div class="group moves" role="group" aria-label="The bowl">
      <button class="chip" data-act="mixer" aria-pressed="false" title="Run the mixer in the bowl (M)">mixer</button>
      <button class="chip" data-act="fold" aria-pressed="false" title="Fold with the spatula (F)">fold</button>
      <button class="chip" data-act="egg" title="Crack an egg into the bowl (E)">egg</button>
      <button class="chip" data-act="tare" title="Zero the scale (T)">tare</button>
    </div>
    <div class="group tools" role="group" aria-label="The clock">
      <button class="chip" data-act="fast" aria-pressed="false" title="Hurry the clock while you wait (space)">wait ×${FAST}</button>
      <button class="chip" data-act="units" title="Celsius or Fahrenheit">°C</button>
    </div>
  `;
  root.appendChild(bar);

  const hint = document.createElement('p');
  hint.id = 'hint';
  hint.setAttribute('role', 'status');
  root.appendChild(hint);

  /** What the scale reads against the recipe, over the bowl; how full a pan is, over the pan. */
  const tag = document.createElement('p');
  tag.id = 'probe-tag';
  tag.hidden = true;
  root.appendChild(tag);

  const out = (name) => bar.querySelector(`[data-out="${name}"]`);
  const act = (name) => bar.querySelector(`[data-act="${name}"]`);

  bar.addEventListener('click', (event) => {
    const view = event.target.closest('button[data-view]');
    if (view) game.look(view.dataset.view);
    const button = event.target.closest('button[data-act]');
    if (!button) return;
    const name = button.dataset.act;
    if (name === 'down') game.nudgeDial(-1);
    else if (name === 'up') game.nudgeDial(1);
    else if (name === 'door') game.openDoor();
    else if (name === 'move') game.moveAll();
    else if (name === 'mixer') game.setMixing('mixer');
    else if (name === 'fold') game.setMixing('spatula');
    else if (name === 'egg') game.crackEgg();
    else if (name === 'tare') game.tare();
    else if (name === 'fast') game.fast = !game.fast;
    else if (name === 'units') units.toggle();
  });
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel']) bar.addEventListener(type, (e) => e.stopPropagation());

  const views = bar.querySelector('.views');
  const measure = () => {
    const top = Math.min(bar.getBoundingClientRect().top, views.getBoundingClientRect().top);
    const root = document.documentElement.style;
    root.setProperty('--bar-top', `${Math.max(0, Math.round(window.innerHeight - top))}px`);
    /**
     * The ticket runs down the left and the bar sits in the middle of the
     * bottom: on a window narrow enough for them to meet, the ticket stops
     * short of the bar and the hint line over it, and its steps scroll.
     */
    const ticket = document.getElementById('ticket');
    const right = ticket ? ticket.getBoundingClientRect().right : 320;
    const meets = bar.getBoundingClientRect().left < right + 12;
    root.setProperty('--ticket-floor', meets ? `${Math.round(window.innerHeight - top) + 48}px` : '0px');
  };
  new ResizeObserver(measure).observe(bar);
  window.addEventListener('resize', measure);
  new MutationObserver(measure).observe(document.body, { attributes: true, attributeFilter: ['data-shape', 'data-short'] });
  measure();

  const NAMES = { ...Object.fromEntries(Object.entries(INGREDIENTS).map(([k, v]) => [k, v.name])) };
  const HINTS = {
    knob: 'click to turn the oven up · right-click, or roll the wheel, to turn it down',
    door: 'click to open or shut the door — every peek lets the heat out',
    tare: 'click to zero the scale',
    eggs: 'click to crack an egg into the bowl',
    butter: 'click to pick up the butter · then hold it over the bowl',
    mixer: 'click to pick up the mixer · then click the bowl to start it',
    spatula: 'click to pick up the spatula · then click the bowl to fold',
    offset: 'click to pick up the frosting spatula',
    piping: 'click to pick up the piping bag',
    sprinkles: 'click to pick up the sprinkles',
    scoop: 'click to pick up the scoop',
    toothpicks: 'click to pick up a toothpick',
    spray: 'click to pick up the baking spray',
    cream: 'click to load the spatula with buttercream',
  };
  const touch = globalThis.matchMedia?.('(hover: none) and (pointer: coarse)').matches ?? false;
  const HOLD = touch ? 'hold over the bowl to pour' : 'hold the button down over the bowl to pour';
  const TOOL = {
    butter: `${HOLD} · esc to put it down`,
    mixer: 'click the bowl to start or stop the mixer · esc to put it down',
    spatula: 'click the bowl to fold, and again to stop · esc to put it down',
    bowl: 'hold over a pan to pour the batter in · click off the pans to put the bowl down',
    spray: 'click a pan to grease it',
    toothpicks: 'click a cake to test it: wet, moist crumbs, or clean',
    scoop: 'click the sheet to drop a scoop of dough — leave room to spread',
    offset: 'click the buttercream to load the blade · click the cake to drop it · drag over the top to spread, round the edge for the sides',
    piping: 'click the cake to pipe a rosette',
    sprinkles: 'click the cake to shake on sprinkles',
  };

  let looking = null, lastTool = null, lastDish = null;
  const text = (el, t) => {
    if (el.textContent !== t) el.textContent = t;
  };
  const flag = (el, name, on) => {
    if (el.getAttribute(name) !== String(on)) el.setAttribute(name, String(on));
  };

  return {
    /** The bar, with the hint's line over it, and the view chips: the shot is framed clear of all of them. */
    covers: () => {
      const r = bar.getBoundingClientRect();
      const line = 48;
      return [new DOMRect(r.left, r.top - line, r.width, r.height + line), views.getBoundingClientRect()];
    },
    update(screen) {
      const dish = game.dish;
      if (lastDish !== dish) {
        lastDish = dish;
        const stand = views.querySelector('[data-view="stand"]');
        stand.textContent = dish.id === 'layer' ? 'stand' : 'rack';
        stand.title = dish.id === 'layer' ? 'Close in on the stand (V)' : 'Close in on the rack (V)';
        act('egg').hidden = false;
      }
      if (looking !== game.view) {
        looking = game.view;
        for (const b of views.querySelectorAll('button')) flag(b, 'aria-checked', b.dataset.view === looking);
      }
      const o = game.oven.state;
      text(out('set'), o.set ? units.oven(o.set) : 'off');
      text(out('air'), o.set || o.air > 30 ? units.temp(o.air) : '');
      out('set').dataset.hot = !o.set ? 'cold' : o.ready ? 'ready' : 'heating';
      text(out('door'), o.door ? 'open' : 'shut');
      flag(act('door'), 'aria-pressed', o.door);
      act('units').textContent = units.c ? '°C' : '°F';
      const pans = game.pans;
      const inOven = pans.some((p) => p.where === 'oven');
      const ready = pans.some((p) => p.where === 'counter' && !p.done && (p.kind === 'sheet' ? p.sheet.cookies.length : p.grams > 5));
      const cooling = pans.some((p) => p.where === 'rack' && p.kind !== 'sheet');
      const move = act('move');
      text(move, inOven ? 'pans out' : ready ? 'pans in' : cooling ? 'turn out' : 'pans in');
      move.disabled = !inOven && !ready && !cooling;
      flag(act('mixer'), 'aria-pressed', game.mixing === 'mixer');
      flag(act('fold'), 'aria-pressed', game.mixing === 'spatula');
      act('mixer').disabled = act('fold').disabled = total(game.bowl) <= 0;
      act('egg').disabled = game.eggsLeft <= 0;
      flag(act('fast'), 'aria-pressed', game.fast);
      text(act('fast'), `wait ×${game.hurry}`);
      const hand = game.hand;
      if (lastTool !== hand.tool) {
        lastTool = hand.tool;
        document.body.dataset.tool = hand.tool;
      }

      /** What the pointer is over, and what it would do there. */
      const z = game.zone;
      let line = '';
      if (TOOL[hand.tool]) line = TOOL[hand.tool];
      else if (INGREDIENTS[hand.tool]) line = INGREDIENTS[hand.tool].piece ? `click over the bowl for a spoonful of ${NAMES[hand.tool]} · esc to put it down` : `${HOLD} · esc to put it down`;
      else if (z.hot && HINTS[z.hot]) line = HINTS[z.hot];
      else if (z.hot && INGREDIENTS[z.hot]) line = `click to pick up the ${NAMES[z.hot]}`;
      else if (z.thing?.type === 'pan') {
        const p = z.thing.pan;
        line = p.where === 'counter' ? (p.done ? 'empty' : 'click to put it in the oven') : p.where === 'oven' ? 'click to take it out onto the rack' : p.kind === 'sheet' ? 'cooling on the sheet' : 'click to turn it out of the pan';
      } else if (z.thing?.type === 'layer') line = 'click to put it on the stand';
      else if (z.zone === 'bowl') line = total(game.bowl) > 0 ? (dish.pan === 'sheet' ? 'click to pick up the scoop' : 'click to pick up the bowl and pour') : 'the bowl — weigh things into it';
      text(hint, line);

      /** The scale's reading against the recipe, over the bowl, while something is going in. */
      let reading = '';
      let at = null;
      const kind = hand.tool;
      if (screen && INGREDIENTS[kind] && (z.zone === 'bowl' || game.pouring)) {
        const want = dish.recipe[kind] ?? 0;
        const got = game.bowl.grams[kind];
        reading = want ? `${NAMES[kind]} ${Math.round(got)} / ${want} g` : `${NAMES[kind]} ${Math.round(got)} g — not in this one`;
        at = screen(game.worldOf('bowl'));
      } else if (screen && kind === 'butter' && (z.zone === 'bowl' || game.pouring)) {
        reading = `butter ${Math.round(game.bowl.grams.butter)} / ${dish.recipe.butter} g · ${units.temp(game.butter.temp)}`;
        at = screen(game.worldOf('bowl'));
      } else if (screen && z.zone === 'bowl' && hand.tool === 'hand' && total(game.bowl) > 0) {
        reading = `${Math.round(total(game.bowl))} g of batter`;
        at = screen(game.worldOf('bowl'));
      } else if (screen && z.hot === 'butter') {
        reading = `butter ${units.temp(game.butter.temp)}`;
        at = screen(game.worldOf('butter'));
      } else if (screen && kind === 'bowl' && z.thing?.type === 'pan') {
        const p = z.thing.pan;
        const g = p.kind === 'tin' ? z.thing.cup?.grams ?? 0 : p.grams;
        reading = `${Math.round(g)} / ${dish.each} g`;
        at = screen(game.worldOf('pans'));
      } else if (screen && z.zone === 'oven') {
        reading = units.temp(o.air);
        at = screen(game.worldOf('oven'));
      }
      if (reading && at) {
        tag.hidden = false;
        tag.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y - 40)}px) translate(-50%, -100%)`;
        text(tag, reading);
      } else tag.hidden = true;
    },
  };
}
