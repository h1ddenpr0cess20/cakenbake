/**
 * The ticket: what the bake is, the steps to it, and how each is going — read
 * off the bowl, the oven and the cakes, not ticked by the baker. A step is
 * done when the bake says so.
 * The steps are the dish's own (see game/dishes.js); a new order writes a new
 * ticket.
 */

import { ticket } from '../game/dishes.js';
import { units } from './units.js';

export function clockText(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** No right button and no keys under a finger: the moves are spelled the way this screen makes them. */
const touch = globalThis.matchMedia?.('(hover: none) and (pointer: coarse)').matches ?? false;
const WORDS = Object.freeze({
  dial: touch ? 'tap + on the oven' : 'turn the dial',
  wait: touch ? 'tap wait to hurry' : 'space to wait',
  mix: touch ? 'mixer on' : 'mixer in the bowl',
  fold: touch ? 'tap fold — just till mixed' : 'fold it in with the spatula',
  grease: touch ? 'baking spray, then tap each pan' : 'grease them first',
  pick: touch ? 'test it with a toothpick' : 'test with a toothpick',
  frost: touch ? 'tap the buttercream, then the cake' : 'load the spatula, then the cake',
  get temp() { return (t) => units.temp(t); },
  get oven() { return (t) => units.text(`${Math.round(t)}°`); },
});

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function createCard({ game, root = document.body }) {
  const card = document.createElement('section');
  card.id = 'ticket';
  card.className = 'framed';
  card.setAttribute('aria-label', 'The order');
  card.innerHTML = `
    <header>
      <span class="chip"><i class="star" aria-hidden="true">★</i> from the oven</span>
      <span class="chip no"></span>
    </header>
    <h1><button type="button" class="dish" title="Change the order"></button></h1>
    <p class="tag"></p>
    <ol></ol>
    <p class="now" aria-hidden="true"></p>
    <footer>
      <span class="clock chip" data-out="clock">0:00</span>
      <button class="chip plate" data-act="plate" disabled title="Serve it (enter)">serve</button>
    </footer>
  `;
  root.appendChild(card);
  const list = card.querySelector('ol');
  /** Which ends of the list have steps scrolled past them. */
  const more = () => {
    const up = list.scrollTop > 2, down = list.scrollTop + list.clientHeight < list.scrollHeight - 2;
    list.dataset.more = [up && 'up', down && 'down'].filter(Boolean).join(' ');
  };
  list.addEventListener('scroll', more, { passive: true });
  new ResizeObserver(more).observe(list);

  const plate = card.querySelector('[data-act="plate"]');
  plate.addEventListener('click', () => game.plateIt());
  /** The dish's name is the way back to the menu: tap it for another order. */
  card.querySelector('.dish').addEventListener('click', () => api.onChange?.());
  for (const type of ['pointerdown', 'pointerup', 'pointermove']) card.addEventListener(type, (e) => e.stopPropagation());

  let written = null;
  let last = '';
  /** A change of units rewrites the ticket, its temperatures with it. */
  units.on(() => {
    written = null;
  });

  /** The ticket for the dish on the rail: its name, its line, and a row for every step. */
  function write(dish) {
    written = dish;
    last = '';
    api.current = null;
    card.querySelector('.no').textContent = `no. ${dish.no}`;
    card.querySelector('.dish').textContent = dish.name;
    card.querySelector('.tag').textContent = units.text(dish.tag);
    card.querySelector('ol').innerHTML = dish.steps.map((s) => `
      <li data-step="${s.id}"><span class="what">${escape(units.text(s.what))}</span><span class="short">${escape(s.short)}</span><span class="how"></span>${s.id === 'plate' ? '' : '<i class="bar"><b></b></i>'}</li>`).join('');
    list.scrollTop = 0;
    more();
  }

  const step = (name) => card.querySelector(`[data-step="${name}"]`);

  function show({ id, how = '', fill = 0, done = false }) {
    const li = step(id);
    li.querySelector('.how').textContent = how;
    const bar = li.querySelector('.bar b');
    if (bar) bar.style.width = `${Math.round(Math.max(0, Math.min(1, fill)) * 100)}%`;
    li.dataset.done = done ? 'true' : 'false';
  }

  const api = {
    /** Set by whoever owns the menu: what a tap on the dish's name does. */
    onChange: null,
    /** The step in hand, last time the ticket looked. */
    current: null,
    /** Where the ticket is, for the kitchen's camera to keep clear of. */
    covers: () => [card.getBoundingClientRect()],
    update() {
      const dish = game.dish;
      if (dish !== written) write(dish);
      const p = game.progress;
      if (!p) return;
      const key = JSON.stringify(ticket(dish, p, WORDS)) + Math.floor(game.clock) + units.c;
      if (key === last) return;
      last = key;

      const lines = ticket(dish, p, WORDS);
      for (const line of lines) show(line);
      plate.disabled = !p.ready || p.plated;
      card.querySelector('[data-out="clock"]').textContent = clockText(game.clock);

      /** On a narrow screen only the step in hand is spelled out. */
      const next = lines.find((l) => !l.done) ?? lines[lines.length - 1];
      const li = step(next.id);
      /** The list scrolls when the window is short: keep the step in hand in sight. */
      if (li.dataset.step !== api.current) {
        api.current = li.dataset.step;
        for (const other of card.querySelectorAll('li[data-now]')) delete other.dataset.now;
        li.dataset.now = '';
        const ol = card.querySelector('ol');
        /** The step before it in sight too, whole, so the list reads on from what was just done. */
        const from = li.previousElementSibling ?? li;
        if (ol.scrollHeight > ol.clientHeight) ol.scrollTop = Math.max(0, from.offsetTop - ol.offsetTop - ol.clientTop);
        more();
      }
      card.querySelector('.now').textContent = `${li.querySelector('.what').textContent} — ${next.how || 'ready when you are'}`;
    },
  };
  return api;
}
